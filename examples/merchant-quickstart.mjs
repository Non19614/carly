#!/usr/bin/env node
/**
 * Carly Merchant Quickstart (<60 lines)
 * Creates a delivery-gated escrow order and verifies a Carly HMAC-SHA256 webhook signature.
 *
 * Usage: CARLY_API=https://app-production-cad57e53.up.railway.app node examples/merchant-quickstart.mjs
 */
import crypto from "node:crypto";
import { signWebhookPayload, verifyWebhookSignature } from "../packages/escrow-core/webhooks.mjs";

const API = process.env.CARLY_API || "http://127.0.0.1:4000";
const WEBHOOK_SECRET = process.env.CARLY_WEBHOOK_SECRET || "whsec_demo_test_secret";

// 1. Create a seller-signed or standard Pay-Safely order (deposit bounded to min(dispatchCost, 20%))
const s1 = crypto.randomBytes(32);
const depositPaymentHash = "0x" + crypto.createHash("sha256").update(s1).digest("hex");

const res = await fetch(`${API}/api/orders`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    sellerHandle: "@quickstart_merchant",
    itemName: "AirPods Pro (Testnet)",
    asset: "TUSD",
    amountCkb: 50,
    amountTusd: 50,
    dispatchCost: 4,
    depositCkb: 4,
    depositTusd: 4,
    depositPaymentHash,
    deliveryWindowMs: 12 * 3600 * 1000,
  }),
});
const { order, sellerToken } = await res.json();
console.log("Created order:", order.id, "Buyer link:", `${API}/#/pay/${order.id}`);
console.log("Seller token (keep secret):", sellerToken.slice(0, 8) + "...");

// 2. Verify an incoming Carly webhook (HMAC-SHA256 + 5-minute replay window)
const sampleBody = JSON.stringify({
  id: `${order.id}:SETTLED:12`,
  event: "SETTLED",
  orderId: order.id,
  seq: 12,
  data: { status: "SETTLED", platformFeeDisplay: 0.23 },
});
const nowSec = Math.floor(Date.now() / 1000);
const header = signWebhookPayload(WEBHOOK_SECRET, nowSec, sampleBody);
const check = verifyWebhookSignature({
  secret: WEBHOOK_SECRET,
  signatureHeader: header,
  bodyStr: sampleBody,
  nowSec,
});
console.log("Webhook verification:", check);
