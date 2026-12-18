#!/usr/bin/env node
/**
 * Carly Baseline & After Measurement Script (P0.1 / P7.1)
 *
 * Records:
 * - web/dist/assets/*.js raw + gzip sizes & JS asset count
 * - npm test count/pass & lint scope
 * - live /api/health & /api/stats snapshots (no secrets)
 * - count of live orders in LOCKED state whose expiry (createdAt + deliveryWindowMs + 4h) has passed
 * - Chrome DevTools cold-load timings (LCP/DCL/load, JS requests & transferred bytes) on /, #/pay, #/verify
 * - 375px & 1440px screenshots
 *
 * Usage:
 *   node scripts/baseline.mjs                  -> fixtures/baseline_YYYY-MM-DD.json
 *   node scripts/baseline.mjs --out fixtures/after_YYYY-MM-DD.json --screenshots docs/screenshots/after
 */

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { chromium } from "playwright";

const LIVE_WEB = (process.env.CARLY_LIVE_WEB || "https://carly-five.vercel.app").replace(/\/+$/, "");
const LIVE_API = (process.env.CARLY_LIVE_API || "https://app-production-cad57e53.up.railway.app").replace(/\/+$/, "");

function parseArgs() {
  const args = process.argv.slice(2);
  const dateStr = new Date().toISOString().slice(0, 10);
  let outPath = `fixtures/baseline_${dateStr}.json`;
  let screenshotDir = "docs/screenshots/baseline";
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--out" && args[i + 1]) outPath = args[++i];
    if (args[i] === "--screenshots" && args[i + 1]) screenshotDir = args[++i];
  }
  return { outPath, screenshotDir };
}

function measureBuildAssets() {
  const distAssets = path.resolve("web/dist/assets");
  if (!fs.existsSync(distAssets)) {
    return { exists: false, files: [], totalJsRawBytes: 0, totalJsGzipBytes: 0, jsFileCount: 0 };
  }
  const entries = fs.readdirSync(distAssets).sort();
  const files = [];
  let totalJsRawBytes = 0;
  let totalJsGzipBytes = 0;
  let jsFileCount = 0;
  for (const name of entries) {
    const full = path.join(distAssets, name);
    const buf = fs.readFileSync(full);
    const gz = zlib.gzipSync(buf);
    const isJs = name.endsWith(".js") || name.endsWith(".mjs");
    if (isJs) {
      jsFileCount += 1;
      totalJsRawBytes += buf.length;
      totalJsGzipBytes += gz.length;
    }
    files.push({
      name,
      rawBytes: buf.length,
      gzipBytes: gz.length,
      rawKB: +(buf.length / 1024).toFixed(2),
      gzipKB: +(gz.length / 1024).toFixed(2),
    });
  }
  return {
    exists: true,
    jsFileCount,
    totalJsRawBytes,
    totalJsGzipBytes,
    totalJsRawKB: +(totalJsRawBytes / 1024).toFixed(2),
    totalJsGzipKB: +(totalJsGzipBytes / 1024).toFixed(2),
    files,
  };
}

