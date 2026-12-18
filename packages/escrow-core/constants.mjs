/**
 * Carly Escrow Core — Protocol Constants (Verified on fnn v0.10.1, CKB Testnet)
 */

// Hard protocol bounds verified empirically in Pillar 2a (fixtures/pillar2/2a_expiry_delta.json)
export const MIN_FINAL_EXPIRY_DELTA_MS = 160 * 60 * 1000; // 9,600,000 ms (2h 40m hard floor)
export const PROTOCOL_MAX_EXPIRY_MS = 14 * 24 * 60 * 60 * 1000; // 1,209,600,000 ms (14 days)
export const SAFE_MAX_FINAL_EXPIRY_DELTA_MS = 312 * 60 * 60 * 1000; // 13 days (safe margin below 327.9h 2-hop / 332h 1-hop)
export const DEFAULT_FINAL_EXPIRY_DELTA_MS = 12 * 60 * 60 * 1000; // 12 hours (same-day Lagos delivery)
export const DEFAULT_CHECKOUT_EXPIRY_SECS = 15 * 60; // 15 min checkout link window (unpaid only)

export const SHANNONS_PER_CKB = 100_000_000n;
export const CKB_DECIMALS = 8;
export const TEST_TUSD_DECIMALS = 6;
export const TEST_TUSD_BASE_UNITS = 1_000_000n;

/**
 * Exact decimal-to-BigInt base-unit conversion (avoids IEEE-754 float rounding bugs).
 */
export function parseDecimalToBaseUnits(value, decimals) {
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

import {
  ALLOWED_DEPOSIT_CAP_PCTS,
  DEFAULT_DEPOSIT_CAP_PCT,
  computeDeposit,
  computeSellerAggregates,
} from "./shared.mjs";

export {
  ALLOWED_DEPOSIT_CAP_PCTS,
  DEFAULT_DEPOSIT_CAP_PCT,
  computeDeposit,
  computeSellerAggregates,
};

// Allowed optional lower deposit cap percentages (10% or 20% only; never > declared dispatch cost).
export const ALLOWED_DEPOSIT_RATES = ALLOWED_DEPOSIT_CAP_PCTS;

// Live Carly platform fee: 0.5% (50 bps) on settled goods hold only.
// 0% on cancelled/expired orders and 0% on dispatch deposits.
export const PLATFORM_FEE_BPS = 50;
export function computePlatformFeeBaseUnits(goodsBaseUnits) {
  const goods = BigInt(goodsBaseUnits || 0n);
  if (goods <= 0n) return 0n;
  return (goods * BigInt(PLATFORM_FEE_BPS)) / 10_000n;
}

// Live CKB Testnet xUDT ("test TUSD") minted in fixtures/pillar1/1c_udt_mint.json
export const TEST_TUSD_UDT_SCRIPT = Object.freeze({
  code_hash: "0x25c29dc317811a6f6f3985a7a9ebc4838bd388d19d0feeecf0bcd60f6c0975bb",
  hash_type: "type",
  args: "0xb1b9b4085cbef020aac987f34165e7c5bfa6377a00588e227f12655f6797b26f00000000",
});

export function validateDeliveryWindowMs(ms) {
  if (!Number.isInteger(ms)) {
    throw new Error("deliveryWindowMs must be an integer number of milliseconds");
  }
  if (ms < MIN_FINAL_EXPIRY_DELTA_MS) {
    throw new Error(
      `deliveryWindowMs (${ms}ms) is below Fiber protocol minimum of ${MIN_FINAL_EXPIRY_DELTA_MS}ms (160 minutes)`
    );
  }
  if (ms > SAFE_MAX_FINAL_EXPIRY_DELTA_MS) {
    throw new Error(
      `deliveryWindowMs (${ms}ms) exceeds safe maximum of ${SAFE_MAX_FINAL_EXPIRY_DELTA_MS}ms (312 hours / 13 days)`
    );
  }
  return ms;
}
