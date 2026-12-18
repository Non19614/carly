import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const base = process.env.CARLY_WEB_URL || "http://127.0.0.1:4193";
const report = { recordedAt: new Date().toISOString(), mode: "REAL_BROWSER_MOCKED_FX_FOR_DETERMINISTIC_ROUNDING", pass: false };
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const available of [true, false]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    page.on("dialog", (dialog) => dialog.accept("deterministic NGN browser backup"));
    await page.route("**/api/fx-rate", (route) => route.fulfill({ json: available ? { ok: true, rate: 1550.25, source: "deterministic-test-source", fetchedAt: "2026-12-18T06:00:00.000Z" } : { ok: false, rate: null } }));
    await page.goto(`${base}/#/create`, { waitUntil: "networkidle" });
    await page.getByText("More options", { exact: true }).click();
    const note = await page.locator("#ngn-ref-note").innerText();
    if (available) {
      assert.match(note, /deterministic-test-source/);
      assert.match(note, /2026-12-18T06:00:00/);
      await page.fill("#create-ngn-ref", "50000");
      assert.equal(await page.locator("#create-amount").inputValue(), "32.25");
      const order = await fetch(`${base}/api/orders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sellerHandle: "@fx-test", itemName: "Reference pricing", asset: "TUSD", amountCkb: 32.25, amountTusd: 32.25, dispatchCost: 0, kind: "benchmark" }) }).then((response) => response.json());
      assert.ok(order.order?.id);
      await page.goto(`${base}/#/pay/${order.order.id}`, { waitUntil: "networkidle" });
      const buyer = await page.locator("#buyer-ngn-ref").innerText();
      assert.match(buyer, /illustrative/i);
      assert.match(buyer, /deterministic-test-source/);
      assert.match(buyer, /testnet, no real money/i);
      report.conversionAndBuyerDisclosure = true;
    } else {
      assert.match(note, /rate unavailable/i);
      report.unavailableFallback = true;
    }
    await context.close();
  }
  report.pass = true;
} catch (error) { report.error = error.stack; process.exitCode = 1; }
finally { await browser.close(); fs.writeFileSync("fixtures/ngn_browser.json", JSON.stringify(report, null, 2) + "\n"); console.log(JSON.stringify(report)); }
