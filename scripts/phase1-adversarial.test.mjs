#!/usr/bin/env node
/**
 * Phase 1 Adversarial & Property Tests (P1.1 - P1.5)
 *
 * Designed to FAIL against commit 4a0c1fb (red) and PASS after Phase 1 fixes (green).
 */

import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { EscrowService } from "../packages/escrow-core/escrow-service.mjs";
import { FiberRpcError } from "../packages/escrow-core/fiber-client.mjs";
import { generateDeliverySecret, decodeDeliveryCode } from "../packages/escrow-core/crypto.mjs";
import { computeDeposit, computeSellerAggregates, canonicalSellerCreate } from "../packages/escrow-core/shared.mjs";

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "carly-p1-adv-"));
}

// Seeded PRNG (mulberry32) — zero external dependencies
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class CountingStubFiber {
  constructor() {
    this.invoices = new Map();
    this.getInvoiceCalls = 0;
  }
  async newHoldInvoice({ amountHex, paymentHash }) {
    this.invoices.set(paymentHash.toLowerCase(), {
      amountHex,
      paymentHash: paymentHash.toLowerCase(),
      status: "Open",
    });
    return { invoice_address: `fibt1${paymentHash.slice(2, 24)}` };
  }
  lock(h) {
    const inv = this.invoices.get(h.toLowerCase());
    if (inv) inv.status = "Received";
  }
  async getInvoice(h) {
    this.getInvoiceCalls += 1;
    const inv = this.invoices.get(h.toLowerCase());
    if (!inv) throw new FiberRpcError("get_invoice", { code: -32000, message: "Invoice not found" });
    return { status: inv.status, invoice: { amount: inv.amountHex } };
  }
  async settleInvoice(h, preimage) {
    const inv = this.invoices.get(h.toLowerCase());
    if (!inv) throw new FiberRpcError("settle_invoice", { code: -32000, message: "Invoice not found" });
    const computed = "0x" + crypto.createHash("sha256").update(Buffer.from(preimage.replace(/^0x/, ""), "hex")).digest("hex");
    if (computed !== h.toLowerCase()) {
      throw new FiberRpcError("settle_invoice", { code: -32000, message: "Hash mismatch" });
    }
    inv.status = "Paid";
    return {};
  }
  async cancelInvoice(h) {
    const inv = this.invoices.get(h.toLowerCase());
    if (inv) inv.status = "Cancelled";
    return {};
  }
}

function makeSellerP256() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const spkiB64 = publicKey.export({ type: "spki", format: "der" }).toString("base64");
  const signCreateOrder = (fields) => {
    const sellerSignedAt = new Date().toISOString();
    const payloadStr = JSON.stringify({
      sellerHandle: String(fields.sellerHandle || "").trim(),
      itemName: String(fields.itemName || "").trim(),
      asset: String(fields.asset || "CKB").toUpperCase(),
      amountCkb: Number(fields.amountCkb),
      dispatchCost: fields.dispatchCost == null ? null : Number(fields.dispatchCost),
      deliveryWindowMs: Number(fields.deliveryWindowMs ?? 12 * 3600 * 1000),
      sellerSignedAt,
    });
    const sig = crypto.sign("sha256", Buffer.from(payloadStr, "utf8"), { key: privateKey, dsaEncoding: "ieee-p1363" });
    return { sellerPubkeySpkiB64: spkiB64, sellerSignatureB64: sig.toString("base64"), sellerSignedAt };
  };
  return { spkiB64, signCreateOrder };
}

