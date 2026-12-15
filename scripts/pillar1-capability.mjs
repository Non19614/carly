#!/usr/bin/env node
/**
 * Pillar 1 — Fiber Capability Verification Harness (Testnet, Read-only + Feasibility)
 * Tests 1a, 1b, 1c (native CKB), 1d (multi-hop + fees) against live fnn v0.10.1 testnet nodes.
 * Saves all raw JSON-RPC requests & responses to fixtures/pillar1/.
 * NEVER prints or logs private keys.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { hashCkb } from "@ckb-ccc/core";

const NODES = {
  buyer: "http://127.0.0.1:8227",
  hub: "http://127.0.0.1:8237",
  seller: "http://127.0.0.1:8247",
};

const FIXTURE_DIR = path.resolve("fixtures/pillar1");
fs.mkdirSync(FIXTURE_DIR, { recursive: true });

let rpcId = 1;
async function rpc(node, method, params = []) {
  const body = { id: rpcId++, jsonrpc: "2.0", method, params };
  const res = await fetch(NODES[node], {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  return { node, method, request: params, response: json, timestamp: new Date().toISOString() };
}

function saveFixture(name, data) {
  fs.writeFileSync(path.join(FIXTURE_DIR, `${name}.json`), JSON.stringify(data, null, 2));
}

function randomSecret() {
  const bytes = crypto.randomBytes(32);
  const preimage = "0x" + bytes.toString("hex");
  const sha256Hash = "0x" + crypto.createHash("sha256").update(bytes).digest("hex");
  const ckbHash = hashCkb(bytes);
  return { preimage, sha256Hash, ckbHash };
}

async function waitForInvoiceStatus(node, paymentHash, targetStatuses, timeoutMs = 30000) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeoutMs) {
    const r = await rpc(node, "get_invoice", [{ payment_hash: paymentHash }]);
    last = r;
    const status = r.response?.result?.status;
    if (targetStatuses.includes(status)) return { matched: true, status, elapsedMs: Date.now() - start, last };
    await new Promise((res) => setTimeout(res, 250));
  }
  return { matched: false, status: last?.response?.result?.status ?? "UNKNOWN", elapsedMs: Date.now() - start, last };
}

async function waitForPaymentStatus(node, paymentHash, targetStatuses, timeoutMs = 30000) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeoutMs) {
    const r = await rpc(node, "get_payment", [{ payment_hash: paymentHash }]);
    last = r;
    const status = r.response?.result?.status;
    if (targetStatuses.includes(status)) return { matched: true, status, elapsedMs: Date.now() - start, last };
    await new Promise((res) => setTimeout(res, 250));
  }
  return { matched: false, status: last?.response?.result?.status ?? "UNKNOWN", elapsedMs: Date.now() - start, last };
}

async function main() {
  const summary = {
    date: new Date().toISOString(),
    nodes: {},
    experiments: {},
  };

  // Capture node versions & channel topology
  for (const name of Object.keys(NODES)) {
    const info = await rpc(name, "node_info");
    const chans = await rpc(name, "list_channels", [{}]);
    summary.nodes[name] = {
      version: info.response.result.version,
      commit_hash: info.response.result.commit_hash,
      pubkey: info.response.result.pubkey,
      tlc_expiry_delta: info.response.result.tlc_expiry_delta,
      channels: chans.response.result.channels.map((c) => ({
        channel_id: c.channel_id,
        state: c.state.state_name,
        local_balance: c.local_balance,
        remote_balance: c.remote_balance,
      })),
    };
  }
  saveFixture("00_topology", summary.nodes);

  // --- 1a-1: Hold invoice with CkbHash (direct buyer -> hub) ---
  {
    const { preimage, ckbHash } = randomSecret();
    const inv = await rpc("hub", "new_invoice", [{
      amount: "0x3b9aca00", // 10 CKB
      description: "Pillar 1a CkbHash hold invoice",
      currency: "Fibt",
      payment_hash: ckbHash,
      hash_algorithm: "ckb_hash",
      expiry: "0x258", // 600s
    }]);
    const invoiceStr = inv.response?.result?.invoice_address;
    const pay = await rpc("buyer", "send_payment", [{ invoice: invoiceStr }]);
    const held = await waitForInvoiceStatus("hub", ckbHash, ["Received"]);
    const settle = await rpc("hub", "settle_invoice", [{ payment_hash: ckbHash, payment_preimage: preimage }]);
    const paidInv = await waitForInvoiceStatus("hub", ckbHash, ["Paid"]);
    const paidPay = await waitForPaymentStatus("buyer", ckbHash, ["Success"]);

    const record = { ckbHash, inv, pay, held, settle, paidInv, paidPay };
    saveFixture("1a_ckb_hash_hold_settle", record);
    summary.experiments["1a_ckb_hash_hold_settle"] = {
      invoiceCreated: Boolean(invoiceStr),
      heldStatus: held.status,
      lockMs: held.elapsedMs,
      settleOk: !settle.response.error,
      finalInvoiceStatus: paidInv.status,
      finalPaymentStatus: paidPay.status,
      fee: paidPay.last.response?.result?.fee,
    };
    console.log("1a_ckb_hash_hold_settle:", summary.experiments["1a_ckb_hash_hold_settle"]);
  }

  // --- 1a-2: Hold invoice with Sha256 (direct buyer -> hub) ---
  {
    const { preimage, sha256Hash } = randomSecret();
    const inv = await rpc("hub", "new_invoice", [{
      amount: "0x3b9aca00", // 10 CKB
      description: "Pillar 1a Sha256 hold invoice",
      currency: "Fibt",
      payment_hash: sha256Hash,
      hash_algorithm: "sha256",
      expiry: "0x258",
    }]);
    const invoiceStr = inv.response?.result?.invoice_address;
    const pay = await rpc("buyer", "send_payment", [{ invoice: invoiceStr }]);
    const held = await waitForInvoiceStatus("hub", sha256Hash, ["Received"]);
    const settle = await rpc("hub", "settle_invoice", [{ payment_hash: sha256Hash, payment_preimage: preimage }]);
    const paidInv = await waitForInvoiceStatus("hub", sha256Hash, ["Paid"]);
    const paidPay = await waitForPaymentStatus("buyer", sha256Hash, ["Success"]);

    const record = { sha256Hash, inv, pay, held, settle, paidInv, paidPay };
    saveFixture("1a_sha256_hold_settle", record);
    summary.experiments["1a_sha256_hold_settle"] = {
      invoiceCreated: Boolean(invoiceStr),
      heldStatus: held.status,
      lockMs: held.elapsedMs,
      settleOk: !settle.response.error,
      finalInvoiceStatus: paidInv.status,
      finalPaymentStatus: paidPay.status,
    };
    console.log("1a_sha256_hold_settle:", summary.experiments["1a_sha256_hold_settle"]);
  }

  // --- 1a-3: Hold invoice -> cancel_invoice -> buyer refunded ---
  {
    const { preimage, sha256Hash } = randomSecret();
    const inv = await rpc("hub", "new_invoice", [{
      amount: "0x3b9aca00",
      description: "Pillar 1a cancel hold invoice",
      currency: "Fibt",
      payment_hash: sha256Hash,
      hash_algorithm: "sha256",
      expiry: "0x258",
    }]);
    const invoiceStr = inv.response?.result?.invoice_address;
    const pay = await rpc("buyer", "send_payment", [{ invoice: invoiceStr }]);
    const held = await waitForInvoiceStatus("hub", sha256Hash, ["Received"]);
    const cancel = await rpc("hub", "cancel_invoice", [{ payment_hash: sha256Hash }]);
    const cancelledInv = await waitForInvoiceStatus("hub", sha256Hash, ["Cancelled"]);
    const failedPay = await waitForPaymentStatus("buyer", sha256Hash, ["Failed"]);
    // 1b: try settle AFTER cancel
    const settleAfterCancel = await rpc("hub", "settle_invoice", [{ payment_hash: sha256Hash, payment_preimage: preimage }]);

    const record = { sha256Hash, inv, pay, held, cancel, cancelledInv, failedPay, settleAfterCancel };
    saveFixture("1a_1b_hold_cancel_and_settle_after_cancel", record);
    summary.experiments["1a_cancel"] = {
      heldStatus: held.status,
      cancelOk: !cancel.response.error,
      finalInvoiceStatus: cancelledInv.status,
      buyerPaymentStatus: failedPay.status,
      buyerFailedError: failedPay.last.response?.result?.failed_error,
    };
    summary.experiments["1b_settle_after_cancel"] = {
      rejected: Boolean(settleAfterCancel.response.error),
      error: settleAfterCancel.response.error,
    };
    console.log("1a_cancel:", summary.experiments["1a_cancel"]);
    console.log("1b_settle_after_cancel:", summary.experiments["1b_settle_after_cancel"]);
  }

  // --- 1b: Wrong preimage & missing preimage on an active Received hold invoice ---
  {
    const { preimage, sha256Hash } = randomSecret();
    const wrongPreimage = "0x" + "11".repeat(32);
    const inv = await rpc("hub", "new_invoice", [{
      amount: "0x3b9aca00",
      description: "Pillar 1b wrong/missing preimage test",
      currency: "Fibt",
      payment_hash: sha256Hash,
      hash_algorithm: "sha256",
      expiry: "0x258",
    }]);
    const pay = await rpc("buyer", "send_payment", [{ invoice: inv.response.result.invoice_address }]);
    const held = await waitForInvoiceStatus("hub", sha256Hash, ["Received"]);

    const wrongSettle = await rpc("hub", "settle_invoice", [{ payment_hash: sha256Hash, payment_preimage: wrongPreimage }]);
    const missingSettle = await rpc("hub", "settle_invoice", [{ payment_hash: sha256Hash }]);
    const stillHeld = await rpc("hub", "get_invoice", [{ payment_hash: sha256Hash }]);
    // Now settle with real preimage to verify invoice wasn't corrupted
    const realSettle = await rpc("hub", "settle_invoice", [{ payment_hash: sha256Hash, payment_preimage: preimage }]);
    const paidInv = await waitForInvoiceStatus("hub", sha256Hash, ["Paid"]);
    const paidPay = await waitForPaymentStatus("buyer", sha256Hash, ["Success"]);

    const record = { sha256Hash, inv, pay, held, wrongSettle, missingSettle, stillHeld, realSettle, paidInv, paidPay };
    saveFixture("1b_wrong_and_missing_preimage", record);
    summary.experiments["1b_wrong_and_missing_preimage"] = {
      wrongPreimageRejected: Boolean(wrongSettle.response.error),
      wrongPreimageError: wrongSettle.response.error,
      missingPreimageRejected: Boolean(missingSettle.response.error),
      missingPreimageError: missingSettle.response.error,
      statusAfterFailedAttempts: stillHeld.response?.result?.status,
      realSettleSucceeded: !realSettle.response.error && paidInv.status === "Paid" && paidPay.status === "Success",
    };
    console.log("1b_wrong_and_missing_preimage:", summary.experiments["1b_wrong_and_missing_preimage"]);
  }

  // --- 1a-4 & 1b-4: Behaviour at invoice expiry (short expiry = 5s) ---
  {
    // Test A: Unpaid invoice expires after 5s; can buyer pay after expiry?
    const { preimage: p1, sha256Hash: h1 } = randomSecret();
    const inv1 = await rpc("hub", "new_invoice", [{
      amount: "0x3b9aca00",
      description: "Pillar 1a unpaid expiry test (5s)",
      currency: "Fibt",
      payment_hash: h1,
      hash_algorithm: "sha256",
      expiry: "0x5", // 5 seconds
    }]);
    await new Promise((r) => setTimeout(r, 7000));
    const statusAfterExpiryUnpaid = await rpc("hub", "get_invoice", [{ payment_hash: h1 }]);
    const payAfterExpiry = await rpc("buyer", "send_payment", [{ invoice: inv1.response.result.invoice_address }]);
    const settleAfterExpiryUnpaid = await rpc("hub", "settle_invoice", [{ payment_hash: h1, payment_preimage: p1 }]);

    // Test B: Paid (Received/held) invoice whose invoice `expiry` elapses while TLC is still held!
    const { preimage: p2, sha256Hash: h2 } = randomSecret();
    const inv2 = await rpc("hub", "new_invoice", [{
      amount: "0x3b9aca00",
      description: "Pillar 1a held-past-invoice-expiry test (6s)",
      currency: "Fibt",
      payment_hash: h2,
      hash_algorithm: "sha256",
      expiry: "0x6", // 6 seconds
    }]);
    const pay2 = await rpc("buyer", "send_payment", [{ invoice: inv2.response.result.invoice_address }]);
    const held2 = await waitForInvoiceStatus("hub", h2, ["Received"]);
    await new Promise((r) => setTimeout(r, 8000));
    const statusAfterExpiryHeld = await rpc("hub", "get_invoice", [{ payment_hash: h2 }]);
    const buyerStatusAfterExpiryHeld = await rpc("buyer", "get_payment", [{ payment_hash: h2 }]);
    const settleAfterExpiryHeld = await rpc("hub", "settle_invoice", [{ payment_hash: h2, payment_preimage: p2 }]);
    const finalInv2 = await rpc("hub", "get_invoice", [{ payment_hash: h2 }]);
    const finalPay2 = await waitForPaymentStatus("buyer", h2, ["Success", "Failed"], 10000);
    // Clean up if still held
    if (finalInv2.response?.result?.status === "Received") {
      await rpc("hub", "cancel_invoice", [{ payment_hash: h2 }]);
    }

    const record = {
      unpaid: { h1, inv1, statusAfterExpiryUnpaid, payAfterExpiry, settleAfterExpiryUnpaid },
      heldPastInvoiceExpiry: { h2, inv2, pay2, held2, statusAfterExpiryHeld, buyerStatusAfterExpiryHeld, settleAfterExpiryHeld, finalInv2, finalPay2 },
    };
    saveFixture("1a_1b_expiry_behaviour", record);
    summary.experiments["1a_1b_expiry_behaviour"] = {
      unpaidStatusAfterExpiry: statusAfterExpiryUnpaid.response?.result?.status,
      payAfterExpiryRejected: Boolean(payAfterExpiry.response.error),
      payAfterExpiryError: payAfterExpiry.response.error,
      settleAfterExpiryUnpaidRejected: Boolean(settleAfterExpiryUnpaid.response.error),
      heldStatusAfterInvoiceExpiry: statusAfterExpiryHeld.response?.result?.status,
      buyerPaymentStatusAfterInvoiceExpiry: buyerStatusAfterExpiryHeld.response?.result?.status,
      settleAfterInvoiceExpiryError: settleAfterExpiryHeld.response.error ?? null,
      finalHeldStatusAfterSettleAttempt: finalInv2.response?.result?.status,
      finalBuyerPaymentStatus: finalPay2.status,
    };
    console.log("1a_1b_expiry_behaviour:", summary.experiments["1a_1b_expiry_behaviour"]);
  }

  // --- 1d: Multi-hop buyer -> hub -> seller with hold invoice + fees ---
  {
    const { preimage, sha256Hash } = randomSecret();
    const amountHex = "0x2540be400"; // 100 CKB = 10_000_000_000 shannons
    const inv = await rpc("seller", "new_invoice", [{
      amount: amountHex,
      description: "Pillar 1d multi-hop buyer->hub->seller hold",
      currency: "Fibt",
      payment_hash: sha256Hash,
      hash_algorithm: "sha256",
      expiry: "0x258",
    }]);
    const pay = await rpc("buyer", "send_payment", [{ invoice: inv.response.result.invoice_address }]);
    const held = await waitForInvoiceStatus("seller", sha256Hash, ["Received"]);
    const sellerSettle = await rpc("seller", "settle_invoice", [{ payment_hash: sha256Hash, payment_preimage: preimage }]);
    const paidInv = await waitForInvoiceStatus("seller", sha256Hash, ["Paid"]);
    const paidPay = await waitForPaymentStatus("buyer", sha256Hash, ["Success"]);

    const record = { sha256Hash, amountHex, inv, pay, held, sellerSettle, paidInv, paidPay };
    saveFixture("1d_multihop_hold_settle_fees", record);
    summary.experiments["1d_multihop_hold_settle_fees"] = {
      heldStatus: held.status,
      lockMs: held.elapsedMs,
      settleOk: !sellerSettle.response.error,
      finalInvoiceStatus: paidInv.status,
      finalPaymentStatus: paidPay.status,
      amountShannons: parseInt(amountHex, 16),
      feeShannons: paidPay.last.response?.result?.fee ? parseInt(paidPay.last.response.result.fee, 16) : null,
      feeHex: paidPay.last.response?.result?.fee ?? null,
    };
    console.log("1d_multihop_hold_settle_fees:", summary.experiments["1d_multihop_hold_settle_fees"]);
  }

  saveFixture("summary", summary);
  console.log("\nSaved Pillar 1 fixtures to fixtures/pillar1/");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
