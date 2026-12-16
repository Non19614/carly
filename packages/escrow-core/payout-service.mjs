/**
 * Carly Escrow Core — Testnet Seller CKB Withdrawal Service
 *
 * Scope: one withdrawal per settled order, native CKB only, CKB Testnet only.
 * Custody disclosure: buyer locked funds are non-custodial; the seller's settled
 * balance is a hosted balance on Carly Hub until withdrawn, and payouts are sent
 * from a separate throwaway testnet float [DISCLOSED].
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ccc } from "@ckb-ccc/core";

export const PAYOUT_FEE_RATE = 2000n; // shannons/KB
export const ESTIMATED_NETWORK_FEE_SHANNONS = 200_000n; // 0.002 CKB conservative fee buffer
export const MAX_PAYOUT_CKB = 400; // per-payout hard cap (testnet float protection)
export const MAX_DAILY_PAYOUTS = 25;
export const MAX_DAILY_PAYOUT_CKB = 2500;
const EXPLORER_TX_PREFIX = "https://pudge.explorer.nervos.org/transaction/";

function sha256Hex(str) {
  return "0x" + crypto.createHash("sha256").update(str).digest("hex");
}

function makeErr(message, statusCode = 400, code = "PAYOUT_ERROR") {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

export function computeSettledTotalShannons(order) {
  const total = BigInt(order.amountShannons || "0");
  const dep = BigInt(order.depositShannons || "0");
  if (order.status !== "SETTLED") return 0n;
  // If deposit was configured and settled, seller earned deposit + goods (= total).
  // If deposit was NOT settled (e.g. direct handover without dispatch), only goods settled.
  if (dep > 0n && order.depositStatus !== "SETTLED") {
    return total - dep;
  }
  return total;
}

export async function validateTestnetAddressAndMinCapacity(address, client) {
  const trimmed = String(address || "").trim();
  if (!trimmed) {
    throw makeErr("Destination CKB testnet address (ckt1...) is required.", 400, "INVALID_ADDRESS");
  }
  if (trimmed.startsWith("ckb1")) {
    throw makeErr("Mainnet addresses (ckb1...) are rejected. Testnet only — provide a ckt1... address.", 400, "MAINNET_ADDRESS_REJECTED");
  }
  if (!trimmed.startsWith("ckt1")) {
    throw makeErr("Invalid CKB testnet address. Must start with ckt1.", 400, "INVALID_ADDRESS");
  }
  let parsed;
  try {
    parsed = await ccc.Address.fromString(trimmed, client);
  } catch {
    throw makeErr("Malformed CKB testnet address (failed bech32m/script validation).", 400, "INVALID_ADDRESS");
  }
  if (parsed.prefix !== "ckt") {
    throw makeErr("Only CKB testnet (ckt1...) addresses are accepted.", 400, "MAINNET_ADDRESS_REJECTED");
  }
  const output = ccc.CellOutput.from({ capacity: 0n, lock: parsed.script });
  const minCapacityShannons = ccc.fixedPointFrom(output.occupiedSize);
  return {
    address: trimmed,
    parsed,
    occupiedBytes: output.occupiedSize,
    minCapacityShannons,
    minCapacityCkb: Number(minCapacityShannons) / 1e8,
  };
}

export class PayoutService {
  constructor({ dataDir, payoutKeyHex, payoutSalt, demoAddress, ckbRpcUrl, onEvent }) {
    this.dataDir = dataDir;
    this.payoutsFile = path.join(dataDir, "payouts.json");
    this.payoutKeyHex = payoutKeyHex || "";
    this.payoutSalt = payoutSalt || "carly-default-testnet-salt";
    this.demoAddress = demoAddress || "";
    this.ckbRpcUrl = ckbRpcUrl || "https://testnet.ckbapp.dev/";
    this.onEvent = onEvent || (() => {});
    this.client = new ccc.ClientPublicTestnet({ url: this.ckbRpcUrl });
    this.inFlight = new Map(); // orderId -> Promise (strict single-flight per order)
    this.payouts = {};
    this._load();
  }

  _load() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    if (fs.existsSync(this.payoutsFile)) {
      try {
        this.payouts = JSON.parse(fs.readFileSync(this.payoutsFile, "utf8")) || {};
      } catch {
        this.payouts = {};
      }
    }
  }

  _save() {
    const tmp = `${this.payoutsFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.payouts, null, 2));
    fs.renameSync(tmp, this.payoutsFile);
  }

  getPayoutForOrder(orderId) {
    const rec = this.payouts[orderId];
    return rec ? this.sanitizeRecord(rec) : null;
  }

  sanitizeRecord(rec) {
    if (!rec) return null;
    return {
      orderId: rec.orderId,
      status: rec.status, // REQUESTED | SENT | CONFIRMED | FAILED
      asset: "CKB",
      settledTotalShannons: rec.settledTotalShannons,
      netAmountShannons: rec.netAmountShannons,
      netAmountCkb: rec.netAmountShannons ? Number(BigInt(rec.netAmountShannons)) / 1e8 : null,
      feeShannons: rec.feeShannons || null,
      minCapacityCkb: rec.minCapacityCkb || 61,
      saltedAddressHash: rec.saltedAddressHash,
      isDemoAddress: Boolean(rec.isDemoAddress),
      txHash: rec.txHash || null,
      explorerUrl: rec.txHash ? `${EXPLORER_TX_PREFIX}${rec.txHash}` : null,
      error: rec.error || null,
      createdAt: rec.createdAt,
      updatedAt: rec.updatedAt,
    };
  }

  _todayStats() {
    const today = new Date().toISOString().slice(0, 10);
    let count = 0;
    let totalShannons = 0n;
    for (const rec of Object.values(this.payouts)) {
      if (rec.status === "FAILED") continue;
      if (String(rec.createdAt || "").slice(0, 10) === today) {
        count++;
        totalShannons += BigInt(rec.netAmountShannons || rec.settledTotalShannons || "0");
      }
    }
    return { today, count, totalCkb: Number(totalShannons) / 1e8 };
  }

  async reconcilePendingPayouts() {
    for (const rec of Object.values(this.payouts)) {
      if (rec.status === "SENT" && rec.txHash) {
        try {
          const txRes = await this.client.getTransaction(rec.txHash);
          if (txRes?.status === "committed") {
            rec.status = "CONFIRMED";
            rec.updatedAt = new Date().toISOString();
            this._save();
            this.onEvent("PAYOUT_CONFIRMED", {
              orderId: rec.orderId,
              txHash: rec.txHash,
              amountShannons: rec.netAmountShannons,
              saltedAddressHash: rec.saltedAddressHash,
            });
          }
        } catch {}
      } else if (rec.status === "REQUESTED") {
        // Process crashed after writing REQUESTED; check if txHash exists before marking FAILED
        if (rec.txHash) {
          try {
            const txRes = await this.client.getTransaction(rec.txHash);
            if (txRes) {
              rec.status = txRes.status === "committed" ? "CONFIRMED" : "SENT";
              rec.updatedAt = new Date().toISOString();
              this._save();
              continue;
            }
          } catch {}
        }
        rec.status = "FAILED";
        rec.error = "Interrupted before broadcast completed; safe to retry.";
        rec.updatedAt = new Date().toISOString();
        this._save();
      }
    }
  }

  async _pollConfirmation(orderId, txHash) {
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 8000));
      const rec = this.payouts[orderId];
      if (!rec || rec.status === "CONFIRMED" || rec.txHash !== txHash) return;
      try {
        const txRes = await this.client.getTransaction(txHash);
        if (txRes?.status === "committed") {
          rec.status = "CONFIRMED";
          rec.updatedAt = new Date().toISOString();
          this._save();
          this.onEvent("PAYOUT_CONFIRMED", {
            orderId,
            txHash,
            amountShannons: rec.netAmountShannons,
            saltedAddressHash: rec.saltedAddressHash,
          });
          return;
        }
      } catch {}
    }
  }

  async withdrawOrder(order, body = {}) {
    if (!order) throw makeErr("Order not found", 404, "NOT_FOUND");

    // Reject tampered amount fields explicitly
    if (
      body.amount !== undefined ||
      body.amountCkb !== undefined ||
      body.amountShannons !== undefined ||
      body.netAmountShannons !== undefined
    ) {
      throw makeErr(
        "Tampered request: do not send amount; payout amount is computed server-side from the order's settled total.",
        400,
        "TAMPERED_AMOUNT"
      );
    }

    if (order.status !== "SETTLED") {
      throw makeErr(
        `Cannot withdraw before goods hold settles (current status: ${order.status}).`,
        409,
        "NOT_SETTLED"
      );
    }

    if ((order.asset || "CKB") !== "CKB") {
      throw makeErr(
        `Seller withdrawal supports native testnet CKB only (this order is ${order.asset}).`,
        400,
        "UNSUPPORTED_ASSET"
      );
    }

    // Single-flight deduplication: 20 concurrent requests share 1 execution
    if (this.inFlight.has(order.id)) {
      const existing = await this.inFlight.get(order.id);
      return { idempotent: true, payout: this.sanitizeRecord(existing) };
    }

    // Existing non-failed payout -> idempotent return (never double-pay)
    const prev = this.payouts[order.id];
    if (prev && (prev.status === "SENT" || prev.status === "CONFIRMED" || prev.status === "REQUESTED")) {
      return { idempotent: true, payout: this.sanitizeRecord(prev) };
    }

    const work = this._executeWithdrawal(order, body);
    this.inFlight.set(order.id, work);
    try {
      const rec = await work;
      return { idempotent: false, payout: this.sanitizeRecord(rec) };
    } finally {
      this.inFlight.delete(order.id);
    }
  }

  async _executeWithdrawal(order, body) {
    const destInput = body.useDemoAddress ? this.demoAddress : body.address;
    const addrInfo = await validateTestnetAddressAndMinCapacity(destInput, this.client);

    const settledTotalShannons = computeSettledTotalShannons(order);
    const settledCkb = Number(settledTotalShannons) / 1e8;

    // Enforce per-payout cap
    if (settledCkb > MAX_PAYOUT_CKB) {
      throw makeErr(
        `Settled total (${settledCkb} CKB) exceeds per-payout testnet cap of ${MAX_PAYOUT_CKB} CKB.`,
        400,
        "PAYOUT_CAP_EXCEEDED"
      );
    }

    // Enforce measured minimum output capacity for this address's lock script
    const netTargetShannons = settledTotalShannons - ESTIMATED_NETWORK_FEE_SHANNONS;
    if (netTargetShannons < addrInfo.minCapacityShannons) {
      throw makeErr(
        `Settled total (${settledCkb} CKB minus ~0.002 CKB fee) is below CKB's measured minimum output capacity of ${addrInfo.minCapacityCkb} CKB for this address (${addrInfo.occupiedBytes} bytes). Create an order of at least ${addrInfo.minCapacityCkb + 1} CKB to withdraw.`,
        400,
        "BELOW_MIN_CAPACITY"
      );
    }

    // Accounting invariant: total withdrawn per order never exceeds settled total
    if (netTargetShannons > settledTotalShannons || netTargetShannons <= 0n) {
      throw makeErr("Accounting invariant violation: payout exceeds settled total.", 500, "ACCOUNTING_INVARIANT");
    }

    // Daily caps
    const daily = this._todayStats();
    if (daily.count >= MAX_DAILY_PAYOUTS || daily.totalCkb + settledCkb > MAX_DAILY_PAYOUT_CKB) {
      throw makeErr(
        `Daily testnet payout cap reached (${daily.count}/${MAX_DAILY_PAYOUTS} payouts, ${daily.totalCkb.toFixed(1)}/${MAX_DAILY_PAYOUT_CKB} CKB).`,
        429,
        "DAILY_PAYOUT_CAP"
      );
    }

    if (!this.payoutKeyHex || !/^0x[0-9a-fA-F]{64}$/.test(this.payoutKeyHex)) {
      throw makeErr("Testnet payout float is not configured on this server.", 503, "PAYOUT_FLOAT_UNCONFIGURED");
    }

    const saltedAddressHash = sha256Hex(`${this.payoutSalt}|${addrInfo.address}`);
    const now = new Date().toISOString();

    // Persist REQUESTED record BEFORE broadcasting (unique per orderId)
    const rec = {
      orderId: order.id,
      status: "REQUESTED",
      settledTotalShannons: settledTotalShannons.toString(),
      netAmountShannons: netTargetShannons.toString(),
      feeShannons: ESTIMATED_NETWORK_FEE_SHANNONS.toString(),
      minCapacityCkb: addrInfo.minCapacityCkb,
      saltedAddressHash,
      isDemoAddress: Boolean(body.useDemoAddress || addrInfo.address === this.demoAddress),
      txHash: null,
      error: null,
      createdAt: now,
      updatedAt: now,
    };
    this.payouts[order.id] = rec;
    this._save();

    this.onEvent("PAYOUT_REQUESTED", {
      orderId: order.id,
      amountShannons: rec.netAmountShannons,
      saltedAddressHash,
    });

    try {
      const signer = new ccc.SignerCkbPrivateKey(this.client, this.payoutKeyHex);
      const floatBalance = await signer.getBalance();
      if (floatBalance < settledTotalShannons + 62_0000_0000n) {
        // Need enough for output + change cell (>=61 CKB) + fee
        if (floatBalance < settledTotalShannons) {
          throw makeErr(
            "Testnet payout float is temporarily empty. Retry once refilled.",
            503,
            "PAYOUT_FLOAT_EMPTY"
          );
        }
      }

      const tx = ccc.Transaction.from({
        outputs: [{ lock: addrInfo.parsed.script, capacity: netTargetShannons }],
      });
      await tx.completeInputsByCapacity(signer);
      await tx.completeFeeBy(signer, PAYOUT_FEE_RATE);

      const txHash = await signer.sendTransaction(tx);
      rec.status = "SENT";
      rec.txHash = txHash;
      rec.updatedAt = new Date().toISOString();
      this._save();

      this.onEvent("PAYOUT_SENT", {
        orderId: order.id,
        txHash,
        amountShannons: rec.netAmountShannons,
        saltedAddressHash,
      });

      this._pollConfirmation(order.id, txHash).catch(() => {});
      return rec;
    } catch (err) {
      rec.status = "FAILED";
      rec.error = err.code === "PAYOUT_FLOAT_EMPTY"
        ? err.message
        : `Payout broadcast failed (retryable): ${err.message}`;
      rec.updatedAt = new Date().toISOString();
      this._save();
      if (err.statusCode) throw err;
      throw makeErr(rec.error, 503, "PAYOUT_BROADCAST_FAILED");
    }
  }
}
