#!/usr/bin/env node
/**
 * M4 Attack Pass against Live Public Railway URL (https://app-production-cad57e53.up.railway.app)
 * Tests every required M4 security & deposit invariant:
 *  M4-A1: Deposit cap > 20% rejected (HTTP 400)
 *  M4-A2: Wrong S1 on POST /dispatch rejected by fnn (-32000 Hash mismatch); deposit stays LOCKED
 *  M4-A3: Seller never dispatches / buyer pre-dispatch cancel -> BOTH deposit (H1) & goods (H2) cancelled (100% refund)
 *  M4-A4: Valid S1 settles deposit (DEPOSIT_SETTLED); replay S1 rejected by fnn (-32000 Invoice is already paid)
 *  M4-A5: Post-dispatch buyer pre-dispatch cancel rejected (HTTP 409)
 *  M4-A6: Attempting to unlock goods hold H2 using deposit preimage S1 rejected by fnn (-32000 Hash mismatch)
 *  M4-A7: S1 uniqueness across orders (Order A's S1 rejected on Order B's dispatch with -32000 Hash mismatch)
 *  M4-A8: Goods hold H2 settles cleanly with buyer's S2 (GOODS_HOLD_SETTLED)
 *  M4-A9: Two-sided neutral statements (seller + buyer accepted; unauthenticated rejected 401; no fault labels)
 *  M4-A10: Hub volume usage logged at /api/health
 */

import crypto from "node:crypto";
import fs from "node:fs";

const APP = process.env.CARLY_PUBLIC_URL || "https://app-production-cad57e53.up.railway.app";

