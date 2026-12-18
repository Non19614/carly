/**
 * Carly Escrow Core — Pure Shared Domain Module (Zero Node.js APIs; imported by BOTH server and web)
 *
 * Single source of truth for:
 * 1. P1.1: computeDeposit() — bounded strictly by min(declaredDispatchCost, maxCapPct% of order),
 *    where maxCapPct is 10 or 20 ONLY (never 35% or 50%).
 * 2. P1.3: computeSellerAggregates() — protocol-provable per-seller outcomes excluding benchmark
 *    and hosted-demo-buyer orders, keyed by cryptographic sellerId (or marked legacy/unverified).
 */

export const ALLOWED_DEPOSIT_CAP_PCTS = Object.freeze([10, 20]);
export const DEFAULT_DEPOSIT_CAP_PCT = 20;

export function parseDecimalToBaseUnitsPure(value, decimals) {
  const str = String(value ?? "").trim();
  if (!/^\d+(\.\d+)?$/.test(str)) {
    throw new Error(`Invalid non-negative decimal amount: "${value}"`);
  }
  const [whole, frac = ""] = str.split(".");
  if (frac.length > decimals) {
    throw new Error(`Amount "${value}" exceeds max precision of ${decimals} decimal places`);
  }
  const paddedFrac = frac.padEnd(decimals, "0");
  return BigInt(whole) * (10n ** BigInt(decimals)) + BigInt(paddedFrac || "0");
}

export function formatBaseUnitsToNumber(baseUnits, decimals) {
  const scale = 10 ** decimals;
  return +(Number(baseUnits) / scale).toFixed(decimals);
}

/**
 * Pure, exact BigInt deposit calculation shared by server and browser.
 * Enforces:
 *   - maxCapPct in {10, 20} (rejects 35, 50, or anything else with DEPOSIT_EXCEEDS_DISPATCH_POLICY)
 *   - depositBaseUnits = min(dispatchCostBaseUnits, floor(totalBaseUnits * maxCapPct / 100))
 *   - depositBaseUnits + goodsBaseUnits === totalBaseUnits
 *   - goodsBaseUnits > 0n
 */
export function computeDeposit({ amount, dispatchCost = 0, maxCapPct = DEFAULT_DEPOSIT_CAP_PCT, decimals = 8 }) {
  const capPct = maxCapPct === null || maxCapPct === undefined || maxCapPct === "" ? DEFAULT_DEPOSIT_CAP_PCT : Number(maxCapPct);
  if (!Number.isInteger(capPct) || !ALLOWED_DEPOSIT_CAP_PCTS.includes(capPct)) {
    const err = new Error(
      `DEPOSIT_EXCEEDS_DISPATCH_POLICY: Deposit cap (${maxCapPct}%) is not allowed. Must be 10% or 20% and never exceed declared dispatch cost.`
    );
    err.statusCode = 400;
    err.code = "DEPOSIT_EXCEEDS_DISPATCH_POLICY";
    throw err;
  }

  const totalBaseUnits = parseDecimalToBaseUnitsPure(amount, decimals);
  if (totalBaseUnits <= 0n) {
    const err = new Error("Order amount must be positive");
    err.statusCode = 400;
    throw err;
  }

  const dispatchCostBaseUnits = parseDecimalToBaseUnitsPure(dispatchCost ?? 0, decimals);
  const maxCapBaseUnits = (totalBaseUnits * BigInt(capPct)) / 100n;
  const depositBaseUnits = dispatchCostBaseUnits < maxCapBaseUnits ? dispatchCostBaseUnits : maxCapBaseUnits;
  const goodsBaseUnits = totalBaseUnits - depositBaseUnits;

  if (goodsBaseUnits <= 0n) {
    const err = new Error("Goods hold amount after deposit must be positive");
    err.statusCode = 400;
    throw err;
  }

  return {
    capPct,
    totalBaseUnits,
    dispatchCostBaseUnits,
    depositBaseUnits,
    goodsBaseUnits,
    totalDisplay: formatBaseUnitsToNumber(totalBaseUnits, decimals),
    dispatchCostDisplay: formatBaseUnitsToNumber(dispatchCostBaseUnits, decimals),
    depositDisplay: formatBaseUnitsToNumber(depositBaseUnits, decimals),
    goodsDisplay: formatBaseUnitsToNumber(goodsBaseUnits, decimals),
  };
}

/**
 * Single source of truth for per-seller public reputation aggregates (P1.3).
 * Counts ONLY protocol-provable outcomes:
 *   - settled (cryptographic buyer S2 reveal)
 *   - refundedBeforeDispatch (cancelled/expired while deposit unsettled)
 *   - refundedAfterDispatch (goods cancelled/expired after dispatch deposit settled)
 * Strictly excludes:
 *   - kind === "benchmark"
 *   - orders paid via DEMO_HOSTED_BUYER_FALLBACK (counted separately as demoOrders)
 * Never exposes buyer identity, tokens, or unrevealed secrets.
 */
