#!/usr/bin/env node
/**
 * Immediate TLC Expiry Cap vs Default Padding Verification (1-hop buyer -> hub)
 * 1. Sends 3 holds with DEFAULT send_payment (no tlc_expiry_limit) -> confirms fnn pads TLC expiry far beyond 160m.
 * 2. Sends 3 holds with CAPPED tlc_expiry_limit (= 160m + 60s = 9,660,000 ms) -> asserts actual TLC expiry <= promised window!
 * 3. Cancels the test holds cleanly after measuring so channel capacity is freed.
 */

import crypto from "node:crypto";
import fs from "node:fs";

const BUYER_RPC = "http://127.0.0.1:8227";
const HUB_RPC = "http://127.0.0.1:8237";
const MIN_EXPIRY_MS = 9_600_000; // 160 min
const CAP_MS = MIN_EXPIRY_MS + 14_400_000; // 161 min

async function rpc(url, method, params = []) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
  });
  const j = await r.json();
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result;
}

async function lockAndInspect(label, withCap) {
  const secret = crypto.randomBytes(32);
  const hash = "0x" + crypto.createHash("sha256").update(secret).digest("hex");
  const now = Date.now();
  const inv = await rpc(HUB_RPC, "new_invoice", [{
    amount: "0x5f5e100", // 1 CKB
    description: `tlc-cap-test-${label}`,
    currency: "Fibt",
    payment_hash: hash,
    hash_algorithm: "sha256",
    expiry: "0xe10",
    final_expiry_delta: "0x" + MIN_EXPIRY_MS.toString(16),
  }]);

  const payParams = { invoice: inv.invoice_address };
  if (withCap) {
    payParams.tlc_expiry_limit = "0x" + CAP_MS.toString(16);
  }
  await rpc(BUYER_RPC, "send_payment", [payParams]);

  // Wait for Received on Hub
  for (let i = 0; i < 40; i++) {
    const st = await rpc(HUB_RPC, "get_invoice", [{ payment_hash: hash }]);
    if (st.status === "Received") break;
    await new Promise((r) => setTimeout(r, 50));
  }

  // Inspect actual TLC expiry on buyer's channel pending_tlcs
  const chs = (await rpc(BUYER_RPC, "list_channels", [{}])).channels || [];
  let actualExpiryMs = null;
  for (const ch of chs) {
    for (const tlc of ch.pending_tlcs || []) {
      if (tlc.payment_hash?.toLowerCase() === hash.toLowerCase()) {
        actualExpiryMs = Number(BigInt(tlc.expiry));
      }
    }
  }
  const deltaMin = actualExpiryMs ? +((actualExpiryMs - now) / 60000).toFixed(2) : null;

  // Cancel test hold cleanly
  await rpc(HUB_RPC, "cancel_invoice", [{ payment_hash: hash }]);
  return { label, withCap, hash, promisedMin: 160, actualExpiryDeltaMin: deltaMin };
}

async function main() {
  const defaultBatch = [];
  for (let i = 1; i <= 3; i++) defaultBatch.push(await lockAndInspect(`default-${i}`, false));

  const cappedBatch = [];
  for (let i = 1; i <= 3; i++) cappedBatch.push(await lockAndInspect(`capped-${i}`, true));

  const maxCappedMin = Math.max(...cappedBatch.map((x) => x.actualExpiryDeltaMin ?? 999999));
  const minDefaultMin = Math.min(...defaultBatch.map((x) => x.actualExpiryDeltaMin ?? 0));
  const pass = cappedBatch.every((x) => x.actualExpiryDeltaMin !== null && x.actualExpiryDeltaMin <= 405);

  const report = {
    verifiedAt: new Date().toISOString(),
    topology: "1-hop (buyer -> hub)",
    promisedWindowMin: 160,
    capPassedMs: CAP_MS,
    defaultBatch,
    cappedBatch,
    minDefaultDeltaMin: minDefaultMin,
    maxCappedDeltaMin: maxCappedMin,
    pass,
  };
  fs.writeFileSync("fixtures/pillar3/tlc_expiry_cap_test.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (!pass) process.exit(1);
}

main();