function runTestAndLintSummary() {
  const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
  const lintScope = pkg.scripts?.lint || "";
  let lintPassed = false;
  try {
    execSync("npm run lint", { stdio: "pipe" });
    lintPassed = true;
  } catch {}

  let testTotal = 0;
  let testPass = 0;
  let testFail = 0;
  let testDurationMs = null;
  try {
    const out = execSync("npm test", { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const mTotal = out.match(/tests\s+(\d+)/);
    const mPass = out.match(/pass\s+(\d+)/);
    const mFail = out.match(/fail\s+(\d+)/);
    const mDur = out.match(/duration_ms\s+([\d.]+)/);
    testTotal = mTotal ? Number(mTotal[1]) : 0;
    testPass = mPass ? Number(mPass[1]) : 0;
    testFail = mFail ? Number(mFail[1]) : 0;
    testDurationMs = mDur ? Number(mDur[1]) : null;
  } catch (err) {
    const out = String(err.stdout || "") + String(err.stderr || "");
    const mFail = out.match(/fail\s+(\d+)/);
    testFail = mFail ? Number(mFail[1]) : 1;
  }

  return { lintScope, lintPassed, testTotal, testPass, testFail, testDurationMs };
}

async function fetchLiveSnapshots() {
  const [healthRes, statsRes, logRes] = await Promise.all([
    fetch(`${LIVE_API}/api/health`).then((r) => r.json()).catch((e) => ({ error: e.message })),
    fetch(`${LIVE_API}/api/stats`).then((r) => r.json()).catch((e) => ({ error: e.message })),
    fetch(`${LIVE_API}/api/verify-log`).then((r) => r.json()).catch((e) => ({ events: [] })),
  ]);

  // Compute stale LOCKED orders from public verify-log (createdAt/lockedAt + deliveryWindowMs + 4h < now)
  const events = logRes?.events || [];
  const orderMeta = new Map();
  for (const ev of events) {
    if (!ev?.orderId) continue;
    const rec = orderMeta.get(ev.orderId) || {
      orderId: ev.orderId,
      createdAt: null,
      lockedAt: null,
      deliveryWindowMs: 12 * 3600 * 1000,
      status: "OPEN",
    };
    if (ev.type === "ORDER_CREATED") {
      rec.createdAt = ev.timestamp;
      if (ev.deliveryWindowMs) rec.deliveryWindowMs = ev.deliveryWindowMs;
    } else if (ev.type === "GOODS_HOLD_LOCKED") {
      rec.lockedAt = ev.timestamp;
      rec.status = "LOCKED";
    } else if (ev.type === "GOODS_HOLD_SETTLED") {
      rec.status = "SETTLED";
    } else if (ev.type === "GOODS_HOLD_CANCELLED" || ev.type === "ORDER_CANCELLED") {
      rec.status = "CANCELLED";
    } else if (ev.type === "GOODS_HOLD_EXPIRED_UNREVEALED") {
      rec.status = "EXPIRED";
    }
    orderMeta.set(ev.orderId, rec);
  }

  const nowMs = Date.now();
  const staleLockedOrders = [];
  let lockedCountInLog = 0;
  for (const rec of orderMeta.values()) {
    if (rec.status !== "LOCKED") continue;
    lockedCountInLog += 1;
    const refTs = Date.parse(rec.lockedAt || rec.createdAt || "");
    if (!Number.isFinite(refTs)) continue;
    const expiryMs = refTs + rec.deliveryWindowMs + 14_400_000;
    if (nowMs > expiryMs) {
      staleLockedOrders.push({
        orderId: rec.orderId,
        lockedAt: rec.lockedAt || rec.createdAt,
        deliveryWindowMs: rec.deliveryWindowMs,
        overdueMinutes: Math.round((nowMs - expiryMs) / 60_000),
      });
    }
  }

  return {
    health: {
      ok: healthRes.ok,
      hubOnline: healthRes.hubOnline,
      fiberVersion: healthRes.fiberVersion,
      readyChannels: healthRes.readyChannels,
      demoHostedBuyerAvailable: healthRes.demoHostedBuyerAvailable,
      demoBuyerTusdReady: healthRes.demoBuyerTusdReady,
      openOrders: healthRes.openOrders,
      hubVolumeUsage: healthRes.hubVolumeUsage,
      railwayCredit: healthRes.railwayCredit,
    },
    stats: {
      ok: statsRes.ok,
      totalEvents: statsRes.totalEvents,
      productOrders: statsRes.productOrders,
      benchmarkOrders: statsRes.benchmarkOrders,
      staleLockedCount: statsRes.staleLockedCount,
    },
    demoOrderId: events.filter((event) => event.type === "ORDER_CREATED").at(-1)?.orderId || null,
    staleLockedCount: staleLockedOrders.length,
    lockedCountInLog,
    staleLockedOrders,
  };
}

async function measureColdLoadsAndScreenshots(screenshotDir, demoOrderId) {
  fs.mkdirSync(path.resolve(screenshotDir), { recursive: true });
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const routes = [
    { name: "home", hash: "#/" },
    { name: "create", hash: "#/create" },
    { name: "verify", hash: "#/verify" },
  ];
  if (demoOrderId) routes.push({ name: "pay", hash: `#/pay/${demoOrderId}` });
  const timings = {};

  try {
    // Mobile 375x812 with Slow-4G-like throttling via CDP (1.6 Mbps down, 750 Kbps up, 150ms RTT)
    for (const r of routes) {
      const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 150,
        downloadThroughput: (1.6 * 1024 * 1024) / 8,
        uploadThroughput: (750 * 1024) / 8,
      });

      const jsReqs = [];
      page.on("response", async (res) => {
        const ct = res.headers()["content-type"] || "";
        if (ct.includes("javascript") || res.url().endsWith(".js")) {
          const cl = Number(res.headers()["content-length"] || 0);
          jsReqs.push({ url: res.url().split("/").pop(), status: res.status(), contentLength: cl });
        }
      });

      const t0 = Date.now();
      await page.goto(`${LIVE_WEB}/${r.hash}`, { waitUntil: "networkidle", timeout: 90_000 });
      const totalLoadMs = Date.now() - t0;
      const perf = await page.evaluate(() => {
        const nav = performance.getEntriesByType("navigation")[0];
        const paints = performance.getEntriesByType("paint");
        const fcp = paints.find((p) => p.name === "first-contentful-paint")?.startTime ?? null;
        return {
          domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
          loadEventMs: nav ? Math.round(nav.loadEventEnd) : null,
          fcpMs: fcp !== null ? Math.round(fcp) : null,
          overflow375: document.documentElement.scrollWidth > window.innerWidth,
        };
      });
      await page.screenshot({ path: path.resolve(screenshotDir, `mobile-375-${r.name}.png`), fullPage: false });
      timings[`mobile375_${r.name}`] = {
        totalLoadMs,
        ...perf,
        jsRequestCount: jsReqs.length,
        jsRequests: jsReqs,
      };
      await ctx.close();
    }

    // Desktop 1440x900 screenshots
    const dCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const dPage = await dCtx.newPage();
    for (const r of routes) {
      await dPage.goto(`${LIVE_WEB}/${r.hash}`, { waitUntil: "networkidle", timeout: 60_000 });
      const overflow1440 = await dPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      await dPage.screenshot({ path: path.resolve(screenshotDir, `desktop-1440-${r.name}.png`), fullPage: false });
      timings[`desktop1440_${r.name}`] = { overflow1440 };
    }
    await dCtx.close();
  } finally {
    await browser.close();
  }
  return timings;
}

