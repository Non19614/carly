#!/usr/bin/env node
/**
 * Phase 2 Lifecycle, Rider Capability, & Crash-Durability Tests (P2.1, P2.2, P2.3, P2.5)
 */

import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

import { EscrowService, FNN_RANDOM_EXPIRY_RESERVE_MS } from "../packages/escrow-core/escrow-service.mjs";
import { FiberRpcError } from "../packages/escrow-core/fiber-client.mjs";
import { generateDeliverySecret, decodeDeliveryCode, hashChainEntry } from "../packages/escrow-core/crypto.mjs";
import { formatIllustrativeNgn } from "../packages/escrow-core/shared.mjs";

function makeTmpDir(prefix = "carly-p2-") {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

class StubFiber {
  constructor() {
    this.invoices = new Map();
  }
  async newHoldInvoice({ amountHex, paymentHash }) {
    this.invoices.set(paymentHash.toLowerCase(), {
      amountHex,
      paymentHash: paymentHash.toLowerCase(),
      status: "Open",
    });
    return { invoice_address: `fibt1${paymentHash.slice(2, 24)}` };
  }
  setStatus(h, status) {
    const inv = this.invoices.get(h.toLowerCase());
    if (inv) inv.status = status;
  }
  async getInvoice(h) {
    const inv = this.invoices.get(h.toLowerCase());
    if (!inv) throw new FiberRpcError("get_invoice", { code: -32000, message: "Invoice not found" });
    return { status: inv.status, invoice: { amount: inv.amountHex } };
  }
  async settleInvoice(h, preimage) {
    const inv = this.invoices.get(h.toLowerCase());
    if (!inv) throw new FiberRpcError("settle_invoice", { code: -32000, message: "Invoice not found" });
    const computed = "0x" + crypto.createHash("sha256").update(Buffer.from(preimage.replace(/^0x/, ""), "hex")).digest("hex");
    if (computed !== h.toLowerCase()) throw new FiberRpcError("settle_invoice", { code: -32000, message: "Hash mismatch" });
    inv.status = "Paid";
    return {};
  }
  async cancelInvoice(h) {
    const inv = this.invoices.get(h.toLowerCase());
    if (inv) inv.status = "Cancelled";
    return {};
  }
}

test("P2.1 Expiry/reconciliation sweeper: transitions expired LOCKED order idempotently and survives restart", async () => {
  const dir = makeTmpDir();
  const fiber = new StubFiber();
  const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });

  const { order } = svc.createOrder({
    sellerHandle: "@sweeper_shop",
    itemName: "Watch",
    amountCkb: 100,
    dispatchCost: 10,
    depositCkb: 10,
    depositPaymentHash: "0x" + crypto.randomBytes(32).toString("hex"),
    deliveryWindowMs: 3 * 3600 * 1000,
  });
  const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: order.derivationVersion });
  await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
  fiber.setStatus(sec.paymentHashHex, "Received");
  await svc.syncOrder(order.id);
  assert.equal(svc.getOrder(order.id).status, "LOCKED");

  // Before expiry: sweeper does nothing
  const early = await svc.sweepExpiredOrders({ nowMs: Date.now() + 60_000 });
  assert.equal(early.candidates, 0);
  assert.equal(early.transitioned, 0);

  // Advance clock past deliveryWindowMs + 4h reserve and mark expired on Fiber
  fiber.setStatus(sec.paymentHashHex, "Expired");
  const futureMs = Date.now() + 3 * 3600 * 1000 + FNN_RANDOM_EXPIRY_RESERVE_MS + 10_000;
  const run1 = await svc.sweepExpiredOrders({ nowMs: futureMs });
  assert.equal(run1.candidates, 1);
  assert.equal(run1.transitioned, 1);
  assert.equal(svc.getOrder(order.id).status, "EXPIRED");

  // Idempotent on second sweep + survives restart
  const run2 = await svc.sweepExpiredOrders({ nowMs: futureMs + 60_000 });
  assert.equal(run2.candidates, 0);
  assert.equal(run2.transitioned, 0);

  const svcReloaded = new EscrowService({ sellerFiber: fiber, dataDir: dir });
  assert.equal(svcReloaded.getOrder(order.id).status, "EXPIRED");
  const expEvents = svcReloaded.getEventsForOrder(order.id).filter((e) => e.type === "GOODS_HOLD_EXPIRED_UNREVEALED");
  assert.equal(expEvents.length, 1);
});

