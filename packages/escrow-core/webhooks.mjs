/**
 * P5.2: Merchant Webhooks (HMAC-SHA256 signed, replay-protected, retry with backoff, idempotency key)
 */

import crypto from "node:crypto";

export const WEBHOOK_EVENT_MAP = {
  GOODS_HOLD_LOCKED: "ORDER_LOCKED",
  DEPOSIT_SETTLED: "DISPATCHED",
  GOODS_HOLD_SETTLED: "SETTLED",
  GOODS_HOLD_CANCELLED: "REFUNDED",
  GOODS_HOLD_EXPIRED_UNREVEALED: "REFUNDED",
};

/**
 * Signs payload using HMAC-SHA256 over `${timestampSec}.${bodyStr}`.
 * Returns header value `t=<timestampSec>,v1=<hex>`.
 */
export function signWebhookPayload(secret, timestampSec, bodyStr) {
  const mac = crypto
    .createHmac("sha256", String(secret))
    .update(`${timestampSec}.${bodyStr}`, "utf8")
    .digest("hex");
  return `t=${timestampSec},v1=${mac}`;
}

/**
 * Verifies X-Carly-Signature header with constant-time compare and timestamp replay window.
 */
export function verifyWebhookSignature({
  secret,
  signatureHeader,
  bodyStr,
  nowSec = Math.floor(Date.now() / 1000),
  toleranceSec = 300,
}) {
  if (!secret || !signatureHeader || typeof bodyStr !== "string") {
    return { ok: false, reason: "MISSING_INPUT" };
  }
  const parts = Object.fromEntries(
    String(signatureHeader)
      .split(",")
      .map((kv) => kv.trim().split("="))
      .filter((p) => p.length === 2)
  );
  const ts = Number(parts.t);
  const sigHex = parts.v1;
  if (!Number.isFinite(ts) || !sigHex || !/^[a-f0-9]{64}$/i.test(sigHex)) {
    return { ok: false, reason: "MALFORMED_SIGNATURE" };
  }
  if (Math.abs(nowSec - ts) > toleranceSec) {
    return { ok: false, reason: "TIMESTAMP_OUT_OF_WINDOW" };
  }
  const expectedHex = crypto
    .createHmac("sha256", String(secret))
    .update(`${ts}.${bodyStr}`, "utf8")
    .digest("hex");
  const a = Buffer.from(sigHex.toLowerCase(), "hex");
  const b = Buffer.from(expectedHex, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: "INVALID_SIGNATURE" };
  }
  return { ok: true, timestampSec: ts };
}

export class WebhookDispatcher {
  constructor({ fetchImpl = fetch, maxAttempts = 3, baseDelayMs = 150 } = {}) {
    this.fetchImpl = fetchImpl;
    this.maxAttempts = maxAttempts;
    this.baseDelayMs = baseDelayMs;
    this.deliveries = [];
  }

  async dispatch({ url, secret, eventType, orderId, seq, data }) {
    if (!url || !secret) return { ok: false, skipped: true };
    const idempotencyKey = `${orderId}:${eventType}:${seq}`;
    const bodyObj = {
      id: idempotencyKey,
      event: eventType,
      orderId,
      seq,
      timestamp: new Date().toISOString(),
      data,
    };
    const bodyStr = JSON.stringify(bodyObj);

    let lastStatus = null;
    let lastError = null;
    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      const ts = Math.floor(Date.now() / 1000);
      const signature = signWebhookPayload(secret, ts, bodyStr);
      try {
        const res = await this.fetchImpl(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Carly-Signature": signature,
            "X-Carly-Idempotency-Key": idempotencyKey,
            "X-Carly-Event": eventType,
          },
          body: bodyStr,
          signal: AbortSignal.timeout(10000),
          redirect: "error",
        });
        lastStatus = res.status;
        if (res.ok) {
          const rec = { idempotencyKey, eventType, orderId, attempts: attempt, status: res.status, ok: true };
          this.deliveries.push(rec);
          return rec;
        }
        // Only retry on 5xx or 429
        if (res.status < 500 && res.status !== 429) {
          const rec = { idempotencyKey, eventType, orderId, attempts: attempt, status: res.status, ok: false };
          this.deliveries.push(rec);
          return rec;
        }
      } catch (err) {
        lastError = err.message;
      }
      if (attempt < this.maxAttempts) {
        await new Promise((r) => setTimeout(r, this.baseDelayMs * attempt));
      }
    }
    const rec = { idempotencyKey, eventType, orderId, attempts: this.maxAttempts, status: lastStatus, error: lastError, ok: false };
    this.deliveries.push(rec);
    return rec;
  }
}
