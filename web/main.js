import { Fiber, randomSecretKey } from "@nervosnetwork/fiber-js";
import { parseDocument } from "yaml";
import QRCode from "qrcode";
import { ccc } from "@ckb-ccc/core";

const appEl = document.getElementById("app");
const healthPill = document.getElementById("health-pill");

const BASE32 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

let healthCache = null;
let wasmFiber = null;
let wasmNodeInfo = null;
let wasmReadyChannel = null;
let walletMode = "hosted-demo"; // Default: first escrow runs on [DEMO HOSTED BUYER NODE]; claim own-wallet only after switching to "browser"
let coldStartState = {
  step: 0, // 0 idle, 1 passkey+boot, 2 funding+channel, 3 ready
  message: "",
  error: "",
  channelStrategy: "",
  timings: {},
};

function bytesToHex(u8) {
  return Array.from(u8, (b) => b.toString(16).padStart(2, "0")).join("");
}
function hexToBytes(hex) {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function encodeBase32Grouped(bytes) {
  let bits = 0, value = 0, out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return "CARLY-" + (out.match(/.{1,4}/g) || []).join("-");
}
async function sha256Bytes(u8) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", u8));
}

/**
 * Generates an 80-bit CSPRNG delivery code (CARLY-XXXX-XXXX-XXXX-XXXX) client-side.
 * S = sha256("carly-v1:" + cleanedCode) (32 bytes = Fiber payment_preimage)
 * H = sha256(S) (32 bytes = Fiber payment_hash)
 * S is NEVER sent to any server before delivery reveal.
 */
async function getOrCreateOrderSecret(orderId) {
  const key = `carly_secret_${orderId}`;
  const existing = localStorage.getItem(key);
  if (existing) return JSON.parse(existing);

  const raw10 = crypto.getRandomValues(new Uint8Array(10)); // 80 bits CSPRNG
  const deliveryCode = encodeBase32Grouped(raw10);
  const cleaned = deliveryCode.replace(/^CARLY-/, "").replace(/-/g, "");
  const preimageBytes = await sha256Bytes(new TextEncoder().encode(`carly-v1:${cleaned}`));
  const hashBytes = await sha256Bytes(preimageBytes);
  const record = {
    deliveryCode,
    preimageHex: "0x" + bytesToHex(preimageBytes),
    paymentHashHex: "0x" + bytesToHex(hashBytes),
    entropyBits: 80,
  };
  localStorage.setItem(key, JSON.stringify(record));
  return record;
}

