#!/usr/bin/env node
/**
 * P5.2 Webhook Tests: HMAC-SHA256 verification, replay window rejection, and retry on HTTP 500
 */

import test from "node:test";
import assert from "node:assert/strict";
import { signWebhookPayload, verifyWebhookSignature, WebhookDispatcher } from "../packages/escrow-core/webhooks.mjs";

test("P5.2 Webhook signature: valid HMAC passes, tampered body fails, replay outside window rejected", () => {
  const secret = "whsec_test_12345";
  const body = JSON.stringify({ event: "SETTLED", orderId: "ord_1234567890ab" });
  const nowSec = 1_766_000_000;
  const sig = signWebhookPayload(secret, nowSec, body);

  // Valid within window
  const ok = verifyWebhookSignature({ secret, signatureHeader: sig, bodyStr: body, nowSec: nowSec + 60 });
  assert.equal(ok.ok, true);

  // Tampered body rejected
  const tampered = verifyWebhookSignature({ secret, signatureHeader: sig, bodyStr: body + " ", nowSec: nowSec + 10 });
  assert.equal(tampered.ok, false);
  assert.equal(tampered.reason, "INVALID_SIGNATURE");

  // Wrong secret rejected
  const wrongSec = verifyWebhookSignature({ secret: "whsec_wrong", signatureHeader: sig, bodyStr: body, nowSec: nowSec + 10 });
  assert.equal(wrongSec.ok, false);

  // Replay outside ±300s tolerance rejected
  const stale = verifyWebhookSignature({ secret, signatureHeader: sig, bodyStr: body, nowSec: nowSec + 301 });
  assert.equal(stale.ok, false);
  assert.equal(stale.reason, "TIMESTAMP_OUT_OF_WINDOW");
});

test("P5.2 WebhookDispatcher: retries on HTTP 500 with identical idempotency key and succeeds on attempt 3", async () => {
  const calls = [];
  const fakeFetch = async (url, opts) => {
    calls.push({ url, headers: opts.headers, body: opts.body });
    if (calls.length < 3) return { ok: false, status: 500 };
    return { ok: true, status: 200 };
  };
  const dispatcher = new WebhookDispatcher({ fetchImpl: fakeFetch, maxAttempts: 3, baseDelayMs: 5 });
  const res = await dispatcher.dispatch({
    url: "https://merchant.example/webhooks/carly",
    secret: "whsec_retry",
    eventType: "SETTLED",
    orderId: "ord_abcdef123456",
    seq: 7,
    data: { status: "SETTLED" },
  });

  assert.equal(res.ok, true);
  assert.equal(res.attempts, 3);
  assert.equal(calls.length, 3);
  assert.equal(calls[0].headers["X-Carly-Idempotency-Key"], "ord_abcdef123456:SETTLED:7");
  assert.equal(calls[1].headers["X-Carly-Idempotency-Key"], "ord_abcdef123456:SETTLED:7");
  assert.equal(calls[2].headers["X-Carly-Idempotency-Key"], "ord_abcdef123456:SETTLED:7");

  // Signature on final delivered request verifies cleanly
  const v = verifyWebhookSignature({
    secret: "whsec_retry",
    signatureHeader: calls[2].headers["X-Carly-Signature"],
    bodyStr: calls[2].body,
  });
  assert.equal(v.ok, true);
});