test("P1.1 property test: 1,000 seeded random amounts/costs satisfy deposit <= dispatchCost, <= 20%, goods > 0, exact sum", () => {
  const rng = mulberry32(20261218);
  for (let i = 0; i < 1000; i++) {
    const isTusd = rng() > 0.5;
    const decimals = isTusd ? 6 : 8;
    const amount = +(1 + rng() * 5000).toFixed(decimals === 6 ? 4 : 4);
    const dispatchCost = +(rng() * amount * 0.6).toFixed(4);
    const maxCapPct = rng() > 0.5 ? 20 : 10;

    const r = computeDeposit({ amount, dispatchCost, maxCapPct, decimals });
    const scale = 10n ** BigInt(decimals);
    const maxCapBase = (r.totalBaseUnits * BigInt(maxCapPct)) / 100n;
    const dispatchBase = BigInt(Math.round(dispatchCost * Number(scale)));

    assert.ok(r.depositBaseUnits <= dispatchBase + 1n, `case ${i}: deposit > dispatchCost`);
    assert.ok(r.depositBaseUnits <= maxCapBase, `case ${i}: deposit > ${maxCapPct}% cap`);
    assert.ok(r.goodsBaseUnits > 0n, `case ${i}: goods <= 0`);
    assert.equal(r.depositBaseUnits + r.goodsBaseUnits, r.totalBaseUnits, `case ${i}: deposit + goods != total`);
  }

  // 35% and 50% must always be rejected
  for (const badCap of [35, 50]) {
    assert.throws(
      () => computeDeposit({ amount: 100, dispatchCost: 40, maxCapPct: badCap, decimals: 8 }),
      (err) => err.statusCode === 400 && err.code === "DEPOSIT_EXCEEDS_DISPATCH_POLICY"
    );
  }
});

test("P1.2 adversarial: unauthenticated verify-handover writes 0 events; 1,000 rapid calls capped <= 10 events & RPC cached", async () => {
  const dir = makeTmpDir();
  const fiber = new CountingStubFiber();
  const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });

  const { order } = svc.createOrder({
    sellerHandle: "@lagos_kicks",
    itemName: "Sneakers",
    amountCkb: 100,
    dispatchCost: 10,
    depositCkb: 10,
    depositPaymentHash: "0x" + crypto.randomBytes(32).toString("hex"),
  });
  const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: order.derivationVersion });
  await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
  fiber.lock(sec.paymentHashHex);
  await svc.syncOrder(order.id);

  // 1. Unauthenticated caller can query read-only, writes ZERO events
  const beforeCount = svc.getEventsForOrder(order.id).filter((e) => e.type === "HANDOVER_ATTEMPT").length;
  const unauthRes = await svc.verifyHandoverEligibility(order.id, { codeMatchedLocally: true });
  assert.equal(unauthRes.payable, true);
  assert.equal(unauthRes.attemptLogged, false);
  const afterUnauth = svc.getEventsForOrder(order.id).filter((e) => e.type === "HANDOVER_ATTEMPT").length;
  assert.equal(afterUnauth, beforeCount, "Unauthenticated call must write 0 HANDOVER_ATTEMPT events");

  // 2. 1,000 rapid authenticated calls -> <= 10 events, Fiber getInvoice called at most once in 3s cache window
  fiber.getInvoiceCalls = 0;
  for (let i = 0; i < 1000; i++) {
    await svc.verifyHandoverEligibility(order.id, { codeMatchedLocally: false }, {
      authorizedRole: "rider",
      tokenKey: "rider:spamtoken",
    });
  }
  const attempts = svc.getEventsForOrder(order.id).filter((e) => e.type === "HANDOVER_ATTEMPT");
  assert.ok(attempts.length <= 10, `Expected <= 10 events, got ${attempts.length}`);
  assert.ok(fiber.getInvoiceCalls <= 2, `Expected cached syncOrder (<= 2 RPC calls), got ${fiber.getInvoiceCalls}`);
});

