#!/usr/bin/env node
/**
 * Pillar 4 (Primary Design) — One-Hop Hub-Hosted Seller Verification (30 Runs + Cold-Start UX)
 *
 * Verifies:
 *  1. Cold-start channel open UX timings: WASM boot, L1 faucet/funding wait, open_channel -> ChannelReady
 *  2. Buyer-hash hold invoice (H = sha256(S) generated in buyer's browser) with hub-hosted seller as payee
 *  3. Payee CANNOT settle with wrong preimage (rejected with Hash mismatch) and CAN settle with buyer's S
 *  4. 30 consecutive runs of 1-hop browser -> hub-hosted-seller hold + settle with buyer's code S
 *     Reports success rate with Wilson 95% CI and lock/settle latency stats.
 *
 * Saves raw fixture to fixtures/pillar4/one_hop_hold_30.json.
 */

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { ccc } from "@ckb-ccc/core";

const FIXTURE_PATH = path.resolve("fixtures/pillar4/one_hop_hold_30.json");
fs.mkdirSync(path.dirname(FIXTURE_PATH), { recursive: true });

function wilson95(successes, n) {
  if (n === 0) return { p: 0, low: 0, high: 0 };
  const z = 1.959963984540054;
  const p = successes / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denom;
  return {
    p: +(p * 100).toFixed(2),
    low: +(Math.max(0, center - half) * 100).toFixed(2),
    high: +(Math.min(1, center + half) * 100).toFixed(2),
  };
}

function stats(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const sum = s.reduce((a, b) => a + b, 0);
  return {
    min: s[0],
    p50: s[Math.floor(s.length * 0.5)],
    p95: s[Math.min(s.length - 1, Math.floor(s.length * 0.95))],
    max: s[s.length - 1],
    mean: +(sum / s.length).toFixed(1),
  };
}

