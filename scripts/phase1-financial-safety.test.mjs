/**
 * Carly Phase 1 — Financial Safety, Race Condition, Reconciliation & Crash Recovery Test Suite
 *
 * Uses a deterministic in-process Fiber RPC stub to simulate exact fnn v0.10.1 error codes
 * (-32000 Hash mismatch, Invoice is expired, Invoice is already cancelled, Invoice is already paid),
 * hub outages, concurrent settlement races, and mid-settlement crashes.
 */

import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  CKB_DECIMALS,
  PLATFORM_FEE_BPS,
  SHANNONS_PER_CKB,
  TEST_TUSD_BASE_UNITS,
  TEST_TUSD_DECIMALS,
  TEST_TUSD_UDT_SCRIPT,
  computePlatformFeeBaseUnits,
  parseDecimalToBaseUnits,
} from "../packages/escrow-core/constants.mjs";
import { generateDeliverySecret, sha256Hex, hashChainEntry } from "../packages/escrow-core/crypto.mjs";
import { FiberRpcError } from "../packages/escrow-core/fiber-client.mjs";
import { EscrowService } from "../packages/escrow-core/escrow-service.mjs";
import { PayoutService, computePlatformFeeForOrder } from "../packages/escrow-core/payout-service.mjs";
import { buildFinancialReconciliation } from "../packages/escrow-core/reconciliation.mjs";

