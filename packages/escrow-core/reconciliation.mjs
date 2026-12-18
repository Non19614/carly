/**
 * Carly Escrow Core — Financial Reconciliation Engine
 *
 * Keeps native CKB and test TUSD (xUDT) strictly separate in integer BigInt base units.
 * Never double-counts locked buyer holds or Fiber channel balances as immediately withdrawable L1 float.
 * Explicitly discloses reliance on a prefunded testnet L1 withdrawal float.
 */

import {
  SHANNONS_PER_CKB,
  TEST_TUSD_BASE_UNITS,
  TEST_TUSD_UDT_SCRIPT,
  computePlatformFeeBaseUnits,
} from "./constants.mjs";
import { computePlatformFeeForOrder, computeSettledTotalShannons } from "./payout-service.mjs";

function emptyAssetLedger() {
  return {
    lockedGoodsHold: 0n,
    lockedDeposits: 0n,
    settledDeposits: 0n,
    settledGoodsGross: 0n,
    platformFeesEarned: 0n,
    sellerEntitlementNet: 0n,
    withdrawalsPending: 0n,
    withdrawalsCompleted: 0n,
    availableSellerLiability: 0n,
    refundedAndExpired: 0n,
    counts: {
      totalOrders: 0,
      lockedOrders: 0,
      settledOrders: 0,
      cancelledOrders: 0,
      expiredOrders: 0,
      pendingWithdrawals: 0,
      completedWithdrawals: 0,
      autoForwardedWithdrawals: 0,
      autoForwardFallbackOrders: 0,
    },
  };
}

function formatUnits(baseUnits, scale) {
  const num = Number(baseUnits) / Number(scale);
  return +num.toFixed(6);
}

function serializeLedger(ledger, scale) {
  const out = { counts: ledger.counts, baseUnits: {}, display: {} };
  for (const key of [
    "lockedGoodsHold",
    "lockedDeposits",
    "settledDeposits",
    "settledGoodsGross",
    "platformFeesEarned",
    "sellerEntitlementNet",
    "withdrawalsPending",
    "withdrawalsCompleted",
    "availableSellerLiability",
    "refundedAndExpired",
  ]) {
    out.baseUnits[key] = ledger[key].toString();
    out.display[key] = formatUnits(ledger[key], scale);
  }
  return out;
}

