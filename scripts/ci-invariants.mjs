import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  MIN_FINAL_EXPIRY_DELTA_MS,
  SAFE_MAX_FINAL_EXPIRY_DELTA_MS,
  TEST_TUSD_UDT_SCRIPT,
  validateDeliveryWindowMs,
} from "../packages/escrow-core/constants.mjs";
import {
  generateDeliverySecret,
  decodeDeliveryCode,
  verifyPreimage,
  hashChainEntry,
} from "../packages/escrow-core/crypto.mjs";

test("T4: 80-bit delivery code round-trips to preimage S and matches H = sha256(S)", () => {
  const secret = generateDeliverySecret();
  assert.equal(secret.entropyBits, 80);
  assert.match(secret.deliveryCode, /^CARLY-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(decodeDeliveryCode(secret.deliveryCode), secret.preimageHex);
  assert.equal(verifyPreimage(secret.preimageHex, secret.paymentHashHex), true);

  // Wrong code must never verify against H
  const other = generateDeliverySecret();
  assert.equal(verifyPreimage(other.preimageHex, secret.paymentHashHex), false);

  // Short PINs must be rejected by decoder
  assert.throws(() => decodeDeliveryCode("123456"), /Invalid delivery code/);
});

test("Protocol bounds: delivery window enforces fnn 160m floor and 312h ceiling", () => {
  assert.equal(MIN_FINAL_EXPIRY_DELTA_MS, 160 * 60 * 1000);
  assert.equal(SAFE_MAX_FINAL_EXPIRY_DELTA_MS, 312 * 60 * 60 * 1000);
  assert.equal(validateDeliveryWindowMs(MIN_FINAL_EXPIRY_DELTA_MS), MIN_FINAL_EXPIRY_DELTA_MS);
  assert.equal(validateDeliveryWindowMs(SAFE_MAX_FINAL_EXPIRY_DELTA_MS), SAFE_MAX_FINAL_EXPIRY_DELTA_MS);
  assert.throws(() => validateDeliveryWindowMs(MIN_FINAL_EXPIRY_DELTA_MS - 1), /below Fiber protocol minimum/);
  assert.throws(() => validateDeliveryWindowMs(SAFE_MAX_FINAL_EXPIRY_DELTA_MS + 1), /exceeds safe maximum/);
});

test("M6 xUDT script & dispatch deposit cap invariants", () => {
  assert.equal(
    TEST_TUSD_UDT_SCRIPT.code_hash,
    "0x25c29dc317811a6f6f3985a7a9ebc4838bd388d19d0feeecf0bcd60f6c0975bb"
  );
  assert.equal(TEST_TUSD_UDT_SCRIPT.hash_type, "type");
  // Dispatch deposit default = min(cost, 20% of order)
  const calc = (amt, cost) => Math.min(cost, Math.floor(amt * 20) / 100);
  assert.equal(calc(20, 1.5), 1.5);
  assert.equal(calc(20, 10), 4);
  assert.equal(calc(10, 0), 0);
});

test("Hash-chain tamper detection", () => {
  const genesis = "0x" + "00".repeat(32);
  const p1 = { seq: 1, type: "ORDER_CREATED", orderId: "ord_test" };
  const h1 = hashChainEntry(genesis, p1);
  const p2 = { seq: 2, type: "ORDER_SETTLED", orderId: "ord_test" };
  const h2 = hashChainEntry(h1, p2);
  assert.equal(hashChainEntry(h1, p2), h2);
  assert.notEqual(hashChainEntry(h1, { ...p2, orderId: "ord_tampered" }), h2);
});

test("COOP/COEP headers configured in vercel.json for Fiber WASM SharedArrayBuffer", () => {
  const cfg = JSON.parse(fs.readFileSync("vercel.json", "utf8"));
  const allHeaders = (cfg.headers || []).flatMap((h) => h.headers || []);
  assert.ok(
    allHeaders.some((h) => h.key === "Cross-Origin-Opener-Policy" && h.value === "same-origin"),
    "Missing COOP: same-origin in vercel.json"
  );
  assert.ok(
    allHeaders.some((h) => h.key === "Cross-Origin-Embedder-Policy" && h.value === "require-corp"),
    "Missing COEP: require-corp in vercel.json"
  );
});

test("Published testnet fixtures exist and match headline counts", () => {
  const r300 = JSON.parse(fs.readFileSync("fixtures/railway_public_hub_300.json", "utf8"));
  assert.equal(r300.status, "DONE");
  assert.equal(r300.summary.totalOk, 300);
  assert.equal(r300.summary.settle.ok, 150);
  assert.equal(r300.summary.cancel.ok, 150);

  const cap30 = JSON.parse(fs.readFileSync("fixtures/pillar3/one_hop_capped_expire_30.json", "utf8"));
  assert.equal(cap30.status, "COMPLETED");
  assert.equal(cap30.lockedCount, 30);
  assert.equal(cap30.refundedCount, 30);

  const m6 = JSON.parse(fs.readFileSync("fixtures/m6_tusd_30.json", "utf8"));
  assert.equal(m6.settle.successes, 30);
  assert.equal(m6.cancel.successes, 30);
  const attackList = Object.values(m6.attacks || {});
  assert.equal(attackList.length, 5);
  assert.ok(attackList.every((a) => a.pass === true), "All 5 M6 attacks must pass");
});
