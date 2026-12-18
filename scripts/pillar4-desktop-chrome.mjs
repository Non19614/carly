#!/usr/bin/env node
/**
 * Pillar 4A — Desktop Chrome Browser WASM Feasibility Driver (@nervosnetwork/fiber-js@0.10.1)
 * Runs real Google Chrome via Playwright against http://127.0.0.1:5173 (COOP/COEP enabled).
 * Saves full results to fixtures/pillar4/desktop_chrome.json.
 */

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { ccc } from "@ckb-ccc/core";

const FIXTURE_DIR = path.resolve("fixtures/pillar4");
fs.mkdirSync(FIXTURE_DIR, { recursive: true });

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
    environment: "Desktop Google Chrome (Playwright, macOS ARM64)",
    consoleErrors: [],
    pageErrors: [],
  };

  const browser = await chromium.launch({
    channel: "chrome",
    headless: false, // real browser window so background tab visibility transitions work authentically
  });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.on("console", (msg) => {
    if (msg.type() === "error") report.consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => report.pageErrors.push(String(err)));

  // Enable WebAuthn Virtual Authenticator for Passkey test
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });

  await page.goto((process.env.CARLY_HARNESS_URL || "http://localhost:5173/"), { waitUntil: "networkidle" });
  report.crossOriginIsolated = await page.evaluate(() => window.crossOriginIsolated);
  console.log("crossOriginIsolated:", report.crossOriginIsolated);

  // 1. Passkey test
  report.passkey = await page.evaluate(() => window.__fiberHarness.testPasskeyLogin());
  console.log("Passkey login test:", report.passkey);

  // 2. Start Fiber WASM node
  const nodeStart = await page.evaluate(() => window.__fiberHarness.startNode());
  report.nodeStart = nodeStart;
  console.log("WASM node started:", nodeStart.version, "in", nodeStart.elapsedMs, "ms");

  // Derive testnet address & fund from faucet
  const client = new ccc.ClientPublicTestnet();
  const lock = ccc.Script.from({
    codeHash: nodeStart.default_funding_lock_script.code_hash,
    hashType: nodeStart.default_funding_lock_script.hash_type,
    args: nodeStart.default_funding_lock_script.args,
  });
  const addr = ccc.Address.from({ script: lock, prefix: "ckt" }).toString();
  report.testnetAddress = addr;
  console.log("Browser WASM node testnet address:", addr);

  const faucetRes = await fetch("https://faucet-api.nervos.org/claim_events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ claim_event: { address_hash: addr, amount: "10000" } }),
  }).then((r) => r.json());
  console.log("Faucet claim:", faucetRes.data?.attributes?.id, faucetRes.data?.attributes?.status);

  // Wait for testnet CKB balance > 0
  for (let i = 0; i < 90; i++) {
    const cap = await client.getBalanceSingle(lock);
    if (cap > 0n) {
      console.log("Browser WASM node funded:", Number(cap) / 1e8, "CKB");
      break;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }

  // 3. Open channel to local hub over WebSocket
  console.log("Opening 500 CKB channel from Browser WASM node -> hub...");
  report.openChannel = await page.evaluate(() => window.__fiberHarness.openChannelToHub("0xba43b7400"));
  console.log("openChannel result:", report.openChannel.ok, report.openChannel.channel_id, report.openChannel.elapsedMs, "ms");
  if (!report.openChannel.ok) {
    fs.writeFileSync(path.join(FIXTURE_DIR, "desktop_chrome.json"), JSON.stringify(report, null, 2));
    await browser.close();
    throw new Error("Browser channel open failed");
  }

  // 4a. Graceful stop + reload + IndexedDB persistence check
  const stopRes = await page.evaluate(() => window.__fiberHarness.stopNode());
  await page.reload({ waitUntil: "networkidle" });
  const restartRes = await page.evaluate(() => window.__fiberHarness.startNode());
  await new Promise((r) => setTimeout(r, 2000));
  const channelsAfterGracefulReload = await page.evaluate(() => window.__fiberHarness.listChannels());
  report.gracefulReloadRecovery = {
    stopRes,
    restartMs: restartRes.elapsedMs,
    recoveredChannelCount: channelsAfterGracefulReload.length,
    recoveredChannelReady: channelsAfterGracefulReload.some(
      (c) => c.channel_id === report.openChannel.channel_id && c.state.state_name === "ChannelReady"
    ),
    channels: channelsAfterGracefulReload.map((c) => ({
      channel_id: c.channel_id,
      state: c.state.state_name,
      local_balance: c.local_balance,
    })),
  };
  console.log("Graceful reload recovery:", report.gracefulReloadRecovery.recoveredChannelReady);

  // 4b. Hard reload (WITHOUT calling stopNode) + IndexedDB persistence check
  await page.reload({ waitUntil: "networkidle" });
  const hardRestartRes = await page.evaluate(() => window.__fiberHarness.startNode());
  await new Promise((r) => setTimeout(r, 2000));
  const channelsAfterHardReload = await page.evaluate(() => window.__fiberHarness.listChannels());
  report.hardReloadRecovery = {
    restartMs: hardRestartRes.elapsedMs,
    recoveredChannelCount: channelsAfterHardReload.length,
    recoveredChannelReady: channelsAfterHardReload.some(
      (c) => c.channel_id === report.openChannel.channel_id && c.state.state_name === "ChannelReady"
    ),
  };
  console.log("Hard reload recovery:", report.hardReloadRecovery.recoveredChannelReady);

  // 5. Send 50 payments from browser WASM node -> hub
  console.log("Running 50 real payments from Browser WASM node -> hub...");
  const pay50 = await page.evaluate(() => window.__fiberHarness.run50Payments(50));
  const ok50 = pay50.filter((r) => r.ok).length;
  const failures50 = pay50.filter((r) => !r.ok);
  report.payments50 = {
    n: 50,
    successes: ok50,
    failures: failures50.length,
    wilson95: wilson95(ok50, 50),
    latencyMs: stats(pay50.filter((r) => r.ok).map((r) => r.ms)),
    failureDetails: failures50,
  };
  console.log("50 payments result:", `${ok50}/50`, report.payments50.wilson95, "latency:", report.payments50.latencyMs);

  // 6. Hold + settle from browser WASM node (1-hop to hub AND 2-hop to seller)
  report.holdAndSettle1Hop = await page.evaluate(() => window.__fiberHarness.runHoldAndSettle("/api/hub-rpc"));
  console.log("Hold+settle (1-hop browser->hub):", report.holdAndSettle1Hop);
  try {
    report.holdAndSettle2Hop = await page.evaluate(() => window.__fiberHarness.runHoldAndSettle("/api/seller-rpc"));
  } catch (e) {
    report.holdAndSettle2Hop = { ok: false, error: String(e) };
  }
  console.log("Hold+settle (2-hop browser->hub->seller):", report.holdAndSettle2Hop);

  // 7. Backgrounded tab test: lock hold, open 2nd tab & focus it for 10s, settle while backgrounded!
  const locked = await page.evaluate(() => window.__fiberHarness.lockHoldOnly("/api/hub-rpc"));
  const page2 = await context.newPage();
  await page2.goto("about:blank");
  await page2.bringToFront();
  await new Promise((r) => setTimeout(r, 10000));
  const bgVisibility = await page.evaluate(() => document.visibilityState);
  const bgSettle = await page.evaluate(
    ([h, p]) => window.__fiberHarness.settleAndCheckPayment("/api/hub-rpc", h, p),
    [locked.hashHex, locked.preHex]
  );
  await page.bringToFront();
  await page2.close();
  report.backgroundedTab = {
    locked: locked.ok,
    visibilityWhileBackgrounded: bgVisibility,
    settleWhileBackgrounded: bgSettle,
  };
  console.log("Backgrounded tab test:", report.backgroundedTab);

  // Clean shutdown
  await page.evaluate(() => window.__fiberHarness.stopNode());
  await browser.close();

  fs.writeFileSync(path.join(FIXTURE_DIR, "desktop_chrome.json"), JSON.stringify(report, null, 2));
  console.log("\nSaved Pillar 4 Desktop Chrome results to fixtures/pillar4/desktop_chrome.json");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