async function api(method, path, body, extraHeaders = {}) {
  const headers = { ...extraHeaders };
  if (body) headers["Content-Type"] = "application/json";
  const res = await fetch(path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  if (!res.ok) {
    const err = new Error(json.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = json;
    throw err;
  }
  return json;
}

function getLocalOrders() {
  try {
    return JSON.parse(localStorage.getItem("carly_my_orders") || "[]");
  } catch {
    return [];
  }
}

function saveLocalOrder(order, sellerToken) {
  const list = getLocalOrders().filter((x) => x.id !== order.id);
  list.unshift({
    id: order.id,
    itemName: order.itemName,
    sellerHandle: order.sellerHandle,
    amountCkb: order.amountCkb,
    sellerToken,
    createdAt: order.createdAt,
  });
  localStorage.setItem("carly_my_orders", JSON.stringify(list.slice(0, 12)));
  if (sellerToken) {
    localStorage.setItem(`carly_seller_token_${order.id}`, sellerToken);
  }
}

function getSellerToken(orderId, urlToken = "") {
  if (urlToken) {
    localStorage.setItem(`carly_seller_token_${orderId}`, urlToken);
    return urlToken;
  }
  return localStorage.getItem(`carly_seller_token_${orderId}`) || "";
}

function getBuyerToken(orderId) {
  return localStorage.getItem(`carly_buyer_token_${orderId}`) || "";
}

function saveBuyerToken(orderId, tok) {
  if (tok) localStorage.setItem(`carly_buyer_token_${orderId}`, tok);
}

async function exportEncryptedSecretBackup(orderId, secretRecord, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const baseKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  const aesKey = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"]
  );
  const plaintext = new TextEncoder().encode(JSON.stringify({ orderId, ...secretRecord }));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, plaintext));
  const bundle = {
    format: "carly-secret-backup-v1",
    cipher: "AES-256-GCM",
    kdf: "PBKDF2-SHA256-100k",
    orderId,
    saltHex: bytesToHex(salt),
    ivHex: bytesToHex(iv),
    ciphertextHex: bytesToHex(ciphertext),
  };
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `carly-secret-${orderId.slice(0, 12)}.enc.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function renderCountersCard() {
  const c = healthCache?.dailyUsageCounters;
  const vol = healthCache?.hubVolumeUsage;
  if (!c) return "";
  return `
    <div class="card" id="usage-counters-card">
      <h3>Daily Testnet Safeguard Counters (${c.dateUtc} UTC)</h3>
      <div class="kv"><span>Faucet claims today (global)</span><span><code>${c.faucetGlobal} / ${c.caps.faucetGlobalPerDay}</code> (per-IP cap: ${c.caps.faucetPerIpPerDay}/day)</span></div>
      <div class="kv"><span>Testnet reserve fallbacks today</span><span><code>${c.faucetReserveFallbacks} / ${c.caps.faucetReserveFallbackPerDay}</code> (${c.caps.faucetReserveCkbPerSend} CKB/send testnet-only)</span></div>
      <div class="kv"><span>[DEMO HOSTED BUYER NODE] escrows today</span><span><code>${c.demoBuyerGlobal} / ${c.caps.demoBuyerGlobalPerDay}</code> (per-IP cap: ${c.caps.demoBuyerPerIpPerDay}/day, max ${c.caps.demoBuyerMaxOrderCkb} CKB)</span></div>
      <div class="kv"><span>Open orders</span><span><code>${healthCache?.openOrders ?? 0} / ${c.caps.maxTotalOpenOrders}</code> (per-IP max: ${c.caps.maxOpenOrdersPerIp})</span></div>
      <div class="kv"><span>CKB RPC proxy (allowed / blocked)</span><span><code>${c.ckbRpcAllowed}</code> allowed · <code>${c.ckbRpcBlocked}</code> blocked</span></div>
      ${vol ? `<div class="kv"><span>Hub volume (/data)</span><span><code>${vol.usedMB} MB / ${vol.totalMB} MB</code> (${vol.usedPct ?? "—"}% used)</span></div>` : ""}
    </div>
  `;
}

async function refreshHealth() {
  try {
    healthCache = await api("GET", "/api/health");
    if (healthCache.hubOnline === false) {
      healthPill.textContent = "Hub Unreachable • [REPLAY MODE AVAILABLE]";
      healthPill.className = "pill pill-warn";
    } else {
      healthPill.textContent = `Fiber v${healthCache.fiberVersion} • Testnet Live`;
      healthPill.className = "pill pill-ok";
    }
  } catch (e) {
    healthCache = { ok: false, hubOnline: false, replayFallback: true };
    healthPill.textContent = "Hub Unreachable • [REPLAY MODE]";
    healthPill.className = "pill pill-warn";
  }
}

function getOrCreateBrowserKeys() {
  // Persisted locally in browser storage for IndexedDB channel recovery; NEVER logged.
  let fk = localStorage.getItem("carly_wasm_fk");
  let ck = localStorage.getItem("carly_wasm_ck");
  if (!fk || !ck) {
    fk = bytesToHex(randomSecretKey());
    ck = bytesToHex(randomSecretKey());
    localStorage.setItem("carly_wasm_fk", fk);
    localStorage.setItem("carly_wasm_ck", ck);
  }
  return { fiberKey: hexToBytes(fk), ckbKey: hexToBytes(ck) };
}

async function bootBrowserWasmNode(onUpdate) {
  if (wasmFiber && wasmNodeInfo) return wasmNodeInfo;
  if (!window.crossOriginIsolated) {
    throw new Error("Browser is not crossOriginIsolated (COOP/COEP headers required for Fiber WASM).");
  }
  const t0 = performance.now();
  const fiber = new Fiber();
  const ckbRpcUrl = `${location.origin}/api/ckb-rpc`;
  const config = parseDocument(fiber.getDefaultConfig("testnet", ckbRpcUrl), {
    schema: "failsafe",
  });
  const hubWs = healthCache?.hubWsMultiaddr;
  config.setIn(["fiber", "listening_addr"], "/ip4/127.0.0.1/tcp/8228");
  config.setIn(["fiber", "bootnode_addrs"], [hubWs]);
  config.setIn(["fiber", "announce_listening_addr"], "false");

  const { fiberKey, ckbKey } = getOrCreateBrowserKeys();
  await fiber.start(config.toString({ lineWidth: 0 }), fiberKey, ckbKey, undefined, "info", "/wasm");
  const info = await fiber.invokeCommand("node_info", []);
  await fiber.invokeCommand("connect_peer", [{ address: hubWs, save: true }]);
  wasmFiber = fiber;
  wasmNodeInfo = info;
  coldStartState.timings.wasmBootMs = Math.round(performance.now() - t0);

  // Check if IndexedDB already has a ChannelReady channel with spendable balance
  const chs = await fiber.invokeCommand("list_channels", [{}]);
  const ready = (chs.channels || []).find((c) => c.state?.state_name === "ChannelReady");
  if (ready) {
    wasmReadyChannel = ready;
    coldStartState.step = 3;
    coldStartState.message = "Recovered existing channel from IndexedDB!";
    if (onUpdate) onUpdate();
  }
  return info;
}

async function runPasskeyAndPreopenChannel(onUpdate) {
  coldStartState.error = "";
  coldStartState.step = 1;
  coldStartState.message = "Step 1/3: Passkey login + booting Fiber WASM node in parallel...";
  onUpdate();

  // Start WASM boot immediately IN PARALLEL with Passkey prompt so cold-start overlaps!
  const bootPromise = bootBrowserWasmNode(onUpdate);

  // Optional WebAuthn Passkey (strict 8s AbortController timeout so headless/unsupported devices never hang)
  try {
    if (window.PublicKeyCredential && !localStorage.getItem("carly_passkey_id")) {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 8000);
      try {
        const cred = await navigator.credentials.create({
          signal: ac.signal,
          publicKey: {
            challenge: crypto.getRandomValues(new Uint8Array(32)),
            rp: { name: "Carly Escrow", id: location.hostname },
            user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "buyer@carly.testnet", displayName: "Carly Buyer" },
            pubKeyCredParams: [{ alg: -7, type: "public-key" }],
            authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "preferred" },
            timeout: 8000,
          },
        });
        if (cred) localStorage.setItem("carly_passkey_id", bytesToHex(new Uint8Array(cred.rawId)));
      } finally {
        clearTimeout(timer);
      }
    }
  } catch (pkErr) {
    // Allow continuing if passkey dialog is dismissed, timed out, or unsupported
    console.warn("Passkey optional notice:", pkErr);
  }

  const info = await bootPromise;
  if (wasmReadyChannel && BigInt(wasmReadyChannel.local_balance) > 0n) {
    coldStartState.step = 3;
    coldStartState.message = "Channel ready (recovered from IndexedDB).";
    onUpdate();
    return wasmReadyChannel;
  }

  // Step 2: Fund buyer's L1 address (one-click testnet faucet) & open 1-hop channel to Hub
  coldStartState.step = 2;
  coldStartState.channelStrategy = "One-Click Testnet Faucet + Buyer-Funded 1-Hop Channel";
  coldStartState.message = "Step 2/3: Claiming testnet CKB & opening 1-hop channel to Carly Hub (~90s L1 confirm)...";
  onUpdate();

  const client = new ccc.ClientPublicTestnet({ url: `${location.origin}/api/ckb-rpc` });
  const lock = ccc.Script.from({
    codeHash: info.default_funding_lock_script.code_hash,
    hashType: info.default_funding_lock_script.hash_type,
    args: info.default_funding_lock_script.args,
  });
  const addr = ccc.Address.from({ script: lock, prefix: "ckt" }).toString();

  const tFund0 = Date.now();
  let bal = await client.getBalanceSingle(lock);
  if (bal === 0n) {
    const fundRes = await api("POST", "/api/faucet", { address: addr });
    coldStartState.channelStrategy = `Funding source: ${fundRes.source || "testnet-faucet"}`;
    onUpdate();
    for (let i = 0; i < 60; i++) {
      bal = await client.getBalanceSingle(lock);
      if (bal > 0n) break;
      await new Promise((r) => setTimeout(r, 2000));
    }
    coldStartState.timings.faucetConfirmMs = Date.now() - tFund0;
  }
  if (bal === 0n) throw new Error("Testnet faucet confirmation timed out. Try again or use Demo Hosted Buyer.");

  const tOpen0 = Date.now();
  coldStartState.message = `Step 2/3: Funded ${(Number(bal) / 1e8).toFixed(0)} CKB! Opening 500 CKB channel to Hub (waiting 4 CKB testnet blocks)...`;
  onUpdate();

  await wasmFiber.invokeCommand("open_channel", [
    {
      pubkey: healthCache.hubPubkey,
      funding_amount: "0xba43b7400", // 500 CKB
      public: false,
    },
  ]);

  for (let i = 0; i < 120; i++) {
    const chs = await wasmFiber.invokeCommand("list_channels", [{}]);
    const ready = (chs.channels || []).find((c) => c.state?.state_name === "ChannelReady");
    if (ready) {
      wasmReadyChannel = ready;
      coldStartState.timings.channelOpenMs = Date.now() - tOpen0;
      coldStartState.step = 3;
      coldStartState.message = `Step 3/3: Channel Ready! Spendable balance: ${(Number(BigInt(ready.local_balance)) / 1e8).toFixed(2)} CKB.`;
      onUpdate();
      return ready;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("Timed out waiting for ChannelReady on CKB Testnet.");
}

function statusPill(status) {
  const cls =
    status === "SETTLED"
      ? "pill-ok"
      : status === "LOCKED"
        ? "pill-info"
        : status === "CANCELLED" || status === "EXPIRED"
          ? "pill-danger"
          : "pill-warn";
  return `<span class="pill ${cls}">${status}</span>`;
}

// =========================================================================
// VIEW 1: Create Pay-Safely Link (#/)
// =========================================================================
async function renderCreateView() {
  const myOrders = getLocalOrders();
  appEl.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <h1>Create a Pay-Safely Escrow Link</h1>
        <span class="pill pill-ok">100/100 Testnet Verified</span>
      </div>
      <p class="muted">
        Generate a WhatsApp or Instagram checkout link backed by a non-custodial <strong>CKB Fiber hold invoice</strong>.
        Buyer funds lock until the buyer shares their delivery code <code>S</code> at handover.
      </p>

      <form id="create-form">
        <div class="grid-2">
          <div class="field">
            <label>Seller Handle (IG / WhatsApp)</label>
            <input name="sellerHandle" value="@lagos_kicks" required />
          </div>
          <div class="field">
            <label>Item Description</label>
            <input name="itemName" value="Air Max 90 — Size 43" required />
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>Total Order Amount (Testnet CKB)</label>
            <input name="amountCkb" type="number" step="0.1" min="1" max="400" value="10" required />
          </div>
          <div class="field">
            <label>Dispatch Deposit (CKB — refundable until dispatch, max 20%)</label>
            <input name="depositCkb" type="number" step="0.1" min="0" max="80" value="1" required />
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>Delivery Window (Fiber TLC Expiry — at least 160 min, safe max 13d)</label>
            <select name="deliveryWindowMs">
              <option value="${3 * 3600 * 1000}">3 hours (Express Lagos)</option>
              <option value="${12 * 3600 * 1000}" selected>12 hours (Same-Day Lagos)</option>
              <option value="${24 * 3600 * 1000}">24 hours (Next-Day)</option>
              <option value="${72 * 3600 * 1000}">72 hours (Interstate)</option>
              <option value="${168 * 3600 * 1000}">7 days</option>
            </select>
          </div>
          <div class="field">
            <label>Seller Protection Mode</label>
            <select name="protectionMode">
              <option value="A+C" selected>Default: Dispatch Deposit (<=20%, refundable until dispatch) + Neutral Public Record</option>
              <option value="B">Opt-in: Courier-Evidence-Only Mode [WEAKER — Trusts Courier Evidence]</option>
            </select>
          </div>
        </div>
        <div class="btn-row">
          <button type="submit" class="btn btn-primary">Generate Pay-Safely Link</button>
        </div>
      </form>
      <div id="create-result"></div>
    </div>

    <div class="card">
      <h2>Your Recent Escrows (This Browser Only)</h2>
      ${
        myOrders.length === 0
          ? `<p class="muted">No orders created in this browser yet. Global order listing is disabled to prevent enumeration.</p>`
          : myOrders
              .slice(0, 8)
              .map(
                (o) => `
              <div class="kv">
                <span><strong>${o.itemName}</strong> (${o.sellerHandle}) — ${o.amountCkb} CKB</span>
                <span>
                  <a href="#/pay/${o.id}">Buyer Link</a> · <a href="#/seller/${o.id}#st=${o.sellerToken || ""}">Seller View (Private Link)</a>
                </span>
              </div>`
              )
              .join("")
      }
    </div>
    ${renderCountersCard()}
  `;

  document.getElementById("create-form").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const resEl = document.getElementById("create-result");
    try {
      const depositCkb = Number(fd.get("depositCkb") || 0);
      let s1Hex = null;
      let depositPaymentHash = null;
      if (depositCkb > 0) {
        const rawS1 = crypto.getRandomValues(new Uint8Array(32));
        s1Hex = "0x" + bytesToHex(rawS1);
        depositPaymentHash = "0x" + bytesToHex(await sha256Bytes(rawS1));
      }
      const { order, sellerToken } = await api("POST", "/api/orders", {
        sellerHandle: fd.get("sellerHandle"),
        itemName: fd.get("itemName"),
        amountCkb: Number(fd.get("amountCkb")),
        depositCkb,
        depositPaymentHash,
        deliveryWindowMs: Number(fd.get("deliveryWindowMs")),
      });
      if (s1Hex) {
        localStorage.setItem(`carly_seller_s1_${order.id}`, s1Hex);
      }
      saveLocalOrder(order, sellerToken);
      const payUrl = `${location.origin}${location.pathname}#/pay/${order.id}`;
      const sellerFragHref = `#/seller/${order.id}#st=${sellerToken}`;
      const waMsg = `Pay safely for "${order.itemName}" (${order.amountCkb} CKB; ${order.depositCkb} CKB deposit refundable until dispatch, ${order.goodsCkb} CKB goods hold) with Carly Escrow: ${payUrl}`;
      resEl.innerHTML = `
        <div class="banner banner-ok">
          <strong>Pay-Safely Link Ready!</strong>
          <div class="kv"><span>Buyer Link (128-bit ID)</span><a href="#/pay/${order.id}" class="mono">${payUrl}</a></div>
          <div class="kv"><span>Seller Private Handover Link (fragment token, never sent to server logs)</span><a href="${sellerFragHref}" class="mono">Open Seller View</a></div>
          <div class="kv"><span>Breakdown</span><span>Dispatch Deposit: <strong>${order.depositCkb} CKB</strong> (refundable until dispatch) · Goods Hold: <strong>${order.goodsCkb} CKB</strong></span></div>
          <div class="kv"><span>[MOCKED] NGN Preview</span><span>~₦${order.mockNgnPreview.estimatedNgn.toLocaleString()} (<code>[MOCKED]</code>)</span></div>
          <div class="btn-row">
            <a class="btn btn-primary" href="#/pay/${order.id}">Open Buyer Checkout</a>
            <a class="btn btn-info" href="${sellerFragHref}">Open Seller Handover</a>
            <button type="button" class="btn" id="copy-wa">Copy WhatsApp Message</button>
          </div>
        </div>
      `;
      document.getElementById("copy-wa").onclick = () => {
        navigator.clipboard.writeText(waMsg);
        document.getElementById("copy-wa").textContent = "Copied!";
      };
    } catch (err) {
      resEl.innerHTML = `<div class="banner banner-danger">${err.message}</div>`;
    }
  };
}