test("P1.3 adversarial: forged P-256 sig -> 401; same handle + 2 keys -> 2 distinct sellers; demo & benchmark excluded", async () => {
  const dir = makeTmpDir();
  const fiber = new CountingStubFiber();
  const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });

  const sellerA = makeSellerP256();
  const sellerB = makeSellerP256();

  // Forged signature rejected with 401
  const badSigFields = sellerA.signCreateOrder({ sellerHandle: "@burnagadget", itemName: "iPhone", amountCkb: 100, dispatchCost: 0 });
  assert.throws(
    () =>
      svc.createOrder({
        sellerHandle: "@burnagadget",
        itemName: "TAMPERED ITEM",
        amountCkb: 100,
        dispatchCost: 0,
        depositCkb: 0,
        ...badSigFields,
      }),
    (err) => err.statusCode === 401 && err.code === "INVALID_SELLER_SIGNATURE"
  );

  // Two different keys using the EXACT same handle produce two distinct sellerIds
  const sigA = sellerA.signCreateOrder({ sellerHandle: "@burnagadget", itemName: "Item A", amountCkb: 100, dispatchCost: 0 });
  const sigB = sellerB.signCreateOrder({ sellerHandle: "@burnagadget", itemName: "Item B", amountCkb: 100, dispatchCost: 0 });
  const ordA = svc.createOrder({ sellerHandle: "@burnagadget", itemName: "Item A", amountCkb: 100, dispatchCost: 0, depositCkb: 0, ...sigA }).order;
  const ordB = svc.createOrder({ sellerHandle: "@burnagadget", itemName: "Item B", amountCkb: 100, dispatchCost: 0, depositCkb: 0, ...sigB }).order;
  assert.ok(ordA.sellerId && ordB.sellerId);
  assert.notEqual(ordA.sellerId, ordB.sellerId);

  // Settle ordA via own wallet, mark ordB as hosted demo buyer, create benchmark order for sellerA
  const secA = generateDeliverySecret({ orderId: ordA.id, derivationVersion: 2 });
  await svc.issueHoldInvoice(ordA.id, secA.paymentHashHex);
  fiber.lock(secA.paymentHashHex);
  await svc.syncOrder(ordA.id);
  await svc.settleWithDeliveryCode(ordA.id, secA.deliveryCode);

  const secB = generateDeliverySecret({ orderId: ordB.id, derivationVersion: 2 });
  await svc.issueHoldInvoice(ordB.id, secB.paymentHashHex);
  svc._appendEvent("DEMO_HOSTED_BUYER_FALLBACK", ordB.id, { note: "demo buyer" });
  fiber.lock(secB.paymentHashHex);
  await svc.syncOrder(ordB.id);
  await svc.settleWithDeliveryCode(ordB.id, secB.deliveryCode);

  const sigBench = sellerA.signCreateOrder({ sellerHandle: "@burnagadget", itemName: "Bench", amountCkb: 10, dispatchCost: 0 });
  const ordBench = svc.createOrder({ sellerHandle: "@burnagadget", itemName: "Bench", amountCkb: 10, dispatchCost: 0, depositCkb: 0, kind: "benchmark", ...sigBench }).order;
  const secBench = generateDeliverySecret({ orderId: ordBench.id, derivationVersion: 2 });
  await svc.issueHoldInvoice(ordBench.id, secBench.paymentHashHex);
  fiber.lock(secBench.paymentHashHex);
  await svc.syncOrder(ordBench.id);
  await svc.settleWithDeliveryCode(ordBench.id, secBench.deliveryCode);

  const aggs = computeSellerAggregates(svc.getPublicVerifyLog());
  assert.equal(aggs.length, 2, "Same handle with two keys must yield two distinct seller entries");
  const aggA = aggs.find((x) => x.sellerId === ordA.sellerId);
  const aggB = aggs.find((x) => x.sellerId === ordB.sellerId);
  assert.equal(aggA.settled, 1, "Benchmark order must be excluded from settled count");
  assert.equal(aggA.demoOrders, 0);
  assert.equal(aggB.settled, 0, "Hosted demo-buyer order must be excluded from settled count");
  assert.equal(aggB.demoOrders, 1, "Hosted demo-buyer order must be counted separately as demoOrders");
});

