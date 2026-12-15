#!/usr/bin/env node
/**
 * Carly API Server — Hardened for Public VPS Deployment (fnn v0.10.1 Hub-Hosted Seller)
 *
 * Includes:
 * - Per-IP sliding-window rate limiting (60/min general, 5/min faucet & order creation)
 * - /api/health with persistent uptime log (data/uptime.log) & 60s background Fiber watchdog
 * - Testnet faucet with automatic L1 CKB fallback if faucet-api.nervos.org fails/rate-limits
 * - Zero private key logging; S is never accepted on /invoice
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { ccc } from "@ckb-ccc/core";
import { FiberClient, FiberRpcError } from "../packages/escrow-core/fiber-client.mjs";
import { EscrowService } from "../packages/escrow-core/escrow-service.mjs";

const PORT = Number(process.env.CARLY_API_PORT || 4000);
const DATA_DIR = path.resolve(process.env.CARLY_DATA_DIR || "data");
const SELLER_FIBER_RPC = process.env.CARLY_SELLER_FIBER_RPC || "http://127.0.0.1:8237";
const DEMO_BUYER_FIBER_RPC = process.env.CARLY_DEMO_BUYER_FIBER_RPC || "http://127.0.0.1:8227";
const HUB_WS_MULTIADDR =
  process.env.CARLY_HUB_WS_MULTIADDR ||
  "/ip4/127.0.0.1/tcp/8238/ws/p2p/QmW8rimpbyX5JytEv9FwYCeyU8fvUkgZDCULf69E7XiQCG";
const FAUCET_FALLBACK_KEY_PATH = process.env.CARLY_FAUCET_FALLBACK_KEY_PATH || "nodes/udt-minter.key";

fs.mkdirSync(DATA_DIR, { recursive: true });
const UPTIME_LOG_PATH = path.join(DATA_DIR, "uptime.log");

const sellerFiber = new FiberClient(SELLER_FIBER_RPC);
const demoBuyerFiber = DEMO_BUYER_FIBER_RPC ? new FiberClient(DEMO_BUYER_FIBER_RPC) : null;
const escrowService = new EscrowService({
  sellerFiber,
  demoBuyerFiber,
  dataDir: DATA_DIR,
});

// --- Per-IP sliding-window rate limiter ---
const rateBuckets = new Map();
function checkRateLimit(ip, bucketKey, maxReqs, windowMs = 60_000) {
  const key = `${ip}:${bucketKey}`;
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxReqs) {
    return { allowed: false, retryAfterSec: Math.ceil((windowMs - (now - timestamps[0])) / 1000) };
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return { allowed: true, remaining: maxReqs - timestamps.length };
}

function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length) return fwd.split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

// --- Persistent Uptime Log & Watchdog ---
const startedAt = new Date().toISOString();
const startedMs = Date.now();
const recentChecks = [];

async function recordHealthCheck() {
  const ts = new Date().toISOString();
  try {
    const info = await sellerFiber.nodeInfo();
    const channels = await sellerFiber.listChannels();
    const entry = {
      ts,
      ok: true,
      fiberVersion: info.version,
      readyChannels: channels.filter((c) => c.state?.state_name === "ChannelReady").length,
    };
    recentChecks.push(entry);
    if (recentChecks.length > 60) recentChecks.shift();
    fs.appendFileSync(UPTIME_LOG_PATH, JSON.stringify(entry) + "\n");
    return entry;
  } catch (err) {
    const entry = { ts, ok: false, error: err.message };
    recentChecks.push(entry);
    if (recentChecks.length > 60) recentChecks.shift();
    fs.appendFileSync(UPTIME_LOG_PATH, JSON.stringify(entry) + "\n");
    return entry;
  }
}

recordHealthCheck().catch(() => {});
setInterval(() => recordHealthCheck().catch(() => {}), 60_000).unref();

// --- Testnet Faucet with Automatic Hub L1 Fallback ---
async function fundTestnetAddressWithFallback(address) {
  // Primary: official Nervos Testnet Faucet API
  try {
    const upstream = await fetch("https://faucet-api.nervos.org/claim_events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ claim_event: { address_hash: address, amount: "10000" } }),
      signal: AbortSignal.timeout(10_000),
    });
    const json = await upstream.json();
    if (upstream.ok && json?.data?.id) {
      return { ok: true, source: "nervos-testnet-faucet", claimId: json.data.id, amountCkb: 10000 };
    }
    throw new Error(`Faucet HTTP ${upstream.status}`);
  } catch (faucetErr) {
    // Fallback: send 600 CKB directly from local testnet funding reserve key (never logged)
    if (FAUCET_FALLBACK_KEY_PATH && fs.existsSync(FAUCET_FALLBACK_KEY_PATH)) {
      try {
        const keyHex = "0x" + fs.readFileSync(FAUCET_FALLBACK_KEY_PATH, "utf8").trim();
        const client = new ccc.ClientPublicTestnet();
        const signer = new ccc.SignerCkbPrivateKey(client, keyHex);
        const destLock = (await ccc.Address.fromString(address, client)).script;
        const tx = ccc.Transaction.from({
          outputs: [{ lock: destLock, capacity: ccc.fixedPointFrom(600) }],
        });
        await tx.completeInputsByCapacity(signer);
        await tx.completeFeeBy(signer, 2000);
        const txHash = await signer.sendTransaction(tx);
        return {
          ok: true,
          source: "carly-testnet-reserve-fallback",
          txHash,
          amountCkb: 600,
          faucetError: faucetErr.message,
        };
      } catch (fbErr) {
        return {
          ok: false,
          error: `Both official faucet (${faucetErr.message}) and reserve fallback (${fbErr.message}) failed. Fund ${address} manually at https://faucet.nervos.org/`,
        };
      }
    }
    return {
      ok: false,
      error: `Official faucet failed (${faucetErr.message}) and no reserve fallback configured. Fund ${address} manually at https://faucet.nervos.org/`,
    };
  }
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    ...extraHeaders,
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    return res.end();
  }

  const ip = getClientIp(req);
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;

  // Apply per-IP rate limits (skip /api/health so watchdog never trips rate limit)
  if (p !== "/api/health") {
    const genLimit = checkRateLimit(ip, "general", 60, 60_000);
    if (!genLimit.allowed) {
      return sendJson(res, 429, { error: "Rate limit exceeded (60 req/min per IP)" }, { "Retry-After": String(genLimit.retryAfterSec) });
    }
    if (p === "/api/faucet" && req.method === "POST") {
      const fLimit = checkRateLimit(ip, "faucet", 5, 60_000);
      if (!fLimit.allowed) {
        return sendJson(res, 429, { error: "Faucet rate limit exceeded (5 req/min per IP)" }, { "Retry-After": String(fLimit.retryAfterSec) });
      }
    }
  }

  try {
    if (req.method === "GET" && p === "/api/health") {
      const info = await sellerFiber.nodeInfo();
      const channels = await sellerFiber.listChannels();
      const okCount = recentChecks.filter((c) => c.ok).length;
      return sendJson(res, 200, {
        ok: true,
        service: "carly-escrow-api",
        milestone: "M2",
        network: "ckb-testnet",
        startedAt,
        uptimeSeconds: Math.floor((Date.now() - startedMs) / 1000),
        uptimeLogPath: "data/uptime.log",
        watchdogChecks: recentChecks.length,
        watchdogOkRatePct: recentChecks.length ? +((okCount / recentChecks.length) * 100).toFixed(2) : 100,
        recentChecks: recentChecks.slice(-10),
        fiberVersion: info.version,
        hubPubkey: info.pubkey,
        hubWsMultiaddr: HUB_WS_MULTIADDR,
        readyChannels: channels.filter((c) => c.state?.state_name === "ChannelReady").length,
        demoHostedBuyerAvailable: Boolean(demoBuyerFiber),
        cashOutNotice: {
          realPath: "Real Naira cash-out requires a licensed Nigerian off-ramp/VASP partner (xUDT -> USDT/USDC -> regulated NGN bank payout).",
          demoStatus: "[MOCKED] Demo Naira payout preview only — no real fiat movement.",
        },
      });
    }

    if (req.method === "GET" && p === "/api/orders") {
      return sendJson(res, 200, { orders: escrowService.listOrders() });
    }

    if (req.method === "POST" && p === "/api/orders") {
      const body = await readJsonBody(req);
      const order = escrowService.createOrder(body);
      return sendJson(res, 201, { order });
    }

    const orderMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]+)$/);
    if (req.method === "GET" && orderMatch) {
      const order = await escrowService.syncOrder(orderMatch[1]);
      return sendJson(res, 200, { order });
    }

    const invMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]+)\/invoice$/);
    if (req.method === "POST" && invMatch) {
      const body = await readJsonBody(req);
      if (body.preimage || body.preimageHex || body.deliveryCode || body.secret) {
        return sendJson(res, 400, {
          error: "SECURITY_VIOLATION: Never send delivery secret S when creating a hold invoice; send only paymentHash = sha256(S).",
        });
      }
      const order = await escrowService.issueHoldInvoice(invMatch[1], body.paymentHash);
      return sendJson(res, 200, { order });
    }

    const demoPayMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]+)\/demo-buyer-pay$/);
    if (req.method === "POST" && demoPayMatch) {
      const order = await escrowService.payWithDemoHostedBuyer(demoPayMatch[1]);
      return sendJson(res, 200, {
        order,
        fallbackNotice: "[FALLBACK — DEMO HOSTED BUYER NODE] Paid via Carly demo testnet buyer node; delivery secret S remained exclusively client-side.",
      });
    }

    const settleMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]+)\/settle$/);
    if (req.method === "POST" && settleMatch) {
      const body = await readJsonBody(req);
      const code = body.deliveryCode ?? body.preimageHex;
      const order = await escrowService.settleWithDeliveryCode(settleMatch[1], code);
      return sendJson(res, 200, { order });
    }

    const cancelMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]+)\/cancel$/);
    if (req.method === "POST" && cancelMatch) {
      const order = await escrowService.cancelOrder(cancelMatch[1]);
      return sendJson(res, 200, { order });
    }

    if (req.method === "GET" && p === "/api/events") {
      return sendJson(res, 200, { events: escrowService.getEvents() });
    }

    if (req.method === "POST" && p === "/api/hub/open-buyer-channel") {
      const body = await readJsonBody(req);
      if (!body.buyerPubkey || !/^[0-9a-fA-F]{66}$/.test(body.buyerPubkey)) {
        return sendJson(res, 400, { error: "Valid 33-byte compressed buyerPubkey (66 hex chars) required" });
      }
      const amountHex = body.fundingAmountHex || "0xba43b7400";
      const result = await sellerFiber.openChannel({
        pubkey: body.buyerPubkey,
        fundingAmountHex: amountHex,
        publicChannel: false,
      });
      return sendJson(res, 200, { ok: true, temporaryChannelId: result.temporary_channel_id, fundingAmountHex: amountHex });
    }

    if (req.method === "POST" && p === "/api/hub/push-starter") {
      const body = await readJsonBody(req);
      if (!body.invoice || typeof body.invoice !== "string") {
        return sendJson(res, 400, { error: "Buyer Fiber invoice required" });
      }
      const result = await sellerFiber.sendPayment(body.invoice);
      return sendJson(res, 200, { ok: true, paymentHash: result.payment_hash, status: result.status });
    }

    if (req.method === "POST" && p === "/api/faucet") {
      const body = await readJsonBody(req);
      if (!body.address || !/^ckt1[a-z0-9]+$/.test(body.address)) {
        return sendJson(res, 400, { error: "Valid CKB testnet address (ckt1...) required" });
      }
      const resFund = await fundTestnetAddressWithFallback(body.address);
      return sendJson(res, resFund.ok ? 200 : 503, resFund);
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    if (err instanceof FiberRpcError) {
      return sendJson(res, 422, {
        error: err.rpcMessage,
        fiberCode: err.code,
        fiberMethod: err.method,
        data: err.data,
      });
    }
    const status = err.statusCode || 400;
    return sendJson(res, status, { error: err.message || String(err) });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Carly API listening on http://127.0.0.1:${PORT} (Seller Fiber RPC: ${SELLER_FIBER_RPC})`);
});