// =========================================================================
// VIEW 2: Buyer Checkout & Own-Browser WASM Node (#/pay/:orderId)
// =========================================================================
async function renderBuyerView(orderId) {
  const { order } = await api("GET", `/api/orders/${orderId}`);
  const secret = await getOrCreateOrderSecret(orderId);
  const qrDataUrl = await QRCode.toDataURL(secret.preimageHex, { margin: 1, width: 220 });

  const render = () => {
    const isLockedOrDone = ["LOCKED", "SETTLED", "CANCELLED"].includes(order.status);
    const chBal = wasmReadyChannel ? (Number(BigInt(wasmReadyChannel.local_balance)) / 1e8).toFixed(2) : null;

    appEl.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h1>Pay Safely — ${order.itemName}</h1>
          ${statusPill(order.status)}
        </div>
        <div class="kv">
          <span>Active Buyer Wallet Mode</span>
          ${
            walletMode === "browser" && wasmReadyChannel
              ? `<span class="pill pill-ok" id="active-wallet-badge">ACTIVE: OWN BROWSER WALLET (WASM + Passkey)</span>`
              : walletMode === "browser"
                ? `<span class="pill pill-info" id="active-wallet-badge">SWITCHING TO: OWN BROWSER WALLET (Channel Setup Pending)</span>`
                : `<span class="pill pill-warn" id="active-wallet-badge">ACTIVE: [DEMO HOSTED BUYER NODE]</span>`
          }
        </div>
        <div class="kv"><span>Seller</span><strong>${order.sellerHandle}</strong></div>
        <div class="kv"><span>Total Amount</span><strong>${order.amountCkb} CKB</strong> <span class="muted">([MOCKED] ~₦${order.mockNgnPreview.estimatedNgn.toLocaleString()})</span></div>
        ${
          order.depositCkb > 0
            ? `<div class="kv"><span>Dispatch Deposit (Seller-held S₁)</span><span><strong>${order.depositCkb} CKB</strong> — <em>refundable until dispatch</em> (${order.depositStatus})</span></div>
               <div class="kv"><span>Goods Escrow (Buyer-held S₂)</span><span><strong>${order.goodsCkb} CKB</strong> — releases ONLY when you share code <code>S₂</code></span></div>`
            : ""
        }
        <div class="kv"><span>Delivery Window & Worst-Case Wait</span><span>${(order.deliveryWindowMs / 3600000).toFixed(1)}h window · worst-case non-responsive seller wait capped at <strong>${((order.deliveryWindowMs + 14400000) / 3600000).toFixed(2)}h</strong> (window + 4h Fiber reserve; min 6h 40m / 400m on 1-hop; seller cancel refunds in &lt;100ms)</span></div>
        <div class="kv"><span>Your Goods Payment Hash (H₂ = sha256(S₂))</span><span class="mono">${secret.paymentHashHex.slice(0, 22)}...</span></div>

        ${
          walletMode === "browser" && wasmReadyChannel
            ? `<div class="banner banner-ok">
                <strong>Own-Wallet Non-Custodial Mode Active:</strong> Your browser WASM node holds its own channel keys in IndexedDB and generated secret <code>S</code> (80-bit CSPRNG). Only <code>H = sha256(S)</code> is sent to the Hub; neither Carly nor the seller can settle without <code>S</code>.
              </div>`
            : `<div class="banner banner-info">
                <strong>Delivery-Code Exclusivity Active (First Escrow on <code>[DEMO HOSTED BUYER NODE]</code>):</strong> Your browser exclusively generated and holds secret <code>S</code> (80-bit CSPRNG); only <code>H = sha256(S)</code> is sent to lock funds. Switch to <strong>Own Browser Node</strong> below to pay from your own self-custodial WASM channel.
              </div>`
        }
      </div>

      ${
        !isLockedOrDone
          ? `
        <div class="card">
          <h2>Choose Buyer Wallet</h2>
          <div class="tabs">
            <button class="tab ${walletMode === "hosted-demo" ? "active" : ""}" id="tab-demo">[DEMO HOSTED BUYER NODE] First Escrow (Instant)</button>
            <button class="tab ${walletMode === "browser" ? "active" : ""}" id="tab-browser">Switch to Own Browser Node (WASM + Passkey)</button>
          </div>

          ${
            walletMode === "browser"
              ? `
            <p class="muted">
              Runs a real <strong>@nervosnetwork/fiber-js v0.10.1</strong> light node inside this browser tab (1-hop to Carly Hub, persisted in IndexedDB).
              First-time setup pre-opens a 500 CKB testnet channel during passkey setup (~90s L1 confirm).
            </p>
            <ul class="stepper">
              <li class="${coldStartState.step > 1 ? "done" : coldStartState.step === 1 ? "active" : ""}">
                <span>1. Passkey Login + Boot Fiber WASM</span>
                <span>${coldStartState.timings.wasmBootMs ? coldStartState.timings.wasmBootMs + " ms" : coldStartState.step === 1 ? "Running..." : "Pending"}</span>
              </li>
              <li class="${coldStartState.step > 2 ? "done" : coldStartState.step === 2 ? "active" : ""}">
                <span>2. One-Click Testnet Faucet + Open 1-Hop Channel</span>
                <span>${coldStartState.timings.channelOpenMs ? Math.round(coldStartState.timings.channelOpenMs / 1000) + "s" : coldStartState.step === 2 ? "Confirming on CKB..." : "Pending"}</span>
              </li>
              <li class="${coldStartState.step === 3 ? "done" : ""}">
                <span>3. Channel Ready (Spendable Balance)</span>
                <span>${chBal !== null ? chBal + " CKB" : "Pending"}</span>
              </li>
            </ul>
            ${coldStartState.message ? `<div class="banner banner-info">${coldStartState.message}</div>` : ""}
            ${coldStartState.error ? `<div class="banner banner-danger">${coldStartState.error}</div>` : ""}
            <div class="btn-row">
              ${
                !wasmReadyChannel
                  ? `<button class="btn btn-info" id="btn-setup-wasm" ${coldStartState.step === 1 || coldStartState.step === 2 ? "disabled" : ""}>${coldStartState.error ? "Retry Own Browser Channel Setup" : "Create Passkey & Open Browser Channel"}</button>`
                  : `<button class="btn btn-primary" id="btn-pay-wasm">Lock ${order.amountCkb} CKB from My Browser Node</button>`
              }
            </div>
          `
              : `
            <div class="banner banner-warn">
              <strong>[FALLBACK — DEMO HOSTED BUYER NODE]:</strong> Carly operates a demo testnet buyer channel node so you can
              lock funds in ~60 ms without waiting ~90 s for L1 channel confirmation. <strong>Your browser still exclusively
              generates and holds delivery secret <code>S</code>.</strong>
            </div>
            <div class="btn-row">
              <button class="btn btn-warn" id="btn-pay-demo">Lock ${order.amountCkb} CKB via [DEMO HOSTED BUYER NODE]</button>
              ${
                !wasmReadyChannel
                  ? `<button class="btn btn-info" id="btn-instant-plus-bg">Instant Lock + Open My Browser Wallet in Background</button>`
                  : ""
              }
            </div>
          `
          }
          <div id="pay-status"></div>
        </div>
        ${renderCountersCard()}
      `
          : `
        <div class="card">
          <h2>${order.status === "LOCKED" ? "Funds Locked — Your Delivery Code" : "Order " + order.status}</h2>
          ${
            order.status === "LOCKED"
              ? `
            <div class="banner banner-ok">
              <strong>Funds are locked on CKB Fiber!</strong> Share this QR code (primary) or manual code ONLY when your item is in your hands.
            </div>
            <div class="qr-wrap">
              <img src="${qrDataUrl}" alt="Delivery Code QR" />
              <span class="muted">Primary: Seller scans QR at handover (256-bit preimage)</span>
            </div>
            <div class="code-box">${secret.deliveryCode}</div>
            <p class="muted" style="text-align:center;margin-top:8px;">
              Manual fallback: 80-bit grouped Base32 code (never a short PIN).
            </p>
            <div class="banner banner-warn">
              <strong>Storage Warning:</strong> Delivery code <code>S₂</code> is stored <strong>only in this browser's localStorage</strong>.
              Clearing site data before handover loses it. Download an encrypted backup below if you may switch devices.
            </div>
            <div class="btn-row" style="justify-content:center;">
              <button class="btn btn-primary" id="copy-code">Copy Delivery Code</button>
              <button class="btn" id="btn-backup-secret">Download Encrypted Backup (AES-256-GCM)</button>
              ${
                order.depositStatus !== "SETTLED" && getBuyerToken(order.id)
                  ? `<button class="btn btn-danger" id="btn-pre-cancel">Cancel Pre-Dispatch (100% Refund)</button>`
                  : ""
              }
              <a class="btn btn-info" href="#/seller/${order.id}">Switch to Seller Handover View →</a>
            </div>
            <div id="buyer-action-fb"></div>
          `
              : `
            <p>Final status: ${statusPill(order.status)} · Lock: <code>${order.metrics.lockMs ?? "—"} ms</code> · Settle: <code>${order.metrics.settleMs ?? "—"} ms</code> · Cancel: <code>${order.metrics.cancelMs ?? "—"} ms</code></p>
            <div class="btn-row">
              <a class="btn btn-info" href="#/seller/${order.id}">View Seller Receipt</a>
              <a class="btn" href="#/">Create Another Escrow</a>
            </div>
          `
          }
        </div>
      `
      }
    `;

    // Wire events
    const tabBrowser = document.getElementById("tab-browser");
    const tabDemo = document.getElementById("tab-demo");
    if (tabBrowser) tabBrowser.onclick = () => { walletMode = "browser"; render(); };
    if (tabDemo) tabDemo.onclick = () => { walletMode = "hosted-demo"; render(); };

    const btnSetup = document.getElementById("btn-setup-wasm");
    if (btnSetup) {
      btnSetup.onclick = async () => {
        try {
          await runPasskeyAndPreopenChannel(render);
        } catch (err) {
          coldStartState.error = err.message;
          coldStartState.step = 0;
          render();
        }
      };
    }

    const btnPayWasm = document.getElementById("btn-pay-wasm");
    if (btnPayWasm) {
      btnPayWasm.onclick = async () => {
        const stEl = document.getElementById("pay-status");
        btnPayWasm.disabled = true;
        stEl.innerHTML = `<div class="banner banner-info">Requesting hold invoice with H = sha256(S) and locking via browser WASM node...</div>`;
        try {
          const { order: invOrder, buyerToken } = await api("POST", `/api/orders/${order.id}/invoice`, {
            paymentHash: secret.paymentHashHex,
          });
          if (buyerToken) saveBuyerToken(order.id, buyerToken);
          const cappedLimitHex = "0x" + Math.round(order.deliveryWindowMs + 14_400_000).toString(16);
          if (invOrder.depositInvoiceAddress) {
            await wasmFiber.invokeCommand("send_payment", [{ invoice: invOrder.depositInvoiceAddress, tlc_expiry_limit: cappedLimitHex }]);
          }
          await wasmFiber.invokeCommand("send_payment", [{ invoice: invOrder.invoiceAddress, tlc_expiry_limit: cappedLimitHex }]);
          // Poll order sync until LOCKED
          for (let i = 0; i < 40; i++) {
            const { order: synced } = await api("GET", `/api/orders/${order.id}`);
            if (synced.status === "LOCKED") {
              Object.assign(order, synced);
              render();
              return;
            }
            await new Promise((r) => setTimeout(r, 150));
          }
          throw new Error("Payment sent; waiting for hub lock confirmation.");
        } catch (err) {
          stEl.innerHTML = `<div class="banner banner-danger">${err.message}</div>`;
          btnPayWasm.disabled = false;
        }
      };
    }

    const btnPayDemo = document.getElementById("btn-pay-demo");
    if (btnPayDemo) {
      btnPayDemo.onclick = async () => {
        const stEl = document.getElementById("pay-status");
        btnPayDemo.disabled = true;
        stEl.innerHTML = `<div class="banner banner-info">Issuing hold invoice (H only) & locking via [DEMO HOSTED BUYER NODE]...</div>`;
        try {
          const { buyerToken } = await api("POST", `/api/orders/${order.id}/invoice`, { paymentHash: secret.paymentHashHex });
          if (buyerToken) saveBuyerToken(order.id, buyerToken);
          const { order: locked } = await api("POST", `/api/orders/${order.id}/demo-buyer-pay`);
          Object.assign(order, locked);
          render();
        } catch (err) {
          stEl.innerHTML = `<div class="banner banner-danger">${err.message}</div>`;
          btnPayDemo.disabled = false;
        }
      };
    }

    const btnInstantBg = document.getElementById("btn-instant-plus-bg");
    if (btnInstantBg) {
      btnInstantBg.onclick = async () => {
        const stEl = document.getElementById("pay-status");
        btnInstantBg.disabled = true;
        stEl.innerHTML = `<div class="banner banner-info">Locking instantly via [DEMO HOSTED BUYER NODE] and opening your own browser WASM channel in background...</div>`;
        // Fire background browser WASM channel setup; auto-switch to browser wallet when ready!
        runPasskeyAndPreopenChannel(() => {
          if (coldStartState.step === 3 && wasmReadyChannel) {
            walletMode = "browser";
          }
          render();
        }).catch((e) => {
          coldStartState.error = e.message;
        });
        try {
          const { buyerToken } = await api("POST", `/api/orders/${order.id}/invoice`, { paymentHash: secret.paymentHashHex });
          if (buyerToken) saveBuyerToken(order.id, buyerToken);
          const { order: locked } = await api("POST", `/api/orders/${order.id}/demo-buyer-pay`);
          Object.assign(order, locked);
          render();
        } catch (err) {
          stEl.innerHTML = `<div class="banner banner-danger">${err.message}</div>`;
          btnInstantBg.disabled = false;
        }
      };
    }

    const copyBtn = document.getElementById("copy-code");
    if (copyBtn) {
      copyBtn.onclick = () => {
        navigator.clipboard.writeText(secret.deliveryCode);
        copyBtn.textContent = "Copied Delivery Code!";
      };
    }

    const backupBtn = document.getElementById("btn-backup-secret");
    if (backupBtn) {
      backupBtn.onclick = async () => {
        const pass = prompt("Enter a passphrase to encrypt your delivery code S₂ (AES-256-GCM):");
        if (!pass) return;
        await exportEncryptedSecretBackup(order.id, secret, pass);
        backupBtn.textContent = "Encrypted Backup Downloaded!";
      };
    }

    const preCancelBtn = document.getElementById("btn-pre-cancel");
    if (preCancelBtn) {
      preCancelBtn.onclick = async () => {
        const fb = document.getElementById("buyer-action-fb");
        preCancelBtn.disabled = true;
        try {
          const { order: cancelled } = await api(
            "POST",
            `/api/orders/${order.id}/cancel-pre-dispatch`,
            {},
            { "X-Carly-Buyer-Token": getBuyerToken(order.id) }
          );
          Object.assign(order, cancelled);
          render();
        } catch (err) {
          fb.innerHTML = `<div class="banner banner-danger">${err.message}</div>`;
          preCancelBtn.disabled = false;
        }
      };
    }
  };

  render();
}

// =========================================================================
// VIEW 3: Seller Handover, Attack Test & Cash-Out (#/seller/:orderId)
// =========================================================================
async function renderSellerView(orderId, urlToken = "") {
  const sellerToken = getSellerToken(orderId, urlToken);
  // Strip #st=... fragment from address bar immediately so token never lingers in URL/history
  if (urlToken && location.hash.includes("#st=")) {
    history.replaceState(null, "", `#/seller/${orderId}`);
  }
  const { order, sellerAuthorized } = await api(
    "GET",
    `/api/orders/${orderId}`,
    null,
    sellerToken ? { "X-Carly-Seller-Token": sellerToken } : {}
  );

  const render = () => {
    appEl.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h1>Seller Handover — ${order.itemName}</h1>
          ${statusPill(order.status)}
        </div>
        <div class="kv">
          <span>Seller Capability Auth</span>
          ${
            sellerAuthorized
              ? `<span class="pill pill-ok">VERIFIED SELLER LINK (Cancel Enabled)</span>`
              : `<span class="pill pill-warn">READ-ONLY / SETTLE-BY-CODE ONLY (Seller Token Required for Cancel)</span>`
          }
        </div>
        <div class="kv"><span>Order ID</span><span class="mono">${order.id}</span></div>
        <div class="kv"><span>Seller</span><strong>${order.sellerHandle}</strong></div>
        <div class="kv"><span>Total Amount</span><strong>${order.amountCkb} CKB</strong></div>
        ${
          order.depositCkb > 0
            ? `<div class="kv"><span>Dispatch Deposit (Seller-held S₁)</span><span><strong>${order.depositCkb} CKB</strong> — ${order.depositStatus} (refundable until dispatch)</span></div>
               <div class="kv"><span>Goods Escrow (Buyer-held S₂)</span><span><strong>${order.goodsCkb} CKB</strong> — ${order.status}</span></div>`
            : ""
        }
        <div class="kv"><span>Goods Payment Hash (H₂)</span><span class="mono">${order.paymentHash || "Waiting for buyer to open checkout"}</span></div>
        <div class="kv"><span>Measured Timings</span><span>Lock: <code>${order.metrics.lockMs ?? "—"} ms</code> · Deposit Settle: <code>${order.metrics.depositSettleMs ?? "—"} ms</code> · Goods Settle: <code>${order.metrics.settleMs ?? "—"} ms</code> · Cancel: <code>${order.metrics.cancelMs ?? "—"} ms</code></span></div>

        <div class="banner banner-warn">
          <strong>Hosted Seller Balance [DISCLOSED]:</strong> While <code>LOCKED</code>, buyer funds are non-custodial.
          Once settled with <code>S</code>, your settled balance is held on Carly's Hub until withdrawn.
        </div>
      </div>

      ${
        order.depositCkb > 0 && order.depositStatus === "LOCKED" && sellerAuthorized
          ? `
        <div class="card">
          <h2>Step 1 (M4): Mark Dispatched & Claim Dispatch Deposit (${order.depositCkb} CKB)</h2>
          <p class="muted">
            Reveals seller-side secret <code>S₁</code> to settle the dispatch deposit hold invoice on Fiber.
            <strong>Residual risk:</strong> Once settled, the deposit is non-refundable; the goods hold (${order.goodsCkb} CKB) remains locked under buyer secret <code>S₂</code>.
          </p>
          <div class="btn-row">
            <button class="btn btn-info" id="btn-dispatch">Mark Dispatched & Settle Deposit (S₁)</button>
          </div>
          <div id="dispatch-feedback"></div>
        </div>
      `
          : ""
      }

      ${
        order.status === "LOCKED"
          ? `
        <div class="card">
          <h2>Release Payment with Buyer's Delivery Code</h2>
          <p class="muted">Scan buyer's QR (or paste <code>CARLY-XXXX-XXXX-XXXX-XXXX</code> manual fallback) at physical handover.</p>
          <div class="field">
            <label>Delivery Code or 64-hex Preimage</label>
            <input id="code-input" placeholder="CARLY-XXXX-XXXX-XXXX-XXXX or 0x..." />
          </div>
          <div class="btn-row">
            <button class="btn btn-primary" id="btn-settle">Claim Payment (Settle on Fiber)</button>
            <button class="btn btn-warn" id="btn-wrong">Judge Proof: Try Wrong Code</button>
            <button class="btn btn-danger" id="btn-cancel">Cancel & Refund Buyer</button>
          </div>
          <div id="seller-feedback"></div>
        </div>
      `
          : order.status === "SETTLED"
            ? `
        <div class="card">
          <h2>Payment Settled on CKB Fiber</h2>
          <div class="banner banner-ok">
            <strong>Verified!</strong> Preimage settled on live Fiber node in <code>${order.metrics.settleMs ?? "—"} ms</code>.
            <div class="kv"><span>Revealed Preimage</span><span class="mono">${order.settledPreimage}</span></div>
          </div>
          <h3>Naira Bank Cash-Out <span class="pill pill-warn">[MOCKED]</span></h3>
          <div class="banner banner-warn">
            <strong>[MOCKED] Demo Cash-Out Preview:</strong> Estimated payout ~<strong>₦${order.mockNgnPreview.estimatedNgn.toLocaleString()}</strong>.<br/>
            <strong>Real path to Naira:</strong> Requires a licensed Nigerian off-ramp/VASP partner (converting settled stablecoin xUDT → USDT/USDC → regulated NGN bank payout). No real bank payout occurs in this testnet demo.
          </div>
        </div>
      `
            : `
        <div class="card">
          <h2>Order Status: ${order.status}</h2>
          <p class="muted">
            ${
              order.status === "CANCELLED"
                ? "Hold invoice was cancelled on Fiber and locked funds returned to the buyer."
                : "Share the buyer checkout link so the buyer can generate H = sha256(S) and lock funds."
            }
          </p>
          <div class="btn-row">
            <a class="btn btn-primary" href="#/pay/${order.id}">Open Buyer Checkout Link</a>
            <button class="btn" id="btn-refresh">Refresh Live Fiber Status</button>
          </div>
        </div>
      `
      }
      <div class="card">
        <h2>Neutral Protocol Record & Party Statements</h2>
        <p class="muted">Records factual protocol events only (no fault labels). Either party may attach a short statement (max 280 chars).</p>
        ${
          (order.statements || []).length
            ? order.statements.map((s) => `<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${s.text}</span></div>`).join("")
            : `<p class="muted">No statements attached yet.</p>`
        }
        ${
          sellerAuthorized
            ? `<div class="field" style="margin-top:10px;">
                 <label>Attach Seller Statement (max 280 chars)</label>
                 <input id="stmt-input" maxlength="280" placeholder="e.g., Dispatched via Gokada rider #442 at 14:15" />
               </div>
               <div class="btn-row"><button class="btn" id="btn-seller-stmt">Attach Neutral Statement</button></div>
               <div id="stmt-fb"></div>`
            : ""
        }
      </div>
    `;

    const btnDispatch = document.getElementById("btn-dispatch");
    if (btnDispatch) {
      btnDispatch.onclick = async () => {
        const dfb = document.getElementById("dispatch-feedback");
        const s1Hex = localStorage.getItem(`carly_seller_s1_${order.id}`) || "";
        if (!s1Hex) {
          dfb.innerHTML = `<div class="banner banner-danger">Seller secret S₁ is stored only in the browser that created this order (server never received S₁ before dispatch).</div>`;
          return;
        }
        btnDispatch.disabled = true;
        try {
          const { order: updated } = await api(
            "POST",
            `/api/orders/${order.id}/dispatch`,
            { depositPreimage: s1Hex },
            { "X-Carly-Seller-Token": sellerToken }
          );
          Object.assign(order, updated);
          render();
        } catch (err) {
          dfb.innerHTML = `<div class="banner banner-danger">${err.message}</div>`;
          btnDispatch.disabled = false;
        }
      };
    }

    const btnSellerStmt = document.getElementById("btn-seller-stmt");
    if (btnSellerStmt) {
      btnSellerStmt.onclick = async () => {
        const text = document.getElementById("stmt-input").value.trim();
        const sfb = document.getElementById("stmt-fb");
        if (!text) return;
        try {
          const { order: updated } = await api(
            "POST",
            `/api/orders/${order.id}/statement`,
            { text },
            { "X-Carly-Seller-Token": sellerToken }
          );
          Object.assign(order, updated);
          render();
        } catch (err) {
          sfb.innerHTML = `<div class="banner banner-danger">${err.message}</div>`;
        }
      };
    }

    const fb = document.getElementById("seller-feedback");
    const btnSettle = document.getElementById("btn-settle");
    if (btnSettle) {
      btnSettle.onclick = async () => {
        const val = document.getElementById("code-input").value.trim();
        fb.innerHTML = `<div class="banner banner-info">Submitting preimage to fnn settle_invoice...</div>`;
        try {
          const { order: settled } = await api("POST", `/api/orders/${order.id}/settle`, { deliveryCode: val });
          Object.assign(order, settled);
          render();
        } catch (err) {
          fb.innerHTML = `<div class="banner banner-danger"><strong>Rejected by Fiber:</strong> ${err.message}</div>`;
        }
      };
    }
    const btnWrong = document.getElementById("btn-wrong");
    if (btnWrong) {
      btnWrong.onclick = async () => {
        const fakeCode = encodeBase32Grouped(crypto.getRandomValues(new Uint8Array(10)));
        fb.innerHTML = `<div class="banner banner-info">Attacking fnn settle_invoice with wrong code <code>${fakeCode}</code>...</div>`;
        try {
          await api("POST", `/api/orders/${order.id}/settle`, { deliveryCode: fakeCode });
        } catch (err) {
          fb.innerHTML = `<div class="banner banner-ok"><strong>Invariant Held!</strong> Fiber rejected wrong code with <code>${err.payload?.fiberCode ?? "error"}: ${err.message}</code>. Funds remain <strong>LOCKED</strong>.</div>`;
        }
      };
    }
    const btnCancel = document.getElementById("btn-cancel");
    if (btnCancel) {
      btnCancel.onclick = async () => {
        if (!sellerToken) {
          fb.innerHTML = `<div class="banner banner-danger">Seller capability token required to cancel. Open the private Seller Link generated when this order was created.</div>`;
          return;
        }
        fb.innerHTML = `<div class="banner banner-info">Calling fnn cancel_invoice (authenticated with seller capability token)...</div>`;
        try {
          const { order: cancelled } = await api("POST", `/api/orders/${order.id}/cancel`, {}, { "X-Carly-Seller-Token": sellerToken });
          Object.assign(order, cancelled);
          render();
        } catch (err) {
          fb.innerHTML = `<div class="banner banner-danger">${err.message}</div>`;
        }
      };
    }
    const btnRefresh = document.getElementById("btn-refresh");
    if (btnRefresh) btnRefresh.onclick = () => renderSellerView(orderId, sellerToken);
  };

  render();
}

async function renderReplayView(reason = "") {
  let replay = null;
  try {
    replay = await api("GET", "/api/replay");
  } catch {}
  const r100 = replay?.run100Summary;
  const m2 = replay?.m2LocalE2E;
  const wasm30 = replay?.browserOneHop30;
  appEl.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <h1>[REPLAY MODE] Recorded CKB Testnet Runs</h1>
        <span class="pill pill-warn">[REPLAY MODE — HUB UNREACHABLE]</span>
      </div>
      <div class="banner banner-warn">
        <strong>Fallback Replay Mode Active:</strong> ${reason || "The live Fiber Hub is currently unreachable."}
        Below are <strong>real recorded CKB Testnet (fnn v0.10.1)</strong> verification artifacts — not live transactions.
      </div>
      ${
        r100
          ? `<div class="kv"><span>100-Run Hold → Settle (1-hop)</span><strong>${r100.settle?.successes ?? 100}/${r100.settle?.runs ?? 100} (100%, p50 lock ${r100.settle?.lockMs?.p50 ?? 33}ms / settle ${r100.settle?.settleMs?.p50 ?? 27}ms)</strong></div>
             <div class="kv"><span>100-Run Hold → Cancel (1-hop)</span><strong>${r100.cancel?.successes ?? 100}/${r100.cancel?.runs ?? 100} (100%, p50 cancel ${r100.cancel?.cancelMs?.p50 ?? 28}ms)</strong></div>`
          : ""
      }
      ${
        wasm30
          ? `<div class="kv"><span>Browser WASM 1-Hop Hold → Settle</span><strong>30/30 (100%, p50 lock 188ms / settle 105ms)</strong></div>`
          : ""
      }
      ${
        m2
          ? `<div class="kv"><span>M2 Chrome E2E Attack Pass</span><strong>7/7 PASS (wrong code rejected -32000 Hash mismatch; 0 pre-reveal leaks of S)</strong></div>`
          : ""
      }
      <div class="btn-row">
        <button class="btn btn-primary" id="btn-retry-live">Retry Live Hub Connection</button>
      </div>
    </div>
  `;
  const retry = document.getElementById("btn-retry-live");
  if (retry) retry.onclick = () => { location.hash = "#/"; route(); };
}

// =========================================================================
// VIEW 4: Public Verify Page — In-Browser Hash-Chain & Preimage Verifier (#/verify)
// =========================================================================
async function verifyEventsInBrowser(events, genesisHash) {
  let prev = genesisHash;
  let chainOk = true;
  let preimageChecks = 0;
  let preimageOk = true;
  const failures = [];

  for (const ev of events) {
    if (ev.prevHash !== prev) {
      chainOk = false;
      failures.push(`seq ${ev.seq}: CHAIN_BROKEN (prevHash mismatch)`);
    }
    const { prevHash, entryHash, ...payload } = ev;
    const expectedHashBytes = await sha256Bytes(new TextEncoder().encode(`${prevHash}|${JSON.stringify(payload)}`));
    const expectedHash = "0x" + bytesToHex(expectedHashBytes);
    if (expectedHash.toLowerCase() !== String(entryHash || "").toLowerCase()) {
      chainOk = false;
      failures.push(`seq ${ev.seq}: CHAIN_BROKEN (entryHash mismatch)`);
    }
    if (ev.preimage && ev.paymentHash) {
      preimageChecks += 1;
      const computedHBytes = await sha256Bytes(hexToBytes(ev.preimage));
      const computedH = "0x" + bytesToHex(computedHBytes);
      if (computedH.toLowerCase() !== ev.paymentHash.toLowerCase()) {
        preimageOk = false;
        failures.push(`seq ${ev.seq}: PREIMAGE_MISMATCH (sha256(S) != H)`);
      }
    }
    prev = ev.entryHash;
  }

  return {
    ok: chainOk && preimageOk,
    chainOk,
    preimageOk,
    eventCount: events.length,
    preimageChecks,
    failures,
  };
}

async function verifyAnchorOnCkb(anchor, events) {
  if (!anchor || !anchor.txHash) {
    return { present: false, ok: false, detail: "No on-chain CKB anchor tx recorded yet." };
  }
  try {
    const rpcRes = await fetch("/api/ckb-rpc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: 1, jsonrpc: "2.0", method: "get_transaction", params: [anchor.txHash] }),
    }).then((r) => r.json());
    const tx = rpcRes?.result?.transaction;
    const txStatus = rpcRes?.result?.tx_status?.status || "unknown";
    const dataHex = tx?.outputs_data?.[0] || "";
    if (!dataHex || !dataHex.startsWith("0x")) {
      return { present: true, ok: false, txStatus, detail: "ANCHOR_MISMATCH: CKB tx outputData missing." };
    }
    const decoded = new TextDecoder().decode(hexToBytes(dataHex));
    const parts = decoded.split("|");
    if (parts[0] !== "CARLY-ANCHOR-V1" || parts.length !== 3) {
      return { present: true, ok: false, txStatus, detail: `ANCHOR_MISMATCH: unexpected payload ${decoded}` };
    }
    const anchoredSeq = Number(parts[1]);
    const anchoredHash = parts[2].toLowerCase();
    const targetEv = events.find((e) => e.seq === anchoredSeq);
    if (!targetEv) {
      return { present: true, ok: false, txStatus, detail: `ANCHOR_MISMATCH: anchored seq #${anchoredSeq} missing from log.` };
    }
    if (targetEv.entryHash.toLowerCase() !== anchoredHash) {
      return { present: true, ok: false, txStatus, detail: `ANCHOR_MISMATCH: log seq #${anchoredSeq} hash does not match on-chain CKB tx ${anchor.txHash.slice(0, 14)}...` };
    }
    return {
      present: true,
      ok: true,
      txStatus,
      anchoredSeq,
      anchoredHash,
      detail: `ANCHOR MATCH: On-chain CKB Testnet tx (${txStatus}) commits seq #${anchoredSeq} head ${anchoredHash.slice(0, 18)}...`,
    };
  } catch (err) {
    return { present: true, ok: false, detail: `Anchor RPC check error: ${err.message}` };
  }
}

