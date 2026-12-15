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

// [MOCKED] Indicative display rates ONLY — real NGN settlement requires a licensed Nigerian off-ramp partner.
export const MOCK_FX = Object.freeze({
  isMocked: true,
  label: "[MOCKED] Indicative FX — Simulated Naira Preview",
  ngnPerUsd: 1600,
  usdPerCkb: 0.005,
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
