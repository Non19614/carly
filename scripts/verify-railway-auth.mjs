#!/usr/bin/env node
/**
 * Live Railway Endpoint Authorization Attack Pass
 * Tests against https://app-production-cad57e53.up.railway.app:
 *  - Global order enumeration blocked (GET /api/orders -> 403)
 *  - Global event enumeration blocked (GET /api/events -> 400)
 *  - 128-bit order ID guessing blocked (GET /api/orders/ord_<random> -> 404)
 *  - 128-bit order ID + 128-bit sellerToken returned on POST /api/orders; hash never leaked
 *  - Unauthenticated cancel blocked (401)
 *  - Wrong sellerToken cancel blocked (403)
 *  - Valid sellerToken cancel succeeds (200 CANCELLED)
 *  - Scoped GET /api/events?orderId=<id> returns order events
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

async function main() {
  const checks = [];
  const push = (id, name, pass, details) => {
    checks.push({ id, name, pass, details });
    console.log(`${pass ? "PASS" : "FAIL"} [${id}] ${name}:`, JSON.stringify(details));
  };

  // A1: Global order enumeration blocked
  const a1 = await req("GET", "/api/orders");
  push("A1", "Global GET /api/orders enumeration blocked", a1.status === 403, { status: a1.status, error: a1.json?.error });

  // A2: Global event enumeration blocked
  const a2 = await req("GET", "/api/events");
  push("A2", "Global GET /api/events enumeration blocked", a2.status === 400, { status: a2.status, error: a2.json?.error });

  // A3: Random 128-bit order ID guessing -> 404
  const guessId = "ord_" + crypto.randomBytes(16).toString("hex");
  const a3 = await req("GET", `/api/orders/${guessId}`);
  push("A3", "Random 128-bit order ID guessing returns 404", a3.status === 404, { status: a3.status, guessId });

  // A4: Create order -> verify 128-bit ID & 128-bit sellerToken, no hash leak on GET
  const create = await req("POST", "/api/orders", {
    sellerHandle: "@auth_test",
    itemName: "Auth Attack Pass Item",
    amountCkb: 5,
    deliveryWindowMs: 12 * 3600 * 1000,
  });
  const orderId = create.json?.order?.id || "";
  const sellerToken = create.json?.sellerToken || "";
  const getPub = await req("GET", `/api/orders/${orderId}`);
  const idOk = /^ord_[a-f0-9]{32}$/.test(orderId);
  const tokOk = /^sel_[a-f0-9]{32}$/.test(sellerToken);
  const noLeak = !JSON.stringify(getPub.json).includes(sellerToken) && !("sellerTokenHash" in (getPub.json?.order || {}));
  push("A4", "128-bit orderId & sellerToken issued; no token/hash leaked on GET", create.status === 201 && idOk && tokOk && noLeak, {
    status: create.status,
    orderIdLen: orderId.length,
    sellerTokenLen: sellerToken.length,
    noLeak,
    sellerAuthorizedWithoutHeader: getPub.json?.sellerAuthorized,
  });

  // Lock invoice via [DEMO HOSTED BUYER NODE] so cancel hits live Fiber
  const secret = crypto.randomBytes(32);
  const paymentHash = "0x" + crypto.createHash("sha256").update(secret).digest("hex");
  await req("POST", `/api/orders/${orderId}/invoice`, { paymentHash });
  const locked = await req("POST", `/api/orders/${orderId}/demo-buyer-pay`, {});

  // A5: Unauthenticated cancel -> 401
  const a5 = await req("POST", `/api/orders/${orderId}/cancel`, {});
  push("A5", "Unauthenticated POST /cancel rejected (401)", a5.status === 401, { status: a5.status, error: a5.json?.error });

  // A6: Wrong sellerToken cancel -> 403
  const fakeTok = "sel_" + crypto.randomBytes(16).toString("hex");
  const a6 = await req("POST", `/api/orders/${orderId}/cancel`, {}, { "X-Carly-Seller-Token": fakeTok });
  push("A6", "Wrong sellerToken POST /cancel rejected (403)", a6.status === 403, { status: a6.status, error: a6.json?.error });

  // A7: Valid sellerToken cancel -> 200 CANCELLED
  const a7 = await req("POST", `/api/orders/${orderId}/cancel`, {}, { "X-Carly-Seller-Token": sellerToken });
  push("A7", "Valid sellerToken POST /cancel succeeds (200 CANCELLED)", a7.status === 200 && a7.json?.order?.status === "CANCELLED", {
    status: a7.status,
    orderStatus: a7.json?.order?.status,
    cancelMs: a7.json?.order?.metrics?.cancelMs,
    lockedStatusBefore: locked.json?.order?.status,
  });

  // A8: Scoped GET /api/events?orderId=<id> returns only that order's events
  const a8 = await req("GET", `/api/events?orderId=${orderId}`);
  const evs = a8.json?.events || [];
  const allMatch = evs.length >= 3 && evs.every((e) => e.orderId === orderId);
  push("A8", "Scoped GET /api/events?orderId=<id> returns only target order events", a8.status === 200 && allMatch, {
    status: a8.status,
    eventCount: evs.length,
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
  fs.writeFileSync("fixtures/railway_auth_attack_pass.json", JSON.stringify(report, null, 2));
  console.log(`AUTH ATTACK PASS: ${passed}/${checks.length}`);
  if (!report.ok) process.exit(1);
}

main();
