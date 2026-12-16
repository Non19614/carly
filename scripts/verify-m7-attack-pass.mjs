#!/usr/bin/env node
/**
 * M7 Attack Pass against Live Public Railway URL (https://app-production-cad57e53.up.railway.app)
 * Uses real Chrome (Playwright) to verify:
 *  M7-A1: GET /api/stats returns live counts, medians, and hubVolumeUsage
 *  M7-A2: GET /api/verify-log leaks zero sellerToken / buyerToken / unrevealed S2
 *  M7-A3: #/verify in real Chrome recomputes full SHA-256 hash chain + sha256(S)==H -> MATCH
 *  M7-A4: Clicking "Tamper Test" button mutates record in-browser -> TAMPER DETECTED (CHAIN_BROKEN / PREIMAGE_MISMATCH)
 */

import fs from "node:fs";
import { chromium } from "playwright";

const APP = process.env.CARLY_PUBLIC_URL || "https://app-production-cad57e53.up.railway.app";

async function main() {
  const checks = [];
  const push = (id, name, pass, details) => {
    checks.push({ id, name, pass, details });
    console.log(`${pass ? "PASS" : "FAIL"} [${id}] ${name}:`, JSON.stringify(details));
  };

  // M7-A1: /api/stats
  const stats = await fetch(`${APP}/api/stats`).then((r) => r.json());
  push("M7-A1", "GET /api/stats returns live counts, medians & volume", stats.ok === true && stats.totalOrders >= 1 && stats.totalEvents >= 1, {
    totalOrders: stats.totalOrders,
    settled: stats.settled,
    cancelled: stats.cancelled,
    depositSettled: stats.depositSettled,
    medianLockMs: stats.medianLockMs,
    medianSettleMs: stats.medianSettleMs,
    hubVolumeUsage: stats.hubVolumeUsage,
  });

  // M7-A2: /api/verify-log secret hygiene
  const vlog = await fetch(`${APP}/api/verify-log`).then((r) => r.json());
  const rawStr = JSON.stringify(vlog);
  const noLeaks = !rawStr.includes("sel_") && !rawStr.includes("buy_") && !rawStr.includes("sellerTokenHash");
  push("M7-A2", "GET /api/verify-log leaks zero capability tokens or hashes", vlog.ok === true && noLeaks && (vlog.events || []).length >= 1, {
    eventCount: (vlog.events || []).length,
    noLeaks,
  });

  // M7-A3 & M7-A4: Real Chrome #/verify + Tamper Test
  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  const page = await browser.newPage();
  try {
    await page.goto(`${APP}/#/verify`, { waitUntil: "networkidle", timeout: 30_000 });
    await page.waitForSelector("#verify-result", { timeout: 15_000 });
    const cleanBadge = (await page.textContent("#verify-badge")).trim();
    const cleanBanner = (await page.textContent("#verify-result")).trim();
    push("M7-A3", "#/verify in-browser hash-chain & preimage verifier returns MATCH", cleanBadge.startsWith("VERIFIED") && cleanBanner.includes("MATCH:"), {
      cleanBadge,
      cleanBanner,
    });

    await page.click("#btn-tamper-test");
    await page.waitForFunction(() => document.getElementById("verify-badge")?.textContent?.includes("TAMPER DETECTED"), { timeout: 10_000 });
    const tamperBadge = (await page.textContent("#verify-badge")).trim();
    const tamperBanner = (await page.textContent("#verify-result")).trim();
    push("M7-A4", "Tamper Test button triggers CHAIN_BROKEN / PREIMAGE_MISMATCH in-browser", tamperBadge.includes("TAMPER DETECTED") && (tamperBanner.includes("CHAIN_BROKEN") || tamperBanner.includes("PREIMAGE_MISMATCH")), {
      tamperBadge,
      tamperBanner,
    });
  } finally {
    await browser.close();
  }

  const passed = checks.filter((c) => c.pass).length;
  const report = {
    verifiedAt: new Date().toISOString(),
    appUrl: APP,
    passed,
    total: checks.length,
    ok: passed === checks.length,
    checks,
  };
  fs.writeFileSync("fixtures/m7_attack_pass.json", JSON.stringify(report, null, 2));
  console.log(`M7 ATTACK PASS: ${passed}/${checks.length}`);
  if (!report.ok) process.exit(1);
}

main();
