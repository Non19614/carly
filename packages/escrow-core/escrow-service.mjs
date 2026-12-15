/**
 * Carly Escrow Core — Pure Domain State Machine + Append-Only Hash-Chained Event Log
 *
 * Invariant enforced by construction:
 * - Server NEVER generates or stores buyer secret S prior to delivery reveal.
 * - All terminal states (LOCKED / SETTLED / CANCELLED) are verified directly against live fnn RPC.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_CHECKOUT_EXPIRY_SECS,
  DEFAULT_FINAL_EXPIRY_DELTA_MS,
  MOCK_FX,
  SHANNONS_PER_CKB,
  validateDeliveryWindowMs,
} from "./constants.mjs";
import { decodeDeliveryCode, hashChainEntry } from "./crypto.mjs";

const GENESIS_HASH = "0x" + "00".repeat(32);

export class EscrowService {
  constructor({ sellerFiber, demoBuyerFiber = null, dataDir = "data" }) {
    this.sellerFiber = sellerFiber;
    this.demoBuyerFiber = demoBuyerFiber;
    this.dataDir = path.resolve(dataDir);
    fs.mkdirSync(this.dataDir, { recursive: true });
    this.ordersFile = path.join(this.dataDir, "orders.json");
    this.eventsFile = path.join(this.dataDir, "events.json");
    this.orders = this._loadJson(this.ordersFile, {});
    this.events = this._loadJson(this.eventsFile, []);
  }

  _loadJson(filePath, fallback) {
    if (!fs.existsSync(filePath)) return fallback;
    try {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch {
      return fallback;
    }
  }

  _persist() {
    fs.writeFileSync(this.ordersFile, JSON.stringify(this.orders, null, 2));
    fs.writeFileSync(this.eventsFile, JSON.stringify(this.events, null, 2));
  }

  _appendEvent(type, orderId, details) {
    const prevHash = this.events.length ? this.events[this.events.length - 1].entryHash : GENESIS_HASH;
    const payload = {
      seq: this.events.length + 1,
      timestamp: new Date().toISOString(),
      type,
      orderId,
      ...details,
    };
    const entryHash = hashChainEntry(prevHash, payload);
    const entry = { ...payload, prevHash, entryHash };
    this.events.push(entry);
    this._persist();
    return entry;
  }

  createOrder({
    sellerHandle,
    itemName,
    amountCkb,
    deliveryWindowMs = DEFAULT_FINAL_EXPIRY_DELTA_MS,
    checkoutExpirySecs = DEFAULT_CHECKOUT_EXPIRY_SECS,
  }) {
    if (!sellerHandle || !itemName) {
      throw new Error("sellerHandle and itemName are required");
    }
    const ckbNum = Number(amountCkb);
    if (!Number.isFinite(ckbNum) || ckbNum <= 0) {
      throw new Error("amountCkb must be a positive number");
    }
    validateDeliveryWindowMs(deliveryWindowMs);

    const amountShannons = BigInt(Math.round(ckbNum * Number(SHANNONS_PER_CKB)));
    const id = "ord_" + crypto.randomBytes(6).toString("hex");
    const order = {
      id,
      sellerHandle: String(sellerHandle).trim(),
      itemName: String(itemName).trim(),
      asset: "CKB",
      amountCkb: ckbNum,
      amountShannons: amountShannons.toString(),
      amountHex: "0x" + amountShannons.toString(16),
      mockNgnPreview: {
        isMocked: true,
        label: MOCK_FX.label,
        estimatedNgn: Math.round(ckbNum * MOCK_FX.usdPerCkb * MOCK_FX.ngnPerUsd),
      },
      deliveryWindowMs,
      checkoutExpirySecs,
      status: "AWAITING_BUYER_HASH",
      paymentHash: null,
      invoiceAddress: null,
      settledPreimage: null,
      metrics: {
        lockMs: null,
        settleMs: null,
        cancelMs: null,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.orders[id] = order;
    this._appendEvent("ORDER_CREATED", id, {
      sellerHandle: order.sellerHandle,
      itemName: order.itemName,
      amountHex: order.amountHex,
      deliveryWindowMs,
    });
    return order;
  }

  getOrder(orderId) {
    const o = this.orders[orderId];
    if (!o) throw new Error(`Order not found: ${orderId}`);
    return o;
  }

  listOrders() {
    return Object.values(this.orders).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  /**
   * Buyer submits ONLY paymentHash = sha256(S). Hub-hosted seller mints hold invoice.
   */
  async issueHoldInvoice(orderId, paymentHash) {
    const order = this.getOrder(orderId);
    if (order.paymentHash && order.invoiceAddress) {
      if (order.paymentHash.toLowerCase() !== paymentHash.toLowerCase()) {
        throw new Error("Order already bound to a different payment_hash");
      }
      return order;
    }

    const inv = await this.sellerFiber.newHoldInvoice({
      amountHex: order.amountHex,
      paymentHash,
      description: `Carly Escrow ${order.id}: ${order.itemName}`,
      checkoutExpirySecs: order.checkoutExpirySecs,
      finalExpiryDeltaMs: order.deliveryWindowMs,
    });

    order.paymentHash = paymentHash.toLowerCase();
    order.invoiceAddress = inv.invoice_address;
    order.status = "INVOICE_OPEN";
    order.updatedAt = new Date().toISOString();
    this._appendEvent("HOLD_INVOICE_ISSUED", order.id, {
      paymentHash: order.paymentHash,
      finalExpiryDeltaMs: order.deliveryWindowMs,
    });
    return order;
  }

  /**
   * Sync live status directly from fnn get_invoice (never trust client-reported balances/states).
   */
  async syncOrder(orderId) {
    const order = this.getOrder(orderId);
    if (!order.paymentHash) return order;

    const inv = await this.sellerFiber.getInvoice(order.paymentHash);
    const fiberStatus = inv.status; // Open | Received | Paid | Cancelled | Expired
    const map = {
      Open: "INVOICE_OPEN",
      Received: "LOCKED",
      Paid: "SETTLED",
      Cancelled: "CANCELLED",
      Expired: "EXPIRED",
    };
    const nextStatus = map[fiberStatus] || order.status;
    if (nextStatus !== order.status) {
      order.status = nextStatus;
      order.updatedAt = new Date().toISOString();
      if (nextStatus === "LOCKED") {
        this._appendEvent("FUNDS_LOCKED", order.id, {
          paymentHash: order.paymentHash,
          fiberStatus,
        });
      }
      this._persist();
    }
    return { ...order, fiberStatus };
  }

  /**
   * [FALLBACK — DEMO HOSTED BUYER NODE] Pays invoice from local testnet buyer node so M1
   * is independently verifiable before M3 wires the browser WASM node.
   */
  async payWithDemoHostedBuyer(orderId) {
    if (!this.demoBuyerFiber) {
      throw new Error("Demo hosted buyer node is not configured");
    }
    const order = this.getOrder(orderId);
    if (!order.invoiceAddress || !order.paymentHash) {
      throw new Error("Order has no hold invoice yet");
    }
    const t0 = Date.now();
    await this.demoBuyerFiber.sendPayment(order.invoiceAddress);
    // Poll seller node until Received
    for (let i = 0; i < 60; i++) {
      const inv = await this.sellerFiber.getInvoice(order.paymentHash);
      if (inv.status === "Received") {
        order.metrics.lockMs = Date.now() - t0;
        order.status = "LOCKED";
        order.updatedAt = new Date().toISOString();
        this._appendEvent("FUNDS_LOCKED", order.id, {
          paymentHash: order.paymentHash,
          lockMs: order.metrics.lockMs,
          buyerMode: "DEMO_HOSTED_BUYER_FALLBACK",
        });
        return order;
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error("Timed out waiting for hold invoice to reach Received status");
  }

  /**
   * Seller submits buyer's delivery code S at handover. Enforced directly by fnn settle_invoice.
   */
  async settleWithDeliveryCode(orderId, codeOrPreimageHex) {
    const order = this.getOrder(orderId);
    if (!order.paymentHash) {
      throw new Error("Order has no hold invoice to settle");
    }
    if (!codeOrPreimageHex) {
      const err = new Error("deliveryCode or preimageHex is required");
      err.statusCode = 400;
      throw err;
    }
    const preimageHex = decodeDeliveryCode(codeOrPreimageHex);
    const t0 = Date.now();
    // Forward directly to fnn settle_invoice — wrong preimage or cancelled invoice fails at protocol layer!
    await this.sellerFiber.settleInvoice(order.paymentHash, preimageHex);

    // Poll until Paid
    for (let i = 0; i < 60; i++) {
      const inv = await this.sellerFiber.getInvoice(order.paymentHash);
      if (inv.status === "Paid") {
        order.metrics.settleMs = Date.now() - t0;
        order.status = "SETTLED";
        order.settledPreimage = preimageHex;
        order.updatedAt = new Date().toISOString();
        this._appendEvent("ESCROW_SETTLED", order.id, {
          paymentHash: order.paymentHash,
          preimage: preimageHex,
          settleMs: order.metrics.settleMs,
        });
        return order;
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    return this.syncOrder(orderId);
  }

  /**
   * Seller cancels order -> fnn cancel_invoice immediately refunds buyer.
   */
  async cancelOrder(orderId) {
    const order = this.getOrder(orderId);
    if (!order.paymentHash) {
      throw new Error("Order has no hold invoice to cancel");
    }
    const t0 = Date.now();
    await this.sellerFiber.cancelInvoice(order.paymentHash);
    for (let i = 0; i < 60; i++) {
      const inv = await this.sellerFiber.getInvoice(order.paymentHash);
      if (inv.status === "Cancelled") {
        order.metrics.cancelMs = Date.now() - t0;
        order.status = "CANCELLED";
        order.updatedAt = new Date().toISOString();
        this._appendEvent("ESCROW_CANCELLED", order.id, {
          paymentHash: order.paymentHash,
          cancelMs: order.metrics.cancelMs,
        });
        return order;
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    return this.syncOrder(orderId);
  }

  getEvents() {
    return this.events;
  }
}
