import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.CARLY_WEB_URL || "http://127.0.0.1:4187";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const report = { recordedAt: new Date().toISOString(), base, mode: "REAL_BROWSER_PRODUCT", routes: [], sellerKey: {} };
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const page = await context.newPage();
  page.on("dialog", (dialog) => dialog.accept("browser regression backup phrase"));
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${base}/#/create`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => document.querySelector("#seller-id-label")?.textContent?.length === 32);
  const stored = await page.evaluate(async () => {
    const dbs = await indexedDB.databases();
    const results = [];
    for (const { name } of dbs) {
      const db = await new Promise((resolve, reject) => { const r = indexedDB.open(name); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
      for (const store of db.objectStoreNames) {
        const records = await new Promise((resolve) => { const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => resolve(r.result); });
        for (const record of records) {
          if (!record?.privateKey) continue;
          let exportRejected = false;
          try { await crypto.subtle.exportKey("pkcs8", record.privateKey); } catch { exportRejected = true; }
          results.push({ sellerId: record.sellerId, extractable: record.privateKey.extractable, exportRejected, encryptedBackup: record.backup?.type === "carly-seller-key-v2" });
        }
      }
      db.close();
    }
    return results;
  });
  assert.equal(stored.length, 1);
  assert.equal(stored[0].extractable, false);
  assert.equal(stored[0].exportRejected, true);
  assert.equal(stored[0].encryptedBackup, true);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction((id) => document.querySelector("#seller-id-label")?.textContent === id, stored[0].sellerId);
  report.sellerKey = { records: stored, reloadPreservesIdentity: true };
  await page.fill('input[name="sellerHandle"]', "@browser-check");
  await page.fill('input[name="itemName"]', "Signed browser order");
  await page.fill("#create-amount", "100");
  await page.fill("#create-dispatch-cost", "10");
  assert.ok(!(await page.locator("#deposit-calc-note").innerText()).match(/undefined|NaN/));
  await page.click('button[type="submit"]');
  try { await page.waitForSelector('a[href^="#/pay/ord_"]', { timeout: 15000 }); }
  catch (error) { throw new Error(error.message + "\n" + await page.locator("body").innerText()); }
  report.signedOrderCreated = true;
  const orderResult = await fetch(`${base}/api/orders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sellerHandle: "@browser-check", itemName: "Browser verification", amountCkb: 5, dispatchCost: 0, kind: "benchmark" }) }).then((r) => r.json());
  assert.ok(orderResult.order?.id, JSON.stringify(orderResult));
  for (const route of ["/", "/create", `/pay/${orderResult.order.id}`, "/verify", "/selftest"]) {
    for (const width of [375, 1440]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      const p = await ctx.newPage();
      p.on("dialog", (dialog) => dialog.accept("browser regression backup phrase"));
      const cdp = await ctx.newCDPSession(p);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
      await p.addInitScript(() => {
        window.__lcp = null;
        new PerformanceObserver((list) => { window.__lcp = list.getEntries().at(-1)?.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
      });
      await p.goto(`${base}/#${route}`, { waitUntil: "networkidle" });
      const measured = await p.evaluate(() => ({ lcpMs: window.__lcp, navigation: performance.getEntriesByType("navigation")[0].toJSON(), js: performance.getEntriesByType("resource").filter((r) => r.initiatorType === "script").map((r) => ({ name: new URL(r.name).pathname, encodedBodySize: r.encodedBodySize, decodedBodySize: r.decodedBodySize })), overflow: document.documentElement.scrollWidth > innerWidth }));
      assert.equal(measured.js.some((r) => /dist-.*\.js/.test(r.name)), false, "Fiber must remain unloaded on core routes");
      fs.mkdirSync("docs/screenshots/product", { recursive: true });
      await p.screenshot({ path: `docs/screenshots/product/${route.split("/")[1] || "home"}-${width}.png` });
      report.routes.push({ route, width, ...measured });
      await ctx.close();
    }
  }
  report.pageErrors = errors;
  assert.deepEqual(errors, []);
  report.pass = true;
} catch (error) {
  report.pass = false;
  report.error = error.stack;
  process.exitCode = 1;
} finally {
  await browser.close();
  fs.writeFileSync(process.env.CARLY_BROWSER_OUT || "fixtures/product_browser.json", JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ pass: report.pass, error: report.error, routes: report.routes.length, sellerKey: report.sellerKey }));
}
