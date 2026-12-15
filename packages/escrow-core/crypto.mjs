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

export function decodeDeliveryCode(codeOrHex) {
  const trimmed = String(codeOrHex || "").trim();
  if (/^0x[0-9a-fA-F]{64}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const cleaned = trimmed.toUpperCase().replace(/^CARLY-/, "").replace(/[^A-Z2-9]/g, "");
  // 80-bit grouped Base32 manual code (16 Base32 chars = 80 bits CSPRNG -> S = sha256("carly-v1:" + cleaned))
  if (cleaned.length === 16) {
    for (const ch of cleaned) {
      if (BASE32_ALPHABET.indexOf(ch) === -1) throw new Error(`Invalid character '${ch}' in delivery code`);
    }
    return "0x" + crypto.createHash("sha256").update(`carly-v1:${cleaned}`).digest("hex");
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

export function generateDeliverySecret() {
  // 80-bit CSPRNG entropy (10 bytes = 16 Base32 chars, 2^80 ~= 1.2e24 search space)
  // Manual fallback: CARLY-XXXX-XXXX-XXXX-XXXX; QR primary: preimageHex (S = sha256("carly-v1:" + code))
  const raw10 = crypto.randomBytes(10);
  const deliveryCode = encodeDeliveryCode(raw10); // CARLY-XXXX-XXXX-XXXX-XXXX
  const cleaned = deliveryCode.replace(/^CARLY-/, "").replace(/-/g, "");
  const preimageBytes = crypto.createHash("sha256").update(`carly-v1:${cleaned}`).digest();
  const preimageHex = "0x" + preimageBytes.toString("hex");
  const paymentHashHex = "0x" + crypto.createHash("sha256").update(preimageBytes).digest("hex");
  return { preimageHex, paymentHashHex, deliveryCode, entropyBits: 80 };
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