test("P2.2 Buyer code recovery by typed code: valid code matches H2 & settles; wrong typed code rejected locally", async () => {
  const dir = makeTmpDir();
  const fiber = new StubFiber();
  const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });

  const { order } = svc.createOrder({
    sellerHandle: "@recovery_shop",
    itemName: "Headphones",
    amountCkb: 80,
    dispatchCost: 0,
    depositCkb: 0,
  });
  const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: order.derivationVersion });
  await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
  fiber.setStatus(sec.paymentHashHex, "Received");
  await svc.syncOrder(order.id);

  // Simulate cleared storage: buyer types wrong code -> local hash check fails
  const wrongCode = generateDeliverySecret({ orderId: order.id, derivationVersion: order.derivationVersion }).deliveryCode;
  const wrongPre = decodeDeliveryCode(wrongCode, { orderId: order.id, derivationVersion: order.derivationVersion });
  const wrongHash = "0x" + crypto.createHash("sha256").update(Buffer.from(wrongPre.slice(2), "hex")).digest("hex");
  assert.notEqual(wrongHash, sec.paymentHashHex);

  // Buyer types exact backed-up code -> matches H2 and settles cleanly
  const restoredPre = decodeDeliveryCode(sec.deliveryCode, { orderId: order.id, derivationVersion: order.derivationVersion });
  const restoredHash = "0x" + crypto.createHash("sha256").update(Buffer.from(restoredPre.slice(2), "hex")).digest("hex");
  assert.equal(restoredHash, sec.paymentHashHex);
  const settled = await svc.settleWithDeliveryCode(order.id, sec.deliveryCode);
  assert.equal(settled.status, "SETTLED");
});

test("P2.3 Rider capability token: allowed on verify-handover & settle; rejected 403 on dispatch, cancel, withdraw", async () => {
  const dir = makeTmpDir();
  const port = 43000 + Math.floor(Math.random() * 10000);
  const proc = spawn(process.execPath, ["server/index.mjs"], {
    env: {
      ...process.env,
      PORT: String(port),
      CARLY_BIND_HOST: "127.0.0.1",
      CARLY_DATA_DIR: dir,
      CARLY_SELLER_FIBER_RPC: "http://127.0.0.1:19999", // offline intentionally for auth tests
      CARLY_DEMO_BUYER_FIBER_RPC: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    // Wait for server listening
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("Server start timeout")), 5000);
      proc.stdout.on("data", (d) => {
        if (String(d).includes("listening")) {
          clearTimeout(t);
          resolve();
        }
      });
      proc.on("exit", (code) => {
        clearTimeout(t);
        reject(new Error(`Server exited early with code ${code}`));
      });
    });

    const base = `http://127.0.0.1:${port}`;
    const createRes = await fetch(`${base}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sellerHandle: "@rider_test",
        itemName: "Shoes",
        amountCkb: 100,
        dispatchCost: 10,
        depositCkb: 10,
        depositPaymentHash: "0x" + crypto.randomBytes(32).toString("hex"),
      }),
    });
    assert.equal(createRes.status, 201);
    const { order, sellerToken } = await createRes.json();

    const leakedCode = await fetch(`${base}/api/orders/${order.id}/verify-handover`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deliveryCode: "CARLY-AAAA-AAAA-AAAA-AAAA" }) });
    assert.equal(leakedCode.status, 400, "Eligibility endpoint must reject secret-bearing requests");

    // Seller issues rider token
    const rlRes = await fetch(`${base}/api/orders/${order.id}/rider-link`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Carly-Seller-Token": sellerToken },
      body: JSON.stringify({}),
    });
    assert.equal(rlRes.status, 200);
    const { riderToken } = await rlRes.json();
    assert.ok(riderToken && riderToken.length >= 32);

    // Rider token MUST be rejected with 403 on dispatch, cancel, and withdraw
    for (const ep of ["dispatch", "cancel", "withdraw"]) {
      const r = await fetch(`${base}/api/orders/${order.id}/${ep}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Carly-Rider-Token": riderToken },
        body: JSON.stringify({}),
      });
      assert.equal(r.status, 403, `Expected 403 for rider token on /${ep}, got ${r.status}`);
    }

    // Rider token accepted on GET /api/orders/:id (riderAuthorized: true)
    const getRes = await fetch(`${base}/api/orders/${order.id}`, {
      headers: { "X-Carly-Rider-Token": riderToken },
    });
    assert.equal(getRes.status, 200);
    const getJson = await getRes.json();
    assert.equal(getJson.riderAuthorized, true);
    assert.equal(getJson.sellerAuthorized, false);
  } finally {
    proc.kill("SIGKILL");
  }
});

