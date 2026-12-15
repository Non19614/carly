#!/usr/bin/env node
/**
 * Carly M1 — Kit v2 Attack Pass (Live CKB Testnet fnn v0.10.1 + Carly M1 API)
 *
 * Verifies every M1 invariant by actively attacking the live system:
 *  A1. Reject deliveryWindowMs below 160m floor and above 312h safe max
 *  A2. Reject leaking secret S in /invoice request
 *  A3. Server storage & API responses NEVER contain buyer secret S while LOCKED
 *  A4. Wrong delivery code rejected by fnn (-32000 Hash mismatch); escrow remains LOCKED
 *  A5. Missing delivery code rejected (400)
 *  A6. Valid Base32 CARLY-... delivery code settles cleanly (Paid), records lockMs/settleMs,
 *      and passes hash-chain + sha256(S) == payment_hash verification
 *  A7. Double-settle replay with valid S rejected by fnn
 *  A8. Cancel refunds immediately (Cancelled), and post-cancel settle with VALID S is rejected
 *      by fnn (-32000 Invoice is already cancelled)
 */

import fs from "node:fs";
import path from "node:path";
import { generateDeliverySecret, verifyPreimage, hashChainEntry } from "../packages/escrow-core/crypto.mjs";

const API = process.env.CARLY_API_URL || "http://127.0.0.1:4000";
const FIXTURE_OUT = path.resolve("fixtures/m1_attack_pass.json");

