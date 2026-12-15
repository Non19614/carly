#!/usr/bin/env node
/**
 * Headline Reliability Rerun — 100 Holds per Core Path (Live fnn v0.10.1 Testnet)
 * Keeps the earlier 30-run fixtures intact as disclosed earlier runs.
 * Saves new 100-run fixtures to fixtures/pillar3/run100_*.json.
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
    await new Promise((res) => setTimeout(res, 25));
  }
  return { ok: false, status: "TIMEOUT", ms: Date.now() - t0 };
}

async function pollPayment(node, hash, targets, timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const r = await rpc(node, "get_payment", [{ payment_hash: hash }]);
    if (targets.includes(r.result?.status)) return { ok: true, status: r.result.status, ms: Date.now() - t0, raw: r.result };
    await new Promise((res) => setTimeout(res, 25));
  }
  return { ok: false, status: "TIMEOUT", ms: Date.now() - t0 };
}

const TARGET_NODE = "hub"; // Primary Carly architecture: hub-hosted seller (1-hop buyer -> hub)

// Note: buyer->hub has 30 parallel holds currently active from pillar3-tlc-expire-160m.mjs (30 < 90 cap),
// so sequential 1-at-a-time trials here stay well within the 90 in-flight TLC cap (31 <= 90)!
async function runSettle(n = 100) {
  console.log(`\n=== 100-Run Path 1: Hold -> Settle with code (n=${n}, primary 1-hop buyer->hub-hosted-seller) ===`);
  const trials = [];
  for (let i = 1; i <= n; i++) {
    const { preimage, hash } = secret();
    const inv = await rpc(TARGET_NODE, "new_invoice", [{
      amount: "0x5f5e100", // 1 CKB
      description: `R100-Settle-${i}`,
      currency: "Fibt",
      payment_hash: hash,
      hash_algorithm: "sha256",
    }]);
    if (inv.error) { trials.push({ i, ok: false, stage: "new_invoice", error: inv.error }); continue; }
    const tLock0 = Date.now();
    const pay = await rpc("buyer", "send_payment", [{ invoice: inv.result.invoice_address }]);
    if (pay.error) { trials.push({ i, ok: false, stage: "send_payment", error: pay.error }); continue; }
    const held = await pollInvoice(TARGET_NODE, hash, ["Received"]);
    const lockMs = Date.now() - tLock0;
    if (!held.ok) { trials.push({ i, ok: false, stage: "hold_lock", lockMs }); continue; }

    const tSettle0 = Date.now();
    const settle = await rpc(TARGET_NODE, "settle_invoice", [{ payment_hash: hash, payment_preimage: preimage }]);
    if (settle.error) { trials.push({ i, ok: false, stage: "settle_invoice", lockMs, error: settle.error }); continue; }
    const [invDone, payDone] = await Promise.all([
      pollInvoice(TARGET_NODE, hash, ["Paid"]),
      pollPayment("buyer", hash, ["Success"]),
    ]);
    const settleMs = Date.now() - tSettle0;
    trials.push({ i, ok: invDone.ok && payDone.ok, lockMs, settleMs });
    if (i % 25 === 0) console.log(`  Path 1: ${i}/${n} (${trials.filter((t) => t.ok).length} ok)`);
  }
  const okCount = trials.filter((t) => t.ok).length;
  return {
    n, successes: okCount, failures: n - okCount,
    wilson95: wilson95(okCount, n),
    lockMs: stats(trials.filter((t) => t.ok).map((t) => t.lockMs)),
    settleMs: stats(trials.filter((t) => t.ok).map((t) => t.settleMs)),
    trials,
  };
}

async function runCancel(n = 100) {
  console.log(`\n=== 100-Run Path 2: Hold -> Cancel & Refund (n=${n}, primary 1-hop buyer->hub-hosted-seller) ===`);
  const trials = [];
  for (let i = 1; i <= n; i++) {
    const { hash } = secret();
    const inv = await rpc(TARGET_NODE, "new_invoice", [{
      amount: "0x5f5e100",
      description: `R100-Cancel-${i}`,
      currency: "Fibt",
      payment_hash: hash,
      hash_algorithm: "sha256",
    }]);
    if (inv.error) { trials.push({ i, ok: false, stage: "new_invoice", error: inv.error }); continue; }
    const tLock0 = Date.now();
    const pay = await rpc("buyer", "send_payment", [{ invoice: inv.result.invoice_address }]);
    if (pay.error) { trials.push({ i, ok: false, stage: "send_payment", error: pay.error }); continue; }
    const held = await pollInvoice(TARGET_NODE, hash, ["Received"]);
    const lockMs = Date.now() - tLock0;
    if (!held.ok) { trials.push({ i, ok: false, stage: "hold_lock", lockMs }); continue; }

    const tCancel0 = Date.now();
    const cancel = await rpc(TARGET_NODE, "cancel_invoice", [{ payment_hash: hash }]);
    if (cancel.error) { trials.push({ i, ok: false, stage: "cancel_invoice", lockMs, error: cancel.error }); continue; }
    const [invDone, payDone] = await Promise.all([
      pollInvoice(TARGET_NODE, hash, ["Cancelled"]),
      pollPayment("buyer", hash, ["Failed"]),
    ]);
    const cancelMs = Date.now() - tCancel0;
    trials.push({ i, ok: invDone.ok && payDone.ok && payDone.raw?.failed_error === "InvoiceCancelled", lockMs, cancelMs });
    if (i % 25 === 0) console.log(`  Path 2: ${i}/${n} (${trials.filter((t) => t.ok).length} ok)`);
  }
  const okCount = trials.filter((t) => t.ok).length;
  return {
    n, successes: okCount, failures: n - okCount,
    wilson95: wilson95(okCount, n),
    lockMs: stats(trials.filter((t) => t.ok).map((t) => t.lockMs)),
    cancelMs: stats(trials.filter((t) => t.ok).map((t) => t.cancelMs)),
    trials,
  };
}

async function runUnpaidExpiry(n = 100) {
  console.log(`\n=== 100-Run Path 3A: Unpaid Invoice Expiry (n=${n}, expiry=2s) ===`);
  const items = [];
  for (let i = 1; i <= n; i++) {
    const { hash } = secret();
    const inv = await rpc(TARGET_NODE, "new_invoice", [{
      amount: "0x5f5e100",
      description: `R100-UnpaidExpire-${i}`,
      currency: "Fibt",
      payment_hash: hash,
      hash_algorithm: "sha256",
      expiry: "0x2",
    }]);
    items.push({ i, hash, invoice: inv.result?.invoice_address });
  }
  await new Promise((r) => setTimeout(r, 3500));
  const trials = [];
  for (const it of items) {
    const st = await rpc(TARGET_NODE, "get_invoice", [{ payment_hash: it.hash }]);
    const pay = await rpc("buyer", "send_payment", [{ invoice: it.invoice }]);
    trials.push({ i: it.i, ok: st.result?.status === "Expired" && Boolean(pay.error) });
  }
  const okCount = trials.filter((t) => t.ok).length;
  return { n, successes: okCount, failures: n - okCount, wilson95: wilson95(okCount, n), trials };
}

async function main() {
  const path1 = await runSettle(100);
  const path2 = await runCancel(100);
  const path3A = await runUnpaidExpiry(100);

  const summary = {
    date: new Date().toISOString(),
    topology: "buyer -> hub-hosted-seller (1-hop primary Carly architecture, CKB Testnet fnn v0.10.1; alongside 30 active 160m holds)",
    path1_hold_settle_100: { ...path1, trials: undefined },
    path2_hold_cancel_100: { ...path2, trials: undefined },
    path3A_unpaid_expiry_100: { ...path3A, trials: undefined },
  };
  fs.writeFileSync(path.join(FIXTURE_DIR, "run100_settle.json"), JSON.stringify(path1, null, 2));
  fs.writeFileSync(path.join(FIXTURE_DIR, "run100_cancel.json"), JSON.stringify(path2, null, 2));
  fs.writeFileSync(path.join(FIXTURE_DIR, "run100_unpaid_expiry.json"), JSON.stringify(path3A, null, 2));
  fs.writeFileSync(path.join(FIXTURE_DIR, "run100_summary.json"), JSON.stringify(summary, null, 2));
  console.log("\n=== 100-RUN SUMMARY ===");
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => { console.error(err); process.exit(1); });
