#!/usr/bin/env node
/**
 * Live Verification of Final Improvement Pass:
 *  1. /api/health includes railwayCredit + hubUptimeLine
 *  2. #/selftest: /api/selftest/status + 10-cycle live run (5 settle + 5 cancel) + 429 cooldown + product stats unaffected
 *  3. Auto-forward at settlement: immutable payoutAddress, 400 on tampered /settle address, live auto-forward on CKB testnet (or clean fallback)
 *  4. Buyer UI shows deposit amount & "kept by the seller to cover the rider if the parcel is rejected" before the lock button
 */

import crypto from "node:crypto";
import fs from "node:fs";
import { chromium } from "playwright";

const API_URL = process.env.CARLY_PUBLIC_URL || "https://app-production-cad57e53.up.railway.app";
const WEB_URL = process.env.CARLY_WEB_URL || "https://carly-five.vercel.app";

async function req(method, route, body = null, headers = {}) {
  const res = await fetch(`${API_URL}${route}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(90_000),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, json };
}

async function main() {
  const report = { verifiedAt: new Date().toISOString(), apiUrl: API_URL, webUrl: WEB_URL, checks: {} };

  // 1. /api/health credit + hub uptime line
  const health = await req("GET", "/api/health");
  report.checks.healthUptimeAndCredit = {
    ok: health.ok && Boolean(health.json.hubUptimeLine) && Boolean(health.json.railwayCredit),
    hubOnline: health.json.hubOnline,
    hubUptimeLine: health.json.hubUptimeLine,
    railwayCredit: health.json.railwayCredit,
  };

  // 2. /api/stats before self-test
  const statsBefore = await req("GET", "/api/stats");
  const prodBefore = statsBefore.json.productOrders?.totalOrders ?? 0;

  // 3. /api/selftest/status + live 10-cycle run + immediate 429 cooldown check
  const stStatus = await req("GET", "/api/selftest/status");
  const stRun = await req("POST", "/api/selftest/run", {});
  const stCooldown = await req("POST", "/api/selftest/run", {});
  const statsAfter = await req("GET", "/api/stats");
  const prodAfter = statsAfter.json.productOrders?.totalOrders ?? 0;

  report.checks.selftest = {
    statusOk: stStatus.ok && stStatus.json.label === "[SELF-TEST]",
    runOk: stRun.ok && stRun.json.passed === 10 && stRun.json.total === 10,
    passed: stRun.json.passed,
    total: stRun.json.total,
    summary: stRun.json.summary,
    excludedFromProductStats: prodAfter === prodBefore && stRun.json.excludedFromProductStats === true,
    cooldownEnforced429: stCooldown.status === 429,
    cooldownMsg: stCooldown.json.error,
  };

  // 4. Live Auto-Forward settlement test (65 CKB, demo payout address, kind: "benchmark")
  const demoAddr = health.json.demoPayoutAddress;
  const ordRes = await req("POST", "/api/orders", {
    sellerHandle: "@autoforward_verify",
    itemName: "Auto-Forward Live Check",
    asset: "CKB",
    amountCkb: 65,
    depositCkb: 0,
    payoutAddress: demoAddr,
    kind: "benchmark",
  });
  const orderId = ordRes.json.order?.id;
  const sellerToken = ordRes.json.sellerToken;

  const s2 = crypto.randomBytes(32);
  const s2Hex = "0x" + s2.toString("hex");
  const h2Hex = "0x" + crypto.createHash("sha256").update(s2).digest("hex");

  await req("POST", `/api/orders/${orderId}/invoice`, { paymentHash: h2Hex });
  await req("POST", `/api/orders/${orderId}/demo-buyer-pay`, {});

  // Tampering attack: attempt to override payoutAddress on /settle -> must reject 400
  const tamperSettle = await req("POST", `/api/orders/${orderId}/settle`, {
    deliveryCode: s2Hex,
    payoutAddress: "ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqdarsmpa6vx849h8vcnwtcv2sa88pwed7gdzn8pe",
  });

  // Real settle -> triggers auto-forward
  const realSettle = await req("POST", `/api/orders/${orderId}/settle`, { deliveryCode: s2Hex });
  // Second manual withdraw with wrong address -> must reject 409 PAYOUT_ADDRESS_LOCKED
  const tamperWithdraw = await req(
    "POST",
    `/api/orders/${orderId}/withdraw`,
    { address: "ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqdarsmpa6vx849h8vcnwtcv2sa88pwed7gdzn8pe" },
    { "x-carly-seller-token": sellerToken }
  );

  report.checks.autoForwardLive = {
    orderCreatedWithAddress: ordRes.status === 201 && ordRes.json.order?.autoForwardStatus === "CONFIGURED",
    tamperSettleRejected400: tamperSettle.status === 400 && tamperSettle.json.code === "TAMPERED_PAYOUT_ADDRESS",
    settledOk: realSettle.status === 200 && realSettle.json.order?.status === "SETTLED",
    autoForwardStatus: realSettle.json.autoForward?.status,
    autoForwardTxHash: realSettle.json.payout?.txHash || null,
    autoForwardError: realSettle.json.autoForward?.error || null,
    tamperWithdrawRejected409: tamperWithdraw.status === 409 && tamperWithdraw.json.code === "PAYOUT_ADDRESS_LOCKED",
  };

  // 5. Buyer screen UI check: deposit rule shown BEFORE lock button + #/selftest UI renders
  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  try {
    const page = await browser.newPage();
    await page.goto(`${API_URL}/#/selftest`, { waitUntil: "networkidle" });
    await page.waitForSelector("#btn-run-selftest", { timeout: 15_000 });
    const stText = await page.evaluate(() => document.body.innerText);

    // Create order with deposit via UI
    await page.goto(`${API_URL}/#/create`, { waitUntil: "networkidle" });
    await page.fill('input[name="sellerHandle"]', "@buyer_copy_check");
    await page.fill('input[name="itemName"]', "Deposit Rule Check");
    await page.fill('input[name="amountCkb"]', "100");
    await page.fill('input[name="dispatchCost"]', "10");
    await page.click('button[type="submit"]');
    await page.waitForSelector('a[href^="#/pay/ord_"]', { timeout: 15_000 });
    await page.click('a[href^="#/pay/ord_"]');
    await page.waitForSelector("#buyer-deposit-rule", { timeout: 15_000 });

    const ruleCheck = await page.evaluate(() => {
      const rule = document.getElementById("buyer-deposit-rule");
      const lockBtn = document.getElementById("btn-pay-demo") || document.getElementById("btn-pay-wasm");
      const ruleRect = rule?.getBoundingClientRect();
      const btnRect = lockBtn?.getBoundingClientRect();
      return {
        text: rule?.innerText || "",
        hasExactRule: (rule?.innerText || "").includes("kept by the seller to cover the rider if the parcel is rejected"),
        isBeforeLockButton: Boolean(ruleRect && btnRect && ruleRect.top < btnRect.top),
      };
    });

    report.checks.uiChecks = {
      selftestPageOk: stText.includes("[SELF-TEST]") && stText.includes("Per-IP Cooldown"),
      buyerDepositRuleOk: ruleCheck.hasExactRule && ruleCheck.isBeforeLockButton,
      buyerDepositRule: ruleCheck,
    };
  } finally {
    await browser.close();
  }

  fs.writeFileSync("fixtures/final_pass_live.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
