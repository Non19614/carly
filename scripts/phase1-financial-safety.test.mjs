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
  ALLOWED_DEPOSIT_RATES,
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
import { buildFinancialReconciliation, computeSellerVerifyAggregates } from "../packages/escrow-core/reconciliation.mjs";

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

async function createLockedOrder(svc, fiber, { amountCkb = 100, depositCkb = 10, dispatchCost = null, depositRatePct = null, asset = "CKB", payoutAddress = null } = {}) {
  const s1Bytes = crypto.randomBytes(32);
  const s1Hex = "0x" + s1Bytes.toString("hex");
  const effDispatchCost = dispatchCost !== null ? dispatchCost : depositCkb;
  const h1Hex = depositCkb > 0 ? "0x" + crypto.createHash("sha256").update(s1Bytes).digest("hex") : null;
  const { order, sellerToken } = svc.createOrder({
    sellerHandle: "@lagos_kicks",
    itemName: "Test Sneakers",
    asset,
    amountCkb,
    dispatchCost: effDispatchCost,
    depositCkb,
    ...(depositRatePct ? { depositRatePct } : {}),
    amountTusd: asset === "TUSD" ? amountCkb : null,
    depositTusd: asset === "TUSD" ? depositCkb : 0,
    depositPaymentHash: h1Hex,
    payoutAddress,
  });
  const secret = generateDeliverySecret({ orderId: order.id, derivationVersion: order.derivationVersion });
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
  svc._syncCache.clear();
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
  svc._syncCache.clear();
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

// =========================================================================
// 1.7–1.10 Auto-Forward Payout Attack Tests (Double Settle, Tampering, Empty Float, Restart)
// =========================================================================
const VALID_TESTNET_ADDR_A = "ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqtluwtr2kvklhu2q5kz9fsedtmsvummjtqrm4tu0";
const VALID_TESTNET_ADDR_B = "ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqdarsmpa6vx849h8vcnwtcv2sa88pwed7gdzn8pe";

test("1.7 Auto-forward double-settle idempotency: concurrent/repeated forwards produce exactly 1 broadcast", async () => {
  const dir = makeTmpDir();
  const fiber = new StubFiberNode();
  const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });
  const payout = new PayoutService({
    dataDir: dir,
    payoutKeyHex: "0x" + "11".repeat(32),
    payoutSalt: "test-salt",
    demoAddress: VALID_TESTNET_ADDR_A,
  });

  // Stub _executeWithdrawal to count broadcasts deterministically without hitting live RPC
  let broadcastCount = 0;
  payout._executeWithdrawal = async (order, body) => {
    broadcastCount += 1;
    await new Promise((r) => setTimeout(r, 25));
    const rec = {
      orderId: order.id,
      asset: "CKB",
      status: "SENT",
      settledTotalShannons: order.amountShannons,
      platformFeeBps: 50,
      platformFeeShannons: order.platformFeeShannons || "45000000",
      netAmountShannons: "9954800000",
      feeShannons: "200000",
      minCapacityCkb: 61,
      saltedAddressHash: "0x" + crypto.createHash("sha256").update(`test-salt|${VALID_TESTNET_ADDR_A}`).digest("hex"),
      isDemoAddress: false,
      autoForwarded: Boolean(body.autoForward),
      txHash: "0x" + "de".repeat(32),
      error: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    payout.payouts[order.id] = rec;
    payout._save();
    return rec;
  };

  const ord = await createLockedOrder(svc, fiber, { amountCkb: 100, depositCkb: 10, payoutAddress: VALID_TESTNET_ADDR_A });
  await svc.settleWithDeliveryCode(ord.orderId, ord.secret.deliveryCode);
  const rawOrder = svc.getOrder(ord.orderId);

  // Fire 5 parallel auto-forward calls (simulating double-settle / retry race)
  const results = await Promise.all(Array.from({ length: 5 }, () => payout.autoForwardOrder(rawOrder)));
  assert.equal(broadcastCount, 1);
  assert.equal(results.every((r) => r.ok && r.status === "FORWARDED"), true);
  assert.equal(results.every((r) => r.payout.txHash === "0x" + "de".repeat(32)), true);
  assert.equal(results.every((r) => r.payout.autoForwarded === true), true);

  // Subsequent repeat auto-forward must return idempotent=true with 0 extra broadcasts
  const second = await payout.autoForwardOrder(rawOrder);
  assert.equal(broadcastCount, 1);
  assert.equal(second.idempotent, true);
  assert.equal(second.status, "FORWARDED");
});

