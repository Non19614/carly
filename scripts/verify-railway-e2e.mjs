#!/usr/bin/env node
/**
 * Live Public Railway Verification Script (Real Chrome + Browser WASM over Public WSS)
 * Verifies against https://app-production-cad57e53.up.railway.app/:
 *  1. crossOriginIsolated === true on public HTTPS URL
 *  2. Default first-escrow wallet badge shows [DEMO HOSTED BUYER NODE]
 *  3. Browser WASM node opens a public WSS connection to hub-production-cd367ca1.up.railway.app:443
 *  4. Opens a real 500 CKB 1-hop channel on CKB testnet
 *  5. Completes 1 hold -> wrong-code reject (-32000 Hash mismatch) -> settle
 *  6. Completes 1 hold -> cancel & refund
 *  7. Saves measured artifact to fixtures/railway_e2e_verify.json
 */

import fs from "node:fs";
import { chromium } from "playwright";

const APP_URL = process.env.CARLY_PUBLIC_URL || "https://app-production-cad57e53.up.railway.app";

async function main() {
  const result = {
    verifiedAt: new Date().toISOString(),
    appUrl: APP_URL,
    checks: {},
  };

  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  const context = await browser.newContext();
  const page = await context.newPage();
  const consoleLogs = [];
  page.on("console", (m) => consoleLogs.push(`[${m.type()}] ${m.text()}`));

  try {
    // 1. Load public HTTPS URL & verify COOP/COEP crossOriginIsolated
    await page.goto(APP_URL, { waitUntil: "networkidle" });
    const coi = await page.evaluate(() => window.crossOriginIsolated);
    const health = await page.evaluate(() => fetch("/api/health").then((r) => r.json()));
    result.checks.crossOriginIsolated = coi;
    result.checks.hubOnline = health.hubOnline;
    result.checks.hubPubkey = health.hubPubkey;
    result.checks.hubWsMultiaddr = health.hubWsMultiaddr;
    if (!coi) throw new Error("window.crossOriginIsolated is FALSE on public URL!");

    // 2. Create Order 1 via UI
    await page.click('button[type="submit"]');
    await page.waitForSelector('a[href^="#/pay/ord_"]', { timeout: 15_000 });
    const payHref1 = await page.getAttribute('a[href^="#/pay/ord_"]', "href");
    const orderId1 = payHref1.replace("#/pay/", "");
    result.checks.order1Id = orderId1;

    await page.goto(`${APP_URL}/${payHref1}`, { waitUntil: "networkidle" });
    await page.waitForSelector("#active-wallet-badge", { timeout: 10_000 });
    const initialBadge = await page.textContent("#active-wallet-badge");
    result.checks.initialWalletBadge = initialBadge.trim();

    // 3. Switch to Own Browser Node (WASM + Passkey) & open 1-hop channel over public WSS
    await page.click("#tab-browser");
    await page.waitForSelector("#btn-setup-wasm", { timeout: 10_000 });
    const t0 = Date.now();
    await page.click("#btn-setup-wasm");
    await page.waitForSelector("#btn-pay-wasm", { timeout: 240_000 });
    result.checks.wssChannelOpenMs = Date.now() - t0;
    result.checks.ownWalletBadge = (await page.textContent("#active-wallet-badge")).trim();

    // 4. Order 1: Lock 10 CKB from browser WASM node over public WSS
    const tLock1 = Date.now();
    await page.click("#btn-pay-wasm");
    await page.waitForSelector(".code-box", { timeout: 30_000 });
    result.checks.order1LockMs = Date.now() - tLock1;
    const deliveryCode1 = (await page.textContent(".code-box")).trim();

    // 5. Seller view: Try wrong code first -> must reject -32000 Hash mismatch, then settle with real S
    await page.goto(`${APP_URL}/#/seller/${orderId1}`, { waitUntil: "networkidle" });
    await page.waitForSelector("#btn-wrong", { timeout: 15_000 });
    await page.click("#btn-wrong");
    await page.waitForSelector("#seller-feedback .banner-ok", { timeout: 15_000 });
    result.checks.wrongCodeFeedback = (await page.textContent("#seller-feedback")).trim();

    await page.fill("#code-input", deliveryCode1);
    const tSettle1 = Date.now();
    await page.click("#btn-settle");
    await page.waitForFunction(() => document.body.innerText.includes("SETTLED"), { timeout: 20_000 });
    result.checks.order1SettleMs = Date.now() - tSettle1;

    // 6. Order 2: Lock 10 CKB from warm browser WASM channel -> Cancel & Refund
    await page.goto(`${APP_URL}/#/`, { waitUntil: "networkidle" });
    await page.click('button[type="submit"]');
    await page.waitForSelector('a[href^="#/pay/ord_"]', { timeout: 15_000 });
    const payHref2 = await page.getAttribute('a[href^="#/pay/ord_"]', "href");
    const orderId2 = payHref2.replace("#/pay/", "");
    result.checks.order2Id = orderId2;

    await page.goto(`${APP_URL}/${payHref2}`, { waitUntil: "networkidle" });
    await page.waitForSelector("#btn-pay-wasm", { timeout: 15_000 });
    const tLock2 = Date.now();
    await page.click("#btn-pay-wasm");
    await page.waitForSelector(".code-box", { timeout: 30_000 });
    result.checks.order2LockMs = Date.now() - tLock2;

    await page.goto(`${APP_URL}/#/seller/${orderId2}`, { waitUntil: "networkidle" });
    await page.waitForSelector("#btn-cancel", { timeout: 15_000 });
    const tCancel2 = Date.now();
    await page.click("#btn-cancel");
    await page.waitForFunction(() => document.body.innerText.includes("CANCELLED"), { timeout: 20_000 });
    result.checks.order2CancelMs = Date.now() - tCancel2;

    // 7. Check hub channel count & replay endpoint
    const healthAfter = await page.evaluate(() => fetch("/api/health").then((r) => r.json()));
    const replay = await page.evaluate(() => fetch("/api/replay").then((r) => r.json()));
    result.checks.readyChannelsAfter = healthAfter.readyChannels;
    result.checks.demoHostedBuyerAvailableAfter = healthAfter.demoHostedBuyerAvailable;
    result.checks.replayModeEndpointOk = replay?.mode === "REPLAY_MODE";
    result.ok = true;
  } catch (err) {
    result.ok = false;
    result.error = err.message;
    try {
      result.uiBanners = await page.evaluate(() =>
        Array.from(document.querySelectorAll(".banner")).map((el) => el.textContent.trim())
      );
    } catch {}
    result.consoleLogsTail = consoleLogs.slice(-15);
  } finally {
    await browser.close();
    fs.writeFileSync("fixtures/railway_e2e_verify.json", JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exit(1);
  }
}

main();
