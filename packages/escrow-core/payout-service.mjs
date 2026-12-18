/**
 * Carly Escrow Core — Testnet Seller Withdrawal Service (Native CKB & test TUSD xUDT)
 *
 * Scope: one withdrawal per settled order, CKB Testnet only (native CKB and test TUSD xUDT).
 * Deducts Carly's 0.5% platform fee on settled goods (0% on dispatch deposits, 0% on cancels).
 * Custody disclosure: buyer locked funds are non-custodial; the seller's settled
 * balance is a hosted balance on Carly Hub until withdrawn, and payouts are sent
 * from a separate throwaway testnet float [DISCLOSED].
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ccc } from "@ckb-ccc/core";
import {
  PLATFORM_FEE_BPS,
  SHANNONS_PER_CKB,
  TEST_TUSD_BASE_UNITS,
  TEST_TUSD_UDT_SCRIPT,
  computePlatformFeeBaseUnits,
} from "./constants.mjs";

export const PAYOUT_FEE_RATE = 2000n; // shannons/KB
export const ESTIMATED_NETWORK_FEE_SHANNONS = 200_000n; // 0.002 CKB conservative fee buffer
export const MAX_PAYOUT_CKB = 400; // per-payout hard cap (testnet float protection)
export const MAX_PAYOUT_TUSD = 500; // per-payout hard cap for test TUSD
export const MAX_DAILY_PAYOUTS = 25;
export const MAX_DAILY_PAYOUT_CKB = 2500;
export const MAX_DAILY_PAYOUT_TUSD = 2500;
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

export function computePlatformFeeForOrder(order) {
  if (order.status !== "SETTLED") return 0n;
  if (order.platformFeeShannons !== undefined && order.platformFeeShannons !== null) {
    return BigInt(order.platformFeeShannons);
  }
  const goodsBase = BigInt(order.amountShannons || "0") - BigInt(order.depositShannons || "0");
  return computePlatformFeeBaseUnits(goodsBase);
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
    const tmp = `${this.payoutsFile}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.payouts, null, 2));
    fs.renameSync(tmp, this.payoutsFile);
  }

  async getFloatBalances() {
    if (!this.payoutKeyHex || !/^0x[0-9a-fA-F]{64}$/.test(this.payoutKeyHex)) {
      return { configured: false, ckbShannons: "0", tusdBaseUnits: "0" };
    }
    const signer = new ccc.SignerCkbPrivateKey(this.client, this.payoutKeyHex);
    const ckbBal = await signer.getBalance();
    const udtTypeScript = ccc.Script.from({
      codeHash: TEST_TUSD_UDT_SCRIPT.code_hash,
      hashType: TEST_TUSD_UDT_SCRIPT.hash_type,
      args: TEST_TUSD_UDT_SCRIPT.args,
    });
    const addrObj = await signer.getRecommendedAddressObj();
    let tusdBal = 0n;
    for await (const cell of this.client.findCellsByLock(addrObj.script, udtTypeScript, true)) {
      if (cell.outputData && cell.outputData.length >= 34) {
        tusdBal += ccc.numFromBytes(ccc.bytesFrom(cell.outputData).slice(0, 16));
      }
    }
    return {
      configured: true,
      ckbShannons: ckbBal.toString(),
      tusdBaseUnits: tusdBal.toString(),
    };
  }

  getPayoutForOrder(orderId) {
    const rec = this.payouts[orderId];
    return rec ? this.sanitizeRecord(rec) : null;
  }

  sanitizeRecord(rec) {
    if (!rec) return null;
    const asset = rec.asset || "CKB";
    const scale = asset === "TUSD" ? Number(TEST_TUSD_BASE_UNITS) : Number(SHANNONS_PER_CKB);
    const netDisplay = rec.netAmountShannons ? +(Number(BigInt(rec.netAmountShannons)) / scale).toFixed(6) : null;
    const platformFeeDisplay = rec.platformFeeShannons ? +(Number(BigInt(rec.platformFeeShannons)) / scale).toFixed(6) : 0;
    return {
      orderId: rec.orderId,
      status: rec.status, // REQUESTED | SENT | CONFIRMED | FAILED
      asset,
      assetUnit: asset === "TUSD" ? "test TUSD" : "test CKB",
      settledTotalShannons: rec.settledTotalShannons,
      platformFeeBps: rec.platformFeeBps ?? PLATFORM_FEE_BPS,
      platformFeeShannons: rec.platformFeeShannons || "0",
      platformFeeDisplay,
      netAmountShannons: rec.netAmountShannons,
      netAmountCkb: asset === "CKB" ? netDisplay : null,
      netAmountDisplay: netDisplay,
      feeShannons: rec.feeShannons || null,
      minCapacityCkb: rec.minCapacityCkb || 61,
      saltedAddressHash: rec.saltedAddressHash,
      isDemoAddress: Boolean(rec.isDemoAddress),
      autoForwarded: Boolean(rec.autoForwarded),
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
    let totalCkbShannons = 0n;
    let totalTusdBase = 0n;
    for (const rec of Object.values(this.payouts)) {
      if (rec.status === "FAILED") continue;
      if (String(rec.createdAt || "").slice(0, 10) === today) {
        count++;
        const amt = BigInt(rec.netAmountShannons || rec.settledTotalShannons || "0");
        if ((rec.asset || "CKB") === "TUSD") totalTusdBase += amt;
        else totalCkbShannons += amt;
      }
    }
    return {
      today,
      count,
      totalCkb: Number(totalCkbShannons) / 1e8,
      totalTusd: Number(totalTusdBase) / 1e6,
    };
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
              asset: rec.asset || "CKB",
              txHash: rec.txHash,
              amountShannons: rec.netAmountShannons,
              platformFeeShannons: rec.platformFeeShannons || "0",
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
        if (rec.txHash && rec.signedTransactionHex) {
          try {
            const signed = ccc.Transaction.fromBytes(ccc.bytesFrom(rec.signedTransactionHex));
            if (signed.hash() !== rec.txHash) throw new Error("Persisted payout transaction hash mismatch");
            await this.client.sendTransaction(signed);
            rec.status = "SENT";
            rec.error = null;
          } catch {
            rec.error = "Broadcast outcome pending. Retry reconciliation with the same signed transaction.";
          }
        } else if (rec.preparationVersion === 2) {
          rec.status = "FAILED";
          rec.error = "Interrupted before broadcast completed; no prepared transaction exists.";
        } else {
          rec.error = "Legacy interrupted payout has an unknown broadcast outcome. Operator reconciliation required before retry.";
        }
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
            asset: rec.asset || "CKB",
            txHash,
            amountShannons: rec.netAmountShannons,
            platformFeeShannons: rec.platformFeeShannons || "0",
            saltedAddressHash: rec.saltedAddressHash,
          });
          return;
        }
      } catch {}
    }
  }

  async withdrawOrder(order, body = {}) {
    if (!order) throw makeErr("Order not found", 404, "NOT_FOUND");

    // Reject tampered amount, asset, or fee fields explicitly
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
    if (body.asset !== undefined || body.udtTypeScript !== undefined) {
      throw makeErr(
        "Tampered request: do not send asset or udtTypeScript; payout asset is locked to the order's asset.",
        400,
        "TAMPERED_ASSET"
      );
    }
    if (
      body.platformFeeBps !== undefined ||
      body.platformFeeShannons !== undefined ||
      body.platformFee !== undefined ||
      body.feeShannons !== undefined
    ) {
      throw makeErr(
        "Tampered request: do not send platform fee fields; fee is computed server-side.",
        400,
        "TAMPERED_FEE"
      );
    }

    if (order.status !== "SETTLED") {
      throw makeErr(
        `Cannot withdraw before goods hold settles (current status: ${order.status}).`,
        409,
        "NOT_SETTLED"
      );
    }

    const asset = String(order.asset || "CKB").toUpperCase();
    if (asset !== "CKB" && asset !== "TUSD") {
      throw makeErr(
        `Seller withdrawal supports native testnet CKB and test TUSD only (this order is ${order.asset}).`,
        400,
        "UNSUPPORTED_ASSET"
      );
    }

    // Single-flight deduplication: 20 concurrent requests share 1 execution
    if (this.inFlight.has(order.id)) {
      const existing = await this.inFlight.get(order.id);
      return { idempotent: true, payout: this.sanitizeRecord(existing) };
    }

    // Existing non-failed payout -> idempotent return (never double-pay, never redirect address)
    const prev = this.payouts[order.id];
    const requestedDest = body.useDemoAddress ? this.demoAddress : String(body.address || "").trim();
    // If order locked an immutable payoutAddress at creation, reject any attempt to redirect it
    if (order.payoutAddress && requestedDest && requestedDest !== order.payoutAddress) {
      throw makeErr(
        "Order has an immutable payout address set at link creation; cannot redirect payout to a different address.",
        409,
        "PAYOUT_ADDRESS_LOCKED"
      );
    }
    if (prev && (prev.status === "SENT" || prev.status === "CONFIRMED" || prev.status === "REQUESTED")) {
      if (requestedDest) {
        const candidateHash = sha256Hex(`${this.payoutSalt}|${requestedDest}`);
        if (prev.saltedAddressHash && candidateHash !== prev.saltedAddressHash) {
          throw makeErr(
            "Withdrawal already exists for a different destination address; cannot redirect an existing payout.",
            409,
            "PAYOUT_ADDRESS_MISMATCH"
          );
        }
      }
      return { idempotent: true, payout: this.sanitizeRecord(prev) };
    }

    const effectiveBody =
      order.payoutAddress && !requestedDest
        ? { ...body, address: order.payoutAddress, useDemoAddress: false }
        : body;
    const work = this._executeWithdrawal(order, effectiveBody);
    this.inFlight.set(order.id, work);
    try {
      const rec = await work;
      return { idempotent: false, payout: this.sanitizeRecord(rec) };
    } finally {
      this.inFlight.delete(order.id);
    }
  }

  async autoForwardOrder(order) {
    if (!order || !order.payoutAddress) {
      return { attempted: false, ok: false, status: "NONE", payout: null, error: null };
    }
    try {
      const res = await this.withdrawOrder(order, {
        address: order.payoutAddress,
        autoForward: true,
      });
      return {
        attempted: true,
        ok: true,
        idempotent: res.idempotent,
        status: "FORWARDED",
        payout: res.payout,
        error: null,
      };
    } catch (err) {
      return {
        attempted: true,
        ok: false,
        idempotent: false,
        status: "FAILED_FALLBACK",
        payout: this.getPayoutForOrder(order.id),
        error: err.message || "Auto-forward failed; funds remain in hosted balance until withdrawn.",
        code: err.code || "AUTO_FORWARD_FAILED",
      };
    }
  }

  async _executeWithdrawal(order, body) {
    const asset = String(order.asset || "CKB").toUpperCase();
    const isTusd = asset === "TUSD";
    const destInput = body.useDemoAddress ? this.demoAddress : body.address;
    const addrInfo = await validateTestnetAddressAndMinCapacity(destInput, this.client);

    const settledTotalShannons = computeSettledTotalShannons(order);
    const platformFeeShannons = computePlatformFeeForOrder(order);
    const afterPlatformFee = settledTotalShannons - platformFeeShannons;
    const scale = isTusd ? 1e6 : 1e8;
    const settledDisplay = Number(settledTotalShannons) / scale;
    const unitLabel = isTusd ? "test TUSD" : "CKB";

    // Enforce per-payout cap
    const maxCap = isTusd ? MAX_PAYOUT_TUSD : MAX_PAYOUT_CKB;
    if (settledDisplay > maxCap) {
      throw makeErr(
        `Settled total (${settledDisplay} ${unitLabel}) exceeds per-payout testnet cap of ${maxCap} ${unitLabel}.`,
        400,
        "PAYOUT_CAP_EXCEEDED"
      );
    }

    // For CKB: deduct L1 network fee and check measured min output capacity (61 CKB).
    // For TUSD: recipient gets full settled net TUSD; float supplies the xUDT cell capacity & L1 fee.
    const netTargetShannons = isTusd ? afterPlatformFee : afterPlatformFee - ESTIMATED_NETWORK_FEE_SHANNONS;
    if (!isTusd && netTargetShannons < addrInfo.minCapacityShannons) {
      throw makeErr(
        `Settled net total (${(Number(afterPlatformFee) / 1e8).toFixed(3)} CKB minus ~0.002 CKB fee) is below CKB's measured minimum output capacity of ${addrInfo.minCapacityCkb} CKB for this address (${addrInfo.occupiedBytes} bytes). Create an order of at least ${addrInfo.minCapacityCkb + 2} CKB to withdraw.`,
        400,
        "BELOW_MIN_CAPACITY"
      );
    }

    // Accounting invariant: total withdrawn per order never exceeds settledTotal - platformFee
    if (netTargetShannons > afterPlatformFee || netTargetShannons <= 0n) {
      throw makeErr("Accounting invariant violation: payout exceeds settled net total.", 500, "ACCOUNTING_INVARIANT");
    }

    // Daily caps
    const daily = this._todayStats();
    if (
      daily.count >= MAX_DAILY_PAYOUTS ||
      (!isTusd && daily.totalCkb + settledDisplay > MAX_DAILY_PAYOUT_CKB) ||
      (isTusd && daily.totalTusd + settledDisplay > MAX_DAILY_PAYOUT_TUSD)
    ) {
      throw makeErr(
        `Daily testnet payout cap reached (${daily.count}/${MAX_DAILY_PAYOUTS} payouts).`,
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
      asset,
      status: "REQUESTED",
      preparationVersion: 2,
      settledTotalShannons: settledTotalShannons.toString(),
      platformFeeBps: PLATFORM_FEE_BPS,
      platformFeeShannons: platformFeeShannons.toString(),
      netAmountShannons: netTargetShannons.toString(),
      feeShannons: ESTIMATED_NETWORK_FEE_SHANNONS.toString(),
      minCapacityCkb: addrInfo.minCapacityCkb,
      saltedAddressHash,
      isDemoAddress: Boolean(body.useDemoAddress || addrInfo.address === this.demoAddress),
      autoForwarded: Boolean(body.autoForward),
      txHash: null,
      error: null,
      createdAt: now,
      updatedAt: now,
    };
    this.payouts[order.id] = rec;
    this._save();

    this.onEvent("PAYOUT_REQUESTED", {
      orderId: order.id,
      asset,
      amountShannons: rec.netAmountShannons,
      platformFeeShannons: rec.platformFeeShannons,
      saltedAddressHash,
    });

    try {
      const signer = new ccc.SignerCkbPrivateKey(this.client, this.payoutKeyHex);
      let tx;
      if (isTusd) {
        const udtTypeScript = ccc.Script.from({
          codeHash: TEST_TUSD_UDT_SCRIPT.code_hash,
          hashType: TEST_TUSD_UDT_SCRIPT.hash_type,
          args: TEST_TUSD_UDT_SCRIPT.args,
        });
        tx = ccc.Transaction.from({
          outputs: [{ lock: addrInfo.parsed.script, type: udtTypeScript }],
          outputsData: [ccc.numLeToBytes(netTargetShannons, 16)],
        });
        await tx.addCellDepsOfKnownScripts(this.client, ccc.KnownScript.XUdt);
        try {
          await tx.completeInputsByUdt(signer, udtTypeScript);
        } catch {
          throw makeErr(
            "Testnet TUSD payout float is temporarily empty. Retry once refilled.",
            503,
            "PAYOUT_FLOAT_EMPTY"
          );
        }
        const inUdt = await tx.getInputsUdtBalance(this.client, udtTypeScript);
        const outUdt = tx.getOutputsUdtBalance(udtTypeScript);
        const udtChange = inUdt - outUdt;
        if (udtChange > 0n) {
          const changeLock = (await signer.getRecommendedAddressObj()).script;
          tx.addOutput({ lock: changeLock, type: udtTypeScript }, ccc.numLeToBytes(udtChange, 16));
        }
        await tx.completeInputsByCapacity(signer);
        await tx.completeFeeBy(signer, PAYOUT_FEE_RATE);
      } else {
        const floatBalance = await signer.getBalance();
        if (floatBalance < netTargetShannons + ESTIMATED_NETWORK_FEE_SHANNONS) {
          throw makeErr(
            "Testnet payout float is temporarily empty. Retry once refilled.",
            503,
            "PAYOUT_FLOAT_EMPTY"
          );
        }
        tx = ccc.Transaction.from({
          outputs: [{ lock: addrInfo.parsed.script, capacity: netTargetShannons }],
        });
        await tx.completeInputsByCapacity(signer);
        await tx.completeFeeBy(signer, PAYOUT_FEE_RATE);
      }

      const signed = await signer.signTransaction(tx);
      rec.txHash = signed.hash();
      rec.signedTransactionHex = ccc.hexFrom(signed.toBytes());
      this._save();
      this.onEvent("PAYOUT_PREPARED", { orderId: order.id, txHash: rec.txHash });
      const txHash = await this.client.sendTransaction(signed);
      rec.status = "SENT";
      rec.txHash = txHash;
      rec.updatedAt = new Date().toISOString();
      this._save();

      this.onEvent("PAYOUT_SENT", {
        orderId: order.id,
        asset,
        txHash,
        amountShannons: rec.netAmountShannons,
        platformFeeShannons: rec.platformFeeShannons,
        saltedAddressHash,
      });

      this._pollConfirmation(order.id, txHash).catch(() => {});
      return rec;
    } catch (err) {
      rec.status = rec.signedTransactionHex ? "REQUESTED" : "FAILED";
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
