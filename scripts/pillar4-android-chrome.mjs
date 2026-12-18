#!/usr/bin/env node
/**
 * Pillar 4B — Android Emulator Chrome WASM Feasibility Driver (@nervosnetwork/fiber-js@0.10.1)
 * Connects to real Chrome running on Android Emulator (Medium_Phone) via ADB + CDP.
 * Tests: COOP/COEP, WASM boot, channel open -> hub, reload IndexedDB recovery,
 * 50 payments, hold+settle, and backgrounded app (KEYCODE_HOME).
 */

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { ccc } from "@ckb-ccc/core";

const ADB = `${process.env.HOME}/Library/Android/sdk/platform-tools/adb`;
const FIXTURE_DIR = path.resolve("fixtures/pillar4");
fs.mkdirSync(FIXTURE_DIR, { recursive: true });

function adb(cmd) {
  return execSync(`${ADB} ${cmd}`, { encoding: "utf8" }).trim();
}

function wilson95(successes, n) {
  if (n === 0) return { p: 0, low: 0, high: 0 };
  const z = 1.959963984540054;
  const p = successes / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denom;
  return {
    p: +(p * 100).toFixed(2),
    low: +(Math.max(0, center - half) * 100).toFixed(2),
    high: +(Math.min(1, center + half) * 100).toFixed(2),
  };
}

function stats(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const sum = s.reduce((a, b) => a + b, 0);
  return {
    min: s[0],
    p50: s[Math.floor(s.length * 0.5)],
    p95: s[Math.min(s.length - 1, Math.floor(s.length * 0.95))],
    max: s[s.length - 1],
    mean: +(sum / s.length).toFixed(1),
  };
}

