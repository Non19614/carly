#!/usr/bin/env node
/**
 * Seller Withdrawal (CKB Testnet L1 Payout) — 10-Check Live Attack & Concurrency Pass
 * Runs against CARLY_PUBLIC_URL (default https://carly-five.vercel.app) + local unit checks for empty float & restart reconciliation.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PayoutService } from "../packages/escrow-core/payout-service.mjs";

const BASE = (process.env.CARLY_PUBLIC_URL || "https://carly-five.vercel.app").replace(/\/+$/, "");

function sha256Hex(buf) {
  return "0x" + crypto.createHash("sha256").update(buf).digest("hex");
}

function makeBuyerSecret() {
  const raw = crypto.randomBytes(32);
  const preimageHex = "0x" + raw.toString("hex");
  const paymentHash = sha256Hex(raw);
  return { preimageHex, paymentHash };
}

async function req(method, p, body, headers = {}) {
  const res = await fetch(`${BASE}${p}`, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json };
}

const results = [];
function record(id, name, pass, detail) {
  results.push({ id, name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"} [${id}] ${name}: ${JSON.stringify(detail)}`);
}

async function main() {
  const health = await req("GET", "/api/health");
  const demoAddr = health.json?.demoPayoutAddress;
  if (!demoAddr) throw new Error(`Missing demoPayoutAddress on ${BASE}/api/health`);

  // Helper: create + lock an order
  async function createAndLock(amountCkb, depositCkb = 0) {
    const s1 = crypto.randomBytes(32);
    const h1 = depositCkb > 0 ? sha256Hex(s1) : null;
    const c = await req("POST", "/api/orders", {
      sellerHandle: "@payout_test",
      itemName: `Payout Test ${amountCkb} CKB`,
      amountCkb,
      depositCkb,
      depositPaymentHash: h1,
      deliveryWindowMs: 4 * 3600 * 1000,
      kind: "benchmark",
    });
    if (c.status !== 201) throw new Error(`create failed: ${c.status} ${JSON.stringify(c.json)}`);
    const id = c.json.order.id;
    const selTok = c.json.sellerToken;
    const sec = makeBuyerSecret();
    const inv = await req("POST", `/api/orders/${id}/invoice`, { paymentHash: sec.paymentHash });
    if (inv.status !== 200) throw new Error(`invoice failed: ${inv.status}`);
    const pay = await req("POST", `/api/orders/${id}/demo-buyer-pay`, {});
    if (pay.status !== 200) throw new Error(`demo-buyer-pay failed: ${pay.status} ${JSON.stringify(pay.json)}`);
    return { id, selTok, s1Hex: "0x" + s1.toString("hex"), sec };
  }

  // 1. Create a 100 CKB order (locked, NOT yet settled)
  const ord100 = await createAndLock(100, 10);

  // P1: No token -> 401
  const noTok = await req("POST", `/api/orders/${ord100.id}/withdraw`, { address: demoAddr });
  record("P1", "No seller token rejected (401)", noTok.status === 401, { status: noTok.status });

  // P2: Wrong token -> 403
  const badTok = await req(
    "POST",
    `/api/orders/${ord100.id}/withdraw`,
    { address: demoAddr },
    { "X-Carly-Seller-Token": "sel_wrong_token_0000" }
  );
  record("P2", "Wrong seller token rejected (403)", badTok.status === 403, { status: badTok.status });

  // P3: Withdraw before settlement -> 409
  const preSettle = await req(
    "POST",
    `/api/orders/${ord100.id}/withdraw`,
    { address: demoAddr },
    { "X-Carly-Seller-Token": ord100.selTok }
  );
  record("P3", "Withdraw before settlement rejected (409)", preSettle.status === 409, {
    status: preSettle.status,
    error: preSettle.json?.error,
  });

  // Dispatch + Settle ord100
  await req("POST", `/api/orders/${ord100.id}/dispatch`, { depositPreimage: ord100.s1Hex }, { "X-Carly-Seller-Token": ord100.selTok });
  const settled100 = await req("POST", `/api/orders/${ord100.id}/settle`, { preimageHex: ord100.sec.preimageHex });
  if (settled100.status !== 200) throw new Error(`settle 100 failed: ${settled100.status}`);

  // P4: Tampered amount in request -> 400
  const tampered = await req(
    "POST",
    `/api/orders/${ord100.id}/withdraw`,
    { address: demoAddr, amountCkb: 500 },
    { "X-Carly-Seller-Token": ord100.selTok }
  );
  record("P4", "Tampered amount rejected (400)", tampered.status === 400, {
    status: tampered.status,
    error: tampered.json?.error,
  });

  // P5: Invalid & mainnet (ckb1...) address rejected -> 400
  const mainnetAddr = "ckb1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqtluwtr2kvklhu2q5kz9fsedtmsvummjtq0l3l65";
  const rMain = await req("POST", `/api/orders/${ord100.id}/withdraw`, { address: mainnetAddr }, { "X-Carly-Seller-Token": ord100.selTok });
  const rBad = await req("POST", `/api/orders/${ord100.id}/withdraw`, { address: "ckt1malformed" }, { "X-Carly-Seller-Token": ord100.selTok });
  record("P5", "Mainnet (ckb1) and malformed addresses rejected (400)", rMain.status === 400 && rBad.status === 400, {
    mainnetStatus: rMain.status,
    malformedStatus: rBad.status,
  });

  // P6: Below-minimum amount (20 CKB < 61 CKB min capacity) -> 400
  const ord20 = await createAndLock(20, 0);
  await req("POST", `/api/orders/${ord20.id}/settle`, { preimageHex: ord20.sec.preimageHex });
  const rMin = await req("POST", `/api/orders/${ord20.id}/withdraw`, { address: demoAddr }, { "X-Carly-Seller-Token": ord20.selTok });
  record("P6", "Below-minimum output (< 61 CKB) rejected (400)", rMin.status === 400 && String(rMin.json?.error || "").includes("61 CKB"), {
    status: rMin.status,
    error: rMin.json?.error,
  });

  // P7: 20 parallel requests -> exactly ONE tx broadcast!
  const parallel = await Promise.all(
    Array.from({ length: 20 }, () =>
      req("POST", `/api/orders/${ord100.id}/withdraw`, { useDemoAddress: true }, { "X-Carly-Seller-Token": ord100.selTok })
    )
  );
  const okParallel = parallel.filter((r) => r.status === 200);
  const uniqueTxHashes = [...new Set(okParallel.map((r) => r.json?.payout?.txHash).filter(Boolean))];
  const firstTxHash = uniqueTxHashes[0] || null;
  record("P7", "20 parallel withdraw requests produce exactly ONE tx", okParallel.length === 20 && uniqueTxHashes.length === 1, {
    http200Count: okParallel.length,
    uniqueTxHashes,
    explorerUrl: firstTxHash ? `https://pudge.explorer.nervos.org/transaction/${firstTxHash}` : null,
  });

  // P8: Second sequential withdraw -> idempotent, exact same txHash, no second tx
  const second = await req(
    "POST",
    `/api/orders/${ord100.id}/withdraw`,
    { useDemoAddress: true },
    { "X-Carly-Seller-Token": ord100.selTok }
  );
  record(
    "P8",
    "Second sequential withdraw is idempotent (same txHash)",
    second.status === 200 && second.json?.idempotent === true && second.json?.payout?.txHash === firstTxHash,
    { idempotent: second.json?.idempotent, txHash: second.json?.payout?.txHash }
  );

  // P9: Verify log privacy (no raw ckt1 address) + on-chain tx amount match via /api/ckb-rpc
  const logRes = await req("GET", "/api/verify-log");
  const rawLogStr = JSON.stringify(logRes.json || {});
  const payoutEv = (logRes.json?.events || []).find((e) => e.type === "PAYOUT_SENT" && e.txHash === firstTxHash);
  const rpcTx = firstTxHash
    ? await req("POST", "/api/ckb-rpc", { id: 1, jsonrpc: "2.0", method: "get_transaction", params: [firstTxHash] })
    : null;
  const onChainMatch = Boolean(
    payoutEv &&
      (rpcTx?.json?.result?.transaction?.outputs || []).some(
        (o) => BigInt(o.capacity || "0") === BigInt(payoutEv.amountShannons || "0")
      )
  );
  record("P9", "PAYOUT_SENT logged without raw address & verified on-chain via /api/ckb-rpc", Boolean(payoutEv) && !rawLogStr.includes(demoAddr) && onChainMatch, {
    hasSaltedHash: Boolean(payoutEv?.saltedAddressHash),
    rawAddressLeaked: rawLogStr.includes(demoAddr),
    onChainMatch,
    amountShannons: payoutEv?.amountShannons,
  });

  // P10: Empty payout float (graceful 503 + retryable) & restart mid-payout reconciliation (isolated temp dir)
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "carly-payout-test-"));
  const emptyKey = "0x" + crypto.randomBytes(32).toString("hex");
  const svcEmpty = new PayoutService({
    dataDir: tmpDir,
    payoutKeyHex: emptyKey,
    demoAddress: demoAddr,
  });
  const fakeOrder = {
    id: "ord_empty_float_test_0001",
    status: "SETTLED",
    asset: "CKB",
    amountShannons: "10000000000",
    depositShannons: "0",
    depositStatus: "NONE",
  };
  let emptyErrStatus = null;
  try {
    await svcEmpty.withdrawOrder(fakeOrder, { useDemoAddress: true });
  } catch (e) {
    emptyErrStatus = e.statusCode;
  }
  const failedState = svcEmpty.getPayoutForOrder(fakeOrder.id)?.status;

  // Simulate restart mid-payout with a persisted REQUESTED record that already has a real on-chain txHash
  const payoutsFile = path.join(tmpDir, "payouts.json");
  const pMap = JSON.parse(fs.readFileSync(payoutsFile, "utf8"));
  pMap["ord_crash_mid_payout_0002"] = {
    orderId: "ord_crash_mid_payout_0002",
    status: "REQUESTED",
    settledTotalShannons: "10000000000",
    netAmountShannons: "9999800000",
    saltedAddressHash: "0x" + "11".repeat(32),
    txHash: firstTxHash,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(payoutsFile, JSON.stringify(pMap, null, 2));
  const svcRestarted = new PayoutService({ dataDir: tmpDir, payoutKeyHex: emptyKey, demoAddress: demoAddr });
  await svcRestarted.reconcilePendingPayouts();
  const reconciledStatus = svcRestarted.getPayoutForOrder("ord_crash_mid_payout_0002")?.status;
  fs.rmSync(tmpDir, { recursive: true, force: true });

  record(
    "P10",
    "Empty float fails gracefully (503 FAILED) & restart reconciles mid-payout tx before rebroadcast",
    emptyErrStatus === 503 && failedState === "FAILED" && (reconciledStatus === "SENT" || reconciledStatus === "CONFIRMED"),
    { emptyErrStatus, failedState, reconciledStatus }
  );

  const passed = results.filter((r) => r.pass).length;
  console.log(`\nPAYOUT ATTACK PASS: ${passed}/${results.length}`);
  console.log(`ORDER_ID_FOR_REDEPLOY_TEST=${ord100.id}`);
  console.log(`TX_HASH_FOR_REDEPLOY_TEST=${firstTxHash}`);
  fs.writeFileSync(
    "fixtures/payout_attack_pass.json",
    JSON.stringify({ baseUrl: BASE, date: new Date().toISOString(), passed, total: results.length, results }, null, 2)
  );
  process.exit(passed === results.length ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