async function main() {
  const { outPath, screenshotDir } = parseArgs();
  const gitHead = execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
  const build = measureBuildAssets();
  const quality = runTestAndLintSummary();
  const live = await fetchLiveSnapshots();
  const cdpTimings = await measureColdLoadsAndScreenshots(screenshotDir, live.demoOrderId);

  const report = {
    recordedAt: new Date().toISOString(),
    gitHead,
    liveWeb: LIVE_WEB,
    liveApi: LIVE_API,
    build,
    quality,
    live,
    cdpTimings,
  };

  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(path.resolve(outPath), JSON.stringify(report, null, 2));
  console.log(`Baseline written to ${outPath}`);
  console.log(JSON.stringify({
    gitHead,
    totalJsRawKB: build.totalJsRawKB,
    totalJsGzipKB: build.totalJsGzipKB,
    jsFileCount: build.jsFileCount,
    tests: `${quality.testPass}/${quality.testTotal}`,
    staleLockedCount: live.staleLockedCount,
    mobileHomeLoadMs: cdpTimings.mobile375_home?.totalLoadMs,
    mobileHomeFcpMs: cdpTimings.mobile375_home?.fcpMs,
  }, null, 2));
}

main().catch((err) => {
  console.error("Baseline failed:", err);
  process.exit(1);
});
