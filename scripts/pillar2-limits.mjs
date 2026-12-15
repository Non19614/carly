#!/usr/bin/env node
/**
 * Pillar 2 — Fiber Protocol Limits Experiments (Live fnn v0.10.1 Testnet)
 * Tests:
 *  2a. final_expiry_delta min/max & relation to tlc_expiry_delta (1-hop & 2-hop)
 *  2b. In-flight TLC cap per channel direction (live concurrent hold stress test)
 *  2c. Min & max payment amounts (0, 1 shannon, > balance)
 *  (2d seller-offline and 2e hub-offline are run by pillar2-offline.mjs which controls node processes)
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const NODES = {
  buyer: "http://127.0.0.1:8227",
  hub: "http://127.0.0.1:8237",
  seller: "http://127.0.0.1:8247",
};

const FIXTURE_DIR = path.resolve("fixtures/pillar2");
fs.mkdirSync(FIXTURE_DIR, { recursive: true });

let rpcId = 1;
async function rpc(node, method, params = []) {
  const res = await fetch(NODES[node], {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: rpcId++, jsonrpc: "2.0", method, params }),
  });
  return { node, method, params, response: await res.json(), timestamp: new Date().toISOString() };
}

function saveFixture(name, data) {
  fs.writeFileSync(path.join(FIXTURE_DIR, `${name}.json`), JSON.stringify(data, null, 2));
}

function secret() {
  const b = crypto.randomBytes(32);
  return {
    preimage: "0x" + b.toString("hex"),
    hash: "0x" + crypto.createHash("sha256").update(b).digest("hex"),
  };
}

async function waitForInvoiceStatus(node, paymentHash, statuses, timeoutMs = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const r = await rpc(node, "get_invoice", [{ payment_hash: paymentHash }]);
    const st = r.response?.result?.status;
    if (statuses.includes(st)) return { ok: true, status: st, ms: Date.now() - t0, raw: r };
    await new Promise((res) => setTimeout(res, 150));
  }
  return { ok: false, status: "TIMEOUT", ms: Date.now() - t0 };
}

async function main() {
  const results = { date: new Date().toISOString() };

  // --- 2a: final_expiry_delta bounds & relation to tlc_expiry_delta ---
  const MIN_DELTA = 160 * 60 * 1000; // 9,600,000 ms (160 min)
  const MAX_DELTA = 14 * 24 * 60 * 60 * 1000; // 1,209,600,000 ms (14 days)
  const HUB_TLC_DELTA = 4 * 60 * 60 * 1000; // 14,400,000 ms (4 hours)

  const expiryTests = [
    { label: "below_min (MIN-1)", delta: MIN_DELTA - 1, tryPay: false },
    { label: "at_min (160m)", delta: MIN_DELTA, tryPay: true },
    { label: "same_day_12h", delta: 12 * 3600 * 1000, tryPay: true },
    { label: "7_days", delta: 7 * 24 * 3600 * 1000, tryPay: true },
    { label: "max_minus_hub_delta (14d - 4h - 60s)", delta: MAX_DELTA - HUB_TLC_DELTA - 60000, tryPay: true },
    { label: "at_max (14d) 2-hop", delta: MAX_DELTA, tryPay: true },
    { label: "above_max (14d + 1ms)", delta: MAX_DELTA + 1, tryPay: false },
  ];

  results.expiry_delta = [];
  for (const t of expiryTests) {
    const { hash } = secret();
    const inv = await rpc("seller", "new_invoice", [{
      amount: "0x5f5e100", // 1 CKB
      description: `Pillar 2a ${t.label}`,
      currency: "Fibt",
      payment_hash: hash,
      hash_algorithm: "sha256",
      final_expiry_delta: "0x" + t.delta.toString(16),
    }]);

    const entry = {
      label: t.label,
      deltaMs: t.delta,
      deltaHours: +(t.delta / 3600000).toFixed(4),
      invoiceAccepted: !inv.response.error,
      invoiceError: inv.response.error ?? null,
    };

    if (t.tryPay && !inv.response.error) {
      const pay = await rpc("buyer", "send_payment", [{ invoice: inv.response.result.invoice_address }]);
      entry.sendPaymentAccepted = !pay.response.error;
      entry.sendPaymentError = pay.response.error ?? null;
      if (!pay.response.error) {
        const held = await waitForInvoiceStatus("seller", hash, ["Received"], 10000);
        entry.heldOnSeller = held.ok;
        entry.heldStatus = held.status;
        // Also check buyer payment status if not held
        if (!held.ok) {
          const bp = await rpc("buyer", "get_payment", [{ payment_hash: hash }]);
          entry.buyerStatus = bp.response?.result?.status;
          entry.buyerFailedError = bp.response?.result?.failed_error;
        } else {
          await rpc("seller", "cancel_invoice", [{ payment_hash: hash }]);
        }
      }
    }
    results.expiry_delta.push(entry);
    console.log("2a:", entry.label, "invOk=", entry.invoiceAccepted, "payOk=", entry.sendPaymentAccepted, "held=", entry.heldOnSeller, "err=", entry.invoiceError?.message || entry.sendPaymentError?.message || entry.buyerFailedError || "none");
  }
  saveFixture("2a_expiry_delta", results.expiry_delta);

  // --- 2b: In-flight TLC cap per channel direction ---
  // Channel default max_tlc_number_in_flight = 125. Let's open concurrent holds on buyer->hub up to 130 to observe exact cap!
  console.log("2b: Testing in-flight TLC cap on buyer -> hub...");
  const heldHashes = [];
  let capHitAt = null;
  let capError = null;
  for (let i = 1; i <= 130; i++) {
    const { hash } = secret();
    const inv = await rpc("hub", "new_invoice", [{
      amount: "0x5f5e100", // 1 CKB each (total <= 130 CKB, well below 9,900 CKB balance)
      description: `Pillar 2b in-flight #${i}`,
      currency: "Fibt",
      payment_hash: hash,
      hash_algorithm: "sha256",
    }]);
    const pay = await rpc("buyer", "send_payment", [{ invoice: inv.response.result.invoice_address }]);
    if (pay.response.error) {
      capHitAt = i;
      capError = pay.response.error;
      break;
    }
    const st = await waitForInvoiceStatus("hub", hash, ["Received"], 8000);
    if (!st.ok) {
      const bp = await rpc("buyer", "get_payment", [{ payment_hash: hash }]);
      capHitAt = i;
      capError = bp.response?.result?.failed_error || bp.response?.result;
      break;
    }
    heldHashes.push(hash);
    if (i % 25 === 0) console.log(`  ... ${i} concurrent TLCs in flight`);
  }
  // Clean up all held invoices
  for (const h of heldHashes) {
    await rpc("hub", "cancel_invoice", [{ payment_hash: h }]);
  }
  // Wait briefly for TLCs to clear
  await new Promise((r) => setTimeout(r, 2000));
  results.in_flight_tlc_cap = {
    maxSucceededInFlight: heldHashes.length,
    rejectedAtAttempt: capHitAt,
    rejectionError: capError,
  };
  saveFixture("2b_in_flight_tlc_cap", results.in_flight_tlc_cap);
  console.log("2b result:", results.in_flight_tlc_cap);

  // --- 2c: Min and max amounts ---
  const amountTests = [
    { label: "zero (0 shannons)", amountHex: "0x0" },
    { label: "1 shannon (0.00000001 CKB)", amountHex: "0x1" },
    { label: "above_channel_balance (15,000 CKB)", amountHex: "0x15d3ef79800" },
  ];
  results.amount_limits = [];
  for (const t of amountTests) {
    const { preimage, hash } = secret();
    const inv = await rpc("seller", "new_invoice", [{
      amount: t.amountHex,
      description: `Pillar 2c ${t.label}`,
      currency: "Fibt",
      payment_hash: hash,
      hash_algorithm: "sha256",
    }]);
    const entry = {
      label: t.label,
      amountHex: t.amountHex,
      invoiceAccepted: !inv.response.error,
      invoiceError: inv.response.error ?? null,
    };
    if (!inv.response.error) {
      const pay = await rpc("buyer", "send_payment", [{ invoice: inv.response.result.invoice_address }]);
      entry.sendPaymentAccepted = !pay.response.error;
      entry.sendPaymentError = pay.response.error ?? null;
      if (!pay.response.error) {
        const held = await waitForInvoiceStatus("seller", hash, ["Received"], 6000);
        entry.held = held.ok;
        if (held.ok) {
          await rpc("seller", "settle_invoice", [{ payment_hash: hash, payment_preimage: preimage }]);
          const bp = await rpc("buyer", "get_payment", [{ payment_hash: hash }]);
          entry.finalBuyerStatus = bp.response?.result?.status;
          entry.feeHex = bp.response?.result?.fee;
        } else {
          const bp = await rpc("buyer", "get_payment", [{ payment_hash: hash }]);
          entry.finalBuyerStatus = bp.response?.result?.status;
          entry.buyerFailedError = bp.response?.result?.failed_error;
        }
      }
    }
    results.amount_limits.push(entry);
    console.log("2c:", entry);
  }
  saveFixture("2c_amount_limits", results.amount_limits);
  saveFixture("summary_2abc", results);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
