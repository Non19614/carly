#!/usr/bin/env node
/**
 * Carly Phase 2 — Reproducible 3-Role Independent-Wallet E2E Verification Suite
 *
 * Roles (3 completely isolated Playwright browser contexts — zero shared storage):
 *   1. Seller Browser Context (creates link, checks LOCKED, dispatches S1, withdraws L1)
 *   2. Buyer Browser Context (genuine independent @nervosnetwork/fiber-js@0.10.1 WASM node,
 *      opens its own 500 CKB 1-hop Fiber channel to local fnn v0.10.1 Hub; NO hosted demo wallet)
 *   3. Dispatch Rider Browser Context (doorstep settle-by-code, NO sellerToken)
 *
 * Scenarios:
 *   A — Successful delivery (100 CKB, 10 deposit + 90 goods, 0.5% fee = 0.45 CKB, L1 withdrawal + /verify)
 *   B — Rejected delivery (50 CKB, 5 deposit settled on dispatch, 45 goods cancelled/refunded, 0% fee)
 *   C — Seller never dispatches (40 CKB, 4 deposit + 36 goods both refunded pre-dispatch, 0% fee)
 *   D — Incorrect, cancelled, expired, and duplicate release rejection on real fnn
 *   E — Hub connectivity interruption mid-hold (safe 503 failure, zero false handover, recovery + settle)
 *   F — Stablecoin test TUSD (xUDT) full lifecycle (lock, dispatch, settle, 0.5% fee, L1 withdrawal, + refund)
 *
 * Prerequisites:
 *   - Local fnn v0.10.1 Hub running on 127.0.0.1:8237 (WS 127.0.0.1:8238)
 *   - Local fnn v0.10.1 Buyer node running on 127.0.0.1:8227 (with ChannelReady test TUSD channel for Scenario F)
 *   - Funded testnet payout float in nodes/payout-float.key
 *   - Built frontend (`npm run build`)
 */

import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { ccc } from "@ckb-ccc/core";
import { FiberClient } from "../packages/escrow-core/fiber-client.mjs";
import { TEST_TUSD_UDT_SCRIPT } from "../packages/escrow-core/constants.mjs";
import { generateDeliverySecret } from "../packages/escrow-core/crypto.mjs";

const HUB_RPC_DIRECT = "http://127.0.0.1:8237";
const BUYER_TUSD_RPC = "http://127.0.0.1:8227";
const PROXY_PORT = 4297;
const APP_PORT = 4210;
const BASE_URL = `http://127.0.0.1:${APP_PORT}`;
const FIXTURE_OUT = path.resolve("fixtures/phase2_independent_e2e.json");

