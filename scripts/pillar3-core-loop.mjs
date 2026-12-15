#!/usr/bin/env node
/**
 * Pillar 3 — Core Loop Reliability Trials (Live fnn v0.10.1 Testnet, 2-hop buyer -> hub -> seller)
 * Pre-registered thresholds: GO >= 95% (29/30), FIX 80-95%, NO-GO < 80%.
 *
 * Runs:
 *   Path 1 (n=30): Hold -> Settle with delivery code S
 *   Path 2 (n=30): Hold -> Cancel (seller cancels / aborts)
 *   Path 3A (n=30): Invoice expiry (unpaid invoice expires after 2s, late payment rejected)
 *
 * Note on Path 3B (Held TLC expiry & refund):
 *   fnn v0.10.1 enforces MIN_TLC_EXPIRY_DELTA = 9,600,000 ms (160 minutes).
 *   Because a held TLC cannot expire in < 160 minutes on testnet, Path 3B is separated into
 *   scripts/pillar3-tlc-expire-160m.mjs (which opens 30 parallel holds and waits 165 min)
 *   and is NOT faked using cancel_invoice.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const NODES = {
  buyer: "http://127.0.0.1:8227",
  hub: "http://127.0.0.1:8237",
  seller: "http://127.0.0.1:8247",
};

const FIXTURE_DIR = path.resolve("fixtures/pillar3");
fs.mkdirSync(FIXTURE_DIR, { recursive: true });

let rpcId = 1;
async function rpc(node, method, params = []) {
  const res = await fetch(NODES[node], {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: rpcId++, jsonrpc: "2.0", method, params }),
  });
  return res.json();
}

function secret() {
  const b = crypto.randomBytes(32);
  return {
    preimage: "0x" + b.toString("hex"),
    hash: "0x" + crypto.createHash("sha256").update(b).digest("hex"),
  };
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

async function pollInvoice(node, hash, targets, timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const r = await rpc(node, "get_invoice", [{ payment_hash: hash }]);
    if (targets.includes(r.result?.status)) return { ok: true, status: r.result.status, ms: Date.now() - t0 };
    await new Promise((res) => setTimeout(res, 50));
  }
  return { ok: false, status: "TIMEOUT", ms: Date.now() - t0 };
}

async function pollPayment(node, hash, targets, timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const r = await rpc(node, "get_payment", [{ payment_hash: hash }]);
    if (targets.includes(r.result?.status)) return { ok: true, status: r.result.status, ms: Date.now() - t0, raw: r.result };
    await new Promise((res) => setTimeout(res, 50));
  }
  return { ok: false, status: "TIMEOUT", ms: Date.now() - t0 };
}

async function runPath1(n = 30) {
  console.log(`\n=== Path 1: Hold -> Settle with code (n=${n}, 2-hop buyer->hub->seller) ===`);
  const trials = [];
  for (let i = 1; i <= n; i++) {
    const { preimage, hash } = secret();
    const inv = await rpc("seller", "new_invoice", [{
      amount: "0x5f5e100", // 1 CKB
      description: `P3-Settle-${i}`,
      currency: "Fibt",
      payment_hash: hash,
      hash_algorithm: "sha256",
    }]);
    if (inv.error) {
      trials.push({ i, ok: false, stage: "new_invoice", error: inv.error });
      continue;
    }
    const tLock0 = Date.now();
    const pay = await rpc("buyer", "send_payment", [{ invoice: inv.result.invoice_address }]);
    if (pay.error) {
      trials.push({ i, ok: false, stage: "send_payment", error: pay.error });
      continue;
    }
    const held = await pollInvoice("seller", hash, ["Received"]);
    const lockMs = Date.now() - tLock0;
    if (!held.ok) {
      trials.push({ i, ok: false, stage: "hold_lock", lockMs });
      continue;
    }
    const tSettle0 = Date.now();
    const settle = await rpc("seller", "settle_invoice", [{ payment_hash: hash, payment_preimage: preimage }]);
    if (settle.error) {
      trials.push({ i, ok: false, stage: "settle_invoice", lockMs, error: settle.error });
      continue;
    }
    const [invDone, payDone] = await Promise.all([
      pollInvoice("seller", hash, ["Paid"]),
      pollPayment("buyer", hash, ["Success"]),
    ]);
    const settleMs = Date.now() - tSettle0;
    const ok = invDone.ok && payDone.ok;
    trials.push({ i, ok, lockMs, settleMs, feeHex: payDone.raw?.fee ?? null });
    if (i % 10 === 0) console.log(`  Path 1 progress: ${i}/${n} (${trials.filter(t => t.ok).length} ok)`);
  }
  const okCount = trials.filter((t) => t.ok).length;
  return {
    n,
    successes: okCount,
    wilson95: wilson95(okCount, n),
    lockMs: stats(trials.filter((t) => t.ok).map((t) => t.lockMs)),
    settleMs: stats(trials.filter((t) => t.ok).map((t) => t.settleMs)),
    trials,
  };
}

async function runPath2(n = 30) {
  console.log(`\n=== Path 2: Hold -> Cancel & Refund (n=${n}, 2-hop buyer->hub->seller) ===`);
  const trials = [];
  for (let i = 1; i <= n; i++) {
    const { hash } = secret();
    const inv = await rpc("seller", "new_invoice", [{
      amount: "0x5f5e100", // 1 CKB
      description: `P3-Cancel-${i}`,
      currency: "Fibt",
      payment_hash: hash,
      hash_algorithm: "sha256",
    }]);
    if (inv.error) {
      trials.push({ i, ok: false, stage: "new_invoice", error: inv.error });
      continue;
    }
    const tLock0 = Date.now();
    const pay = await rpc("buyer", "send_payment", [{ invoice: inv.result.invoice_address }]);
    if (pay.error) {
      trials.push({ i, ok: false, stage: "send_payment", error: pay.error });
      continue;
    }
    const held = await pollInvoice("seller", hash, ["Received"]);
    const lockMs = Date.now() - tLock0;
    if (!held.ok) {
      trials.push({ i, ok: false, stage: "hold_lock", lockMs });
      continue;
    }
    const tCancel0 = Date.now();
    const cancel = await rpc("seller", "cancel_invoice", [{ payment_hash: hash }]);
    if (cancel.error) {
      trials.push({ i, ok: false, stage: "cancel_invoice", lockMs, error: cancel.error });
      continue;
    }
    const [invDone, payDone] = await Promise.all([
      pollInvoice("seller", hash, ["Cancelled"]),
      pollPayment("buyer", hash, ["Failed"]),
    ]);
    const cancelMs = Date.now() - tCancel0;
    const ok = invDone.ok && payDone.ok && payDone.raw?.failed_error === "InvoiceCancelled";
    trials.push({ i, ok, lockMs, cancelMs, failedError: payDone.raw?.failed_error ?? null });
    if (i % 10 === 0) console.log(`  Path 2 progress: ${i}/${n} (${trials.filter(t => t.ok).length} ok)`);
  }
  const okCount = trials.filter((t) => t.ok).length;
  return {
    n,
    successes: okCount,
    wilson95: wilson95(okCount, n),
    lockMs: stats(trials.filter((t) => t.ok).map((t) => t.lockMs)),
    cancelMs: stats(trials.filter((t) => t.ok).map((t) => t.cancelMs)),
    trials,
  };
}

async function runPath3AUnpaidExpiry(n = 30) {
  console.log(`\n=== Path 3A: Unpaid Invoice Expiry (n=${n}, expiry=2s, parallel batch) ===`);
  const items = [];
  for (let i = 1; i <= n; i++) {
    const { hash } = secret();
    const inv = await rpc("seller", "new_invoice", [{
      amount: "0x5f5e100",
      description: `P3-UnpaidExpire-${i}`,
      currency: "Fibt",
      payment_hash: hash,
      hash_algorithm: "sha256",
      expiry: "0x2", // 2 seconds
    }]);
    items.push({ i, hash, invoice: inv.result?.invoice_address, err: inv.error });
  }
  await new Promise((r) => setTimeout(r, 3500));
  const trials = [];
  for (const it of items) {
    const st = await rpc("seller", "get_invoice", [{ payment_hash: it.hash }]);
    const pay = await rpc("buyer", "send_payment", [{ invoice: it.invoice }]);
    const ok = st.result?.status === "Expired" && Boolean(pay.error);
    trials.push({ i: it.i, ok, status: st.result?.status, payRejected: Boolean(pay.error) });
  }
  const okCount = trials.filter((t) => t.ok).length;
  return { n, successes: okCount, wilson95: wilson95(okCount, n), trials };
}

async function main() {
  const path1 = await runPath1(30);
  const path2 = await runPath2(30);
  const path3A = await runPath3AUnpaidExpiry(30);

  const summary = {
    date: new Date().toISOString(),
    topology: "buyer -> hub -> seller (CKB Testnet, fnn v0.10.1)",
    path1_hold_settle: { ...path1, trials: undefined },
    path2_hold_cancel: { ...path2, trials: undefined },
    path3A_unpaid_invoice_expiry: { ...path3A, trials: undefined },
    path3B_held_tlc_expiry_160m: {
      status: "DEVIATION_NOT_RUN_IN_SESSION",
      reason: "fnn v0.10.1 enforces MIN_TLC_EXPIRY_DELTA = 9,600,000 ms (160 minutes). True TLC expiry cannot complete in < 160 min; reproducible script provided at scripts/pillar3-tlc-expire-160m.mjs.",
    },
  };

  fs.writeFileSync(path.join(FIXTURE_DIR, "path1_settle_30.json"), JSON.stringify(path1, null, 2));
  fs.writeFileSync(path.join(FIXTURE_DIR, "path2_cancel_30.json"), JSON.stringify(path2, null, 2));
  fs.writeFileSync(path.join(FIXTURE_DIR, "path3A_unpaid_expiry_30.json"), JSON.stringify(path3A, null, 2));
  fs.writeFileSync(path.join(FIXTURE_DIR, "summary.json"), JSON.stringify(summary, null, 2));

  console.log("\n=== PILLAR 3 SUMMARY ===");
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
