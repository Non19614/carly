#!/usr/bin/env node
/**
 * Measure 10 Real Browser WASM Cold Starts on CKB Testnet (fnn v0.10.1 + @nervosnetwork/fiber-js@0.10.1)
 *
 * Each trial uses a brand-new incognito Chrome context (empty IndexedDB + fresh keys),
 * creates a virtual Passkey, boots Fiber WASM, claims testnet funding via /api/faucet
 * (with automatic reserve fallback if official faucet rate-limits), opens a 1-hop 500 CKB
 * channel to Carly Hub, and waits for ChannelReady.
 *
 * Saves progress after every trial to fixtures/pillar4/cold_starts_10.json.
 */

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const APP_URL = process.env.CARLY_WEB_URL || "http://localhost:5173/";
const OUT_PATH = path.resolve("fixtures/pillar4/cold_starts_10.json");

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

async function runSingleColdStart(browser, runIndex) {
  const context = await browser.newContext();
  const page = await context.newPage();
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

  const t0 = Date.now();
  try {
    // Create an order via API so we go straight to #/pay/:orderId
    const res = await fetch("http://127.0.0.1:4000/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sellerHandle: "@bench", itemName: `ColdStart-${runIndex}`, amountCkb: 5 }),
    }).then((r) => r.json());
    const orderId = res.order.id;

    await page.goto(`${APP_URL}#/pay/${orderId}`, { waitUntil: "networkidle" });
    await page.waitForSelector("#btn-setup-wasm", { timeout: 10000 });
    const tClick = Date.now();
    await page.click("#btn-setup-wasm");
    await page.waitForSelector("#btn-pay-wasm", { timeout: 240000 });
    const totalMs = Date.now() - tClick;
    await context.close();
    return { run: runIndex, ok: true, totalColdStartMs: totalMs };
  } catch (err) {
    await context.close();
    return { run: runIndex, ok: false, elapsedMs: Date.now() - t0, error: err.message };
  }
}

async function main() {
  const n = 10;
  const browser = await chromium.launch({ channel: "chrome", headless: false });
  const trials = [];
  for (let i = 1; i <= n; i++) {
    console.log(`[ColdStart ${i}/${n}] Starting fresh browser context...`);
    const r = await runSingleColdStart(browser, i);
    trials.push(r);
    console.log(`[ColdStart ${i}/${n}]`, r);
    const okCount = trials.filter((t) => t.ok).length;
    fs.writeFileSync(
      OUT_PATH,
      JSON.stringify(
        {
          status: i === n ? "COMPLETED" : "RUNNING",
          updatedAt: new Date().toISOString(),
          completed: i,
          target: n,
          successes: okCount,
          wilson95: wilson95(okCount, i),
          totalColdStartMs: stats(trials.filter((t) => t.ok).map((t) => t.totalColdStartMs)),
          trials,
        },
        null,
        2
      )
    );
  }
  await browser.close();
  console.log("Completed 10 cold starts! Saved to", OUT_PATH);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