test("1.8 Auto-forward address tampering: rejects mainnet/malformed at creation and address redirection on withdraw", async () => {
  const dir = makeTmpDir();
  const fiber = new StubFiberNode();
  const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });
  const payout = new PayoutService({
    dataDir: dir,
    payoutKeyHex: "",
    payoutSalt: "test-salt",
    demoAddress: VALID_TESTNET_ADDR_A,
  });

  // Mainnet ckb1... address rejected at order creation
  assert.throws(
    () => svc.createOrder({
      sellerHandle: "@seller",
      itemName: "Sneakers",
      amountCkb: 100,
      depositCkb: 0,
      payoutAddress: "ckb1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqtluwtr2kvklhu2q5kz9fsedtmsvummjtqrm4tu0",
    }),
    /Mainnet payout addresses/
  );

  // Order created with immutable VALID_TESTNET_ADDR_A cannot be redirected to VALID_TESTNET_ADDR_B
  const ord = await createLockedOrder(svc, fiber, { amountCkb: 100, depositCkb: 0, payoutAddress: VALID_TESTNET_ADDR_A });
  await svc.settleWithDeliveryCode(ord.orderId, ord.secret.deliveryCode);
  const rawOrder = svc.getOrder(ord.orderId);

  await assert.rejects(
    () => payout.withdrawOrder(rawOrder, { address: VALID_TESTNET_ADDR_B }),
    (err) => err.code === "PAYOUT_ADDRESS_LOCKED" && err.statusCode === 409
  );
});

test("1.9 Auto-forward empty float fallback: settlement stays SETTLED and reconciliation preserves full seller liability", async () => {
  const dir = makeTmpDir();
  const fiber = new StubFiberNode();
  const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });
  // Empty / unconfigured float key
  const payout = new PayoutService({
    dataDir: dir,
    payoutKeyHex: "",
    payoutSalt: "test-salt",
    demoAddress: VALID_TESTNET_ADDR_A,
  });

  const ord = await createLockedOrder(svc, fiber, { amountCkb: 100, depositCkb: 0, payoutAddress: VALID_TESTNET_ADDR_A });
  await svc.settleWithDeliveryCode(ord.orderId, ord.secret.deliveryCode);
  const rawOrder = svc.getOrder(ord.orderId);

  const af = await payout.autoForwardOrder(rawOrder);
  assert.equal(af.attempted, true);
  assert.equal(af.ok, false);
  assert.equal(af.status, "FAILED_FALLBACK");
  assert.equal(af.code, "PAYOUT_FLOAT_UNCONFIGURED");

  const updated = svc.recordAutoForwardOutcome(ord.orderId, { status: af.status, error: af.error });
  assert.equal(updated.status, "SETTLED");
  assert.equal(updated.autoForwardStatus, "FAILED_FALLBACK");

  // Reconciliation must show 0 anomalies, 1 fallback order, and full 99.5 CKB available liability
  const recon = buildFinancialReconciliation({ orders: svc.orders, payouts: payout.payouts });
  assert.equal(recon.anomalies.length, 0);
  assert.equal(recon.assets.CKB.counts.autoForwardFallbackOrders, 1);
  assert.equal(recon.assets.CKB.display.availableSellerLiability, 99.5);
});

