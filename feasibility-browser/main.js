import { Fiber, randomSecretKey } from "@nervosnetwork/fiber-js";
import { parseDocument } from "yaml";

const logEl = document.getElementById("log");
function log(msg) {
  logEl.textContent += "\n" + msg;
}

const _params = new URLSearchParams(window.location.search);
const HUB_WS_MULTIADDR =
  _params.get("hubMultiaddr") ||
  "/ip4/127.0.0.1/tcp/8238/ws/p2p/QmW8rimpbyX5JytEv9FwYCeyU8fvUkgZDCULf69E7XiQCG";

let fiberInstance = null;

function bytesToHex(u8) {
  return Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join("");
}
function hexToBytes(hex) {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function getOrCreatePersistedKeys() {
  // Stored in localStorage for reload-recovery test; NEVER logged or printed!
  let fk = localStorage.getItem("carly_feas_fk");
  let ck = localStorage.getItem("carly_feas_ck");
  if (!fk || !ck) {
    fk = bytesToHex(randomSecretKey());
    ck = bytesToHex(randomSecretKey());
    localStorage.setItem("carly_feas_fk", fk);
    localStorage.setItem("carly_feas_ck", ck);
  }
  return { fiberKey: hexToBytes(fk), ckbKey: hexToBytes(ck) };
}

async function proxyRpc(endpoint, method, params = []) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
  });
  return res.json();
}

async function sha256Hex(u8) {
  const buf = await crypto.subtle.digest("SHA-256", u8);
  return "0x" + bytesToHex(new Uint8Array(buf));
}