function assert(cond, msg) {
  if (!cond) throw new Error(`PHASE 2 ASSERTION FAILED: ${msg}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function apiReq(method, route, body = null, headers = {}) {
  const res = await fetch(`${BASE_URL}${route}`, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 429 && res.headers.get("retry-after")) {
    await sleep(Math.min(60000, Number(res.headers.get("retry-after")) * 1000 + 50));
    return apiReq(method, route, body, headers);
  }
  return { status: res.status, json };
}

/**
 * Controllable HTTP proxy in front of local fnn Hub RPC (127.0.0.1:8237).
 * Allows Scenario E to simulate a genuine Hub outage mid-hold and clean recovery
 * without killing or corrupting the operator's persistent fnn Hub process.
 */
function startControllableHubProxy() {
  let online = true;
  const proxy = http.createServer(async (req, res) => {
    if (!online) {
      res.writeHead(502, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Simulated Hub outage" }));
    }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    try {
      const upstream = await fetch(HUB_RPC_DIRECT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: Buffer.concat(chunks),
      });
      const text = await upstream.text();
      res.writeHead(upstream.status, { "Content-Type": "application/json" });
      res.end(text);
    } catch (err) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: err.message }));
    }
  });
  return new Promise((resolve) => {
    proxy.listen(PROXY_PORT, "127.0.0.1", () => {
      resolve({
        setOnline: (v) => { online = v; },
        close: () => new Promise((r) => proxy.close(r)),
      });
    });
  });
}

async function waitForTxOnChain(client, txHash, timeoutMs = 90_000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const res = await client.getTransaction(txHash);
      if (res?.status === "committed") return { status: "committed", tx: res.transaction, waitedMs: Date.now() - t0 };
      if (res?.status === "pending" || res?.status === "proposed") {
        // Keep waiting for committed
      }
    } catch {}
    await sleep(3000);
  }
  const final = await client.getTransaction(txHash).catch(() => null);
  return { status: final?.status || "unknown", tx: final?.transaction || null, waitedMs: Date.now() - t0 };
}

async function getBrowserWasmBalanceCkb(buyerPage) {
  // Read live browser WASM channel balance via UI or injected check
  const text = await buyerPage.evaluate(async () => {
    const el = document.querySelector("#active-wallet-badge");
    return el ? el.textContent : "";
  });
  return text;
}

async function createOrderAsSeller(sellerPage, { itemName, amount, deposit, asset = "CKB" }) {
  if (sellerPage.url().endsWith("/#/create")) {
    await sellerPage.goto(`${BASE_URL}/#/`, { waitUntil: "networkidle" });
  }
  await sellerPage.goto(`${BASE_URL}/#/create`, { waitUntil: "networkidle" });
  await sellerPage.waitForSelector('input[name="sellerHandle"]', { timeout: 15_000 });
  await sellerPage.waitForFunction(() => document.querySelector("#seller-id-label")?.textContent?.length === 32);
  await sellerPage.fill('input[name="sellerHandle"]', "@lagos_kicks_e2e");
  await sellerPage.fill('input[name="itemName"]', itemName);
  await sellerPage.getByText("More options", { exact: true }).click();
  await sellerPage.selectOption('#create-asset', asset);
  await sellerPage.fill('#create-amount', String(amount));
  await sellerPage.fill('#create-dispatch-cost', String(deposit));
  await sellerPage.click('button[type="submit"]');
  try { await sellerPage.waitForSelector('a[href^="#/pay/ord_"]', { timeout: 15_000 }); }
  catch (err) { throw new Error(err.message + "\n" + await sellerPage.locator("body").innerText()); }

  const payHref = await sellerPage.getAttribute('a[href^="#/pay/ord_"]', "href");
  const orderId = payHref.replace("#/pay/", "").trim();
  const sellerToken = await sellerPage.evaluate((id) => localStorage.getItem(`carly_seller_token_${id}`), orderId);
  const s1Hex = await sellerPage.evaluate((id) => localStorage.getItem(`carly_seller_s1_${id}`), orderId);
  return { orderId, sellerToken, s1Hex };
}

async function lockOrderWithBrowserWasm(buyerPage, orderId, isFirstOrder = false) {
  await buyerPage.goto(`${BASE_URL}/#/pay/${orderId}`, { waitUntil: "networkidle" });

  if (isFirstOrder) {
    // Verify demo hosted buyer is NOT available (single-node local mode -> forced own browser WASM wallet)
    await buyerPage.waitForSelector("#btn-setup-wasm, #btn-pay-wasm", { timeout: 20_000 });
    const hasSetup = await buyerPage.locator("#btn-setup-wasm").count();
    if (hasSetup > 0) {
      console.log("[Buyer WASM] Booting genuine browser Fiber WASM node & opening 500 CKB channel to local Hub...");
      await buyerPage.click("#btn-setup-wasm");
      // Wait up to 4 minutes for faucet + 4 CKB testnet blocks -> ChannelReady -> #btn-pay-wasm visible
      await buyerPage.waitForSelector("#btn-pay-wasm", { timeout: 240_000 });
      console.log("[Buyer WASM] Own browser Fiber WASM channel is ChannelReady!");
    }
  } else {
    await buyerPage.waitForSelector("#btn-pay-wasm", { timeout: 30_000 });
  }

  await buyerPage.click("#btn-pay-wasm");
  try { await buyerPage.waitForSelector(".code-box", { timeout: 30_000 }); }
  catch (error) { throw new Error(error.message + "\nPayment status: " + await buyerPage.locator("#pay-status").innerText().catch(() => "Unavailable")); }
  const deliveryCode = (await buyerPage.textContent(".code-box")).trim();
  const buyerToken = await buyerPage.evaluate((id) => localStorage.getItem(`carly_buyer_token_${id}`), orderId);
  return { deliveryCode, buyerToken };
}

