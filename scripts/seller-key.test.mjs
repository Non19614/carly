import test from "node:test";
import assert from "node:assert/strict";
import { createSellerKey, protectSellerKey, restoreSellerKey } from "../packages/escrow-core/seller-key.mjs";

test("seller durable key cannot be exported or wrapped, encrypted recovery preserves identity", async () => {
  const pass = "correct horse seller battery";
  const record = await createSellerKey(pass);
  assert.equal(record.privateKey.extractable, false);
  const persisted = structuredClone(record);
  await assert.rejects(crypto.subtle.exportKey("pkcs8", persisted.privateKey));
  await assert.rejects(crypto.subtle.exportKey("jwk", persisted.privateKey));
  const wrapper = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["wrapKey"]);
  await assert.rejects(crypto.subtle.wrapKey("pkcs8", persisted.privateKey, wrapper, { name: "AES-GCM", iv: new Uint8Array(12) }));
  const restored = await restoreSellerKey(JSON.parse(JSON.stringify(record.backup)), pass);
  assert.equal(restored.sellerId, record.sellerId);
  assert.equal(restored.privateKey.extractable, false);
  await assert.rejects(restoreSellerKey(record.backup, "incorrect passphrase"));
  await assert.rejects(restoreSellerKey({ ...record.backup, sellerId: "0".repeat(32) }, pass));
  const other = await createSellerKey(pass);
  await assert.rejects(restoreSellerKey({ ...record.backup, spkiB64: other.spkiB64 }, pass));
  // Non-extractability does not stop same-origin malicious script from signing.
  const data = new TextEncoder().encode("attacker-controlled request");
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, persisted.privateKey, data);
  assert.equal(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, record.publicKey, sig, data), true);
});

test("legacy extractable identity migrates without changing seller ID", async () => {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const migrated = await protectSellerKey(pair.privateKey, pair.publicKey, "a long migration passphrase");
  assert.equal(migrated.privateKey.extractable, false);
  assert.equal((await restoreSellerKey(migrated.backup, "a long migration passphrase")).sellerId, migrated.sellerId);
  await assert.rejects(createSellerKey("short"));
});