async function main() {
  const report = {
    date: new Date().toISOString(),
    environment: "Android Emulator (Medium_Phone) + Chrome Mobile via ADB/CDP",
    consoleErrors: [],
    pageErrors: [],
  };

  console.log("Waiting for Android emulator boot...");
  adb("wait-for-device");
  for (let i = 0; i < 60; i++) {
    try {
      if (adb("shell getprop sys.boot_completed") === "1") break;
    } catch {}
    await new Promise((r) => setTimeout(r, 2000));
  }
  report.androidVersion = adb("shell getprop ro.build.version.release");
  report.deviceModel = adb("shell getprop ro.product.model");
  console.log(`Emulator booted: ${report.deviceModel} (Android ${report.androidVersion})`);

  // Reverse ports so localhost:5173 (Vite) and 127.0.0.1:8238 (hub WS) work inside Android Chrome
  adb(`reverse tcp:5173 tcp:${Number(process.env.CARLY_HARNESS_PORT || 5173)}`);
  adb("reverse tcp:8238 tcp:8238");

  // Dismiss Chrome first-run experience & launch Chrome to our harness
  try {
    adb('shell "echo chrome --disable-fre --no-first-run --remote-debugging-port=9222 > /data/local/tmp/chrome-command-line"');
  } catch {}
  adb("shell am start -a android.intent.action.VIEW -d http://localhost:5173/ com.android.chrome");
  await new Promise((r) => setTimeout(r, 5000));
  adb("forward tcp:9222 localabstract:chrome_devtools_remote");

  let browser;
  for (let i = 0; i < 15; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:9222");
      break;
    } catch (e) {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  if (!browser) throw new Error("Failed to connect Playwright over CDP to Android Chrome");

  const context = browser.contexts()[0];
  let page = context.pages().find((p) => p.url().includes("localhost:5173"));
  if (!page) {
    page = await context.newPage();
    await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
  }
  page.on("console", (msg) => {
    if (msg.type() === "error") report.consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => report.pageErrors.push(String(err)));

  report.userAgent = await page.evaluate(() => navigator.userAgent);
  report.crossOriginIsolated = await page.evaluate(() => window.crossOriginIsolated);
  console.log("Android Chrome UA:", report.userAgent);
  console.log("crossOriginIsolated:", report.crossOriginIsolated);

  // Start WASM node on Android Chrome
  const nodeStart = await page.evaluate(() => window.__fiberHarness.startNode());
  report.nodeStart = nodeStart;
  console.log("Android WASM node started:", nodeStart.version, "in", nodeStart.elapsedMs, "ms");

  // Fund Android WASM node from testnet faucet
  const client = new ccc.ClientPublicTestnet();
  const lock = ccc.Script.from({
    codeHash: nodeStart.default_funding_lock_script.code_hash,
    hashType: nodeStart.default_funding_lock_script.hash_type,
    args: nodeStart.default_funding_lock_script.args,
  });
  const addr = ccc.Address.from({ script: lock, prefix: "ckt" }).toString();
  report.testnetAddress = addr;
  console.log("Android WASM node testnet address:", addr);

  const existingBal = await client.getBalanceSingle(lock);
  if (existingBal === 0n) {
    const faucetRes = await fetch("https://faucet-api.nervos.org/claim_events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ claim_event: { address_hash: addr, amount: "10000" } }),
    }).then((r) => r.json());
    console.log("Faucet claim:", faucetRes.data?.attributes?.id, faucetRes.data?.attributes?.status);
    for (let i = 0; i < 90; i++) {
      const cap = await client.getBalanceSingle(lock);
      if (cap > 0n) {
        console.log("Android WASM node funded:", Number(cap) / 1e8, "CKB");
        break;
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  // Open channel to hub
  console.log("Opening 500 CKB channel from Android Chrome WASM -> hub...");
  report.openChannel = await page.evaluate(() => window.__fiberHarness.openChannelToHub("0xba43b7400"));
  console.log("Android openChannel:", report.openChannel.ok, report.openChannel.channel_id, report.openChannel.elapsedMs, "ms");

  if (report.openChannel.ok) {
    // Reload recovery test
    const stopRes = await page.evaluate(() => window.__fiberHarness.stopNode());
    await page.reload({ waitUntil: "networkidle" });
    const restartRes = await page.evaluate(() => window.__fiberHarness.startNode());
    await new Promise((r) => setTimeout(r, 2000));
    const chs = await page.evaluate(() => window.__fiberHarness.listChannels());
    report.reloadRecovery = {
      stopRes,
      restartMs: restartRes.elapsedMs,
      recoveredChannelReady: chs.some(
        (c) => c.channel_id === report.openChannel.channel_id && c.state.state_name === "ChannelReady"
      ),
    };
    console.log("Android reload recovery:", report.reloadRecovery);

    // 50 payments on Android Chrome
    console.log("Running 50 payments on Android Chrome WASM...");
    const pay50 = await page.evaluate(() => window.__fiberHarness.run50Payments(50));
    const ok50 = pay50.filter((r) => r.ok).length;
    report.payments50 = {
      n: 50,
      successes: ok50,
      failures: 50 - ok50,
      wilson95: wilson95(ok50, 50),
      latencyMs: stats(pay50.filter((r) => r.ok).map((r) => r.ms)),
      failureDetails: pay50.filter((r) => !r.ok),
    };
    console.log("Android 50 payments:", `${ok50}/50`, report.payments50.wilson95);

    // Hold + settle on Android Chrome
    report.holdAndSettle1Hop = await page.evaluate(() => window.__fiberHarness.runHoldAndSettle("/api/hub-rpc"));
    console.log("Android hold+settle:", report.holdAndSettle1Hop);

    // Backgrounded app test: send Chrome to background (KEYCODE_HOME) for 10s while hold is locked, settle while backgrounded!
    const locked = await page.evaluate(() => window.__fiberHarness.lockHoldOnly("/api/hub-rpc"));
    adb("shell input keyevent KEYCODE_HOME");
    await new Promise((r) => setTimeout(r, 10000));
    const bgSettle = await page.evaluate(
      ([h, p]) => window.__fiberHarness.settleAndCheckPayment("/api/hub-rpc", h, p),
      [locked.hashHex, locked.preHex]
    );
    adb("shell am start -a android.intent.action.VIEW -d http://localhost:5173/ com.android.chrome");
    report.backgroundedApp = { locked: locked.ok, settleWhileBackgrounded: bgSettle };
    console.log("Android backgrounded app test:", report.backgroundedApp);

    await page.evaluate(() => window.__fiberHarness.stopNode());
  }

  await browser.close();
  fs.writeFileSync(path.join(FIXTURE_DIR, "android_chrome.json"), JSON.stringify(report, null, 2));
  console.log("\nSaved Pillar 4 Android Chrome results to fixtures/pillar4/android_chrome.json");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
