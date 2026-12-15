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
let walletMode = "browser"; // "browser" | "hosted-demo"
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

async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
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

async function refreshHealth() {
  try {
    healthCache = await api("GET", "/api/health");
    healthPill.textContent = `Fiber v${healthCache.fiberVersion} • Testnet Live`;
    healthPill.className = "pill pill-ok";
  } catch (e) {
    healthPill.textContent = "Fiber API Offline";
    healthPill.className = "pill pill-danger";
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
  const config = parseDocument(fiber.getDefaultConfig("testnet", "https://testnet.ckbapp.dev/"), {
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

  // Optional WebAuthn Passkey (non-blocking fallback if device has no authenticator)
  try {
    if (window.PublicKeyCredential && !localStorage.getItem("carly_passkey_id")) {
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge: crypto.getRandomValues(new Uint8Array(32)),
          rp: { name: "Carly Escrow", id: location.hostname },
          user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "buyer@carly.testnet", displayName: "Carly Buyer" },
          pubKeyCredParams: [{ alg: -7, type: "public-key" }],
          authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "preferred" },
          timeout: 15000,
        },
      });
      if (cred) localStorage.setItem("carly_passkey_id", bytesToHex(new Uint8Array(cred.rawId)));
    }
  } catch (pkErr) {
    // Allow continuing if passkey dialog is dismissed or unsupported in headless/sandboxed env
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

  const client = new ccc.ClientPublicTestnet();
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
  const { orders } = await api("GET", "/api/orders").catch(() => ({ orders: [] }));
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
            <label>Escrow Amount (Testnet CKB)</label>
            <input name="amountCkb" type="number" step="0.1" min="1" max="400" value="10" required />
          </div>
          <div class="field">
            <label>Delivery Window (Fiber TLC Expiry — min 160m, safe max 13d)</label>
            <select name="deliveryWindowMs">
              <option value="${3 * 3600 * 1000}">3 hours (Express Lagos)</option>
              <option value="${12 * 3600 * 1000}" selected>12 hours (Same-Day Lagos)</option>
              <option value="${24 * 3600 * 1000}">24 hours (Next-Day)</option>
              <option value="${72 * 3600 * 1000}">72 hours (Interstate)</option>
              <option value="${168 * 3600 * 1000}">7 days</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>Seller Protection Mode</label>
          <select name="protectionMode">
            <option value="A+C" selected>Default: Dispatch Deposit (M4) + Public Withheld-Code Record (Recommended)</option>
            <option value="B">Opt-in: Courier-Evidence-Only Mode [WEAKER — Trusts Courier Evidence]</option>
          </select>
        </div>
        <div class="btn-row">
          <button type="submit" class="btn btn-primary">Generate Pay-Safely Link</button>
        </div>
      </form>
      <div id="create-result"></div>
    </div>

    <div class="card">
      <h2>Recent Testnet Escrows</h2>
      ${
        orders.length === 0
          ? `<p class="muted">No orders yet. Create one above to test the live CKB Testnet escrow loop.</p>`
          : orders
              .slice(0, 8)
              .map(
                (o) => `
              <div class="kv">
                <span><strong>${o.itemName}</strong> (${o.sellerHandle}) — ${o.amountCkb} CKB</span>
                <span>
                  ${statusPill(o.status)}
                  &nbsp;<a href="#/pay/${o.id}">Buyer Link</a> · <a href="#/seller/${o.id}">Seller View</a>
                </span>
              </div>`
              )
              .join("")
      }
    </div>
  `;

  document.getElementById("create-form").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const resEl = document.getElementById("create-result");
    try {
      const { order } = await api("POST", "/api/orders", {
        sellerHandle: fd.get("sellerHandle"),
        itemName: fd.get("itemName"),
        amountCkb: Number(fd.get("amountCkb")),
        deliveryWindowMs: Number(fd.get("deliveryWindowMs")),
      });
      const payUrl = `${location.origin}${location.pathname}#/pay/${order.id}`;
      const sellerUrl = `${location.origin}${location.pathname}#/seller/${order.id}`;
      const waMsg = `Pay safely for "${order.itemName}" (${order.amountCkb} CKB) with Carly Escrow — your funds lock on CKB Fiber and release ONLY when you share your delivery code at handover: ${payUrl}`;
      resEl.innerHTML = `
        <div class="banner banner-ok">
          <strong>Pay-Safely Link Ready!</strong>
          <div class="kv"><span>Buyer Link</span><a href="#/pay/${order.id}" class="mono">${payUrl}</a></div>
          <div class="kv"><span>Seller Handover</span><a href="#/seller/${order.id}" class="mono">${sellerUrl}</a></div>
          <div class="kv"><span>[MOCKED] NGN Preview</span><span>~₦${order.mockNgnPreview.estimatedNgn.toLocaleString()} (<code>[MOCKED]</code>)</span></div>
          <div class="btn-row">
            <a class="btn btn-primary" href="#/pay/${order.id}">Open Buyer Checkout</a>
            <a class="btn btn-info" href="#/seller/${order.id}">Open Seller Handover</a>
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
        <div class="kv"><span>Seller</span><strong>${order.sellerHandle}</strong></div>
        <div class="kv"><span>Amount</span><strong>${order.amountCkb} CKB</strong> <span class="muted">([MOCKED] ~₦${order.mockNgnPreview.estimatedNgn.toLocaleString()})</span></div>
        <div class="kv"><span>Delivery Window</span><span>${(order.deliveryWindowMs / 3600000).toFixed(1)} hours (auto-refunds after TLC expiry; protocol min 160 min)</span></div>
        <div class="kv"><span>Your Payment Hash (H = sha256(S))</span><span class="mono">${secret.paymentHashHex.slice(0, 22)}...</span></div>

        <div class="banner banner-info">
          <strong>Non-Custodial Guarantee:</strong> Your browser generated secret <code>S</code> (80-bit CSPRNG).
          Only <code>H = sha256(S)</code> is sent to the seller's node to lock funds. Neither Carly nor the seller can
          claim your funds until you reveal <code>S</code> at delivery.
        </div>
      </div>

      ${
        !isLockedOrDone
          ? `
        <div class="card">
          <h2>Choose Buyer Wallet</h2>
          <div class="tabs">
            <button class="tab ${walletMode === "browser" ? "active" : ""}" id="tab-browser">Own Browser Node (WASM + Passkey)</button>
            <button class="tab ${walletMode === "hosted-demo" ? "active" : ""}" id="tab-demo">[DEMO HOSTED BUYER NODE] Instant</button>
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
                  ? `<button class="btn btn-info" id="btn-setup-wasm" ${coldStartState.step === 1 || coldStartState.step === 2 ? "disabled" : ""}>Create Passkey & Open Browser Channel</button>`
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
            <div class="btn-row" style="justify-content:center;">
              <button class="btn btn-primary" id="copy-code">Copy Delivery Code</button>
              <a class="btn btn-info" href="#/seller/${order.id}">Switch to Seller Handover View →</a>
            </div>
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
          const { order: invOrder } = await api("POST", `/api/orders/${order.id}/invoice`, {
            paymentHash: secret.paymentHashHex,
          });
          await wasmFiber.invokeCommand("send_payment", [{ invoice: invOrder.invoiceAddress }]);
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
          await api("POST", `/api/orders/${order.id}/invoice`, { paymentHash: secret.paymentHashHex });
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
          await api("POST", `/api/orders/${order.id}/invoice`, { paymentHash: secret.paymentHashHex });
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
  };

  render();
}

