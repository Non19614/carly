#!/usr/bin/env node
/**
 * P2.4 Failure-State E2E Matrix
 *
 * Uses REAL local fnn v0.10.1 nodes (hub 127.0.0.1:8237 + buyer 127.0.0.1:8227)
 * wherever possible, and explicitly labels MOCKED_FIBER for fault-injection cases
 * (hub down, settle-vs-cancel race, fast-clock expiry).
 *
 * Writes fixtures/failure_matrix.json.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { FiberClient, FiberRpcError } from "../packages/escrow-core/fiber-client.mjs";
import { EscrowService, FNN_RANDOM_EXPIRY_RESERVE_MS } from "../packages/escrow-core/escrow-service.mjs";
import { generateDeliverySecret } from "../packages/escrow-core/crypto.mjs";

const HUB_RPC = process.env.CARLY_SELLER_FIBER_RPC || "http://127.0.0.1:8237";
const BUYER_RPC = process.env.CARLY_DEMO_BUYER_FIBER_RPC || "http://127.0.0.1:8227";

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "carly-fm-"));
}

class FaultMockFiber {
  constructor() {
    this.invoices = new Map();
    this.offline = false;
  }
  _check(m) {
    if (this.offline) throw new Error(`connect ECONNREFUSED (${m})`);
  }
  async newHoldInvoice({ amountHex, paymentHash }) {
    this._check("new_invoice");
    this.invoices.set(paymentHash.toLowerCase(), { amountHex, status: "Open" });
    return { invoice_address: `fibt1${paymentHash.slice(2, 24)}` };
  }
  setStatus(h, s) {
    const inv = this.invoices.get(h.toLowerCase());
    if (inv) inv.status = s;
  }
  async getInvoice(h) {
    this._check("get_invoice");
    const inv = this.invoices.get(h.toLowerCase());
    if (!inv) throw new FiberRpcError("get_invoice", { code: -32000, message: "Invoice not found" });
    return { status: inv.status, invoice: { amount: inv.amountHex } };
  }
  async settleInvoice(h, preimage) {
    this._check("settle_invoice");
    const inv = this.invoices.get(h.toLowerCase());
    if (!inv) throw new FiberRpcError("settle_invoice", { code: -32000, message: "Invoice not found" });
    if (inv.status === "Cancelled") throw new FiberRpcError("settle_invoice", { code: -32000, message: "Invoice is already cancelled" });
    if (inv.status === "Paid") throw new FiberRpcError("settle_invoice", { code: -32000, message: "Invoice is already paid" });
    const computed = "0x" + crypto.createHash("sha256").update(Buffer.from(preimage.replace(/^0x/, ""), "hex")).digest("hex");
    if (computed !== h.toLowerCase()) throw new FiberRpcError("settle_invoice", { code: -32000, message: "Hash mismatch" });
    inv.status = "Paid";
    return {};
  }
  async cancelInvoice(h) {
    this._check("cancel_invoice");
    const inv = this.invoices.get(h.toLowerCase());
    if (!inv) throw new FiberRpcError("cancel_invoice", { code: -32000, message: "Invoice not found" });
    if (inv.status === "Paid") throw new FiberRpcError("cancel_invoice", { code: -32000, message: "Invoice is already paid" });
    inv.status = "Cancelled";
    return {};
  }
}

async function lockRealOrder(svc, buyerFiber, { amountCkb = 20, depositCkb = 2, asset = "TUSD" } = {}) {
  const s1Bytes = crypto.randomBytes(32);
  const s1Hex = "0x" + s1Bytes.toString("hex");
  const h1Hex = depositCkb > 0 ? "0x" + crypto.createHash("sha256").update(s1Bytes).digest("hex") : null;
  const { order, sellerToken } = svc.createOrder({
    sellerHandle: "@matrix_vendor",
    itemName: "Matrix Test Item",
    asset,
    amountCkb,
    dispatchCost: depositCkb,
    depositCkb,
    amountTusd: asset === "TUSD" ? amountCkb : null,
    depositTusd: asset === "TUSD" ? depositCkb : 0,
    depositPaymentHash: h1Hex,
  });
  const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: order.derivationVersion });
  const { order: issued } = await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
  if (issued.depositInvoiceAddress) {
    await buyerFiber.sendPayment(issued.depositInvoiceAddress);
  }
  await buyerFiber.sendPayment(issued.invoiceAddress);
  for (let i = 0; i < 60; i++) {
    const synced = await svc.syncOrder(order.id, { useCache: false });
    if (synced.status === "LOCKED" && (!h1Hex || synced.depositStatus === "LOCKED")) {
      return { order: synced, sellerToken, s1Hex, h1Hex, sec };
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Timed out waiting for real fnn hold lock");
}

async function main() {
  const hubFiber = new FiberClient(HUB_RPC);
  const buyerFiber = new FiberClient(BUYER_RPC);
  let realFnnOnline = false;
  let realAsset = "TUSD";
  let hubVersion = null;
  try {
    const info = await hubFiber.nodeInfo();
    const bChs = await buyerFiber.listChannels();
    hubVersion = info.version;
    const readyTusd = bChs.find((c) => c.state?.state_name === "ChannelReady" && c.funding_udt_type_script && BigInt(c.local_balance || 0) >= 100_000_000n);
    const readyCkb = bChs.find((c) => c.state?.state_name === "ChannelReady" && !c.funding_udt_type_script && BigInt(c.local_balance || 0) >= 50_00000000n);
    if (readyTusd) {
      realFnnOnline = true;
      realAsset = "TUSD";
    } else if (readyCkb) {
      realFnnOnline = true;
      realAsset = "CKB";
    }
  } catch {}

  if (process.env.CARLY_REQUIRE_REAL_FNN === "1" && !realFnnOnline) throw new Error("Configured real-node verification requires funded reachable hub and buyer nodes.");

  const cases = [];
  const runCase = async (id, name, fiberMode, fn) => {
    const t0 = Date.now();
    try {
      const detail = await fn();
      cases.push({ id, name, fiberMode, pass: true, durationMs: Date.now() - t0, detail });
      console.log(`PASS [${fiberMode}] ${id}: ${name}`);
    } catch (err) {
      cases.push({ id, name, fiberMode, pass: false, durationMs: Date.now() - t0, error: err.message });
      console.error(`FAIL [${fiberMode}] ${id}: ${name} -> ${err.message}`);
    }
  };

  // Case 1: Tab closed / reload after lock (REAL_LOCAL_FNN)
  await runCase("FM-01", "Tab closed & reloaded after lock preserves hold and settles", realFnnOnline ? "REAL_LOCAL_FNN" : "MOCKED_FIBER", async () => {
    const dir = makeTmpDir();
    if (realFnnOnline) {
      const svc1 = new EscrowService({ sellerFiber: hubFiber, dataDir: dir });
      const { order, sec } = await lockRealOrder(svc1, buyerFiber, { amountCkb: 10, depositCkb: 0, asset: realAsset });
      const svc2 = new EscrowService({ sellerFiber: hubFiber, dataDir: dir });
      const synced = await svc2.syncOrder(order.id, { useCache: false });
      if (synced.status !== "LOCKED") throw new Error(`Expected LOCKED after reload, got ${synced.status}`);
      const settled = await svc2.settleWithDeliveryCode(order.id, sec.deliveryCode);
      return { orderId: order.id, asset: realAsset, finalStatus: settled.status, paymentHash: order.paymentHash };
    }
    const mf = new FaultMockFiber();
    const svc1 = new EscrowService({ sellerFiber: mf, dataDir: dir });
    const { order } = svc1.createOrder({ sellerHandle: "@fm", itemName: "Item", amountCkb: 50, dispatchCost: 0, depositCkb: 0 });
    const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    await svc1.issueHoldInvoice(order.id, sec.paymentHashHex);
    mf.setStatus(sec.paymentHashHex, "Received");
    await svc1.syncOrder(order.id);
    const svc2 = new EscrowService({ sellerFiber: mf, dataDir: dir });
    const settled = await svc2.settleWithDeliveryCode(order.id, sec.deliveryCode);
    return { orderId: order.id, finalStatus: settled.status };
  });

  // Case 2: Double-click lock (idempotent issueHoldInvoice / lock)
  await runCase("FM-02", "Double-click lock / duplicate invoice issuance rejected or idempotent", realFnnOnline ? "REAL_LOCAL_FNN" : "MOCKED_FIBER", async () => {
    const dir = makeTmpDir();
    const fiber = realFnnOnline ? hubFiber : new FaultMockFiber();
    const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });
    const { order } = svc.createOrder({ sellerHandle: "@fm", itemName: "Item", amountCkb: 10, dispatchCost: 0, depositCkb: 0, asset: realAsset, amountTusd: realAsset === "TUSD" ? 10 : null });
    const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    const first = await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
    const second = await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
    if (first.order.invoiceAddress !== second.order.invoiceAddress) throw new Error("Duplicate invoice address differed");
    await svc.cancelOrder(order.id);
    return { orderId: order.id, invoiceAddress: first.order.invoiceAddress, idempotent: true };
  });

  // Case 3: Double settle (idempotent, single event)
  await runCase("FM-03", "Double settle coalesces into single GOODS_HOLD_SETTLED event", realFnnOnline ? "REAL_LOCAL_FNN" : "MOCKED_FIBER", async () => {
    const dir = makeTmpDir();
    if (realFnnOnline) {
      const svc = new EscrowService({ sellerFiber: hubFiber, dataDir: dir });
      const { order, sec } = await lockRealOrder(svc, buyerFiber, { amountCkb: 10, depositCkb: 0, asset: realAsset });
      const [r1, r2] = await Promise.all([
        svc.settleWithDeliveryCode(order.id, sec.deliveryCode),
        svc.settleWithDeliveryCode(order.id, sec.deliveryCode),
      ]);
      const evs = svc.getEventsForOrder(order.id).filter((e) => e.type === "GOODS_HOLD_SETTLED");
      if (evs.length !== 1) throw new Error(`Expected 1 settle event, got ${evs.length}`);
      return { orderId: order.id, status1: r1.status, status2: r2.status, settleEvents: evs.length };
    }
    const mf = new FaultMockFiber();
    const svc = new EscrowService({ sellerFiber: mf, dataDir: dir });
    const { order } = svc.createOrder({ sellerHandle: "@fm", itemName: "Item", amountCkb: 50, dispatchCost: 0, depositCkb: 0 });
    const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
    mf.setStatus(sec.paymentHashHex, "Received");
    await svc.syncOrder(order.id);
    await Promise.all([svc.settleWithDeliveryCode(order.id, sec.deliveryCode), svc.settleWithDeliveryCode(order.id, sec.deliveryCode)]);
    const evs = svc.getEventsForOrder(order.id).filter((e) => e.type === "GOODS_HOLD_SETTLED");
    if (evs.length !== 1) throw new Error(`Expected 1 settle event, got ${evs.length}`);
    return { orderId: order.id, settleEvents: evs.length };
  });

  // Case 4: Settle vs cancel race (MOCKED_FIBER for deterministic race)
  await runCase("FM-04", "Settle vs cancel race: exactly one wins, consistent final state", "MOCKED_FIBER", async () => {
    const dir = makeTmpDir();
    const mf = new FaultMockFiber();
    const svc = new EscrowService({ sellerFiber: mf, dataDir: dir });
    const { order } = svc.createOrder({ sellerHandle: "@fm", itemName: "Race", amountCkb: 50, dispatchCost: 0, depositCkb: 0 });
    const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
    mf.setStatus(sec.paymentHashHex, "Received");
    await svc.syncOrder(order.id);
    const [sRes, cRes] = await Promise.allSettled([
      svc.settleWithDeliveryCode(order.id, sec.deliveryCode),
      svc.cancelOrder(order.id),
    ]);
    const wins = [sRes, cRes].filter((r) => r.status === "fulfilled").length;
    if (wins !== 1) throw new Error(`Expected exactly 1 winner, got ${wins}`);
    const finalStatus = svc.getOrder(order.id).status;
    if (finalStatus !== "SETTLED" && finalStatus !== "CANCELLED") throw new Error(`Unexpected final status ${finalStatus}`);
    return { orderId: order.id, settleOutcome: sRes.status, cancelOutcome: cRes.status, finalStatus };
  });

  // Case 5: Hub down during settle -> 503, retry succeeds with single event (MOCKED_FIBER)
  await runCase("FM-05", "Hub down during settle fails safely, retry succeeds with single event", "MOCKED_FIBER", async () => {
    const dir = makeTmpDir();
    const mf = new FaultMockFiber();
    const svc = new EscrowService({ sellerFiber: mf, dataDir: dir });
    const { order } = svc.createOrder({ sellerHandle: "@fm", itemName: "Offline", amountCkb: 50, dispatchCost: 0, depositCkb: 0 });
    const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
    mf.setStatus(sec.paymentHashHex, "Received");
    await svc.syncOrder(order.id);

    mf.offline = true;
    let firstErr = null;
    try {
      await svc.settleWithDeliveryCode(order.id, sec.deliveryCode);
    } catch (e) {
      firstErr = e.message;
    }
    if (!firstErr) throw new Error("Expected failure while hub offline");

    mf.offline = false;
    const settled = await svc.settleWithDeliveryCode(order.id, sec.deliveryCode);
    const evs = svc.getEventsForOrder(order.id).filter((e) => e.type === "GOODS_HOLD_SETTLED");
    if (settled.status !== "SETTLED" || evs.length !== 1) throw new Error("Retry did not cleanly settle once");
    return { orderId: order.id, firstErr, finalStatus: settled.status, settleEvents: evs.length };
  });

  // Case 6: Wrong code x5 rejected inside fnn (-32000 Hash mismatch)
  await runCase("FM-06", "Wrong code x5 rejected by fnn (-32000 Hash mismatch), hold remains intact", realFnnOnline ? "REAL_LOCAL_FNN" : "MOCKED_FIBER", async () => {
    const dir = makeTmpDir();
    const svc = new EscrowService({ sellerFiber: realFnnOnline ? hubFiber : new FaultMockFiber(), dataDir: dir });
    let orderId;
    let sec;
    if (realFnnOnline) {
      const locked = await lockRealOrder(svc, buyerFiber, { amountCkb: 10, depositCkb: 0, asset: realAsset });
      orderId = locked.order.id;
      sec = locked.sec;
    } else {
      const { order } = svc.createOrder({ sellerHandle: "@fm", itemName: "Wrong5", amountCkb: 50, dispatchCost: 0, depositCkb: 0 });
      orderId = order.id;
      sec = generateDeliverySecret({ orderId, derivationVersion: 2 });
      await svc.issueHoldInvoice(orderId, sec.paymentHashHex);
      svc.sellerFiber.setStatus(sec.paymentHashHex, "Received");
      await svc.syncOrder(orderId);
    }
    const codes = [];
    for (let i = 0; i < 5; i++) {
      const bad = generateDeliverySecret({ orderId, derivationVersion: 2 }).deliveryCode;
      try {
        await svc.settleWithDeliveryCode(orderId, bad);
        throw new Error("Wrong code unexpectedly settled!");
      } catch (err) {
        if (!(err instanceof FiberRpcError) || err.code !== -32000) {
          throw new Error(`Expected FiberRpcError -32000, got ${err.message}`);
        }
        codes.push(err.code);
      }
    }
    let crossOrderRejected = null;
    if (realFnnOnline) {
      const other = await lockRealOrder(svc, buyerFiber, { amountCkb: 10, depositCkb: 0, asset: realAsset });
      try { await svc.settleWithDeliveryCode(other.order.id, sec.deliveryCode); }
      catch (error) { crossOrderRejected = error instanceof FiberRpcError && error.code === -32000 && /Hash mismatch/i.test(error.rpcMessage); }
      if (!crossOrderRejected) throw new Error("v2 cross-order code did not fail inside fnn");
      await svc.settleWithDeliveryCode(other.order.id, other.sec.deliveryCode);
    }
    const settled = await svc.settleWithDeliveryCode(orderId, sec.deliveryCode);
    if (settled.status !== "SETTLED") throw new Error("Valid code failed after 5 wrong attempts");
    return { orderId, wrongRejectCodes: codes, crossOrderRejected, finalStatus: settled.status };
  });

  // Case 7: Expiry while seller offline -> sweeper marks EXPIRED (MOCKED_FIBER fast clock)
  await runCase("FM-07", "Expiry while seller offline transitioned by sweeper to EXPIRED", "MOCKED_FIBER", async () => {
    const dir = makeTmpDir();
    const mf = new FaultMockFiber();
    const svc = new EscrowService({ sellerFiber: mf, dataDir: dir });
    const { order } = svc.createOrder({ sellerHandle: "@fm", itemName: "Exp", amountCkb: 50, dispatchCost: 0, depositCkb: 0, deliveryWindowMs: 3 * 3600 * 1000 });
    const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
    mf.setStatus(sec.paymentHashHex, "Received");
    await svc.syncOrder(order.id);
    mf.setStatus(sec.paymentHashHex, "Expired");
    const res = await svc.sweepExpiredOrders({ nowMs: Date.now() + 3 * 3600 * 1000 + FNN_RANDOM_EXPIRY_RESERVE_MS + 5000 });
    if (res.transitioned !== 1 || svc.getOrder(order.id).status !== "EXPIRED") {
      throw new Error(`Sweeper failed: ${JSON.stringify(res)}`);
    }
    return { orderId: order.id, finalStatus: svc.getOrder(order.id).status, platformFee: svc.getOrder(order.id).platformFeeDisplay };
  });

  // Case 8: Dispatch then buyer refuses -> deposit to seller, goods refunded, 0% fee
  await runCase("FM-08", "Dispatch then buyer refuses: deposit settles to seller, goods refund with 0% fee", realFnnOnline ? "REAL_LOCAL_FNN" : "MOCKED_FIBER", async () => {
    const dir = makeTmpDir();
    if (realFnnOnline) {
      const svc = new EscrowService({ sellerFiber: hubFiber, dataDir: dir });
      const { order, s1Hex } = await lockRealOrder(svc, buyerFiber, { amountCkb: 20, depositCkb: 2, asset: realAsset });
      const disp = await svc.dispatchWithDepositPreimage(order.id, s1Hex);
      if (disp.depositStatus !== "SETTLED") throw new Error("Deposit did not settle on dispatch");
      const cancelled = await svc.cancelOrder(order.id);
      if (cancelled.status !== "CANCELLED" || cancelled.platformFeeDisplay !== 0) {
        throw new Error(`Unexpected cancel outcome: ${cancelled.status}, fee=${cancelled.platformFeeDisplay}`);
      }
      return { orderId: order.id, asset: realAsset, depositStatus: cancelled.depositStatus, goodsStatus: cancelled.status, fee: cancelled.platformFeeDisplay };
    }
    const mf = new FaultMockFiber();
    const svc = new EscrowService({ sellerFiber: mf, dataDir: dir });
    const s1 = crypto.randomBytes(32);
    const h1 = "0x" + crypto.createHash("sha256").update(s1).digest("hex");
    const { order } = svc.createOrder({ sellerHandle: "@fm", itemName: "Refuse", amountCkb: 100, dispatchCost: 10, depositCkb: 10, depositPaymentHash: h1 });
    const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
    mf.setStatus(h1, "Received");
    mf.setStatus(sec.paymentHashHex, "Received");
    await svc.syncOrder(order.id);
    await svc.dispatchWithDepositPreimage(order.id, "0x" + s1.toString("hex"));
    const cancelled = await svc.cancelOrder(order.id);
    return { orderId: order.id, depositStatus: cancelled.depositStatus, goodsStatus: cancelled.status, fee: cancelled.platformFeeDisplay };
  });

  // Case 9: Browser offline then online retry (verifyHandoverEligibility 503 -> retry succeeds)
  await runCase("FM-09", "Transient connectivity loss during handover verification recovers cleanly on retry", "MOCKED_FIBER", async () => {
    const dir = makeTmpDir();
    const mf = new FaultMockFiber();
    const svc = new EscrowService({ sellerFiber: mf, dataDir: dir });
    const { order } = svc.createOrder({ sellerHandle: "@fm", itemName: "OfflineRetry", amountCkb: 50, dispatchCost: 0, depositCkb: 0 });
    const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
    mf.setStatus(sec.paymentHashHex, "Received");
    await svc.syncOrder(order.id);

    mf.offline = true;
    svc._syncCache.clear();
    let offlineStatus = null;
    try {
      await svc.verifyHandoverEligibility(order.id, sec.deliveryCode);
    } catch (e) {
      offlineStatus = e.statusCode;
    }
    if (offlineStatus !== 503) throw new Error(`Expected 503 while offline, got ${offlineStatus}`);

    mf.offline = false;
    svc._syncCache.clear();
    const retry = await svc.verifyHandoverEligibility(order.id, sec.deliveryCode);
    if (!retry.payable) throw new Error("Expected payable=true after reconnect");
    const settled = await svc.settleWithDeliveryCode(order.id, sec.deliveryCode);
    return { orderId: order.id, offlineStatus, retryPayable: retry.payable, finalStatus: settled.status };
  });

  const report = {
    generatedAt: new Date().toISOString(),
    realFnnAvailable: realFnnOnline,
    hubVersion,
    realAsset: realFnnOnline ? realAsset : null,
    summary: {
      total: cases.length,
      passed: cases.filter((c) => c.pass).length,
      failed: cases.filter((c) => !c.pass).length,
      realLocalFnnCases: cases.filter((c) => c.fiberMode === "REAL_LOCAL_FNN").length,
      mockedFaultCases: cases.filter((c) => c.fiberMode === "MOCKED_FIBER").length,
    },
    cases,
  };

  fs.mkdirSync("fixtures", { recursive: true });
  fs.writeFileSync("fixtures/failure_matrix.json", JSON.stringify(report, null, 2));
  console.log("\nSummary:", JSON.stringify(report.summary));
  if (report.summary.failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
