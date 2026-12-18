import fs from "node:fs";
import { chromium } from "playwright";
const base = process.env.CARLY_WEB_URL || "http://127.0.0.1:4187";
const outPath = process.env.CARLY_COLDSTART_OUT || "fixtures/product_coldstart.json";
const direct = process.env.CARLY_DIRECT_TESTNET_RPC === "1";
const report = { recordedAt: new Date().toISOString(), base, mode: "REAL_PRODUCT_BROWSER_WASM_TESTNET", stages: [], rpcTimings: [] };
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  report.browserWarnings = [];
  report.rpcSamples = [];
  page.on("console", (message) => {
    const text = message.text();
    if (/fund|channel|error|failed/i.test(text)) report.browserWarnings.push(text.replace(/(?:0x)?[a-f0-9]{64}/gi, "[REDACTED_HASH_OR_SECRET]").slice(0, 2000));
  });
  page.on("requestfinished", async (request) => {
    if (!request.url().endsWith("/api/ckb-rpc") && !request.url().startsWith("https://testnet.ckbapp.dev/")) return;
    try {
      const response = await request.response();
      const payload = request.postDataJSON();
      const data = await response.json();
      if (payload.method === "send_transaction" && typeof data.result === "string") {
        report.fundingTransactionHash = data.result;
        report.broadcastObservedAt = new Date().toISOString();
      }
      if (payload.method === "get_transaction" && payload.params?.[0] === report.fundingTransactionHash && data.result?.tx_status?.status === "committed" && !report.commitObservedAt) {
        report.commitObservedAt = new Date().toISOString();
        report.commitBlockHash = data.result.tx_status.block_hash;
        report.commitBlockNumber = data.result.tx_status.block_number;
      }
      if (report.rpcSamples.filter((item) => item.method === payload.method).length < 3 && ["get_transaction", "get_header", "get_cells"].includes(payload.method)) report.rpcSamples.push({ method: payload.method, params: payload.params, result: payload.method === "get_cells" ? { objects: data.result?.objects?.length, lastCursor: data.result?.last_cursor } : payload.method === "get_transaction" ? { status: data.result?.tx_status, cycles: data.result?.cycles, transactionType: typeof data.result?.transaction } : { hash: data.result?.hash, number: data.result?.number }, error: data.error });
      const bucket = report.rpcTimings.find((item) => item.method === payload.method);
      const elapsedMs = request.timing().responseEnd;
      if (bucket) { bucket.nullResults += data.result === null ? 1 : 0; bucket.count++; bucket.totalMs += elapsedMs; if (data.error) bucket.errors.push(data.error.message); }
      else report.rpcTimings.push({ method: payload.method, count: 1, nullResults: data.result === null ? 1 : 0, totalMs: elapsedMs, errors: data.error ? [data.error.message] : [] });
    } catch {}
  });
  const result = await fetch(`${base}/api/orders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sellerHandle: "@coldstart", itemName: "Cold start benchmark", amountCkb: 5, dispatchCost: 0, kind: "benchmark", derivationVersion: process.env.CARLY_LEGACY_WALLET === "1" ? 1 : 2 }) }).then((r) => r.json());
  if (!result.order?.id) throw new Error(JSON.stringify(result));
  await page.goto(`${base}/${direct ? "?direct-testnet-rpc" : ""}#/pay/${result.order.id}`, { waitUntil: "networkidle" });
  const start = Date.now();
  if (await page.locator("#tab-browser").count()) {
    await page.click("#tab-browser");
    if (process.env.CARLY_LEGACY_WALLET === "1") {
      await page.waitForSelector("#btn-setup-wasm");
      await page.click("#btn-setup-wasm");
    }
  } else {
    await page.waitForSelector("#btn-setup-wasm", { timeout: 30000 });
    await page.click("#btn-setup-wasm");
  }
  report.directTestnetRpc = direct;
  for (let i = 0; i < Number(process.env.CARLY_COLDSTART_POLLS || 150); i++) {
    report.stages = await page.evaluate(() => window.__carlyWalletMeasurements || []);
    report.elapsedMs = Date.now() - start;
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
    if (await page.locator("#btn-pay-wasm").count()) { report.ready = true; break; }
    if ((await page.locator("body").innerText()).includes("Wallet setup could not complete")) throw new Error("Product wallet setup failed");
    await page.waitForTimeout(2000);
  }
  report.userBlockedMs = Date.now() - start;
  if (!report.ready) throw new Error("ChannelReady not reached within measurement window");
  report.coldStages = report.stages;
  const warmStart = Date.now();
  await page.reload({ waitUntil: "networkidle" });
  if (await page.locator("#tab-browser").count()) await page.click("#tab-browser");
  await page.waitForSelector("#btn-pay-wasm", { timeout: 30000 });
  report.warmRecoveryMs = Date.now() - warmStart;
  const lockStart = Date.now();
  await page.click("#btn-pay-wasm");
  await page.waitForFunction(() => document.body.innerText.includes("LOCKED"), { timeout: 30000 });
  report.warmLockMs = Date.now() - lockStart;
  const code = await page.evaluate((id) => JSON.parse(localStorage.getItem(`carly_secret_${id}`)).deliveryCode, result.order.id);
  const settled = await fetch(`${base}/api/orders/${result.order.id}/settle`, { method: "POST", headers: { "Content-Type": "application/json", "X-Carly-Seller-Token": result.sellerToken }, body: JSON.stringify({ deliveryCode: code }) }).then((r) => r.json());
  report.realWasmLockAndSettle = settled.order?.status === "SETTLED";
  if (!report.realWasmLockAndSettle) throw new Error("Real WASM order did not settle");
} catch (error) { report.error = error.message; process.exitCode = 1; }
finally { await browser.close(); fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + "\n"); console.log(JSON.stringify({ ready: report.ready, error: report.error, userBlockedMs: report.userBlockedMs, stages: report.stages })); }
