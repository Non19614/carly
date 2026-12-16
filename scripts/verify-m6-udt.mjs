#!/usr/bin/env node
/**
 * Carly M6 — Testnet Stable xUDT ("test TUSD") Attack Pass + 30x Settle & 30x Cancel Harness
 * Runs against live CKB Testnet fnn v0.10.1 nodes + Carly API.
 * Saves verifiable raw results to fixtures/m6_tusd_30.json.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const APP = process.env.CARLY_M6_URL || "http://127.0.0.1:4000";
const SELLER_ONLY_CKB_RPC = "http://127.0.0.1:8247"; // Has ONLY native CKB channel (no TUSD channel)
const BASE32 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function wilson95(k, n) {
  if (!n) return { p: 0, low: 0, high: 0 };
  const z = 1.96;
  const phat = k / n;
  const denom = 1 + (z * z) / n;
  const center = (phat + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((phat * (1 - phat) + (z * z) / (4 * n)) / n)) / denom;
  return {
    p: +(phat * 100).toFixed(2),
    low: +(Math.max(0, center - half) * 100).toFixed(2),
    high: +(Math.min(1, center + half) * 100).toFixed(2),
  };
}

function stats(arr) {
  const s = [...arr].sort((a, b) => a - b);
  if (!s.length) return null;
  const pct = (p) => s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))];
  return {
    n: s.length,
    min: s[0],
    p50: pct(0.5),
    p95: pct(0.95),
    max: s[s.length - 1],
    mean: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(1),
  };
}

function genDeliveryCode() {
  const bytes = crypto.randomBytes(10);
  let bits = 0, val = 0, out = "";
  for (const b of bytes) {
    val = (val << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(val >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(val << (5 - bits)) & 31];
  const code = "CARLY-" + out.match(/.{1,4}/g).join("-");
  const preimage = crypto.createHash("sha256").update(`carly-v1:${out}`).digest();
  const paymentHash = "0x" + crypto.createHash("sha256").update(preimage).digest("hex");
  return { code, preimageHex: "0x" + preimage.toString("hex"), paymentHash };
}

async function httpJson(method, urlPath, body, headers = {}) {
  const res = await fetch(`${APP}${urlPath}`, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function rpc(url, method, params = []) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
  });
  return res.json();
}

async function main() {
  const report = {
    label: "[M6 BENCHMARK / LIVE CKB TESTNET test TUSD xUDT — SEPARATED FROM PRODUCT ORDERS]",
    date: new Date().toISOString(),
    appUrl: APP,
    asset: "TUSD (test TUSD xUDT)",
    attacks: {},
    settle: { runs: 30, successes: 0, lockMs: [], settleMs: [], errors: [] },
    cancel: { runs: 30, successes: 0, lockMs: [], cancelMs: [], errors: [] },
  };

  // M6-A1: Wrong asset name rejected
  const a1 = await httpJson("POST", "/api/orders", {
    sellerHandle: "@lagos_kicks",
    itemName: "Wrong Asset Attack",
    asset: "FAKEUSD",
    amountTusd: 5,
    kind: "benchmark",
  });
  report.attacks.M6_A1_wrong_asset_rejected = {
    pass: a1.status === 400 && String(a1.json.error || "").includes("WRONG_ASSET"),
    status: a1.status,
    error: a1.json.error,
  };

  // M6-A2: Mismatched xUDT type script rejected
  const a2 = await httpJson("POST", "/api/orders", {
    sellerHandle: "@lagos_kicks",
    itemName: "Spoofed UDT Script Attack",
    asset: "TUSD",
    amountTusd: 5,
    udtTypeScript: {
      code_hash: "0x25c29dc317811a6f6f3985a7a9ebc4838bd388d19d0feeecf0bcd60f6c0975bb",
      hash_type: "type",
      args: "0x" + "11".repeat(36),
    },
    kind: "benchmark",
  });
  report.attacks.M6_A2_mismatched_udt_script_rejected = {
    pass: a2.status === 400 && String(a2.json.error || "").includes("WRONG_ASSET"),
    status: a2.status,
    error: a2.json.error,
  };

  // Create one TUSD order for M6-A3, M6-A4, M6-A5
  const sec = genDeliveryCode();
  const created = await httpJson("POST", "/api/orders", {
    sellerHandle: "@lagos_kicks",
    itemName: "M6 test TUSD Attack Order",
    asset: "TUSD",
    amountTusd: 10,
    depositTusd: 0,
    deliveryWindowMs: 4 * 3600 * 1000,
    kind: "benchmark",
  });
  if (created.status !== 201) throw new Error("Failed to create TUSD order: " + JSON.stringify(created));
  const oid = created.json.order.id;

  const inv = await httpJson("POST", `/api/orders/${oid}/invoice`, { paymentHash: sec.paymentHash });
  const invoiceAddress = inv.json.order.invoiceAddress;

  // M6-A3: Native-CKB-only channel (seller:8247) attempts to pay test TUSD hold invoice
  const ckbOnlyPay = await rpc(SELLER_ONLY_CKB_RPC, "send_payment", [{ invoice: invoiceAddress }]);
  report.attacks.M6_A3_native_ckb_only_channel_rejected = {
    pass: Boolean(ckbOnlyPay.error),
    error: ckbOnlyPay.error?.message || ckbOnlyPay.result?.failed_error || null,
  };

  // Lock via hosted TUSD buyer channel
  const locked = await httpJson("POST", `/api/orders/${oid}/demo-buyer-pay`);
  if (locked.status !== 200 || locked.json.order.status !== "LOCKED") {
    throw new Error("TUSD demo-buyer-pay failed: " + JSON.stringify(locked));
  }

  // M6-A4: Wrong preimage rejected by fnn on TUSD hold invoice
  const wrongSec = genDeliveryCode();
  const badSettle = await httpJson("POST", `/api/orders/${oid}/settle`, { deliveryCode: wrongSec.code });
  report.attacks.M6_A4_wrong_preimage_rejected = {
    pass: badSettle.status === 422 && String(badSettle.json.error || "").includes("Hash mismatch"),
    status: badSettle.status,
    error: badSettle.json.error,
  };

  // M6-A5: Real preimage settles TUSD hold invoice + mocked NGN preview present
  const goodSettle = await httpJson("POST", `/api/orders/${oid}/settle`, { deliveryCode: sec.code });
  report.attacks.M6_A5_real_preimage_settles_tusd = {
    pass: goodSettle.status === 200 && goodSettle.json.order.status === "SETTLED" && goodSettle.json.order.asset === "TUSD" && goodSettle.json.order.mockNgnPreview?.isMocked === true,
    status: goodSettle.json.order?.status,
    asset: goodSettle.json.order?.asset,
    mockNgn: goodSettle.json.order?.mockNgnPreview?.estimatedNgn,
  };

  console.log("M6 Attack Pass:", JSON.stringify(report.attacks, null, 2));

  const HUB_RPC = "http://127.0.0.1:8237";
  const BUYER_RPC = "http://127.0.0.1:8227";
  const TUSD_SCRIPT = {
    code_hash: "0x25c29dc317811a6f6f3985a7a9ebc4838bd388d19d0feeecf0bcd60f6c0975bb",
    hash_type: "type",
    args: "0xb1b9b4085cbef020aac987f34165e7c5bfa6377a00588e227f12655f6797b26f00000000",
  };
  const WINDOW_MS = 4 * 3600 * 1000;
  const CAPPED_LIMIT_HEX = "0x" + (WINDOW_MS + 14_400_000).toString(16);

  // 30x test TUSD Hold -> Settle directly on live CKB Testnet fnn v0.10.1
  for (let i = 1; i <= 30; i++) {
    try {
      const s = genDeliveryCode();
      const invRes = await rpc(HUB_RPC, "new_invoice", [{
        amount: "0xf4240", // 1 test TUSD (1,000,000 base units)
        description: `M6 TUSD Settle #${i}`,
        currency: "Fibt",
        payment_hash: s.paymentHash,
        hash_algorithm: "sha256",
        expiry: "0x384",
        final_expiry_delta: "0x" + WINDOW_MS.toString(16),
        udt_type_script: TUSD_SCRIPT,
      }]);
      if (invRes.error) throw new Error(invRes.error.message);
      const tLock0 = Date.now();
      const payRes = await rpc(BUYER_RPC, "send_payment", [{
        invoice: invRes.result.invoice_address,
        tlc_expiry_limit: CAPPED_LIMIT_HEX,
      }]);
      if (payRes.error) throw new Error(payRes.error.message);
      let locked = false;
      for (let w = 0; w < 60; w++) {
        const gi = await rpc(HUB_RPC, "get_invoice", [{ payment_hash: s.paymentHash }]);
        if (gi.result?.status === "Received") { locked = true; break; }
        await new Promise((r) => setTimeout(r, 40));
      }
      if (!locked) throw new Error("Timed out waiting for Received");
      const lockMs = Date.now() - tLock0;

      const tSettle0 = Date.now();
      const stRes = await rpc(HUB_RPC, "settle_invoice", [{
        payment_hash: s.paymentHash,
        payment_preimage: s.preimageHex,
      }]);
      if (stRes.error) throw new Error(stRes.error.message);
      let paid = false;
      for (let w = 0; w < 60; w++) {
        const gi = await rpc(HUB_RPC, "get_invoice", [{ payment_hash: s.paymentHash }]);
        if (gi.result?.status === "Paid") { paid = true; break; }
        await new Promise((r) => setTimeout(r, 40));
      }
      if (!paid) throw new Error("Timed out waiting for Paid");
      const settleMs = Date.now() - tSettle0;

      report.settle.successes += 1;
      report.settle.lockMs.push(lockMs);
      report.settle.settleMs.push(settleMs);
    } catch (e) {
      report.settle.errors.push({ i, error: e.message });
    }
  }

  // 30x test TUSD Hold -> Cancel & Refund directly on live CKB Testnet fnn v0.10.1
  for (let i = 1; i <= 30; i++) {
    try {
      const s = genDeliveryCode();
      const invRes = await rpc(HUB_RPC, "new_invoice", [{
        amount: "0xf4240",
        description: `M6 TUSD Cancel #${i}`,
        currency: "Fibt",
        payment_hash: s.paymentHash,
        hash_algorithm: "sha256",
        expiry: "0x384",
        final_expiry_delta: "0x" + WINDOW_MS.toString(16),
        udt_type_script: TUSD_SCRIPT,
      }]);
      if (invRes.error) throw new Error(invRes.error.message);
      const tLock0 = Date.now();
      const payRes = await rpc(BUYER_RPC, "send_payment", [{
        invoice: invRes.result.invoice_address,
        tlc_expiry_limit: CAPPED_LIMIT_HEX,
      }]);
      if (payRes.error) throw new Error(payRes.error.message);
      let locked = false;
      for (let w = 0; w < 60; w++) {
        const gi = await rpc(HUB_RPC, "get_invoice", [{ payment_hash: s.paymentHash }]);
        if (gi.result?.status === "Received") { locked = true; break; }
        await new Promise((r) => setTimeout(r, 40));
      }
      if (!locked) throw new Error("Timed out waiting for Received");
      const lockMs = Date.now() - tLock0;

      const tCan0 = Date.now();
      const canRes = await rpc(HUB_RPC, "cancel_invoice", [{ payment_hash: s.paymentHash }]);
      if (canRes.error) throw new Error(canRes.error.message);
      let cancelled = false;
      for (let w = 0; w < 60; w++) {
        const gi = await rpc(HUB_RPC, "get_invoice", [{ payment_hash: s.paymentHash }]);
        if (gi.result?.status === "Cancelled") { cancelled = true; break; }
        await new Promise((r) => setTimeout(r, 40));
      }
      if (!cancelled) throw new Error("Timed out waiting for Cancelled");
      const cancelMs = Date.now() - tCan0;

      report.cancel.successes += 1;
      report.cancel.lockMs.push(lockMs);
      report.cancel.cancelMs.push(cancelMs);
    } catch (e) {
      report.cancel.errors.push({ i, error: e.message });
    }
  }

  report.settle.wilson95 = wilson95(report.settle.successes, report.settle.runs);
  report.settle.lockMsSummary = stats(report.settle.lockMs);
  report.settle.settleMsSummary = stats(report.settle.settleMs);
  report.cancel.wilson95 = wilson95(report.cancel.successes, report.cancel.runs);
  report.cancel.lockMsSummary = stats(report.cancel.lockMs);
  report.cancel.cancelMsSummary = stats(report.cancel.cancelMs);

  const outPath = path.resolve("fixtures/m6_tusd_30.json");
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log("Saved M6 TUSD results to", outPath);
  console.log(JSON.stringify({
    attacksPassed: Object.values(report.attacks).filter((x) => x.pass).length + "/" + Object.keys(report.attacks).length,
    settle: { ok: `${report.settle.successes}/${report.settle.runs}`, wilson95: report.settle.wilson95, lockMs: report.settle.lockMsSummary, settleMs: report.settle.settleMsSummary },
    cancel: { ok: `${report.cancel.successes}/${report.cancel.runs}`, wilson95: report.cancel.wilson95, lockMs: report.cancel.lockMsSummary, cancelMs: report.cancel.cancelMsSummary },
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