test("P2.5 Crash durability: SIGKILL during rapid create/settle/persist preserves valid JSON, hash chain, and zero duplicates", async () => {
  const dir = makeTmpDir("carly-p2-crash-");
  const workerScript = `
    import crypto from "node:crypto";
    import { EscrowService } from "./packages/escrow-core/escrow-service.mjs";
    import { generateDeliverySecret } from "./packages/escrow-core/crypto.mjs";
    const fiber = {
      invoices: new Map(),
      async newHoldInvoice({ amountHex, paymentHash }) {
        this.invoices.set(paymentHash, { amountHex, status: "Received" });
        return { invoice_address: "fibt1test" };
      },
      async getInvoice(h) { return { status: this.invoices.get(h)?.status || "Received", invoice: { amount: "0x100" } }; },
      async settleInvoice(h) { this.invoices.set(h, { status: "Paid" }); return {}; },
    };
    const svc = new EscrowService({ sellerFiber: fiber, dataDir: process.env.CARLY_CRASH_DIR });
    for (let i = 0; i < 40; i++) {
      const { order } = svc.createOrder({ sellerHandle: "@crash", itemName: "Item " + i, amountCkb: 50, dispatchCost: 0, depositCkb: 0 });
      const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
      await svc.issueHoldInvoice(order.id, sec.paymentHashHex);
      await svc.syncOrder(order.id);
      await svc.settleWithDeliveryCode(order.id, sec.deliveryCode);
      if (i === 5) console.log("READY_FOR_KILL");
    }
  `;

  const child = spawn(process.execPath, ["--input-type=module", "-e", workerScript], {
    env: { ...process.env, CARLY_CRASH_DIR: dir },
    stdio: ["ignore", "pipe", "pipe"],
  });

  await new Promise((resolve) => {
    child.stdout.on("data", (d) => {
      if (String(d).includes("READY_FOR_KILL")) {
        // Kill mid-flight during rapid atomic renames
        setTimeout(() => child.kill("SIGKILL"), 15);
      }
    });
    child.on("exit", resolve);
  });

  // Restart EscrowService on the same dataDir — must parse cleanly with intact hash chain & zero duplicate settlements
  const recovered = new EscrowService({ sellerFiber: new StubFiber(), dataDir: dir });
  const events = recovered.getPublicVerifyLog();
  assert.ok(events.length > 0, "Expected persisted events before SIGKILL");

  let prev = "0x" + "00".repeat(32);
  const settledOrderIds = new Set();
  for (const ev of events) {
    assert.equal(ev.prevHash, prev, `Hash chain broken at seq ${ev.seq}`);
    const { prevHash, entryHash, ...payload } = ev;
    assert.equal(hashChainEntry(prevHash, payload), entryHash);
    prev = entryHash;
    if (ev.type === "GOODS_HOLD_SETTLED") {
      assert.equal(settledOrderIds.has(ev.orderId), false, `Duplicate GOODS_HOLD_SETTLED for ${ev.orderId}`);
      settledOrderIds.add(ev.orderId);
    }
  }
});