function makeTmpDir(prefix = "carly-p1-") {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

/**
 * Deterministic in-process fnn v0.10.1 stub enforcing SHA-256 preimage verification
 * and exact invoice state transitions (Open -> Received -> Paid | Cancelled | Expired).
 */
class StubFiberNode {
  constructor() {
    this.invoices = new Map(); // hash -> { status, amountHex, paymentPreimage, udtTypeScript }
    this.offline = false;
    this.settleDelayMs = 0;
    this.settleCalls = 0;
    this.dropResponseAfterSettle = false;
  }

  _checkOnline(method) {
    if (this.offline) {
      throw new Error(`ECONNREFUSED: Hub offline during ${method}`);
    }
  }

  async newHoldInvoice({ amountHex, paymentHash, udtTypeScript = null }) {
    this._checkOnline("new_invoice");
    const h = paymentHash.toLowerCase();
    this.invoices.set(h, {
      status: "Open",
      amountHex,
      paymentHash: h,
      paymentPreimage: null,
      udtTypeScript,
    });
    return { invoice_address: `fibt1_stub_${h.slice(2, 18)}` };
  }

  // Test helper: simulate buyer locking hold invoice
  lockInvoice(paymentHash) {
    const inv = this.invoices.get(paymentHash.toLowerCase());
    if (!inv) throw new Error("Invoice not found");
    inv.status = "Received";
  }

  // Test helper: simulate TLC expiry
  expireInvoice(paymentHash) {
    const inv = this.invoices.get(paymentHash.toLowerCase());
    if (!inv) throw new Error("Invoice not found");
    inv.status = "Expired";
  }

  async getInvoice(paymentHash) {
    this._checkOnline("get_invoice");
    const inv = this.invoices.get(paymentHash.toLowerCase());
    if (!inv) throw new FiberRpcError("get_invoice", { code: -32000, message: "Invoice not found" });
    return {
      status: inv.status,
      payment_preimage: inv.paymentPreimage,
    };
  }

  async settleInvoice(paymentHash, paymentPreimage) {
    this._checkOnline("settle_invoice");
    this.settleCalls += 1;
    if (this.settleDelayMs > 0) {
      await new Promise((r) => setTimeout(r, this.settleDelayMs));
    }
    const h = paymentHash.toLowerCase();
    const inv = this.invoices.get(h);
    if (!inv) throw new FiberRpcError("settle_invoice", { code: -32000, message: "Invoice not found" });
    if (inv.status === "Paid") {
      throw new FiberRpcError("settle_invoice", { code: -32000, message: "Invoice is already paid" });
    }
    if (inv.status === "Cancelled") {
      throw new FiberRpcError("settle_invoice", { code: -32000, message: "Invoice is already cancelled" });
    }
    if (inv.status === "Expired") {
      throw new FiberRpcError("settle_invoice", { code: -32000, message: "Invoice is expired" });
    }
    if (inv.status !== "Received") {
      throw new FiberRpcError("settle_invoice", { code: -32000, message: "Invoice is not received" });
    }
    if (sha256Hex(paymentPreimage).toLowerCase() !== h) {
      throw new FiberRpcError("settle_invoice", { code: -32000, message: "Hash mismatch" });
    }
    inv.status = "Paid";
    inv.paymentPreimage = paymentPreimage;
    if (this.dropResponseAfterSettle) {
      throw new Error("Simulated network drop after Fiber committed settlement");
    }
    return {};
  }

  async cancelInvoice(paymentHash) {
    this._checkOnline("cancel_invoice");
    const inv = this.invoices.get(paymentHash.toLowerCase());
    if (!inv) throw new FiberRpcError("cancel_invoice", { code: -32000, message: "Invoice not found" });
    if (inv.status === "Paid") {
      throw new FiberRpcError("cancel_invoice", { code: -32000, message: "Invoice is already paid" });
    }
    inv.status = "Cancelled";
    return {};
  }
}

async function createLockedOrder(svc, fiber, { amountCkb = 100, depositCkb = 10, asset = "CKB" } = {}) {
  const s1Bytes = crypto.randomBytes(32);
  const s1Hex = "0x" + s1Bytes.toString("hex");
  const h1Hex = depositCkb > 0 ? "0x" + crypto.createHash("sha256").update(s1Bytes).digest("hex") : null;
  const { order, sellerToken } = svc.createOrder({
    sellerHandle: "@lagos_kicks",
    itemName: "Test Sneakers",
    asset,
    amountCkb,
    depositCkb,
    amountTusd: asset === "TUSD" ? amountCkb : null,
    depositTusd: asset === "TUSD" ? depositCkb : 0,
    depositPaymentHash: h1Hex,
  });
  const secret = generateDeliverySecret();
  const { buyerToken } = await svc.issueHoldInvoice(order.id, secret.paymentHashHex);
  if (h1Hex) fiber.lockInvoice(h1Hex);
  fiber.lockInvoice(secret.paymentHashHex);
  await svc.syncOrder(order.id);
  return { orderId: order.id, sellerToken, buyerToken, s1Hex, h1Hex, secret };
}

test("1.1 Payment authorization: wrong code, missing code, cross-order code, replay, and zero secret leaks", async () => {
  const dir = makeTmpDir();
  const fiber = new StubFiberNode();
  const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });

  const ordA = await createLockedOrder(svc, fiber);
  const ordB = await createLockedOrder(svc, fiber);

  // Zero secret leaks on disk or sanitized output while LOCKED
  const rawOrders = fs.readFileSync(path.join(dir, "orders.json"), "utf8");
  const rawEvents = fs.readFileSync(path.join(dir, "events.json"), "utf8");
  assert.equal(rawOrders.includes(ordA.secret.preimageHex), false);
  assert.equal(rawOrders.includes(ordA.secret.deliveryCode), false);
  assert.equal(rawOrders.includes(ordA.s1Hex), false);
  assert.equal(rawEvents.includes(ordA.secret.preimageHex), false);
  assert.equal(rawOrders.includes(ordA.sellerToken), false);
  assert.equal(rawOrders.includes(ordA.buyerToken), false);

  // Missing code -> 400
  await assert.rejects(() => svc.settleWithDeliveryCode(ordA.orderId, ""), /required/);

  // Wrong code -> Fiber Hash mismatch; order stays LOCKED
  const fake = generateDeliverySecret();
  await assert.rejects(
    () => svc.settleWithDeliveryCode(ordA.orderId, fake.deliveryCode),
    (err) => err instanceof FiberRpcError && err.code === -32000 && err.rpcMessage === "Hash mismatch"
  );
  assert.equal(svc.getOrder(ordA.orderId).status, "LOCKED");

  // Cross-order code (order B's code submitted to order A) -> Fiber Hash mismatch
  await assert.rejects(
    () => svc.settleWithDeliveryCode(ordA.orderId, ordB.secret.deliveryCode),
    (err) => err instanceof FiberRpcError && err.rpcMessage === "Hash mismatch"
  );
  assert.equal(svc.getOrder(ordA.orderId).status, "LOCKED");

  // Valid code settles cleanly
  const settled = await svc.settleWithDeliveryCode(ordA.orderId, ordA.secret.deliveryCode);
  assert.equal(settled.status, "SETTLED");

  // Replayed release request after settlement -> Fiber rejects already paid
  await assert.rejects(
    () => svc.settleWithDeliveryCode(ordA.orderId, ordA.secret.deliveryCode),
    (err) => err instanceof FiberRpcError && err.rpcMessage === "Invoice is already paid"
  );
});