test("P1.5 order-bound delivery code (v2): v1 legacy still settles; v2 code from order A fails on order B", async () => {
  const dir = makeTmpDir();
  const fiber = new CountingStubFiber();
  const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });

  // Legacy v1 order still settles
  const ordV1 = svc.createOrder({ sellerHandle: "@legacy", itemName: "Old", amountCkb: 50, dispatchCost: 0, depositCkb: 0, derivationVersion: 1 }).order;
  const secV1 = generateDeliverySecret({ orderId: ordV1.id, derivationVersion: 1 });
  await svc.issueHoldInvoice(ordV1.id, secV1.paymentHashHex);
  fiber.lock(secV1.paymentHashHex);
  await svc.syncOrder(ordV1.id);
  const settledV1 = await svc.settleWithDeliveryCode(ordV1.id, secV1.deliveryCode);
  assert.equal(settledV1.status, "SETTLED");

  // Two v2 orders: same raw deliveryCode string produces DIFFERENT preimages & hashes
  const ordA = svc.createOrder({ sellerHandle: "@v2", itemName: "A", amountCkb: 50, dispatchCost: 0, depositCkb: 0 }).order;
  const ordB = svc.createOrder({ sellerHandle: "@v2", itemName: "B", amountCkb: 50, dispatchCost: 0, depositCkb: 0 }).order;
  assert.equal(ordA.derivationVersion, 2);
  const secA = generateDeliverySecret({ orderId: ordA.id, derivationVersion: 2 });
  const decOnA = decodeDeliveryCode(secA.deliveryCode, { orderId: ordA.id, derivationVersion: 2 });
  const decOnB = decodeDeliveryCode(secA.deliveryCode, { orderId: ordB.id, derivationVersion: 2 });
  assert.notEqual(decOnA.toString("hex"), decOnB.toString("hex"), "v2 derivation must bind preimage to orderId");

  await svc.issueHoldInvoice(ordB.id, secA.paymentHashHex); // even if H2 were identical, submitting ordA's code string on ordB derives a different preimage!
  fiber.lock(secA.paymentHashHex);
  await svc.syncOrder(ordB.id);
  await assert.rejects(
    () => svc.settleWithDeliveryCode(ordB.id, secA.deliveryCode),
    (err) => err instanceof FiberRpcError && err.rpcMessage === "Hash mismatch"
  );
});


test("P1.2 cold-cache parallel outsider flood coalesces hub RPC", async () => {
  const dir = makeTmpDir();
  try {
    const fiber = new CountingStubFiber();
    const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });
    const { order } = svc.createOrder({ sellerHandle: "@parallel", itemName: "Flood", amountCkb: 10, dispatchCost: 0 });
    const secret = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    await svc.issueHoldInvoice(order.id, secret.paymentHashHex);
    fiber.lock(secret.paymentHashHex);
    svc._syncCache.clear();
    const before = fiber.getInvoiceCalls;
    await Promise.all(Array.from({ length: 1000 }, () => svc.verifyHandoverEligibility(order.id, { codeMatchedLocally: true })));
    assert.equal(fiber.getInvoiceCalls - before, 1);
    assert.equal(svc.getEventsForOrder(order.id).filter((event) => event.type === "HANDOVER_ATTEMPT").length, 0);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});


test("seller v2 signature binds payout, deposit policy and derivation version", () => {
  const dir = makeTmpDir();
  try {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
    const fields = { sellerHandle: "@signed", itemName: "Bound fields", amountCkb: 100, depositCkb: 0, dispatchCost: 0, sellerSignedAt: new Date().toISOString() };
    const signature = crypto.sign("sha256", Buffer.from(canonicalSellerCreate(fields)), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64");
    const signed = { ...fields, sellerSignatureVersion: 2, sellerPubkeySpkiB64: publicKey.export({ type: "spki", format: "der" }).toString("base64"), sellerSignatureB64: signature };
    const service = new EscrowService({ sellerFiber: {}, dataDir: dir });
    assert.ok(service.createOrder(signed).order.sellerId);
    for (const tamper of [{ itemName: "Changed" }, { depositRatePct: 10 }, { payoutAddress: "ckt1tampered" }, { derivationVersion: 1 }, { kind: "benchmark" }]) {
      assert.throws(() => service.createOrder({ ...signed, ...tamper }), (error) => error.statusCode === 401);
    }
    assert.throws(() => service.createOrder({ ...signed, sellerSignedAt: "2000-01-01T00:00:00.000Z" }), (error) => error.statusCode === 401);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