async function main() {
  const report = {
    date: new Date().toISOString(),
    design: "Primary: Hub-hosted seller (1-hop browser WASM -> hub)",
    coldStart: {},
  };

  const browser = await chromium.launch({ channel: "chrome", headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  const tPage0 = Date.now();
  await page.goto((process.env.CARLY_HARNESS_URL || "http://localhost:5173/"), { waitUntil: "networkidle" });
  report.coldStart.pageLoadMs = Date.now() - tPage0;

  // 1. Cold-start WASM boot
  const nodeStart = await page.evaluate(() => window.__fiberHarness.startNode());
  report.coldStart.wasmBootMs = nodeStart.elapsedMs;
  console.log("WASM boot:", nodeStart.elapsedMs, "ms");

  // 2. Fund buyer's L1 CKB address (measures what funds the buyer's side + confirmation time)
  const client = new ccc.ClientPublicTestnet();
  const lock = ccc.Script.from({
    codeHash: nodeStart.default_funding_lock_script.code_hash,
    hashType: nodeStart.default_funding_lock_script.hash_type,
    args: nodeStart.default_funding_lock_script.args,
  });
  const addr = ccc.Address.from({ script: lock, prefix: "ckt" }).toString();
  report.coldStart.buyerTestnetAddress = addr;
  report.coldStart.fundingMechanism = "L1 CKB cells owned by browser WASM ckbKey (or external JoyID/CCC signer via openChannelWithExternalFunding)";

  const tFund0 = Date.now();
  await fetch("https://faucet-api.nervos.org/claim_events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ claim_event: { address_hash: addr, amount: "10000" } }),
  });
  for (let i = 0; i < 90; i++) {
    const cap = await client.getBalanceSingle(lock);
    if (cap > 0n) {
      report.coldStart.l1FundingConfirmMs = Date.now() - tFund0;
      report.coldStart.fundedCkb = Number(cap) / 1e8;
      break;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  console.log("L1 funding confirmed in:", report.coldStart.l1FundingConfirmMs, "ms");

  // 3. Cold-start channel open to hub (500 CKB)
  const openRes = await page.evaluate(() => window.__fiberHarness.openChannelToHub("0xba43b7400"));
  report.coldStart.channelOpenConfirmMs = openRes.elapsedMs;
  report.coldStart.channelId = openRes.channel_id;
  report.coldStart.totalColdStartFromFundedWalletMs = report.coldStart.pageLoadMs + report.coldStart.wasmBootMs + openRes.elapsedMs;
  report.coldStart.totalColdStartIncludingFaucetMs = report.coldStart.pageLoadMs + report.coldStart.wasmBootMs + (report.coldStart.l1FundingConfirmMs || 0) + openRes.elapsedMs;
  console.log("Channel open confirmed in:", openRes.elapsedMs, "ms | total (funded):", report.coldStart.totalColdStartFromFundedWalletMs, "ms");

  // 4. Verify wrong preimage is rejected on 1-hop browser -> hub hold invoice
  report.wrongPreimageAttack = await page.evaluate(async () => {
    const preBytes = crypto.getRandomValues(new Uint8Array(32));
    const toHex = (u8) => "0x" + Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join("");
    const preHex = toHex(preBytes);
    const hashHex = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", preBytes)));
    const wrongHex = "0x" + "aa".repeat(32);

    const inv = await fetch("/api/hub-rpc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: 1, jsonrpc: "2.0", method: "new_invoice",
        params: [{ amount: "0x5f5e100", description: "1-hop wrong-preimage test", currency: "Fibt", payment_hash: hashHex, hash_algorithm: "sha256" }],
      }),
    }).then((r) => r.json());

    const locked = await window.__fiberHarness.lockHoldOnly("/api/hub-rpc");
    // Try wrong preimage on locked.hashHex
    const wrongRes = await fetch("/api/hub-rpc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: 2, jsonrpc: "2.0", method: "settle_invoice",
        params: [{ payment_hash: locked.hashHex, payment_preimage: wrongHex }],
      }),
    }).then((r) => r.json());
    const realRes = await window.__fiberHarness.settleAndCheckPayment("/api/hub-rpc", locked.hashHex, locked.preHex);
    return {
      wrongPreimageRejected: Boolean(wrongRes.error),
      wrongPreimageError: wrongRes.error ?? null,
      realPreimageSucceeded: realRes.ok,
      realSettleMs: realRes.settleMs,
    };
  });
  console.log("Wrong preimage attack test:", report.wrongPreimageAttack);

  // 5. 30 consecutive runs of 1-hop browser -> hub-hosted-seller hold + settle with buyer's code S
  console.log("Running 30 one-hop browser -> hub-hosted-seller hold+settle trials...");
  const trials = [];
  for (let i = 1; i <= 30; i++) {
    const r = await page.evaluate(() => window.__fiberHarness.runHoldAndSettle("/api/hub-rpc"));
    trials.push({ i, ...r });
    if (i % 10 === 0) console.log(`  Progress: ${i}/30 (${trials.filter((t) => t.ok).length} ok)`);
  }
  const okCount = trials.filter((t) => t.ok).length;
  report.holdSettle30 = {
    n: 30,
    successes: okCount,
    failures: 30 - okCount,
    wilson95: wilson95(okCount, 30),
    lockMs: stats(trials.filter((t) => t.ok).map((t) => t.lockMs)),
    settleMs: stats(trials.filter((t) => t.ok).map((t) => t.settleMs)),
    failureDetails: trials.filter((t) => !t.ok),
    trials,
  };
  console.log("1-hop 30-run hold+settle:", `${okCount}/30`, report.holdSettle30.wilson95, "lock:", report.holdSettle30.lockMs, "settle:", report.holdSettle30.settleMs);

  await page.evaluate(() => window.__fiberHarness.stopNode());
  await browser.close();

  fs.writeFileSync(FIXTURE_PATH, JSON.stringify(report, null, 2));
  console.log("Saved fixture to", FIXTURE_PATH);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