test("1.1 + 1.2 Concurrent settlement attempts coalesce into ONE Fiber call and ONE event", async () => {
  const dir = makeTmpDir();
  const fiber = new StubFiberNode();
  fiber.settleDelayMs = 40;
  const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });

  const ord = await createLockedOrder(svc, fiber, { amountCkb: 100, depositCkb: 10 });

  // Simulate two devices submitting the exact same valid release code simultaneously
  const [r1, r2, r3] = await Promise.all([
    svc.settleWithDeliveryCode(ord.orderId, ord.secret.deliveryCode),
    svc.settleWithDeliveryCode(ord.orderId, ord.secret.deliveryCode),
    svc.settleWithDeliveryCode(ord.orderId, ord.secret.deliveryCode),
  ]);

  assert.equal(fiber.settleCalls, 1, "Must issue exactly one settle_invoice RPC call");
  assert.equal(r1.status, "SETTLED");
  assert.equal(r2.status, "SETTLED");
  assert.equal(r3.status, "SETTLED");
  const settledEvents = svc.getEventsForOrder(ord.orderId).filter((e) => e.type === "GOODS_HOLD_SETTLED");
  assert.equal(settledEvents.length, 1, "Must log GOODS_HOLD_SETTLED exactly once");
  assert.equal(r1.platformFeeShannons, "45000000"); // 0.5% of 90 CKB goods
});

test("1.2 Prevent expired/cancelled/offline handover: never authorizes handover on hash match alone", async () => {
  const dir = makeTmpDir();
  const fiber = new StubFiberNode();
  const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });

  // Case 1: LOCKED order + valid code -> payable=true, handoverAuthorized=false (must settle first!)
  const ord1 = await createLockedOrder(svc, fiber);
  const v1 = await svc.verifyHandoverEligibility(ord1.orderId, ord1.secret.deliveryCode);
  assert.equal(v1.codeValid, true);
  assert.equal(v1.payable, true);
  assert.equal(v1.handoverAuthorized, false);

  // Case 2: Payment expires BEFORE verification -> valid code MUST NOT authorize handover
  fiber.expireInvoice(ord1.secret.paymentHashHex);
  const vExpired = await svc.verifyHandoverEligibility(ord1.orderId, ord1.secret.deliveryCode);
  assert.equal(vExpired.codeValid, true);
  assert.equal(vExpired.fiberStatus, "Expired");
  assert.equal(vExpired.payable, false);
  assert.equal(vExpired.handoverAuthorized, false);
  assert.equal(svc.getOrder(ord1.orderId).status, "EXPIRED");
  assert.equal(svc.getOrder(ord1.orderId).platformFeeShannons, "0");

  // Case 3: Payment expires DURING race (after verification, before settle) -> settle fails & syncs EXPIRED
  const ordRace = await createLockedOrder(svc, fiber);
  const vRace = await svc.verifyHandoverEligibility(ordRace.orderId, ordRace.secret.deliveryCode);
  assert.equal(vRace.payable, true);
  fiber.expireInvoice(ordRace.secret.paymentHashHex);
  await assert.rejects(
    () => svc.settleWithDeliveryCode(ordRace.orderId, ordRace.secret.deliveryCode),
    (err) => err instanceof FiberRpcError && err.rpcMessage === "Invoice is expired"
  );
  assert.equal(svc.getOrder(ordRace.orderId).status, "EXPIRED");

  // Case 4: Seller cancels during verification -> valid code MUST NOT authorize handover
  const ordCancel = await createLockedOrder(svc, fiber);
  await svc.cancelOrder(ordCancel.orderId);
  const vCancel = await svc.verifyHandoverEligibility(ordCancel.orderId, ordCancel.secret.deliveryCode);
  assert.equal(vCancel.codeValid, true);
  assert.equal(vCancel.payable, false);
  assert.equal(vCancel.handoverAuthorized, false);
  await assert.rejects(
    () => svc.settleWithDeliveryCode(ordCancel.orderId, ordCancel.secret.deliveryCode),
    (err) => err instanceof FiberRpcError && err.rpcMessage === "Invoice is already cancelled"
  );

  // Case 5: Hub unavailable -> fails safely with 503 HUB_UNAVAILABLE
  const ordOffline = await createLockedOrder(svc, fiber);
  fiber.offline = true;
  await assert.rejects(
    () => svc.verifyHandoverEligibility(ordOffline.orderId, ordOffline.secret.deliveryCode),
    (err) => err.statusCode === 503 && err.code === "HUB_UNAVAILABLE"
  );
  fiber.offline = false;

  // Case 6: Confirmed Paid -> handoverAuthorized=true
  await svc.settleWithDeliveryCode(ordOffline.orderId, ordOffline.secret.deliveryCode);
  const vPaid = await svc.verifyHandoverEligibility(ordOffline.orderId, ordOffline.secret.deliveryCode);
  assert.equal(vPaid.handoverAuthorized, true);
  assert.equal(vPaid.fiberStatus, "Paid");
});