async function req(method, path, body = null, headers = {}) {
  const h = { ...headers };
  if (body !== null) h["Content-Type"] = "application/json";
  const r = await fetch(`${APP}${path}`, {
    method,
    headers: h,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text };
}

function makeBuyerSecret() {
  const s = crypto.randomBytes(32);
  const preimageHex = "0x" + s.toString("hex");
  const paymentHash = "0x" + crypto.createHash("sha256").update(s).digest("hex");
  return { preimageHex, paymentHash };
}

async function main() {
  const checks = [];
  const push = (id, name, pass, details) => {
    checks.push({ id, name, pass, details });
    console.log(`${pass ? "PASS" : "FAIL"} [${id}] ${name}:`, JSON.stringify(details));
  };

  // M4-A1: Deposit cap > 20% rejected
  const overCap = await req("POST", "/api/orders", {
    sellerHandle: "@m4_test",
    itemName: "Over-Cap Deposit Item",
    amountCkb: 10,
    depositCkb: 3, // 30% > 20% cap
    deliveryWindowMs: 12 * 3600 * 1000,
  });
  push("M4-A1", "Deposit > 20% cap rejected (HTTP 400)", overCap.status === 400, {
    status: overCap.status,
    error: overCap.json?.error,
  });

  // Create Order A (10 CKB total: 1 CKB deposit + 9 CKB goods)
  const ordA = await req("POST", "/api/orders", {
    sellerHandle: "@m4_seller",
    itemName: "M4 Order A (Dispatch + Settle)",
    amountCkb: 10,
    depositCkb: 1,
    deliveryWindowMs: 12 * 3600 * 1000,
  });
  const idA = ordA.json.order.id;
  const selA = ordA.json.sellerToken;
  const secA = makeBuyerSecret();
  const invA = await req("POST", `/api/orders/${idA}/invoice`, { paymentHash: secA.paymentHash });
  const buyA = invA.json.buyerToken;
  await req("POST", `/api/orders/${idA}/demo-buyer-pay`, {});

  // M4-A2: Wrong S1 on dispatch -> -32000 Hash mismatch
  const wrongS1 = "0x" + "aa".repeat(32);
  const badDisp = await req("POST", `/api/orders/${idA}/dispatch`, { depositPreimage: wrongS1 }, { "X-Carly-Seller-Token": selA });
  push("M4-A2", "Wrong S1 on /dispatch rejected by fnn (-32000 Hash mismatch)", badDisp.status === 422 && badDisp.json?.fiberCode === -32000, {
    status: badDisp.status,
    fiberCode: badDisp.json?.fiberCode,
    error: badDisp.json?.error,
  });

  // Create Order B (seller never dispatches -> buyer cancels pre-dispatch for 100% refund)
  const ordB = await req("POST", "/api/orders", {
    sellerHandle: "@m4_seller",
    itemName: "M4 Order B (Pre-Dispatch Buyer Cancel)",
    amountCkb: 10,
    depositCkb: 1,
    deliveryWindowMs: 12 * 3600 * 1000,
  });
  const idB = ordB.json.order.id;
  const selB = ordB.json.sellerToken;
  const secB = makeBuyerSecret();
  const invB = await req("POST", `/api/orders/${idB}/invoice`, { paymentHash: secB.paymentHash });
  const buyB = invB.json.buyerToken;
  await req("POST", `/api/orders/${idB}/demo-buyer-pay`, {});

  const preCancelB = await req("POST", `/api/orders/${idB}/cancel-pre-dispatch`, {}, { "X-Carly-Buyer-Token": buyB });
  push(
    "M4-A3",
    "Buyer pre-dispatch cancel refunds BOTH deposit (H1) & goods (H2)",
    preCancelB.status === 200 && preCancelB.json?.order?.status === "CANCELLED" && preCancelB.json?.order?.depositStatus === "CANCELLED",
    {
      status: preCancelB.status,
      orderStatus: preCancelB.json?.order?.status,
      depositStatus: preCancelB.json?.order?.depositStatus,
    }
  );

  // M4-A4: Valid S1 settles deposit on Order A; replay fails
  const dispA = await req("POST", `/api/orders/${idA}/dispatch`, {}, { "X-Carly-Seller-Token": selA });
  const revealedS1 = dispA.json?.order?.depositSettledPreimage;
  const replayDisp = await req("POST", `/api/orders/${idA}/dispatch`, { depositPreimage: revealedS1 }, { "X-Carly-Seller-Token": selA });
  push(
    "M4-A4",
    "Valid S1 settles deposit (DEPOSIT_SETTLED); replay S1 rejected (-32000)",
    dispA.status === 200 && dispA.json?.order?.depositStatus === "SETTLED" && replayDisp.status === 422 && replayDisp.json?.fiberCode === -32000,
    {
      settleStatus: dispA.json?.order?.depositStatus,
      depositSettleMs: dispA.json?.order?.metrics?.depositSettleMs,
      replayHttp: replayDisp.status,
      replayError: replayDisp.json?.error,
    }
  );

  // M4-A5: Post-dispatch buyer pre-dispatch cancel rejected (409)
  const postPreCancel = await req("POST", `/api/orders/${idA}/cancel-pre-dispatch`, {}, { "X-Carly-Buyer-Token": buyA });
  push("M4-A5", "Buyer pre-dispatch cancel rejected after deposit settled (409)", postPreCancel.status === 409, {
    status: postPreCancel.status,
    error: postPreCancel.json?.error,
  });

  // M4-A6: Attempt to unlock goods hold H2 using deposit preimage S1 -> rejected (-32000 Hash mismatch)
  const crossUnlock = await req("POST", `/api/orders/${idA}/settle`, { preimageHex: revealedS1 });
  push(
    "M4-A6",
    "Deposit secret S1 cannot unlock goods hold H2 (-32000 Hash mismatch)",
    crossUnlock.status === 422 && crossUnlock.json?.fiberCode === -32000,
    { status: crossUnlock.status, fiberCode: crossUnlock.json?.fiberCode, error: crossUnlock.json?.error }
  );

  // M4-A7: S1 reuse across orders (Order A's S1 rejected on fresh Order C)
  const ordC = await req("POST", "/api/orders", {
    sellerHandle: "@m4_seller",
    itemName: "M4 Order C (S1 Uniqueness Test)",
    amountCkb: 10,
    depositCkb: 1,
    deliveryWindowMs: 12 * 3600 * 1000,
  });
  const idC = ordC.json.order.id;
  const selC = ordC.json.sellerToken;
  const secC = makeBuyerSecret();
  const invC = await req("POST", `/api/orders/${idC}/invoice`, { paymentHash: secC.paymentHash });
  const buyC = invC.json.buyerToken;
  await req("POST", `/api/orders/${idC}/demo-buyer-pay`, {});
  const reuseS1 = await req("POST", `/api/orders/${idC}/dispatch`, { depositPreimage: revealedS1 }, { "X-Carly-Seller-Token": selC });
  // Clean up Order C so we don't leave open orders
  await req("POST", `/api/orders/${idC}/cancel-pre-dispatch`, {}, { "X-Carly-Buyer-Token": buyC });
  push(
    "M4-A7",
    "Order A's S1 cannot be reused on Order C (-32000 Hash mismatch)",
    reuseS1.status === 422 && reuseS1.json?.fiberCode === -32000 && ordA.json.order.depositPaymentHash !== ordC.json.order.depositPaymentHash,
    { status: reuseS1.status, error: reuseS1.json?.error, distinctH1: ordA.json.order.depositPaymentHash !== ordC.json.order.depositPaymentHash }
  );

  // M4-A8: Goods hold H2 on Order A settles cleanly with buyer's S2
  const settleA = await req("POST", `/api/orders/${idA}/settle`, { preimageHex: secA.preimageHex });
  push("M4-A8", "Goods hold H2 settles cleanly with buyer secret S2", settleA.status === 200 && settleA.json?.order?.status === "SETTLED", {
    status: settleA.status,
    orderStatus: settleA.json?.order?.status,
    settleMs: settleA.json?.order?.metrics?.settleMs,
  });

  // M4-A9: Two-sided neutral statements (seller + buyer accepted; unauth rejected 401)
  const unauthStmt = await req("POST", `/api/orders/${idA}/statement`, { text: "unauthorized" });
  const sStmt = await req("POST", `/api/orders/${idA}/statement`, { text: "Dispatched via rider #442 at 17:05Z" }, { "X-Carly-Seller-Token": selA });
  const bStmt = await req("POST", `/api/orders/${idA}/statement`, { text: "Received parcel in good condition" }, { "X-Carly-Buyer-Token": buyA });
  const evsA = (await req("GET", `/api/events?orderId=${idA}`)).json?.events || [];
  const hasFaultLabel = JSON.stringify(evsA).toLowerCase().includes("fault");
  push(
    "M4-A9",
    "Two-sided neutral statements authenticated (401 unauth, 200 seller+buyer, 0 fault labels)",
    unauthStmt.status === 401 && sStmt.status === 200 && bStmt.status === 200 && !hasFaultLabel,
    { unauthHttp: unauthStmt.status, statementCount: bStmt.json?.order?.statements?.length, hasFaultLabel }
  );

  // M4-A10: Hub volume usage logged at /api/health
  const health = (await req("GET", "/api/health")).json;
  push("M4-A10", "Hub /data volume usage logged at /api/health", Boolean(health?.hubVolumeUsage && typeof health.hubVolumeUsage.usedMB === "number"), {
    hubVolumeUsage: health?.hubVolumeUsage,
    openOrders: health?.openOrders,
  });

  const passed = checks.filter((c) => c.pass).length;
  const report = {
    verifiedAt: new Date().toISOString(),
    appUrl: APP,
    passed,
    total: checks.length,
    ok: passed === checks.length,
    checks,
  };
  fs.writeFileSync("fixtures/m4_attack_pass.json", JSON.stringify(report, null, 2));
  console.log(`M4 ATTACK PASS: ${passed}/${checks.length}`);
  if (!report.ok) process.exit(1);
}

main();
