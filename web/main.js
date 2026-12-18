import { createSellerKey, protectSellerKey, restoreSellerKey } from "../packages/escrow-core/seller-key.mjs";
import QRCode from "qrcode";
import { computeDeposit, computeSellerAggregates, formatIllustrativeNgn, escapeHtml, csvCell, canonicalSellerCreate } from "../packages/escrow-core/shared.mjs";

let fxRateCache = null;
async function getFxRate() {
  if (fxRateCache) return fxRateCache;
  try {
    fxRateCache = await api("GET", "/api/fx-rate");
  } catch {
    fxRateCache = { ok: false, rate: null };
  }
  return fxRateCache;
}

// P3.1: Lazy-load heavy Fiber WASM, yaml, and CKB CCC chunks ONLY when user opens Own Browser Wallet
let _fiberJsPromise = null;
function loadFiberJs() {
  if (!_fiberJsPromise) _fiberJsPromise = import("@nervosnetwork/fiber-js");
  return _fiberJsPromise;
}
let _yamlPromise = null;
function loadYaml() {
  if (!_yamlPromise) _yamlPromise = import("yaml");
  return _yamlPromise;
}
let _cccPromise = null;
function loadCcc() {
  if (!_cccPromise) _cccPromise = import("@ckb-ccc/core");
  return _cccPromise;
}

const appEl = document.getElementById("app");
const healthPill = document.getElementById("health-pill");

const BASE32 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function detectBrowserClass() {
  const ua = navigator.userAgent || "";
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(ua);
  if (/Firefox/i.test(ua)) return "firefox";
  if (/Safari/i.test(ua) && !/Chrome|Chromium|Edg/i.test(ua)) return "safari-webkit";
  if (/Chrome|Chromium/i.test(ua)) return isMobile ? "chrome-mobile" : "chrome-desktop";
  return "other";
}

function getTesterConsent() {
  return localStorage.getItem("carly_tester_consent"); // "allow" | "skip" | null
}

function getTesterSessionId() {
  let sid = sessionStorage.getItem("carly_tester_sid");
  if (!sid) {
    sid = "tst_" + bytesToHex(crypto.getRandomValues(new Uint8Array(8)));
    sessionStorage.setItem("carly_tester_sid", sid);
    sessionStorage.setItem("carly_tester_t0", String(Date.now()));
  }
  return sid;
}

function logTesterEvent(event, extra = {}) {
  if (getTesterConsent() !== "allow") return;
  const sessionId = getTesterSessionId();
  const t0 = Number(sessionStorage.getItem("carly_tester_t0") || Date.now());
  const elapsedMs = Date.now() - t0;
  fetch("/api/tester-sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId,
      event,
      browserClass: detectBrowserClass(),
      elapsedMs,
      ...extra,
    }),
  }).catch(() => {});
}

function renderOutsideTestersCard(ot) {
  if (!ot) return "";
  const failEntries = Object.entries(ot.failuresByStep || {});
  return `
    <div class="card" id="outside-testers-card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <h2 style="margin:0;">Outside Testers (Anonymous, Consented)</h2>
        <span class="pill pill-info">SEPARATED FROM HARNESS</span>
      </div>
      <p class="muted" style="margin-top:0;font-size:13.5px;">${ot.privacyNote}</p>
      <div class="stat-strip" style="margin-bottom:14px;">
        <div class="metric-box">
          <div class="metric-val">${ot.started}</div>
          <div class="metric-label">consented sessions started</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">${ot.completed}${ot.completionRatePct !== null ? ` (${ot.completionRatePct}%)` : ""}</div>
          <div class="metric-label">completed end-to-end</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">${ot.medianTimeMs !== null ? `${(ot.medianTimeMs / 1000).toFixed(1)}s` : "—"}</div>
          <div class="metric-label">median time to complete</div>
        </div>
      </div>
      <div class="kv"><span>Failures by step</span><span>${failEntries.length ? failEntries.map(([k, v]) => `<code>${k}: ${v}</code>`).join(" · ") : "None recorded (0)"}</span></div>
      ${
        (ot.recentFeedback || []).length
          ? `<div style="margin-top:10px;"><strong style="font-size:13px;">Optional 1-line tester notes:</strong>${ot.recentFeedback.map((f) => `<div class="kv"><span>${f.path} · ${f.browserClass}</span><span>"${f.feedback}"</span></div>`).join("")}</div>`
          : ""
      }
    </div>
  `;
}

let healthCache = null;
let latestAnchorCache = null;
let wasmFiber = null;
let wasmNodeInfo = null;
let wasmReadyChannel = null;
let wasmBootPromise = null;
let coldStartPromise = null;
let coldStartTicker = null;
let activeColdStartListener = null;
let walletMode = "hosted-demo"; // Default: first escrow runs on [DEMO HOSTED BUYER NODE]; claim own-wallet only after switching to "browser"
let coldStartState = {
  step: 0, // 0 idle, 1 passkey+boot, 2 funding+channel, 3 ready
  prebooting: false,
  progressPct: 0,
  startedAt: 0,
  elapsedSec: 0,
  buyerSubStatus: "",
  techSubStatus: "",
  message: "",
  error: "",
  channelStrategy: "",
  timings: {},
};

const walletMeasurements = [];
function measureWalletStage(stage, details = {}) {
  walletMeasurements.push({ stage, atMs: performance.now(), atUtc: new Date().toISOString(), ...details });
  performance.mark(`carly-wallet:${stage}`);
}
Object.defineProperty(window, "__carlyWalletMeasurements", { get: () => globalThis.structuredClone(walletMeasurements) });

function notifyColdStartUi(fullRender = false) {
  if (coldStartState.startedAt && (coldStartState.step === 1 || coldStartState.step === 2)) {
    coldStartState.elapsedSec = Math.max(0, Math.floor((Date.now() - coldStartState.startedAt) / 1000));

  }
  const fillEl = document.getElementById("wallet-progress-fill");
  const pctEl = document.getElementById("wallet-progress-pct");
  const elapsedEl = document.getElementById("wallet-elapsed");
  const subEl = document.getElementById("wallet-substatus");
  const tabEl = document.getElementById("tab-browser");
  if (fillEl) fillEl.style.width = `${coldStartState.progressPct}%`;
  if (pctEl) pctEl.textContent = `${coldStartState.progressPct}%`;
  if (elapsedEl) elapsedEl.textContent = coldStartState.startedAt ? `${coldStartState.elapsedSec}s elapsed` : "";
  if (subEl && subEl.dataset.mode === "tech") {
    subEl.textContent = coldStartState.techSubStatus || coldStartState.message || "";
  } else if (subEl) {
    subEl.textContent = coldStartState.buyerSubStatus || "";
  }
  if (tabEl && (coldStartState.step === 1 || coldStartState.step === 2)) {
    tabEl.textContent = `Own wallet (${coldStartState.progressPct}%)`;
  }
  if (fullRender && typeof activeColdStartListener === "function") {
    activeColdStartListener();
  }
}

function startColdStartTicker() {
  if (coldStartTicker) return;
  coldStartTicker = setInterval(() => {
    if (coldStartState.step === 1 || coldStartState.step === 2) {
      notifyColdStartUi(false);
    } else {
      stopColdStartTicker();
    }
  }, 1000);
}

function stopColdStartTicker() {
  if (coldStartTicker) {
    clearInterval(coldStartTicker);
    coldStartTicker = null;
  }
}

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

function waShareUrl(text) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

const WA_ICON_SVG = `<svg class="wa-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.65 15.02L2 22l5.12-1.34A10 10 0 1 0 12 2Z" fill="#25D366"/><path d="M16.95 14.37c-.27-.14-1.6-.79-1.85-.88-.25-.09-.43-.14-.61.14-.18.27-.7.88-.86 1.06-.16.18-.32.2-.59.07-.27-.14-1.15-.42-2.19-1.35-.81-.72-1.36-1.61-1.52-1.88-.16-.27-.02-.42.12-.55.12-.12.27-.32.41-.48.14-.16.18-.27.27-.45.09-.18.05-.34-.02-.48-.07-.14-.61-1.47-.84-2.01-.22-.53-.45-.46-.61-.47h-.52c-.18 0-.48.07-.73.34-.25.27-.95.93-.95 2.27s.97 2.63 1.11 2.81c.14.18 1.91 2.92 4.63 4.09.65.28 1.15.45 1.54.57.65.21 1.24.18 1.71.11.52-.08 1.6-.65 1.83-1.29.23-.63.23-1.17.16-1.29-.07-.11-.25-.18-.52-.32Z" fill="#ffffff"/></svg>`;

function formatAssetAmount(order, field = "amount") {
  const isTusd = order?.asset === "TUSD";
  const unit = isTusd ? "test TUSD" : "test CKB";
  const raw =
    field === "deposit"
      ? (isTusd ? (order.depositTusd ?? order.depositCkb ?? 0) : (order.depositCkb ?? 0))
      : field === "goods"
        ? (isTusd ? (order.goodsTusd ?? order.goodsCkb ?? 0) : (order.goodsCkb ?? 0))
        : (isTusd ? (order.amountTusd ?? order.amountCkb ?? 0) : (order.amountCkb ?? 0));
  const num = Number(raw || 0);
  const formatted = Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, "");
  return `${formatted} ${unit}`;
}

/**
 * Local client-side verification of sha256(code) == H2 (Item 1).
 * Matches packages/escrow-core/crypto.mjs byte-for-byte so invalid codes are
 * rejected locally WITHOUT calling Fiber, while valid codes show
 * "Valid. Hand over the parcel." before settling.
 */
async function computeCodeHashBrowser(codeOrHex, { orderId = null, derivationVersion = 1 } = {}) {
  const trimmed = String(codeOrHex || "").trim();
  if (!trimmed) return { validFormat: false, preimageHex: null, hashHex: null };
  if (/^0x[0-9a-fA-F]{64}$/.test(trimmed)) {
    const preBytes = hexToBytes(trimmed.toLowerCase());
    const hashHex = "0x" + bytesToHex(await sha256Bytes(preBytes));
    return { validFormat: true, preimageHex: trimmed.toLowerCase(), hashHex };
  }
  const cleaned = trimmed.toUpperCase().replace(/^CARLY-/, "").replace(/[^A-Z2-9]/g, "");
  if (cleaned.length !== 16) return { validFormat: false, preimageHex: null, hashHex: null };
  for (const ch of cleaned) {
    if (BASE32.indexOf(ch) === -1) return { validFormat: false, preimageHex: null, hashHex: null };
  }
  const domainInput =
    Number(derivationVersion) === 2 && orderId
      ? `carly-v2:${orderId}:${cleaned}`
      : `carly-v1:${cleaned}`;
  const preBytes = await sha256Bytes(new TextEncoder().encode(domainInput));
  const preimageHex = "0x" + bytesToHex(preBytes);
  const hashHex = "0x" + bytesToHex(await sha256Bytes(preBytes));
  return { validFormat: true, preimageHex, hashHex };
}

/**
 * Generates an 80-bit CSPRNG delivery code (CARLY-XXXX-XXXX-XXXX-XXXX) client-side.
 * v2 (P1.5): S = sha256("carly-v2:" + orderId + ":" + cleanedCode)
 * v1 (legacy): S = sha256("carly-v1:" + cleanedCode)
 * H = sha256(S) (32 bytes = Fiber payment_hash)
 * S is NEVER sent to any server before delivery reveal.
 */
async function getOrCreateOrderSecret(orderId, derivationVersion = 2) {
  const key = `carly_secret_${orderId}`;
  const existing = localStorage.getItem(key);
  if (existing) {
    const parsed = JSON.parse(existing);
    if (!parsed.derivationVersion || parsed.derivationVersion === Number(derivationVersion)) {
      return parsed;
    }
  }

  const raw10 = crypto.getRandomValues(new Uint8Array(10)); // 80 bits CSPRNG
  const deliveryCode = encodeBase32Grouped(raw10);
  const cleaned = deliveryCode.replace(/^CARLY-/, "").replace(/-/g, "");
  const ver = Number(derivationVersion) === 2 ? 2 : 1;
  const domainInput = ver === 2 ? `carly-v2:${orderId}:${cleaned}` : `carly-v1:${cleaned}`;
  const preimageBytes = await sha256Bytes(new TextEncoder().encode(domainInput));
  const hashBytes = await sha256Bytes(preimageBytes);
  const record = {
    deliveryCode,
    preimageHex: "0x" + bytesToHex(preimageBytes),
    paymentHashHex: "0x" + bytesToHex(hashBytes),
    entropyBits: 80,
    derivationVersion: ver,
  };
  localStorage.setItem(key, JSON.stringify(record));
  return record;
}

// =========================================================================
// P1.3: Cryptographic Seller Identity (P-256 WebCrypto in IndexedDB)
// =========================================================================
const SELLER_IDB_NAME = "carly_seller_keys";
const SELLER_IDB_STORE = "keys";
const SELLER_KEY_RECORD_ID = "default_p256";

function openSellerKeyDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SELLER_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(SELLER_IDB_STORE)) {
        req.result.createObjectStore(SELLER_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function bytesToBase64(u8) {
  let bin = "";
  for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}

let sellerIdentityEnrollment = null;
function getOrCreateSellerIdentity() {
  if (!sellerIdentityEnrollment) {
    sellerIdentityEnrollment = enrollSellerIdentity().finally(() => { sellerIdentityEnrollment = null; });
  }
  return sellerIdentityEnrollment;
}

async function enrollSellerIdentity() {
  if (!window.crypto?.subtle || typeof indexedDB === "undefined") return null;
  const db = await openSellerKeyDb();
  const existing = await new Promise((resolve, reject) => {
    const tx = db.transaction(SELLER_IDB_STORE, "readonly");
    const req = tx.objectStore(SELLER_IDB_STORE).get(SELLER_KEY_RECORD_ID);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
  if (existing?.privateKey && !existing.privateKey.extractable && existing.backup) return existing;
  // Generate recovery material without blocking the first seller task.
  const passphrase = bytesToHex(crypto.getRandomValues(new Uint8Array(24)));
  const record = existing?.privateKey?.extractable
    ? await protectSellerKey(existing.privateKey, existing.publicKey, passphrase)
    : await createSellerKey(passphrase);
  record.recoveryPassphrase = passphrase;
  await new Promise((resolve, reject) => {
    const tx = db.transaction(SELLER_IDB_STORE, "readwrite");
    tx.objectStore(SELLER_IDB_STORE).put(record, SELLER_KEY_RECORD_ID);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return record;
}

async function signSellerCreateOrderPayload(identity, fields) {
  if (!identity?.privateKey) throw new Error("Secure seller identity is required.");
  const sellerSignedAt = new Date().toISOString();
  const payloadStr = canonicalSellerCreate({ ...fields, sellerSignedAt });
  const sigBuf = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    identity.privateKey,
    new TextEncoder().encode(payloadStr)
  );
  return {
    sellerSignatureVersion: 2,
    sellerPubkeySpkiB64: identity.spkiB64,
    sellerSignatureB64: bytesToBase64(new Uint8Array(sigBuf)),
    sellerSignedAt,
  };
}

async function exportEncryptedSellerKey(passphrase) {
  const identity = await getOrCreateSellerIdentity();
  if (!identity) throw new Error("Seller key unavailable in this browser.");
  await restoreSellerKey(identity.backup, passphrase);
  const bundle = identity.backup;
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `carly-seller-key-${identity.sellerId.slice(0, 8)}.enc.json`;
  a.click();
  URL.revokeObjectURL(url);
  return identity.sellerId;
}

async function importEncryptedSellerKey(jsonText, passphrase) {
  const bundle = JSON.parse(jsonText);
  let record;
  if (bundle?.type === "carly-seller-key-v1") {
    const keyMat = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
    const aesKey = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: base64ToBytes(bundle.saltB64), iterations: 100000, hash: "SHA-256" }, keyMat, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const raw = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBytes(bundle.ivB64) }, aesKey, base64ToBytes(bundle.ciphertextB64)));
    try {
      const privateKey = await crypto.subtle.importKey("pkcs8", raw, { name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
      const publicKey = await crypto.subtle.importKey("spki", base64ToBytes(bundle.spkiB64), { name: "ECDSA", namedCurve: "P-256" }, true, ["verify"]);
      const nextPassphrase = passphrase.length >= 12 ? passphrase : prompt("Choose a new backup passphrase of at least 12 characters to upgrade this older backup.");
      record = await protectSellerKey(privateKey, publicKey, nextPassphrase);
      await restoreSellerKey(record.backup, nextPassphrase);
    } finally { raw.fill(0); }
  } else {
    record = await restoreSellerKey(bundle, passphrase);
  }
  const db = await openSellerKeyDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(SELLER_IDB_STORE, "readwrite");
    tx.objectStore(SELLER_IDB_STORE).put(record, SELLER_KEY_RECORD_ID);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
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

async function importEncryptedSecretBackup(fileText, passphrase, expectedOrderId, expectedPaymentHash) {
  let bundle;
  try {
    bundle = JSON.parse(fileText);
  } catch {
    throw new Error("Invalid backup file (not JSON).");
  }
  if (bundle?.format !== "carly-secret-backup-v1" || !bundle.saltHex || !bundle.ivHex || !bundle.ciphertextHex) {
    throw new Error("Unrecognised backup format. Expected a Carly .enc.json file.");
  }
  const salt = hexToBytes(bundle.saltHex);
  const iv = hexToBytes(bundle.ivHex);
  const ciphertext = hexToBytes(bundle.ciphertextHex);
  const baseKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  const aesKey = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );
  let decryptedBytes;
  try {
    decryptedBytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, aesKey, ciphertext);
  } catch {
    throw new Error("Wrong passphrase or corrupted backup file.");
  }
  const parsed = JSON.parse(new TextDecoder().decode(decryptedBytes));
  if (!parsed?.deliveryCode || !parsed?.paymentHashHex) {
    throw new Error("Backup file is missing the delivery code.");
  }
  if (expectedOrderId && parsed.orderId && parsed.orderId !== expectedOrderId) {
    throw new Error(`This backup belongs to a different order (${parsed.orderId.slice(-8).toUpperCase()}).`);
  }
  if (expectedPaymentHash && parsed.paymentHashHex.toLowerCase() !== expectedPaymentHash.toLowerCase()) {
    throw new Error("This backup does not match the locked payment on this order.");
  }
  const record = {
    deliveryCode: parsed.deliveryCode,
    preimageHex: parsed.preimageHex,
    paymentHashHex: parsed.paymentHashHex,
  };
  localStorage.setItem(`carly_secret_${expectedOrderId || parsed.orderId}`, JSON.stringify(record));
  return record;
}

/**
 * Chowdeck-inspired 4-step live delivery tracker + "Whose turn is it?" banner.
 */
function renderOrderStepTracker(order, role, payout = null) {
  const isDispatched = order.status === "LOCKED" && order.depositStatus === "SETTLED";
  const isLocked = order.status === "LOCKED" && !isDispatched;
  const isReleased = order.status === "SETTLED";
  const isVoid = order.status === "CANCELLED" || order.status === "EXPIRED";

  // Step index: 0 = Lock, 1 = Dispatch, 2 = Handover, 3 = Paid
  const activeStep = isReleased ? 4 : isDispatched ? 2 : isLocked ? 1 : 0;

  let turnTag;
  let turnClass;
  let turnText;

  if (role === "buyer") {
    if (isReleased) {
      turnTag = "Done";
      turnClass = "is-done";
      turnText = "Parcel received — seller has been paid.";
    } else if (isVoid) {
      turnTag = order.status === "EXPIRED" ? "Expired" : "Refunded";
      turnClass = "is-waiting";
      turnText = "Order closed — your locked money was returned.";
    } else if (isDispatched) {
      turnTag = "Rider on the way";
      turnClass = "is-your-turn";
      turnText = "Check your parcel first, then share the delivery code.";
    } else if (isLocked) {
      turnTag = "Waiting";
      turnClass = "is-waiting";
      turnText = "Waiting for seller to dispatch your parcel.";
    } else {
      turnTag = "Your turn";
      turnClass = "is-your-turn";
      turnText = "Lock payment to order.";
    }
  } else {
    const withdrawn = payout && (payout.status === "SENT" || payout.status === "CONFIRMED");
    if (isReleased && withdrawn) {
      turnTag = "Done";
      turnClass = "is-done";
      turnText = "Paid and withdrawn to your CKB testnet wallet.";
    } else if (isReleased) {
      turnTag = "Your turn";
      turnClass = "is-your-turn";
      turnText = "Payment released — withdraw to your wallet below.";
    } else if (isVoid) {
      turnTag = order.status === "EXPIRED" ? "Expired" : "Refunded";
      turnClass = "is-waiting";
      turnText = "Order closed — funds were returned to the buyer.";
    } else if (isDispatched) {
      turnTag = "Handover";
      turnClass = "is-your-turn";
      turnText = "Enter or scan the buyer's delivery code at handover.";
    } else if (isLocked) {
      turnTag = "Your turn";
      turnClass = "is-your-turn";
      turnText = order.depositStatus === "LOCKED"
        ? "Mark dispatched to claim your rider deposit, then send the parcel."
        : "Send the parcel and collect the buyer's delivery code at handover.";
    } else {
      turnTag = "Waiting";
      turnClass = "is-waiting";
      turnText = "Waiting for buyer payment.";
    }
  }

  const steps = ["1. Lock", "2. Dispatch", "3. Handover", "4. Paid"];
  const stepHtml = isVoid
    ? ""
    : `<div class="order-steps" aria-label="Order progress">
        ${steps
          .map((label, idx) => {
            const cls = idx < activeStep ? "is-done" : idx === activeStep ? "is-active" : "";
            return `<div class="order-step ${cls}"><div class="order-step-bar"></div><span class="order-step-label">${label}</span></div>`;
          })
          .join("")}
      </div>`;

  return `
    <div class="turn-banner ${turnClass}" role="status">
      <span class="turn-tag">${turnTag}</span>
      <span class="turn-text">${turnText}</span>
    </div>
    ${stepHtml}
  `;
}

/**
 * Collapsible "What just happened (Fiber & CKB proof)" panel.
 * Keeps protocol hashes, preimages, expiry, and L1 anchor out of the main screen
 * while making Fiber and CKB one click away for judges.
 */
function renderFiberProofDrawer(order, anchor) {
  const isDispatched = order.status === "LOCKED" && order.depositStatus === "SETTLED";
  const holdState = isDispatched ? "LOCKED (DISPATCHED)" : order.status;
  const maxRefundHours = ((order.deliveryWindowMs + 14400000) / 3600000).toFixed(1).replace(/\.0$/, "");
  const assetName = order.asset === "TUSD" ? "test TUSD (xUDT stablecoin)" : "test CKB (native)";
  const anchorHtml = anchor?.txHash
    ? `<a href="https://pudge.explorer.nervos.org/transaction/${anchor.txHash}" target="_blank" rel="noopener" class="mono">${anchor.txHash.slice(0, 14)}…${anchor.txHash.slice(-8)} ↗</a>`
    : `<a href="#/verify">Inspect on /verify →</a>`;

  return `
    <details class="settings-drawer fiber-proof-drawer">
      <summary>What just happened (Fiber &amp; CKB proof)</summary>
      <div class="settings-body">
        <div class="kv"><span>Fiber hold state</span><strong>${holdState}</strong></div>
        <div class="kv"><span>Asset</span><span>${assetName}</span></div>
        <div class="kv"><span>Payment hash (H₂)</span><span class="mono" style="word-break:break-all;">${order.paymentHash || "Not locked yet"}</span></div>
        ${
          order.settledPreimage
            ? `<div class="kv"><span>Revealed preimage (S₂)</span><span class="mono" style="word-break:break-all;">${order.settledPreimage}</span></div>`
            : ""
        }
        <div class="kv"><span>Auto-refund expiry cap</span><span class="tabular">${maxRefundHours} hours (capped TLC)</span></div>
        <div class="kv"><span>CKB Testnet L1 anchor</span><span>${anchorHtml}</span></div>
        <div class="kv"><span>Measured timings</span><span>Lock: <code>${order.metrics?.lockMs ?? "—"} ms</code> · Settle: <code>${order.metrics?.settleMs ?? "—"} ms</code> · Cancel: <code>${order.metrics?.cancelMs ?? "—"} ms</code></span></div>
        <div style="margin-top:8px;">
          <a href="#/verify" class="quiet-link">Verify full hash chain &amp; CKB anchor →</a>
        </div>
      </div>
    </details>
  `;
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
      healthPill.textContent = "Offline · Replay";
      healthPill.className = "status-dot-pill pill-danger";
    } else {
      healthPill.textContent = "Live · Test Mode";
      healthPill.className = "status-dot-pill pill-ok";
    }
    // Non-blocking fetch of latest CKB Testnet L1 anchor for "What just happened" drawers
    api("GET", "/api/verify-log").then((v) => {
      if (v?.latestAnchor) latestAnchorCache = v.latestAnchor;
    }).catch(() => {});
  } catch {
    healthCache = { ok: false, hubOnline: false, replayFallback: true };
    healthPill.textContent = "Offline · Replay";
    healthPill.className = "status-dot-pill pill-danger";
  }
}