window.__fiberHarness = {
  async startNode() {
    const t0 = performance.now();
    fiberInstance = new Fiber();
    const config = parseDocument(
      fiberInstance.getDefaultConfig("testnet", "https://testnet.ckbapp.dev/"),
      { schema: "failsafe" }
    );
    config.setIn(["fiber", "listening_addr"], "/ip4/127.0.0.1/tcp/8228");
    config.setIn(["fiber", "bootnode_addrs"], [HUB_WS_MULTIADDR]);
    config.setIn(["fiber", "announce_listening_addr"], "false");

    const { fiberKey, ckbKey } = getOrCreatePersistedKeys();
    await fiberInstance.start(
      config.toString({ lineWidth: 0 }),
      fiberKey,
      ckbKey,
      undefined,
      "info",
      "/wasm"
    );
    const info = await fiberInstance.invokeCommand("node_info", []);
    await fiberInstance.invokeCommand("connect_peer", [{ address: HUB_WS_MULTIADDR, save: true }]);
    const elapsedMs = Math.round(performance.now() - t0);
    log(`Node started in ${elapsedMs}ms, pubkey=${info.pubkey}`);
    return {
      elapsedMs,
      version: info.version,
      pubkey: info.pubkey,
      default_funding_lock_script: info.default_funding_lock_script,
    };
  },

  async stopNode() {
    if (!fiberInstance) return { stopped: false };
    const t0 = performance.now();
    await fiberInstance.stop();
    fiberInstance = null;
    return { stopped: true, elapsedMs: Math.round(performance.now() - t0) };
  },

  async invoke(cmd, params = []) {
    return fiberInstance.invokeCommand(cmd, params);
  },

  async listChannels() {
    const r = await fiberInstance.invokeCommand("list_channels", [{}]);
    return r.channels;
  },

  async openChannelToHub(fundingAmountHex = "0xba43b7400") {
    // default 500 CKB = 50_000_000_000 shannons = 0xba43b7400
    const hubInfo = await proxyRpc("/api/hub-rpc", "node_info");
    const openRes = await fiberInstance.invokeCommand("open_channel", [
      {
        pubkey: hubInfo.result.pubkey,
        funding_amount: fundingAmountHex,
        public: false,
      },
    ]);
    log(`open_channel initiated: ${openRes.temporary_channel_id}`);
    const t0 = Date.now();
    for (let i = 0; i < 120; i++) {
      const chs = await fiberInstance.invokeCommand("list_channels", [{}]);
      const ready = chs.channels.find((c) => c.state.state_name === "ChannelReady");
      if (ready) {
        log(`ChannelReady! id=${ready.channel_id}`);
        return { ok: true, channel_id: ready.channel_id, elapsedMs: Date.now() - t0, channel: ready };
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
    return { ok: false, error: "Timed out waiting for ChannelReady" };
  },

  async run50Payments(count = 50) {
    const results = [];
    for (let i = 1; i <= count; i++) {
      const t0 = performance.now();
      try {
        const preBytes = crypto.getRandomValues(new Uint8Array(32));
        const preHex = "0x" + bytesToHex(preBytes);
        const inv = await proxyRpc("/api/hub-rpc", "new_invoice", [
          {
            amount: "0x5f5e100", // 1 CKB
            description: `WASM-Pay-${i}`,
            currency: "Fibt",
            payment_preimage: preHex,
            hash_algorithm: "sha256",
          },
        ]);
        if (inv.error) throw new Error("hub new_invoice: " + JSON.stringify(inv.error));
        const pay = await fiberInstance.invokeCommand("send_payment", [
          { invoice: inv.result.invoice_address },
        ]);
        // Poll get_payment until Success or Failed
        let status = pay.status;
        let failedError = pay.failed_error || null;
        const hash = pay.payment_hash;
        for (let w = 0; w < 60 && status !== "Success" && status !== "Failed"; w++) {
          await new Promise((r) => setTimeout(r, 100));
          const gp = await fiberInstance.invokeCommand("get_payment", [{ payment_hash: hash }]);
          status = gp.status;
          failedError = gp.failed_error || null;
        }
        const ms = Math.round(performance.now() - t0);
        results.push({ i, ok: status === "Success", status, failedError, ms });
      } catch (e) {
        results.push({ i, ok: false, error: String(e), ms: Math.round(performance.now() - t0) });
      }
    }
    return results;
  },

  async runHoldAndSettle(targetEndpoint = "/api/hub-rpc") {
    const t0 = performance.now();
    const preBytes = crypto.getRandomValues(new Uint8Array(32));
    const preHex = "0x" + bytesToHex(preBytes);
    const hashHex = await sha256Hex(preBytes);

    const inv = await proxyRpc(targetEndpoint, "new_invoice", [
      {
        amount: "0x5f5e100", // 1 CKB
        description: "WASM-Hold-Settle",
        currency: "Fibt",
        payment_hash: hashHex,
        hash_algorithm: "sha256",
      },
    ]);
    if (inv.error) return { ok: false, stage: "new_invoice", error: inv.error };

    await fiberInstance.invokeCommand("send_payment", [{ invoice: inv.result.invoice_address }]);
    // Wait for Received on payee
    let held = false;
    for (let w = 0; w < 60; w++) {
      const gi = await proxyRpc(targetEndpoint, "get_invoice", [{ payment_hash: hashHex }]);
      if (gi.result?.status === "Received") {
        held = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    if (!held) return { ok: false, stage: "hold_lock" };
    const lockMs = Math.round(performance.now() - t0);

    const tSettle0 = performance.now();
    const settle = await proxyRpc(targetEndpoint, "settle_invoice", [
      { payment_hash: hashHex, payment_preimage: preHex },
    ]);
    if (settle.error) return { ok: false, stage: "settle_invoice", error: settle.error };

    let status = "Inflight";
    for (let w = 0; w < 60; w++) {
      const gp = await fiberInstance.invokeCommand("get_payment", [{ payment_hash: hashHex }]);
      status = gp.status;
      if (status === "Success" || status === "Failed") break;
      await new Promise((r) => setTimeout(r, 100));
    }
    const settleMs = Math.round(performance.now() - tSettle0);
    return { ok: status === "Success", status, lockMs, settleMs };
  },

  async lockHoldOnly(targetEndpoint = "/api/hub-rpc") {
    const preBytes = crypto.getRandomValues(new Uint8Array(32));
    const preHex = "0x" + bytesToHex(preBytes);
    const hashHex = await sha256Hex(preBytes);
    const inv = await proxyRpc(targetEndpoint, "new_invoice", [
      {
        amount: "0x5f5e100",
        description: "WASM-BackgroundTab-Hold",
        currency: "Fibt",
        payment_hash: hashHex,
        hash_algorithm: "sha256",
      },
    ]);
    await fiberInstance.invokeCommand("send_payment", [{ invoice: inv.result.invoice_address }]);
    for (let w = 0; w < 60; w++) {
      const gi = await proxyRpc(targetEndpoint, "get_invoice", [{ payment_hash: hashHex }]);
      if (gi.result?.status === "Received") {
        return { ok: true, hashHex, preHex };
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    return { ok: false };
  },

  async settleAndCheckPayment(targetEndpoint, hashHex, preHex) {
    const t0 = performance.now();
    const settle = await proxyRpc(targetEndpoint, "settle_invoice", [
      { payment_hash: hashHex, payment_preimage: preHex },
    ]);
    if (settle.error) return { ok: false, error: settle.error };
    let status = "Inflight";
    for (let w = 0; w < 80; w++) {
      const gp = await fiberInstance.invokeCommand("get_payment", [{ payment_hash: hashHex }]);
      status = gp.status;
      if (status === "Success" || status === "Failed") break;
      await new Promise((r) => setTimeout(r, 150));
    }
    return { ok: status === "Success", status, settleMs: Math.round(performance.now() - t0), visibilityState: document.visibilityState };
  },

  async testPasskeyLogin() {
    if (!window.PublicKeyCredential || !navigator.credentials) {
      return { ok: false, error: "WebAuthn not supported" };
    }
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const userId = crypto.getRandomValues(new Uint8Array(16));
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: "Carly Feasibility Harness", id: location.hostname },
          user: { id: userId, name: "buyer@carly.test", displayName: "Carly Test Buyer" },
          pubKeyCredParams: [{ alg: -7, type: "public-key" }],
          authenticatorSelection: {
            authenticatorAttachment: "platform",
            userVerification: "required",
            residentKey: "required",
          },
          timeout: 15000,
        },
      });
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge: crypto.getRandomValues(new Uint8Array(32)),
          rpId: location.hostname,
          allowCredentials: [{ id: cred.rawId, type: "public-key" }],
          userVerification: "required",
          timeout: 15000,
        },
      });
      return {
        ok: Boolean(cred && assertion),
        credentialIdLen: cred.rawId.byteLength,
        signatureLen: assertion.response.signature.byteLength,
      };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
};

log("Harness ready: window.__fiberHarness");