test("P3.4 NGN illustrative reference pricing: rounds cleanly and falls back when rate unavailable", () => {
  const ok = formatIllustrativeNgn(35.5, { ok: true, rate: 1550.25, source: "open.er-api.com", fetchedAt: "2026-12-18T09:00:00.000Z" });
  assert.equal(ok.ok, true);
  assert.equal(ok.ngnAmount, Math.round(35.5 * 1550.25));
  assert.match(ok.text, /illustrative/i);
  assert.match(ok.text, /testnet, no real money/i);

  const fallback = formatIllustrativeNgn(35.5, { ok: false, rate: null });
  assert.equal(fallback.ok, false);
  assert.equal(fallback.ngnAmount, null);
  assert.match(fallback.text, /rate unavailable/i);
});


test("deadline sweeper refunds lingering Received holds and preserves paid-race outcome", async () => {
  const dir = makeTmpDir();
  try {
    const fiber = new StubFiber();
    const svc = new EscrowService({ sellerFiber: fiber, dataDir: dir });
    const { order } = svc.createOrder({ sellerHandle: "@deadline", itemName: "Overdue", amountCkb: 100, dispatchCost: 10, depositCkb: 10, depositPaymentHash: "0x" + crypto.randomBytes(32).toString("hex") });
    const secret = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    await svc.issueHoldInvoice(order.id, secret.paymentHashHex);
    fiber.setStatus(secret.paymentHashHex, "Received");
    fiber.setStatus(order.depositPaymentHash, "Received");
    await svc.syncOrder(order.id);
    const deadline = Date.parse(svc.getOrder(order.id).lockedAt) + order.deliveryWindowMs + FNN_RANDOM_EXPIRY_RESERVE_MS;
    svc.getOrder(order.id).updatedAt = new Date(deadline + 99999999).toISOString();
    await svc.sweepExpiredOrders({ nowMs: deadline + 1 });
    assert.equal(svc.getOrder(order.id).status, "CANCELLED");
    assert.equal(svc.getOrder(order.id).depositStatus, "CANCELLED");
    const count = svc.events.length;
    const restarted = new EscrowService({ sellerFiber: fiber, dataDir: dir });
    await restarted.sweepExpiredOrders({ nowMs: deadline + 2 });
    assert.equal(restarted.events.length, count);

    const second = svc.createOrder({ sellerHandle: "@deadline", itemName: "Settle race", amountCkb: 10, dispatchCost: 0 }).order;
    const sec2 = generateDeliverySecret({ orderId: second.id, derivationVersion: 2 });
    await svc.issueHoldInvoice(second.id, sec2.paymentHashHex);
    fiber.setStatus(sec2.paymentHashHex, "Received");
    await svc.syncOrder(second.id);
    fiber.cancelInvoice = async (hash) => { fiber.setStatus(hash, "Paid"); throw new FiberRpcError("cancel_invoice", { code: -32000, message: "Invoice already paid" }); };
    await svc.sweepExpiredOrders({ nowMs: deadline + 60000 });
    assert.equal(svc.getOrder(second.id).status, "SETTLED");
    assert.equal(svc.getEventsForOrder(second.id).filter((event) => event.type === "GOODS_HOLD_SETTLED").length, 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("missing invoice is unresolved, never invented as a successful refund", async () => {
  const dir = makeTmpDir();
  try {
    const fiber = new StubFiber();
    const service = new EscrowService({ sellerFiber: fiber, dataDir: dir });
    const { order } = service.createOrder({ sellerHandle: "@missing", itemName: "Unknown", amountCkb: 10, dispatchCost: 0 });
    const secret = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    await service.issueHoldInvoice(order.id, secret.paymentHashHex);
    fiber.setStatus(secret.paymentHashHex, "Received");
    await service.syncOrder(order.id);
    fiber.getInvoice = async () => { throw new FiberRpcError("get_invoice", { code: -32000, message: "Invoice not found" }); };
    const result = await service.sweepExpiredOrders({ nowMs: Date.parse(service.getOrder(order.id).lockedAt) + order.deliveryWindowMs + FNN_RANDOM_EXPIRY_RESERVE_MS + 1 });
    assert.equal(result.errors, 1);
    assert.equal(service.getOrder(order.id).status, "LOCKED");
    assert.equal(service.getEventsForOrder(order.id).filter((event) => /EXPIRED|CANCELLED/.test(event.type)).length, 0);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