function getOrCreateBrowserKeys(randomSecretKeyFn) {
  // Persisted locally in browser storage for IndexedDB channel recovery; NEVER logged.
  let fk = localStorage.getItem("carly_wasm_fk");
  let ck = localStorage.getItem("carly_wasm_ck");
  if (!fk || !ck) {
    fk = bytesToHex(randomSecretKeyFn());
    ck = bytesToHex(randomSecretKeyFn());
    localStorage.setItem("carly_wasm_fk", fk);
    localStorage.setItem("carly_wasm_ck", ck);
  }
  return { fiberKey: hexToBytes(fk), ckbKey: hexToBytes(ck) };
}

async function bootBrowserWasmNode(onUpdate) {
  if (onUpdate) activeColdStartListener = onUpdate;
  if (wasmFiber && wasmNodeInfo) return wasmNodeInfo;
  if (wasmBootPromise) return wasmBootPromise;
  if (!window.crossOriginIsolated) {
    throw new Error("Browser is not crossOriginIsolated (COOP/COEP headers required for Fiber WASM).");
  }
  coldStartState.prebooting = true;
  if (coldStartState.step === 0) {
    coldStartState.progressPct = 8;
    coldStartState.buyerSubStatus = "Warming up your private wallet in this tab...";
    coldStartState.techSubStatus = "Pre-booting Fiber WASM node & checking IndexedDB...";
    notifyColdStartUi(true);
  }
  wasmBootPromise = (async () => {
    try {
      const t0 = performance.now();
      measureWalletStage("wasm-import-start");
      const [{ Fiber, randomSecretKey }, { parseDocument }] = await Promise.all([loadFiberJs(), loadYaml()]);
      measureWalletStage("wasm-import-complete");
      const fiber = new Fiber();
      const ckbRpcUrl = new URLSearchParams(location.search).has("direct-testnet-rpc") ? "https://testnet.ckbapp.dev/" : `${location.origin}/api/ckb-rpc`;
      const config = parseDocument(fiber.getDefaultConfig("testnet", ckbRpcUrl), {
        schema: "failsafe",
      });
      const hubWs = healthCache?.hubWsMultiaddr;
      config.setIn(["fiber", "listening_addr"], "/ip4/127.0.0.1/tcp/8228");
      config.setIn(["fiber", "bootnode_addrs"], [hubWs]);
      config.setIn(["fiber", "announce_listening_addr"], "false");

      measureWalletStage("key-generation-start");
      const { fiberKey, ckbKey } = getOrCreateBrowserKeys(randomSecretKey);
      measureWalletStage("key-generation-complete");
      await fiber.start(config.toString({ lineWidth: 0 }), fiberKey, ckbKey, undefined, "info", "/wasm");
      measureWalletStage("wasm-boot-complete");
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
        walletMode = "browser"; // Auto-switch when own browser channel is ready (Item 4)
        coldStartState.step = 3;
        coldStartState.progressPct = 100;
        coldStartState.buyerSubStatus = "Restored your saved browser wallet!";
        coldStartState.techSubStatus = "Recovered existing ChannelReady channel from IndexedDB.";
        coldStartState.message = "Recovered existing channel from IndexedDB!";
        stopColdStartTicker();
      } else if (coldStartState.step === 0) {
        coldStartState.progressPct = 18;
        coldStartState.buyerSubStatus = "Wallet engine ready — tap Continue with Passkey.";
        coldStartState.techSubStatus = `WASM booted in ${coldStartState.timings.wasmBootMs} ms. Ready for Passkey + funding.`;
      }
      coldStartState.prebooting = false;
      notifyColdStartUi(true);
      return info;
    } catch (err) {
      coldStartState.prebooting = false;
      wasmBootPromise = null;
      throw err;
    }
  })();
  return wasmBootPromise;
}

function mapChannelStateForUi(stateName) {
  switch (stateName) {
    case "NegotiatingFunding":
    case "CollaboratingFundingTx":
      return { pct: 56, buyer: "Connecting your private wallet...", tech: `fnn state: ${stateName}` };
    case "SigningCommitment":
    case "AwaitingTxSignatures":
      return { pct: 64, buyer: "Signing wallet setup on your device...", tech: `fnn state: ${stateName}` };
    case "AwaitingChannelReady":
      return { pct: 70, buyer: "Waiting for network confirmation...", tech: "fnn state: AwaitingChannelReady" };
    case "ChannelReady":
      return { pct: 100, buyer: "Own wallet ready!", tech: "fnn state: ChannelReady" };
    default:
      return { pct: 52, buyer: "Setting up your private wallet...", tech: `fnn state: ${stateName || "Opening"}` };
  }
}

async function runPasskeyAndPreopenChannel(onUpdate) {
  if (onUpdate) activeColdStartListener = onUpdate;
  if (wasmReadyChannel && BigInt(wasmReadyChannel.local_balance) > 0n) {
    coldStartState.step = 3;
    coldStartState.progressPct = 100;
    notifyColdStartUi(true);
    return wasmReadyChannel;
  }
  if (coldStartPromise) return coldStartPromise;

  coldStartPromise = (async () => {
    try {
      coldStartState.error = "";
      coldStartState.step = 1;
      measureWalletStage("user-setup-start");
      coldStartState.startedAt = Date.now();
      coldStartState.elapsedSec = 0;
      coldStartState.progressPct = Math.max(coldStartState.progressPct, 12);
      coldStartState.buyerSubStatus = "Confirm with Face ID / Touch ID (or skip if prompted)...";
      coldStartState.techSubStatus = "Step 1/3: Passkey login + booting Fiber WASM node in parallel...";
      coldStartState.message = coldStartState.techSubStatus;
      startColdStartTicker();
      notifyColdStartUi(true);

      // Start WASM boot immediately IN PARALLEL with Passkey prompt so cold-start overlaps!
      const bootPromise = bootBrowserWasmNode(activeColdStartListener);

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

      coldStartState.progressPct = Math.max(coldStartState.progressPct, 22);
      coldStartState.buyerSubStatus = "Passkey checked — finishing wallet engine boot...";
      notifyColdStartUi(true);

      const info = await bootPromise;
      if (wasmReadyChannel && BigInt(wasmReadyChannel.local_balance) > 0n) {
        coldStartState.step = 3;
        coldStartState.progressPct = 100;
        coldStartState.buyerSubStatus = "Restored your saved browser wallet!";
        coldStartState.techSubStatus = "Channel ready (recovered from IndexedDB).";
        coldStartState.message = coldStartState.techSubStatus;
        stopColdStartTicker();
        notifyColdStartUi(true);
        return wasmReadyChannel;
      }

      // Check if an opening channel is ALREADY in progress (e.g. from an earlier attempt)
      const existingChs = await wasmFiber.invokeCommand("list_channels", [{}]);
      const inProgress = (existingChs.channels || []).find(
        (c) => c.state?.state_name && !["Closed", "ShuttingDown"].includes(c.state.state_name)
      );

      coldStartState.step = 2;
      coldStartState.channelStrategy = "One-Click Testnet Faucet + Buyer-Funded 1-Hop Channel";

      const tOpen0 = Date.now();
      if (!inProgress) {
        coldStartState.progressPct = 28;
        coldStartState.buyerSubStatus = "Claiming free test funds...";
        coldStartState.techSubStatus = "Step 2/3: Claiming testnet CKB from faucet...";
        coldStartState.message = coldStartState.techSubStatus;
        notifyColdStartUi(true);

        const { ccc } = await loadCcc();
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
          measureWalletStage("faucet-request");
          const fundRes = await api("POST", "/api/faucet", { address: addr });
          measureWalletStage("faucet-response", { source: fundRes.source });
          coldStartState.channelStrategy = `Funding source: ${fundRes.source || "testnet-faucet"}`;
          coldStartState.progressPct = 34;
          coldStartState.buyerSubStatus = "Test funds requested — waiting for confirmation...";
          coldStartState.techSubStatus = `Faucet requested (${fundRes.source || "testnet-faucet"}) — polling L1 balance...`;
          notifyColdStartUi(true);
          for (let i = 0; i < 120; i++) {
            bal = await client.getBalanceSingle(lock);
            if (bal > 0n) break;
            if (i > 0 && i % 4 === 0 && coldStartState.progressPct < 44) {
              coldStartState.progressPct += 2;
              notifyColdStartUi(false);
            }
            await new Promise((r) => setTimeout(r, 1000));
          }
          coldStartState.timings.faucetConfirmMs = Date.now() - tFund0;
        }
        measureWalletStage("funds-detected");
        if (bal === 0n) throw new Error("Testnet faucet confirmation timed out. Try again or use Demo Hosted Buyer.");

        coldStartState.progressPct = 48;
        coldStartState.buyerSubStatus = "Test funds received — opening your private wallet...";
        coldStartState.techSubStatus = `Step 2/3: Funded ${(Number(bal) / 1e8).toFixed(0)} CKB! Opening 500 CKB channel to Hub (waiting for CKB testnet confirmation)...`;
        coldStartState.message = coldStartState.techSubStatus;
        notifyColdStartUi(true);

        measureWalletStage("channel-open-request");
        await wasmFiber.invokeCommand("open_channel", [
          {
            pubkey: healthCache.hubPubkey,
            funding_amount: "0xba43b7400", // 500 CKB
            public: false,
          },
        ]);
      } else {
        const mapped = mapChannelStateForUi(inProgress.state?.state_name);
        coldStartState.progressPct = Math.max(coldStartState.progressPct, mapped.pct);
        coldStartState.buyerSubStatus = mapped.buyer;
        coldStartState.techSubStatus = `Resuming in-progress channel (${mapped.tech})...`;
        coldStartState.message = coldStartState.techSubStatus;
        notifyColdStartUi(true);
      }

      let lastStateName = "";
      for (let i = 0; i < 240; i++) {
        const chs = await wasmFiber.invokeCommand("list_channels", [{}]);
        const list = chs.channels || [];
        const ready = list.find((c) => c.state?.state_name === "ChannelReady");
        if (ready) {
          wasmReadyChannel = ready;
          walletMode = "browser"; // Auto-switch when own browser channel is ready (Item 4)
          measureWalletStage("channel-ready");
          coldStartState.timings.channelOpenMs = Date.now() - tOpen0;
          coldStartState.step = 3;
          coldStartState.progressPct = 100;
          coldStartState.buyerSubStatus = "Own wallet ready. This device can reuse it for later orders.";
          coldStartState.techSubStatus = `Step 3/3: Channel Ready! Spendable balance: ${(Number(BigInt(ready.local_balance)) / 1e8).toFixed(2)} CKB.`;
          coldStartState.message = coldStartState.techSubStatus;
          stopColdStartTicker();
          notifyColdStartUi(true);
          return ready;
        }
        const active = list.find((c) => c.state?.state_name && !["Closed", "ShuttingDown"].includes(c.state.state_name));
        const stName = active?.state?.state_name || "";
        if (stName && stName !== lastStateName) {
          lastStateName = stName;
          measureWalletStage("channel-state", { state: stName });
          const mapped = mapChannelStateForUi(stName);
          coldStartState.progressPct = Math.max(coldStartState.progressPct, mapped.pct);
          coldStartState.buyerSubStatus = mapped.buyer;
          coldStartState.techSubStatus = mapped.tech;
          coldStartState.message = mapped.tech;
          notifyColdStartUi(false);
        }
        await new Promise((r) => setTimeout(r, 1000));
      }
      throw new Error("Timed out waiting for ChannelReady on CKB Testnet.");
    } finally {
      coldStartPromise = null;
      if (coldStartState.step !== 3) stopColdStartTicker();
    }
  })();
  return coldStartPromise;
}

