#!/usr/bin/env node
/**
 * Pillar 3B — Held TLC Expiry & Refund (n=30 parallel holds, 160-minute protocol minimum)
 *
 * Locks 30 parallel hold invoices on buyer -> hub -> seller (30 < 90 in-flight cap)
 * with final_expiry_delta = 9,600,000 ms (160 min), then polls until each TLC auto-expires
 * and refunds to buyer, measuring exact refund elapsed time for UX copy.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const NODES = {
  buyer: "http://127.0.0.1:8227",
  seller: "http://127.0.0.1:8247",
};

const OUT_PATH = path.resolve("fixtures/pillar3/path3B_tlc_expire_30.json");

async function rpc(node, method, params = []) {
  const res = await fetch(NODES[node], {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
  });
  return res.json();
}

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

async function main() {
  const n = 30;
  const MIN_DELTA_MS = 9_600_000;
  const MIN_DELTA_HEX = "0x" + MIN_DELTA_MS.toString(16);
  const startedAt = new Date().toISOString();
  const holds = [];

  console.log(`[${startedAt}] Locking ${n} parallel holds with final_expiry_delta = ${MIN_DELTA_MS} ms (160 min)...`);
  for (let i = 1; i <= n; i++) {
    const hash = "0x" + crypto.createHash("sha256").update(crypto.randomBytes(32)).digest("hex");
    const inv = await rpc("seller", "new_invoice", [{
      amount: "0x5f5e100", // 1 CKB
      description: `P3B-TlcExpire-${i}`,
      currency: "Fibt",
      payment_hash: hash,
      hash_algorithm: "sha256",
      final_expiry_delta: MIN_DELTA_HEX,
    }]);
    const pay = await rpc("buyer", "send_payment", [{ invoice: inv.result.invoice_address }]);
    // Wait until Received on seller
    let lockedAt = null;
    for (let w = 0; w < 40; w++) {
      const gi = await rpc("seller", "get_invoice", [{ payment_hash: hash }]);
      if (gi.result?.status === "Received") {
        lockedAt = Date.now();
        break;
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    holds.push({ i, hash, lockedAt, refundedAt: null, buyerStatus: "Inflight", sellerStatus: "Received", buyerError: null });
  }

  const lockedCount = holds.filter((h) => h.lockedAt !== null).length;
  console.log(`Locked ${lockedCount}/${n} holds on seller. Saving initial state and waiting for TLC expiry...`);
  fs.writeFileSync(OUT_PATH, JSON.stringify({ status: "RUNNING", startedAt, finalExpiryDeltaMs: MIN_DELTA_MS, lockedCount, holds }, null, 2));

  // Wait 158 minutes, then poll every 30s up to 200 minutes total so we capture exact refund time
  const startWall = Date.now();
  const initialSleepMs = 158 * 60 * 1000;
  await new Promise((r) => setTimeout(r, initialSleepMs));

  const maxDeadline = startWall + 210 * 60 * 1000;
  while (Date.now() < maxDeadline) {
    let remaining = 0;
    for (const h of holds) {
      if (h.refundedAt !== null) continue;
      const [inv, pay] = await Promise.all([
        rpc("seller", "get_invoice", [{ payment_hash: h.hash }]),
        rpc("buyer", "get_payment", [{ payment_hash: h.hash }]),
      ]);
      h.sellerStatus = inv.result?.status ?? null;
      h.buyerStatus = pay.result?.status ?? null;
      h.buyerError = pay.result?.failed_error ?? null;
      if (h.buyerStatus === "Failed") {
        h.refundedAt = Date.now();
        h.refundElapsedMs = h.lockedAt ? h.refundedAt - h.lockedAt : null;
      } else {
        remaining++;
      }
    }
    const refunded = holds.filter((h) => h.buyerStatus === "Failed").length;
    console.log(`[+${Math.round((Date.now() - startWall) / 60000)}m] Refunded: ${refunded}/${n}, remaining: ${remaining}`);
    fs.writeFileSync(OUT_PATH, JSON.stringify({ status: remaining === 0 ? "COMPLETED" : "POLLING", startedAt, updatedAt: new Date().toISOString(), finalExpiryDeltaMs: MIN_DELTA_MS, lockedCount, refunded, wilson95: wilson95(refunded, n), holds }, null, 2));
    if (remaining === 0) break;
    await new Promise((r) => setTimeout(r, 30_000));
  }

  const refunded = holds.filter((h) => h.buyerStatus === "Failed").length;
  const elapsedList = holds.map((h) => h.refundElapsedMs).filter((v) => typeof v === "number").sort((a, b) => a - b);
  const summary = {
    status: "COMPLETED",
    startedAt,
    completedAt: new Date().toISOString(),
    finalExpiryDeltaMs: MIN_DELTA_MS,
    n,
    lockedCount,
    refunded,
    wilson95: wilson95(refunded, n),
    refundElapsedMinutes: elapsedList.length
      ? {
          min: +(elapsedList[0] / 60000).toFixed(2),
          p50: +(elapsedList[Math.floor(elapsedList.length * 0.5)] / 60000).toFixed(2),
          max: +(elapsedList[elapsedList.length - 1] / 60000).toFixed(2),
        }
      : null,
    holds,
  };
  fs.writeFileSync(OUT_PATH, JSON.stringify(summary, null, 2));
  console.log("Completed 30-hold TLC expiry test:", JSON.stringify({ refunded, wilson95: summary.wilson95, refundElapsedMinutes: summary.refundElapsedMinutes }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
