/**
 * Carly Escrow Core — Thin Fiber Network JSON-RPC Adapter (fnn v0.10.1)
 * Never prints, logs, or accepts private keys.
 */

import {
  DEFAULT_CHECKOUT_EXPIRY_SECS,
  DEFAULT_FINAL_EXPIRY_DELTA_MS,
  validateDeliveryWindowMs,
} from "./constants.mjs";

export class FiberRpcError extends Error {
  constructor(method, rpcError) {
    super(`Fiber RPC ${method} failed (${rpcError?.code ?? "unknown"}): ${rpcError?.message ?? String(rpcError)}`);
    this.name = "FiberRpcError";
    this.method = method;
    this.code = rpcError?.code ?? -32000;
    this.rpcMessage = rpcError?.message ?? String(rpcError);
    this.data = rpcError?.data ?? null;
  }
}

export class FiberClient {
  constructor(rpcUrl, authToken = null) {
    if (!rpcUrl) throw new Error("FiberClient requires rpcUrl");
    this.rpcUrl = rpcUrl;
    this.authToken = authToken || null;
    this._id = 1;
  }

  async call(method, params = []) {
    const headers = { "Content-Type": "application/json" };
    if (this.authToken) {
      headers["Authorization"] = `Bearer ${this.authToken}`;
    }
    const res = await fetch(this.rpcUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ id: this._id++, jsonrpc: "2.0", method, params }),
    });
    if (!res.ok) {
      throw new Error(`Fiber RPC HTTP ${res.status} on ${method}`);
    }
    const json = await res.json();
    if (json.error) {
      throw new FiberRpcError(method, json.error);
    }
    return json.result;
  }

  async nodeInfo() {
    return this.call("node_info", []);
  }

  async listChannels() {
    const r = await this.call("list_channels", [{}]);
    return r.channels || [];
  }

  /**
   * Creates a HOLD invoice using ONLY caller-supplied payment_hash (never preimage).
   */
  async newHoldInvoice({
    amountHex,
    paymentHash,
    description,
    currency = "Fibt",
    hashAlgorithm = "sha256",
    checkoutExpirySecs = DEFAULT_CHECKOUT_EXPIRY_SECS,
    finalExpiryDeltaMs = DEFAULT_FINAL_EXPIRY_DELTA_MS,
    udtTypeScript = null,
  }) {
    if (!/^0x[0-9a-fA-F]{64}$/.test(paymentHash)) {
      throw new Error("paymentHash must be a 32-byte 0x-prefixed hex string");
    }
    validateDeliveryWindowMs(finalExpiryDeltaMs);

    const payload = {
      amount: amountHex,
      description,
      currency,
      payment_hash: paymentHash,
      hash_algorithm: hashAlgorithm,
      expiry: "0x" + checkoutExpirySecs.toString(16),
      final_expiry_delta: "0x" + finalExpiryDeltaMs.toString(16),
    };
    if (udtTypeScript) {
      payload.udt_type_script = udtTypeScript;
    }
    return this.call("new_invoice", [payload]);
  }

  async getInvoice(paymentHash) {
    return this.call("get_invoice", [{ payment_hash: paymentHash }]);
  }

  async settleInvoice(paymentHash, paymentPreimage) {
    return this.call("settle_invoice", [
      { payment_hash: paymentHash, payment_preimage: paymentPreimage },
    ]);
  }

  async cancelInvoice(paymentHash) {
    return this.call("cancel_invoice", [{ payment_hash: paymentHash }]);
  }

  async sendPayment(invoiceAddress, tlcExpiryLimitMs = null) {
    const params = { invoice: invoiceAddress };
    if (typeof tlcExpiryLimitMs === "number" && Number.isFinite(tlcExpiryLimitMs) && tlcExpiryLimitMs > 0) {
      params.tlc_expiry_limit = "0x" + Math.round(tlcExpiryLimitMs).toString(16);
    }
    return this.call("send_payment", [params]);
  }

  async getPayment(paymentHash) {
    return this.call("get_payment", [{ payment_hash: paymentHash }]);
  }

  async openChannel({ pubkey, fundingAmountHex, publicChannel = false }) {
    return this.call("open_channel", [
      {
        pubkey,
        funding_amount: fundingAmountHex,
        public: publicChannel,
      },
    ]);
  }
}