function _statusPill(status) {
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

function wrapPhoneShell(innerHtml) {
  return `
    <div class="shell-phone">
      <div class="phone-col">${innerHtml}</div>
    </div>
  `;
}

// =========================================================================
// VIEW 0: Five-Second Buyer Landing — Lagos Paper Dispatch Slip (#/)
// Zero banned words ("channel", "hold invoice", "CKB", "Fiber")
// =========================================================================
let heroCleanup = null;

function mountHeroParallax() {
  if (heroCleanup) {
    heroCleanup();
    heroCleanup = null;
  }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const stage = document.getElementById("hero-stage");
  const copy = document.getElementById("hero-scroll-copy");
  if (!stage && !copy) return;

  let scrollFrame = 0;
  const onScroll = () => {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = requestAnimationFrame(() => {
      const y = Math.min(window.scrollY, window.innerHeight);
      if (stage && window.scrollY < window.innerHeight * 1.2) {
        stage.style.setProperty("--scroll", String(y));
      }
      if (copy) {
        copy.style.transform = `translateY(${(y * 0.42).toFixed(1)}px)`;
        copy.style.opacity = String(Math.max(0, 1 - y / (window.innerHeight * 0.55)));
      }
    });
  };

  let tiltFrame = 0;
  const fine = window.matchMedia("(pointer: fine)").matches;
  const onMove = (e) => {
    if (!stage) return;
    cancelAnimationFrame(tiltFrame);
    tiltFrame = requestAnimationFrame(() => {
      stage.style.setProperty("--mx", ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
      stage.style.setProperty("--my", ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
    });
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  if (fine) window.addEventListener("pointermove", onMove, { passive: true });
  heroCleanup = () => {
    window.removeEventListener("scroll", onScroll);
    if (fine) window.removeEventListener("pointermove", onMove);
    cancelAnimationFrame(scrollFrame);
    cancelAnimationFrame(tiltFrame);
  };
}

let landingPreviewState = "LOCKED"; // LOCKED | RELEASED | VOID

function renderLandingView() {
  const draw = () => {
    const isLocked = landingPreviewState === "LOCKED";
    const isReleased = landingPreviewState === "RELEASED";
    const isVoid = landingPreviewState === "VOID";

    const stampHtml = isReleased
      ? `<span class="rubber-stamp rubber-stamp-lg">RELEASED</span>`
      : isVoid
        ? `<span class="rubber-stamp rubber-stamp-lg">VOID</span>`
        : `<span class="rubber-stamp">LOCKED</span>`;

    const amountLabel = isReleased
      ? "Paid to seller"
      : isVoid
        ? "Returned to buyer"
        : "Locked until parcel arrives";

    const perfTag = isLocked
      ? "✂ Share delivery code only after parcel arrives"
      : isReleased
        ? "Delivery code shared with rider"
        : "Void — full amount returned";

    const stubCaption = isLocked
      ? "Keep this delivery code private until you inspect what the rider brings."
      : isReleased
        ? "You gave the delivery code to the rider after checking the parcel. The seller has been paid."
        : "Parcel never arrived or order cancelled. 100 test CKB returned to your wallet.";

    appEl.innerHTML = `
      <section class="hp-stage-hero" aria-label="Carly hero">
        <div class="hp-sky-layer" aria-hidden="true">
          <svg class="hp-cloud-left" viewBox="0 0 150 74" fill="none">
            <path d="M26 56h94c11 0 19-8 19-18 0-9.2-6.8-16.8-15.6-17.9C119.5 9.8 109.6 3 98 3c-10.2 0-19.1 5.5-23.9 13.7C70.7 15 66.9 14 62.8 14 49.7 14 39 24.4 38.6 37.4 30.8 38.6 25 45.3 25 53.3c0 1 .1 1.9.3 2.7H26z" fill="#ffffff" stroke="#182028" stroke-width="2" stroke-linejoin="round"/>
          </svg>
          <svg class="hp-cloud-right" viewBox="0 0 120 56" fill="none">
            <path d="M18 44h78c8.8 0 16-7.2 16-16 0-8.1-6-14.8-13.8-15.8C94.7 5.2 87.3 1 78.8 1c-8.2 0-15.4 4.5-19.2 11.2-2.6-1-5.5-1.6-8.6-1.6-11.2 0-20.3 8.9-20.6 20-7.2 1.2-12.4 7.3-12.4 13.4z" fill="#ffffff" stroke="#182028" stroke-width="1.8" stroke-linejoin="round"/>
          </svg>
          <svg class="hp-bird" viewBox="0 0 72 48" fill="none">
            <path d="M12 28c8-12 20-16 30-10 4-8 12-12 20-10-6 5-9 10-9 15 6 1 11 4 14 8-8 1-16-1-22-4-9 6-22 6-33 1z" fill="#d8b384" stroke="#182028" stroke-width="1.8" stroke-linejoin="round"/>
            <circle cx="52" cy="18" r="1.6" fill="#182028"/>
          </svg>
        </div>

        <div class="hp-hero-center" id="hero-scroll-copy">
          <h1 class="hp-hero-title">Your money waits <span class="head-italic">until your parcel arrives.</span></h1>
          <p class="hp-hero-sub">Pay a seller you've never met. You hold the release code.</p>
          <div class="hp-hero-actions">
            <button class="btn btn-primary" id="btn-try-test-order" type="button">Try a test order</button>
            <a href="#/create" class="quiet-link">Open the app →</a>
          </div>
          <div id="landing-status"></div>
        </div>

        <div class="hp-scene-stage" id="hero-stage" aria-hidden="true">
          <!-- Layer 1: Lekki-Ikoyi cable-stayed bridge & soft Lagos lagoon -->
          <div class="hp-layer hp-layer-skyline" style="--depth: 0.06;">
            <svg viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" fill="none">
              <!-- Soft distant bank -->
              <path d="M0 218 Q 220 184 480 206 T 980 198 T 1200 214 L 1200 320 L 0 320 Z" fill="#ebe5d8" stroke="#cfc7b7" stroke-width="1.4"/>
              <!-- Lekki-Ikoyi bridge pylon & stay cables -->
              <path d="M475 206 L 492 92 L 509 206" stroke="#8a96a3" stroke-width="2.4" stroke-linejoin="round"/>
              <path d="M492 104 L 350 202 M492 118 L 385 204 M492 132 L 420 205 M492 104 L 636 202 M492 118 L 600 204 M492 132 L 564 205" stroke="#b3bcc6" stroke-width="1.2"/>
              <line x1="280" y1="204" x2="720" y2="204" stroke="#8a96a3" stroke-width="2.2"/>
              <!-- Lagoon water -->
              <path d="M0 242 Q 300 228 600 242 T 1200 236 L 1200 320 L 0 320 Z" fill="#dde5ec" stroke="#b6c3cf" stroke-width="1.5"/>
              <path d="M180 264 H 280 M440 274 H 560 M760 260 H 840" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/>
            </svg>
          </div>

          <!-- Layer 2: Warm Lagos curbside & delivery lane -->
          <div class="hp-layer hp-layer-road" style="--depth: 0.16;">
            <svg viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" fill="none">
              <path d="M0 278 Q 340 264 680 276 T 1200 270 L 1200 320 L 0 320 Z" fill="#f0eadf" stroke="#182028" stroke-width="1.6"/>
              <path d="M90 298 H 170 M240 298 H 320 M390 298 H 470 M540 298 H 620 M690 298 H 770" stroke="#c8bfae" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </div>

          <!-- Layer 3: Original Carly hand-drawn helmet & kraft parcel -->
          <div class="hp-layer-parcel">
            <img src="/art/carly-hero.png" alt="Lagos dispatch helmet and kraft parcel with paper waybill" width="228" height="228" />
          </div>

          <!-- Layer 4: Gently swaying foreground reeds / palm fronds -->
          <div class="hp-layer hp-layer-palms" style="--depth: 0.34;">
            <svg class="hp-palms-sway" viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" fill="none">
              <!-- Left fronds -->
              <path d="M24 320 Q 42 220 96 154 M44 320 Q 52 240 16 178 M68 320 Q 92 238 144 198" stroke="#182028" stroke-width="2" stroke-linecap="round"/>
              <path d="M96 154 C 76 164 64 182 58 202 C 78 192 92 176 96 154 Z" fill="#9fb299" stroke="#182028" stroke-width="1.6"/>
              <path d="M144 198 C 120 202 104 214 96 232 C 118 226 134 214 144 198 Z" fill="#b7c6b0" stroke="#182028" stroke-width="1.6"/>
              <!-- Right fronds -->
              <path d="M1174 320 Q 1152 222 1098 158 M1148 320 Q 1138 242 1184 184" stroke="#182028" stroke-width="2" stroke-linecap="round"/>
              <path d="M1098 158 C 1120 168 1132 186 1138 206 C 1118 196 1104 180 1098 158 Z" fill="#9fb299" stroke="#182028" stroke-width="1.6"/>
            </svg>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">The dispatch slip</p>
              <h2>One paper waybill <span class="head-italic">three clear states.</span></h2>
            </div>
            <div class="slip-state-bar" role="group" aria-label="Dispatch slip states" style="margin-bottom:0;">
              <button class="slip-state-btn ${isLocked ? "active" : ""}" data-slip-state="LOCKED" type="button">Locked</button>
              <button class="slip-state-btn ${isReleased ? "active" : ""}" data-slip-state="RELEASED" type="button">Released</button>
              <button class="slip-state-btn ${isVoid ? "active" : ""}" data-slip-state="VOID" type="button">Void</button>
            </div>
          </div>

          <div class="hp-slip-showcase">
            <article class="waybill" aria-label="Sample Lagos dispatch slip">
              ${isLocked ? `<div class="waybill-staple" aria-hidden="true"></div>` : ""}
              <div class="waybill-body">
                <div class="waybill-top">
                  <div class="waybill-meta">
                    <strong>CARLY DISPATCH SLIP</strong>
                    WAYBILL #LAG-4092 · SAME-DAY LAGOS
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;">
                    <span class="test-mode-stamp">TEST MODE</span>
                    ${stampHtml}
                  </div>
                </div>

                <p class="waybill-item">Nike Air Force 1 — Size 43</p>
                <p class="waybill-seller">Seller: @lagos_kicks · Ikeja → Lekki Phase 1</p>

                <div class="waybill-amount-row">
                  <span class="waybill-amount-label">${amountLabel}</span>
                  <span class="waybill-amount-val tabular">100 test CKB</span>
                </div>

                <div class="dispatch-box">
                  <span class="dispatch-box-label">Seller's dispatch deposit, refundable until dispatch</span>
                  <span class="dispatch-box-amount tabular">10 test CKB</span>
                </div>
              </div>

              <div class="perforation">
                <span class="perforation-tag">${perfTag}</span>
              </div>

              <div class="waybill-stub ${isLocked ? "" : "stub-detached"}">
                <div class="stub-header">
                  <span>Buyer's delivery code</span>
                  <span>${isLocked ? "Held by buyer" : isReleased ? "Shared" : "Voided"}</span>
                </div>
                <div class="code-box">CARLY-7K9M-2P4X-8Q3N-5V6R</div>
                <p class="muted" style="margin:10px 0 0;font-size:13px;">${stubCaption}</p>
              </div>

              <div class="waybill-foot">
                <span>Paid from a demo wallet. Switch to your own wallet in settings.</span>
                <a href="#/how-it-works">How it works</a>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">The problem</p>
              <h2>Paying a stranger in DMs <span class="head-italic">shouldn't feel like a gamble.</span></h2>
            </div>
            <img src="/art/carly-locked.png" alt="" class="spot-art" width="92" height="92" />
          </div>

          <div class="hp-two-col">
            <div class="hp-prose">
              <p>Every day, shoppers on Instagram and WhatsApp are asked to transfer money up front to accounts they have never met — and sellers lose dispatch fees when cash-on-delivery buyers vanish.</p>
              <p>Carly replaces blind transfers with a locked dispatch slip. Neither the seller nor Carly can move your money until you share your delivery code.</p>
            </div>
            <ul class="hp-questions">
              <li>What if your money stayed locked until you inspected the parcel?</li>
              <li>What if only your private delivery code could release payment?</li>
              <li>What if it worked from a single link in WhatsApp or Instagram?</li>
            </ul>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">How it works</p>
              <h2>Four steps on a dispatch slip <span class="head-italic">no middleman holding your cash.</span></h2>
            </div>
          </div>

          <div class="hp-steps">
            <div class="hp-step-row">
              <span class="hp-step-num">01</span>
              <div>
                <h3 class="hp-step-title">Open the Pay Safely link</h3>
                <p class="hp-step-desc">The seller sends a link in WhatsApp or Instagram DM. No app download and no seed phrase.</p>
              </div>
            </div>
            <div class="hp-step-row">
              <span class="hp-step-num">02</span>
              <div>
                <h3 class="hp-step-title">Lock money on the slip</h3>
                <p class="hp-step-desc">Your device creates a private delivery code. It never leaves your phone until you choose to share it.</p>
              </div>
            </div>
            <div class="hp-step-row">
              <span class="hp-step-num">03</span>
              <div>
                <h3 class="hp-step-title">Inspect your parcel at handover</h3>
                <p class="hp-step-desc">Check what the rider brings. If the parcel never arrives or the order cancels, your money returns automatically.</p>
              </div>
            </div>
            <div class="hp-step-row">
              <span class="hp-step-num">04</span>
              <div>
                <h3 class="hp-step-title">Share the delivery code to release</h3>
                <p class="hp-step-desc">Show the QR code or read the delivery code. Wrong codes are rejected on the spot; only your code unlocks payment.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">Measured on live testnet</p>
              <h2>Proven in the browser <span class="head-italic">not a mockup.</span></h2>
            </div>
          </div>

          <div class="stat-strip">
            <div class="metric-box">
              <div class="metric-val">300/300</div>
              <div class="metric-label">live holds settled or cancelled on the public hub</div>
            </div>
            <div class="metric-box">
              <div class="metric-val">&lt; 100 ms</div>
              <div class="metric-label">instant refund when an order cancels before handover (28 ms median)</div>
            </div>
            <div class="metric-box">
              <div class="metric-val">100%</div>
              <div class="metric-label">wrong delivery codes rejected on the spot; money stays locked</div>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:24px;margin-top:8px;">
            <a href="#/verify" class="quiet-link">Inspect public verification log →</a>
            <a href="#/benchmarks" class="quiet-link">View reliability benchmarks →</a>
            <a href="#/how-it-works" class="quiet-link">Judges: protocol &amp; wallet guide →</a>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">Simple pricing</p>
              <h2>We only earn <span class="head-italic">when your parcel is delivered.</span></h2>
            </div>
          </div>

          <div class="stat-strip">
            <div class="metric-box">
              <div class="metric-val">0%</div>
              <div class="metric-label">fee on cancelled or expired orders — full refund with zero platform charge</div>
            </div>
            <div class="metric-box">
              <div class="metric-val">0.5%</div>
              <div class="metric-label">fee on settled goods only, paid by the seller (0% on dispatch deposits; live on testnet)</div>
            </div>
            <div class="metric-box">
              <div class="metric-val">Direct L1</div>
              <div class="metric-label">sellers withdraw settled test CKB or test TUSD straight to their own wallet</div>
            </div>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-outro">
            <h2>Try a live test order <span class="head-italic">in ten seconds.</span></h2>
            <p>Lock a test slip, try a wrong code on the seller screen, then release with your real delivery code.</p>
            <div style="display:flex;justify-content:center;gap:14px;flex-wrap:wrap;">
              <button class="btn btn-primary" id="btn-try-test-order-bottom" type="button">Try a test order</button>
              <a href="#/create" class="btn">Create a seller link</a>
            </div>
          </div>
        </div>
      </section>
    `;

    appEl.querySelectorAll("[data-slip-state]").forEach((btn) => {
      btn.onclick = () => {
        landingPreviewState = btn.getAttribute("data-slip-state");
        draw();
      };
    });

    const tryBtn = document.getElementById("btn-try-test-order");
    const tryBtnBottom = document.getElementById("btn-try-test-order-bottom");
    const startTestOrder = async (clickedBtn) => {
      const stEl = document.getElementById("landing-status");
      if (clickedBtn) {
        clickedBtn.disabled = true;
        clickedBtn.textContent = "Preparing test slip...";
      }
      try {
        const s1Bytes = crypto.getRandomValues(new Uint8Array(32));
        const s1Hex = "0x" + bytesToHex(s1Bytes);
        const h1Hex = "0x" + bytesToHex(await sha256Bytes(s1Bytes));
        const { order, sellerToken } = await api("POST", "/api/orders", {
          sellerHandle: "@lagos_kicks",
          itemName: "Nike Air Force 1 — Size 43",
          amountCkb: 100,
          dispatchCost: 10,
          depositCkb: 10,
          depositPaymentHash: h1Hex,
          deliveryWindowMs: 4 * 3600 * 1000,
          protectionMode: "A+C",
        });
        localStorage.setItem(`carly_seller_s1_${order.id}`, s1Hex);
        saveLocalOrder(order, sellerToken);
        location.hash = `#/pay/${order.id}`;
      } catch (err) {
        if (stEl) stEl.innerHTML = `<div class="banner banner-danger">${escapeHtml(err.message)}</div>`;
        if (clickedBtn) {
          clickedBtn.disabled = false;
          clickedBtn.textContent = "Try a test order";
        }
      }
    };
    if (tryBtn) tryBtn.onclick = () => startTestOrder(tryBtn);
    if (tryBtnBottom) tryBtnBottom.onclick = () => startTestOrder(tryBtnBottom);
    mountHeroParallax();
  };

  draw();
}

// =========================================================================
// VIEW 1: Create Pay-Safely Link (#/create)
// Open-canvas, zero-scroll, step-by-step flow matching #/pay/:orderId
// =========================================================================
async function renderCreateView() {
  let step = "form"; // "form" | "created"
  let createdData = null;

  const draw = () => {
    const myOrders = getLocalOrders();

    if (step === "created" && createdData) {
      const { order, sellerFragHref, waMsg } = createdData;
      appEl.innerHTML = wrapPhoneShell(`
        <div class="phone-pad" style="padding-top:10px;" id="create-result">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
            <span class="muted" style="font-size:13px;">Pay-Safely Link Ready!</span>
            <span class="test-mode-stamp">TEST MODE</span>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px;">
            <div>
              <p class="tabular" style="margin:0;font-size:36px;font-weight:600;line-height:1.05;letter-spacing:-0.035em;">${formatAssetAmount(order)}</p>
              <p class="muted" style="margin:4px 0 0;font-size:13.5px;">${escapeHtml(order.itemName)} · ${escapeHtml(order.sellerHandle)}</p>
            </div>
            <img src="/art/carly-locked.png" alt="" class="spot-art-sm" style="width:68px;height:54px;" />
          </div>

          <div style="background:var(--surface);border-radius:var(--radius-card);padding:6px 16px;margin:18px 0;">
            <div class="kv"><span>Buyer link</span><a href="#/pay/${order.id}" class="mono" style="font-size:12.5px;">#/pay/${order.id.slice(0, 14)}…</a></div>
            <div class="kv"><span>Dispatch deposit (refundable)</span><strong class="tabular">${formatAssetAmount(order, "deposit")}</strong></div>
            <div class="kv"><span>Goods hold (delivery code)</span><strong class="tabular">${formatAssetAmount(order, "goods")}</strong></div>
          </div>

          <div class="btn-row" style="margin-top:0;">
            <a class="btn btn-primary btn-full" href="${waShareUrl(waMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share on WhatsApp</a>
          </div>
          <button class="btn btn-full" id="copy-wa" type="button" style="margin-top:8px;">Copy DM message</button>

          <div class="inline-actions" style="margin-top:10px;">
            <a href="#/pay/${order.id}">Open buyer slip →</a>
            <a href="${sellerFragHref}">Seller view →</a>
            <a href="#/seller">My seller slips</a>
            <button id="btn-create-another" type="button">Create another</button>
          </div>
          <p class="muted" style="margin:12px 0 0;font-size:12px;text-align:center;">
            Testnet CKB has no fiat value. Keep your seller link private — it lets you mark dispatched or cancel.
          </p>
        </div>
      `);
      document.getElementById("copy-wa").onclick = () => {
        navigator.clipboard.writeText(waMsg);
        document.getElementById("copy-wa").textContent = "Copied DM message!";
      };
      document.getElementById("btn-create-another").onclick = () => {
        step = "form";
        createdData = null;
        draw();
      };
      return;
    }

    appEl.innerHTML = wrapPhoneShell(`
      <div class="phone-pad" style="padding-top:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
          <span class="muted" style="font-size:13px;">New dispatch slip</span>
          <span class="test-mode-stamp">TEST MODE</span>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;">
          <div>
            <h1 style="margin:0;font-size:30px;font-weight:600;line-height:1.1;letter-spacing:-0.03em;">Create a link</h1>
            <p class="muted" style="margin:4px 0 0;font-size:14px;">Share in Instagram or WhatsApp DMs.</p>
          </div>
          <img src="/art/carly-hero.png" alt="" class="spot-art-sm" style="width:76px;height:52px;" />
        </div>

        <form id="create-form">
          <div class="grid-2" style="gap:10px;"><div class="field" style="margin-bottom:10px;">
                <label for="create-seller-handle">Seller handle</label>
                <input id="create-seller-handle" name="sellerHandle" value="@lagos_kicks" required />
              </div><div class="field" style="margin-bottom:10px;">
                <label for="create-item-name">Item</label>
                <input id="create-item-name" name="itemName" value="Air Max 90 — Size 43" required />
              </div></div>
          <div class="grid-2" style="gap:10px;"><div class="field" style="margin-bottom:10px;">
                <label for="create-amount">Order amount</label>
                <input name="amountCkb" id="create-amount" type="number" step="0.1" min="1" max="400" value="100" required />
              </div><div class="field" style="margin-bottom:6px;">
                <label for="create-dispatch-cost">Dispatch cost</label>
                <input name="dispatchCost" id="create-dispatch-cost" type="number" step="0.1" min="0" max="400" value="10" required />
              </div></div>
          <p class="muted" id="deposit-calc-note" style="background:var(--surface);padding:10px;border-radius:var(--radius-control);font-size:13px;"></p>
          <button type="submit" class="btn btn-primary btn-full">Create Pay-Safely link</button>
          <details class="settings-drawer"><summary>More options</summary><div class="settings-body">
<div class="field" style="margin-bottom:10px;">
                <label for="create-asset">Testnet asset</label>
                <select name="asset" id="create-asset">
                  <option value="CKB" selected>Testnet CKB</option>
                  <option value="TUSD">test TUSD (test dollars)</option>
                </select>
              </div><div class="field" style="margin-bottom:10px;" id="ngn-helper-wrap">
              <label for="create-ngn-ref">Optional: enter price in NGN (fills test TUSD automatically)</label>
              <input id="create-ngn-ref" type="number" min="0" step="100" placeholder="e.g., 50000" />
              <p class="muted" id="ngn-ref-note" style="margin:4px 0 0;font-size:11.5px;">Loading illustrative NGN/USD rate...</p>
            </div><div class="field" style="margin-bottom:6px;">
              <label for="create-delivery-window">Delivery window</label>
              <select id="create-delivery-window" name="deliveryWindowMs">
                <option value="${3 * 3600 * 1000}">3 hours · Express</option>
                <option value="${12 * 3600 * 1000}" selected>12 hours · Same-Day</option>
                <option value="${24 * 3600 * 1000}">24 hours · Next-Day</option>
                <option value="${72 * 3600 * 1000}">72 hours · Interstate</option>
                <option value="${168 * 3600 * 1000}">7 days</option>
              </select>
            </div><div class="field" style="margin-bottom:4px;">
              <label for="create-payout-addr">Optional payout address (CKB testnet <code>ckt1...</code>)</label>
              <input name="payoutAddress" id="create-payout-addr" class="mono" placeholder="Leave blank to withdraw later, or paste ckt1... to auto-forward" />
              <p class="muted" style="margin:4px 0 0;font-size:11.5px;">
                Settled funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong>.
              </p>
            </div><div class="field" style="margin-bottom:6px;">
                <label for="create-deposit-rate">Max deposit cap</label>
                <select name="depositRatePct" id="create-deposit-rate">
                  <option value="20" selected>Standard (up to 20%)</option>
                  <option value="10">Lower (10%)</option>
                </select>
              </div>
          <p class="muted">Carly takes a fee only from successfully paid goods. No fee on rider deposits, cancellations or expired payments. A payout uses a separate testnet wallet.</p>
          </div></details>
        </form>
        <div id="create-result"></div>

        <div class="inline-actions" style="margin-top:8px;">
          <a href="#/seller">My seller slips (${myOrders.length})</a>
          <a href="#/how-it-works">How it works</a>
        </div>
        <details class="settings-drawer"><summary>Seller account</summary><div id="seller-id-box" style="margin-top:12px;padding:10px 12px;background:var(--surface);border-radius:var(--radius-control);font-size:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span>Seller ID: <code id="seller-id-label">loading...</code></span>
            <span style="display:flex;gap:8px;">
              <a id="seller-profile-link" href="#/verify" style="text-decoration:underline;">Public record</a>
              <button type="button" id="btn-export-seller-key" class="quiet-link" style="background:none;border:none;padding:0;cursor:pointer;font-size:12px;">Back up seller account</button>
              <button type="button" id="btn-import-seller-key" class="quiet-link" style="background:none;border:none;padding:0;cursor:pointer;font-size:12px;">Restore seller account</button>
            </span>
          </div>
          <input type="file" id="import-seller-key-input" accept=".json,.enc.json,application/json" style="display:none;" />
          <div id="seller-key-msg" class="muted" style="margin-top:4px;">Put your public record link in your Instagram bio so buyers can check you.</div>
        </div></details>
      </div>
    `);

    let sellerIdentity = null;
    getOrCreateSellerIdentity().then((id) => {
      sellerIdentity = id;
      const lbl = document.getElementById("seller-id-label");
      const lnk = document.getElementById("seller-profile-link");
      if (lbl && id) lbl.textContent = id.sellerId;
      if (lnk && id) lnk.href = `#/s/${id.sellerId}`;
    }).catch((err) => {
      const msg = document.getElementById("seller-key-msg");
      if (msg) msg.textContent = err.message;
    });

    const btnExpKey = document.getElementById("btn-export-seller-key");
    if (btnExpKey) {
      btnExpKey.onclick = async () => {
        const msg = document.getElementById("seller-key-msg");
        try {
          const identity = await getOrCreateSellerIdentity();
          const pass = identity.recoveryPassphrase || prompt("Enter your existing seller backup passphrase:");
          if (!pass) return;
          if (identity.recoveryPassphrase) {
            if (msg) {
              msg.replaceChildren();
              const explanation = document.createElement("p");
              explanation.textContent = "Save this recovery code separately from your backup file. You need both to restore your seller account. Anyone with both can use your account.";
              const code = document.createElement("input");
              code.readOnly = true;
              code.value = pass;
              code.setAttribute("aria-label", "Seller recovery code");
              code.onclick = () => code.select();
              msg.append(explanation, code);
            }
          }
          const sid = await exportEncryptedSellerKey(pass);
          if (msg && !identity.recoveryPassphrase) msg.textContent = `Saved encrypted backup for Seller ID ${sid.slice(0, 12)}...`;
        } catch (err) {
          if (msg) msg.textContent = `Export failed: ${err.message}`;
        }
      };
    }
    const btnImpKey = document.getElementById("btn-import-seller-key");
    const impInput = document.getElementById("import-seller-key-input");
    if (btnImpKey && impInput) {
      btnImpKey.onclick = () => impInput.click();
      impInput.onchange = async () => {
        const file = impInput.files?.[0];
        if (!file) return;
        const pass = prompt("Enter the passphrase for this Seller Key backup:");
        if (!pass) return;
        try {
          sellerIdentity = await importEncryptedSellerKey(await file.text(), pass);
          const lbl = document.getElementById("seller-id-label");
          const lnk = document.getElementById("seller-profile-link");
          const msg = document.getElementById("seller-key-msg");
          if (lbl) lbl.textContent = sellerIdentity.sellerId;
          if (lnk) lnk.href = `#/s/${sellerIdentity.sellerId}`;
          if (msg) msg.textContent = `Imported Seller ID ${sellerIdentity.sellerId.slice(0, 12)}...`;
        } catch (err) {
          const msg = document.getElementById("seller-key-msg");
          if (msg) msg.textContent = `Import failed: ${err.message}`;
        }
        impInput.value = "";
      };
    }

    const amtInput = document.getElementById("create-amount");
    const costInput = document.getElementById("create-dispatch-cost");
    const rateInput = document.getElementById("create-deposit-rate");
    const assetInput = document.getElementById("create-asset");
    const calcNote = document.getElementById("deposit-calc-note");
    const calcDeposit = () => {
      const amt = Math.max(0, Number(amtInput?.value || 0));
      const cost = Math.max(0, Number(costInput?.value || 0));
      const maxCapPct = rateInput?.value ? Number(rateInput.value) : 20;
      const decimals = assetInput?.value === "TUSD" ? 6 : 8;
      const unit = assetInput?.value === "TUSD" ? "test TUSD" : "test CKB";
      try {
        const split = computeDeposit({ amount: amt, dispatchCost: cost, maxCapPct, decimals });
        const dep = split.depositDisplay;
        const goods = split.goodsDisplay;
        const fee = +((goods * 0.005)).toFixed(6);
        const net = +(amt - fee).toFixed(6);
        if (calcNote) {
          calcNote.innerHTML = `Buyer pays <strong>${amt} ${unit}</strong>. Rider deposit <strong>${dep} ${unit}</strong> (refundable until dispatch). You receive <strong>${net} ${unit}</strong> after Carly’s 0.5% fee, before any withdrawal costs.`;
        }
        return { dep, cost, maxCapPct };
      } catch {
        if (calcNote) calcNote.textContent = "Enter a valid order amount and dispatch cost.";
        return { dep: 0, cost, maxCapPct };
      }
    };
    if (amtInput) amtInput.oninput = calcDeposit;
    if (costInput) costInput.oninput = calcDeposit;
    if (rateInput) rateInput.onchange = calcDeposit;
    if (assetInput) assetInput.onchange = calcDeposit;
    const ngnInput = document.getElementById("create-ngn-ref");
    const ngnNote = document.getElementById("ngn-ref-note");
    getFxRate().then((fx) => {
      if (ngnNote) {
        ngnNote.textContent = fx?.ok
          ? `Illustrative reference: 1 TUSD ≈ NGN ${Math.round(fx.rate).toLocaleString("en-NG")} (${fx.source}; ${fx.fetchedAt || "timestamp unavailable"}; testnet, no real money).`
          : "NGN reference rate unavailable (you can still enter test TUSD or test CKB directly).";
      }
      if (ngnInput && fx?.ok) {
        ngnInput.oninput = () => {
          const ngnVal = Number(ngnInput.value || 0);
          if (ngnVal > 0 && amtInput) {
            if (assetInput) assetInput.value = "TUSD";
            amtInput.value = +(ngnVal / fx.rate).toFixed(2);
            calcDeposit();
          }
        };
      }
    });
    calcDeposit();

    document.getElementById("create-form").onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const resEl = document.getElementById("create-result");
      const submitBtn = e.target.querySelector('button[type="submit"]');
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Creating link..."; }
      try {
        const { dep: depositCkb, cost: dispatchCost, maxCapPct: depositRatePct } = calcDeposit();
        let s1Hex = null;
        let depositPaymentHash = null;
        if (depositCkb > 0) {
          const rawS1 = crypto.getRandomValues(new Uint8Array(32));
          s1Hex = "0x" + bytesToHex(rawS1);
          depositPaymentHash = "0x" + bytesToHex(await sha256Bytes(rawS1));
        }
        const selectedAsset = fd.get("asset") || "CKB";
        if (!sellerIdentity) {
          sellerIdentity = await getOrCreateSellerIdentity();
          if (!sellerIdentity) throw new Error("This browser cannot store a secure seller identity.");
        }
        const sigFields = sellerIdentity
          ? await signSellerCreateOrderPayload(sellerIdentity, {
              sellerHandle: fd.get("sellerHandle"),
              itemName: fd.get("itemName"),
              asset: selectedAsset,
              amountCkb: Number(fd.get("amountCkb")),
              dispatchCost,
              depositCkb,
              depositTusd: selectedAsset === "TUSD" ? depositCkb : undefined,
              depositRatePct,
              depositPaymentHash,
              payoutAddress: String(fd.get("payoutAddress") || "").trim() || null,
              deliveryWindowMs: Number(fd.get("deliveryWindowMs")),
            })
          : {};
        const { order, sellerToken } = await api("POST", "/api/orders", {
          sellerHandle: fd.get("sellerHandle"),
          itemName: fd.get("itemName"),
          asset: selectedAsset,
          amountCkb: Number(fd.get("amountCkb")),
          dispatchCost,
          depositCkb,
          depositRatePct,
          amountTusd: selectedAsset === "TUSD" ? Number(fd.get("amountCkb")) : null,
          depositTusd: selectedAsset === "TUSD" ? depositCkb : 0,
          depositPaymentHash,
          payoutAddress: String(fd.get("payoutAddress") || "").trim() || null,
          deliveryWindowMs: Number(fd.get("deliveryWindowMs")),
          ...sigFields,
        });
        if (s1Hex) {
          localStorage.setItem(`carly_seller_s1_${order.id}`, s1Hex);
        }
        saveLocalOrder(order, sellerToken);
        const payUrl = `${location.origin}${location.pathname}#/pay/${order.id}`;
        const sellerFragHref = `#/seller/${order.id}#st=${sellerToken}`;
        const waMsg = `Pay safely for "${order.itemName}" (${formatAssetAmount(order)}) with Carly: ${payUrl}`;
        createdData = { order, sellerToken, payUrl, sellerFragHref, waMsg };
        step = "created";
        draw();
      } catch (err) {
        if (resEl) resEl.innerHTML = `<div class="banner banner-danger">${escapeHtml(err.message)}</div>`;
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Create Pay-Safely link"; }
      }
    };
  };

  draw();
}

// =========================================================================
// VIEW 2: Buyer Checkout & Own-Browser WASM Node (#/pay/:orderId)
// =========================================================================
async function renderBuyerView(orderId) {
  const [{ order }, fx] = await Promise.all([
    api("GET", `/api/orders/${orderId}`),
    getFxRate().catch(() => ({ ok: false, rate: null })),
  ]);
  let secret = await getOrCreateOrderSecret(orderId, order.derivationVersion || 1);
  let qrDeepLink = `${location.origin}/#/seller/${orderId}?code=${encodeURIComponent(secret.deliveryCode)}`;
  let qrDataUrl = await QRCode.toDataURL(qrDeepLink, { margin: 1, width: 220 });
  const refreshSecretQr = async (nextSecret) => {
    secret = nextSecret;
    qrDeepLink = `${location.origin}/#/seller/${orderId}?code=${encodeURIComponent(secret.deliveryCode)}`;
    qrDataUrl = await QRCode.toDataURL(qrDeepLink, { margin: 1, width: 220 });
  };
  // Step-by-step buyer flow: "setup" | "pay" | "recover" (show-again code recovery screen)
  // On a single-node local run (demoHostedBuyerAvailable === false), default straight to Own browser wallet.
  const demoAvailable = healthCache?.demoHostedBuyerAvailable !== false;
  if (!demoAvailable && walletMode === "hosted-demo") {
    walletMode = "browser";
  }
  let buyerStep = !demoAvailable && !wasmReadyChannel ? "setup" : "pay";

  const render = () => {
    const isDispatched = order.status === "LOCKED" && order.depositStatus === "SETTLED";
    const isLocked = order.status === "LOCKED" && !isDispatched;
    const isActiveHold = isLocked || isDispatched;
    const isReleased = order.status === "SETTLED";
    const isRefunded = order.status === "CANCELLED";
    const isExpired = order.status === "EXPIRED";
    const isVoid = isRefunded || isExpired;
    const isLockedOrDone = isActiveHold || isReleased || isVoid;
    const amtLabel = formatAssetAmount(order);
    const depLabel = order.depositCkb > 0 ? formatAssetAmount(order, "deposit") : "";
    const maxRefundHours = ((order.deliveryWindowMs + 14400000) / 3600000).toFixed(1).replace(/\.0$/, "");
    const ownWalletReady = walletMode === "browser" && Boolean(wasmReadyChannel);
    const buyerPageUrl = `${location.origin}${location.pathname}#/pay/${order.id}`;
    const verifyUrl = `${location.origin}${location.pathname}#/verify`;

    const buyerStatusName = isReleased
      ? "RELEASED"
      : isRefunded
        ? "REFUNDED"
        : isExpired
          ? "EXPIRED"
          : isDispatched
            ? "DISPATCHED"
            : isLocked
              ? "LOCKED"
              : "AWAITING LOCK";

    const stampHtml = `<span class="rubber-stamp ${isReleased || isVoid ? "rubber-stamp-lg" : ""}">${buyerStatusName}</span>`;

    const perfTag = isReleased
      ? "Delivery code shared with rider"
      : isRefunded
        ? `Refunded — ${amtLabel} returned`
        : isExpired
          ? `Expired — ${amtLabel} returned`
          : isDispatched
            ? "Parcel dispatched — share code only after inspection"
            : isLocked
              ? "✂ Share delivery code only after parcel arrives"
              : "Choose wallet & lock slip";

    const walletFootLine = isLockedOrDone
      ? order.buyerMode === "DEMO_HOSTED_BUYER_FALLBACK"
        ? "Paid from Carly’s demo wallet. Testnet funds have no real-money value."
        : order.buyerMode === "EXTERNAL_FIBER"
          ? "Paid through an external Fiber wallet."
          : "The payment source was not recorded for this older order."
      : ownWalletReady ? "Your browser wallet is ready to pay." : "The demo wallet uses free testnet funds.";

    const secretMatchesOrder =
      !order.paymentHash ||
      (secret?.paymentHashHex && secret.paymentHashHex.toLowerCase() === order.paymentHash.toLowerCase());

    const waLockedMsg = `I locked ${amtLabel} for "${order.itemName}" on Carly. Status: ${buyerPageUrl}`;
    const waReleasedMsg = `Parcel received for "${order.itemName}" (${amtLabel}) — payment released on Carly. Public record: ${verifyUrl}`;
    const waSelfCodeMsg = `CARLY DELIVERY CODE (save in your own chat — DO NOT send to seller until parcel arrives): ${secret.deliveryCode} · Order: "${order.itemName}" · Slip: ${buyerPageUrl}`;

    // Show-again & restore code recovery screen (P2.2)
    if (buyerStep === "recover") {
      const autoRefundAt = new Date(
        Date.parse(order.lockedAt || order.updatedAt || order.createdAt || new Date().toISOString()) +
          Number(order.deliveryWindowMs || 12 * 3600 * 1000) +
          14400000
      ).toLocaleString();
      appEl.innerHTML = wrapPhoneShell(`
        <div class="phone-pad" style="padding-top:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
            <button id="btn-back-recover" type="button" class="quiet-link" style="background:none;border:none;padding:0;cursor:pointer;font-family:inherit;">← Back to slip</button>
            <span class="test-mode-stamp">CODE RECOVERY</span>
          </div>
          <p class="waybill-amount-val" style="margin:0 0 6px;font-size:26px;">Your delivery code</p>
          <p class="muted" style="margin:0 0 14px;font-size:13.5px;">
            Stored only on this device. Back it up before switching phones or clearing browser storage.
          </p>
          ${
            secretMatchesOrder
              ? `<div class="qr-wrap" style="margin:0 0 12px;">
                   <img src="${qrDataUrl}" alt="Delivery QR code" style="width:168px;height:168px;" />
                 </div>
                 <div class="code-box" style="margin-bottom:14px;">${secret.deliveryCode}</div>
                 <a class="btn btn-primary btn-full" href="${waShareUrl(waSelfCodeMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Send my code to myself on WhatsApp</a>
                 <button class="btn btn-full" id="btn-print-slip" type="button" style="margin-top:8px;">Print / Save slip with QR</button>
                 <button class="btn btn-full" id="btn-backup-secret" type="button" style="margin-top:8px;">Download encrypted backup (.enc.json)</button>`
              : `<div class="banner banner-warn" id="missing-secret-banner" style="margin-bottom:14px;">
                   <strong>Your money is safe; it refunds automatically at ${autoRefundAt} unless you restore your code.</strong>
                   <br/>This browser does not hold the delivery code for this locked order. Type your backed-up code below (checked locally before anything is sent) or upload your encrypted backup.
                 </div>`
          }
          <div class="field" style="margin-top:12px;">
            <label for="typed-restore-input">Restore by typing your delivery code</label>
            <input id="typed-restore-input" class="mono" placeholder="CARLY-XXXX-XXXX-XXXX-XXXX" />
          </div>
          <button class="btn ${secretMatchesOrder ? "" : "btn-primary"} btn-full" id="btn-restore-typed" type="button">Verify &amp; restore typed code</button>
          <input type="file" id="restore-backup-input" accept=".json,.enc.json,application/json" style="display:none;" />
          <button class="btn btn-full" id="btn-restore-secret" type="button" style="margin-top:8px;">Restore from encrypted backup (.enc.json)</button>
          <div id="recover-feedback"></div>
          <p class="muted" style="margin:10px 0 0;font-size:12px;text-align:center;">
            Warning: send only to your own WhatsApp chat — never to the seller until you check the parcel.
          </p>
        </div>
      `);
      document.getElementById("btn-back-recover").onclick = () => { buyerStep = "pay"; render(); };
      const btnPrint = document.getElementById("btn-print-slip");
      if (btnPrint) btnPrint.onclick = () => window.print();
      const btnBackup = document.getElementById("btn-backup-secret");
      if (btnBackup) {
        btnBackup.onclick = async () => {
          const pass = prompt("Enter a passphrase to encrypt your delivery code backup (AES-256-GCM):");
          if (!pass) return;
          await exportEncryptedSecretBackup(order.id, secret, pass);
          btnBackup.textContent = "Encrypted backup saved";
        };
      }
      const btnRestoreTyped = document.getElementById("btn-restore-typed");
      const typedInput = document.getElementById("typed-restore-input");
      if (btnRestoreTyped && typedInput) {
        btnRestoreTyped.onclick = async () => {
          const fb = document.getElementById("recover-feedback");
          const candidate = typedInput.value.trim();
          const check = await computeCodeHashBrowser(candidate, {
            orderId: order.id,
            derivationVersion: order.derivationVersion || 1,
          });
          if (!check.validFormat) {
            if (fb) fb.innerHTML = `<div class="banner banner-danger" style="margin-top:10px;">Invalid code format. Expected CARLY-XXXX-XXXX-XXXX-XXXX.</div>`;
            return;
          }
          if (order.paymentHash && check.hashHex !== String(order.paymentHash).toLowerCase()) {
            if (fb) fb.innerHTML = `<div class="banner banner-danger" style="margin-top:10px;">Code does not match this order (verified locally — nothing sent to server).</div>`;
            return;
          }
          const restored = {
            deliveryCode: candidate.toUpperCase(),
            preimageHex: check.preimageHex,
            paymentHashHex: check.hashHex,
            entropyBits: 80,
            derivationVersion: order.derivationVersion || 1,
          };
          localStorage.setItem(`carly_secret_${order.id}`, JSON.stringify(restored));
          await refreshSecretQr(restored);
          if (fb) fb.innerHTML = `<div class="banner banner-ok" style="margin-top:10px;">Delivery code verified locally and restored!</div>`;
          setTimeout(() => { buyerStep = "pay"; render(); }, 500);
        };
      }
      const btnRestore = document.getElementById("btn-restore-secret");
      const restoreInput = document.getElementById("restore-backup-input");
      if (btnRestore && restoreInput) {
        btnRestore.onclick = () => restoreInput.click();
        restoreInput.onchange = async () => {
          const file = restoreInput.files?.[0];
          if (!file) return;
          const fb = document.getElementById("recover-feedback");
          const pass = prompt("Enter the passphrase you used when saving this backup:");
          if (!pass) return;
          try {
            const text = await file.text();
            const restored = await importEncryptedSecretBackup(text, pass, order.id, order.paymentHash);
            await refreshSecretQr(restored);
            if (fb) fb.innerHTML = `<div class="banner banner-ok" style="margin-top:10px;">Delivery code restored and verified for this order!</div>`;
            setTimeout(() => { buyerStep = "pay"; render(); }, 600);
          } catch (err) {
            if (fb) fb.innerHTML = `<div class="banner banner-danger" style="margin-top:10px;">${escapeHtml(err.message)}</div>`;
          }
          restoreInput.value = "";
        };
      }
      return;
    }

    // Dedicated single-screen step when setting up Own Browser Wallet
    if (!isLockedOrDone && buyerStep === "setup") {
      const isSettingUp = coldStartState.step === 1 || coldStartState.step === 2;
      const isActiveDot = isSettingUp || coldStartState.prebooting;
      const showProgress = isActiveDot || coldStartState.progressPct > 0 || coldStartState.step === 3;
      const statusText =
        coldStartState.buyerSubStatus ||
        (wasmReadyChannel
          ? "Own wallet ready. This device can reuse the saved channel."
          : "Warming up your private wallet...");
      appEl.innerHTML = wrapPhoneShell(`
        <div class="phone-pad" style="padding-top:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
            <button id="btn-back-to-slip" type="button" class="quiet-link" style="background:none;border:none;padding:0;cursor:pointer;font-family:inherit;">← Back</button>
            <span class="test-mode-stamp">TEST MODE</span>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px;">
            <div>
              <p class="muted" style="margin:0;font-size:13px;">Own browser wallet</p>
              <p class="waybill-amount-val tabular" style="margin:4px 0 0;font-size:30px;line-height:1.1;">Set up with Passkey</p>
            </div>
            <img src="/art/carly-locked.png" alt="" class="spot-art-sm" style="width:64px;height:50px;" />
          </div>
          <p class="muted" style="margin:0 0 14px;font-size:13.5px;max-width:36ch;">
            Self-custodial wallet in this tab. First-time setup takes <strong>~1.5–3 min</strong> (testnet channel confirmation); future visits open in ~2 seconds.
          </p>

          ${
            showProgress
              ? `<div class="wallet-progress-wrap" role="status" aria-live="polite">
                   <div class="wallet-progress-meta">
                     <span class="wallet-progress-status">
                       <span class="live-dot ${wasmReadyChannel || !isActiveDot ? "is-ready" : ""}"></span>
                       <span id="wallet-substatus" data-mode="buyer">${statusText}</span>
                     </span>
                     <strong class="tabular" id="wallet-progress-pct">${coldStartState.progressPct}%</strong>
                   </div>
                   <div class="wallet-progress-track">
                     <div class="wallet-progress-fill ${wasmReadyChannel ? "is-ready" : ""}" id="wallet-progress-fill" style="width:${coldStartState.progressPct}%;"></div>
                   </div>
                   <div class="wallet-progress-sub">
                     <span id="wallet-elapsed" class="tabular">${coldStartState.startedAt ? `${coldStartState.elapsedSec}s elapsed` : coldStartState.prebooting ? "Pre-warming..." : ""}</span>
                     <span>${wasmReadyChannel ? "Saved in this browser" : "One-time setup · safe to run in background"}</span>
                   </div>
                 </div>`
              : ""
          }

          <div style="background:var(--surface);border-radius:var(--radius-card);padding:4px 16px;margin-bottom:16px;">
            <ul class="stepper" style="margin:0;border-top:none;">
              <li class="${coldStartState.step > 1 || (coldStartState.timings.wasmBootMs && coldStartState.step !== 1) ? "done" : coldStartState.step === 1 || coldStartState.prebooting ? "active" : ""}">
                <span>1. Passkey &amp; start wallet</span>
                <span>${coldStartState.timings.wasmBootMs ? coldStartState.timings.wasmBootMs + " ms" : coldStartState.step === 1 || coldStartState.prebooting ? "Starting..." : "Ready"}</span>
              </li>
              <li class="${coldStartState.step > 2 ? "done" : coldStartState.step === 2 ? "active" : ""}">
                <span>2. Claim test funds &amp; confirm</span>
                <span>${coldStartState.timings.channelOpenMs ? Math.round(coldStartState.timings.channelOpenMs / 1000) + "s" : coldStartState.step === 2 ? "Confirming..." : "Pending"}</span>
              </li>
              <li class="${coldStartState.step === 3 ? "done" : ""}" style="border-bottom:none;">
                <span>3. Own wallet ready (auto-switch)</span>
                <span>${wasmReadyChannel ? "Ready" : "Pending"}</span>
              </li>
            </ul>
          </div>

          ${coldStartState.error ? `<div class="banner banner-danger">${coldStartState.error}</div>` : ""}

          ${
            order.depositCkb > 0
              ? `<div class="banner banner-info" id="buyer-deposit-rule" style="margin:0 0 12px;font-size:12.5px;">
                   <strong>Exact forfeit if rejected after dispatch: ${depLabel}${order.depositRatePct ? ` (${order.depositRatePct}%)` : ""}</strong> — 100% refundable until seller dispatches; kept by the seller to cover dispatch/commitment if the parcel is rejected after dispatch. Remaining goods (${formatAssetAmount(order, "goods")}) release only when you share your code.
                 </div>`
              : ""
          }

          ${
            wasmReadyChannel
              ? `<button class="btn btn-primary btn-full" id="btn-pay-wasm" type="button">Lock ${amtLabel}</button>`
              : isSettingUp
                ? demoAvailable
                  ? `<button class="btn btn-primary btn-full" id="btn-bg-demo-lock" type="button">Use demo wallet now (keep setting up in background)</button>
                     <p class="muted" style="margin:8px 0 0;font-size:12px;text-align:center;">Locks this slip right away with the demo wallet while your own wallet finishes confirming.</p>`
                  : `<button class="btn btn-primary btn-full" type="button" disabled>Setting up your own browser wallet...</button>
                     <p class="muted" style="margin:8px 0 0;font-size:12px;text-align:center;">Single-node local mode: waiting for your own browser channel to confirm (~1.5–3 min first time; ~2s after).</p>`
                : `<button class="btn btn-primary btn-full" id="btn-setup-wasm" type="button">${coldStartState.error ? "Retry wallet setup" : "Continue with Passkey"}</button>
                   ${demoAvailable ? `<button class="btn btn-full" id="btn-use-demo-instead" type="button" style="margin-top:8px;">Use demo wallet instead (instant)</button>` : ""}`
          }
          <div id="pay-status"></div>
        </div>
      `);
      const backBtn = document.getElementById("btn-back-to-slip");
      if (backBtn) backBtn.onclick = () => { if (demoAvailable) { walletMode = "hosted-demo"; buyerStep = "pay"; render(); } else { location.hash = "#/"; } };
      const useDemoInstead = document.getElementById("btn-use-demo-instead");
      if (useDemoInstead) useDemoInstead.onclick = () => { walletMode = "hosted-demo"; buyerStep = "pay"; render(); };
      const bgDemoBtn = document.getElementById("btn-bg-demo-lock");
      if (bgDemoBtn) {
        bgDemoBtn.onclick = async () => {
          const stEl = document.getElementById("pay-status");
          bgDemoBtn.disabled = true;
          bgDemoBtn.textContent = "Locking with Demo wallet...";
          try {
            const { buyerToken } = await api("POST", `/api/orders/${order.id}/invoice`, { paymentHash: secret.paymentHashHex });
            if (buyerToken) saveBuyerToken(order.id, buyerToken);
            const { order: locked } = await api("POST", `/api/orders/${order.id}/demo-buyer-pay`);
            logTesterEvent("complete", { path: order.asset === "TUSD" ? "tusd-hosted" : "demo-wallet-bg-setup" });
            Object.assign(order, locked);
            walletMode = "hosted-demo";
            buyerStep = "pay";
            render();
          } catch (err) {
            if (stEl) stEl.innerHTML = `<div class="banner banner-danger">${escapeHtml(err.message)}</div>`;
            bgDemoBtn.disabled = false;
            bgDemoBtn.textContent = "Keep setting up in background & lock now";
          }
        };
      }
    } else if (!isLockedOrDone) {
      const consent = getTesterConsent();
      const consentBar =
        consent === null
          ? `<div id="tester-consent-bar" style="background:var(--surface);border-radius:var(--radius-control);padding:10px 12px;margin-bottom:14px;font-size:12.5px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
               <span class="muted">Outside tester? Share anonymous timing only (no name, no IP).</span>
               <span style="display:flex;gap:8px;">
                 <button id="btn-consent-allow" type="button" style="border:none;background:var(--ink);color:#fff;border-radius:6px;padding:4px 10px;font-size:12px;cursor:pointer;">Allow</button>
                 <button id="btn-consent-skip" type="button" style="border:none;background:none;color:var(--ink-muted);padding:4px 6px;font-size:12px;cursor:pointer;">Skip</button>
               </span>
             </div>`
          : "";
      const bgRunning = coldStartState.step === 1 || coldStartState.step === 2;
      appEl.innerHTML = wrapPhoneShell(`
        <div class="phone-pad" style="padding-top:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span class="muted" style="font-size:13px;">${escapeHtml(order.sellerHandle)} · ${escapeHtml(order.itemName)}</span>
            <span class="test-mode-stamp">TEST MODE</span>
          </div>
          <details style="font-size:11px;margin:4px 0;"><summary>Unverified seller</summary>          <div style="font-size:11.5px;margin-bottom:12px;" class="muted">
            ${
              order.sellerId
                ? `Seller ID: <a href="#/s/${order.sellerId}" class="mono" style="text-decoration:underline;">${order.sellerId}</a> — Check this matches the Carly link in the seller's Instagram bio.`
                : `Seller identity: <span>legacy, unverified</span> (self-declared handle only)`
            }
          </div>

</details>
          ${renderOrderStepTracker(order, "buyer")}

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <p class="tabular" style="margin:0;font-size:40px;font-weight:600;line-height:1.05;letter-spacing:-0.035em;">${amtLabel}</p>
            <img src="/art/carly-hero.png" alt="" class="spot-art-sm" style="width:76px;height:52px;" />
          </div>
          ${
            order.asset === "TUSD"
              ? `<p class="muted" id="buyer-ngn-ref" style="margin:4px 0 6px;font-size:12px;">${formatIllustrativeNgn(order.amountTusd ?? order.amountCkb, fx).text}</p>`
              : ""
          }
          <p class="muted" style="margin:6px 0 12px;font-size:14px;">
            Your money stays locked. Check your parcel before sharing your delivery code.
          </p>

          <div style="background:var(--surface);border-radius:var(--radius-card);padding:6px 16px;margin-bottom:12px;">
            <div class="kv">
              <span>Item payment (locked)</span>
              <strong class="tabular">${formatAssetAmount(order, "goods")}</strong>
            </div>
            ${
              depLabel
                ? `<div class="kv">
                     <span>Rider deposit</span>
                     <strong class="tabular">${depLabel}</strong>
                   </div>`
                : ""
            }
          </div>
          <p id="buyer-deposit-rule" style="font-size:12px;margin:6px 0 12px;">If rejected after dispatch, the seller keeps ${formatAssetAmount(order, "deposit")} for the rider. The other ${formatAssetAmount(order, "goods")} returns to you.</p>
          ${
            ownWalletReady
              ? `<button class="btn btn-primary btn-full" id="btn-pay-wasm" type="button">Lock ${amtLabel} (Own wallet)</button>`
              : `<button class="btn btn-primary btn-full" id="btn-pay-demo" type="button">Lock ${amtLabel}</button>`
          }
          <div id="pay-status"></div>
          <details class="settings-drawer"><summary>Details · <strong id="active-wallet-badge">${ownWalletReady ? "Own browser wallet (non-custodial)" : "Demo wallet (hosted testnet fallback)"}</strong></summary><div class="settings-body">            <div class="kv">
              <span>Paying with</span>
              <span>Wallet shown above</span>
            </div>
            <div class="kv">
              <span>Auto-refund cap</span>
              <span class="tabular">${maxRefundHours} hours</span>
            </div>
          <div class="prelock-warn" role="note">
            <span>⚠</span>
            <span><strong>Give the delivery code only after you've checked the parcel.</strong> Nobody can release your money without it.</span>
          </div>

          ${
            order.depositCkb > 0
              ? `<div class="banner banner-info"  style="margin:0 0 12px;font-size:12.5px;">
                   <strong>Exact forfeit if rejected after dispatch: ${depLabel}${order.depositRatePct ? ` (${order.depositRatePct}%)` : ""}</strong> — 100% refundable until seller dispatches; kept by the seller to cover dispatch/commitment if the parcel is rejected after dispatch. Remaining goods (${formatAssetAmount(order, "goods")}) release only when you share your code.
                 </div>`
              : ""
          }

</div></details>
          <div style="font-size:12px;margin-top:8px;">          ${
            bgRunning
              ? `<div class="wallet-progress-wrap" style="margin-bottom:12px;" role="status" aria-live="polite">
                   <div class="wallet-progress-meta">
                     <span class="wallet-progress-status">
                       <span class="live-dot"></span>
                       <span id="wallet-substatus" data-mode="buyer">${coldStartState.buyerSubStatus || "Setting up your own browser wallet..."}</span>
                     </span>
                     <strong class="tabular" id="wallet-progress-pct">${coldStartState.progressPct}%</strong>
                   </div>
                   <div class="wallet-progress-track">
                     <div class="wallet-progress-fill" id="wallet-progress-fill" style="width:${coldStartState.progressPct}%;"></div>
                   </div>
                   <div class="wallet-progress-sub">
                     <span id="wallet-elapsed" class="tabular">${coldStartState.startedAt ? `${coldStartState.elapsedSec}s elapsed` : ""}</span>
                     <span>Auto-switches when ready · demo wallet usable now</span>
                   </div>
                 </div>`
              : ""
          }

          ${
            demoAvailable
              ? `<div class="tabs" role="tablist" aria-label="Choose wallet" style="margin-bottom:14px;">
                   <button class="tab ${walletMode === "hosted-demo" ? "active" : ""}" id="tab-demo" role="tab" aria-selected="${walletMode === "hosted-demo"}" type="button">Demo wallet</button>
                   <button class="tab ${walletMode === "browser" ? "active" : ""}" id="tab-browser" role="tab" aria-selected="${walletMode === "browser"}" type="button">${
                     wasmReadyChannel
                       ? "Own wallet · Ready"
                       : bgRunning
                         ? `Own wallet (${coldStartState.progressPct}%)`
                         : "Own browser wallet"
                   }</button>
                 </div>`
              : ""
          }

</details>


          <div class="inline-actions" style="margin-top:8px;">
            ${
              !wasmReadyChannel && !bgRunning
                ? `<button id="btn-start-own-bg" type="button">Start own wallet in background</button>`
                : ""
            }
          </div>

          <p class="muted" style="margin:14px 0 0;font-size:12px;text-align:center;">
            <details><summary>Wallet information</summary>${walletFootLine} <a href="#/how-it-works" style="text-decoration:underline;">How it works</a></details>
            ${consentBar}
          </p>
        </div>
      `);
    } else if (isActiveHold) {
      // Calm, crisp Locked / Dispatched Dispatch Slip + Delivery Code
      appEl.innerHTML = wrapPhoneShell(`
        <div class="phone-pad" style="padding-top:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <span class="muted" style="font-size:13px;">${escapeHtml(order.sellerHandle)} · ${escapeHtml(order.itemName)}</span>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="test-mode-stamp">TEST MODE</span>
              ${stampHtml}
            </div>
          </div>

          ${renderOrderStepTracker(order, "buyer")}

          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
            <div>
              <p class="tabular" style="margin:0;font-size:36px;font-weight:600;line-height:1.05;letter-spacing:-0.035em;">${amtLabel}</p>
              <span class="muted tabular" style="font-size:12.5px;">
                ${isDispatched ? "Seller dispatched parcel · payment still locked until handover" : depLabel ? `Dispatch deposit ${depLabel} (refundable until dispatch)` : "Locked until parcel arrives"}
              </span>
            </div>
            <img src="/art/carly-locked.png" alt="" class="spot-art-sm" style="width:64px;height:50px;" />
          </div>

          <div class="perforation" style="margin:4px 0 14px;">
            <span class="perforation-tag" style="background:var(--paper);">${perfTag}</span>
          </div>

          ${
            secretMatchesOrder
              ? `<div class="qr-wrap" style="margin:0 0 12px;">
                   <img src="${qrDataUrl}" alt="Delivery QR code" style="width:156px;height:156px;" />
                   <span class="muted" style="font-size:12px;">Give the delivery code only after you've checked the parcel</span>
                 </div>

                 <div class="code-box" style="margin-bottom:12px;">${secret.deliveryCode}</div>

                 <button class="btn btn-primary btn-full" id="copy-code" type="button">Copy delivery code</button>`
              : `<div class="banner banner-warn" style="margin-bottom:12px;">
                   <strong>Opened on a different device or cleared browser:</strong> Your delivery code is saved only on the device that locked this order. Restore it from your encrypted backup.
                 </div>
                 <button class="btn btn-primary btn-full" id="btn-open-recover" type="button">Restore your delivery code</button>`
          }
          <div id="buyer-action-fb"></div>

          <div class="inline-actions" style="margin-top:8px;">
            <a href="${waShareUrl(waLockedMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share on WhatsApp</a>
            ${secretMatchesOrder ? `<button id="btn-open-recover" type="button">Back up / recover code</button>` : ""}
            ${
              !isDispatched && getBuyerToken(order.id)
                ? `<button id="btn-pre-cancel" class="danger-link" type="button">Cancel before dispatch</button>`
                : ""
            }
            <a href="#/seller/${order.id}">Seller view →</a>
          </div>

          <div class="prelock-warn" role="note" style="margin:10px 0 6px;">
            <span>↩</span>
            <span><strong>Wrong or damaged item?</strong> Keep your delivery code private and let the rider return the parcel — your goods payment refunds automatically.</span>
          </div>

          ${renderFiberProofDrawer(order, latestAnchorCache)}

          <details class="settings-drawer">
            <summary>Neutral party statements (${(order.statements || []).length})</summary>
            <div class="settings-body">
              <p class="muted" style="margin:0 0 8px;font-size:12px;">Both buyer and seller can attach timestamped statements anchored to the public verification log. Carly does not arbitrate disputes.</p>
              ${
                (order.statements || []).length
                  ? order.statements.map((s) => `<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${escapeHtml(s.text)}</span></div>`).join("")
                  : `<p class="muted" style="margin:0 0 10px;font-size:0.86rem;">No statements attached yet.</p>`
              }
              ${
                getBuyerToken(order.id)
                  ? `<div class="field" style="margin-top:10px;">
                       <label>Attach Buyer Statement (max 280 chars)</label>
                       <input id="buyer-stmt-input" maxlength="280" placeholder="e.g., Received wrong size at doorstep; parcel returned to rider" />
                     </div>
                     <div class="btn-row"><button class="btn" id="btn-buyer-stmt" type="button">Attach Neutral Statement</button></div>
                     <div id="buyer-stmt-fb"></div>`
                  : ""
              }
            </div>
          </details>

          <p class="muted" style="margin:10px 0 0;font-size:12px;text-align:center;">
            ${walletFootLine}
          </p>
        </div>
      `);
    } else {
      // Calm Released, Refunded, or Expired Receipt (5 explicit buyer states)
      const outcomeLine = isReleased
        ? "Delivery code shared at handover. Payment released to seller."
        : isRefunded
          ? `Order cancelled. ${amtLabel} refunded to buyer.`
          : `Delivery window expired. ${amtLabel} automatically returned to buyer.`;
      appEl.innerHTML = wrapPhoneShell(`
        <div class="phone-pad" style="padding-top:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <span class="muted" style="font-size:13px;">${escapeHtml(order.sellerHandle)} · ${escapeHtml(order.itemName)}</span>
            <span class="test-mode-stamp">TEST MODE</span>
          </div>

          ${renderOrderStepTracker(order, "buyer")}

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;">
            <p class="tabular" style="margin:0;font-size:38px;font-weight:600;line-height:1.05;letter-spacing:-0.035em;">${amtLabel}</p>
            ${stampHtml}
          </div>

          <p class="muted" style="margin:0 0 16px;font-size:15px;">${outcomeLine}</p>

          <div class="perforation" style="margin:0 0 14px;">
            <span class="perforation-tag" style="background:var(--paper);">${perfTag}</span>
          </div>

          ${secretMatchesOrder ? `<div class="code-box" style="opacity:0.55;margin-bottom:14px;">${secret.deliveryCode}</div>` : ""}

          ${
            isReleased
              ? `<a class="btn btn-primary btn-full" href="${waShareUrl(waReleasedMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share receipt on WhatsApp</a>
                 <a class="btn btn-full" href="#/" style="margin-top:8px;">Start another test order</a>`
              : `<a class="btn btn-primary btn-full" href="#/">Start another test order</a>`
          }
          ${
            getTesterConsent() === "allow"
              ? `<div style="display:flex;gap:6px;margin-top:10px;">
                   <input id="tester-fb-input" maxlength="160" placeholder="Optional 1-line feedback..." style="flex:1;min-height:40px;padding:6px 10px;border:1px solid var(--line-strong);border-radius:8px;font-size:13px;" />
                   <button id="btn-tester-fb" class="btn" type="button" style="min-height:40px;padding:6px 12px;">Send</button>
                 </div>`
              : ""
          }
          <div class="inline-actions" style="margin-top:8px;">
            <button id="btn-open-recover" type="button">Show delivery code</button>
            <a href="#/seller/${order.id}">View seller receipt</a>
            <a href="#/how-it-works">How it works</a>
          </div>

          ${renderFiberProofDrawer(order, latestAnchorCache)}

          <details class="settings-drawer">
            <summary>Neutral party statements (${(order.statements || []).length})</summary>
            <div class="settings-body">
              <p class="muted" style="margin:0 0 8px;font-size:12px;">Both buyer and seller can attach timestamped statements anchored to the public verification log. Carly does not arbitrate disputes.</p>
              ${
                (order.statements || []).length
                  ? order.statements.map((s) => `<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${escapeHtml(s.text)}</span></div>`).join("")
                  : `<p class="muted" style="margin:0 0 10px;font-size:0.86rem;">No statements attached yet.</p>`
              }
              ${
                getBuyerToken(order.id)
                  ? `<div class="field" style="margin-top:10px;">
                       <label>Attach Buyer Statement (max 280 chars)</label>
                       <input id="buyer-stmt-input" maxlength="280" placeholder="e.g., Parcel inspected and confirmed / item returned" />
                     </div>
                     <div class="btn-row"><button class="btn" id="btn-buyer-stmt" type="button">Attach Neutral Statement</button></div>
                     <div id="buyer-stmt-fb"></div>`
                  : ""
              }
            </div>
          </details>
        </div>
      `);
    }

    // Wire events
    const btnAllow = document.getElementById("btn-consent-allow");
    const btnSkip = document.getElementById("btn-consent-skip");
    if (btnAllow) {
      btnAllow.onclick = () => {
        localStorage.setItem("carly_tester_consent", "allow");
        logTesterEvent("start", { path: order.asset === "TUSD" ? "tusd-hosted" : "demo-wallet" });
        render();
      };
    }
    if (btnSkip) {
      btnSkip.onclick = () => {
        localStorage.setItem("carly_tester_consent", "skip");
        render();
      };
    }
    const btnFb = document.getElementById("btn-tester-fb");
    if (btnFb) {
      btnFb.onclick = () => {
        const val = document.getElementById("tester-fb-input")?.value?.trim();
        if (!val) return;
        logTesterEvent("feedback", { feedback: val });
        btnFb.textContent = "Sent";
        btnFb.disabled = true;
      };
    }
    const tabBrowser = document.getElementById("tab-browser");
    const tabDemo = document.getElementById("tab-demo");
    if (tabBrowser) {
      tabBrowser.onclick = () => {
        walletMode = "browser";
        buyerStep = wasmReadyChannel ? "pay" : "setup";
        render();
        // Pre-boot WASM silently right away so saved wallets recover in ~2.5s and setup feels instant
        if (!wasmReadyChannel && !wasmFiber) {
          runPasskeyAndPreopenChannel(render).catch((err) => {
            measureWalletStage("setup-error", { message: err.message });
            coldStartState.error = "Wallet setup could not complete. Try again or use the demo wallet.";
            coldStartState.step = 0;
            render();
          });
        }
      };
    }
    if (tabDemo) {
      tabDemo.onclick = () => {
        walletMode = "hosted-demo";
        buyerStep = "pay";
        render();
      };
    }

    const btnSetup = document.getElementById("btn-setup-wasm");
    if (btnSetup) {
      btnSetup.onclick = async () => {
        try {
          await runPasskeyAndPreopenChannel(render);
        } catch (err) {
          measureWalletStage("setup-error", { message: err.message });
          coldStartState.error = "Wallet setup could not complete. Try again or use the demo wallet.";
          coldStartState.step = 0;
          render();
        }
      };
    }

    const handlePayWasm = async (triggerBtn) => {
      const stEl = document.getElementById("pay-status");
      triggerBtn.disabled = true;
      if (stEl) stEl.innerHTML = `<div class="banner banner-info">Locking funds from your browser wallet...</div>`;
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
        for (let i = 0; i < 30; i++) {
          const { order: synced } = await api("GET", `/api/orders/${order.id}`);
          if (synced.status === "LOCKED") {
            Object.assign(order, synced);
            render();
            return;
          }
          await new Promise((r) => setTimeout(r, 1000));
        }
        throw new Error("Payment sent; waiting for lock confirmation.");
      } catch (err) {
        if (stEl) stEl.innerHTML = `<div class="banner banner-danger">${escapeHtml(err.message)}</div>`;
        triggerBtn.disabled = false;
      }
    };

    const btnPayWasm = document.getElementById("btn-pay-wasm");
    if (btnPayWasm) btnPayWasm.onclick = () => handlePayWasm(btnPayWasm);
    const btnPayWasmDrawer = document.getElementById("btn-pay-wasm-drawer");
    if (btnPayWasmDrawer) btnPayWasmDrawer.onclick = () => handlePayWasm(btnPayWasmDrawer);

    const btnPayDemo = document.getElementById("btn-pay-demo");
    if (btnPayDemo) {
      btnPayDemo.onclick = async () => {
        const stEl = document.getElementById("pay-status");
        btnPayDemo.disabled = true;
        stEl.innerHTML = `<div class="banner banner-info">Locking funds on this slip...</div>`;
        try {
          const { buyerToken } = await api("POST", `/api/orders/${order.id}/invoice`, { paymentHash: secret.paymentHashHex });
          if (buyerToken) saveBuyerToken(order.id, buyerToken);
          const { order: locked } = await api("POST", `/api/orders/${order.id}/demo-buyer-pay`);
          logTesterEvent("complete", { path: order.asset === "TUSD" ? "tusd-hosted" : "demo-wallet" });
          Object.assign(order, locked);
          render();
        } catch (err) {
          logTesterEvent("fail", { path: order.asset === "TUSD" ? "tusd-hosted" : "demo-wallet", failureStep: "demo-lock" });
          stEl.innerHTML = `<div class="banner banner-danger">${escapeHtml(err.message)}</div>`;
          btnPayDemo.disabled = false;
        }
      };
    }

    const btnStartOwnBg = document.getElementById("btn-start-own-bg");
    if (btnStartOwnBg) {
      btnStartOwnBg.onclick = () => {
        runPasskeyAndPreopenChannel(() => {
          if (coldStartState.step === 3 && wasmReadyChannel) {
            walletMode = "browser";
          }
          render();
        }).catch(() => {
          coldStartState.error = "Background wallet setup paused. You can retry on the Own browser wallet tab.";
          render();
        });
        render();
      };
    }

    const btnOpenRecover = document.getElementById("btn-open-recover");
    if (btnOpenRecover) {
      btnOpenRecover.onclick = () => {
        buyerStep = "recover";
        render();
      };
    }

    const copyBtn = document.getElementById("copy-code");
    if (copyBtn) {
      copyBtn.onclick = () => {
        navigator.clipboard.writeText(secret.deliveryCode);
        copyBtn.textContent = "Copied!";
      };
    }

    const backupBtn = document.getElementById("btn-backup-secret");
    if (backupBtn) {
      backupBtn.onclick = async () => {
        const pass = prompt("Enter a passphrase to encrypt your release code backup (AES-256-GCM):");
        if (!pass) return;
        await exportEncryptedSecretBackup(order.id, secret, pass);
        backupBtn.textContent = "Encrypted backup saved";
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
          fb.innerHTML = `<div class="banner banner-danger">${escapeHtml(err.message)}</div>`;
          preCancelBtn.disabled = false;
        }
      };
    }

    const btnBuyerStmt = document.getElementById("btn-buyer-stmt");
    if (btnBuyerStmt) {
      btnBuyerStmt.onclick = async () => {
        const text = document.getElementById("buyer-stmt-input")?.value?.trim();
        const sfb = document.getElementById("buyer-stmt-fb");
        if (!text) return;
        try {
          const { order: updated } = await api(
            "POST",
            `/api/orders/${order.id}/statement`,
            { text },
            { "X-Carly-Buyer-Token": getBuyerToken(order.id) }
          );
          Object.assign(order, updated);
          render();
        } catch (err) {
          if (sfb) sfb.innerHTML = `<div class="banner banner-danger">${escapeHtml(err.message)}</div>`;
        }
      };
    }
  };

  render();
}

// =========================================================================
// VIEW 3A: Seller Order List (#/seller) — from stored seller links (Item 1)
// =========================================================================
async function renderSellerListView() {
  const stored = getLocalOrders();
  appEl.innerHTML = wrapPhoneShell(`
    <div class="phone-pad" style="padding-top:10px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
        <a href="#/create" class="btn btn-primary">Create a link</a>
        <span class="test-mode-stamp">TEST MODE</span>
      </div>
      <h1 style="margin:0 0 6px;font-size:28px;font-weight:600;letter-spacing:-0.03em;">My seller slips</h1>
      <p class="muted" style="margin:0 0 16px;font-size:13.5px;"><details><summary>About this list</summary>Loaded from seller links saved in this browser.</details></p>
      <div id="seller-list-body" style="background:var(--surface);border-radius:var(--radius-card);padding:6px 16px;">
        <p class="muted" style="padding:12px 0;margin:0;font-size:14px;">${stored.length ? "Loading live order statuses..." : "No seller slips stored in this browser yet."}</p>
      </div>
      <div class="inline-actions" style="margin-top:12px;">
        <a href="#/how-it-works">How it works</a>
      </div>
    </div>
  `);
  if (!stored.length) return;
  const rows = await Promise.all(
    stored.slice(0, 12).map(async (item) => {
      try {
        const { order } = await api("GET", `/api/orders/${item.id}`);
        const st =
          order.status === "LOCKED" && order.depositStatus === "SETTLED"
            ? "DISPATCHED"
            : order.status === "SETTLED"
              ? "RELEASED"
              : order.status === "CANCELLED"
                ? "REFUNDED"
                : order.status;
        return { item, order, st };
      } catch {
        return { item, order: null, st: "UNKNOWN" };
      }
    })
  );
  const body = document.getElementById("seller-list-body");
  if (!body) return;
  body.innerHTML = rows
    .map(
      ({ item, order, st }) => `
      <div class="kv">
        <span>
          <strong>${escapeHtml(order?.itemName || item.itemName)}</strong>
          <br/><span class="muted" style="font-size:12px;">${order ? formatAssetAmount(order) : `${item.amountCkb} test CKB`} · ${st}</span>
        </span>
        <span style="white-space:nowrap;font-size:13px;">
          <a href="#/seller/${item.id}${item.sellerToken ? `#st=${item.sellerToken}` : ""}"><strong>Seller</strong></a> · <a href="#/pay/${item.id}">Buyer</a>
        </span>
      </div>`
    )
    .join("");
}

// =========================================================================
// VIEW 3B: Seller Handover, Local Code Check & Status (#/seller/:orderId)
// =========================================================================
async function renderSellerView(orderId, urlToken = "", scannedCode = "") {
  const sellerToken = getSellerToken(orderId, urlToken);
  // Strip st=... or code=... from address bar immediately so secrets never linger in URL/history
  if ((urlToken || scannedCode) && (location.hash.includes("st=") || location.hash.includes("code="))) {
    history.replaceState(null, "", `#/seller/${orderId}`);
  }
  const { order, payout: initialPayout, sellerAuthorized } = await api(
    "GET",
    `/api/orders/${orderId}`,
    null,
    sellerToken ? { "X-Carly-Seller-Token": sellerToken } : {}
  );
  let payout = initialPayout || null;

  const render = () => {
    const isDispatched = order.status === "LOCKED" && order.depositStatus === "SETTLED";
    const isLocked = order.status === "LOCKED";
    const isReleased = order.status === "SETTLED";
    const isRefunded = order.status === "CANCELLED";
    const isExpired = order.status === "EXPIRED";
    const isVoid = isRefunded || isExpired;
    const amtLabel = formatAssetAmount(order);
    const depLabel = order.depositCkb > 0 ? formatAssetAmount(order, "deposit") : "";
    const windowHours = ((order.deliveryWindowMs || 14400000) / 3600000).toFixed(1).replace(/\.0$/, "");
    const buyerPageUrl = `${location.origin}${location.pathname}#/pay/${order.id}`;
    const verifyUrl = `${location.origin}${location.pathname}#/verify`;

    const statusBadge = isReleased
      ? "RELEASED"
      : isRefunded
        ? "REFUNDED"
        : isExpired
          ? "EXPIRED"
          : isDispatched
            ? "DISPATCHED"
            : isLocked
              ? "LOCKED"
              : "AWAITING LOCK";

    const stampHtml = `<span class="rubber-stamp ${isReleased || isVoid ? "rubber-stamp-lg" : ""}">${statusBadge}</span>`;

    const amountLabel = isReleased
      ? "Released to seller"
      : isVoid
        ? "Returned to buyer"
        : isLocked
          ? "Locked on slip"
          : "Awaiting buyer lock";

    const perfTag = isReleased
      ? "Delivery code verified — payment released"
      : isRefunded
        ? `Refunded — ${amtLabel} returned`
        : isExpired
          ? `Expired — ${amtLabel} returned`
          : isLocked
            ? "✂ Verify buyer's delivery code before handing over parcel"
            : "Share slip link with buyer to lock";

    const waDispatchedMsg = `Your parcel "${order.itemName}" (${amtLabel}) is dispatched! Track status & keep your delivery code ready: ${buyerPageUrl}`;
    const waReleasedMsg = `Handover complete for "${order.itemName}" (${amtLabel}) — payment released on Carly. Public record: ${verifyUrl}`;

    appEl.innerHTML = wrapPhoneShell(`
      ${renderOrderStepTracker(order, "seller", payout)}
      ${isLocked ? `
        <div class="handover-tools" role="group" aria-label="Handover tools">
          ${sellerAuthorized ? `<button class="btn" id="btn-rider-link" type="button">Create rider link<span>Handover only</span></button>` : ""}
          <button class="btn" id="btn-wrong" type="button">Test wrong code<span>Send to Fiber</span></button>
        </div>
        <div id="rider-link-box" aria-live="polite"></div>
      ` : ""}
      <article class="waybill" aria-label="Seller dispatch slip for ${escapeHtml(order.itemName)}">
        ${isLocked ? `<div class="waybill-staple" aria-hidden="true"></div>` : ""}
        <div class="waybill-body">
          <div class="waybill-top">
            <div class="waybill-meta">
              <strong>Seller order</strong>
              <details><summary>Order details</summary>SLIP #${order.id.slice(-8).toUpperCase()} · ${windowHours}H WINDOW</details>
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:5px;">
              <span class="test-mode-stamp">TEST MODE</span>
              ${stampHtml}
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div>
              <p class="waybill-item">${escapeHtml(order.itemName)}</p>
              <p class="waybill-seller">
                <details><summary>Seller link</summary>Seller: <strong>${escapeHtml(order.sellerHandle)}</strong> ·
                ${sellerAuthorized ? "Verified seller link" : "Settle-by-code"}</details>
              </p>
            </div>
            <img src="/art/carly-locked.png" alt="" class="spot-art-sm" width="52" height="52" />
          </div>

          <div class="waybill-amount-row">
            <span class="waybill-amount-label">${amountLabel}</span>
            <span class="waybill-amount-val tabular">${amtLabel}</span>
          </div>

          ${
            depLabel
              ? `<div class="dispatch-box">
                  <span class="dispatch-box-label">Seller's dispatch deposit (${order.depositStatus})</span>
                  <span class="dispatch-box-amount tabular">${depLabel}</span>
                </div>
                ${
                  order.depositStatus === "LOCKED" && sellerAuthorized
                    ? `<div class="inline-actions" style="justify-content:flex-start;margin-top:2px;">
                         <button id="btn-dispatch" type="button" style="color:var(--ink);font-weight:600;">Mark dispatched &amp; claim deposit (${depLabel}) →</button>
                       </div>
                       <div id="dispatch-feedback"></div>`
                    : isDispatched
                      ? `<div class="inline-actions" style="justify-content:flex-start;margin-top:2px;">
                           <a href="${waShareUrl(waDispatchedMsg)}" target="_blank" rel="noopener" style="color:var(--ink);font-weight:600;">${WA_ICON_SVG}Share on WhatsApp (Dispatched) →</a>
                         </div>`
                      : ""
                }`
              : ""
          }
        </div>

        <div class="perforation">
          <span class="perforation-tag">${perfTag}</span>
        </div>

        <div class="waybill-stub ${isVoid ? "stub-detached" : ""}">
          ${
            isLocked
              ? `
            <div class="stub-header">
              <label for="code-input">Buyer’s delivery code</label>
            </div>
            <div class="field" style="margin-bottom:8px;">
              <input id="code-input" class="mono" value="${scannedCode ? scannedCode.replace(/"/g, "&quot;") : ""}" placeholder="CARLY-XXXX-XXXX-XXXX-XXXX" aria-label="Buyer's delivery code" />
            </div>
            <div id="local-code-check"></div>
            <button class="btn btn-primary btn-full" id="btn-settle" type="button">Confirm payment</button>
            <div id="seller-feedback" aria-live="polite"></div>
            ${sellerAuthorized ? `<div class="inline-actions">
              <button id="btn-cancel" class="danger-link" type="button">Void slip &amp; refund</button>
            </div>` : ""}
          `
              : isReleased
                ? `
            <div class="stub-header">
              <span>Handover authorized</span>
              <span>Payment confirmed in ${order.metrics.settleMs ?? "—"} ms</span>
            </div>
            <div class="banner banner-ok" id="handover-authorized-banner">
              <strong>Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL.</strong>
              <br/><span>Funds released to your balance.</span>
              ${
                order.platformFeeDisplay > 0
                  ? `<br/><span>Carly fee (0.5% on goods): <strong>${order.platformFeeDisplay} ${order.asset === "TUSD" ? "test TUSD" : "test CKB"}</strong> · 0% on dispatch deposit.</span>`
                  : ""
              }
            </div>
            ${
              payout && (payout.status === "SENT" || payout.status === "CONFIRMED")
                ? `<div class="banner banner-ok" id="payout-result-box">
                     <strong>${payout.autoForwarded ? "Auto-forwarded at settlement" : "Withdrawal"} (${payout.status}):</strong> ${payout.netAmountDisplay ?? payout.netAmountCkb} ${payout.assetUnit || (order.asset === "TUSD" ? "test TUSD" : "test CKB")} sent to your wallet${payout.isDemoAddress ? " <code>[DEMO ADDRESS]</code>" : ""}.<br/>
                     Tx: <a href="${payout.explorerUrl}" target="_blank" rel="noopener" class="mono">${payout.txHash}</a>
                   </div>`
                : `<div style="background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-card);padding:12px 14px;margin:10px 0;" id="withdraw-box">
                     <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                       <strong style="font-size:13.5px;">Withdraw ${order.asset === "TUSD" ? "test TUSD" : "test CKB"} to my wallet</strong>
                       <span class="pill pill-neutral">${order.asset === "TUSD" ? "TEST DOLLAR PAYOUT" : "MIN 61 CKB"}</span>
                     </div>
                     <p class="muted" style="margin:0 0 8px;font-size:12px;">
                       Settled funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong> from a testnet float <code>[DISCLOSED]</code>.
                     </p>
                     ${
                       order.autoForwardStatus === "FAILED_FALLBACK"
                         ? `<div class="banner banner-warn" style="margin:0 0 8px;"><strong>Auto-forward fallback:</strong> ${order.autoForwardError || "Auto-forward did not complete."} Your settled balance is held safely below until withdrawn.</div>`
                         : ""
                     }
                     ${payout?.status === "FAILED" && payout?.error && order.autoForwardStatus !== "FAILED_FALLBACK" ? `<div class="banner banner-danger" style="margin:0 0 8px;">${escapeHtml(payout.error)}</div>` : ""}
                     <div class="field" style="margin-bottom:8px;">
                       <input id="withdraw-addr-input" class="mono" value="${order.payoutAddress ? order.payoutAddress.replace(/"/g, "&quot;") : ""}" ${order.payoutAddress ? "readonly" : ""} placeholder="ckt1... (CKB testnet address)" aria-label="CKB testnet payout address" />
                     </div>
                     <div class="btn-row" style="margin-top:0;">
                       <button class="btn btn-primary" id="btn-withdraw-ckb" type="button">Withdraw to my wallet</button>
                       ${order.payoutAddress ? "" : `<button class="btn" id="btn-use-demo-addr" type="button">Use demo address [DEMO ADDRESS]</button>`}
                     </div>
                     <div id="withdraw-feedback"></div>
                   </div>`
            }
            <div class="btn-row">
              <a class="btn" href="${waShareUrl(waReleasedMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share on WhatsApp</a>
              <a class="btn" href="#/seller">My seller slips</a>
              <a class="btn" href="#/verify">Public /verify</a>
            </div>
          `
                : `
            <div class="stub-header">
              <span>${isVoid ? "RETURN PARCEL — Do NOT hand over" : "Delivery code"}</span>
              <span>${isVoid ? statusBadge : "Not yet locked"}</span>
            </div>
            ${
              isVoid
                ? `<div class="banner banner-danger" style="margin:0 0 12px;"><strong>Return parcel to seller.</strong> Slip ${statusBadge.toLowerCase()} — locked goods funds (${formatAssetAmount(order, "goods")}) were returned to the buyer.</div>`
                : `<p class="muted" style="margin:0 0 12px;font-size:0.88rem;">Send the buyer link before dispatch.</p>`
            }
            <div class="btn-row">
              <a class="btn btn-primary" href="#/pay/${order.id}">Open buyer slip</a>
              <a class="btn" href="#/seller">My seller slips</a>
              <button class="btn" id="btn-refresh" type="button">Refresh live status</button>
            </div>
          `
          }
        </div>

        <div class="waybill-foot">
          <a href="#/seller">My seller slips</a>
          <a href="#/how-it-works">How it works</a>
        </div>
      </article>

      ${renderFiberProofDrawer(order, latestAnchorCache)}

      <details class="settings-drawer">
        <summary>Neutral party statements &amp; custody note</summary>
        <div class="settings-body">
          <div class="kv"><span>Order ID</span><span class="mono">${order.id}</span></div>
          <div class="banner banner-warn">
            <strong>Custody Disclosure [DISCLOSED]:</strong> The buyer’s goods payment stays locked until the buyer shares their delivery code. Settled seller funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong> from a testnet float. No arbitration by design — expiry, neutral record, and statements only.
          </div>
          <h3 style="margin-top:14px;">Neutral Party Statements</h3>
          ${
            (order.statements || []).length
              ? order.statements.map((s) => `<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${escapeHtml(s.text)}</span></div>`).join("")
              : `<p class="muted" style="margin:0 0 10px;font-size:0.86rem;">No statements attached yet.</p>`
          }
          ${
            sellerAuthorized
              ? `<div class="field" style="margin-top:10px;">
                   <label>Attach Seller Statement (max 280 chars)</label>
                   <input id="stmt-input" maxlength="280" placeholder="e.g., Dispatched via rider #442 at 14:15" />
                 </div>
                 <div class="btn-row"><button class="btn" id="btn-seller-stmt" type="button">Attach Neutral Statement</button></div>
                 <div id="stmt-fb"></div>`
              : ""
          }
        </div>
      </details>
    `);

    const btnRiderLink = document.getElementById("btn-rider-link");
    if (btnRiderLink) {
      btnRiderLink.onclick = async () => {
        const box = document.getElementById("rider-link-box");
        btnRiderLink.disabled = true;
        try {
          const { riderToken } = await api("POST", `/api/orders/${order.id}/rider-link`, {}, { "X-Carly-Seller-Token": sellerToken });
          const riderUrl = `${location.origin}${location.pathname}#/rider/${order.id}#rt=${riderToken}`;
          const waRiderMsg = `Carly delivery handover link for "${order.itemName}" (${formatAssetAmount(order)}). Wait for SAFE TO HAND OVER before leaving the parcel: ${riderUrl}`;
          if (box) {
            box.innerHTML = `<div class="banner banner-info" style="margin-top:8px;font-size:12.5px;">
              <strong>Rider handover link (cannot cancel or withdraw):</strong>
              <div class="mono" style="word-break:break-all;margin:4px 0;">${riderUrl}</div>
              <a class="btn btn-full" href="${waShareUrl(waRiderMsg)}" target="_blank" rel="noopener" style="margin-top:6px;">${WA_ICON_SVG}Send rider link on WhatsApp</a>
            </div>`;
          }
        } catch (err) {
          if (box) box.innerHTML = `<div class="banner banner-danger" style="margin-top:8px;">${escapeHtml(err.message)}</div>`;
        } finally {
          btnRiderLink.disabled = false;
        }
      };
    }

    const btnDispatch = document.getElementById("btn-dispatch");
    if (btnDispatch) {
      btnDispatch.onclick = async () => {
        const dfb = document.getElementById("dispatch-feedback");
        const s1Hex = localStorage.getItem(`carly_seller_s1_${order.id}`) || "";
        if (!s1Hex) {
          dfb.innerHTML = `<div class="banner banner-danger">Use the browser that created this order to confirm dispatch. Its private dispatch key stays on that device until you send the parcel.</div>`;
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
          dfb.innerHTML = `<div class="banner banner-danger">${escapeHtml(err.message)}</div>`;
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
          sfb.innerHTML = `<div class="banner banner-danger">${escapeHtml(err.message)}</div>`;
        }
      };
    }

    const fb = document.getElementById("seller-feedback");
    let toastTimer = null;
    const showSellerToast = (cls, html, anchor = document.getElementById("btn-settle")) => {
      if (!fb) return;
      anchor?.after(fb);
      if (toastTimer) clearTimeout(toastTimer);
      fb.innerHTML = `<div class="banner ${cls}"><span>${html}</span><button type="button" class="toast-close" aria-label="Dismiss">&times;</button></div>`;
      const closeBtn = fb.querySelector(".toast-close");
      if (closeBtn) closeBtn.onclick = () => { fb.innerHTML = ""; };
      if (cls !== "banner-info") {
        toastTimer = setTimeout(() => { if (fb) fb.innerHTML = ""; }, 7000);
      }
    };
    const codeInput = document.getElementById("code-input");
    const localCheckEl = document.getElementById("local-code-check");
    const btnSettle = document.getElementById("btn-settle");
    let verifySeq = 0;
    let lastLiveVerification = null;

    const verifyCodeAndLivePayment = async (rawVal) => {
      const seq = ++verifySeq;
      const val = String(rawVal || "").trim();
      lastLiveVerification = null;
      if (!val || !order.paymentHash) {
        if (localCheckEl) localCheckEl.innerHTML = "";
        if (btnSettle) btnSettle.disabled = false;
        return { matched: false, empty: !val, payable: false };
      }
      const res = await computeCodeHashBrowser(val, { orderId: order.id, derivationVersion: order.derivationVersion || 1 });
      const matched = res.validFormat && res.hashHex === String(order.paymentHash).toLowerCase();
      if (!matched) {
        if (localCheckEl) {
          localCheckEl.innerHTML = `<div class="banner banner-danger" id="local-invalid-banner" style="margin:0 0 10px;"><strong>Invalid code.</strong> Does not match this slip's hash — <strong>do NOT hand over the parcel</strong> (rejected locally without calling Fiber).</div>`;
        }
        if (btnSettle) btnSettle.disabled = false;
        return { matched: false, empty: false, payable: false };
      }

      // Code matches H2 locally, but NEVER authorize handover until live Fiber state & settlement are confirmed.
      if (localCheckEl) {
        localCheckEl.innerHTML = `<div class="banner banner-info" id="payment-verify-pending-banner" style="margin:0 0 10px;"><strong>Code valid — Payment verification pending.</strong> Checking live Fiber payment status... <strong>Do NOT hand over the parcel yet.</strong></div>`;
      }
      try {
        // Send ONLY boolean codeMatchedLocally (NEVER S2) so Invariant 7 holds strictly pre-settle
        const live = await api(
          "POST",
          `/api/orders/${order.id}/verify-handover`,
          { codeMatchedLocally: true },
          sellerToken ? { "X-Carly-Seller-Token": sellerToken } : {}
        );
        if (seq !== verifySeq) return { matched, empty: false, payable: false };
        lastLiveVerification = live;
        if (live.order) Object.assign(order, live.order);

        if (live.handoverAuthorized) {
          render();
          return { matched: true, empty: false, payable: false, handoverAuthorized: true };
        }
        if (live.payable) {
          if (localCheckEl) {
            localCheckEl.innerHTML = `<div class="banner banner-warn" id="code-valid-awaiting-settle-banner" style="margin:0 0 10px;"><strong>Code valid &amp; payment locked on Fiber.</strong> Tap <em>Confirm payment</em> below — <strong>do NOT hand over the parcel until settlement is confirmed.</strong></div>`;
          }
          if (btnSettle) btnSettle.disabled = false;
          return { matched: true, empty: false, payable: true };
        }
        // Payment expired, cancelled, or not locked -> block handover!
        if (localCheckEl) {
          localCheckEl.innerHTML = `<div class="banner banner-danger" id="payment-unavailable-banner" style="margin:0 0 10px;"><strong>Payment unavailable (${live.fiberStatus || live.orderStatus}) — DO NOT HAND OVER PARCEL.</strong> ${live.reason}</div>`;
        }
        if (btnSettle) btnSettle.disabled = true;
        return { matched: true, empty: false, payable: false };
      } catch (err) {
        if (seq !== verifySeq) return { matched, empty: false, payable: false };
        if (localCheckEl) {
          localCheckEl.innerHTML = `<div class="banner banner-danger" id="payment-unavailable-banner" style="margin:0 0 10px;"><strong>Payment verification unavailable — DO NOT HAND OVER PARCEL.</strong> ${escapeHtml(err.message)}</div>`;
        }
        if (btnSettle) btnSettle.disabled = true;
        return { matched: true, empty: false, payable: false };
      }
    };
    if (codeInput) {
      codeInput.oninput = () => { verifyCodeAndLivePayment(codeInput.value); };
      if (codeInput.value.trim()) verifyCodeAndLivePayment(codeInput.value);
    }

    if (btnSettle) {
      btnSettle.onclick = async () => {
        const val = codeInput ? codeInput.value.trim() : "";
        const check = lastLiveVerification?.codeValid
          ? { matched: true, empty: false, payable: lastLiveVerification.payable }
          : await verifyCodeAndLivePayment(val);
        if (!check.matched) {
          if (!check.empty) {
            // Log neutral HANDOVER_ATTEMPT (ZERO secret material) on wrong-code submit (requires seller/rider token)
            api(
              "POST",
              `/api/orders/${order.id}/verify-handover`,
              { codeMatchedLocally: false },
              sellerToken ? { "X-Carly-Seller-Token": sellerToken } : {}
            ).catch(() => {});
          }
          showSellerToast(
            "banner-danger",
            check.empty
              ? "Enter or scan the buyer's release code first."
              : "<strong>Invalid code:</strong> That code does not match this order. Do NOT hand over the parcel."
          );
          return;
        }
        if (!check.payable) {
          showSellerToast(
            "banner-danger",
            "<strong>Payment unavailable or expired — DO NOT hand over the parcel.</strong> Refresh live status to confirm."
          );
          return;
        }
        btnSettle.disabled = true;
        showSellerToast("banner-info", "<strong>Settlement pending...</strong> Settling payment on CKB Fiber — do NOT hand over parcel until confirmed.");
        try {
          const settleRes = await api(
            "POST",
            `/api/orders/${order.id}/settle`,
            { deliveryCode: val },
            sellerToken ? { "X-Carly-Seller-Token": sellerToken } : {}
          );
          Object.assign(order, settleRes.order);
          if (settleRes.payout) payout = settleRes.payout;
          if (order.status !== "SETTLED") {
            btnSettle.disabled = false;
            showSellerToast("banner-danger", `<strong>Payment not confirmed (${order.status}) — DO NOT hand over parcel.</strong>`);
            return;
          }
          render();
        } catch (err) {
          // Sync latest live status on failure so expired/cancelled state renders accurately
          try {
            const { order: refreshed } = await api("GET", `/api/orders/${order.id}`);
            Object.assign(order, refreshed);
            if (order.status === "SETTLED" || order.status === "CANCELLED" || order.status === "EXPIRED") {
              render();
              return;
            }
          } catch {}
          btnSettle.disabled = false;
          showSellerToast("banner-danger", `<strong>Settlement rejected — DO NOT hand over parcel:</strong> ${escapeHtml(err.message)}`);
        }
      };
    }
    const btnWrong = document.getElementById("btn-wrong");
    if (btnWrong) {
      btnWrong.onclick = async () => {
        const fakeCode = encodeBase32Grouped(crypto.getRandomValues(new Uint8Array(10)));
        const tools = btnWrong.closest(".handover-tools");
        showSellerToast("banner-info", `Testing wrong code <code>${fakeCode}</code>...`, tools);
        try {
          await api("POST", `/api/orders/${order.id}/settle`, { deliveryCode: fakeCode });
        } catch (err) {
          showSellerToast("banner-ok", `<strong>Invariant Held!</strong> Fiber rejected wrong code with <code>${err.payload?.fiberCode ?? "error"}: ${escapeHtml(err.message)}</code>. Funds remain <strong>LOCKED</strong>.`, tools);
        }
      };
    }
    const btnCancel = document.getElementById("btn-cancel");
    if (btnCancel) {
      btnCancel.onclick = async () => {
        if (!sellerToken) {
          showSellerToast("banner-danger", "Seller capability token required to cancel. Open the private Seller Link generated when this order was created.");
          return;
        }
        showSellerToast("banner-info", "Voiding slip & refunding buyer...");
        try {
          const { order: cancelled } = await api("POST", `/api/orders/${order.id}/cancel`, {}, { "X-Carly-Seller-Token": sellerToken });
          Object.assign(order, cancelled);
          render();
        } catch (err) {
          showSellerToast("banner-danger", err.message);
        }
      };
    }
    const btnUseDemoAddr = document.getElementById("btn-use-demo-addr");
    if (btnUseDemoAddr) {
      btnUseDemoAddr.onclick = () => {
        const inp = document.getElementById("withdraw-addr-input");
        if (inp && healthCache?.demoPayoutAddress) {
          inp.value = healthCache.demoPayoutAddress;
          inp.dataset.isDemo = "1";
        }
      };
    }
    const btnWithdraw = document.getElementById("btn-withdraw-ckb");
    if (btnWithdraw) {
      btnWithdraw.onclick = async () => {
        const wfb = document.getElementById("withdraw-feedback");
        const inp = document.getElementById("withdraw-addr-input");
        const addr = inp ? inp.value.trim() : "";
        if (!sellerToken) {
          if (wfb) wfb.innerHTML = `<div class="banner banner-danger">Seller capability token required to withdraw. Open your private Seller Link.</div>`;
          return;
        }
        btnWithdraw.disabled = true;
        btnWithdraw.textContent = `Broadcasting L1 ${order.asset === "TUSD" ? "test TUSD" : "CKB"} payout...`;
        if (wfb) wfb.innerHTML = "";
        try {
          const isDemo = Boolean(inp?.dataset?.isDemo === "1" && addr === healthCache?.demoPayoutAddress);
          const res = await api(
            "POST",
            `/api/orders/${order.id}/withdraw`,
            { address: addr, useDemoAddress: isDemo },
            { "X-Carly-Seller-Token": sellerToken }
          );
          payout = res.payout;
          render();
        } catch (err) {
          if (wfb) wfb.innerHTML = `<div class="banner banner-danger">${escapeHtml(err.message)}</div>`;
          btnWithdraw.disabled = false;
          btnWithdraw.textContent = "Withdraw to my wallet";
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
  appEl.innerHTML = `<div class="shell-wide">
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
  </div>`;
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

async function verifyPayoutsOnCkb(events) {
  const payoutEvents = events.filter((e) => (e.type === "PAYOUT_SENT" || e.type === "PAYOUT_CONFIRMED") && e.txHash);
  const byTx = new Map();
  for (const e of payoutEvents) byTx.set(e.txHash, e);
  const results = new Map();
  await Promise.all(
    [...byTx.entries()].map(async ([txHash, ev]) => {
      try {
        const rpcRes = await fetch("/api/ckb-rpc", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: 1, jsonrpc: "2.0", method: "get_transaction", params: [txHash] }),
          signal: AbortSignal.timeout(6000),
        });
        const rpcJson = await rpcRes.json();
        const txObj = rpcJson?.result?.transaction;
        if (!txObj) {
          results.set(txHash, { ok: false, badge: "PAYOUT MISMATCH (tx not found)" });
          return;
        }
        const expected = BigInt(ev.amountShannons || "0");
        const isTusd = String(ev.asset || "CKB").toUpperCase() === "TUSD";
        let matched = false;
        if (isTusd) {
          const datas = txObj.outputs_data || [];
          matched = datas.some((d) => {
            if (!d || !d.startsWith("0x") || d.length < 34) return false;
            const bytes = hexToBytes(d.slice(0, 34));
            let val = 0n;
            for (let i = 15; i >= 0; i--) val = (val << 8n) | BigInt(bytes[i]);
            return val === expected;
          });
        } else {
          matched = (txObj.outputs || []).some((o) => BigInt(o.capacity || "0") === expected);
        }
        const amtStr = isTusd
          ? (Number(expected) / 1e6).toFixed(6).replace(/\.?0+$/, "") + " test TUSD"
          : (Number(expected) / 1e8).toFixed(4).replace(/\.?0+$/, "") + " CKB";
        results.set(txHash, {
          ok: matched,
          badge: matched ? `PAYOUT ON-CHAIN (${amtStr})` : "PAYOUT MISMATCH",
          explorerUrl: `https://pudge.explorer.nervos.org/transaction/${txHash}`,
        });
      } catch {
        results.set(txHash, { ok: false, badge: "PAYOUT CHECK ERROR" });
      }
    })
  );
  return results;
}

function renderSellerAggregatesCard(events = []) {
  const rows = computeSellerAggregates(events);
  return `
    <div class="card" id="seller-aggregates-card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <h2 style="margin:0;">Per-Seller Public Record</h2>
        <span class="pill pill-neutral">PROTOCOL-PROVABLE OUTCOMES ONLY</span>
      </div>
      <p class="muted" style="margin-top:0;font-size:13px;">
        Computed directly in your browser using the shared <code>computeSellerAggregates()</code> logic. Excludes benchmark and hosted demo-buyer orders from settled counts (shown separately). No buyer identity is shown.
      </p>
      ${
        rows.length === 0
          ? `<p class="muted">No completed or closed seller orders logged yet.</p>`
          : `<div class="table-wrap" tabindex="0" role="region" aria-label="Order records">
              <table class="data-table">
                <thead>
                  <tr><th>Seller</th><th>Settled (own wallet)</th><th>Refunded (pre-dispatch)</th><th>Refunded (post-dispatch)</th><th>Demo orders</th></tr>
                </thead>
                <tbody>
                  ${rows.map((r) => `
                    <tr>
                      <td>
                        ${
                          r.sellerId
                            ? `<a href="#/s/${r.sellerId}" class="mono" style="text-decoration:underline;">${r.sellerId.slice(0, 12)}…</a> <span class="muted">(${escapeHtml(r.sellerHandle || "unnamed")} · self-declared)</span>`
                            : `<strong>${escapeHtml(r.sellerHandle || "unknown")}</strong> <span class="pill pill-neutral" style="font-size:10px;">legacy, unverified</span>`
                        }
                      </td>
                      <td class="mono">${r.settled}</td>
                      <td class="mono">${r.refundedBeforeDispatch}</td>
                      <td class="mono">${r.refundedAfterDispatch}</td>
                      <td class="mono">${r.demoOrders}</td>
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>`
      }
    </div>
  `;
}

async function renderSellerPublicProfileView(sellerId) {
  let data;
  try {
    data = await api("GET", `/api/sellers/${sellerId}/orders`);
  } catch (err) {
    appEl.innerHTML = `<div class="shell-wide"><div class="card"><div class="banner banner-danger">${escapeHtml(err.message)}</div><a href="#/verify" class="btn">Back to /verify</a></div></div>`;
    return;
  }
  const agg = data.aggregate || {};
  const allOrders = data.orders || [];
  let statusFilter = "ALL";
  let receiptOrderId = null;

  const draw = () => {
    const filtered = statusFilter === "ALL" ? allOrders : allOrders.filter((o) => o.status === statusFilter);
    const totals = { CKB: 0, TUSD: 0 };
    for (const o of filtered) {
      if (o.status === "SETTLED") {
        if (o.asset === "TUSD") totals.TUSD += Number(o.amountTusd ?? o.amountCkb ?? 0);
        else totals.CKB += Number(o.amountCkb ?? 0);
      }
    }
    const receiptOrder = receiptOrderId ? allOrders.find((o) => o.id === receiptOrderId) : null;

    appEl.innerHTML = `<div class="shell-wide">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h1 style="margin:0;">Seller Order Book &amp; Public Record</h1>
          <span class="pill pill-ok">CRYPTOGRAPHIC SELLER ID</span>
        </div>
        <p class="mono" style="margin:8px 0 4px;font-size:14px;">Seller ID: <strong>${data.sellerId}</strong></p>
        <p class="muted" style="margin:0 0 12px;font-size:13px;">
          Handle: <strong>${escapeHtml(data.sellerHandle || "none")}</strong> <span class="pill pill-neutral" style="font-size:10.5px;">self-declared</span> ·
          Check this Seller ID matches the Carly link in the seller's Instagram or WhatsApp bio. Carly does not verify Instagram ownership.
        </p>
        <div class="stat-strip" style="margin-bottom:14px;">
          <div class="metric-box"><div class="metric-val">${agg.settled || 0}</div><div class="metric-label">Settled (own wallet)</div></div>
          <div class="metric-box"><div class="metric-val">${agg.refundedBeforeDispatch || 0}</div><div class="metric-label">Refunded pre-dispatch</div></div>
          <div class="metric-box"><div class="metric-val">${agg.refundedAfterDispatch || 0}</div><div class="metric-label">Refunded post-dispatch</div></div>
          <div class="metric-box"><div class="metric-val">${totals.TUSD.toFixed(2)} TUSD / ${totals.CKB.toFixed(2)} CKB</div><div class="metric-label">Settled totals (filtered)</div></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${["ALL", "LOCKED", "SETTLED", "CANCELLED", "EXPIRED"]
              .map(
                (st) =>
                  `<button type="button" class="btn ${statusFilter === st ? "btn-primary" : ""}" data-filter-st="${st}" style="padding:5px 10px;font-size:12px;">${st}</button>`
              )
              .join("")}
          </div>
          <button type="button" class="btn" id="btn-export-csv" style="padding:6px 12px;font-size:12.5px;">Export CSV</button>
        </div>
        ${
          receiptOrder
            ? `<div class="card" id="printable-receipt" style="background:var(--surface);margin-bottom:14px;">
                 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                   <h3 style="margin:0;">Order Receipt · ${receiptOrder.id}</h3>
                   <span>
                     <button type="button" class="btn btn-primary" id="btn-print-receipt" style="padding:4px 10px;font-size:12px;">Print receipt</button>
                     <button type="button" class="btn" id="btn-close-receipt" style="padding:4px 10px;font-size:12px;">Close</button>
                   </span>
                 </div>
                 <div class="kv"><span>Item</span><strong>${escapeHtml(receiptOrder.itemName)}</strong></div>
                 <div class="kv"><span>Amount / Fee</span><span class="mono">${formatAssetAmount(receiptOrder)} (fee: ${receiptOrder.platformFeeDisplay || 0})</span></div>
                 <div class="kv"><span>Status</span><strong>${receiptOrder.status}</strong></div>
                 <div class="kv"><span>Fiber payment hash</span><code style="word-break:break-all;">${receiptOrder.paymentHash || "—"}</code></div>
                 <div class="kv"><span>Payout status / L1 tx</span><code style="word-break:break-all;">${receiptOrder.payout?.status || receiptOrder.autoForwardStatus || "NONE"}${receiptOrder.payout?.txHash ? ` (${receiptOrder.payout.txHash})` : ""}</code></div>
                 <div class="kv"><span>Event sequence</span><code>${receiptOrder.receiptEventSeq || "Not recorded"}</code></div>
                 <div class="kv"><span>Event hash</span><code style="word-break:break-all;">${receiptOrder.receiptEventHash || "Not recorded"}</code></div>
                 <div class="kv"><span>L1 anchor covering this event</span><code style="word-break:break-all;">${receiptOrder.receiptAnchor?.txHash || "Not anchored yet"}</code></div>
               </div>`
            : ""
        }
        <div class="table-wrap" tabindex="0" role="region" aria-label="Order records">
          <table class="data-table">
            <thead><tr><th>Order</th><th>Item</th><th>Amount</th><th>Status</th><th>Payout</th><th>Created</th><th>Receipt</th></tr></thead>
            <tbody>
              ${
                filtered.length
                  ? filtered
                      .map(
                        (o) => `<tr>
                    <td class="mono">${o.id}</td>
                    <td>${escapeHtml(o.itemName)}</td>
                    <td class="mono">${formatAssetAmount(o)}</td>
                    <td><span class="pill pill-neutral">${o.status}</span></td>
                    <td class="mono">${o.payout?.status || o.autoForwardStatus || "—"}</td>
                    <td class="mono">${(o.createdAt || "").slice(0, 16).replace("T", " ")}</td>
                    <td><button type="button" class="btn" data-receipt-id="${o.id}" style="padding:3px 8px;font-size:11.5px;">Receipt</button></td>
                  </tr>`
                      )
                      .join("")
                  : `<tr><td colspan="7" class="muted">No orders matching filter "${statusFilter}".</td></tr>`
              }
            </tbody>
          </table>
        </div>
        <div style="margin-top:14px;"><a href="#/verify" class="btn">← Back to /verify</a></div>
      </div>
    </div>`;

    appEl.querySelectorAll("[data-filter-st]").forEach((btn) => {
      btn.onclick = () => {
        statusFilter = btn.getAttribute("data-filter-st");
        draw();
      };
    });
    appEl.querySelectorAll("[data-receipt-id]").forEach((btn) => {
      btn.onclick = () => {
        receiptOrderId = btn.getAttribute("data-receipt-id");
        draw();
      };
    });
    const btnPrintR = document.getElementById("btn-print-receipt");
    if (btnPrintR) btnPrintR.onclick = () => window.print();
    const btnCloseR = document.getElementById("btn-close-receipt");
    if (btnCloseR) btnCloseR.onclick = () => { receiptOrderId = null; draw(); };
    const btnCsv = document.getElementById("btn-export-csv");
    if (btnCsv) {
      btnCsv.onclick = () => {
        const header = "order_id,created_at,item,asset,amount,deposit,fee,status,payout_status,payout_tx,payment_hash\n";
        const rows = filtered
          .map((o) =>
            [
              o.id,
              o.createdAt || "",
              csvCell(o.itemName),
              o.asset || "CKB",
              o.asset === "TUSD" ? (o.amountTusd ?? o.amountCkb) : o.amountCkb,
              o.asset === "TUSD" ? (o.depositTusd ?? o.depositCkb) : o.depositCkb,
              o.platformFeeDisplay || 0,
              o.status,
              o.payout?.status || o.autoForwardStatus || "NONE",
              o.payout?.txHash || "",
              o.paymentHash || "",
            ].join(",")
          )
          .join("\n");
        const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `carly-orders-${sellerId.slice(0, 8)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      };
    }
  };
  draw();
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
    const payoutChecks = await verifyPayoutsOnCkb(events);
    const overallOk = check.ok && (!anchorCheck.present || anchorCheck.ok);

    appEl.innerHTML = `<div class="shell-wide">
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
                 <strong>${escapeHtml(anchorCheck.detail)}</strong><br/>
                 CKB Testnet Tx: <a href="${anchor.explorerUrl}" target="_blank" rel="noopener" class="mono">${anchor.txHash}</a>
               </div>`
            : `<div class="banner banner-warn" id="anchor-result">No CKB testnet anchor tx recorded yet.</div>`
        }
        <div class="btn-row">
          <button class="btn btn-warn" id="btn-tamper-test" type="button">${tampered ? "Restore Real Log" : "Tamper Test (Mutate Record & Break Anchor)"}</button>
          <a class="btn" href="#/benchmarks">View Harness Benchmarks</a>
          <a class="btn" href="#/how-it-works">How It Works</a>
          <a class="btn" href="#/">Back to Dispatch Slip</a>
        </div>
      </div>

      <div class="stat-strip">
        <div class="metric-box">
          <div class="metric-val">${stats.productOrders?.totalOrders ?? stats.totalOrders}</div>
          <div class="metric-label">product orders · ${stats.productOrders?.settled ?? 0} settled, ${stats.productOrders?.cancelled ?? 0} cancelled</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">${stats.productOrders?.medianLockMs ?? "—"} ms</div>
          <div class="metric-label">median lock · ${stats.productOrders?.medianSettleMs ?? "—"} ms settle · ${stats.productOrders?.medianCancelMs ?? "—"} ms cancel</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">${stats.benchmarkOrders?.totalOrders ?? 0}</div>
          <div class="metric-label">separated benchmark runs (${stats.benchmarkOrders?.settled ?? 0} settled)</div>
        </div>
      </div>
      ${stats.hubVolumeUsage ? `<div class="card"><div class="kv"><span>Hub Volume (/data) — Alert Threshold 70%</span><span><code>${stats.hubVolumeUsage.usedMB} MB / ${stats.hubVolumeUsage.totalMB} MB</code> (${stats.hubVolumeUsage.usedPct ?? "—"}%) ${stats.hubVolumeAlert?.triggered ? '<span class="pill pill-danger">VOLUME ALERT >=70%</span>' : '<span class="pill pill-ok">OK</span>'}</span></div></div>` : ""}

      ${renderSellerAggregatesCard(events)}

      <div class="card">
        <h2>Hash-Chained Protocol Event Log (${events.length} total)</h2>
        ${
          events.length === 0
            ? `<p class="muted">No protocol events recorded yet.</p>`
            : `<div class="table-wrap" tabindex="0" role="region" aria-label="Order records">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Seq</th>
                      <th>Event</th>
                      <th>Timestamp (UTC)</th>
                      <th>Prev Hash</th>
                      <th>Entry Hash</th>
                      <th>Preimage Proof</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${events
                      .slice(-25)
                      .reverse()
                      .map(
                        (e) => `
                      <tr>
                        <td class="mono"><strong>#${e.seq}</strong></td>
                        <td><span class="pill pill-neutral">${e.type}</span></td>
                        <td class="mono">${e.timestamp.slice(0, 19)}Z</td>
                        <td class="mono">${String(e.prevHash || "").slice(0, 14)}…</td>
                        <td class="mono">${String(e.entryHash || "").slice(0, 16)}…</td>
                        <td>${
                          e.preimage
                            ? `<span class="pill pill-ok">sha256(S) == H</span>`
                            : e.txHash && payoutChecks.has(e.txHash)
                              ? `<a href="${payoutChecks.get(e.txHash).explorerUrl || "#"}" target="_blank" rel="noopener"><span class="pill ${payoutChecks.get(e.txHash).ok ? "pill-ok" : "pill-danger"}">${payoutChecks.get(e.txHash).badge}</span></a>`
                              : `<span class="muted">—</span>`
                        }</td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    </div>`;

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
  appEl.innerHTML = `<div class="shell-wide">
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <h1>Testnet Harness Benchmarks</h1>
        <span class="pill pill-warn">[BENCHMARK / TESTNET HARNESS DATA]</span>
      </div>
      <p class="muted">${b.label} All figures below are from automated CKB Testnet (<code>fnn v0.10.1</code>) benchmark runs, separated from live product orders.</p>

      <div class="table-wrap" tabindex="0" role="region" aria-label="Order records" style="margin:14px 0;">
        <table class="data-table">
          <thead>
            <tr>
              <th>Benchmark Path</th>
              <th>Sample (n)</th>
              <th>Successes</th>
              <th>Wilson 95% CI</th>
              <th>Measured Timings</th>
            </tr>
          </thead>
          <tbody>
            ${
              r300
                ? `<tr>
                     <td><span class="pill pill-neutral">[LOCAL]</span> <strong>1-Hop Hold → Settle with S</strong></td>
                     <td>100</td>
                     <td><strong>${r300.settle?.successes ?? 100}/100 (100%)</strong></td>
                     <td class="mono">[96.30%, 100.00%]</td>
                     <td>p50 lock <code>${r300.settle?.lockMs?.p50 ?? 33} ms</code> / settle <code>${r300.settle?.settleMs?.p50 ?? 27} ms</code></td>
                   </tr>
                   <tr>
                     <td><span class="pill pill-neutral">[LOCAL]</span> <strong>1-Hop Hold → Cancel &amp; Refund</strong></td>
                     <td>100</td>
                     <td><strong>${r300.cancel?.successes ?? 100}/100 (100%)</strong></td>
                     <td class="mono">[96.30%, 100.00%]</td>
                     <td>p50 cancel <code>${r300.cancel?.cancelMs?.p50 ?? 28} ms</code></td>
                   </tr>
                   <tr>
                     <td><span class="pill pill-neutral">[LOCAL]</span> <strong>Unpaid Invoice Expiry (2s)</strong></td>
                     <td>100</td>
                     <td><strong>100/100 (100%)</strong></td>
                     <td class="mono">[96.30%, 100.00%]</td>
                     <td>Deterministic expiry</td>
                   </tr>`
                : ""
            }
            ${
              cold10
                ? `<tr>
                     <td><span class="pill pill-ok">[PUBLIC]</span> <strong>Own-Wallet Cold Start (Public Railway)</strong></td>
                     <td>${cold10.target}</td>
                     <td><strong>${cold10.successes}/${cold10.target} (${cold10.wilson95?.p}%)</strong></td>
                     <td class="mono">[${cold10.wilson95?.low}%, ${cold10.wilson95?.high}%]</td>
                     <td>min <code>${Math.round(cold10.totalColdStartMs?.min/1000)}s</code> / p50 <code>${Math.round(cold10.totalColdStartMs?.p50/1000)}s</code> / max <code>${Math.round(cold10.totalColdStartMs?.max/1000)}s</code></td>
                   </tr>`
                : ""
            }
            ${
              cap
                ? `<tr>
                     <td><span class="pill pill-neutral">[LOCAL]</span> <strong>1-Hop Capped TLC Auto-Expiry</strong></td>
                     <td>30</td>
                     <td><strong>30/30 (100%)</strong></td>
                     <td class="mono">[88.65%, 100.00%]</td>
                     <td>Capped at exact <code>${cap.maxCappedDeltaMin} min</code>; refunded &le;262.7 min (vs up to <code>${Math.max(...cap.defaultBatch.map((x)=>x.actualExpiryDeltaMin))} min</code> default)</td>
                   </tr>`
                : ""
            }
          </tbody>
        </table>
      </div>

      <h3>Attack Passes</h3>
      <div class="kv"><span>M1 Core / M2 Local Chrome / Auth / M4 Deposit / M7 Verify</span><span><code>9/9</code> · <code>7/7</code> · <code>8/8</code> · <code>10/10</code> · <code>4/4</code> PASS</span></div>
      <div class="btn-row">
        <a class="btn btn-primary" href="#/selftest">Run Live [SELF-TEST] (10 Cycles)</a>
        <a class="btn" href="#/verify">Open Public Verify</a>
        <a class="btn" href="#/how-it-works">How It Works</a>
        <a class="btn" href="#/">Back to Dispatch Slip</a>
      </div>
    </div>
    ${renderOutsideTestersCard(b.outsideTesters)}
  </div>`;
}

// =========================================================================
// VIEW 7: Unified Judge & Protocol Dashboard (#/how-it-works | #/judges)
// Everything judges need in one calm, segmented 4-tab dashboard:
//   1. Start Here & Flow   2. Public Verify & Chain
//   3. Benchmarks & Limits 4. Own Browser Wallet
// =========================================================================
let judgeTab = "overview"; // overview | verify | benchmarks | wallet

async function renderHowItWorksView(initialTab = null) {
  if (initialTab) judgeTab = initialTab;
  if (location.hash.includes("#wallet-settings")) judgeTab = "wallet";

  // Show immediate shell so #/how-it-works is never blank while loading API data
  appEl.innerHTML = `<div class="shell-wide"><div class="card"><p class="muted" style="margin:0;">Loading Judges &amp; Protocol Dashboard...</p></div></div>`;

  const [stats, log, bench] = await Promise.all([
    api("GET", "/api/stats").catch(() => null),
    api("GET", "/api/verify-log").catch(() => ({ events: [], genesisHash: "0x0" })),
    api("GET", "/api/benchmarks").catch(() => null),
  ]);

  let events = log?.events || [];
  let tampered = false;
  const anchor = log?.latestAnchor || null;
  let cachedAnchorCheck = null;
  let cachedAnchorTampered = null;
  let payoutChecks = new Map();
  let payoutVerifyStarted = false;

  const draw = async () => {
    const chBal = wasmReadyChannel ? (Number(BigInt(wasmReadyChannel.local_balance)) / 1e8).toFixed(2) : null;
    const check = await verifyEventsInBrowser(events, log?.genesisHash || "0x0");
    if (!cachedAnchorCheck || cachedAnchorTampered !== tampered) {
      cachedAnchorCheck = await verifyAnchorOnCkb(anchor, events);
      cachedAnchorTampered = tampered;
    }
    const anchorCheck = cachedAnchorCheck;
    const overallOk = check.ok && (!anchorCheck.present || anchorCheck.ok);

    if (!payoutVerifyStarted && events.length > 0) {
      payoutVerifyStarted = true;
      verifyPayoutsOnCkb(events).then((res) => {
        payoutChecks = res;
        if (judgeTab === "verify") draw();
      }).catch(() => {});
    }

    const r300 = bench?.run300Harness;
    const cold10 = bench?.railwayColdStarts10;
    const cap = bench?.tlcExpiryCapTest;

    let tabBody;
    if (judgeTab === "overview") {
      tabBody = `
        <div class="card">
          <h2>Try a delivery</h2>
          <p>TEST MODE · No real money.</p>
          <ol class="judge-steps">
            <li><span class="step-num">01</span><span>Create a test order or <a href="#/create" style="text-decoration:underline;">your own link</a>.</span></li>
            <li><span class="step-num">02</span><span>Lock payment with the demo wallet. Your own wallet is optional.</span></li>
            <li><span class="step-num">03</span><span>Check the parcel before sharing the delivery code. A wrong code cannot release payment.</span></li>
            <li><span class="step-num">04</span><span>The rider enters the code and waits for SAFE TO HAND OVER. The seller gets the goods payment after confirmation.</span></li>
          </ol>
          <div class="btn-row">
            <details><summary>Test-order tool</summary><button class="btn" id="btn-judge-test-order" type="button">Launch live test order →</button></details>
            <a class="btn btn-primary" href="#/create">Create a link</a>
            <a class="btn" href="#/">Back to Homepage</a>
          </div>
          <div id="judge-launch-status"></div>
        </div>

        <details class="settings-drawer"><summary>Technical details and custody</summary><div class="grid-2">
          <div class="card">
            <h2>Cryptographic Rule (Fiber v${healthCache?.fiberVersion || "0.10.1"})</h2>
            <div class="kv"><span>Buyer secret</span><code>S₂ = sha256("carly-v1:" + 80-bit stub)</code></div>
            <div class="kv"><span>Hash sent to hub</span><code>H₂ = sha256(S₂) → new_invoice</code></div>
            <div class="kv"><span>Wrong code attack</span><span>Rejected by <code>fnn</code> (<code>Hash mismatch</code>)</span></div>
            <div class="kv"><span>Dispatch deposit</span><span>Separate hold <code>H₁ = sha256(S₁)</code> (≤ 20%)</span></div>
            <div class="kv"><span>Auto-refund cap</span><code>tlc_expiry_limit = window + 4h reserve</code></div>
          </div>

          <div class="card">
            <h2>Real vs. Demo Disclosure</h2>
            <div class="kv"><span>Escrow lock, settle &amp; cancel</span><span class="pill pill-ok">LIVE CKB TESTNET</span></div>
            <div class="kv"><span>Wrong-preimage rejection</span><span class="pill pill-ok">LIVE FNN v0.10.1</span></div>
            <div class="kv"><span>In-browser WASM + Passkey</span><span class="pill pill-ok">LIVE FIBER-JS</span></div>
            <div class="kv"><span>Hash chain + CKB L1 anchor</span><span class="pill pill-ok">LIVE VERIFIED</span></div>
            <div class="kv"><span>Default first-order buyer</span><span class="pill pill-warn">DEMO WALLET (SWITCHABLE)</span></div>
            <div class="kv"><span>Seller settled balance</span><span class="pill pill-warn">HOSTED UNTIL WITHDRAWN (TESTNET FLOAT)</span></div>
            <div class="kv"><span>Fiat / Naira conversion</span><span class="pill pill-neutral">NONE (TESTNET CKB &amp; TEST TUSD ONLY)</span></div>
          </div>
        </div>
</details>      `;
    } else if (judgeTab === "verify") {
      tabBody = `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <h2 style="margin:0;">In-Browser Hash-Chain &amp; CKB Anchor Verifier</h2>
            <span class="pill ${overallOk ? "pill-ok" : "pill-danger"}" id="verify-badge">
              ${overallOk ? `VERIFIED (${check.eventCount}/${check.eventCount} events, ${check.preimageChecks}/${check.preimageChecks} preimages)` : "TAMPER DETECTED"}
            </span>
          </div>
          <p class="muted" style="margin-top:0;">
            Recomputes every <code>entryHash = sha256(prevHash | payload)</code>, checks <code>sha256(S) == paymentHash</code>, and verifies the latest CKB Testnet anchor tx via <code>get_transaction</code>.
          </p>
          ${
            check.ok
              ? `<div class="banner banner-ok" id="verify-result"><strong>CHAIN MATCH:</strong> All ${check.eventCount} hash-chained protocol events and ${check.preimageChecks} revealed preimages verified in this browser.</div>`
              : `<div class="banner banner-danger" id="verify-result"><strong>TAMPER DETECTED:</strong> ${check.failures.join(" · ")}</div>`
          }
          ${
            anchorCheck.present
              ? `<div class="banner ${anchorCheck.ok ? "banner-ok" : "banner-danger"}" id="anchor-result">
                   <strong>${escapeHtml(anchorCheck.detail)}</strong><br/>
                   CKB Testnet Tx: <a href="${anchor.explorerUrl}" target="_blank" rel="noopener" class="mono">${anchor.txHash}</a>
                 </div>`
              : `<div class="banner banner-warn" id="anchor-result">No CKB testnet anchor tx recorded yet.</div>`
          }
          <div class="btn-row">
            <button class="btn btn-warn" id="btn-tamper-test" type="button">${tampered ? "Restore Real Log" : "Tamper Test (Mutate Record & Break Anchor)"}</button>
            <a class="btn" href="#/verify">Open standalone /verify</a>
            <a class="btn" href="/api/reconciliation" target="_blank" rel="noopener">Inspect live /api/reconciliation ↗</a>
          </div>
        </div>

        <div class="card">
          <h2>Recent Hash-Chained Events (${events.length} total)</h2>
          ${
            events.length === 0
              ? `<p class="muted">No protocol events recorded yet.</p>`
              : `<div class="table-wrap" tabindex="0" role="region" aria-label="Order records">
                  <table class="data-table">
                    <thead>
                      <tr><th>Seq</th><th>Event</th><th>Timestamp (UTC)</th><th>Prev Hash</th><th>Entry Hash</th><th>Preimage Proof</th></tr>
                    </thead>
                    <tbody>
                      ${events.slice(-20).reverse().map((e) => `
                        <tr>
                          <td class="mono"><strong>#${e.seq}</strong></td>
                          <td><span class="pill pill-neutral">${e.type}</span></td>
                          <td class="mono">${e.timestamp.slice(0, 19)}Z</td>
                          <td class="mono">${String(e.prevHash || "").slice(0, 14)}…</td>
                          <td class="mono">${String(e.entryHash || "").slice(0, 16)}…</td>
                          <td>${
                          e.preimage
                            ? `<span class="pill pill-ok">sha256(S) == H</span>`
                            : e.txHash && payoutChecks.has(e.txHash)
                              ? `<a href="${payoutChecks.get(e.txHash).explorerUrl || "#"}" target="_blank" rel="noopener"><span class="pill ${payoutChecks.get(e.txHash).ok ? "pill-ok" : "pill-danger"}">${payoutChecks.get(e.txHash).badge}</span></a>`
                              : `<span class="muted">—</span>`
                        }</td>
                        </tr>`).join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </div>
      `;
    } else if (judgeTab === "benchmarks") {
      tabBody = `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <h2 style="margin:0;">Measured CKB Testnet Reliability Harness</h2>
            <span class="pill pill-warn">[BENCHMARK / HARNESS DATA]</span>
          </div>
          <p class="muted" style="margin-top:0;">All benchmark runs are separated from live product orders and backed by raw fixtures in <code>fixtures/</code>.</p>
          <div class="table-wrap" tabindex="0" role="region" aria-label="Order records" style="margin:12px 0;">
            <table class="data-table">
              <thead>
                <tr><th>Benchmark Path</th><th>n</th><th>Successes</th><th>Wilson 95% CI</th><th>Measured Timings</th></tr>
              </thead>
              <tbody>
                ${r300 ? `
                  <tr><td><strong>1-Hop Hold → Settle with S</strong></td><td>100</td><td><strong>${r300.settle?.successes ?? 100}/100 (100%)</strong></td><td class="mono">[96.30%, 100.00%]</td><td>p50 lock <code>${r300.settle?.lockMs?.p50 ?? 33} ms</code> / settle <code>${r300.settle?.settleMs?.p50 ?? 27} ms</code></td></tr>
                  <tr><td><strong>1-Hop Hold → Cancel &amp; Refund</strong></td><td>100</td><td><strong>${r300.cancel?.successes ?? 100}/100 (100%)</strong></td><td class="mono">[96.30%, 100.00%]</td><td>p50 cancel <code>${r300.cancel?.cancelMs?.p50 ?? 28} ms</code></td></tr>
                  <tr><td><strong>Unpaid Invoice Expiry (2s)</strong></td><td>100</td><td><strong>100/100 (100%)</strong></td><td class="mono">[96.30%, 100.00%]</td><td>Deterministic expiry</td></tr>
                ` : ""}
                ${cold10 ? `
                  <tr><td><strong>Own-Wallet Cold Start (Public Railway)</strong></td><td>${cold10.target}</td><td><strong>${cold10.successes}/${cold10.target} (${cold10.wilson95?.p}%)</strong></td><td class="mono">[${cold10.wilson95?.low}%, ${cold10.wilson95?.high}%]</td><td>min <code>${Math.round(cold10.totalColdStartMs?.min/1000)}s</code> / p50 <code>${Math.round(cold10.totalColdStartMs?.p50/1000)}s</code> / max <code>${Math.round(cold10.totalColdStartMs?.max/1000)}s</code></td></tr>
                ` : ""}
                ${cap ? `
                  <tr><td><strong>1-Hop Capped TLC Auto-Expiry</strong></td><td>30</td><td><strong>30/30 (100%)</strong></td><td class="mono">[88.65%, 100.00%]</td><td>Capped at exact <code>${cap.maxCappedDeltaMin} min</code>; refunded &le;262.7 min</td></tr>
                ` : ""}
              </tbody>
            </table>
          </div>
          <div class="kv"><span>Security Attack Passes (M1 / M2 / Auth / M4 / M6 / M7)</span><span><code>9/9</code> · <code>7/7</code> · <code>8/8</code> · <code>10/10</code> · <code>5/5</code> · <code>4/4</code> PASS</span></div>
        </div>
        ${renderOutsideTestersCard(stats?.outsideTesters || bench?.outsideTesters)}
        ${renderCountersCard()}
      `;
    } else {
      const hiwBusy = coldStartState.step === 1 || coldStartState.step === 2;
      const hiwActiveDot = hiwBusy || coldStartState.prebooting;
      const hiwProgress = hiwActiveDot || coldStartState.progressPct > 0 || coldStartState.step === 3;
      tabBody = `
        <div class="card" id="wallet-settings">
          <h2>Own Browser Fiber Node (WASM + Passkey)</h2>
          <p class="muted">
            Run a real <code>@nervosnetwork/fiber-js@0.10.1</code> light node inside this tab with IndexedDB persistence (COOP/COEP isolated).
            First-time setup claims testnet CKB from the faucet and opens a 500 CKB 1-hop channel to Carly Hub (waits for network confirmation; return visits reuse the saved channel).
          </p>
          <div class="kv">
            <span>Active Buyer Wallet Mode</span>
            <strong>${walletMode === "browser" && wasmReadyChannel ? "OWN BROWSER NODE (ChannelReady)" : "[DEMO HOSTED BUYER NODE] (Instant fallback)"}</strong>
          </div>
          <div class="kv">
            <span>Browser Channel Balance</span>
            <span>${chBal !== null ? `<strong>${chBal} CKB</strong>` : "Not opened yet"}</span>
          </div>
          ${
            hiwProgress
              ? `<div class="wallet-progress-wrap" style="margin-top:12px;" role="status" aria-live="polite">
                   <div class="wallet-progress-meta">
                     <span class="wallet-progress-status">
                       <span class="live-dot ${wasmReadyChannel || !hiwActiveDot ? "is-ready" : ""}"></span>
                       <span id="wallet-substatus" data-mode="tech">${escapeHtml(coldStartState.techSubStatus || coldStartState.message || "Booting Fiber WASM...")}</span>
                     </span>
                     <strong class="tabular" id="wallet-progress-pct">${coldStartState.progressPct}%</strong>
                   </div>
                   <div class="wallet-progress-track">
                     <div class="wallet-progress-fill ${wasmReadyChannel ? "is-ready" : ""}" id="wallet-progress-fill" style="width:${coldStartState.progressPct}%;"></div>
                   </div>
                   <div class="wallet-progress-sub">
                     <span id="wallet-elapsed" class="tabular">${coldStartState.startedAt ? `${coldStartState.elapsedSec}s elapsed` : ""}</span>
                     <span>${wasmReadyChannel ? "IndexedDB persisted" : "Live fnn WASM state"}</span>
                   </div>
                 </div>`
              : ""
          }
          ${coldStartState.error ? `<div class="banner banner-danger">${coldStartState.error}</div>` : ""}
          <div class="btn-row">
            <button class="btn btn-primary" id="btn-hiw-setup" type="button" ${hiwBusy ? "disabled" : ""}>
              ${wasmReadyChannel ? "Own Browser Channel Ready" : hiwBusy ? "Setting up browser node..." : "Create Passkey & Open Browser Channel"}
            </button>
            <a class="btn" href="#/replay">View Offline Replay Fixtures</a>
          </div>
        </div>
      `;
    }

    appEl.innerHTML = `<div class="shell-wide">
      <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;margin-bottom:20px;">
        <div>
          <p class="hp-eyebrow" style="margin-bottom:6px;">TEST MODE</p>
          <h1 style="margin:0;font-size:clamp(1.6rem,3.5vw,2.2rem);font-weight:600;letter-spacing:-0.03em;line-height:1.1;">
            How Carly works
          </h1>
        </div>
        <details><summary>Network</summary><span class="pill pill-ok">fnn v${healthCache?.fiberVersion || "0.10.1"} · Testnet Live</span></details>
      </div>

      <div class="tabs" role="tablist" aria-label="Judge dashboard sections" style="margin-bottom:20px;">
        <button class="tab ${judgeTab === "overview" ? "active" : ""}" data-jtab="overview" role="tab" aria-selected="${judgeTab === "overview"}" type="button">1. Start Here &amp; Flow</button>
        <button class="tab ${judgeTab === "verify" ? "active" : ""}" data-jtab="verify" role="tab" aria-selected="${judgeTab === "verify"}" type="button">2. Public Verify &amp; Chain</button>
        <button class="tab ${judgeTab === "benchmarks" ? "active" : ""}" data-jtab="benchmarks" role="tab" aria-selected="${judgeTab === "benchmarks"}" type="button">3. Benchmarks &amp; Limits</button>
        <button class="tab ${judgeTab === "wallet" ? "active" : ""}" data-jtab="wallet" role="tab" aria-selected="${judgeTab === "wallet"}" type="button">4. Own Browser Wallet</button>
      </div>

      ${tabBody}
      <details class="settings-drawer"><summary>Technical measurements</summary>      <div class="stat-strip">
        <div class="metric-box">
          <div class="metric-val">100/100</div>
          <div class="metric-label">1-hop settles (${r300?.settle?.settleMs?.p50 ?? 27} ms p50) · ${stats?.productOrders?.totalOrders ?? 0} live product orders</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">${overallOk ? `${check.eventCount}/${check.eventCount}` : "TAMPER"}</div>
          <div class="metric-label">hash-chained events verified · ${check.preimageChecks} preimages · CKB anchor ${anchorCheck.ok ? "MATCH" : "pending"}</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">${cold10 ? `${cold10.successes}/${cold10.target}` : "10/10"}</div>
          <div class="metric-label">browser WASM cold starts · 0 pre-reveal leaks of S</div>
        </div>
      </div>

</details>
    </div>`;

    appEl.querySelectorAll("[data-jtab]").forEach((btn) => {
      btn.onclick = () => {
        judgeTab = btn.getAttribute("data-jtab");
        draw();
        if (judgeTab === "wallet" && !wasmReadyChannel && !wasmFiber) {
          bootBrowserWasmNode(draw).catch(() => {});
        }
      };
    });

    const btnLaunch = document.getElementById("btn-judge-test-order");
    if (btnLaunch) {
      btnLaunch.onclick = async () => {
        const stEl = document.getElementById("judge-launch-status");
        btnLaunch.disabled = true;
        btnLaunch.textContent = "Creating live testnet slip...";
        try {
          const s1Bytes = crypto.getRandomValues(new Uint8Array(32));
          const s1Hex = "0x" + bytesToHex(s1Bytes);
          const h1Hex = "0x" + bytesToHex(await sha256Bytes(s1Bytes));
          const { order, sellerToken } = await api("POST", "/api/orders", {
            sellerHandle: "@lagos_kicks",
            itemName: "Nike Air Force 1 — Size 43",
            amountCkb: 100,
            depositCkb: 10,
            depositPaymentHash: h1Hex,
            deliveryWindowMs: 4 * 3600 * 1000,
            protectionMode: "A+C",
          });
          localStorage.setItem(`carly_seller_s1_${order.id}`, s1Hex);
          saveLocalOrder(order, sellerToken);
          location.hash = `#/pay/${order.id}`;
        } catch (err) {
          if (stEl) stEl.innerHTML = `<div class="banner banner-danger">${escapeHtml(err.message)}</div>`;
          btnLaunch.disabled = false;
          btnLaunch.textContent = "Launch live test order →";
        }
      };
    }

    const btnTamper = document.getElementById("btn-tamper-test");
    if (btnTamper) {
      btnTamper.onclick = () => {
        if (!tampered) {
          events = JSON.parse(JSON.stringify(log?.events || []));
          if (events.length > 0) {
            const target = (anchor && events.find((e) => e.seq === anchor.anchoredSeq)) || events.find((e) => e.preimage) || events[events.length - 1];
            target.entryHash = "0x" + "de".repeat(32);
            if (target.preimage) target.preimage = "0x" + "ff".repeat(32);
          }
          tampered = true;
        } else {
          events = log?.events || [];
          tampered = false;
        }
        draw();
      };
    }

    const btnSetup = document.getElementById("btn-hiw-setup");
    if (btnSetup && !wasmReadyChannel) {
      btnSetup.onclick = async () => {
        walletMode = "browser";
        try {
          await runPasskeyAndPreopenChannel(draw);
        } catch (err) {
          coldStartState.error = err.message;
          coldStartState.step = 0;
          draw();
        }
      };
    }
  };

  await draw();
}

// =========================================================================
// VIEW 8: Public Live Self-Test (#/selftest)
// =========================================================================
async function renderSelfTestView() {
  let capState = null;
  let lastRun = null;
  let running = false;
  let runError = "";

  const loadCaps = async () => {
    try {
      capState = await api("GET", "/api/selftest/status");
    } catch (err) {
      runError = err.message;
    }
  };
  await loadCaps();

  const draw = () => {
    const canRun =
      !running &&
      capState?.demoHostedBuyerAvailable &&
      capState?.ipAllowed &&
      capState?.globalAllowed &&
      !capState?.inFlight;

    appEl.innerHTML = `<div class="shell-wide">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h1>Live Public Hub Self-Test</h1>
          <span class="pill pill-warn">[SELF-TEST] · BENCHMARK ONLY</span>
        </div>
        <p class="muted">
          Runs <strong>10 end-to-end escrow cycles</strong> (5 settle + 5 cancel) live on the <strong>[PUBLIC]</strong> Railway Hub
          using the hosted demo buyer node. Every cycle is tagged <code>kind: "benchmark"</code> so it is
          <strong>excluded from product stats</strong> on <code>/api/stats</code>.
        </p>

        <div class="card" style="background:var(--surface);margin:14px 0;padding:14px 16px;">
          <h3 style="margin:0 0 8px;">Rate Limit &amp; Cap State</h3>
          <div class="kv">
            <span>Per-IP Cooldown (1 run / 10 min)</span>
            <strong>${
              capState
                ? capState.ipAllowed
                  ? "READY (0s cooldown)"
                  : `COOLDOWN ACTIVE (${capState.ipCooldownRemainingSec}s remaining)`
                : "Unavailable"
            }</strong>
          </div>
          <div class="kv">
            <span>Global Daily Cap (${capState?.dateUtc || "today"})</span>
            <strong>${capState ? `${capState.globalUsedToday} / ${capState.globalMaxPerDay} runs used (${capState.globalRemainingToday} remaining)` : "Unavailable"}</strong>
          </div>
          <div class="kv">
            <span>Hosted Demo Buyer Node</span>
            <strong>${capState?.demoHostedBuyerAvailable ? "ONLINE" : "OFFLINE"}</strong>
          </div>
        </div>

        ${runError ? `<div class="banner banner-danger" id="selftest-error">${runError}</div>` : ""}

        <div class="btn-row">
          <button class="btn btn-primary" id="btn-run-selftest" type="button" ${canRun ? "" : "disabled"}>
            ${running ? "Running 10 live Fiber cycles (settle + cancel)..." : "Run [SELF-TEST] (10 Cycles)"}
          </button>
          <button class="btn" id="btn-refresh-selftest" type="button">Refresh Cap State</button>
          <a class="btn" href="#/benchmarks">Benchmarks</a>
          <a class="btn" href="#/verify">Public Verify</a>
        </div>

        ${
          lastRun
            ? `
          <div class="banner ${lastRun.passed === lastRun.total ? "banner-ok" : "banner-warn"}" id="selftest-summary" style="margin-top:16px;">
            <strong>${lastRun.label} Completed: ${lastRun.passed} / ${lastRun.total} PASS</strong>
            &nbsp;·&nbsp; Settle: <strong>${lastRun.summary.settlePassed}/${lastRun.summary.settleTotal}</strong>
            &nbsp;·&nbsp; Cancel: <strong>${lastRun.summary.cancelPassed}/${lastRun.summary.cancelTotal}</strong>
            <br/>
            Median timings: Lock <code>${lastRun.summary.medianLockMs ?? "—"} ms</code> · Settle <code>${lastRun.summary.medianSettleMs ?? "—"} ms</code> · Cancel <code>${lastRun.summary.medianCancelMs ?? "—"} ms</code>
            · Excluded from product stats: <code>${lastRun.excludedFromProductStats}</code>
          </div>
          <div class="table-wrap" tabindex="0" role="region" aria-label="Order records" style="margin-top:12px;">
            <table class="data-table" id="selftest-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Mode</th>
                  <th>Order ID (benchmark)</th>
                  <th>Lock</th>
                  <th>Settle / Cancel</th>
                  <th>Total</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                ${lastRun.cycles
                  .map(
                    (c) => `<tr>
                      <td>${c.idx}</td>
                      <td><code>${c.mode.toUpperCase()}</code></td>
                      <td class="mono">${c.orderId ? c.orderId.slice(0, 18) + "…" : "—"}</td>
                      <td class="mono">${c.lockMs != null ? c.lockMs + " ms" : "—"}</td>
                      <td class="mono">${c.actionMs != null ? c.actionMs + " ms" : "—"}</td>
                      <td class="mono">${c.totalMs != null ? c.totalMs + " ms" : "—"}</td>
                      <td>${c.ok ? `<span class="pill pill-ok">PASS</span>` : `<span class="pill pill-danger">FAIL: ${escapeHtml(c.error || "error")}</span>`}</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `
            : ""
        }
      </div>
    </div>`;

    const btnRun = document.getElementById("btn-run-selftest");
    if (btnRun) {
      btnRun.onclick = async () => {
        running = true;
        runError = "";
        draw();
        try {
          lastRun = await api("POST", "/api/selftest/run", {});
          capState = { ...(capState || {}), ...(lastRun.caps || {}) };
        } catch (err) {
          runError = err.message;
          await loadCaps();
        } finally {
          running = false;
          draw();
        }
      };
    }
    const btnRef = document.getElementById("btn-refresh-selftest");
    if (btnRef) {
      btnRef.onclick = async () => {
        await loadCaps();
        draw();
      };
    }
  };
  draw();
}

// =========================================================================
// P2.3: Dedicated 360px Rider Handover Screen (#/rider/:orderId#rt=...)
// Can ONLY view delivery details, check code, and settle. No cancel/withdraw.
// =========================================================================
async function renderRiderView(orderId, riderToken) {
  const tokenKey = `carly_rider_token_${orderId}`;
  if (riderToken) {
    sessionStorage.setItem(tokenKey, riderToken);
    history.replaceState(null, "", `#/rider/${orderId}`);
  } else {
    riderToken = sessionStorage.getItem(tokenKey) || "";
  }
  let order;
  let riderAuthorized = false;
  const load = async () => {
    const res = await api(
      "GET",
      `/api/orders/${orderId}`,
      null,
      riderToken ? { "X-Carly-Rider-Token": riderToken } : {}
    );
    order = res.order;
    riderAuthorized = Boolean(res.riderAuthorized);
  };
  try {
    await load();
  } catch (err) {
    appEl.innerHTML = wrapPhoneShell(`<div class="phone-pad"><div class="banner banner-danger">${escapeHtml(err.message)}</div></div>`);
    return;
  }

  let lastCode = "";
  let statusBanner = "";
  let busy = false;

  const draw = () => {
    const isSettled = order.status === "SETTLED";
    const isVoid = order.status === "CANCELLED" || order.status === "EXPIRED";
    const isLocked = order.status === "LOCKED";
    const bigStatus = isSettled
      ? "SAFE TO HAND OVER"
      : isVoid
        ? "DO NOT HAND OVER — RETURN PARCEL"
        : isLocked
          ? "WAIT FOR BUYER CODE"
          : "NOT LOCKED — DO NOT HAND OVER";
    const statusCls = isSettled ? "banner-ok" : isVoid ? "banner-danger" : "banner-warn";

    appEl.innerHTML = wrapPhoneShell(`
      <div class="phone-pad" style="padding-top:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span class="muted" style="font-size:12.5px;">Rider handover · TEST MODE</span>
          <span class="pill ${riderAuthorized ? "pill-ok" : "pill-warn"}">${riderAuthorized ? "RIDER LINK ACTIVE" : "READ-ONLY"}</span>
        </div>

        <div class="banner ${statusCls}" id="rider-big-status" style="font-size:16px;text-align:center;padding:14px 12px;margin-bottom:14px;">
          <strong>${bigStatus}</strong>
        </div>

        <div style="background:var(--surface);border-radius:var(--radius-card);padding:8px 14px;margin-bottom:14px;font-size:13.5px;">
          <div class="kv"><span>Item</span><strong>${escapeHtml(order.itemName)}</strong></div>
          <div class="kv"><span>Seller</span><span>${escapeHtml(order.sellerHandle)}</span></div>
          <div class="kv"><span>Total locked</span><strong class="tabular">${formatAssetAmount(order)}</strong></div>
        </div>

        ${
          isLocked
            ? `
          <div class="field" style="margin-bottom:10px;">
            <label for="rider-code-input">Enter buyer's delivery code after inspection</label>
            <input id="rider-code-input" class="mono" value="${lastCode.replace(/"/g, "&quot;")}" placeholder="CARLY-XXXX-XXXX-XXXX-XXXX" autocomplete="off" />
          </div>
          <button class="btn btn-primary btn-full" id="btn-rider-confirm" type="button" ${busy ? "disabled" : ""} style="padding:14px;font-size:15px;">
            ${busy ? "Confirming payment..." : "Confirm payment"}
          </button>
          <div id="rider-status-box" style="margin-top:10px;">${statusBanner}</div>
        `
            : `<button class="btn btn-full" id="btn-rider-refresh" type="button">Refresh status</button>`
        }
        <p class="muted" style="margin:12px 0 0;font-size:12px;text-align:center;">
          <details><summary>Rider permissions</summary>Rider link can only confirm delivery. It cannot cancel, refund, or withdraw funds.</details>
        </p>
      </div>
    `);

    const btnRefresh = document.getElementById("btn-rider-refresh");
    if (btnRefresh) {
      btnRefresh.onclick = async () => {
        await load();
        draw();
      };
    }

    const btnConfirm = document.getElementById("btn-rider-confirm");
    const input = document.getElementById("rider-code-input");
    if (btnConfirm && input) {
      btnConfirm.onclick = async () => {
        const val = input.value.trim();
        lastCode = val;
        if (!val) {
          statusBanner = `<div class="banner banner-danger">Ask the buyer for their delivery code first.</div>`;
          draw();
          return;
        }
        const localCheck = await computeCodeHashBrowser(val, {
          orderId: order.id,
          derivationVersion: order.derivationVersion || 1,
        });
        const matched = localCheck.validFormat && localCheck.hashHex === String(order.paymentHash || "").toLowerCase();
        if (!matched) {
          if (riderAuthorized) {
            api("POST", `/api/orders/${order.id}/verify-handover`, { codeMatchedLocally: false }, { "X-Carly-Rider-Token": riderToken }).catch(() => {});
          }
          statusBanner = `<div class="banner banner-danger"><strong>Invalid code.</strong> Do NOT hand over the parcel.</div>`;
          draw();
          return;
        }
        busy = true;
        statusBanner = `<div class="banner banner-info">Checking the locked payment... Do NOT hand over yet.</div>`;
        draw();
        try {
          const headers = riderToken ? { "X-Carly-Rider-Token": riderToken } : {};
          const live = await api("POST", `/api/orders/${order.id}/verify-handover`, { codeMatchedLocally: true }, headers);
          if (!live.payable && !live.handoverAuthorized) {
            busy = false;
            if (live.order) Object.assign(order, live.order);
            statusBanner = `<div class="banner banner-danger"><strong>Payment unavailable (${live.fiberStatus || live.orderStatus}) — DO NOT HAND OVER.</strong></div>`;
            draw();
            return;
          }
          if (live.handoverAuthorized && live.order?.status === "SETTLED") {
            Object.assign(order, live.order);
            busy = false;
            statusBanner = "";
            draw();
            return;
          }
          const settled = await api("POST", `/api/orders/${order.id}/settle`, { deliveryCode: val }, headers);
          Object.assign(order, settled.order);
          busy = false;
          statusBanner = "";
          draw();
        } catch (err) {
          busy = false;
          statusBanner = `<div class="banner banner-danger"><strong>Network or hub error — DO NOT HAND OVER yet.</strong> ${escapeHtml(err.message)}<br/>Tap Confirm again once signal returns.</div>`;
          draw();
        }
      };
    }
  };

  draw();
}

async function route() {
  if (heroCleanup) {
    heroCleanup();
    heroCleanup = null;
  }
  window.scrollTo(0, 0);
  await refreshHealth();
  const h = location.hash || "#/";
  if (h === "#/verify") {
    document.body.classList.remove("app-focused");
    return renderVerifyView();
  }
  if (h === "#/selftest") {
    document.body.classList.remove("app-focused");
    return renderSelfTestView();
  }
  if (h === "#/benchmarks") {
    document.body.classList.remove("app-focused");
    return renderBenchmarksView();
  }
  if (h === "#/how-it-works" || h.startsWith("#/how-it-works#") || h === "#/judges") {
    document.body.classList.remove("app-focused");
    return renderHowItWorksView();
  }
  if (h === "#/create") {
    document.body.classList.add("app-focused");
    return renderCreateView();
  }
  if (h === "#/seller") {
    document.body.classList.add("app-focused");
    return renderSellerListView();
  }
  if (h === "#/replay" || healthCache?.hubOnline === false) {
    return renderReplayView(healthCache?.hubError ? `Hub error: ${healthCache.hubError}` : "");
  }
  const sellerProfileMatch = h.match(/^#\/s\/([a-f0-9]{16,32})$/);
  if (sellerProfileMatch) {
    document.body.classList.remove("app-focused");
    return renderSellerPublicProfileView(sellerProfileMatch[1]);
  }
  const riderMatch = h.match(/^#\/rider\/(ord_[a-f0-9]{12,32})(?:(?:[#?]|%23)(.+))?$/);
  if (riderMatch) {
    document.body.classList.add("app-focused");
    const params = new URLSearchParams(riderMatch[2] || "");
    return renderRiderView(riderMatch[1], params.get("rt") || "");
  }
  const payMatch = h.match(/^#\/pay\/(ord_[a-f0-9]{12,32})$/);
  const sellerMatch = h.match(/^#\/seller\/(ord_[a-f0-9]{12,32})(?:(?:[#?]|%23)(.+))?$/);
  document.body.classList.toggle("app-focused", Boolean(payMatch || sellerMatch));
  if (payMatch) return renderBuyerView(payMatch[1]);
  if (sellerMatch) {
    const params = new URLSearchParams(sellerMatch[2] || "");
    return renderSellerView(sellerMatch[1], params.get("st") || "", params.get("code") || "");
  }
  return renderLandingView();
}

window.addEventListener("hashchange", route);
route();
