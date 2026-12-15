#!/usr/bin/env node
/**
 * Carly M1 — Thin HTTP API Server (backed by live fnn v0.10.1 Hub-Hosted Seller on CKB Testnet)
 *
 * Security boundaries:
 * - Server NEVER generates or stores buyer delivery secret S before reveal.
 * - Never prints or logs private keys.
 * - All terminal states are verified against live fnn JSON-RPC.
 * - Demo hosted buyer endpoint is explicitly labeled FALLBACK.
 */

import http from "node:http";
import { FiberClient, FiberRpcError } from "../packages/escrow-core/fiber-client.mjs";
import { EscrowService } from "../packages/escrow-core/escrow-service.mjs";

const PORT = Number(process.env.CARLY_API_PORT || 4000);
const SELLER_FIBER_RPC = process.env.CARLY_SELLER_FIBER_RPC || "http://127.0.0.1:8237"; // Hub-hosted seller (1-hop)
const DEMO_BUYER_FIBER_RPC = process.env.CARLY_DEMO_BUYER_FIBER_RPC || "http://127.0.0.1:8227"; // Disclosed fallback
const HUB_WS_MULTIADDR =
  process.env.CARLY_HUB_WS_MULTIADDR ||
  "/ip4/127.0.0.1/tcp/8238/ws/p2p/QmW8rimpbyX5JytEv9FwYCeyU8fvUkgZDCULf69E7XiQCG";

const sellerFiber = new FiberClient(SELLER_FIBER_RPC);
const demoBuyerFiber = DEMO_BUYER_FIBER_RPC ? new FiberClient(DEMO_BUYER_FIBER_RPC) : null;
const escrowService = new EscrowService({
  sellerFiber,
  demoBuyerFiber,
  dataDir: process.env.CARLY_DATA_DIR || "data",
});

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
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

  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;

  try {
    // Health & live node metadata
    if (req.method === "GET" && p === "/api/health") {
      const info = await sellerFiber.nodeInfo();
      const channels = await sellerFiber.listChannels();
      return sendJson(res, 200, {
        ok: true,
        service: "carly-escrow-api",
        milestone: "M1",
        network: "ckb-testnet",
        fiberVersion: info.version,
        hubPubkey: info.pubkey,
        hubWsMultiaddr: HUB_WS_MULTIADDR,
        readyChannels: channels.filter((c) => c.state?.state_name === "ChannelReady").length,
        demoHostedBuyerAvailable: Boolean(demoBuyerFiber),
        cashOutNotice: {
          realPath: "Real Naira cash-out requires a licensed Nigerian off-ramp/VASP partner (e.g. xUDT -> USDT/USDC -> regulated NGN bank payout).",
          demoStatus: "[MOCKED] Demo Naira payout preview only — no real fiat movement.",
        },
      });
    }

    // List orders
    if (req.method === "GET" && p === "/api/orders") {
      return sendJson(res, 200, { orders: escrowService.listOrders() });
    }

    // Create order
    if (req.method === "POST" && p === "/api/orders") {
      const body = await readJsonBody(req);
      const order = escrowService.createOrder(body);
      return sendJson(res, 201, { order });
    }

    // Get single order (live synced from fnn)
    const orderMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]+)$/);
    if (req.method === "GET" && orderMatch) {
      const order = await escrowService.syncOrder(orderMatch[1]);
      return sendJson(res, 200, { order });
    }

    // Issue hold invoice from buyer-supplied paymentHash ONLY (never S)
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

    // [FALLBACK — DISCLOSED] Pay with demo hosted buyer node
    const demoPayMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]+)\/demo-buyer-pay$/);
    if (req.method === "POST" && demoPayMatch) {
      const order = await escrowService.payWithDemoHostedBuyer(demoPayMatch[1]);
      return sendJson(res, 200, {
        order,
        fallbackNotice: "[FALLBACK — DEMO HOSTED BUYER NODE] Paid via Carly demo testnet buyer node; delivery secret S remained exclusively client-side.",
      });
    }

    // Settle with delivery code S
    const settleMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]+)\/settle$/);
    if (req.method === "POST" && settleMatch) {
      const body = await readJsonBody(req);
      const code = body.deliveryCode ?? body.preimageHex;
      const order = await escrowService.settleWithDeliveryCode(settleMatch[1], code);
      return sendJson(res, 200, { order });
    }

    // Cancel order & refund buyer
    const cancelMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]+)\/cancel$/);
    if (req.method === "POST" && cancelMatch) {
      const order = await escrowService.cancelOrder(cancelMatch[1]);
      return sendJson(res, 200, { order });
    }

    // Public append-only hash-chained event log
    if (req.method === "GET" && p === "/api/events") {
      return sendJson(res, 200, { events: escrowService.getEvents() });
    }

    // Hub-funded buyer channel (testnet onboarding: Hub opens 500 CKB channel to fresh browser node)
    if (req.method === "POST" && p === "/api/hub/open-buyer-channel") {
      const body = await readJsonBody(req);
      if (!body.buyerPubkey || !/^[0-9a-fA-F]{66}$/.test(body.buyerPubkey)) {
        return sendJson(res, 400, { error: "Valid 33-byte compressed buyerPubkey (66 hex chars) required" });
      }
      const amountHex = body.fundingAmountHex || "0xba43b7400"; // 500 CKB default
      const result = await sellerFiber.openChannel({
        pubkey: body.buyerPubkey,
        fundingAmountHex: amountHex,
        publicChannel: false,
      });
      return sendJson(res, 200, { ok: true, temporaryChannelId: result.temporary_channel_id, fundingAmountHex: amountHex });
    }

    // Hub pushes testnet starter grant (200 CKB) to buyer's browser node once channel is ready
    if (req.method === "POST" && p === "/api/hub/push-starter") {
      const body = await readJsonBody(req);
      if (!body.invoice || typeof body.invoice !== "string") {
        return sendJson(res, 400, { error: "Buyer Fiber invoice required" });
      }
      const result = await sellerFiber.sendPayment(body.invoice);
      return sendJson(res, 200, { ok: true, paymentHash: result.payment_hash, status: result.status });
    }

    // Testnet faucet helper for one-click funding (M2/M3 cold-start UX)
    if (req.method === "POST" && p === "/api/faucet") {
      const body = await readJsonBody(req);
      if (!body.address || !/^ckt1[a-z0-9]+$/.test(body.address)) {
        return sendJson(res, 400, { error: "Valid CKB testnet address (ckt1...) required" });
      }
      const upstream = await fetch("https://faucet-api.nervos.org/claim_events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ claim_event: { address_hash: body.address, amount: "10000" } }),
      });
      const json = await upstream.json();
      return sendJson(res, upstream.status, json);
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
  console.log(`Carly M1 Escrow API listening on http://127.0.0.1:${PORT} (Seller Fiber RPC: ${SELLER_FIBER_RPC})`);
});