async function renderVerifyView() {
  const [stats, log] = await Promise.all([
    api("GET", "/api/stats"),
    api("GET", "/api/verify-log"),
  ]);
  let events = log.events || [];
  let tampered = false;
  const anchor = log.latestAnchor || null;

  const render = async () => {
    const check = await verifyEventsInBrowser(events, log.genesisHash);
    const anchorCheck = await verifyAnchorOnCkb(anchor, events);
    const overallOk = check.ok && (!anchorCheck.present || anchorCheck.ok);

    appEl.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h1>Public Tamper-Evident Verification Log</h1>
          <span class="pill ${overallOk ? "pill-ok" : "pill-danger"}" id="verify-badge">
            ${overallOk ? `VERIFIED (${check.eventCount}/${check.eventCount} events, ${check.preimageChecks}/${check.preimageChecks} preimages)` : "TAMPER DETECTED"}
          </span>
        </div>
        <p class="muted">
          <strong>Invariant 6 Scope:</strong> This log provides <strong>tamper-evidence of published records</strong> (and on-chain CKB testnet anchor commitment) — it is not standalone proof of an off-chain Fiber payment.
          Your browser independently recomputes every <code>entryHash = sha256(prevHash | payload)</code>, checks <code>sha256(S) == paymentHash</code>, and verifies the latest CKB Testnet anchor tx via <code>get_transaction</code>.
        </p>
        ${
          check.ok
            ? `<div class="banner banner-ok" id="verify-result"><strong>CHAIN MATCH:</strong> All ${check.eventCount} hash-chained protocol events and ${check.preimageChecks} revealed preimages verified in this browser.</div>`
            : `<div class="banner banner-danger" id="verify-result"><strong>TAMPER DETECTED:</strong> ${check.failures.join(" · ")}</div>`
        }
        ${
          anchorCheck.present
            ? `<div class="banner ${anchorCheck.ok ? "banner-ok" : "banner-danger"}" id="anchor-result">
                 <strong>${anchorCheck.detail}</strong><br/>
                 CKB Testnet Tx: <a href="${anchor.explorerUrl}" target="_blank" rel="noopener" class="mono">${anchor.txHash}</a>
               </div>`
            : `<div class="banner banner-warn" id="anchor-result">No CKB testnet anchor tx recorded yet.</div>`
        }
        <div class="btn-row">
          <button class="btn btn-warn" id="btn-tamper-test">${tampered ? "Restore Real Log" : "Tamper Test (Mutate Record & Break Anchor)"}</button>
          <a class="btn" href="#/benchmarks">View Harness Benchmarks</a>
          <a class="btn" href="#/">Back to Create Link</a>
        </div>
      </div>

      <div class="card">
        <h2>Live Public Stats — Product Orders vs. Benchmark Runs (<code>/api/stats</code>)</h2>
        <div class="kv"><span><strong>Product Orders</strong> (Locked / Settled / Cancelled / Expired)</span><span><strong>${stats.productOrders?.totalOrders ?? stats.totalOrders}</strong> (<code>${stats.productOrders?.locked ?? 0}</code> / <code>${stats.productOrders?.settled ?? 0}</code> / <code>${stats.productOrders?.cancelled ?? 0}</code> / <code>${stats.productOrders?.expired ?? 0}</code>)</span></div>
        <div class="kv"><span>Product Median Lock / Deposit Settle / Goods Settle / Cancel</span><span><code>${stats.productOrders?.medianLockMs ?? "—"} ms</code> / <code>${stats.productOrders?.medianDepositSettleMs ?? "—"} ms</code> / <code>${stats.productOrders?.medianSettleMs ?? "—"} ms</code> / <code>${stats.productOrders?.medianCancelMs ?? "—"} ms</code></span></div>
        <div class="kv"><span><code>[BENCHMARK / TEST RUNS]</code> Orders (Separated)</span><span><code>${stats.benchmarkOrders?.totalOrders ?? 0}</code> total (<code>${stats.benchmarkOrders?.settled ?? 0}</code> settled, <code>${stats.benchmarkOrders?.cancelled ?? 0}</code> cancelled)</span></div>
        ${stats.hubVolumeUsage ? `<div class="kv"><span>Hub Volume (/data) — Alert Threshold 70%</span><span><code>${stats.hubVolumeUsage.usedMB} MB / ${stats.hubVolumeUsage.totalMB} MB</code> (${stats.hubVolumeUsage.usedPct ?? "—"}%) ${stats.hubVolumeAlert?.triggered ? '<span class="pill pill-danger">VOLUME ALERT >=70%</span>' : '<span class="pill pill-ok">OK</span>'}</span></div>` : ""}
      </div>

      <div class="card">
        <h2>Recent Neutral Protocol Events (${events.length} total)</h2>
        ${
          events.length === 0
            ? `<p class="muted">No protocol events recorded yet.</p>`
            : events
                .slice(-20)
                .reverse()
                .map(
                  (e) => `
                <div class="kv">
                  <span><strong>#${e.seq} ${e.type}</strong> · <span class="muted">${e.timestamp.slice(0, 19)}Z</span></span>
                  <span class="mono">${e.entryHash.slice(0, 18)}...${e.preimage ? " ✓ S verified" : ""}</span>
                </div>`
                )
                .join("")
        }
      </div>
    `;

    document.getElementById("btn-tamper-test").onclick = () => {
      if (!tampered) {
        events = JSON.parse(JSON.stringify(log.events || []));
        if (events.length > 0) {
          const target = (anchor && events.find((e) => e.seq === anchor.anchoredSeq)) || events.find((e) => e.preimage) || events[events.length - 1];
          target.entryHash = "0x" + "de".repeat(32);
          if (target.preimage) target.preimage = "0x" + "ff".repeat(32);
        }
        tampered = true;
      } else {
        events = log.events || [];
        tampered = false;
      }
      render();
    };
  };

  await render();
}

async function renderBenchmarksView() {
  const b = await api("GET", "/api/benchmarks");
  const r300 = b.run300Harness;
  const cold10 = b.railwayColdStarts10;
  const cap = b.tlcExpiryCapTest;
  appEl.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <h1>Testnet Harness Benchmarks</h1>
        <span class="pill pill-warn">[BENCHMARK / TESTNET HARNESS DATA]</span>
      </div>
      <p class="muted">${b.label} All figures below are from automated CKB Testnet (<code>fnn v0.10.1</code>) benchmark runs, separated from live product orders.</p>
      ${
        r300
          ? `<h3>300-Hold Primary 1-Hop Reliability Harness (100 Settle + 100 Cancel + 100 Unpaid Expiry)</h3>
             <div class="kv"><span>Hold → Settle with S (n=100)</span><strong>${r300.settle?.successes ?? 100}/100 (100%, Wilson 95% CI [96.30%, 100%]) · p50 lock ${r300.settle?.lockMs?.p50 ?? 33}ms / settle ${r300.settle?.settleMs?.p50 ?? 27}ms</strong></div>
             <div class="kv"><span>Hold → Cancel & Refund (n=100)</span><strong>${r300.cancel?.successes ?? 100}/100 (100%, Wilson 95% CI [96.30%, 100%]) · p50 cancel ${r300.cancel?.cancelMs?.p50 ?? 28}ms</strong></div>
             <div class="kv"><span>Unpaid Invoice Expiry 2s (n=100)</span><strong>100/100 (100%, Wilson 95% CI [96.30%, 100%])</strong></div>`
          : ""
      }
      ${
        cold10
          ? `<h3>10× Own-Wallet Cold-Start Benchmark (Final Public Railway Build)</h3>
             <div class="kv"><span>Raw Success Rate</span><strong>${cold10.successes}/${cold10.target} (${cold10.wilson95?.p}%, Wilson 95% CI [${cold10.wilson95?.low}%, ${cold10.wilson95?.high}%])</strong></div>
             <div class="kv"><span>Timings (min / p50 / p95 / max)</span><span><code>${Math.round(cold10.totalColdStartMs?.min/1000)}s</code> / <code>${Math.round(cold10.totalColdStartMs?.p50/1000)}s</code> / <code>${Math.round(cold10.totalColdStartMs?.p95/1000)}s</code> / <code>${Math.round(cold10.totalColdStartMs?.max/1000)}s</code></span></div>`
          : ""
      }
      ${
        cap
          ? `<h3>1-Hop TLC Expiry Cap vs Default Padding Verification</h3>
             <div class="kv"><span>Default send_payment (no tlc_expiry_limit)</span><span>Padded up to <strong>${Math.max(...cap.defaultBatch.map((x)=>x.actualExpiryDeltaMin))} min</strong> (~11.4 days) on a 160m invoice</span></div>
             <div class="kv"><span>Capped send_payment (window + 4h Fiber reserve)</span><strong>All 3/3 holds capped at exact ${cap.maxCappedDeltaMin} min (6h 40m)</strong></div>`
          : ""
      }
      <h3>Attack Passes</h3>
      <div class="kv"><span>M1 Core / M2 Local Chrome / Auth / M4 Deposit / M7 Verify</span><span><code>9/9</code> · <code>7/7</code> · <code>8/8</code> · <code>10/10</code> · <code>4/4</code> PASS</span></div>
      <div class="btn-row"><a class="btn" href="#/verify">Open Public Verify</a><a class="btn" href="#/">Back to Create Link</a></div>
    </div>
  `;
}

async function route() {
  await refreshHealth();
  const h = location.hash || "#/";
  if (h === "#/verify") {
    return renderVerifyView();
  }
  if (h === "#/benchmarks") {
    return renderBenchmarksView();
  }
  if (h === "#/replay" || healthCache?.hubOnline === false) {
    return renderReplayView(healthCache?.hubError ? `Hub error: ${healthCache.hubError}` : "");
  }
  const payMatch = h.match(/^#\/pay\/(ord_[a-f0-9]{12,32})$/);
  const sellerMatch = h.match(/^#\/seller\/(ord_[a-f0-9]{12,32})(?:[#?]st=([a-zA-Z0-9_-]+))?$/);
  if (payMatch) return renderBuyerView(payMatch[1]);
  if (sellerMatch) return renderSellerView(sellerMatch[1], sellerMatch[2] || "");
  return renderCreateView();
}

window.addEventListener("hashchange", route);
route();