test("1.10 Auto-forward restart recovery: interrupted REQUESTED payout transitions to FAILED without double-broadcast", async () => {
  const dir = makeTmpDir();
  const fiber = new StubFiberNode();
  const svc1 = new EscrowService({ sellerFiber: fiber, dataDir: dir });
  const ord = await createLockedOrder(svc1, fiber, { amountCkb: 100, depositCkb: 0, payoutAddress: VALID_TESTNET_ADDR_A });
  await svc1.settleWithDeliveryCode(ord.orderId, ord.secret.deliveryCode);

  // Simulate crash right after writing REQUESTED (before broadcast returned txHash)
  const p1 = new PayoutService({ dataDir: dir, payoutKeyHex: "", payoutSalt: "test-salt", demoAddress: VALID_TESTNET_ADDR_A });
  p1.payouts[ord.orderId] = {
    orderId: ord.orderId,
    asset: "CKB",
    status: "REQUESTED",
    settledTotalShannons: "10000000000",
    platformFeeBps: 50,
    platformFeeShannons: "50000000",
    netAmountShannons: "9949800000",
    feeShannons: "200000",
    minCapacityCkb: 61,
    saltedAddressHash: "0x" + "bb".repeat(32),
    isDemoAddress: false,
    autoForwarded: true,
    txHash: null,
    error: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  p1._save();

  // Restart PayoutService & reconcile
  const p2 = new PayoutService({ dataDir: dir, payoutKeyHex: "", payoutSalt: "test-salt", demoAddress: VALID_TESTNET_ADDR_A });
  await p2.reconcilePendingPayouts();
  const recovered = p2.getPayoutForOrder(ord.orderId);
  assert.equal(recovered.status, "FAILED");
  assert.match(recovered.error, /Interrupted before broadcast/);

  // Reconciliation stays clean with 0 anomalies and full liability preserved for manual retry
  const recon = buildFinancialReconciliation({ orders: svc1.orders, payouts: p2.payouts });
  assert.equal(recon.anomalies.length, 0);
  assert.equal(recon.assets.CKB.display.availableSellerLiability, 99.5);
});

test("P1.1 Deposit bounded by dispatch cost: 35%/50% and deposit > dispatchCost rejected, forfeit matches hold", async () => {
  const dir = makeTmpDir();
  const fiber = new StubFiberNode();
  const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });

  // 35%, 50%, and any non-{10,20} cap must be rejected with 400 DEPOSIT_EXCEEDS_DISPATCH_POLICY
  for (const badRate of [0, 5, 15, 25, 30, 35, 50, 60, 100, -10, 12.5, "abc"]) {
    assert.throws(
      () =>
        svc.createOrder({
          sellerHandle: "@burnagadget",
          itemName: "iPhone 15",
          amountCkb: 100,
          dispatchCost: 10,
          depositRatePct: badRate,
          depositPaymentHash: "0x" + crypto.randomBytes(32).toString("hex"),
        }),
      (err) => err.statusCode === 400 && err.code === "DEPOSIT_EXCEEDS_DISPATCH_POLICY"
    );
  }

  // Missing dispatchCost when deposit > 0 rejected
  assert.throws(
    () =>
      svc.createOrder({
        sellerHandle: "@burnagadget",
        itemName: "iPhone 15",
        amountCkb: 100,
        depositCkb: 10,
        depositPaymentHash: "0x" + crypto.randomBytes(32).toString("hex"),
      }),
    (err) => err.statusCode === 400 && err.code === "DISPATCH_COST_REQUIRED"
  );

  // deposit > dispatchCost rejected
  assert.throws(
    () =>
      svc.createOrder({
        sellerHandle: "@burnagadget",
        itemName: "iPhone 15",
        amountCkb: 200,
        dispatchCost: 5,
        depositCkb: 15,
        depositPaymentHash: "0x" + crypto.randomBytes(32).toString("hex"),
      }),
    (err) => err.statusCode === 400 && err.code === "DEPOSIT_EXCEEDS_DISPATCH_POLICY"
  );

  // Allowed caps (10, 20) bounded by min(dispatchCost, cap%)
  for (const cap of ALLOWED_DEPOSIT_RATES) {
    const h1 = "0x" + crypto.randomBytes(32).toString("hex");
    const { order } = svc.createOrder({
      sellerHandle: "@burnagadget",
      itemName: `Gadget ${cap}% cap`,
      amountCkb: 200,
      dispatchCost: 50,
      depositRatePct: cap,
      depositPaymentHash: h1,
    });
    const expectedDepositCkb = Math.min(50, (200 * cap) / 100);
    const expectedDepositShannons = (BigInt(expectedDepositCkb) * SHANNONS_PER_CKB).toString();
    assert.equal(order.depositRatePct, cap);
    assert.equal(order.depositCkb, expectedDepositCkb);
    assert.equal(order.depositShannons, expectedDepositShannons);
    assert.equal(order.forfeitAmountBaseUnits, expectedDepositShannons);
    assert.equal(order.goodsCkb, 200 - expectedDepositCkb);

    const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: order.derivationVersion });
    await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
    const depInv = fiber.invoices.get(h1.toLowerCase());
    assert.equal(BigInt(depInv.amountHex).toString(), order.forfeitAmountBaseUnits);
  }
});

