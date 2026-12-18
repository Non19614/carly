import fs from "node:fs";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { canonicalSellerCreate } from "../packages/escrow-core/shared.mjs";
import { generateDeliverySecret } from "../packages/escrow-core/crypto.mjs";
import { FiberClient } from "../packages/escrow-core/fiber-client.mjs";
const base = process.env.CARLY_WEB_URL || "http://127.0.0.1:4191";
const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
const spkiB64 = publicKey.export({ type: "spki", format: "der" }).toString("base64");
async function post(route, body, headers = {}) {
  const response = await fetch(base + route, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw new Error(`${response.status}: ${result.error}`);
  return result;
}
const report = { recordedAt: new Date().toISOString(), mode: "REAL_CHROME_AND_FNN_TESTNET_BENCHMARK_ORDERS", orders: [], pass: false };
let browser;
try {
  let sellerId;
  for (const [asset, amount, itemName, settle] of [["CKB", 10, '=HYPERLINK("https://example.test","test")', true], ["TUSD", 5, "TUSD reconciliation", true], ["CKB", 8, "Cancelled receipt", false]]) {
    const fields = { sellerHandle: "@book-test", itemName, asset, amountCkb: amount, amountTusd: asset === "TUSD" ? amount : undefined, dispatchCost: 0, depositCkb: 0, depositTusd: 0, kind: "benchmark", sellerSignedAt: new Date().toISOString() };
    const sellerSignatureB64 = crypto.sign("sha256", Buffer.from(canonicalSellerCreate(fields)), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64");
    const created = await post("/api/orders", { ...fields, sellerSignatureVersion: 2, sellerSignatureB64, sellerPubkeySpkiB64: spkiB64 });
    sellerId = created.order.sellerId;
    report.sellerId = sellerId;
    const secret = generateDeliverySecret({ orderId: created.order.id, derivationVersion: 2 });
    const invoice = await post(`/api/orders/${created.order.id}/invoice`, { paymentHash: secret.paymentHashHex });
    if (settle) {
      const payer = new FiberClient(asset === "TUSD" ? "http://127.0.0.1:8227" : "http://127.0.0.1:8247");
      if (asset === "CKB") await post(`/api/orders/${created.order.id}/demo-buyer-pay`, {});
      else await payer.sendPayment(invoice.order.invoiceAddress, created.order.deliveryWindowMs + 14400000);
      const hub = new FiberClient("http://127.0.0.1:8237");
      for (let attempt = 0; attempt < 100; attempt++) {
        if ((await hub.getInvoice(secret.paymentHashHex)).status === "Received") break;
        if (attempt === 99) throw new Error("Payment never reached the hold");
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      const result = await post(`/api/orders/${created.order.id}/settle`, { deliveryCode: secret.deliveryCode }, { "X-Carly-Seller-Token": created.sellerToken });
      assert.equal(result.order.status, "SETTLED");
    } else {
      await post(`/api/orders/${created.order.id}/cancel`, {}, { "X-Carly-Seller-Token": created.sellerToken });
    }
    report.orders.push({ id: created.order.id, asset, amount, status: settle ? "SETTLED" : "CANCELLED" });
  }
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  await page.goto(`${base}/#/s/${sellerId}`, { waitUntil: "networkidle" });
  await page.waitForSelector("tbody tr", { timeout: 15000 }).catch(async (error) => { throw new Error(error.message + "\n" + await page.locator("body").innerText()); });
  assert.equal(await page.locator("tbody tr").count(), 3);
  await page.click('[data-filter-st="SETTLED"]');
  assert.equal(await page.locator("tbody tr").count(), 2);
  const totals = await page.locator(".metric-val").allTextContents();
  assert.ok(totals.some((text) => text.includes("5.00 TUSD / 10.00 CKB")), JSON.stringify(totals));
  const downloadPromise = page.waitForEvent("download");
  await page.click("#btn-export-csv");
  const download = await downloadPromise;
  const csv = fs.readFileSync(await download.path(), "utf8");
  assert.ok(csv.includes('"\'=HYPERLINK('), "CSV must neutralize formula-like item names");
  await page.locator("[data-receipt-id]").first().click();
  const receipt = await page.locator("#printable-receipt").innerText();
  assert.match(receipt, /Event sequence/);
  assert.match(receipt, /Event hash/);
  assert.match(receipt, /L1 anchor covering this event/);
  assert.match(receipt, /Fiber payment hash/);
  report.filtersAndAssetTotals = true;
  report.csvRows = csv.trim().split("\n").length - 1;
  report.formulaInjectionNeutralized = true;
  report.receiptIncludesProtocolReferences = true;
  report.pass = true;
} catch (error) { report.error = error.stack; process.exitCode = 1; }
finally { if (browser) await browser.close(); fs.writeFileSync("fixtures/seller_book_browser.json", JSON.stringify(report, null, 2) + "\n"); console.log(JSON.stringify(report)); }