export function computeSellerAggregates(events = []) {
  const orderMap = new Map();

  for (const ev of events || []) {
    if (!ev || !ev.orderId) continue;
    const rec = orderMap.get(ev.orderId) || {
      orderId: ev.orderId,
      sellerId: null,
      sellerHandle: null,
      verifiedIdentity: false,
      kind: "product",
      isDemoBuyer: false,
      depositSettled: false,
      outcome: null, // "SETTLED" | "REFUNDED"
    };

    if (ev.type === "ORDER_CREATED") {
      if (ev.sellerId) {
        rec.sellerId = String(ev.sellerId);
        rec.verifiedIdentity = true;
      }
      if (ev.sellerHandle) rec.sellerHandle = String(ev.sellerHandle).trim();
      if (ev.kind === "benchmark") rec.kind = "benchmark";
    } else if (ev.type === "DEMO_HOSTED_BUYER_FALLBACK") {
      rec.isDemoBuyer = true;
    } else if (ev.type === "GOODS_HOLD_LOCKED" || ev.type === "DEPOSIT_LOCKED") {
      if (ev.buyerMode === "DEMO_HOSTED_BUYER_FALLBACK") {
        rec.isDemoBuyer = true;
      }
    } else if (ev.type === "DEPOSIT_SETTLED") {
      rec.depositSettled = true;
    } else if (ev.type === "GOODS_HOLD_SETTLED") {
      rec.outcome = "SETTLED";
    } else if (
      ev.type === "GOODS_HOLD_CANCELLED" ||
      ev.type === "ORDER_CANCELLED" ||
      ev.type === "GOODS_HOLD_EXPIRED_UNREVEALED"
    ) {
      if (rec.outcome !== "SETTLED") rec.outcome = "REFUNDED";
    }

    orderMap.set(ev.orderId, rec);
  }

  const byKey = new Map();
  for (const rec of orderMap.values()) {
    if (rec.kind === "benchmark") continue;
    if (!rec.sellerId && !rec.sellerHandle) continue;

    const key = rec.sellerId ? `id:${rec.sellerId}` : `legacy:${rec.sellerHandle}`;
    const agg = byKey.get(key) || {
      sellerId: rec.sellerId || null,
      sellerHandle: rec.sellerHandle || "unknown",
      verifiedIdentity: Boolean(rec.sellerId),
      settled: 0,
      refundedBeforeDispatch: 0,
      refundedAfterDispatch: 0,
      demoOrders: 0,
    };

    if (rec.sellerHandle) agg.sellerHandle = rec.sellerHandle;

    if (rec.isDemoBuyer) {
      if (rec.outcome) agg.demoOrders += 1;
      byKey.set(key, agg);
      continue;
    }

    if (rec.outcome === "SETTLED") {
      agg.settled += 1;
    } else if (rec.outcome === "REFUNDED") {
      if (rec.depositSettled) agg.refundedAfterDispatch += 1;
      else agg.refundedBeforeDispatch += 1;
    }

    byKey.set(key, agg);
  }

  return [...byKey.values()].sort(
    (a, b) =>
      b.settled +
      b.refundedBeforeDispatch +
      b.refundedAfterDispatch -
      (a.settled + a.refundedBeforeDispatch + a.refundedAfterDispatch)
  );
}

/**
 * P3.4: Pure NGN illustrative reference formatter (never presented as settled value).
 */
export function formatIllustrativeNgn(tusdAmount, fx) {
  const amt = Number(tusdAmount);
  if (!Number.isFinite(amt) || amt <= 0) {
    return { ok: false, ngnAmount: null, text: "rate unavailable" };
  }
  if (!fx || !fx.ok || !Number.isFinite(Number(fx.rate)) || Number(fx.rate) <= 0) {
    return { ok: false, ngnAmount: null, text: "NGN reference rate unavailable (testnet, no real money)" };
  }
  const rate = Number(fx.rate);
  const ngnAmount = Math.round(amt * rate);
  const formattedNgn = ngnAmount.toLocaleString("en-NG");
  const formattedRate = Math.round(rate).toLocaleString("en-NG");
  const source = fx.source || "open.er-api.com";
  const timeStr = fx.fetchedAt ? String(fx.fetchedAt).slice(11, 16) + " UTC" : "cached";
  return {
    ok: true,
    ngnAmount,
    text: `~NGN ${formattedNgn} (illustrative; 1 TUSD = NGN ${formattedRate} from ${source} at ${timeStr}; testnet, no real money)`,
  };
}

// Escape untrusted text for HTML text and quoted attributes. Keep protocol data raw.
export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

export function csvCell(value) {
  const text = String(value ?? "");
  const safe = /^[=+@\-\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function canonicalSellerCreate(fields) {
  const asset = String(fields.asset || "CKB").toUpperCase();
  return JSON.stringify({
    version: 2,
    sellerHandle: String(fields.sellerHandle || "").trim(),
    itemName: String(fields.itemName || "").trim(),
    asset,
    amount: Number(asset === "TUSD" ? fields.amountTusd ?? fields.amountCkb : fields.amountCkb),
    dispatchCost: fields.dispatchCost == null || fields.dispatchCost === "" ? null : Number(fields.dispatchCost),
    deposit: Number(asset === "TUSD" ? fields.depositTusd ?? fields.depositCkb ?? 0 : fields.depositCkb ?? 0),
    depositRatePct: fields.depositRatePct == null ? null : Number(fields.depositRatePct),
    depositPaymentHash: fields.depositPaymentHash ? String(fields.depositPaymentHash).toLowerCase() : null,
    payoutAddress: String(fields.payoutAddress || "").trim() || null,
    deliveryWindowMs: Number(fields.deliveryWindowMs ?? 43200000),
    checkoutExpirySecs: Number(fields.checkoutExpirySecs ?? 900),
    derivationVersion: fields.derivationVersion === 1 ? 1 : 2,
    kind: fields.kind === "benchmark" ? "benchmark" : "product",
    sellerSignedAt: String(fields.sellerSignedAt || ""),
  });
}