async function req(method, route, body) {
  const res = await fetch(`${API}${route}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

function assert(cond, msg) {
  if (!cond) throw new Error("ATTACK PASS ASSERTION FAILED: " + msg);
}

async function main() {
  const results = { date: new Date().toISOString(), milestone: "M1", api: API, attacks: {} };

  // Health check
  const health = await req("GET", "/api/health");
  assert(health.status === 200 && health.json.ok, "Health check failed");
  results.fiberVersion = health.json.fiberVersion;

  // A1: Invalid delivery windows rejected
  const tooShort = await req("POST", "/api/orders", {
    sellerHandle: "@lagos_kicks",
    itemName: "Sneakers",
    amountCkb: 10,
    deliveryWindowMs: 159 * 60 * 1000, // 159 min (< 160m floor)
  });
  const tooLong = await req("POST", "/api/orders", {
    sellerHandle: "@lagos_kicks",
    itemName: "Sneakers",
    amountCkb: 10,
    deliveryWindowMs: 313 * 60 * 60 * 1000, // 313h (> 312h safe max)
  });
  assert(tooShort.status === 400 && tooLong.status === 400, "Out-of-bounds delivery windows must be rejected");
  results.attacks.A1_bounds_check = { pass: true, tooShortError: tooShort.json.error, tooLongError: tooLong.json.error };

  // Create valid order for A2–A7
  const created = await req("POST", "/api/orders", {
    sellerHandle: "@lagos_kicks",
    itemName: "Air Max 90 Size 43",
    amountCkb: 5,
    deliveryWindowMs: 12 * 60 * 60 * 1000,
  });
  assert(created.status === 201, "Order creation failed");
  const orderId = created.json.order.id;
  const buyerSecret = generateDeliverySecret();

  // A2: Sending S to /invoice must be rejected
  const leakAttempt = await req("POST", `/api/orders/${orderId}/invoice`, {
    paymentHash: buyerSecret.paymentHashHex,
    deliveryCode: buyerSecret.deliveryCode,
  });
  assert(leakAttempt.status === 400 && leakAttempt.json.error.includes("SECURITY_VIOLATION"), "Leaking S in /invoice must be blocked");
  results.attacks.A2_block_secret_leak_on_invoice = { pass: true, error: leakAttempt.json.error };

  // Issue real hold invoice with H only & lock via demo hosted buyer
  const issued = await req("POST", `/api/orders/${orderId}/invoice`, {
    paymentHash: buyerSecret.paymentHashHex,
  });
  assert(issued.status === 200 && issued.json.order.invoiceAddress, "Hold invoice issuance failed");
  const locked = await req("POST", `/api/orders/${orderId}/demo-buyer-pay`);
  assert(locked.status === 200 && locked.json.order.status === "LOCKED", "Hold lock failed");

  // A3: Verify S does NOT appear in server API or on-disk data files while LOCKED
  const rawOrders = fs.readFileSync(path.resolve("data/orders.json"), "utf8");
  const rawEvents = fs.readFileSync(path.resolve("data/events.json"), "utf8");
  const fetched = await req("GET", `/api/orders/${orderId}`);
  const sAbsent =
    !rawOrders.includes(buyerSecret.preimageHex) &&
    !rawOrders.includes(buyerSecret.deliveryCode) &&
    !rawEvents.includes(buyerSecret.preimageHex) &&
    !JSON.stringify(fetched.json).includes(buyerSecret.preimageHex);
  assert(sAbsent, "Buyer secret S leaked to server while LOCKED!");
  results.attacks.A3_zero_server_secret_while_locked = { pass: true, lockMs: locked.json.order.metrics.lockMs };

  // A4: Wrong delivery code rejected at fnn protocol layer; order stays LOCKED
  const wrongSecret = generateDeliverySecret();
  const wrongSettle = await req("POST", `/api/orders/${orderId}/settle`, {
    deliveryCode: wrongSecret.deliveryCode,
  });
  const afterWrong = await req("GET", `/api/orders/${orderId}`);
  assert(
    wrongSettle.status === 422 &&
      wrongSettle.json.fiberCode === -32000 &&
      wrongSettle.json.error === "Hash mismatch" &&
      afterWrong.json.order.status === "LOCKED",
    "Wrong delivery code must fail with fnn Hash mismatch and keep order LOCKED"
  );
  results.attacks.A4_wrong_code_rejected = {
    pass: true,
    fiberCode: wrongSettle.json.fiberCode,
    error: wrongSettle.json.error,
    statusAfter: afterWrong.json.order.status,
  };

  // A5: Missing delivery code rejected (400)
  const missingSettle = await req("POST", `/api/orders/${orderId}/settle`, {});
  assert(missingSettle.status === 400, "Missing delivery code must fail with 400");
  results.attacks.A5_missing_code_rejected = { pass: true, error: missingSettle.json.error };

  // A6: Valid Base32 CARLY-... delivery code settles cleanly
  const realSettle = await req("POST", `/api/orders/${orderId}/settle`, {
    deliveryCode: buyerSecret.deliveryCode,
  });
  assert(
    realSettle.status === 200 &&
      realSettle.json.order.status === "SETTLED" &&
      verifyPreimage(realSettle.json.order.settledPreimage, buyerSecret.paymentHashHex),
    "Valid delivery code must settle cleanly"
  );
  results.attacks.A6_valid_base32_code_settles = {
    pass: true,
    lockMs: realSettle.json.order.metrics.lockMs,
    settleMs: realSettle.json.order.metrics.settleMs,
  };

  // A7: Double-settle replay with valid S rejected
  const replay = await req("POST", `/api/orders/${orderId}/settle`, {
    deliveryCode: buyerSecret.deliveryCode,
  });
  assert(replay.status === 422, "Double-settle replay must be rejected by fnn");
  results.attacks.A7_double_settle_replay_rejected = { pass: true, fiberCode: replay.json.fiberCode, error: replay.json.error };

  // A8: Cancel & post-cancel settle with VALID S rejected
  const c2 = await req("POST", "/api/orders", {
    sellerHandle: "@lagos_kicks",
    itemName: "Cancelled Order Test",
    amountCkb: 5,
  });
  const oid2 = c2.json.order.id;
  const s2 = generateDeliverySecret();
  await req("POST", `/api/orders/${oid2}/invoice`, { paymentHash: s2.paymentHashHex });
  await req("POST", `/api/orders/${oid2}/demo-buyer-pay`);
  const cancelled = await req("POST", `/api/orders/${oid2}/cancel`);
  assert(cancelled.status === 200 && cancelled.json.order.status === "CANCELLED", "Cancel must succeed");
  const settleAfterCancel = await req("POST", `/api/orders/${oid2}/settle`, { deliveryCode: s2.deliveryCode });
  assert(
    settleAfterCancel.status === 422 && settleAfterCancel.json.error === "Invoice is already cancelled",
    "Settle after cancel with valid S must be rejected by fnn"
  );
  results.attacks.A8_cancel_and_post_cancel_settle_rejected = {
    pass: true,
    cancelMs: cancelled.json.order.metrics.cancelMs,
    postCancelError: settleAfterCancel.json.error,
  };

  // A9: Verify append-only hash-chain integrity across all events
  const evRes = await req("GET", "/api/events");
  const events = evRes.json.events;
  let prev = "0x" + "00".repeat(32);
  for (const e of events) {
    const { prevHash, entryHash, ...payload } = e;
    assert(prevHash === prev, `Hash chain prevHash mismatch at seq ${e.seq}`);
    assert(hashChainEntry(prevHash, payload) === entryHash, `Hash chain entryHash mismatch at seq ${e.seq}`);
    prev = entryHash;
  }
  results.attacks.A9_event_hash_chain_integrity = { pass: true, eventCount: events.length };

  fs.writeFileSync(FIXTURE_OUT, JSON.stringify(results, null, 2));
  console.log("=== M1 KIT v2 ATTACK PASS: ALL 9 CHECKS PASSED ===");
  console.log(JSON.stringify(results, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