export function buildFinancialReconciliation({
  orders = {},
  payouts = {},
  hubChannels = null,
  floatBalances = null,
} = {}) {
  const ledgers = {
    CKB: emptyAssetLedger(),
    TUSD: emptyAssetLedger(),
  };
  const anomalies = [];

  const orderMap = Array.isArray(orders)
    ? Object.fromEntries(orders.map((o) => [o.id, o]))
    : orders || {};
  const payoutMap = Array.isArray(payouts)
    ? Object.fromEntries(payouts.map((p) => [p.orderId, p]))
    : payouts || {};

  // 1. Reconcile every order
  for (const order of Object.values(orderMap)) {
    const asset = String(order.asset || "CKB").toUpperCase() === "TUSD" ? "TUSD" : "CKB";
    const L = ledgers[asset];
    L.counts.totalOrders += 1;

    const total = BigInt(order.amountShannons || "0");
    const dep = BigInt(order.depositShannons || "0");
    const goods = total > dep ? total - dep : 0n;

    // Deposit accounting (0% platform fee always)
    if (dep > 0n) {
      if (order.depositStatus === "LOCKED") {
        L.lockedDeposits += dep;
      } else if (order.depositStatus === "SETTLED") {
        L.settledDeposits += dep;
      } else if (order.depositStatus === "CANCELLED" || order.depositStatus === "EXPIRED") {
        L.refundedAndExpired += dep;
      }
    }

    // Goods hold accounting
    if (order.status === "LOCKED") {
      L.counts.lockedOrders += 1;
      L.lockedGoodsHold += goods;
    } else if (order.status === "SETTLED") {
      L.counts.settledOrders += 1;
      L.settledGoodsGross += goods;
      if (order.autoForwardStatus === "FAILED_FALLBACK") {
        L.counts.autoForwardFallbackOrders += 1;
      }

      const linkedPayout = payoutMap[order.id];
      const isLegacyZeroFee =
        order.platformFeeBps === 0 ||
        (order.platformFeeBps === undefined &&
          (order.platformFeeShannons === undefined || String(order.platformFeeShannons) === "0") &&
          linkedPayout &&
          String(linkedPayout.platformFeeShannons || "0") === "0");

      const expectedFee = isLegacyZeroFee ? 0n : computePlatformFeeBaseUnits(goods);
      const recordedFee = isLegacyZeroFee ? 0n : computePlatformFeeForOrder(order);
      if (recordedFee !== expectedFee) {
        anomalies.push({
          code: "UNEXPLAINED_FEE_MISMATCH",
          orderId: order.id,
          asset,
          expectedFee: expectedFee.toString(),
          recordedFee: recordedFee.toString(),
        });
      }
      L.platformFeesEarned += recordedFee;
    } else if (order.status === "CANCELLED" || order.status === "EXPIRED") {
      if (order.status === "CANCELLED") L.counts.cancelledOrders += 1;
      else L.counts.expiredOrders += 1;
      L.refundedAndExpired += goods;

      if (order.platformFeeShannons && BigInt(order.platformFeeShannons) > 0n) {
        anomalies.push({
          code: "NONZERO_FEE_ON_UNSETTLED_ORDER",
          orderId: order.id,
          asset,
          status: order.status,
          platformFeeShannons: order.platformFeeShannons,
        });
      }
    }
  }

  // 2. Reconcile every payout against its order
  for (const rec of Object.values(payoutMap)) {
    if (!rec || rec.status === "FAILED") continue;
    const order = orderMap[rec.orderId];
    const recAsset = String(rec.asset || "CKB").toUpperCase() === "TUSD" ? "TUSD" : "CKB";
    const L = ledgers[recAsset];
    const netAmt = BigInt(rec.netAmountShannons || "0");
    // For CKB, payout deducts L1 network fee from seller entitlement; credit full seller entitlement consumed.
    const networkFee = recAsset === "CKB" ? BigInt(rec.feeShannons || "0") : 0n;
    const entitlementConsumed = netAmt + networkFee;

    if (!order) {
      anomalies.push({
        code: "ORPHAN_PAYOUT_RECORD",
        orderId: rec.orderId,
        asset: recAsset,
        netAmountShannons: netAmt.toString(),
      });
    } else {
      const ordAsset = String(order.asset || "CKB").toUpperCase() === "TUSD" ? "TUSD" : "CKB";
      if (ordAsset !== recAsset) {
        anomalies.push({
          code: "ASSET_MISMATCH_ON_PAYOUT",
          orderId: order.id,
          orderAsset: ordAsset,
          payoutAsset: recAsset,
        });
      }
      if (order.status !== "SETTLED") {
        anomalies.push({
          code: "UNSETTLED_ORDER_WITHDRAWN",
          orderId: order.id,
          orderStatus: order.status,
          payoutStatus: rec.status,
        });
      } else {
        const isLegacyZeroFee =
          order.platformFeeBps === 0 ||
          (order.platformFeeBps === undefined &&
            order.platformFeeShannons === undefined &&
            String(rec.platformFeeShannons || "0") === "0");
        const orderFee = isLegacyZeroFee ? 0n : computePlatformFeeForOrder(order);
        const maxEntitled = computeSettledTotalShannons(order) - orderFee;
        if (entitlementConsumed > maxEntitled) {
          anomalies.push({
            code: "OVER_WITHDRAWN_ORDER",
            orderId: order.id,
            asset: recAsset,
            entitlementConsumed: entitlementConsumed.toString(),
            maxEntitled: maxEntitled.toString(),
          });
        }
      }
    }

    if (rec.status === "CONFIRMED") {
      L.counts.completedWithdrawals += 1;
      if (rec.autoForwarded) L.counts.autoForwardedWithdrawals += 1;
      L.withdrawalsCompleted += entitlementConsumed;
    } else if (rec.status === "REQUESTED" || rec.status === "SENT") {
      L.counts.pendingWithdrawals += 1;
      if (rec.autoForwarded) L.counts.autoForwardedWithdrawals += 1;
      L.withdrawalsPending += entitlementConsumed;
    }
    if (rec.autoForwarded && order && !order.payoutAddress) {
      anomalies.push({
        code: "AUTO_FORWARD_WITHOUT_ORDER_ADDRESS",
        orderId: order.id,
        payoutStatus: rec.status,
      });
    }
  }

  // 3. Finalize seller net entitlements & available liabilities
  for (const asset of ["CKB", "TUSD"]) {
    const L = ledgers[asset];
    L.sellerEntitlementNet = L.settledDeposits + L.settledGoodsGross - L.platformFeesEarned;
    L.availableSellerLiability = L.sellerEntitlementNet - L.withdrawalsPending - L.withdrawalsCompleted;
    if (L.availableSellerLiability < 0n) {
      anomalies.push({
        code: "NEGATIVE_AVAILABLE_LIABILITY",
        asset,
        availableSellerLiability: L.availableSellerLiability.toString(),
      });
    }
  }

  // 4. Actual controlled assets (Channel liquidity kept strictly separate from L1 withdrawal float)
  let channelSummary = null;
  if (Array.isArray(hubChannels)) {
    const ckb = { readyChannels: 0, localBaseUnits: 0n, remoteBaseUnits: 0n, pendingTlcCount: 0 };
    const tusd = { readyChannels: 0, localBaseUnits: 0n, remoteBaseUnits: 0n, pendingTlcCount: 0 };
    for (const ch of hubChannels) {
      if (ch.state?.state_name !== "ChannelReady") continue;
      const isTusd =
        Boolean(ch.funding_udt_type_script) &&
        String(ch.funding_udt_type_script.args || "").toLowerCase() === TEST_TUSD_UDT_SCRIPT.args.toLowerCase();
      const bucket = isTusd ? tusd : ckb;
      bucket.readyChannels += 1;
      bucket.localBaseUnits += BigInt(ch.local_balance || "0");
      bucket.remoteBaseUnits += BigInt(ch.remote_balance || "0");
      bucket.pendingTlcCount += (ch.pending_tlcs || []).length;
    }
    channelSummary = {
      note: "Fiber channel liquidity on Carly Hub. NOT counted as immediately withdrawable L1 payout float.",
      CKB: {
        readyChannels: ckb.readyChannels,
        localShannons: ckb.localBaseUnits.toString(),
        localCkb: formatUnits(ckb.localBaseUnits, SHANNONS_PER_CKB),
        remoteShannons: ckb.remoteBaseUnits.toString(),
        remoteCkb: formatUnits(ckb.remoteBaseUnits, SHANNONS_PER_CKB),
        pendingTlcCount: ckb.pendingTlcCount,
      },
      TUSD: {
        readyChannels: tusd.readyChannels,
        localBaseUnits: tusd.localBaseUnits.toString(),
        localTusd: formatUnits(tusd.localBaseUnits, TEST_TUSD_BASE_UNITS),
        remoteBaseUnits: tusd.remoteBaseUnits.toString(),
        remoteTusd: formatUnits(tusd.remoteBaseUnits, TEST_TUSD_BASE_UNITS),
        pendingTlcCount: tusd.pendingTlcCount,
      },
    };
  }

  let l1FloatSummary = null;
  if (floatBalances && floatBalances.configured) {
    const ckbFloat = BigInt(floatBalances.ckbShannons || "0");
    const tusdFloat = BigInt(floatBalances.tusdBaseUnits || "0");
    l1FloatSummary = {
      note: "Prefunded throwaway CKB Testnet L1 withdrawal float [DISCLOSED].",
      CKB: {
        reserveShannons: ckbFloat.toString(),
        reserveCkb: formatUnits(ckbFloat, SHANNONS_PER_CKB),
        coversAvailableLiability: ckbFloat >= ledgers.CKB.availableSellerLiability,
      },
      TUSD: {
        reserveBaseUnits: tusdFloat.toString(),
        reserveTusd: formatUnits(tusdFloat, TEST_TUSD_BASE_UNITS),
        coversAvailableLiability: tusdFloat >= ledgers.TUSD.availableSellerLiability,
      },
    };
    if (ckbFloat < ledgers.CKB.availableSellerLiability) {
      anomalies.push({
        code: "INSUFFICIENT_FLOAT_RESERVE",
        asset: "CKB",
        reserveShannons: ckbFloat.toString(),
        availableSellerLiability: ledgers.CKB.availableSellerLiability.toString(),
      });
    }
    if (tusdFloat < ledgers.TUSD.availableSellerLiability) {
      anomalies.push({
        code: "INSUFFICIENT_FLOAT_RESERVE",
        asset: "TUSD",
        reserveBaseUnits: tusdFloat.toString(),
        availableSellerLiability: ledgers.TUSD.availableSellerLiability.toString(),
      });
    }
  }

  return {
    ok: true,
    healthy: anomalies.length === 0,
    generatedAt: new Date().toISOString(),
    custodyDisclosure:
      "Buyer locked holds are non-custodial on Fiber and excluded from withdrawable seller liabilities. Settled seller balances are hosted on Carly Hub until withdrawn from a prefunded CKB Testnet L1 float [DISCLOSED].",
    assets: {
      CKB: serializeLedger(ledgers.CKB, SHANNONS_PER_CKB),
      TUSD: serializeLedger(ledgers.TUSD, TEST_TUSD_BASE_UNITS),
    },
    actualControlledAssets: {
      hubFiberChannels: channelSummary,
      l1PayoutFloat: l1FloatSummary,
    },
    anomalies,
  };
}

