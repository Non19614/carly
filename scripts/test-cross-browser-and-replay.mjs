#!/usr/bin/env node
/**
 * Cross-Browser & Offline Replay Verification:
 *  1. Android Chrome (Playwright Chromium Pixel 7 emulation) — full Seller + Buyer + Verify + WASM boot check
 *  2. WebKit (Playwright WebKit / Safari engine, iPhone 14 mobile + Desktop) — full Seller + Buyer + Verify + WASM boot check
 *  3. Replay Mode with Hub actually stopped (local server/index.mjs pointed at closed hub port 19999)
 *
 * Reports real results including any failures/breakages to fixtures/cross_browser_and_replay.json
 */

import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { chromium, webkit, devices } from "playwright";

const APP_URL = process.env.CARLY_PUBLIC_URL || "https://app-production-cad57e53.up.railway.app";
const OUT_PATH = path.resolve("fixtures/cross_browser_and_replay.json");

async function runBrowserFlow(name, browserType, contextOpts, launchOpts = {}) {
  const res = {
    name,
    ok: false,
    crossOriginIsolated: null,
    consoleErrors: [],
    pageErrors: [],
    overflowPages: [],
    steps: {},
    wasmOwnWalletCheck: {},
  };

  let browser = null;
  try {
    browser = await browserType.launch({ headless: true, ...launchOpts });
    const context = await browser.newContext(contextOpts);
    const page = await context.newPage();
    page.on("console", (m) => {
      if (m.type() === "error") res.consoleErrors.push(m.text());
    });
    page.on("pageerror", (err) => res.pageErrors.push(err.message));

    // 1. Load home & check COOP/COEP + viewport overflow
    await page.goto(APP_URL, { waitUntil: "networkidle", timeout: 30_000 });
    res.crossOriginIsolated = await page.evaluate(() => window.crossOriginIsolated);
    const checkOverflow = async (label) => {
      const ov = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      if (ov.scrollWidth > ov.innerWidth + 2) {
        res.overflowPages.push({ label, ...ov });
      }
    };
    await checkOverflow("home");

    // 2. Seller creates Pay-Safely link (10 CKB total, 1 CKB / 10% deposit)
    await page.fill('input[name="sellerHandle"]', `@test_${name.toLowerCase().replace(/[^a-z0-9]/g, "")}`);
    await page.fill('input[name="itemName"]', `Cross-browser test (${name})`);
    await page.fill('input[name="amountCkb"]', "10");
    await page.fill('input[name="depositCkb"]', "1");
    await page.click('button[type="submit"]');
    await page.waitForSelector('a[href^="#/pay/ord_"]', { timeout: 20_000 });
    const payHref = await page.getAttribute('a[href^="#/pay/ord_"]', "href");
    const sellerHref = await page.getAttribute('a[href^="#/seller/ord_"]', "href");
    const orderId = payHref.replace("#/pay/", "");
    res.steps.createOrder = { ok: true, orderId };

    // 3. Buyer opens link & locks with default [DEMO HOSTED BUYER NODE]
    await page.goto(`${APP_URL}/${payHref}`, { waitUntil: "networkidle", timeout: 30_000 });
    await page.waitForSelector("#active-wallet-badge", { timeout: 15_000 });
    await checkOverflow("buyer-pay");
    const badge = (await page.textContent("#active-wallet-badge")).trim();
    const tLock0 = Date.now();
    await page.click("#btn-pay-demo");
    await page.waitForSelector(".code-box", { timeout: 30_000 });
    const lockMs = Date.now() - tLock0;
    const deliveryCode = (await page.textContent(".code-box")).trim();
    res.steps.buyerHostedLock = { ok: true, badge, lockMs, hasCode: deliveryCode.startsWith("CARLY-") };

    // 4. Seller opens link (with fragment token), dispatches S1, tries wrong code, settles S2
    await page.goto(`${APP_URL}/${sellerHref}`, { waitUntil: "networkidle", timeout: 30_000 });
    await page.waitForSelector("#btn-dispatch", { timeout: 15_000 });
    await checkOverflow("seller-view");

    // Dispatch S1
    const tDisp0 = Date.now();
    await page.click("#btn-dispatch");
    await page.waitForFunction(() => document.body.innerText.includes("SETTLED"), { timeout: 20_000 });
    res.steps.sellerDispatchDeposit = { ok: true, ms: Date.now() - tDisp0 };

    // Wrong code attack
    await page.waitForSelector("#btn-wrong", { timeout: 15_000 });
    await page.click("#btn-wrong");
    await page.waitForSelector("#seller-feedback .banner-ok", { timeout: 15_000 });
    const wrongMsg = (await page.textContent("#seller-feedback")).trim();
    res.steps.wrongCodeReject = { ok: wrongMsg.includes("Hash mismatch") || wrongMsg.includes("rejected"), msg: wrongMsg.slice(0, 140) };

    // Settle S2
    await page.fill("#code-input", deliveryCode);
    const tSet0 = Date.now();
    await page.click("#btn-settle");
    await page.waitForFunction(() => document.body.innerText.includes("Escrow Settled") || document.body.innerText.includes("SETTLED"), { timeout: 20_000 });
    await page.waitForTimeout(800);
    const settledBody = await page.evaluate(() => document.body.innerText);
    res.steps.sellerSettleGoods = {
      ok: settledBody.includes("SETTLED") && !settledBody.includes("LOCKED"),
      ms: Date.now() - tSet0,
    };

    // 5. Public #/verify page check
    await page.goto(`${APP_URL}/#/verify`, { waitUntil: "networkidle", timeout: 30_000 });
    await page.waitForSelector("#verify-result", { timeout: 15_000 });
    await page.waitForFunction(
      () => {
        const t = document.querySelector("#verify-result")?.innerText || "";
        return t.includes("MATCH") || t.includes("VERIFIED") || t.includes("FAIL");
      },
      { timeout: 20_000 }
    );
    await checkOverflow("verify");
    const verifyText = (await page.textContent("#verify-result")).trim();
    res.steps.publicVerify = {
      ok: verifyText.includes("VERIFIED") || verifyText.includes("MATCH"),
      snippet: verifyText.slice(0, 160),
    };

    // 6. Own-Wallet WASM boot probe (create fresh order, switch to Own Browser Node tab, click setup, check boot/error within 25s)
    await page.goto(`${APP_URL}/#/`, { waitUntil: "networkidle" });
    await page.fill('input[name="sellerHandle"]', "@wasm_probe");
    await page.fill('input[name="itemName"]', `WASM probe (${name})`);
    await page.fill('input[name="amountCkb"]', "5");
    await page.fill('input[name="depositCkb"]', "0");
    await page.click('button[type="submit"]');
    await page.waitForSelector('a[href^="#/pay/ord_"]', { timeout: 15_000 });
    const probeHref = await page.getAttribute('a[href^="#/pay/ord_"]', "href");
    await page.goto(`${APP_URL}/${probeHref}`, { waitUntil: "networkidle" });
    await page.click("#tab-browser");
    await page.waitForSelector("#btn-setup-wasm", { timeout: 10_000 });
    await page.click("#btn-setup-wasm");

    // Wait up to 25s to see whether WASM boots (progress text / faucet / WSS connect) or throws an error
    const tWasm0 = Date.now();
    let wasmState = "PENDING";
    let wasmMsg = "";
    for (let i = 0; i < 25; i++) {
      const txt = await page.evaluate(() => document.querySelector("#wasm-status")?.innerText || document.body.innerText);
      if (txt.includes("Error") || txt.includes("Failed") || txt.includes("not supported") || res.pageErrors.length > 0) {
        wasmState = "ERROR";
        wasmMsg = txt.slice(0, 220);
        break;
      }
      if (
        txt.includes("Connected") ||
        txt.includes("Funding") ||
        txt.includes("Faucet") ||
        txt.includes("Opening channel") ||
        txt.includes("ChannelReady") ||
        txt.includes("OWN BROWSER WALLET")
      ) {
        wasmState = "BOOTED_AND_CONNECTING";
        wasmMsg = txt.slice(0, 220);
        break;
      }
      await page.waitForTimeout(1000);
    }
    res.wasmOwnWalletCheck = {
      state: wasmState,
      elapsedMs: Date.now() - tWasm0,
      message: wasmMsg,
    };

    res.ok =
      res.crossOriginIsolated === true &&
      res.steps.createOrder?.ok &&
      res.steps.buyerHostedLock?.ok &&
      res.steps.sellerDispatchDeposit?.ok &&
      res.steps.wrongCodeReject?.ok &&
      res.steps.sellerSettleGoods?.ok &&
      res.steps.publicVerify?.ok;
  } catch (err) {
    res.error = err.message;
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
  return res;
}

async function testReplayWithHubStopped() {
  const port = 4199;
  const proc = spawn("node", ["server/index.mjs"], {
    env: {
      ...process.env,
      PORT: String(port),
      CARLY_BIND_HOST: "127.0.0.1",
      CARLY_SELLER_FIBER_RPC: "http://127.0.0.1:19999", // stopped/unreachable hub
      CARLY_DEMO_BUYER_FIBER_RPC: "http://127.0.0.1:19998",
      CARLY_DATA_DIR: "data/replay_test_tmp",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  const out = { ok: false };
  let browser = null;
  try {
    // Wait for server to bind
    for (let i = 0; i < 30; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${port}/api/health`);
        if (r.ok) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 250));
    }

    const health = await (await fetch(`http://127.0.0.1:${port}/api/health`)).json();
    const replayApi = await (await fetch(`http://127.0.0.1:${port}/api/replay`)).json();
    out.health = { ok: health.ok, hubOnline: health.hubOnline, replayFallback: health.replayFallback };
    out.replayApi = { mode: replayApi.mode, runsCount: replayApi.runs?.length ?? 0 };

    browser = await chromium.launch({ headless: true, channel: "chrome" });
    const page = await browser.newPage();
    const errs = [];
    page.on("pageerror", (e) => errs.push(e.message));

    // Visit home -> check offline/replay notice
    await page.goto(`http://127.0.0.1:${port}/#/`, { waitUntil: "networkidle" });
    const homeText = await page.evaluate(() => document.body.innerText);
    out.homeShowsOfflineBanner =
      homeText.toLowerCase().includes("replay") || homeText.toLowerCase().includes("offline") || homeText.toLowerCase().includes("unreachable");

    // Visit #/replay -> verify recorded runs render
    await page.goto(`http://127.0.0.1:${port}/#/replay`, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    const replayText = await page.evaluate(() => document.body.innerText);
    out.replayPageHasLabel = replayText.includes("REPLAY MODE") || replayText.includes("Replay Mode");
    out.replayPageHasRecordedRuns = replayText.includes("CKB") || replayText.includes("30/30") || replayText.includes("SETTLED");
    out.pageErrors = errs;
    out.ok =
      health.hubOnline === false &&
      health.replayFallback === true &&
      replayApi.mode === "REPLAY_MODE" &&
      out.replayPageHasLabel &&
      out.replayPageHasRecordedRuns &&
      errs.length === 0;
  } catch (err) {
    out.error = err.message;
  } finally {
    if (browser) await browser.close().catch(() => {});
    proc.kill();
    fs.rmSync("data/replay_test_tmp", { recursive: true, force: true });
  }
  return out;
}

async function main() {
  const report = {
    testedAt: new Date().toISOString(),
    appUrl: APP_URL,
    note: "Android Chrome tested via Playwright Chromium Pixel 7 mobile emulation (no Android AVD SDK installed locally). WebKit tested via Playwright WebKit (Safari engine).",
    results: {},
  };

  console.log("1) Running Android Chrome (Pixel 7 emulation)...");
  report.results.androidChromePixel7 = await runBrowserFlow(
    "Android-Chrome-Pixel7",
    chromium,
    { ...devices["Pixel 7"] },
    { channel: "chrome" }
  );
  console.log("   Android Chrome result:", JSON.stringify({
    ok: report.results.androidChromePixel7.ok,
    coi: report.results.androidChromePixel7.crossOriginIsolated,
    overflows: report.results.androidChromePixel7.overflowPages,
    wasm: report.results.androidChromePixel7.wasmOwnWalletCheck,
    error: report.results.androidChromePixel7.error,
  }));

  console.log("2) Running WebKit (iPhone 14 mobile emulation)...");
  report.results.webkitIphone14 = await runBrowserFlow(
    "WebKit-iPhone14",
    webkit,
    { ...devices["iPhone 14"] }
  );
  console.log("   WebKit iPhone 14 result:", JSON.stringify({
    ok: report.results.webkitIphone14.ok,
    coi: report.results.webkitIphone14.crossOriginIsolated,
    overflows: report.results.webkitIphone14.overflowPages,
    wasm: report.results.webkitIphone14.wasmOwnWalletCheck,
    error: report.results.webkitIphone14.error,
  }));

  console.log("3) Running WebKit (Desktop)...");
  report.results.webkitDesktop = await runBrowserFlow(
    "WebKit-Desktop",
    webkit,
    { viewport: { width: 1280, height: 800 } }
  );
  console.log("   WebKit Desktop result:", JSON.stringify({
    ok: report.results.webkitDesktop.ok,
    coi: report.results.webkitDesktop.crossOriginIsolated,
    overflows: report.results.webkitDesktop.overflowPages,
    wasm: report.results.webkitDesktop.wasmOwnWalletCheck,
    error: report.results.webkitDesktop.error,
  }));

  console.log("4) Testing Replay Mode with Hub stopped...");
  report.results.replayHubStopped = await testReplayWithHubStopped();
  console.log("   Replay Hub Stopped result:", JSON.stringify(report.results.replayHubStopped));

  fs.writeFileSync(OUT_PATH, JSON.stringify(report, null, 2));
  console.log("Saved report to", OUT_PATH);
}

main();
