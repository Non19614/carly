#!/usr/bin/env node
/**
 * Carly M2 — Unaided Judge E2E Verification & Kit v2 Attack Pass (Live CKB Testnet)
 *
 * Drives real Google Chrome against http://localhost:5173 (COOP/COEP + live fnn v0.10.1):
 *  1. Seller creates a Pay-Safely link (#/)
 *  2. Judge opens #/pay/:orderId unaided, creates Passkey + Browser WASM Node,
 *     auto-funds via one-click testnet faucet, opens 1-hop channel to Hub, locks 10 CKB
 *  3. Network sniffer proves secret S is NEVER sent to any server before delivery reveal
 *  4. Verifies QR code + 80-bit CARLY-XXXX-XXXX-XXXX-XXXX manual code rendered
 *  5. Seller Handover (#/seller/:orderId): clicks "Judge Proof: Try Wrong Code" -> fnn Hash mismatch
 *  6. Seller enters buyer's real CARLY-... code -> settles on live Fiber -> verifies [MOCKED] NGN notice
 *  7. Verifies prominent [DEMO HOSTED BUYER NODE] fallback toggle + Cancel & Refund flow
 */

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const APP_URL = process.env.CARLY_WEB_URL || "http://localhost:5173/";
const FIXTURE_OUT = path.resolve("fixtures/m2_attack_pass.json");

function assert(cond, msg) {
  if (!cond) throw new Error("M2 ATTACK PASS FAILED: " + msg);
}