/**
 * Computes privacy-safe per-seller aggregates directly from the public hash-chained event log.
 * Never outputs buyer identity, tokens, or secrets.
 */
export function computeSellerVerifyAggregates(events = []) {
  const orderSeller = new Map();
  const orderState = new Map(); // orderId -> { settled, cancelled, expired, hasHandoverAttempt }

  for (const ev of events || []) {
    if (!ev || !ev.orderId) continue;
    if (ev.type === "ORDER_CREATED" && ev.sellerHandle) {
      orderSeller.set(ev.orderId, String(ev.sellerHandle).trim());
    } else if (ev.sellerHandle && !orderSeller.has(ev.orderId)) {
      orderSeller.set(ev.orderId, String(ev.sellerHandle).trim());
    }
    const st = orderState.get(ev.orderId) || {
      settled: false,
      cancelled: false,
      expired: false,
      hasHandoverAttempt: false,
    };
    if (ev.type === "GOODS_HOLD_SETTLED") st.settled = true;
    else if (ev.type === "GOODS_HOLD_CANCELLED" || ev.type === "ORDER_CANCELLED") st.cancelled = true;
    else if (ev.type === "GOODS_HOLD_EXPIRED_UNREVEALED") st.expired = true;
    else if (ev.type === "HANDOVER_ATTEMPT") st.hasHandoverAttempt = true;
    orderState.set(ev.orderId, st);
  }

  const bySeller = new Map();
  for (const [orderId, st] of orderState.entries()) {
    const seller = orderSeller.get(orderId);
    if (!seller) continue;
    const agg = bySeller.get(seller) || {
      sellerHandle: seller,
      settled: 0,
      cancelledOrExpired: 0,
      expiredAfterHandoverAttempt: 0,
    };
    if (st.settled) {
      agg.settled += 1;
    } else if (st.expired) {
      agg.cancelledOrExpired += 1;
      if (st.hasHandoverAttempt) agg.expiredAfterHandoverAttempt += 1;
    } else if (st.cancelled) {
      agg.cancelledOrExpired += 1;
    }
    bySeller.set(seller, agg);
  }

  return [...bySeller.values()].sort(
    (a, b) => b.settled + b.cancelledOrExpired - (a.settled + a.cancelledOrExpired)
  );
}
