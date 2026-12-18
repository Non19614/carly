// Browser and Node WebCrypto implementation. Only the encrypted backup is exportable.
const algorithm = { name: "ECDSA", namedCurve: "P-256" };
const encode = (bytes) => globalThis.btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = (value) => Uint8Array.from(globalThis.atob(value), (c) => c.charCodeAt(0));

async function backupKey(passphrase, salt, usages) {
  if (typeof passphrase !== "string" || passphrase.length < 12) throw new Error("Use a backup passphrase of at least 12 characters.");
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, usages);
}

export async function protectSellerKey(privateKey, publicKey, passphrase) {
  const raw = new Uint8Array(await crypto.subtle.exportKey("pkcs8", privateKey));
  try {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await backupKey(passphrase, salt, ["encrypt"]);
    const spki = await crypto.subtle.exportKey("spki", publicKey);
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", spki));
    const sellerId = Array.from(hash.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
    const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new Uint8Array(spki) }, key, raw);
    return {
      sellerId, spkiB64: encode(spki), publicKey,
      privateKey: await crypto.subtle.importKey("pkcs8", raw, algorithm, false, ["sign"]),
      backup: { type: "carly-seller-key-v2", sellerId, spkiB64: encode(spki), saltB64: encode(salt), ivB64: encode(iv), ciphertextB64: encode(ciphertext) },
    };
  } finally { raw.fill(0); }
}

export async function createSellerKey(passphrase) {
  // Export exists only during enrollment, before importing the durable signing key.
  const pair = await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"]);
  return protectSellerKey(pair.privateKey, pair.publicKey, passphrase);
}

export async function restoreSellerKey(bundle, passphrase) {
  if (bundle?.type !== "carly-seller-key-v2") throw new Error("Unsupported seller backup version.");
  const spki = decode(bundle.spkiB64);
  const key = await backupKey(passphrase, decode(bundle.saltB64), ["decrypt"]);
  const raw = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(bundle.ivB64), additionalData: spki }, key, decode(bundle.ciphertextB64)));
  try {
    const privateKey = await crypto.subtle.importKey("pkcs8", raw, algorithm, false, ["sign"]);
    const publicKey = await crypto.subtle.importKey("spki", spki, algorithm, true, ["verify"]);
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey, challenge);
    if (!await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publicKey, signature, challenge)) throw new Error("Backup keys do not match.");
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", spki));
    const sellerId = Array.from(hash.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
    if (sellerId !== bundle.sellerId) throw new Error("Backup identity does not match.");
    return { sellerId, spkiB64: bundle.spkiB64, privateKey, publicKey, backup: bundle };
  } finally { raw.fill(0); }
}