test("1.3 Seller withdrawal security: rejects tampered asset/fee/amount and address redirection", async () => {
  const dir = makeTmpDir();
  const demoAddr = "ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqtluwtr2kvklhu2q5kz9fsedtmsvummjtqrm4tu0";
  const otherAddr = "ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqfv47thenue9glgjz57253hgntlm4fgn5s2l2dnx";
  const ps = new PayoutService({
    dataDir: dir,
    payoutKeyHex: "",
    payoutSalt: "test-salt",
    demoAddress: demoAddr,
  });

  const settledOrder = {
    id: "ord_aaaaaaaaaaaaaaaa",
    asset: "CKB",
    status: "SETTLED",
    depositStatus: "SETTLED",
    amountShannons: "10000000000",
    depositShannons: "1000000000",
    platformFeeShannons: "45000000",
  };

  // Tampered asset rejected
  await assert.rejects(
    () => ps.withdrawOrder(settledOrder, { address: demoAddr, asset: "TUSD" }),
    (err) => err.statusCode === 400 && err.code === "TAMPERED_ASSET"
  );

  // Tampered platform fee rejected
  await assert.rejects(
    () => ps.withdrawOrder(settledOrder, { address: demoAddr, platformFeeBps: 0 }),
    (err) => err.statusCode === 400 && err.code === "TAMPERED_FEE"
  );

  // Tampered amount rejected
  await assert.rejects(
    () => ps.withdrawOrder(settledOrder, { address: demoAddr, amountCkb: 500 }),
    (err) => err.statusCode === 400 && err.code === "TAMPERED_AMOUNT"
  );

  // Unsettled / cancelled / expired order rejected
  for (const badStatus of ["LOCKED", "CANCELLED", "EXPIRED"]) {
    await assert.rejects(
      () => ps.withdrawOrder({ ...settledOrder, status: badStatus }, { address: demoAddr }),
      (err) => err.statusCode === 409 && err.code === "NOT_SETTLED"
    );
  }

  // Existing SENT payout: same address is idempotent, different address is rejected (409 PAYOUT_ADDRESS_MISMATCH)
  const saltedA = "0x" + crypto.createHash("sha256").update(`test-salt|${demoAddr}`).digest("hex");
  ps.payouts[settledOrder.id] = {
    orderId: settledOrder.id,
    asset: "CKB",
    status: "SENT",
    settledTotalShannons: "10000000000",
    platformFeeBps: 50,
    platformFeeShannons: "45000000",
    netAmountShannons: "9954800000",
    feeShannons: "200000",
    saltedAddressHash: saltedA,
    txHash: "0x" + "11".repeat(32),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const idem = await ps.withdrawOrder(settledOrder, { address: demoAddr });
  assert.equal(idem.idempotent, true);
  assert.equal(idem.payout.txHash, "0x" + "11".repeat(32));

  await assert.rejects(
    () => ps.withdrawOrder(settledOrder, { address: otherAddr }),
    (err) => err.statusCode === 409 && err.code === "PAYOUT_ADDRESS_MISMATCH"
  );
});

test("1.4 Financial reconciliation: separates CKB & TUSD, excludes locked holds, and detects anomalies", () => {
  const orders = {
    ord_ckb_locked: {
      id: "ord_ckb_locked",
      asset: "CKB",
      status: "LOCKED",
      depositStatus: "LOCKED",
      amountShannons: (100n * SHANNONS_PER_CKB).toString(),
      depositShannons: (10n * SHANNONS_PER_CKB).toString(),
    },
    ord_ckb_settled: {
      id: "ord_ckb_settled",
      asset: "CKB",
      status: "SETTLED",
      depositStatus: "SETTLED",
      amountShannons: (100n * SHANNONS_PER_CKB).toString(),
      depositShannons: (10n * SHANNONS_PER_CKB).toString(),
      platformFeeShannons: "45000000", // 0.5% of 90 CKB goods
    },
    ord_tusd_settled: {
      id: "ord_tusd_settled",
      asset: "TUSD",
      status: "SETTLED",
      depositStatus: "SETTLED",
      amountShannons: (50n * TEST_TUSD_BASE_UNITS).toString(),
      depositShannons: (5n * TEST_TUSD_BASE_UNITS).toString(),
      platformFeeShannons: "225000", // 0.5% of 45 TUSD goods
    },
    ord_tusd_cancelled: {
      id: "ord_tusd_cancelled",
      asset: "TUSD",
      status: "CANCELLED",
      depositStatus: "CANCELLED",
      amountShannons: (50n * TEST_TUSD_BASE_UNITS).toString(),
      depositShannons: (5n * TEST_TUSD_BASE_UNITS).toString(),
      platformFeeShannons: "0",
    },
  };

  const payouts = {
    ord_tusd_settled: {
      orderId: "ord_tusd_settled",
      asset: "TUSD",
      status: "CONFIRMED",
      netAmountShannons: "49775000", // 50 - 0.225 = 49.775 TUSD
      feeShannons: "200000",
    },
  };

  // Healthy reconciliation when L1 float covers available CKB liability (99.55 CKB) and TUSD liability (0 TUSD)
  const healthy = buildFinancialReconciliation({
    orders,
    payouts,
    floatBalances: {
      configured: true,
      ckbShannons: (500n * SHANNONS_PER_CKB).toString(),
      tusdBaseUnits: "0",
    },
  });
  assert.equal(healthy.healthy, true);
  assert.equal(healthy.anomalies.length, 0);
  // Locked 90 CKB goods + 10 CKB deposit are NOT in availableSellerLiability!
  assert.equal(healthy.assets.CKB.baseUnits.lockedGoodsHold, (90n * SHANNONS_PER_CKB).toString());
  assert.equal(healthy.assets.CKB.baseUnits.availableSellerLiability, "9955000000"); // 99.55 CKB
  assert.equal(healthy.assets.CKB.baseUnits.platformFeesEarned, "45000000"); // 0.45 CKB
  assert.equal(healthy.assets.TUSD.baseUnits.availableSellerLiability, "0");
  assert.equal(healthy.assets.TUSD.baseUnits.platformFeesEarned, "225000");
  assert.equal(healthy.assets.TUSD.baseUnits.refundedAndExpired, (50n * TEST_TUSD_BASE_UNITS).toString());

  // Unhealthy reconciliation: insufficient float reserve + fee tampering + over-withdrawal
  const broken = buildFinancialReconciliation({
    orders: {
      ...orders,
      ord_bad_fee: {
        id: "ord_bad_fee",
        asset: "CKB",
        status: "CANCELLED",
        amountShannons: (100n * SHANNONS_PER_CKB).toString(),
        depositShannons: "0",
        platformFeeShannons: "50000000", // Illegal fee on cancelled order!
      },
    },
    payouts: {
      ...payouts,
      ord_ckb_settled: {
        orderId: "ord_ckb_settled",
        asset: "CKB",
        status: "SENT",
        netAmountShannons: (120n * SHANNONS_PER_CKB).toString(), // Over-withdrawn!
        feeShannons: "200000",
      },
    },
    floatBalances: {
      configured: true,
      ckbShannons: "0",
      tusdBaseUnits: "0",
    },
  });
  assert.equal(broken.healthy, false);
  const codes = new Set(broken.anomalies.map((a) => a.code));
  assert.ok(codes.has("NONZERO_FEE_ON_UNSETTLED_ORDER"));
  assert.ok(codes.has("OVER_WITHDRAWN_ORDER"));
  assert.ok(codes.has("NEGATIVE_AVAILABLE_LIABILITY"));
});

test("1.5 Platform fee arithmetic & exact decimal parsing (small, rounding, large amounts)", () => {
  assert.equal(PLATFORM_FEE_BPS, 50);
  // Small amounts & floor rounding
  assert.equal(computePlatformFeeBaseUnits(0n), 0n);
  assert.equal(computePlatformFeeBaseUnits(1n), 0n);
  assert.equal(computePlatformFeeBaseUnits(199n), 0n);
  assert.equal(computePlatformFeeBaseUnits(200n), 1n);
  assert.equal(computePlatformFeeBaseUnits(399n), 1n);
  assert.equal(computePlatformFeeBaseUnits(400n), 2n);

  // Large amount (10,000,000 CKB) without float overflow
  const large = parseDecimalToBaseUnits("10000000.12345678", CKB_DECIMALS);
  assert.equal(large, 1000000012345678n);
  assert.equal(computePlatformFeeBaseUnits(large), (large * 50n) / 10_000n);

  // TUSD precision
  assert.equal(parseDecimalToBaseUnits("45", TEST_TUSD_DECIMALS), 45_000_000n);
  assert.equal(computePlatformFeeBaseUnits(45_000_000n), 225_000n); // 0.225 TUSD
  assert.throws(() => parseDecimalToBaseUnits("1.1234567", TEST_TUSD_DECIMALS), /exceeds max precision/);
  assert.throws(() => parseDecimalToBaseUnits("-5", CKB_DECIMALS), /Invalid non-negative/);
});

test("1.6 Crash recovery: missed settle response recovers fee + single event on sync & reload", async () => {
  const dir = makeTmpDir();
  const fiber = new StubFiberNode();
  const svc1 = new EscrowService({ sellerFiber: fiber, dataDir: dir });

  const ord = await createLockedOrder(svc1, fiber, { amountCkb: 100, depositCkb: 10 });

  // Simulate settlement succeeding on Fiber, then network/backend crash before response reaches caller
  fiber.dropResponseAfterSettle = true;
  await assert.rejects(() => svc1.settleWithDeliveryCode(ord.orderId, ord.secret.deliveryCode), /Simulated network drop/);
  fiber.dropResponseAfterSettle = false;

  // Simulate full backend restart loading persisted atomic JSON files from disk
  const svc2 = new EscrowService({ sellerFiber: fiber, dataDir: dir });
  const recovered = await svc2.syncOrder(ord.orderId);
  assert.equal(recovered.status, "SETTLED");
  assert.equal(recovered.platformFeeShannons, "45000000");
  assert.equal(recovered.platformFeeDisplay, 0.45);
  assert.equal(computePlatformFeeForOrder(recovered), 45_000_000n);

  // Repeated syncOrder() calls must NEVER double-collect fee or duplicate GOODS_HOLD_SETTLED event
  await svc2.syncOrder(ord.orderId);
  await svc2.syncOrder(ord.orderId);
  const settledEvents = svc2.getEventsForOrder(ord.orderId).filter((e) => e.type === "GOODS_HOLD_SETTLED");
  assert.equal(settledEvents.length, 1);

  // Verify entire event log hash chain remains intact after crash & recovery
  let prev = "0x" + "00".repeat(32);
  for (const ev of svc2.getPublicVerifyLog()) {
    assert.equal(ev.prevHash, prev);
    const { prevHash, entryHash, ...payload } = ev;
    assert.equal(hashChainEntry(prevHash, payload), entryHash);
    prev = entryHash;
  }
});
