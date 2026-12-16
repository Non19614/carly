#!/usr/bin/env node
/**
 * Combined Attack Pass for Pre-Feature Fixes on Live Public Railway URL:
 *  F1: Server rejects depositPreimage S1 on POST /api/orders (400 SECURITY_VIOLATION)
 *  F2: Seller browser generates S1, sends ONLY H1; server never sees S1 before dispatch (0 leaks in GET /orders & /verify-log)
 *  F3: H1 reuse across orders rejected (409)
 *  F4: Dispatch requires real S1 (wrong S1 -> -32000 Hash mismatch; real S1 -> DEPOSIT_SETTLED)
 *  F5: Benchmark orders (kind="benchmark") separated from product orders in GET /api/stats
 *  F6: Live CKB Testnet Anchor tx broadcast (POST /api/anchor), verified in real Chrome at #/verify -> ANCHOR MATCH
 *  F7: Tamper Test in real Chrome fails against on-chain CKB Testnet anchor -> ANCHOR_MISMATCH
 *  F8: #/benchmarks page loads labelled 300-hold harness & /api/health reports hubVolumeAlert (70% threshold)
 */

import crypto from "node:crypto";
import fs from "node:fs";
import { chromium } from "playwright";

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

function makeSecret() {
  const s = crypto.randomBytes(32);
  return {
    preimageHex: "0x" + s.toString("hex"),
    paymentHash: "0x" + crypto.createHash("sha256").update(s).digest("hex"),
  };
}

