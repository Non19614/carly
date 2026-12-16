#!/usr/bin/env node
/**
 * 30-Hold 1-Hop (buyer -> hub) Capped tlc_expiry_limit Expiry Runner
 * - Locks 30 holds with final_expiry_delta = 160m (9,600,000 ms) and tlc_expiry_limit = 400m (24,000,000 ms).
 * - Polls every 60s until all 30 holds resolve or 8 hours pass (480 min).
 * - Saves live progress + Wilson 95% CI + actual refund timings to fixtures/pillar3/one_hop_capped_expire_30.json.
 */

import crypto from "node:crypto";
import fs from "node:fs";

const BUYER_RPC = "http://127.0.0.1:8227";
const HUB_RPC = "http://127.0.0.1:8237";
const FINAL_DELTA_MS = 9_600_000; // 160 min
const CAP_LIMIT_MS = FINAL_DELTA_MS + 14_400_000; // 400 min (6h 40m)
const MAX_WAIT_MS = 8 * 3600 * 1000; // 8 hours
const OUT_PATH = "fixtures/pillar3/one_hop_capped_expire_30.json";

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

function wilson95(k, n) {
  if (!n) return { p: 0, low: 0, high: 0 };
  const z = 1.959963984540054;
  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const m = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / d;
  return { p: +(p * 100).toFixed(2), low: +(Math.max(0, c - m) * 100).toFixed(2), high: +(Math.min(1, c + m) * 100).toFixed(2) };
}

async function main() {
  const resume = process.argv.includes("--resume") && fs.existsSync(OUT_PATH);
  let startedAt = new Date().toISOString();
  let tStart = Date.now();
  let holds = [];

  if (resume) {
    const prev = JSON.parse(fs.readFileSync(OUT_PATH, "utf8"));
    startedAt = prev.startedAt || startedAt;
    tStart = Date.parse(startedAt) || tStart;
    holds = prev.holds || [];
    console.log(`[1hop-capped-30] RESUMING polling for ${holds.length} existing holds (startedAt=${startedAt})...`);
  } else {
    for (let i = 1; i <= 30; i++) {
      const secret = crypto.randomBytes(32);
      const hash = "0x" + crypto.createHash("sha256").update(secret).digest("hex");
      const inv = await rpc(HUB_RPC, "new_invoice", [{
        amount: "0x5f5e100", // 1 CKB
        description: `1hop-capped-expire-${i}`,
        currency: "Fibt",
        payment_hash: hash,
        hash_algorithm: "sha256",
        expiry: "0xe10",
        final_expiry_delta: "0x" + FINAL_DELTA_MS.toString(16),
      }]);
      await rpc(BUYER_RPC, "send_payment", [{
        invoice: inv.invoice_address,
        tlc_expiry_limit: "0x" + CAP_LIMIT_MS.toString(16),
      }]);
      for (let w = 0; w < 40; w++) {
        const st = await rpc(HUB_RPC, "get_invoice", [{ payment_hash: hash }]);
        if (st.status === "Received") break;
        await new Promise((r) => setTimeout(r, 50));
      }
      holds.push({ i, hash, lockedAt: Date.now(), refundedAt: null, buyerStatus: "Inflight", hubStatus: "Received", buyerError: null });
    }

    // Record actual TLC expiry delta on channel
    const chs = (await rpc(BUYER_RPC, "list_channels", [{}])).channels || [];
    for (const h of holds) {
      for (const ch of chs) {
        for (const tlc of ch.pending_tlcs || []) {
          if (tlc.payment_hash?.toLowerCase() === h.hash.toLowerCase()) {
            h.actualTlcExpiryMs = Number(BigInt(tlc.expiry));
            h.actualExpiryDeltaMin = +((h.actualTlcExpiryMs - h.lockedAt) / 60000).toFixed(2);
          }
        }
      }
    }
  }

  const save = (status) => {
    const refunded = holds.filter((h) => h.refundedAt !== null);
    const mins = refunded.map((h) => +((h.refundedAt - h.lockedAt) / 60000).toFixed(2)).sort((a, b) => a - b);
    fs.writeFileSync(OUT_PATH, JSON.stringify({
      status,
      topology: "1-hop (buyer -> hub)",
      startedAt,
      updatedAt: new Date().toISOString(),
      elapsedMin: +((Date.now() - tStart) / 60000).toFixed(2),
      finalExpiryDeltaMs: FINAL_DELTA_MS,
      tlcExpiryLimitMs: CAP_LIMIT_MS,
      lockedCount: holds.length,
      refundedCount: refunded.length,
      wilson95: wilson95(refunded.length, holds.length),
      refundElapsedMin: mins.length ? { min: mins[0], p50: mins[Math.floor((mins.length - 1) / 2)], max: mins[mins.length - 1] } : null,
      holds,
    }, null, 2));
  };

  save("POLLING");
  console.log(`[1hop-capped-30] Locked 30/30 holds (actualExpiryDeltaMin=${holds[0].actualExpiryDeltaMin}m). Polling up to 8h...`);

  while (Date.now() - tStart < MAX_WAIT_MS) {
    let remaining = 0;
    for (const h of holds) {
      if (h.refundedAt !== null) continue;
      const p = await rpc(BUYER_RPC, "get_payment", [{ payment_hash: h.hash }]);
      const inv = await rpc(HUB_RPC, "get_invoice", [{ payment_hash: h.hash }]);
      h.buyerStatus = p.status;
      h.buyerError = p.failed_error || null;
      h.hubStatus = inv.status;
      if (p.status === "Failed") {
        h.refundedAt = Date.now();
      } else {
        remaining += 1;
      }
    }
    save(remaining === 0 ? "COMPLETED" : "POLLING");
    if (remaining === 0) {
      console.log("[1hop-capped-30] ALL 30/30 REFUNDED!");
      return;
    }
    await new Promise((r) => setTimeout(r, 60_000));
  }
  save("TIMED_OUT_8H");
  console.log("[1hop-capped-30] Reached 8h polling cap.");
}

main().catch((e) => { console.error(e); process.exit(1); });
