import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const base = process.env.CARLY_WEB_URL || "http://127.0.0.1:4187";
const payload = `<img src=x onerror="window.__xss=localStorage.getItem('carly_xss_canary')">`;
const request = async (route, body, headers = {}) => fetch(base + route, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) }).then((r) => r.json());
const created = await request("/api/orders", { sellerHandle: payload, itemName: payload, amountCkb: 5, dispatchCost: 0 });
assert.ok(created.order?.id, JSON.stringify(created));
const rider = await request(`/api/orders/${created.order.id}/rider-link`, {}, { "X-Carly-Seller-Token": created.sellerToken });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = { recordedAt: new Date().toISOString(), mode: "REAL_BROWSER_STORED_XSS", tests: [], pass: true };
try {
  for (const route of [`/pay/${created.order.id}`, `/seller/${created.order.id}#st=${created.sellerToken}`, `/rider/${created.order.id}#rt=${rider.riderToken}`, "/verify"]) {
    const page = await browser.newPage();
    await page.addInitScript(() => localStorage.setItem("carly_xss_canary", "SIMULATED_PRIVATE_CODE"));
    await page.goto(`${base}/#${route}`, { waitUntil: "networkidle" });
    const injectedElements = await page.locator('img[src="x"]').count();
    const executed = await page.evaluate(() => window.__xss !== undefined);
    const pass = injectedElements === 0 && !executed;
    report.tests.push({ route: route.replace(/#(st|rt)=.*/, "#capability-redacted"), injectedElements, executed, pass });
    report.pass &&= pass;
    await page.close();
  }
} finally { await browser.close(); fs.writeFileSync(process.env.CARLY_XSS_OUT || "fixtures/browser_xss.json", JSON.stringify(report, null, 2) + "\n"); }
assert.equal(report.pass, true, JSON.stringify(report));
console.log(JSON.stringify(report));