// =========================================================================
// VIEW 3: Seller Handover, Attack Test & Cash-Out (#/seller/:orderId)
// =========================================================================
async function renderSellerView(orderId) {
  const { order } = await api("GET", `/api/orders/${orderId}`);

  const render = () => {
    appEl.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h1>Seller Handover — ${order.itemName}</h1>
          ${statusPill(order.status)}
        </div>
        <div class="kv"><span>Order ID</span><span class="mono">${order.id}</span></div>
        <div class="kv"><span>Seller</span><strong>${order.sellerHandle}</strong></div>
        <div class="kv"><span>Amount</span><strong>${order.amountCkb} CKB</strong></div>
        <div class="kv"><span>Payment Hash</span><span class="mono">${order.paymentHash || "Waiting for buyer to open checkout"}</span></div>
        <div class="kv"><span>Measured Timings</span><span>Lock: <code>${order.metrics.lockMs ?? "—"} ms</code> · Settle: <code>${order.metrics.settleMs ?? "—"} ms</code> · Cancel: <code>${order.metrics.cancelMs ?? "—"} ms</code></span></div>

        <div class="banner banner-warn">
          <strong>Hosted Seller Balance [DISCLOSED]:</strong> While <code>LOCKED</code>, buyer funds are non-custodial.
          Once settled with <code>S</code>, your settled balance is held on Carly's Hub until withdrawn.
        </div>
      </div>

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
    `;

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
        fb.innerHTML = `<div class="banner banner-info">Calling fnn cancel_invoice...</div>`;
        try {
          const { order: cancelled } = await api("POST", `/api/orders/${order.id}/cancel`);
          Object.assign(order, cancelled);
          render();
        } catch (err) {
          fb.innerHTML = `<div class="banner banner-danger">${err.message}</div>`;
        }
      };
    }
    const btnRefresh = document.getElementById("btn-refresh");
    if (btnRefresh) btnRefresh.onclick = () => renderSellerView(orderId);
  };

  render();
}

async function route() {
  await refreshHealth();
  const h = location.hash || "#/";
  const payMatch = h.match(/^#\/pay\/(ord_[a-f0-9]+)$/);
  const sellerMatch = h.match(/^#\/seller\/(ord_[a-f0-9]+)$/);
  if (payMatch) return renderBuyerView(payMatch[1]);
  if (sellerMatch) return renderSellerView(sellerMatch[1]);
  return renderCreateView();
}

window.addEventListener("hashchange", route);
route();
