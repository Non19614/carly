import fs from "node:fs";
import zlib from "node:zlib";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = { recordedAt: new Date().toISOString(), method: "Same Chrome, fresh contexts, mobile 375px, CDP 1.6Mbps/750Kbps/150ms. Local static server sends raw JS. Gzip sizes measured separately. One sample per route, no statistical latency claim.", samples: [] };
if (process.env.CARLY_AFTER_ONLY === "1" && fs.existsSync("fixtures/browser_before_after.json")) report.samples = JSON.parse(fs.readFileSync("fixtures/browser_before_after.json", "utf8")).samples.filter((sample) => sample.label === "before");
try {
  for (const [label, base, assets] of [["before", "http://127.0.0.1:4188", "/tmp/carly-before-measurement/web/dist/assets"], ["after", process.env.CARLY_AFTER_BASE || "http://127.0.0.1:4187", "web/dist/assets"]]) {
    if (process.env.CARLY_AFTER_ONLY === "1" && label === "before") continue;
    const created = await fetch(`${base}/api/orders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sellerHandle: "@performance", itemName: "Performance benchmark", amountCkb: 5, dispatchCost: 0, kind: "benchmark" }) }).then((r) => r.json());
    if (!created.order?.id) throw new Error(JSON.stringify(created));
    const sizes = Object.fromEntries(fs.readdirSync(assets).filter((name) => name.endsWith(".js")).map((name) => { const bytes = fs.readFileSync(`${assets}/${name}`); return [name, { rawBytes: bytes.length, gzipBytes: zlib.gzipSync(bytes).length }]; }));
    for (const route of ["/", `/pay/${created.order.id}`, "/verify"]) {
      const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
      await page.addInitScript(() => { window.__lcp = null; new PerformanceObserver((list) => { window.__lcp = list.getEntries().at(-1)?.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); });
      await page.goto(`${base}/#${route}`, { waitUntil: "networkidle", timeout: 180000 });
      const data = await page.evaluate(() => ({ lcpMs: window.__lcp, dclMs: performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd, scripts: performance.getEntriesByType("resource").filter((r) => r.initiatorType === "script").map((r) => new URL(r.name).pathname.split("/").at(-1)) }));
      report.samples.push({ label, route, ...data, requestedJsGzipBytes: data.scripts.reduce((sum, name) => sum + (sizes[name]?.gzipBytes || 0), 0), buildAssets: sizes });
      fs.writeFileSync("fixtures/browser_before_after.json", JSON.stringify(report, null, 2) + "\n");
      console.log(JSON.stringify({ label, route, lcpMs: data.lcpMs, dclMs: data.dclMs }));
      await ctx.close();
    }
  }
} catch (error) { report.error = error.message; process.exitCode = 1; }
finally { await browser.close(); fs.writeFileSync("fixtures/browser_before_after.json", JSON.stringify(report, null, 2) + "\n"); }
