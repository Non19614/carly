#!/usr/bin/env node
/**
 * P3.6 Accessibility Audit (axe-core at 375px mobile viewport)
 * Runs against built web/dist served by local server/index.mjs on an ephemeral port.
 * Saves results to fixtures/a11y_report.json.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const AXE_SOURCE = fs.readFileSync(path.resolve("node_modules/axe-core/axe.min.js"), "utf8");

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "carly-a11y-"));
  const port = 44000 + Math.floor(Math.random() * 5000);
  const serverProc = spawn(process.execPath, ["server/index.mjs"], {
    env: {
      ...process.env,
      PORT: String(port),
      CARLY_BIND_HOST: "127.0.0.1",
      CARLY_DATA_DIR: tmpDir,
      CARLY_SELLER_FIBER_RPC: "http://127.0.0.1:8237",
      CARLY_DEMO_BUYER_FIBER_RPC: "http://127.0.0.1:8227",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("Server start timeout")), 8000);
    serverProc.stdout.on("data", (d) => {
      if (String(d).includes("listening")) {
        clearTimeout(t);
        resolve();
      }
    });
    serverProc.on("exit", (c) => {
      clearTimeout(t);
      reject(new Error(`Server exited early (${c})`));
    });
  });

  const base = `http://127.0.0.1:${port}`;
  const created = await fetch(`${base}/api/orders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sellerHandle: "@axe", itemName: "Accessibility check", amountCkb: 5, dispatchCost: 0, kind: "benchmark" }) }).then((r) => r.json());
  if (!created.order?.id) throw new Error("Could not create accessibility fixture order");
  const rider = await fetch(`${base}/api/orders/${created.order.id}/rider-link`, { method: "POST", headers: { "X-Carly-Seller-Token": created.sellerToken } }).then((r) => r.json());
  const routes = [
    { name: "pay", url: `${base}/#/pay/${created.order.id}` },
    { name: "seller", url: `${base}/#/seller/${created.order.id}#st=${created.sellerToken}` },
    { name: "rider", url: `${base}/#/rider/${created.order.id}#rt=${rider.riderToken}` },
    { name: "selftest", url: `${base}/#/selftest` },
    { name: "home", url: `${base}/` },
    { name: "create", url: `${base}/#/create` },
    { name: "verify", url: `${base}/#/verify` },
  ];

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const results = [];
  let seriousOrCriticalTotal = 0;

  try {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    for (const r of routes) {
      const page = await context.newPage();
      page.on("dialog", (dialog) => dialog.accept("accessibility test backup phrase"));
      await page.goto(r.url, { waitUntil: "networkidle", timeout: 20000 });
      await page.waitForTimeout(400);
      await page.addScriptTag({ content: AXE_SOURCE });
      const axe = await page.evaluate(async () => {
        return await window.axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
        });
      });
      const seriousOrCritical = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      seriousOrCriticalTotal += seriousOrCritical.length;
      results.push({
        route: r.name,
        url: r.url.replace(base, "").replace(/#(st|rt)=.*/, "#capability-redacted"),
        viewport: "375x812",
        passes: axe.passes.length,
        violationsTotal: axe.violations.length,
        seriousOrCriticalCount: seriousOrCritical.length,
        violations: axe.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.length,
          targets: v.nodes.slice(0, 3).map((n) => n.target),
        })),
      });
      console.log(`Route ${r.name}: ${axe.passes.length} passes, ${axe.violations.length} violations (${seriousOrCritical.length} serious/critical)`);
      await page.close();
    }
  } finally {
    await browser.close();
    serverProc.kill("SIGKILL");
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const report = {
    generatedAt: new Date().toISOString(),
    tool: "axe-core",
    viewport: "375x812",
    seriousOrCriticalTotal,
    routes: results,
  };
  fs.writeFileSync("fixtures/a11y_report.json", JSON.stringify(report, null, 2));
  console.log("Serious/critical total:", seriousOrCriticalTotal);
  if (seriousOrCriticalTotal > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