test("P1.2 + P1.3: Authenticated HANDOVER_ATTEMPT logs zero secrets, preserves hash chain, and feeds protocol-provable aggregates", async () => {
  const dir = makeTmpDir();
  const fiber = new StubFiberNode();
  const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });

  // Order 1: Settled cleanly (own wallet)
  const ord1 = await createLockedOrder(svc, fiber, { amountCkb: 100, depositCkb: 20, dispatchCost: 20 });
  await svc.verifyHandoverEligibility(ord1.orderId, { codeMatchedLocally: true }, { authorizedRole: "seller", tokenKey: "seller:tok1" });
  await svc.settleWithDeliveryCode(ord1.orderId, ord1.secret.deliveryCode, { authorizedRole: "seller", tokenKey: "seller:tok1" });

  // Order 2: Dispatched then expired (refunded post-dispatch)
  const ord2 = await createLockedOrder(svc, fiber, { amountCkb: 100, depositCkb: 10, dispatchCost: 10 });
  await svc.dispatchWithDepositPreimage(ord2.orderId, ord2.s1Hex);
  const wrongSec = generateDeliverySecret({ orderId: ord2.orderId, derivationVersion: 2 });
  await svc.verifyHandoverEligibility(ord2.orderId, { codeMatchedLocally: false }, { authorizedRole: "rider", tokenKey: "rider:tok2" });
  await assert.rejects(
    () => svc.settleWithDeliveryCode(ord2.orderId, wrongSec.deliveryCode, { authorizedRole: "rider", tokenKey: "rider:tok2" }),
    (err) => err instanceof FiberRpcError && err.rpcMessage === "Hash mismatch"
  );
  fiber.expireInvoice(ord2.secret.paymentHashHex);
  await svc.syncOrder(ord2.orderId);

  // Order 3: Cancelled pre-dispatch (refunded pre-dispatch)
  const ord3 = await createLockedOrder(svc, fiber, { amountCkb: 50, depositCkb: 10, dispatchCost: 10 });
  await svc.cancelOrder(ord3.orderId, { preDispatchOnly: true, initiatedBy: "buyer" });

  // Verify HANDOVER_ATTEMPT events exist, carry timestamps, and NEVER contain any secret material
  const events = svc.getPublicVerifyLog();
  const attempts = events.filter((e) => e.type === "HANDOVER_ATTEMPT");
  assert.ok(attempts.length >= 3, "Expected HANDOVER_ATTEMPT events for authenticated verify and wrong-code settle");
  for (const a of attempts) {
    assert.ok(typeof a.timestamp === "string" && a.timestamp.length > 10);
    const serialized = JSON.stringify(a);
    assert.equal(serialized.includes(ord1.secret.deliveryCode), false);
    assert.equal(serialized.includes(ord1.secret.preimageHex), false);
    assert.equal(serialized.includes(ord2.secret.deliveryCode), false);
    assert.equal(serialized.includes(ord2.secret.preimageHex), false);
    assert.equal(serialized.includes(wrongSec.deliveryCode), false);
    assert.equal(serialized.includes(wrongSec.preimageHex), false);
  }

  // Verify entire SHA-256 hash chain still verifies cleanly
  let prev = "0x" + "00".repeat(32);
  for (const ev of events) {
    assert.equal(ev.prevHash, prev);
    const { prevHash, entryHash, ...payload } = ev;
    assert.equal(hashChainEntry(prevHash, payload), entryHash);
    prev = entryHash;
  }

  // Verify P1.3 protocol-provable aggregates (no buyer identity, no expiredAfterHandoverAttempt)
  const aggs = computeSellerVerifyAggregates(events);
  assert.equal(aggs.length, 1);
  assert.equal(aggs[0].sellerHandle, "@lagos_kicks");
  assert.equal(aggs[0].settled, 1);
  assert.equal(aggs[0].refundedBeforeDispatch, 1);
  assert.equal(aggs[0].refundedAfterDispatch, 1);
  assert.equal("expiredAfterHandoverAttempt" in aggs[0], false);
  assert.equal("buyerToken" in aggs[0], false);
  assert.equal("buyerId" in aggs[0], false);
});
