import { canonicalSellerCreate } from "./shared.mjs";
/**
 * Carly Escrow Core — Pure Domain State Machine + Append-Only Hash-Chained Event Log (M4 + M7)
 *
 * Protocol invariants:
 * - Goods hold (H2 = sha256(S2)): Server NEVER generates or stores buyer secret S2 prior to reveal.
 * - Dispatch deposit (H1 = sha256(S1)): Seller-side holds unique 256-bit CSPRNG S1 per order,
 *   capped at <= 20% of order total, refundable until dispatch (settle_invoice(H1, S1)).
 * - Neutral protocol record: records factual state transitions only (no fault labels), plus
 *   optional short statements from seller/buyer.
 * - Authorization: 128-bit CSPRNG orderId, sellerToken (hashed), and buyerToken (hashed).
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  ALLOWED_DEPOSIT_CAP_PCTS,
  CKB_DECIMALS,
  DEFAULT_CHECKOUT_EXPIRY_SECS,
  DEFAULT_DEPOSIT_CAP_PCT,
  DEFAULT_FINAL_EXPIRY_DELTA_MS,
  PLATFORM_FEE_BPS,
  SHANNONS_PER_CKB,
  TEST_TUSD_BASE_UNITS,
  TEST_TUSD_DECIMALS,
  TEST_TUSD_UDT_SCRIPT,
  computeDeposit,
  computePlatformFeeBaseUnits,
  parseDecimalToBaseUnits,
  validateDeliveryWindowMs,
} from "./constants.mjs";
import {
  decodeDeliveryCode,
  deriveSellerIdFromSpki,
  hashChainEntry,
  verifyPreimage,
  verifySellerSignature,
} from "./crypto.mjs";

const GENESIS_HASH = "0x" + "00".repeat(32);
export const MAX_DEPOSIT_RATIO = 0.2; // Hard cap: dispatch deposit <= min(dispatchCost, 20% of order)
export const MAX_HANDOVER_ATTEMPTS_PER_ORDER = 10;
export const SYNC_CACHE_TTL_MS = 3_000; // 3s per-order syncOrder cache to prevent RPC amplification
export const FNN_RANDOM_EXPIRY_RESERVE_MS = 14_400_000; // 4h hardcoded reserve in fnn v0.10.1

function sha256Utf8Hex(str) {
  return crypto.createHash("sha256").update(str, "utf8").digest("hex");
}

function timingSafeHashMatch(candidate, expectedHex) {
  if (!candidate || typeof candidate !== "string" || !expectedHex) return false;
  const candBuf = crypto.createHash("sha256").update(candidate, "utf8").digest();
  const expBuf = Buffer.from(expectedHex, "hex");
  if (candBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(candBuf, expBuf);
}

export class EscrowService {
  constructor({ sellerFiber, demoBuyerFiber = null, dataDir = "data" }) {
    this.sellerFiber = sellerFiber;
    this.demoBuyerFiber = demoBuyerFiber;
    this.dataDir = path.resolve(dataDir);
    fs.mkdirSync(this.dataDir, { recursive: true });
    this.ordersFile = path.join(this.dataDir, "orders.json");
    this.eventsFile = path.join(this.dataDir, "events.json");
    this.stateFile = path.join(this.dataDir, "state.json");
    this.anchorFile = path.join(this.dataDir, "anchor.json");
    this.testersFile = path.join(this.dataDir, "outside-testers.json");
    // The snapshot is authoritative. Legacy files remain readable projections.
    // Fail closed on corruption rather than silently replacing financial state.
    const hasState = fs.existsSync(this.stateFile);
    const state = hasState
      ? JSON.parse(fs.readFileSync(this.stateFile, "utf8")) : null;
    if (hasState && (!state || state.version !== 1 || !state.orders || Array.isArray(state.orders)
      || typeof state.orders !== "object" || !Array.isArray(state.events))) {
      throw new Error("Invalid escrow state snapshot");
    }
    this.orders = state ? state.orders : this._loadJson(this.ordersFile, {});
    this.events = state ? state.events : this._loadJson(this.eventsFile, []);
    this.latestAnchor = this._loadJson(this.anchorFile, null);
    this.testerSessions = this._loadJson(this.testersFile, {});
    this.cancelInFlight = new Map();
    this.settleInFlight = new Map(); // orderId -> { preimageHex, promise }
    this._syncInFlight = new Map();
    this._syncCache = new Map(); // orderId -> { ts, result }
    this._handoverTokenRate = new Map(); // tokenKey -> number[] timestamps
    this.usedDepositHashes = new Set(
      Object.values(this.orders)
        .map((o) => o.depositPaymentHash?.toLowerCase())
        .filter(Boolean)
    );
  }

  _loadJson(filePath, fallback) {
    if (!fs.existsSync(filePath)) return fallback;
    try {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch {
      return fallback;
    }
  }

  _writeJsonAtomic(filePath, data) {
    const tmp = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    const fd = fs.openSync(tmp, "wx", 0o600);
    try {
      fs.writeFileSync(fd, JSON.stringify(data, null, 2));
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, filePath);
    const directory = fs.openSync(path.dirname(filePath), "r");
    try { fs.fsyncSync(directory); } finally { fs.closeSync(directory); }
  }

  _persist() {
    this._writeJsonAtomic(this.stateFile, { version: 1, orders: this.orders, events: this.events });
    this._writeJsonAtomic(this.ordersFile, this.orders);
    this._writeJsonAtomic(this.eventsFile, this.events);
  }

  _appendEvent(type, orderId, details) {
    const prevHash = this.events.length ? this.events[this.events.length - 1].entryHash : GENESIS_HASH;
    const payload = {
      seq: this.events.length + 1,
      timestamp: new Date().toISOString(),
      type,
      orderId,
      ...details,
    };
    const entryHash = hashChainEntry(prevHash, payload);
    const entry = { ...payload, prevHash, entryHash };
    this.events.push(entry);
    this._persist();
    return entry;
  }

  sanitizeOrder(order) {
    if (!order) return order;
    const {
      sellerTokenHash: _sellerTokenHash,
      buyerTokenHash: _buyerTokenHash,
      riderTokenHash: _riderTokenHash,
      depositPreimageHex: _depositPreimageHex,
      creatorIp: _creatorIp,
      ...pub
    } = order;
    return pub;
  }

  countOpenOrders(ip = null) {
    const openStates = new Set(["AWAITING_BUYER_HASH", "INVOICE_OPEN", "LOCKED"]);
    let total = 0;
    let byIp = 0;
    for (const o of Object.values(this.orders)) {
      if (openStates.has(o.status)) {
        total += 1;
        if (ip && o.creatorIp === ip) byIp += 1;
      }
    }
    return { total, byIp };
  }

  createOrder({
    sellerHandle,
    itemName,
    asset = "CKB",
    amountCkb,
    depositCkb = 0,
    dispatchCost = null,
    depositRatePct = null,
    amountTusd = null,
    depositTusd = 0,
    udtTypeScript = null,
    depositPaymentHash = null,
    payoutAddress = null,
    sellerPubkeySpkiB64 = null,
    sellerSignatureB64 = null,
    sellerSignatureVersion = 1,
    sellerSignedAt = null,
    derivationVersion = 2,
    deliveryWindowMs = DEFAULT_FINAL_EXPIRY_DELTA_MS,
    checkoutExpirySecs = DEFAULT_CHECKOUT_EXPIRY_SECS,
    creatorIp = null,
    kind = "product",
  }) {
    if (!sellerHandle || !itemName) {
      throw new Error("sellerHandle and itemName are required");
    }
    const normAsset = String(asset || "CKB").toUpperCase();
    if (normAsset !== "CKB" && normAsset !== "TUSD") {
      const err = new Error(`WRONG_ASSET: Unsupported asset "${asset}". Allowed: CKB, TUSD (test TUSD xUDT).`);
      err.statusCode = 400;
      throw err;
    }
    if (normAsset === "TUSD" && udtTypeScript) {
      const match =
        String(udtTypeScript.code_hash || "").toLowerCase() === TEST_TUSD_UDT_SCRIPT.code_hash.toLowerCase() &&
        String(udtTypeScript.hash_type || "").toLowerCase() === TEST_TUSD_UDT_SCRIPT.hash_type.toLowerCase() &&
        String(udtTypeScript.args || "").toLowerCase() === TEST_TUSD_UDT_SCRIPT.args.toLowerCase();
      if (!match) {
        const err = new Error("WRONG_ASSET: Supplied udtTypeScript does not match whitelisted test TUSD xUDT script.");
        err.statusCode = 400;
        throw err;
      }
    }
    const orderKind = kind === "benchmark" ? "benchmark" : "product";
    const isTusd = normAsset === "TUSD";
    const ckbNum = isTusd ? Number(amountTusd ?? amountCkb) : Number(amountCkb);
    if (!Number.isFinite(ckbNum) || ckbNum <= 0) {
      throw new Error(isTusd ? "amountTusd must be a positive number" : "amountCkb must be a positive number");
    }
    // P1.3: Verify cryptographic seller identity (ECDSA P-256) against canonical order fields; reject forged/tampered with 401
    let verifiedSellerId = null;
    if (sellerPubkeySpkiB64 || sellerSignatureB64 || sellerSignedAt) {
      const canonicalPayloadStr = sellerSignatureVersion === 2 ? canonicalSellerCreate({ sellerHandle, itemName, asset, amountCkb, amountTusd, depositCkb, depositTusd, dispatchCost, depositRatePct, depositPaymentHash, payoutAddress, deliveryWindowMs, checkoutExpirySecs, derivationVersion, kind, sellerSignedAt }) : JSON.stringify({
        sellerHandle: String(sellerHandle || "").trim(),
        itemName: String(itemName || "").trim(),
        asset: normAsset,
        amountCkb: Number(ckbNum),
        dispatchCost: dispatchCost === null || dispatchCost === undefined || dispatchCost === "" ? null : Number(dispatchCost),
        deliveryWindowMs: Number(deliveryWindowMs),
        sellerSignedAt: String(sellerSignedAt || ""),
      });
      if (
        !sellerPubkeySpkiB64 ||
        !sellerSignatureB64 ||
        !sellerSignedAt ||
        (sellerSignatureVersion === 2 && (!Number.isFinite(Date.parse(sellerSignedAt)) || Math.abs(Date.now() - Date.parse(sellerSignedAt)) > 300000)) ||
        !verifySellerSignature({
          spkiB64: sellerPubkeySpkiB64,
          payloadStr: canonicalPayloadStr,
          signatureB64: sellerSignatureB64,
        })
      ) {
        const err = new Error("INVALID_SELLER_SIGNATURE: Seller key signature verification failed.");
        err.statusCode = 401;
        err.code = "INVALID_SELLER_SIGNATURE";
        throw err;
      }
      verifiedSellerId = deriveSellerIdFromSpki(sellerPubkeySpkiB64);
    }

    // P1.1: Deposit strictly bounded by min(declaredDispatchCost, maxCapPct% of order), where maxCapPct in {10, 20}.
    let selectedCapPct = DEFAULT_DEPOSIT_CAP_PCT;
    if (depositRatePct !== null && depositRatePct !== undefined && depositRatePct !== "") {
      const rateNum = Number(depositRatePct);
      if (!Number.isInteger(rateNum) || !ALLOWED_DEPOSIT_CAP_PCTS.includes(rateNum)) {
        const err = new Error(
          `DEPOSIT_EXCEEDS_DISPATCH_POLICY: depositRatePct (${depositRatePct}%) is not allowed. Only 10% or 20% lower caps are permitted; deposit can never exceed declared dispatch cost.`
        );
        err.statusCode = 400;
        err.code = "DEPOSIT_EXCEEDS_DISPATCH_POLICY";
        throw err;
      }
      selectedCapPct = rateNum;
    }

    const decimals = isTusd ? TEST_TUSD_DECIMALS : CKB_DECIMALS;
    const rawTotalStr = isTusd ? String(amountTusd ?? amountCkb) : String(amountCkb);
    const rawDepSupplied = isTusd ? (depositTusd ?? depositCkb) : depositCkb;
    const suppliedDepNum = Number(rawDepSupplied || 0);
    if (!Number.isFinite(suppliedDepNum) || suppliedDepNum < 0) {
      throw new Error("deposit amount must be >= 0");
    }

    const hasExplicitDispatchCost = dispatchCost !== null && dispatchCost !== undefined && dispatchCost !== "";
    if (suppliedDepNum > 0 && !hasExplicitDispatchCost) {
      const err = new Error("DISPATCH_COST_REQUIRED: Explicit dispatchCost is required when deposit > 0.");
      err.statusCode = 400;
      err.code = "DISPATCH_COST_REQUIRED";
      throw err;
    }
    const effectiveDispatchCost = hasExplicitDispatchCost ? Number(dispatchCost) : 0;
    if (!Number.isFinite(effectiveDispatchCost) || effectiveDispatchCost < 0) {
      const err = new Error("dispatchCost must be a non-negative number");
      err.statusCode = 400;
      throw err;
    }

    const computed = computeDeposit({
      amount: rawTotalStr,
      dispatchCost: String(effectiveDispatchCost),
      maxCapPct: selectedCapPct,
      decimals,
    });

    if (suppliedDepNum > 0) {
      const suppliedBase = parseDecimalToBaseUnits(String(suppliedDepNum), decimals);
      if (suppliedBase > computed.dispatchCostBaseUnits) {
        const err = new Error(
          `DEPOSIT_EXCEEDS_DISPATCH_POLICY: Deposit (${suppliedDepNum}) exceeds declared dispatch cost (${effectiveDispatchCost}).`
        );
        err.statusCode = 400;
        err.code = "DEPOSIT_EXCEEDS_DISPATCH_POLICY";
        throw err;
      }
      if (suppliedBase > computed.depositBaseUnits) {
        const err = new Error(
          `DEPOSIT_EXCEEDS_DISPATCH_POLICY: Deposit (${suppliedDepNum}) exceeds ${selectedCapPct}% cap (${computed.depositDisplay}).`
        );
        err.statusCode = 400;
        err.code = "DEPOSIT_EXCEEDS_DISPATCH_POLICY";
        throw err;
      }
    }

    const depositShannons =
      suppliedDepNum > 0 ? parseDecimalToBaseUnits(String(suppliedDepNum), decimals) : computed.depositBaseUnits;
    const totalShannons = computed.totalBaseUnits;
    const goodsShannons = totalShannons - depositShannons;
    const depNum = Number(depositShannons) / (10 ** decimals);
    const goodsCkb = Number(goodsShannons) / (10 ** decimals);

    validateDeliveryWindowMs(deliveryWindowMs);
    if (goodsShannons <= 0n) {
      throw new Error("Goods hold amount after deposit must be positive");
    }

    const id = "ord_" + crypto.randomBytes(16).toString("hex"); // 128-bit CSPRNG order ID
    const sellerToken = "sel_" + crypto.randomBytes(16).toString("hex"); // 128-bit CSPRNG seller capability token
    const sellerTokenHash = sha256Utf8Hex(sellerToken);

    // Seller's browser generates S1 and sends ONLY H1 = sha256(S1). Server NEVER sees S1 before dispatch!
    let normalizedDepHash = null;
    if (depositShannons > 0n) {
      if (!depositPaymentHash || !/^0x[0-9a-fA-F]{64}$/.test(depositPaymentHash)) {
        const err = new Error("depositPaymentHash (H1 = sha256(S1) generated in seller's browser) is required when deposit > 0");
        err.statusCode = 400;
        throw err;
      }
      normalizedDepHash = depositPaymentHash.toLowerCase();
      if (this.usedDepositHashes.has(normalizedDepHash)) {
        const err = new Error("depositPaymentHash H1 already used on another order; generate a fresh S1 per order");
        err.statusCode = 409;
        throw err;
      }
      this.usedDepositHashes.add(normalizedDepHash);
    }

    const trimmedPayoutAddr = payoutAddress ? String(payoutAddress).trim() : null;
    if (trimmedPayoutAddr) {
      if (trimmedPayoutAddr.startsWith("ckb1")) {
        const err = new Error("Mainnet payout addresses (ckb1...) are rejected. Provide a CKB testnet ckt1... address.");
        err.statusCode = 400;
        throw err;
      }
      if (!trimmedPayoutAddr.startsWith("ckt1") || trimmedPayoutAddr.length < 40) {
        const err = new Error("Invalid CKB testnet payoutAddress. Must be a valid ckt1... address.");
        err.statusCode = 400;
        throw err;
      }
    }

    const order = {
      id,
      kind: orderKind,
      sellerTokenHash,
      buyerTokenHash: null,
      riderTokenHash: null,
      creatorIp,
      sellerId: verifiedSellerId,
      sellerPubkeySpkiB64: verifiedSellerId ? sellerPubkeySpkiB64 : null,
      sellerHandle: String(sellerHandle).trim(),
      itemName: String(itemName).trim(),
      derivationVersion: derivationVersion === 1 ? 1 : 2,
      dispatchCost: effectiveDispatchCost,
      payoutAddress: trimmedPayoutAddr,
      autoForwardStatus: trimmedPayoutAddr ? "CONFIGURED" : "NONE",
      autoForwardError: null,
      asset: normAsset,
      assetLabel: isTusd ? "test TUSD" : "CKB",
      udtTypeScript: isTusd ? { ...TEST_TUSD_UDT_SCRIPT } : null,
      amountCkb: ckbNum,
      depositCkb: depNum,
      goodsCkb,
      amountTusd: isTusd ? ckbNum : null,
      depositTusd: isTusd ? depNum : null,
      goodsTusd: isTusd ? goodsCkb : null,
      depositCapRatio: selectedCapPct / 100,
      depositRatePct: selectedCapPct,
      forfeitAmountBaseUnits: depositShannons.toString(),
      amountShannons: totalShannons.toString(),
      amountHex: "0x" + goodsShannons.toString(16), // Goods hold amount in base units
      depositShannons: depositShannons.toString(),
      depositHex: depositShannons > 0n ? "0x" + depositShannons.toString(16) : null,
      deliveryWindowMs,
      maxNonResponsiveWaitMs: deliveryWindowMs + FNN_RANDOM_EXPIRY_RESERVE_MS,
      checkoutExpirySecs,
      status: "AWAITING_BUYER_HASH",
      // Dispatch deposit hold (seller-browser S1, server holds H1 only until dispatch)
      depositStatus: depositShannons > 0n ? "AWAITING_LOCK" : "NONE",
      depositPaymentHash: normalizedDepHash,
      depositInvoiceAddress: null,
      depositSettledPreimage: null,
      // Goods hold (buyer-held S2)
      paymentHash: null,
      invoiceAddress: null,
      settledPreimage: null,
      statements: [],
      metrics: {
        lockMs: null,
        depositSettleMs: null,
        settleMs: null,
        cancelMs: null,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.orders[id] = order;
    this._appendEvent("ORDER_CREATED", id, {
      kind: orderKind,
      sellerId: verifiedSellerId,
      sellerHandle: order.sellerHandle,
      itemName: order.itemName,
      amountCkb: ckbNum,
      dispatchCost: effectiveDispatchCost,
      depositCkb: depNum,
      depositRatePct: selectedCapPct,
      goodsCkb,
      depositPaymentHash: normalizedDepHash,
      hasAutoForwardAddress: Boolean(trimmedPayoutAddr),
      deliveryWindowMs,
    });
    return { order: this.sanitizeOrder(order), sellerToken };
  }

  recordAutoForwardOutcome(orderId, { status, error = null, txHash = null, saltedAddressHash = null }) {
    const order = this.getOrder(orderId);
    if (!order) return null;
    order.autoForwardStatus = status;
    order.autoForwardError = error || null;
    order.updatedAt = new Date().toISOString();
    this._appendEvent(
      status === "FORWARDED" ? "AUTO_FORWARD_SENT" : "AUTO_FORWARD_FAILED_FALLBACK",
      orderId,
      {
        asset: order.asset || "CKB",
        status,
        txHash: txHash || null,
        saltedAddressHash: saltedAddressHash || null,
        error: error ? String(error).slice(0, 200) : null,
      }
    );
    return this.sanitizeOrder(order);
  }

  verifySellerToken(orderId, candidateToken) {
    const order = this.getOrder(orderId);
    return timingSafeHashMatch(candidateToken, order.sellerTokenHash);
  }

  verifyBuyerToken(orderId, candidateToken) {
    const order = this.getOrder(orderId);
    return timingSafeHashMatch(candidateToken, order.buyerTokenHash);
  }

  /**
   * P2.3: Generates a one-time 128-bit rider capability token (stored hashed only).
   * Rider can view delivery details, verify handover, and settle — NEVER cancel, withdraw, or dispatch.
   */
  issueRiderToken(orderId) {
    const order = this.getOrder(orderId);
    const riderToken = "rid_" + crypto.randomBytes(16).toString("hex");
    order.riderTokenHash = sha256Utf8Hex(riderToken);
    order.updatedAt = new Date().toISOString();
    this._persist();
    return { riderToken, order: this.sanitizeOrder(order) };
  }

  verifyRiderToken(orderId, candidateToken) {
    const order = this.getOrder(orderId);
    return timingSafeHashMatch(candidateToken, order.riderTokenHash);
  }

  listOrdersBySellerId(sellerId) {
    const sid = String(sellerId || "").trim();
    if (!sid) return [];
    return Object.values(this.orders)
      .filter((o) => o.sellerId === sid)
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
      .map((o) => this.sanitizeOrder(o));
  }

  getOrder(orderId) {
    const o = this.orders[orderId];
    if (!o) {
      const err = new Error(`Order not found: ${orderId}`);
      err.statusCode = 404;
      throw err;
    }
    return o;
  }

  /**
   * Buyer submits ONLY goods paymentHash H2 = sha256(S2).
   * Hub-hosted seller mints goods hold invoice (H2) AND (if depositCkb > 0) dispatch deposit hold invoice (H1).
   * Returns a one-time 128-bit buyerToken for pre-dispatch cancel and neutral buyer statements.
   */
  async issueHoldInvoice(orderId, paymentHash) {
    const order = this.getOrder(orderId);
    if (order.depositPaymentHash && order.depositPaymentHash.toLowerCase() === paymentHash.toLowerCase()) {
      const err = new Error("Goods paymentHash H2 must be distinct from deposit paymentHash H1");
      err.statusCode = 400;
      throw err;
    }
    if (order.paymentHash && order.invoiceAddress) {
      if (order.paymentHash.toLowerCase() !== paymentHash.toLowerCase()) {
        throw new Error("Order already bound to a different payment_hash");
      }
      return { order: this.sanitizeOrder(order), buyerToken: null };
    }

    const goodsInv = await this.sellerFiber.newHoldInvoice({
      amountHex: order.amountHex,
      paymentHash,
      description: `Carly Goods Escrow (${order.assetLabel || "CKB"}) ${order.id}: ${order.itemName}`,
      checkoutExpirySecs: order.checkoutExpirySecs,
      finalExpiryDeltaMs: order.deliveryWindowMs,
      udtTypeScript: order.asset === "TUSD" ? order.udtTypeScript : null,
    });

    if (order.depositPaymentHash && order.depositHex) {
      const depInv = await this.sellerFiber.newHoldInvoice({
        amountHex: order.depositHex,
        paymentHash: order.depositPaymentHash,
        description: `Carly Dispatch Deposit (${order.assetLabel || "CKB"}, refundable until dispatch) ${order.id}`,
        checkoutExpirySecs: order.checkoutExpirySecs,
        finalExpiryDeltaMs: order.deliveryWindowMs,
        udtTypeScript: order.asset === "TUSD" ? order.udtTypeScript : null,
      });
      order.depositInvoiceAddress = depInv.invoice_address;
      order.depositStatus = "INVOICE_OPEN";
    }

    const buyerToken = "buy_" + crypto.randomBytes(16).toString("hex");
    order.buyerTokenHash = sha256Utf8Hex(buyerToken);
    order.paymentHash = paymentHash.toLowerCase();
    order.invoiceAddress = goodsInv.invoice_address;
    order.status = "INVOICE_OPEN";
    order.updatedAt = new Date().toISOString();
    this._appendEvent("HOLD_INVOICES_ISSUED", order.id, {
      paymentHash: order.paymentHash,
      depositPaymentHash: order.depositPaymentHash,
      finalExpiryDeltaMs: order.deliveryWindowMs,
    });
    return { order: this.sanitizeOrder(order), buyerToken };
  }

  /**
   * Sync live status directly from fnn get_invoice (goods hold + deposit hold).
   * Supports optional 3s per-order cache (useCache=true) to prevent hub RPC amplification (P1.2).
   */
  async syncOrder(orderId, { useCache = false } = {}) {
    const order = this.getOrder(orderId);
    if (!order.paymentHash) return order;

    if (useCache) {
      const cached = this._syncCache.get(orderId);
      if (cached && Date.now() - cached.ts < SYNC_CACHE_TTL_MS) {
        return cached.result;
      }
      const active = this._syncInFlight.get(orderId);
      if (active) return active;
      const promise = this.syncOrder(orderId, { useCache: false });
      this._syncInFlight.set(orderId, promise);
      try { return await promise; }
      finally { this._syncInFlight.delete(orderId); }
    }

    const map = {
      Open: "INVOICE_OPEN",
      Received: "LOCKED",
      Paid: "SETTLED",
      Cancelled: "CANCELLED",
      Expired: "EXPIRED",
    };

    const inv = await this.sellerFiber.getInvoice(order.paymentHash);
    const fiberStatus = inv.status;
    const nextStatus = map[fiberStatus] || order.status;
    let changed = false;

    if (nextStatus !== order.status) {
      if (nextStatus === "SETTLED") {
        // Crash recovery: settlement completed on Fiber before local state persisted.
        this._recordGoodsSettled(order, {
          preimageHex: inv.payment_preimage || order.settledPreimage || null,
          settleMs: order.metrics?.settleMs ?? null,
          recoveredViaSync: true,
        });
        changed = false; // _recordGoodsSettled already persisted
      } else {
        order.status = nextStatus;
        order.updatedAt = new Date().toISOString();
        changed = true;
        if (nextStatus === "LOCKED") {
          order.lockedAt ||= order.updatedAt;
          order.buyerMode ||= "EXTERNAL_FIBER";
          this._appendEvent("GOODS_HOLD_LOCKED", order.id, {
            paymentHash: order.paymentHash,
            fiberStatus,
          });
        } else if (nextStatus === "EXPIRED") {
          order.platformFeeBps = 0;
          order.platformFeeShannons = "0";
          order.platformFeeDisplay = 0;
          this._appendEvent("GOODS_HOLD_EXPIRED_UNREVEALED", order.id, {
            paymentHash: order.paymentHash,
          });
        } else if (nextStatus === "CANCELLED") {
          order.platformFeeBps = 0;
          order.platformFeeShannons = "0";
          order.platformFeeDisplay = 0;
          this._appendEvent("GOODS_HOLD_CANCELLED", order.id, { paymentHash: order.paymentHash, recoveredViaSync: true });
        }
      }
    }

    if (order.depositPaymentHash) {
      try {
        const dInv = await this.sellerFiber.getInvoice(order.depositPaymentHash);
        const nextDep = map[dInv.status] || order.depositStatus;
        if (nextDep !== order.depositStatus) {
          order.depositStatus = nextDep;
          order.updatedAt = new Date().toISOString();
          changed = true;
          if (nextDep === "LOCKED") {
            this._appendEvent("DEPOSIT_LOCKED", order.id, {
              paymentHash: order.depositPaymentHash,
            });
          } else if (nextDep === "EXPIRED") {
            this._appendEvent("DEPOSIT_EXPIRED_UNREVEALED", order.id, {
              paymentHash: order.depositPaymentHash,
            });
          }
        }
      } catch {}
    }

    if (changed) this._persist();
    const out = { ...order, fiberStatus };
    this._syncCache.set(orderId, { ts: Date.now(), result: out });
    return out;
  }

  /**
   * Automatically rebalances the [DEMO HOSTED BUYER NODE] CKB channel off-chain from Hub
   * back to demoBuyer whenever demoBuyer's outbound liquidity drops below the order amount.
   * Zero L1 transactions; completes in <100 ms so judges never hit PathFind: no path found.
   */
  async _rebalanceDemoBuyerIfNeeded(neededBaseUnits, asset = "CKB") {
    if (!this.demoBuyerFiber || !this.sellerFiber) return;
    const isTusd = String(asset || "CKB").toUpperCase() === "TUSD";
    try {
      const chs = await this.demoBuyerFiber.listChannels();
      const ch = (chs || []).find((c) => {
        if (c.state?.state_name !== "ChannelReady") return false;
        if (isTusd) {
          return (
            c.funding_udt_type_script &&
            String(c.funding_udt_type_script.args || "").toLowerCase() === TEST_TUSD_UDT_SCRIPT.args.toLowerCase()
          );
        }
        return !c.funding_udt_type_script;
      });
      if (!ch) return;
      const localBal = BigInt(ch.local_balance || "0");
      const remoteBal = BigInt(ch.remote_balance || "0");
      const offeredTlc = BigInt(ch.offered_tlc_balance || "0");
      const pendingSum = (ch.pending_tlcs || [])
        .filter((t) => t.status && (t.status.Outbound !== undefined || t.status === "Outbound"))
        .reduce((s, t) => s + BigInt(t.amount || "0"), 0n);
      const lockedOut = offeredTlc > 0n ? offeredTlc : pendingSum;
      const spendableLocal = localBal > lockedOut ? localBal - lockedOut : 0n;
      const buffer = isTusd ? 10_000_000n : 20_0000_0000n; // 10 TUSD or 20 CKB reserve
      if (spendableLocal >= neededBaseUnits + buffer) return;
      const avail = remoteBal > buffer ? remoteBal - buffer : 0n;
      const minRebal = isTusd ? 1_000_000n : 1_0000_0000n;
      if (avail < minRebal) return;
      const maxRebal = isTusd ? 2_000_000_000n : 800_0000_0000n; // up to 2,000 TUSD or 800 CKB
      const rebal = avail > maxRebal ? maxRebal : avail;
      const preimage = "0x" + crypto.randomBytes(32).toString("hex");
      const invParams = {
        amount: "0x" + rebal.toString(16),
        description: isTusd ? "carly-demo-buyer-tusd-rebalance" : "carly-demo-buyer-rebalance",
        currency: "Fibt",
        payment_preimage: preimage,
        expiry: "0x12c",
      };
      if (isTusd) invParams.udt_type_script = { ...TEST_TUSD_UDT_SCRIPT };
      const inv = await this.demoBuyerFiber.call("new_invoice", [invParams]);
      await this.sellerFiber.call("send_payment", [{ invoice: inv.invoice_address }]);
      for (let i = 0; i < 40; i++) {
        const check = await this.demoBuyerFiber.listChannels();
        const updated = (check || []).find((c) => c.channel_id === ch.channel_id);
        if (updated && BigInt(updated.local_balance || "0") > localBal) break;
        await new Promise((r) => setTimeout(r, 100));
      }
    } catch (e) {
      console.warn("[demo-rebalance] skipped:", e.message);
    }
  }

  /**
   * [DEMO HOSTED BUYER NODE] Locks both dispatch deposit (H1, if configured) and goods hold (H2).
   */
  async payWithDemoHostedBuyer(orderId) {
    if (!this.demoBuyerFiber) {
      throw new Error("Demo hosted buyer node is not configured");
    }
    const order = this.getOrder(orderId);
    if (!order.invoiceAddress || !order.paymentHash) {
      throw new Error("Order has no hold invoice yet");
    }
    await this._rebalanceDemoBuyerIfNeeded(BigInt(order.amountShannons || "0"), order.asset || "CKB");
    const t0 = Date.now();
    const cappedTlcLimitMs = order.deliveryWindowMs + FNN_RANDOM_EXPIRY_RESERVE_MS;

    if (order.depositInvoiceAddress && order.depositPaymentHash && order.depositStatus === "INVOICE_OPEN") {
      await this.demoBuyerFiber.sendPayment(order.depositInvoiceAddress, cappedTlcLimitMs);
      for (let i = 0; i < 60; i++) {
        const dInv = await this.sellerFiber.getInvoice(order.depositPaymentHash);
        if (dInv.status === "Received") {
          order.depositStatus = "LOCKED";
          this._appendEvent("DEPOSIT_LOCKED", order.id, {
            paymentHash: order.depositPaymentHash,
            buyerMode: "DEMO_HOSTED_BUYER_FALLBACK",
            tlcExpiryLimitMs: cappedTlcLimitMs,
          });
          break;
        }
        await new Promise((r) => setTimeout(r, 50));
      }
    }

    await this.demoBuyerFiber.sendPayment(order.invoiceAddress, cappedTlcLimitMs);
    for (let i = 0; i < 60; i++) {
      const inv = await this.sellerFiber.getInvoice(order.paymentHash);
      if (inv.status === "Received") {
        order.metrics.lockMs = Date.now() - t0;
        order.status = "LOCKED";
        order.updatedAt = new Date().toISOString();
        order.lockedAt ||= order.updatedAt;
        order.buyerMode = "DEMO_HOSTED_BUYER_FALLBACK";
        this._appendEvent("GOODS_HOLD_LOCKED", order.id, {
          paymentHash: order.paymentHash,
          lockMs: order.metrics.lockMs,
          buyerMode: "DEMO_HOSTED_BUYER_FALLBACK",
        });
        return this.sanitizeOrder(order);
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error("Timed out waiting for hold invoice to reach Received status");
  }

  /**
   * M4: Seller marks order dispatched by revealing S1 on the dispatch deposit hold invoice H1.
   * If candidatePreimageHex is supplied (e.g. attack test), forwards it directly to fnn settle_invoice
   * so wrong S1 fails with -32000 Hash mismatch and replay fails with -32000 Invoice is already paid.
   */
  async dispatchWithDepositPreimage(orderId, candidatePreimageHex) {
    const order = this.getOrder(orderId);
    if (!order.depositPaymentHash) {
      const err = new Error("Order has no dispatch deposit configured");
      err.statusCode = 400;
      throw err;
    }
    const preimageHex = String(candidatePreimageHex || "").trim();
    if (!preimageHex || !/^0x[0-9a-fA-F]{64}$/.test(preimageHex)) {
      const err = new Error("Valid 32-byte 0x-prefixed depositPreimage (S1 from seller's browser) is required");
      err.statusCode = 400;
      throw err;
    }
    const t0 = Date.now();
    await this.sellerFiber.settleInvoice(order.depositPaymentHash, preimageHex);
    for (let i = 0; i < 60; i++) {
      const dInv = await this.sellerFiber.getInvoice(order.depositPaymentHash);
      if (dInv.status === "Paid") {
        order.metrics.depositSettleMs = Date.now() - t0;
        order.depositStatus = "SETTLED";
        order.depositSettledPreimage = preimageHex;
        order.updatedAt = new Date().toISOString();
        this._appendEvent("DEPOSIT_SETTLED", order.id, {
          paymentHash: order.depositPaymentHash,
          preimage: preimageHex,
          depositSettleMs: order.metrics.depositSettleMs,
        });
        return this.sanitizeOrder(order);
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    return this.sanitizeOrder(await this.syncOrder(orderId));
  }

  /**
   * Idempotently records goods settlement, computes the 0.5% platform fee on goods only
   * (never on dispatch deposits, never collected twice), and appends GOODS_HOLD_SETTLED once.
   */
  _recordGoodsSettled(order, { preimageHex = null, settleMs = null, recoveredViaSync = false } = {}) {
    if (settleMs !== null && order.metrics) {
      order.metrics.settleMs = settleMs;
    }
    order.status = "SETTLED";
    if (preimageHex) {
      order.settledPreimage = preimageHex;
    }
    if (order.platformFeeShannons === undefined || order.platformFeeShannons === null) {
      const baseScale = order.asset === "TUSD" ? Number(TEST_TUSD_BASE_UNITS) : Number(SHANNONS_PER_CKB);
      const goodsBase = BigInt(order.amountShannons || "0") - BigInt(order.depositShannons || "0");
      const feeBase = computePlatformFeeBaseUnits(goodsBase);
      order.platformFeeBps = PLATFORM_FEE_BPS;
      order.platformFeeShannons = feeBase.toString();
      order.platformFeeDisplay = +(Number(feeBase) / baseScale).toFixed(6);
    }
    order.updatedAt = new Date().toISOString();

    const alreadyLogged = this.events.some(
      (e) => e.orderId === order.id && e.type === "GOODS_HOLD_SETTLED"
    );
    if (!alreadyLogged) {
      this._appendEvent("GOODS_HOLD_SETTLED", order.id, {
        paymentHash: order.paymentHash,
        preimage: order.settledPreimage || preimageHex || null,
        settleMs: order.metrics?.settleMs ?? null,
        asset: order.asset || "CKB",
        platformFeeBps: order.platformFeeBps,
        platformFeeShannons: order.platformFeeShannons,
        ...(recoveredViaSync ? { recoveredViaSync: true } : {}),
      });
    } else {
      this._persist();
    }
    return order;
  }

  /**
   * P1.2: Authenticated, capped HANDOVER_ATTEMPT logger.
   * Requires authorizedRole ("seller" | "rider"); caps at MAX_HANDOVER_ATTEMPTS_PER_ORDER (10)
   * and 10/min per token. Strictly records timestamp + actorRole + status ONLY — ZERO secret material.
   */
  recordHandoverAttempt(
    orderId,
    { source = "verify", authorizedRole = null, tokenKey = null, orderStatus = null, fiberStatus = null } = {}
  ) {
    if (authorizedRole !== "seller" && authorizedRole !== "rider") {
      return null; // Unauthenticated callers NEVER write events
    }
    const order = this.getOrder(orderId);
    const existingCount = this.events.filter((e) => e.orderId === order.id && e.type === "HANDOVER_ATTEMPT").length;
    if (existingCount >= MAX_HANDOVER_ATTEMPTS_PER_ORDER) {
      return null;
    }
    if (tokenKey) {
      const now = Date.now();
      const recent = (this._handoverTokenRate.get(tokenKey) || []).filter((t) => now - t < 60_000);
      if (recent.length >= MAX_HANDOVER_ATTEMPTS_PER_ORDER) {
        return null;
      }
      recent.push(now);
      this._handoverTokenRate.set(tokenKey, recent);
    }
    return this._appendEvent("HANDOVER_ATTEMPT", order.id, {
      sellerId: order.sellerId || null,
      sellerHandle: order.sellerHandle,
      actorRole: authorizedRole,
      source: source === "settle" ? "settle" : "verify",
      orderStatus: orderStatus || order.status,
      fiberStatus: fiberStatus || null,
    });
  }

  /**
   * Live handover eligibility check (P1.2):
   * - Uses 3s per-order syncOrder cache to prevent hub RPC amplification.
   * - Unauthenticated callers may query eligibility read-only (writes 0 events).
   * - Authenticated seller/rider callers log a capped HANDOVER_ATTEMPT (zero secret material).
   */
  async verifyHandoverEligibility(orderId, codeOrOptions, { authorizedRole = null, tokenKey = null } = {}) {
    const order = this.getOrder(orderId);
    if (!order.paymentHash) {
      return {
        codeValid: false,
        orderStatus: order.status,
        fiberStatus: null,
        payable: false,
        handoverAuthorized: false,
        reason: "Order has no hold invoice yet.",
      };
    }

    let codeValid;
    if (codeOrOptions && typeof codeOrOptions === "object" && typeof codeOrOptions.codeMatchedLocally === "boolean") {
      codeValid = codeOrOptions.codeMatchedLocally;
    } else {
      const candidate = typeof codeOrOptions === "string" ? codeOrOptions : codeOrOptions?.codeOrPreimageHex;
      try {
        const preimageHex = decodeDeliveryCode(candidate, {
          orderId: order.id,
          derivationVersion: order.derivationVersion || 1,
        });
        codeValid = verifyPreimage(preimageHex, order.paymentHash);
      } catch {
        codeValid = false;
      }
    }

    let synced;
    try {
      synced = await this.syncOrder(orderId, { useCache: true });
    } catch (err) {
      if (authorizedRole) {
        this.recordHandoverAttempt(orderId, {
          source: "verify",
          authorizedRole,
          tokenKey,
          orderStatus: order.status,
          fiberStatus: "HUB_UNAVAILABLE",
        });
      }
      const hubErr = new Error(`Unable to verify live Fiber payment state: ${err.message}`);
      hubErr.statusCode = 503;
      hubErr.code = "HUB_UNAVAILABLE";
      throw hubErr;
    }

    const fiberStatus = synced.fiberStatus || null;
    const attemptEntry = authorizedRole
      ? this.recordHandoverAttempt(orderId, {
          source: "verify",
          authorizedRole,
          tokenKey,
          orderStatus: synced.status,
          fiberStatus,
        })
      : null;
    const attemptLogged = Boolean(attemptEntry);
    if (fiberStatus === "Paid") {
      return {
        codeValid,
        attemptLogged,
        orderStatus: synced.status,
        fiberStatus,
        payable: false,
        handoverAuthorized: true,
        reason: "Payment confirmed on Fiber. Safe to hand over parcel.",
        order: this.sanitizeOrder(synced),
      };
    }
    if (fiberStatus === "Expired") {
      return {
        codeValid,
        orderStatus: synced.status,
        fiberStatus,
        payable: false,
        handoverAuthorized: false,
        reason: "Payment expired on Fiber. Do NOT hand over parcel.",
        order: this.sanitizeOrder(synced),
      };
    }
    if (fiberStatus === "Cancelled") {
      return {
        codeValid,
        orderStatus: synced.status,
        fiberStatus,
        payable: false,
        handoverAuthorized: false,
        reason: "Payment was cancelled. Do NOT hand over parcel.",
        order: this.sanitizeOrder(synced),
      };
    }
    if (fiberStatus !== "Received") {
      return {
        codeValid,
        orderStatus: synced.status,
        fiberStatus,
        payable: false,
        handoverAuthorized: false,
        reason: `Payment is not locked on Fiber (state: ${fiberStatus || synced.status}). Do NOT hand over parcel.`,
        order: this.sanitizeOrder(synced),
      };
    }
    if (!codeValid) {
      return {
        codeValid: false,
        orderStatus: synced.status,
        fiberStatus,
        payable: false,
        handoverAuthorized: false,
        reason: "Code does not match this order's payment hash. Do NOT hand over parcel.",
        order: this.sanitizeOrder(synced),
      };
    }
    return {
      codeValid: true,
      attemptLogged,
      orderStatus: synced.status,
      fiberStatus,
      payable: true,
      handoverAuthorized: false,
      reason: "Code valid and payment is locked on Fiber. Complete settlement before handing over parcel.",
      order: this.sanitizeOrder(synced),
    };
  }

  /**
   * Seller/rider submits buyer's delivery code S2 at handover.
   * Enforced directly by fnn settle_invoice(H2, S2) with per-order single-flight concurrency protection.
   */
  async settleWithDeliveryCode(orderId, codeOrPreimageHex, { authorizedRole = null, tokenKey = null } = {}) {
    const order = this.getOrder(orderId);
    if (!order.paymentHash) {
      throw new Error("Order has no hold invoice to settle");
    }
    if (!codeOrPreimageHex) {
      const err = new Error("deliveryCode or preimageHex is required");
      err.statusCode = 400;
      throw err;
    }
    const preimageHex = decodeDeliveryCode(codeOrPreimageHex, {
      orderId: order.id,
      derivationVersion: order.derivationVersion || 1,
    });

    // Single-flight deduplication for concurrent submissions with the same preimage
    const active = this.settleInFlight.get(orderId);
    if (active && active.preimageHex === preimageHex) {
      return active.promise;
    }

    // Record authenticated, capped HANDOVER_ATTEMPT (zero secret material) before calling Fiber settle_invoice
    if (authorizedRole) {
      this.recordHandoverAttempt(orderId, {
        source: "settle",
        authorizedRole,
        tokenKey,
        orderStatus: order.status,
        fiberStatus: null,
      });
    }

    const work = (async () => {
      const t0 = Date.now();
      try {
        await this.sellerFiber.settleInvoice(order.paymentHash, preimageHex);
      } catch (err) {
        // Sync live status on failure (e.g. if invoice expired or was cancelled during verification)
        await this.syncOrder(orderId).catch(() => {});
        throw err;
      }

      for (let i = 0; i < 60; i++) {
        const inv = await this.sellerFiber.getInvoice(order.paymentHash);
        if (inv.status === "Paid") {
          this._syncCache.delete(orderId);
          this._recordGoodsSettled(order, {
            preimageHex,
            settleMs: Date.now() - t0,
          });
          return this.sanitizeOrder(order);
        }
        await new Promise((r) => setTimeout(r, 50));
      }
      return this.sanitizeOrder(await this.syncOrder(orderId));
    })();

    this.settleInFlight.set(orderId, { preimageHex, promise: work });
    try {
      return await work;
    } finally {
      if (this.settleInFlight.get(orderId)?.promise === work) {
        this.settleInFlight.delete(orderId);
      }
    }
  }

  /**
   * Cancel unsettled holds (deposit H1 if still open/locked + goods H2 if still open/locked).
   * When called as preDispatchBuyerCancel=true, refuses if deposit is already SETTLED (409).
   */
  async cancelOrder(orderId, { preDispatchOnly = false, initiatedBy = "seller" } = {}) {
    const order = this.getOrder(orderId);
    if (["CANCELLED", "EXPIRED"].includes(order.status)) return this.sanitizeOrder(order);
    if (preDispatchOnly && order.depositStatus === "SETTLED") {
      const error = new Error("Dispatch already confirmed; only the seller can cancel now.");
      error.statusCode = 409;
      throw error;
    }
    const active = this.cancelInFlight.get(orderId);
    if (active) return active;
    const work = this._cancelOrderWork(orderId, { preDispatchOnly, initiatedBy });
    this.cancelInFlight.set(orderId, work);
    try { return await work; }
    finally { this.cancelInFlight.delete(orderId); }
  }

  async _cancelOrderWork(orderId, { preDispatchOnly, initiatedBy }) {
    const order = this.getOrder(orderId);
    if (!order.paymentHash) {
      throw new Error("Order has no hold invoice to cancel");
    }
    if (preDispatchOnly && order.depositStatus === "SETTLED") {
      const err = new Error("Dispatch deposit already settled; pre-dispatch cancel is no longer available.");
      err.statusCode = 409;
      throw err;
    }

    const t0 = Date.now();
    if (order.depositPaymentHash && ["INVOICE_OPEN", "LOCKED"].includes(order.depositStatus)) {
      try {
        await this.sellerFiber.cancelInvoice(order.depositPaymentHash);
        order.depositStatus = "CANCELLED";
        this._appendEvent("DEPOSIT_CANCELLED", order.id, {
          paymentHash: order.depositPaymentHash,
          initiatedBy,
        });
      } catch {}
    }

    if (preDispatchOnly && order.depositPaymentHash) {
      await this.syncOrder(orderId, { useCache: false });
      if (order.depositStatus === "SETTLED") {
        const error = new Error("Dispatch already confirmed; the dispatch deposit belongs to the seller.");
        error.statusCode = 409;
        throw error;
      }
    }
    try { await this.sellerFiber.cancelInvoice(order.paymentHash); }
    catch (error) {
      await this.syncOrder(orderId, { useCache: false }).catch(() => {});
      if (order.status === "CANCELLED") return this.sanitizeOrder(order);
      throw error;
    }
    for (let i = 0; i < 60; i++) {
      const inv = await this.sellerFiber.getInvoice(order.paymentHash);
      if (inv.status === "Cancelled") {
        if (order.status === "CANCELLED") return this.sanitizeOrder(order);
        this._syncCache.delete(orderId);
        order.metrics.cancelMs = Date.now() - t0;
        order.status = "CANCELLED";
        order.platformFeeBps = 0;
        order.platformFeeShannons = "0";
        order.platformFeeDisplay = 0;
        order.updatedAt = new Date().toISOString();
        this._appendEvent("GOODS_HOLD_CANCELLED", order.id, {
          paymentHash: order.paymentHash,
          cancelMs: order.metrics.cancelMs,
          initiatedBy,
        });
        this._appendEvent("ORDER_CANCELLED", order.id, { initiatedBy });
        return this.sanitizeOrder(order);
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    return this.sanitizeOrder(await this.syncOrder(orderId));
  }

  /**
   * M4 Two-Sided Neutral Record: attach an optional short statement (<= 280 chars) from seller or buyer.
   */
  addStatement(orderId, role, text) {
    const order = this.getOrder(orderId);
    const cleaned = String(text || "").trim();
    if (!cleaned || cleaned.length > 280) {
      const err = new Error("Statement must be 1..280 characters");
      err.statusCode = 400;
      throw err;
    }
    const stmt = {
      role,
      text: cleaned,
      timestamp: new Date().toISOString(),
    };
    order.statements = order.statements || [];
    order.statements.push(stmt);
    order.updatedAt = stmt.timestamp;
    this._appendEvent("PARTY_STATEMENT", order.id, { role, text: cleaned });
    return this.sanitizeOrder(order);
  }

  getEventsForOrder(orderId) {
    this.getOrder(orderId);
    return this.events.filter((e) => e.orderId === orderId);
  }

  /**
   * M7 Public Verify Log: returns full hash-chained protocol events (no tokens, no unrevealed secrets).
   */
  getPublicVerifyLog() {
    return this.events;
  }

  recordAnchor(anchorMeta) {
    this.latestAnchor = anchorMeta;
    this._writeJsonAtomic(this.anchorFile, anchorMeta);
    return anchorMeta;
  }

  getLatestAnchor() {
    return this.latestAnchor;
  }

  /**
   * Privacy-safe outside-tester measurement:
   * Stores ZERO identity, ZERO IP address, ZERO user-agent strings.
   * Never mixed with automated harness runs or product orders.
   */
  recordTesterSession({ sessionId, event, path: flowPath = "demo-wallet", browserClass = "other", elapsedMs = null, failureStep = null, feedback = null }) {
    const sid = String(sessionId || "").trim();
    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(sid)) {
      const err = new Error("sessionId must be an 8..64 char anonymous random ID");
      err.statusCode = 400;
      throw err;
    }
    const allowedEvents = new Set(["start", "complete", "fail", "feedback"]);
    if (!allowedEvents.has(event)) {
      const err = new Error("event must be one of: start, complete, fail, feedback");
      err.statusCode = 400;
      throw err;
    }
    const allowedPaths = new Set(["demo-wallet", "own-wallet", "tusd-hosted", "seller-create"]);
    const normPath = allowedPaths.has(flowPath) ? flowPath : "demo-wallet";
    const allowedBrowsers = new Set(["chrome-desktop", "chrome-mobile", "safari-webkit", "firefox", "other"]);
    const normBrowser = allowedBrowsers.has(browserClass) ? browserClass : "other";

    const existing = this.testerSessions[sid] || {
      startedAt: new Date().toISOString(),
      path: normPath,
      browserClass: normBrowser,
      status: "started",
      elapsedMs: null,
      failureStep: null,
      feedback: null,
    };

    if (event === "start") {
      existing.path = normPath;
      existing.browserClass = normBrowser;
    } else if (event === "complete") {
      existing.status = "completed";
      if (typeof elapsedMs === "number" && Number.isFinite(elapsedMs) && elapsedMs >= 0 && elapsedMs < 3_600_000) {
        existing.elapsedMs = Math.round(elapsedMs);
      }
    } else if (event === "fail") {
      existing.status = "failed";
      existing.failureStep = String(failureStep || "unknown").slice(0, 64);
      if (typeof elapsedMs === "number" && Number.isFinite(elapsedMs) && elapsedMs >= 0 && elapsedMs < 3_600_000) {
        existing.elapsedMs = Math.round(elapsedMs);
      }
    } else if (event === "feedback") {
      const cleaned = String(feedback || "").trim().slice(0, 160);
      if (cleaned) existing.feedback = cleaned;
    }

    this.testerSessions[sid] = existing;
    this._writeJsonAtomic(this.testersFile, this.testerSessions);
    return { ok: true, status: existing.status };
  }

  getOutsideTesterAggregates() {
    const list = Object.values(this.testerSessions || {});
    const started = list.length;
    const completedList = list.filter((s) => s.status === "completed");
    const failedList = list.filter((s) => s.status === "failed");
    const times = completedList
      .map((s) => s.elapsedMs)
      .filter((n) => typeof n === "number" && Number.isFinite(n))
      .sort((a, b) => a - b);
    const medianTimeMs = times.length ? times[Math.floor((times.length - 1) / 2)] : null;
    const failuresByStep = {};
    for (const s of failedList) {
      const step = s.failureStep || "unknown";
      failuresByStep[step] = (failuresByStep[step] || 0) + 1;
    }
    const byPath = {};
    const byBrowserClass = {};
    for (const s of list) {
      byPath[s.path] = (byPath[s.path] || 0) + 1;
      byBrowserClass[s.browserClass] = (byBrowserClass[s.browserClass] || 0) + 1;
    }
    const recentFeedback = list
      .filter((s) => s.feedback)
      .slice(-10)
      .map((s) => ({ path: s.path, browserClass: s.browserClass, status: s.status, feedback: s.feedback }));
    return {
      privacyNote: "Anonymous consented outside-tester metrics only. Zero identity, zero IP storage, never mixed with harness benchmarks.",
      started,
      completed: completedList.length,
      failed: failedList.length,
      completionRatePct: started > 0 ? +((completedList.length / started) * 100).toFixed(1) : null,
      medianTimeMs,
      failuresByStep,
      byPath,
      byBrowserClass,
      recentFeedback,
    };
  }

  /**
   * P2.1: Periodic expiry & reconciliation sweeper.
   * Scans LOCKED and INVOICE_OPEN orders whose expiry has passed, syncs them against fnn,
   * and transitions expired/cancelled orders with events. Idempotent and safe across restarts.
   */
  async sweepExpiredOrders({ nowMs = Date.now() } = {}) {
    const candidates = Object.values(this.orders).filter((o) => {
      const pendingDeposit = o.depositPaymentHash && ["LOCKED", "INVOICE_OPEN"].includes(o.depositStatus);
      if (o.status !== "LOCKED" && o.status !== "INVOICE_OPEN" && !(["CANCELLED", "EXPIRED"].includes(o.status) && pendingDeposit)) return false;
      if (!o.paymentHash) return false;
      const lockEvent = this.events.find((event) => event.orderId === o.id && event.type === "GOODS_HOLD_LOCKED");
      const baseMs = Date.parse(o.lockedAt || lockEvent?.timestamp || o.createdAt || 0);
      if (!Number.isFinite(baseMs) || baseMs <= 0) return false;
      if (o.status === "INVOICE_OPEN") {
        const expMs = baseMs + Number(o.checkoutExpirySecs || 3600) * 1000 + 60_000;
        return nowMs >= expMs;
      }
      const maxWaitMs = Number(o.deliveryWindowMs || 12 * 3600 * 1000) + FNN_RANDOM_EXPIRY_RESERVE_MS;
      return nowMs >= baseMs + maxWaitMs;
    });

    const summary = {
      checkedAt: new Date(nowMs).toISOString(),
      candidates: candidates.length,
      transitioned: 0,
      errors: 0,
      details: [],
    };

    for (const o of candidates) {
      const prevStatus = o.status;
      try {
        let synced = await this.syncOrder(o.id, { useCache: false });
        // Some legacy fnn holds remain Received beyond Carly's published maximum window.
        // Persist refund intent, cancel only unsettled invoices, then reconcile node truth.
        if (["LOCKED", "INVOICE_OPEN"].includes(synced.status)) {
          o.expiryRefundRequestedAt ||= new Date(nowMs).toISOString();
          this._persist();
          try { await this.cancelOrder(o.id, { initiatedBy: "expiry" }); }
          catch (error) {
            synced = await this.syncOrder(o.id, { useCache: false });
            if (["LOCKED", "INVOICE_OPEN"].includes(synced.status)) throw error;
          }
          synced = await this.syncOrder(o.id, { useCache: false });
        }
        if (["CANCELLED", "EXPIRED"].includes(synced.status) && o.depositPaymentHash && ["LOCKED", "INVOICE_OPEN"].includes(o.depositStatus)) {
          try { await this.sellerFiber.cancelInvoice(o.depositPaymentHash); }
          catch (error) {
            const deposit = await this.sellerFiber.getInvoice(o.depositPaymentHash);
            if (!["Paid", "Cancelled", "Expired"].includes(deposit.status)) throw error;
          }
          synced = await this.syncOrder(o.id, { useCache: false });
        }
        if (synced.status !== prevStatus) {
          summary.transitioned += 1;
          summary.details.push({ orderId: o.id, from: prevStatus, to: synced.status });
        }
      } catch (_err) {
        // A missing invoice does not prove cancellation or refund. Preserve the
        // last known financial state and surface reconciliation failure.
        summary.errors += 1;
      }
    }
    return summary;
  }

  /**
   * M7 Public Stats: strictly separates product orders from labelled benchmark/test runs
   * AND from consented outside-tester aggregates.
   */
  getStats() {
    const allOrders = Object.values(this.orders);
    const summarize = (list) => {
      const median = (arr) => {
        const nums = arr.filter((n) => typeof n === "number" && Number.isFinite(n)).sort((a, b) => a - b);
        if (!nums.length) return null;
        return nums[Math.floor((nums.length - 1) / 2)];
      };
      return {
        totalOrders: list.length,
        locked: list.filter((o) => o.status === "LOCKED").length,
        staleLockedCount: list.filter((o) => {
          if (o.status !== "LOCKED") return false;
          const lockEvent = this.events.find((event) => event.orderId === o.id && event.type === "GOODS_HOLD_LOCKED");
          const lockedMs = Date.parse(o.lockedAt || lockEvent?.timestamp || o.createdAt);
          return Number.isFinite(lockedMs) && Date.now() > lockedMs + Number(o.deliveryWindowMs) + FNN_RANDOM_EXPIRY_RESERVE_MS;
        }).length,
        settled: list.filter((o) => o.status === "SETTLED").length,
        cancelled: list.filter((o) => o.status === "CANCELLED").length,
        expired: list.filter((o) => o.status === "EXPIRED").length,
        depositSettled: list.filter((o) => o.depositStatus === "SETTLED").length,
        depositCancelled: list.filter((o) => o.depositStatus === "CANCELLED").length,
        medianLockMs: median(list.map((o) => o.metrics?.lockMs)),
        medianDepositSettleMs: median(list.map((o) => o.metrics?.depositSettleMs)),
        medianSettleMs: median(list.map((o) => o.metrics?.settleMs)),
        medianCancelMs: median(list.map((o) => o.metrics?.cancelMs)),
      };
    };
    const productList = allOrders.filter((o) => (o.kind || "product") === "product");
    const benchmarkList = allOrders.filter((o) => o.kind === "benchmark");
    const prodSummary = summarize(productList);
    return {
      ...prodSummary,
      openOrders: this.countOpenOrders().total,
      totalEvents: this.events.length,
      productOrders: prodSummary,
      benchmarkOrders: summarize(benchmarkList),
      outsideTesters: this.getOutsideTesterAggregates(),
      latestAnchor: this.latestAnchor,
    };
  }
}