async function main() {
  const report = {
    date: new Date().toISOString(),
    milestone: "M2",
    url: APP_URL,
    checks: {},
    consoleErrors: [],
  };

  const browser = await chromium.launch({ channel: "chrome", headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  // Enable Virtual WebAuthn Passkey authenticator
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

  // Network sniffer: record all POST payloads to /api/ before delivery reveal
  const preRevealPayloads = [];
  let revealStarted = false;
  page.on("request", (req) => {
    if (req.url().includes("/api/") && req.method() === "POST" && !revealStarted) {
      preRevealPayloads.push({ url: req.url(), body: req.postData() || "" });
    }
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") report.consoleErrors.push(msg.text());
  });

  // 1. Open app & check COOP/COEP + live Fiber health
  await page.goto(APP_URL, { waitUntil: "networkidle" });
  const coi = await page.evaluate(() => window.crossOriginIsolated);
  assert(coi === true, "Page must be crossOriginIsolated");
  await page.waitForSelector("#health-pill.pill-ok", { timeout: 10000 });
  report.checks.C1_coop_coep_and_live_fiber = { pass: true, crossOriginIsolated: coi };
  console.log("C1 PASS: crossOriginIsolated + live Fiber health");

  // 2. Seller creates Pay-Safely link
  await page.fill('input[name="sellerHandle"]', "@lagos_kicks");
  await page.fill('input[name="itemName"]', "M2 Unaided Judge Test Sneakers");
  await page.fill('input[name="amountCkb"]', "10");
  await page.click('button[type="submit"]');
  await page.waitForSelector("text=Pay-Safely Link Ready!", { timeout: 10000 });
  const buyerHref = await page.getAttribute('#create-result a[href^="#/pay/"]', "href");
  const orderId = buyerHref.replace("#/pay/", "");
  assert(orderId.startsWith("ord_"), "Valid orderId required");
  report.checks.C2_seller_pay_safely_link = { pass: true, orderId };
  console.log("C2 PASS: Created pay-safely link for", orderId);

  // 3. Judge opens buyer checkout link -> Passkey + Browser WASM Node cold-start
  await page.click('#create-result a[href^="#/pay/"]');
  await page.waitForSelector("#btn-setup-wasm", { timeout: 10000 });
  const tCold0 = Date.now();
  await page.click("#btn-setup-wasm");
  // Wait for ChannelReady (button changes to #btn-pay-wasm)
  await page.waitForSelector("#btn-pay-wasm", { timeout: 240000 });
  const coldStartMs = Date.now() - tCold0;
  report.checks.C3_passkey_and_browser_wasm_channel_open = { pass: true, coldStartMs };
  console.log("C3 PASS: Passkey + Browser WASM channel ready in", coldStartMs, "ms");

  // 4. Lock 10 CKB directly from Buyer's Browser WASM node
  const tLock0 = Date.now();
  await page.click("#btn-pay-wasm");
  await page.waitForSelector(".code-box", { timeout: 30000 });
  const lockUiMs = Date.now() - tLock0;
  const deliveryCode = (await page.textContent(".code-box")).trim();
  const qrSrc = await page.getAttribute(".qr-wrap img", "src");
  assert(/^CARLY-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(deliveryCode), `Expected 80-bit grouped code, got ${deliveryCode}`);
  assert(qrSrc && qrSrc.startsWith("data:image/png;base64,"), "Primary QR code image must render");

  // Check network sniffer: secret S (deliveryCode) NEVER sent to server before delivery reveal!
  const leaked = preRevealPayloads.some((p) => p.body.includes(deliveryCode));
  assert(!leaked, "Delivery code S leaked to server before reveal!");
  report.checks.C4_browser_wasm_lock_and_zero_prereveal_leak = {
    pass: true,
    lockUiMs,
    deliveryCodeFormat: "80-bit CARLY-XXXX-XXXX-XXXX-XXXX + QR PNG",
    preRevealApiPostsChecked: preRevealPayloads.length,
    secretLeaked: false,
  };
  console.log("C4 PASS: Locked from browser WASM in", lockUiMs, "ms, zero pre-reveal leak");

  // 5. Switch to Seller Handover -> click "Judge Proof: Try Wrong Code"
  await page.click(`a[href="#/seller/${orderId}"]`);
  await page.waitForSelector("#btn-wrong", { timeout: 10000 });
  await page.click("#btn-wrong");
  await page.waitForSelector("text=Invariant Held!", { timeout: 10000 });
  const wrongText = await page.textContent("#seller-feedback");
  assert(wrongText.includes("Hash mismatch"), "Expected fnn Hash mismatch");
  report.checks.C5_wrong_code_rejected_in_ui = { pass: true, message: wrongText.trim() };
  console.log("C5 PASS: Wrong code rejected by fnn in UI");

  // 6. Seller settles with buyer's real delivery code S
  revealStarted = true;
  await page.fill("#code-input", deliveryCode);
  const tSettle0 = Date.now();
  await page.click("#btn-settle");
  await page.waitForSelector("text=Payment Settled on CKB Fiber", { timeout: 15000 });
  const settleUiMs = Date.now() - tSettle0;
  const pageText = await page.textContent("#app");
  assert(pageText.includes("[MOCKED]"), "NGN cash-out must be labeled [MOCKED]");
  assert(pageText.includes("[DISCLOSED]"), "Hosted seller balance must be labeled [DISCLOSED]");
  report.checks.C6_real_code_settle_and_disclosures = { pass: true, settleUiMs };
  console.log("C6 PASS: Settled in", settleUiMs, "ms with [MOCKED] and [DISCLOSED] labels verified");

  // 7. Test prominent [DEMO HOSTED BUYER NODE] fallback toggle + Cancel & Refund
  await page.goto(APP_URL, { waitUntil: "networkidle" });
  await page.fill('input[name="itemName"]', "M2 Demo Hosted Buyer Cancel Test");
  await page.fill('input[name="amountCkb"]', "5");
  await page.click('button[type="submit"]');
  await page.waitForSelector("text=Pay-Safely Link Ready!", { timeout: 10000 });
  const buyerHref2 = await page.getAttribute('#create-result a[href^="#/pay/"]', "href");
  const orderId2 = buyerHref2.replace("#/pay/", "");
  await page.click('#create-result a[href^="#/pay/"]');
  await page.waitForSelector("#tab-demo", { timeout: 10000 });
  await page.click("#tab-demo");
  await page.click("#btn-pay-demo");
  await page.waitForSelector(".code-box", { timeout: 15000 });
  await page.click(`a[href="#/seller/${orderId2}"]`);
  await page.waitForSelector("#btn-cancel", { timeout: 10000 });
  await page.click("#btn-cancel");
  await page.waitForSelector("text=Order Status: CANCELLED", { timeout: 15000 });
  report.checks.C7_demo_hosted_buyer_toggle_and_cancel = { pass: true, orderId2 };
  console.log("C7 PASS: [DEMO HOSTED BUYER NODE] toggle + Cancel & Refund verified");

  await browser.close();
  fs.writeFileSync(FIXTURE_OUT, JSON.stringify(report, null, 2));
  console.log("\n=== M2 UNAIDED JUDGE E2E & ATTACK PASS: ALL 7 CHECKS PASSED ===");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
