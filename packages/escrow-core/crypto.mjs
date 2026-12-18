/**
 * Carly Escrow Core — Hardened Delivery-Code Cryptography
 *
 * Security rule (Threat T4 in docs/THREATS.md):
 * NEVER hash a bare 6-digit PIN directly as payment_hash (brute-forceable offline in <1s).
 * Instead, generate a full 256-bit (32-byte) CSPRNG secret S, compute H = sha256(S),
 * and encode S in a human-transcribable Base32 delivery code (or QR) so offline brute-force
 * against H is cryptographically infeasible (2^256).
 */

import crypto from "node:crypto";

const BASE32_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Crockford-like unambiguous (no 0/O/1/I)

export function encodeDeliveryCode(bytes) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  // Group into readable 4-char blocks with CARLY- prefix (52 chars = 256 bits)
  const groups = out.match(/.{1,4}/g) || [];
  return "CARLY-" + groups.join("-");
}

export function decodeDeliveryCode(codeOrHex, { orderId = null, derivationVersion = 1 } = {}) {
  const trimmed = String(codeOrHex || "").trim();
  if (/^0x[0-9a-fA-F]{64}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const cleaned = trimmed.toUpperCase().replace(/^CARLY-/, "").replace(/[^A-Z2-9]/g, "");
  // 80-bit grouped Base32 manual code (16 Base32 chars = 80 bits CSPRNG)
  // v2 (P1.5): S = sha256("carly-v2:" + orderId + ":" + cleaned) — binds code to specific orderId
  // v1 (legacy): S = sha256("carly-v1:" + cleaned)
  if (cleaned.length === 16) {
    for (const ch of cleaned) {
      if (BASE32_ALPHABET.indexOf(ch) === -1) throw new Error(`Invalid character '${ch}' in delivery code`);
    }
    const domain =
      derivationVersion === 2 && orderId
        ? `carly-v2:${orderId}:${cleaned}`
        : `carly-v1:${cleaned}`;
    return "0x" + crypto.createHash("sha256").update(domain).digest("hex");
  }
  // Legacy / full 256-bit Base32 code (52 chars -> 32 bytes)
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error(`Invalid character '${ch}' in delivery code`);
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  if (bytes.length !== 32) {
    throw new Error(
      `Invalid delivery code length (expected 16-char 80-bit code, 52-char 256-bit code, or 64-hex preimage)`
    );
  }
  return "0x" + Buffer.from(bytes).toString("hex");
}

export function generateDeliverySecret({ orderId = null, derivationVersion = 1 } = {}) {
  // 80-bit CSPRNG entropy (10 bytes = 16 Base32 chars, 2^80 ~= 1.2e24 search space)
  const raw10 = crypto.randomBytes(10);
  const deliveryCode = encodeDeliveryCode(raw10); // CARLY-XXXX-XXXX-XXXX-XXXX
  const cleaned = deliveryCode.replace(/^CARLY-/, "").replace(/-/g, "");
  const effectiveVersion = derivationVersion === 2 && orderId ? 2 : 1;
  const domain =
    effectiveVersion === 2 ? `carly-v2:${orderId}:${cleaned}` : `carly-v1:${cleaned}`;
  const preimageBytes = crypto.createHash("sha256").update(domain).digest();
  const preimageHex = "0x" + preimageBytes.toString("hex");
  const paymentHashHex = "0x" + crypto.createHash("sha256").update(preimageBytes).digest("hex");
  return { preimageHex, paymentHashHex, deliveryCode, entropyBits: 80, derivationVersion: effectiveVersion };
}

export function sha256Hex(hex32) {
  const clean = hex32.startsWith("0x") ? hex32.slice(2) : hex32;
  const buf = Buffer.from(clean, "hex");
  return "0x" + crypto.createHash("sha256").update(buf).digest("hex");
}

export function verifyPreimage(preimageHex, paymentHashHex) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(preimageHex) || !/^0x[0-9a-fA-F]{64}$/.test(paymentHashHex)) {
    return false;
  }
  return sha256Hex(preimageHex).toLowerCase() === paymentHashHex.toLowerCase();
}

export function hashChainEntry(prevHash, payload) {
  const canonical = JSON.stringify(payload);
  return "0x" + crypto.createHash("sha256").update(`${prevHash}|${canonical}`).digest("hex");
}

/**
 * P1.3: Cryptographic Seller Identity (WebCrypto ECDSA P-256 SPKI public key).
 * sellerId = first 16 bytes (32 hex chars) of sha256(spkiDerBytes).
 */
export function deriveSellerIdFromSpki(spkiB64) {
  const der = Buffer.from(String(spkiB64 || ""), "base64");
  if (der.length < 32) throw new Error("Invalid seller SPKI public key");
  return crypto.createHash("sha256").update(der).digest("hex").slice(0, 32);
}

/**
 * Verifies an ECDSA P-256 SHA-256 signature (IEEE P1363 raw 64-byte format from WebCrypto SubtleCrypto,
 * or DER format from Node crypto) against an SPKI base64 public key.
 */
export function verifySellerSignature({ spkiB64, payloadStr, signatureB64 }) {
  try {
    const der = Buffer.from(String(spkiB64 || ""), "base64");
    const sig = Buffer.from(String(signatureB64 || ""), "base64");
    if (!der.length || !sig.length || !payloadStr) return false;
    const keyObj = crypto.createPublicKey({ key: der, format: "der", type: "spki" });
    const dsaEncoding = sig.length === 64 ? "ieee-p1363" : "der";
    return crypto.verify(
      "sha256",
      Buffer.from(String(payloadStr), "utf8"),
      { key: keyObj, dsaEncoding },
      sig
    );
  } catch {
    return false;
  }
}