async function main() {
  const startedAt = new Date().toISOString();
  const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "carly-phase2-"));
  const hubClient = new FiberClient(HUB_RPC_DIRECT);
  const tusdBuyerClient = new FiberClient(BUYER_TUSD_RPC);
  const ckbClient = new ccc.ClientPublicTestnet();

  const hubInfo = await hubClient.nodeInfo();
  console.log(`[Phase 2] Connected to local fnn Hub v${hubInfo.version}`);

  const proxy = await startControllableHubProxy();
  const serverProc = spawn(process.execPath, ["server/index.mjs"], {
    env: {
      ...process.env,
      PORT: String(APP_PORT),
      CARLY_BIND_HOST: "127.0.0.1",
      CARLY_DATA_DIR: tmpDataDir,
      CARLY_SELLER_FIBER_RPC: `http://127.0.0.1:${PROXY_PORT}`,
      CARLY_DEMO_BUYER_FIBER_RPC: "", // DISABLED so Scenarios A-E strictly use genuine browser WASM!
      CARLY_LOCAL_WS_PORT: "8238",
      CARLY_PAYOUT_KEY_PATH: "nodes/payout-float.key",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  // Wait for API ready
  let health = null;
  for (let i = 0; i < 30; i++) {
    try {
      const r = await apiReq("GET", "/api/health");
      if (r.status === 200 && r.json.hubOnline) {
        health = r.json;
        break;
      }
    } catch {}
    await sleep(400);
  }
  assert(health && health.hubOnline && health.demoHostedBuyerAvailable === false, "API failed to start in strict independent-wallet mode");

  const recipKey = "0x" + fs.readFileSync("nodes/demo-seller-recipient.key", "utf8").trim();
  const externalSellerAddr = await new ccc.SignerCkbPrivateKey(ckbClient, recipKey).getRecommendedAddress();

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  // 3 strictly isolated browser contexts (Seller, Buyer, Rider)
  const sellerCtx = await browser.newContext();
  const buyerCtx = await browser.newContext();
  const riderCtx = await browser.newContext();

  // Virtual WebAuthn authenticator on Buyer context so Passkey succeeds cleanly
  const buyerPage = await buyerCtx.newPage();
  const cdp = await buyerCtx.newCDPSession(buyerPage);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true },
  });
  const sellerPage = await sellerCtx.newPage();
  sellerPage.on("dialog", (dialog) => dialog.accept("independent e2e seller backup passphrase"));
  const riderPage = await riderCtx.newPage();

  const evidence = {
    startedAt,
    network: "ckb-testnet",
    fiberVersion: hubInfo.version,
    architectureDisclosure:
      "Buyer uses genuine independently controlled @nervosnetwork/fiber-js@0.10.1 WASM node in isolated Chromium context for Scenarios A–E (no hosted demo buyer). Seller settled balances are hosted on Carly Hub until withdrawn on CKB Testnet L1 from prefunded float [DISCLOSED]. Scenario F uses independent local fnn v0.10.1 buyer node for test TUSD xUDT (browser WASM currently opens native CKB channels only).",
    externalSellerAddr,
    scenarios: {},
  };

  try {
    // =========================================================================
    // SCENARIO A — Successful Delivery (100 CKB: 10 deposit + 90 goods, 0.5% fee = 0.45 CKB)
    // =========================================================================
    console.log("\n=== SCENARIO A: Successful Delivery (Independent Browser WASM Buyer) ===");
    const tA0 = Date.now();
    const ordA = await createOrderAsSeller(sellerPage, {
      itemName: "Nike Air Force 1 — Size 43 (Scenario A)",
      amount: 100,
      deposit: 10,
      asset: "CKB",
    });
    const buyA = await lockOrderWithBrowserWasm(buyerPage, ordA.orderId, true);

    // Seller confirms LOCKED & dispatches parcel (reveals S1 -> 10 CKB deposit settles)
    await sellerPage.goto(`${BASE_URL}/#/seller/${ordA.orderId}#st=${ordA.sellerToken}`, { waitUntil: "networkidle" });
    await sellerPage.waitForSelector("#btn-dispatch", { timeout: 15_000 });
    await sellerPage.click("#btn-dispatch");
    await sellerPage.waitForFunction(
      () => document.body.innerText.includes("DISPATCHED"),
      { timeout: 15_000 }
    );

    // Rider (separate context 3, NO sellerToken!) verifies live state & completes settlement
    await riderPage.goto(`${BASE_URL}/#/seller/${ordA.orderId}`, { waitUntil: "networkidle" });
    await riderPage.fill("#code-input", buyA.deliveryCode);
    // Must NOT show handover authorized yet — must show awaiting settle warning!
    await riderPage.waitForSelector("#code-valid-awaiting-settle-banner", { timeout: 15_000 });
    const preSettleText = await riderPage.textContent("#code-valid-awaiting-settle-banner");
    assert(preSettleText.includes("do NOT hand over"), "Rider UI must warn not to hand over before settlement");

    await riderPage.click("#btn-settle");
    await riderPage.waitForSelector("#handover-authorized-banner", { timeout: 20_000 });
    const authText = await riderPage.textContent("#handover-authorized-banner");
    assert(authText.includes("SAFE TO HAND OVER PARCEL"), "Rider UI must authorize handover only after settlement");

    // Seller reloads, sees 0.45 CKB fee, withdraws net CKB to external ckt1 address
    await sellerPage.goto(`${BASE_URL}/#/seller/${ordA.orderId}#st=${ordA.sellerToken}`, { waitUntil: "networkidle" });
    await sellerPage.waitForSelector("#withdraw-addr-input", { timeout: 15_000 });
    await sellerPage.fill("#withdraw-addr-input", externalSellerAddr);
    await sellerPage.click("#btn-withdraw-ckb");
    await sellerPage.waitForSelector("#payout-result-box", { timeout: 30_000 });

    const ordAState = (await apiReq("GET", `/api/orders/${ordA.orderId}`, null, { "X-Carly-Seller-Token": ordA.sellerToken })).json;
    const txAConfirm = await waitForTxOnChain(ckbClient, ordAState.payout.txHash);

    // Public /verify check
    await riderPage.goto(`${BASE_URL}/#/verify`, { waitUntil: "networkidle" });
    await riderPage.waitForSelector("#verify-result", { timeout: 15_000 });
    const verifyText = await riderPage.textContent("#verify-result");
    assert(verifyText.includes("CHAIN MATCH"), "/verify must report CHAIN MATCH");

    evidence.scenarios.A_successful_delivery = {
      pass: true,
      orderId: ordA.orderId,
      asset: "CKB",
      buyerWalletMode: "INDEPENDENT_BROWSER_WASM",
      usedMockOrFallback: false,
      goodsAmount: 90,
      dispatchDeposit: 10,
      paymentHashGoods: ordAState.order.paymentHash,
      paymentHashDeposit: ordAState.order.depositPaymentHash,
      fiberInvoiceStateGoods: (await hubClient.getInvoice(ordAState.order.paymentHash)).status,
      fiberInvoiceStateDeposit: (await hubClient.getInvoice(ordAState.order.depositPaymentHash)).status,
      platformFeeCkb: ordAState.order.platformFeeDisplay,
      netWithdrawalCkb: ordAState.payout.netAmountCkb,
      withdrawalTxHash: ordAState.payout.txHash,
      withdrawalTxStatus: txAConfirm.status,
      verifyChainMatch: true,
      elapsedMs: Date.now() - tA0,
    };
    console.log("PASS Scenario A:", JSON.stringify(evidence.scenarios.A_successful_delivery));

    // =========================================================================
    // SCENARIO B — Rejected Delivery (50 CKB: 5 deposit settled, 45 goods refunded, 0% fee)
    // =========================================================================
    console.log("\n=== SCENARIO B: Rejected Delivery (Independent Browser WASM Buyer) ===");
    const tB0 = Date.now();
    const ordB = await createOrderAsSeller(sellerPage, {
      itemName: "Wrong-Size Jacket (Scenario B)",
      amount: 50,
      deposit: 5,
      asset: "CKB",
    });
    const buyB = await lockOrderWithBrowserWasm(buyerPage, ordB.orderId, false);

    // Seller dispatches (5 CKB deposit settles)
    await sellerPage.goto(`${BASE_URL}/#/seller/${ordB.orderId}#st=${ordB.sellerToken}`, { waitUntil: "networkidle" });
    await sellerPage.waitForSelector("#btn-dispatch", { timeout: 15_000 });
    await sellerPage.click("#btn-dispatch");
    await sellerPage.waitForFunction(() => document.body.innerText.includes("DISPATCHED"), { timeout: 15_000 });

    // Buyer rejects item & withholds S2 -> Seller cancels goods hold (45 CKB returns to buyer)
    await sellerPage.click("#btn-cancel");
    await sellerPage.waitForFunction(() => document.body.innerText.includes("REFUNDED"), { timeout: 15_000 });

    const ordBState = (await apiReq("GET", `/api/orders/${ordB.orderId}`)).json.order;
    assert(ordBState.status === "CANCELLED" && ordBState.depositStatus === "SETTLED" && ordBState.platformFeeDisplay === 0, "Scenario B invariants failed");

    evidence.scenarios.B_rejected_delivery = {
      pass: true,
      orderId: ordB.orderId,
      asset: "CKB",
      buyerWalletMode: "INDEPENDENT_BROWSER_WASM",
      usedMockOrFallback: false,
      goodsAmount: 45,
      dispatchDeposit: 5,
      paymentHashGoods: ordBState.paymentHash,
      paymentHashDeposit: ordBState.depositPaymentHash,
      fiberInvoiceStateGoods: (await hubClient.getInvoice(ordBState.paymentHash)).status,
      fiberInvoiceStateDeposit: (await hubClient.getInvoice(ordBState.depositPaymentHash)).status,
      platformFeeCkb: ordBState.platformFeeDisplay,
      outcome: "Goods hold refunded to buyer; dispatch deposit retained by seller per disclosed policy; 0% goods fee.",
      elapsedMs: Date.now() - tB0,
    };
    console.log("PASS Scenario B:", JSON.stringify(evidence.scenarios.B_rejected_delivery));

    // =========================================================================
    // SCENARIO C — Seller Never Dispatches (40 CKB: 4 deposit + 36 goods BOTH refunded, 0% fee)
    // =========================================================================
    console.log("\n=== SCENARIO C: Seller Never Dispatches (Pre-Dispatch Buyer Cancel) ===");
    const tC0 = Date.now();
    const ordC = await createOrderAsSeller(sellerPage, {
      itemName: "Undispatched Watch (Scenario C)",
      amount: 40,
      deposit: 4,
      asset: "CKB",
    });
    await lockOrderWithBrowserWasm(buyerPage, ordC.orderId, false);

    // Seller never dispatches -> Buyer clicks "Cancel before dispatch"
    await buyerPage.waitForSelector("#btn-pre-cancel", { timeout: 15_000 });
    await buyerPage.click("#btn-pre-cancel");
    await buyerPage.waitForFunction(() => document.body.innerText.includes("Order cancelled"), { timeout: 15_000 });

    const ordCState = (await apiReq("GET", `/api/orders/${ordC.orderId}`)).json.order;
    assert(ordCState.status === "CANCELLED" && ordCState.depositStatus === "CANCELLED" && ordCState.platformFeeDisplay === 0, "Scenario C invariants failed");

    evidence.scenarios.C_seller_never_dispatches = {
      pass: true,
      orderId: ordC.orderId,
      asset: "CKB",
      buyerWalletMode: "INDEPENDENT_BROWSER_WASM",
      usedMockOrFallback: false,
      goodsAmount: 36,
      dispatchDeposit: 4,
      paymentHashGoods: ordCState.paymentHash,
      paymentHashDeposit: ordCState.depositPaymentHash,
      fiberInvoiceStateGoods: (await hubClient.getInvoice(ordCState.paymentHash)).status,
      fiberInvoiceStateDeposit: (await hubClient.getInvoice(ordCState.depositPaymentHash)).status,
      platformFeeCkb: ordCState.platformFeeDisplay,
      outcome: "Both dispatch deposit (4 CKB) and goods hold (36 CKB) cancelled & refunded to buyer; 0% fee.",
      elapsedMs: Date.now() - tC0,
    };
    console.log("PASS Scenario C:", JSON.stringify(evidence.scenarios.C_seller_never_dispatches));

    // =========================================================================
    // SCENARIO D — Incorrect, Cancelled, Expired, and Duplicate Release
    // =========================================================================
    console.log("\n=== SCENARIO D: Wrong Code, Cancelled, Expired & Duplicate Release ===");
    const tD0 = Date.now();
    const ordD = await createOrderAsSeller(sellerPage, {
      itemName: "Security Check Item (Scenario D)",
      amount: 30,
      deposit: 0,
      asset: "CKB",
    });
    const buyD = await lockOrderWithBrowserWasm(buyerPage, ordD.orderId, false);

    // D1: Wrong code rejected by real fnn (-32000 Hash mismatch)
    const fakeSec = generateDeliverySecret();
    const wrongRes = await apiReq("POST", `/api/orders/${ordD.orderId}/settle`, { deliveryCode: fakeSec.deliveryCode });
    assert(wrongRes.status === 422 && wrongRes.json.error === "Hash mismatch", "Wrong code must be rejected by fnn");

    // D2: Cancelled order (ordB) with real S2 cannot authorize handover
    const vhCancelled = await apiReq("POST", `/api/orders/${ordB.orderId}/verify-handover`, { codeMatchedLocally: true });
    assert(vhCancelled.json.handoverAuthorized === false && vhCancelled.json.payable === false && vhCancelled.json.fiberStatus === "Cancelled", "Cancelled order must block handover");

    // D3: Expired invoice (2s unpaid checkout expiry on real fnn) cannot authorize handover
    const expOrd = (await apiReq("POST", "/api/orders", {
      sellerHandle: "@lagos_kicks_e2e",
      itemName: "Expired Checkout Test",
      amountCkb: 10,
      depositCkb: 0,
      checkoutExpirySecs: 2,
    })).json.order;
    const expSec = generateDeliverySecret();
    await apiReq("POST", `/api/orders/${expOrd.id}/invoice`, { paymentHash: expSec.paymentHashHex });
    await sleep(3200);
    const vhExpired = await apiReq("POST", `/api/orders/${expOrd.id}/verify-handover`, { codeMatchedLocally: true });
    assert(vhExpired.json.handoverAuthorized === false && vhExpired.json.payable === false && vhExpired.json.fiberStatus === "Expired", `Expected Expired, got ${JSON.stringify(vhExpired.json)}`);

    // D4: Settle ordD cleanly, then attempt duplicate release -> rejected by fnn
    const settleD = await apiReq("POST", `/api/orders/${ordD.orderId}/settle`, { deliveryCode: buyD.deliveryCode });
    assert(settleD.status === 200 && settleD.json.order.status === "SETTLED", "Scenario D valid settle failed");
    const dupD = await apiReq("POST", `/api/orders/${ordD.orderId}/settle`, { deliveryCode: buyD.deliveryCode });
    assert(dupD.status === 422 && String(dupD.json.error).includes("already paid"), "Duplicate settle must be rejected by fnn");

    evidence.scenarios.D_incorrect_expired_duplicate_release = {
      pass: true,
      orderId: ordD.orderId,
      expiredOrderId: expOrd.id,
      asset: "CKB",
      buyerWalletMode: "INDEPENDENT_BROWSER_WASM",
      usedMockOrFallback: false,
      wrongCodeResult: { status: wrongRes.status, fiberCode: wrongRes.json.fiberCode, error: wrongRes.json.error },
      cancelledHandoverResult: { fiberStatus: vhCancelled.json.fiberStatus, handoverAuthorized: vhCancelled.json.handoverAuthorized },
      expiredHandoverResult: { fiberStatus: vhExpired.json.fiberStatus, handoverAuthorized: vhExpired.json.handoverAuthorized },
      duplicateSettleResult: { status: dupD.status, fiberCode: dupD.json.fiberCode, error: dupD.json.error },
      heldTlcExpiryNote: "Held 1-hop TLC auto-expiry (160m protocol floor) is separately verified 30/30 in fixtures/pillar3/one_hop_capped_expire_30.json.",
      elapsedMs: Date.now() - tD0,
    };
    console.log("PASS Scenario D:", JSON.stringify(evidence.scenarios.D_incorrect_expired_duplicate_release));

    // =========================================================================
    // SCENARIO E — Hub Interruption Mid-Hold (Safe Failure -> Recovery -> Settle)
    // =========================================================================
    console.log("\n=== SCENARIO E: Hub Interruption Mid-Hold & Recovery ===");
    const tE0 = Date.now();
    const ordE = await createOrderAsSeller(sellerPage, {
      itemName: "Outage Recovery Item (Scenario E)",
      amount: 25,
      deposit: 0,
      asset: "CKB",
    });
    const buyE = await lockOrderWithBrowserWasm(buyerPage, ordE.orderId, false);

    // Cut Hub connectivity mid-hold
    proxy.setOnline(false);
    // Eligibility is cached briefly. Expire that cache before asserting live outage detection.
    await sleep(3100);
    const vhDown = await apiReq("POST", `/api/orders/${ordE.orderId}/verify-handover`, { codeMatchedLocally: true });
    assert(vhDown.status === 503, `Expected 503 during Hub outage, got ${vhDown.status}`);

    // Restore Hub connectivity -> verify payment recovers as Received & settles cleanly
    proxy.setOnline(true);
    const vhUp = await apiReq("POST", `/api/orders/${ordE.orderId}/verify-handover`, { codeMatchedLocally: true });
    assert(vhUp.status === 200 && vhUp.json.payable === true && vhUp.json.fiberStatus === "Received", "Hold did not recover cleanly");
    const settleE = await apiReq("POST", `/api/orders/${ordE.orderId}/settle`, { deliveryCode: buyE.deliveryCode });
    assert(settleE.status === 200 && settleE.json.order.status === "SETTLED", "Post-recovery settle failed");

    evidence.scenarios.E_hub_interruption = {
      pass: true,
      orderId: ordE.orderId,
      asset: "CKB",
      buyerWalletMode: "INDEPENDENT_BROWSER_WASM",
      usedMockOrFallback: false,
      duringOutage: { httpStatus: vhDown.status, error: vhDown.json.error, handoverAuthorized: false },
      afterRecovery: { fiberStatus: vhUp.json.fiberStatus, settledStatus: settleE.json.order.status, platformFeeCkb: settleE.json.order.platformFeeDisplay },
      elapsedMs: Date.now() - tE0,
    };
    console.log("PASS Scenario E:", JSON.stringify(evidence.scenarios.E_hub_interruption));

    // =========================================================================
    // SCENARIO F — Stablecoin Lifecycle (test TUSD xUDT: Settle + Fee + L1 Withdrawal + Refund)
    // =========================================================================
    console.log("\n=== SCENARIO F: Stablecoin test TUSD (xUDT) Full Lifecycle ===");
    const tF0 = Date.now();
    const getTusdLocalBal = async () => {
      const chs = await tusdBuyerClient.listChannels();
      const ch = chs.find((c) => c.state?.state_name === "ChannelReady" && c.funding_udt_type_script);
      return ch ? Number(BigInt(ch.local_balance || "0")) / 1e6 : null;
    };
    const tusdStartBal = await getTusdLocalBal();

    // F1: 50 test TUSD (5 deposit + 45 goods) -> Lock -> Dispatch -> Settle -> 0.225 fee -> 49.775 L1 withdrawal
    const s1F1 = crypto.randomBytes(32);
    const h1F1 = "0x" + crypto.createHash("sha256").update(s1F1).digest("hex");
    const cF1 = await apiReq("POST", "/api/orders", {
      sellerHandle: "@lagos_kicks_e2e",
      itemName: "Leather Bag — test TUSD (Scenario F1)",
      asset: "TUSD",
      amountTusd: 50,
      dispatchCost: 5,
      depositTusd: 5,
      depositPaymentHash: h1F1,
    });
    assert(cF1.status === 201, `F1 creation failed: ${JSON.stringify(cF1.json)}`);
    const ordF1 = cF1.json.order;
    const tokF1 = cF1.json.sellerToken;
    const secF1 = generateDeliverySecret({ orderId: ordF1.id, derivationVersion: 2 });
    const invF1 = (await apiReq("POST", `/api/orders/${ordF1.id}/invoice`, { paymentHash: secF1.paymentHashHex })).json.order;
    const cappedLimit = ordF1.deliveryWindowMs + 14_400_000;
    await tusdBuyerClient.sendPayment(invF1.depositInvoiceAddress, cappedLimit);
    await tusdBuyerClient.sendPayment(invF1.invoiceAddress, cappedLimit);
    for (let i = 0; i < 40; i++) {
      const st = (await apiReq("GET", `/api/orders/${ordF1.id}`)).json.order;
      if (st.status === "LOCKED" && st.depositStatus === "LOCKED") break;
      await sleep(1000);
    }
    const dispF1 = await apiReq("POST", `/api/orders/${ordF1.id}/dispatch`, { depositPreimage: "0x" + s1F1.toString("hex") }, { "X-Carly-Seller-Token": tokF1 });
    assert(dispF1.status === 200 && dispF1.json.order.depositStatus === "SETTLED", "F1 dispatch failed");
    const setF1 = await apiReq("POST", `/api/orders/${ordF1.id}/settle`, { deliveryCode: secF1.deliveryCode });
    assert(setF1.status === 200 && setF1.json.order.status === "SETTLED" && setF1.json.order.platformFeeDisplay === 0.225, "F1 settle/fee failed");
    const wdF1 = await apiReq("POST", `/api/orders/${ordF1.id}/withdraw`, { address: externalSellerAddr }, { "X-Carly-Seller-Token": tokF1 });
    assert(wdF1.status === 200 && wdF1.json.payout.netAmountDisplay === 49.775, `F1 withdraw failed: ${JSON.stringify(wdF1.json)}`);
    const txF1Confirm = await waitForTxOnChain(ckbClient, wdF1.json.payout.txHash);

    // F2: Separate unsuccessful order (30 test TUSD: 3 deposit + 27 goods) -> Lock -> Cancel before dispatch -> 0 fee
    const s1F2 = crypto.randomBytes(32);
    const h1F2 = "0x" + crypto.createHash("sha256").update(s1F2).digest("hex");
    const cF2 = await apiReq("POST", "/api/orders", {
      sellerHandle: "@lagos_kicks_e2e",
      itemName: "Cancelled Bag — test TUSD (Scenario F2)",
      asset: "TUSD",
      amountTusd: 30,
      dispatchCost: 3,
      depositTusd: 3,
      depositPaymentHash: h1F2,
    });
    assert(cF2.status === 201, `F2 creation failed: ${JSON.stringify(cF2.json)}`);
    const ordF2 = cF2.json.order;
    const secF2 = generateDeliverySecret({ orderId: ordF2.id, derivationVersion: 2 });
    const invF2Res = (await apiReq("POST", `/api/orders/${ordF2.id}/invoice`, { paymentHash: secF2.paymentHashHex })).json;
    await tusdBuyerClient.sendPayment(invF2Res.order.depositInvoiceAddress, cappedLimit);
    await tusdBuyerClient.sendPayment(invF2Res.order.invoiceAddress, cappedLimit);
    for (let i = 0; i < 40; i++) {
      const st = (await apiReq("GET", `/api/orders/${ordF2.id}`)).json.order;
      if (st.status === "LOCKED" && st.depositStatus === "LOCKED") break;
      await sleep(1000);
    }
    const cancelF2 = await apiReq("POST", `/api/orders/${ordF2.id}/cancel-pre-dispatch`, {}, { "X-Carly-Buyer-Token": invF2Res.buyerToken });
    assert(cancelF2.status === 200 && cancelF2.json.order.status === "CANCELLED" && cancelF2.json.order.depositStatus === "CANCELLED" && cancelF2.json.order.platformFeeDisplay === 0, "F2 refund failed");

    await sleep(500);
    const tusdEndBal = await getTusdLocalBal();

    evidence.scenarios.F_stablecoin_tusd_lifecycle = {
      pass: true,
      asset: "TUSD",
      buyerWalletMode: "INDEPENDENT_LOCAL_FNN_NODE_DISCLOSED",
      usedMockOrFallback: false,
      disclosure: "Uses real local fnn v0.10.1 buyer node (127.0.0.1:8227) with real test TUSD xUDT channel; browser WASM currently opens native CKB channels only.",
      startingBuyerTusdBalance: tusdStartBal,
      endingBuyerTusdBalance: tusdEndBal,
      settledOrder: {
        orderId: ordF1.id,
        goodsAmountTusd: 45,
        dispatchDepositTusd: 5,
        paymentHashGoods: setF1.json.order.paymentHash,
        paymentHashDeposit: setF1.json.order.depositPaymentHash,
        fiberInvoiceStateGoods: (await hubClient.getInvoice(setF1.json.order.paymentHash)).status,
        fiberInvoiceStateDeposit: (await hubClient.getInvoice(setF1.json.order.depositPaymentHash)).status,
        platformFeeTusd: setF1.json.order.platformFeeDisplay,
        netWithdrawalTusd: wdF1.json.payout.netAmountDisplay,
        withdrawalTxHash: wdF1.json.payout.txHash,
        withdrawalTxStatus: txF1Confirm.status,
      },
      refundedOrder: {
        orderId: ordF2.id,
        goodsAmountTusd: 27,
        dispatchDepositTusd: 3,
        paymentHashGoods: cancelF2.json.order.paymentHash,
        paymentHashDeposit: cancelF2.json.order.depositPaymentHash,
        fiberInvoiceStateGoods: (await hubClient.getInvoice(cancelF2.json.order.paymentHash)).status,
        fiberInvoiceStateDeposit: (await hubClient.getInvoice(cancelF2.json.order.depositPaymentHash)).status,
        platformFeeTusd: cancelF2.json.order.platformFeeDisplay,
      },
      elapsedMs: Date.now() - tF0,
    };
    console.log("PASS Scenario F:", JSON.stringify(evidence.scenarios.F_stablecoin_tusd_lifecycle));

    // Final financial reconciliation check across all scenarios!
    const reconciliation = (await apiReq("GET", "/api/reconciliation")).json;
    assert(reconciliation.healthy === true && reconciliation.anomalies.length === 0, `Reconciliation anomalies: ${JSON.stringify(reconciliation.anomalies)}`);
    evidence.finalReconciliation = reconciliation;
    evidence.finishedAt = new Date().toISOString();
    evidence.allPassed = true;

    fs.writeFileSync(FIXTURE_OUT, JSON.stringify(evidence, null, 2));
    console.log(`\nALL 6 SCENARIOS (A–F) PASSED! Evidence saved to ${FIXTURE_OUT}`);
  } catch (error) {
    evidence.allPassed = false;
    evidence.error = error.message;
    evidence.finishedAt = new Date().toISOString();
    fs.writeFileSync(FIXTURE_OUT, JSON.stringify(evidence, null, 2));
    throw error;
  } finally {
    await browser.close().catch(() => {});
    serverProc.kill("SIGTERM");
    proxy.close?.();
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("PHASE 2 E2E FAILED:", err);
  process.exit(1);
});
