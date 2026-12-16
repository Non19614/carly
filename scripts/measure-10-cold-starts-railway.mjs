#!/usr/bin/env node
/**
 * 10x Own-Wallet Cold Start Benchmark on the FINAL Build against the Public Railway URL.
 * Runs 10 fresh Chrome browser contexts against https://app-production-cad57e53.up.railway.app:
 *  - Creates order -> clicks "Switch to Own Browser Node" -> clicks "Create Passkey & Open Browser Channel"
 *  - Measures full cold-start time until #btn-pay-wasm is visible (ChannelReady)
 *  - Records raw rate, Wilson 95% CI, per-run timings, and exact UI banners/console errors on any failure.
 */

import fs from "node:fs";
import { chromium } from "playwright";

const APP_URL = process.env.CARLY_PUBLIC_URL || "https://app-production-cad57e53.up.railway.app";
const TARGET = Number(process.env.COLD_START_RUNS || 10);
const TIMEOUT_MS = 240_000;

function wilson95(k, n) {
  if (n === 0) return { p: 0, low: 0, high: 0 };
  const z = 1.959963984540054;
  const p = k / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denom;
  return {
    p: +(p * 100).toFixed(2),
    low: +(Math.max(0, center - margin) * 100).toFixed(2),
    high: +(Math.min(1, center + margin) * 100).toFixed(2),
  };
}

function stats(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const pct = (q) => s[Math.min(s.length - 1, Math.floor(q * (s.length - 1)))];
  return {
    min: s[0],
    p50: pct(0.5),
    p95: pct(0.95),
    max: s[s.length - 1],
    mean: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(1),
  };
}

async function runOne(browser, runIndex) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") {
      const t = m.text();
      if (!t.includes("Passkey optional notice")) errors.push(`[${m.type()}] ${t.slice(0, 200)}`);
    }
  });
  const t0 = Date.now();
  try {
    await page.goto(APP_URL, { waitUntil: "networkidle", timeout: 30_000 });
    await page.click('button[type="submit"]');
    await page.waitForSelector('#create-result a[href^="#/pay/ord_"]', { timeout: 15_000 });
    const payHref = await page.getAttribute('#create-result a[href^="#/pay/ord_"]', "href");
    await page.goto(`${APP_URL}/${payHref}`, { waitUntil: "networkidle", timeout: 30_000 });
    await page.click("#tab-browser");
    await page.waitForSelector("#btn-setup-wasm", { timeout: 10_000 });
    const tSetup0 = Date.now();
    await page.click("#btn-setup-wasm");
    await page.waitForSelector("#btn-pay-wasm", { timeout: TIMEOUT_MS });
    const totalColdStartMs = Date.now() - tSetup0;
    await ctx.close();
    return { run: runIndex, ok: true, totalColdStartMs };
  } catch (err) {
    let uiBanners = [];
    try {
      uiBanners = await page.evaluate(() => Array.from(document.querySelectorAll(".banner")).map((e) => e.textContent.trim()));
    } catch {}
    await ctx.close();
    return {
      run: runIndex,
      ok: false,
      elapsedMs: Date.now() - t0,
      error: err.message.split("\n")[0],
      uiBanners,
      errorsTail: errors.slice(-5),
    };
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  const trials = [];
  const outPath = "fixtures/pillar4/railway_cold_starts_10.json";

  for (let i = 1; i <= TARGET; i++) {
    const res = await runOne(browser, i);
    trials.push(res);
    const okTimes = trials.filter((t) => t.ok).map((t) => t.totalColdStartMs);
    const snapshot = {
      status: i === TARGET ? "COMPLETED" : "RUNNING",
      appUrl: APP_URL,
      updatedAt: new Date().toISOString(),
      completed: i,
      target: TARGET,
      successes: okTimes.length,
      wilson95: wilson95(okTimes.length, i),
      totalColdStartMs: stats(okTimes),
      trials,
    };
    fs.writeFileSync(outPath, JSON.stringify(snapshot, null, 2));
    console.log(`Run ${i}/${TARGET}:`, res.ok ? `OK ${res.totalColdStartMs}ms` : `FAIL ${res.error} | banners=${JSON.stringify(res.uiBanners)}`);
  }

  await browser.close();
}

main();