async function main() {
  const checks = [];
  const push = (id, name, pass, details) => {
    checks.push({ id, name, pass, details });
    console.log(`${pass ? "PASS" : "FAIL"} [${id}] ${name}:`, JSON.stringify(details));
  };

  // F1: Sending depositPreimage S1 on POST /api/orders rejected 400 SECURITY_VIOLATION
  const s1 = makeSecret();
  const f1 = await req("POST", "/api/orders", {
    sellerHandle: "@bench_test",
    itemName: "S1 Leak Attack",
    amountCkb: 10,
    depositCkb: 1,
    depositPaymentHash: s1.paymentHash,
    depositPreimage: s1.preimageHex,
    kind: "benchmark",
  });
  push("F1", "POST /api/orders rejects depositPreimage S1 (400 SECURITY_VIOLATION)", f1.status === 400 && String(f1.json?.error).includes("SECURITY_VIOLATION"), {
    status: f1.status,
    error: f1.json?.error,
  });

  // F2: Create benchmark order with ONLY H1 (server never sees S1 before dispatch)
  const ord = await req("POST", "/api/orders", {
    sellerHandle: "@bench_seller",
    itemName: "Browser-S1 Benchmark Order",
    amountCkb: 10,
    depositCkb: 1,
    depositPaymentHash: s1.paymentHash,
    deliveryWindowMs: 12 * 3600 * 1000,
    kind: "benchmark",
  });
  const orderId = ord.json.order.id;
  const sellerToken = ord.json.sellerToken;
  const s2 = makeSecret();
  await req("POST", `/api/orders/${orderId}/invoice`, { paymentHash: s2.paymentHash });
  await req("POST", `/api/orders/${orderId}/demo-buyer-pay`, {});
  const pubOrder = await req("GET", `/api/orders/${orderId}`);
  const pubLog = await req("GET", "/api/verify-log");
  const s1Leaked = JSON.stringify(pubOrder.json).includes(s1.preimageHex) || JSON.stringify(pubLog.json).includes(s1.preimageHex);
  push("F2", "Server never sees or leaks S1 before dispatch", ord.status === 201 && !s1Leaked, {
    orderId,
    depositStatus: pubOrder.json?.order?.depositStatus,
    s1Leaked,
  });

  // F3: Reusing H1 on another order rejected 409
  const f3 = await req("POST", "/api/orders", {
    sellerHandle: "@bench_seller",
    itemName: "H1 Reuse Attack",
    amountCkb: 10,
    depositCkb: 1,
    depositPaymentHash: s1.paymentHash,
    kind: "benchmark",
  });
  push("F3", "Reusing depositPaymentHash H1 across orders rejected (409)", f3.status === 409, {
    status: f3.status,
    error: f3.json?.error,
  });

  // F4: Wrong S1 fails (-32000), real S1 settles deposit, then settle goods with S2
  const badS1 = makeSecret().preimageHex;
  const badDisp = await req("POST", `/api/orders/${orderId}/dispatch`, { depositPreimage: badS1 }, { "X-Carly-Seller-Token": sellerToken });
  const goodDisp = await req("POST", `/api/orders/${orderId}/dispatch`, { depositPreimage: s1.preimageHex }, { "X-Carly-Seller-Token": sellerToken });
  await req("POST", `/api/orders/${orderId}/settle`, { preimageHex: s2.preimageHex });
  push(
    "F4",
    "Dispatch requires seller's real S1 (wrong S1 -> -32000; real S1 -> DEPOSIT_SETTLED)",
    badDisp.status === 422 && badDisp.json?.fiberCode === -32000 && goodDisp.status === 200 && goodDisp.json?.order?.depositStatus === "SETTLED",
    { badHttp: badDisp.status, goodStatus: goodDisp.json?.order?.depositStatus }
  );

  // F5: Product vs Benchmark separation in /api/stats
  const stats = (await req("GET", "/api/stats")).json;
  push(
    "F5",
    "GET /api/stats separates productOrders from benchmarkOrders",
    stats.productOrders?.totalOrders === 0 && stats.benchmarkOrders?.totalOrders >= 1,
    { productOrders: stats.productOrders?.totalOrders, benchmarkOrders: stats.benchmarkOrders?.totalOrders }
  );

  // F6 & F7: Live CKB Testnet Anchor + in-browser ANCHOR MATCH + Tamper Test ANCHOR_MISMATCH
  const anc = await req("POST", "/api/anchor", {});
  const txHash = anc.json?.anchor?.txHash || "";
  // Give CKB testnet 3s to index tx in pool
  await new Promise((r) => setTimeout(r, 3000));

  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  const page = await browser.newPage();
  try {
    await page.goto(`${APP}/#/verify`, { waitUntil: "networkidle", timeout: 30_000 });
    await page.waitForSelector("#anchor-result", { timeout: 15_000 });
    const anchorClean = (await page.textContent("#anchor-result")).trim();
    push("F6", "CKB Testnet Anchor tx verified in-browser at #/verify (ANCHOR MATCH)", Boolean(txHash) && anchorClean.includes("ANCHOR MATCH"), {
      txHash,
      anchorClean,
    });

    await page.click("#btn-tamper-test");
    await page.waitForFunction(() => document.getElementById("anchor-result")?.textContent?.includes("ANCHOR_MISMATCH"), { timeout: 10_000 });
    const anchorTampered = (await page.textContent("#anchor-result")).trim();
    push("F7", "Tamper Test fails against on-chain CKB Testnet anchor (ANCHOR_MISMATCH)", anchorTampered.includes("ANCHOR_MISMATCH"), {
      anchorTampered,
    });

    // F8: #/benchmarks page + hubVolumeAlert at /api/health
    await page.goto(`${APP}/#/benchmarks`, { waitUntil: "networkidle", timeout: 30_000 });
    await page.waitForSelector("h1", { timeout: 10_000 });
    const benchText = await page.textContent("#app");
    const health = (await req("GET", "/api/health")).json;
    push(
      "F8",
      "#/benchmarks renders labelled 300-hold harness & /api/health reports 70% volume alert",
      benchText.includes("BENCHMARK / TESTNET HARNESS DATA") && benchText.includes("300-Hold") && health?.hubVolumeAlert?.thresholdPct === 70,
      { hubVolumeAlert: health?.hubVolumeAlert }
    );
  } finally {
    await browser.close();
  }

  const passed = checks.filter((c) => c.pass).length;
  const report = { verifiedAt: new Date().toISOString(), appUrl: APP, passed, total: checks.length, ok: passed === checks.length, checks };
  fs.writeFileSync("fixtures/fixes_attack_pass.json", JSON.stringify(report, null, 2));
  console.log(`FIXES ATTACK PASS: ${passed}/${checks.length}`);
  if (!report.ok) process.exit(1);
}

main();
