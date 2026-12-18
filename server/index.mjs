import { WebhookOutbox } from "../packages/escrow-core/webhook-outbox.mjs";
/**
 * Carly API Server — Hardened for Public VPS Deployment (fnn v0.10.1 Hub-Hosted Seller)
 *
 * Includes:
 * - Per-IP sliding-window rate limiting (60/min general, 5/min faucet & order creation)
 * - /api/health with persistent uptime log (data/uptime.log) & 60s background Fiber watchdog
 * - Testnet faucet with automatic L1 CKB fallback if faucet-api.nervos.org fails/rate-limits
 * - Zero private key logging; S is never accepted on /invoice
 */

import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { ccc } from "@ckb-ccc/core";
import { FiberClient, FiberRpcError } from "../packages/escrow-core/fiber-client.mjs";
import { EscrowService } from "../packages/escrow-core/escrow-service.mjs";
import { PayoutService, validateTestnetAddressAndMinCapacity } from "../packages/escrow-core/payout-service.mjs";
import { buildFinancialReconciliation } from "../packages/escrow-core/reconciliation.mjs";

const PORT = Number(process.env.PORT || process.env.CARLY_API_PORT || 4000);
const BIND_HOST = process.env.CARLY_BIND_HOST || "::";
const DATA_DIR = path.resolve(process.env.CARLY_DATA_DIR || "data");
const WEB_DIST_DIR = path.resolve(process.env.CARLY_WEB_DIST_DIR || "web/dist");
const SELLER_FIBER_RPC = process.env.CARLY_SELLER_FIBER_RPC || "http://127.0.0.1:8237";
const DEMO_BUYER_FIBER_RPC = process.env.CARLY_DEMO_BUYER_FIBER_RPC ?? "http://127.0.0.1:8227";
const HUB_RPC_TOKEN = process.env.CARLY_HUB_RPC_TOKEN || null;
const HUB_WS_DOMAIN = process.env.CARLY_HUB_WS_DOMAIN || "";
const HUB_WS_MULTIADDR_OVERRIDE = process.env.CARLY_HUB_WS_MULTIADDR || "";
const FAUCET_FALLBACK_KEY_PATH = process.env.CARLY_FAUCET_FALLBACK_KEY_PATH || "nodes/udt-minter.key";
const FAUCET_FALLBACK_KEY_ENV = process.env.CARLY_FAUCET_FALLBACK_KEY || "";
const PAYOUT_KEY_ENV = process.env.CARLY_PAYOUT_KEY || "";
const PAYOUT_KEY_PATH = process.env.CARLY_PAYOUT_KEY_PATH || "nodes/payout-float.key";
const DEMO_PAYOUT_ADDRESS = process.env.CARLY_DEMO_PAYOUT_ADDRESS || "ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqtluwtr2kvklhu2q5kz9fsedtmsvummjtqrm4tu0";
const PAYOUT_SALT = process.env.CARLY_PAYOUT_SALT || (fs.existsSync("nodes/payout-salt.key") ? fs.readFileSync("nodes/payout-salt.key", "utf8").trim() : "carly-local-testnet-salt");

// Fixed upstream CKB testnet RPC + strict allowlist & caps
const FIXED_CKB_RPC_URL = "https://testnet.ckbapp.dev/";
const MAX_CKB_RPC_BYTES = 64 * 1024; // 64 KB
const CKB_RPC_RPM_PER_IP = Number(process.env.CARLY_CKB_RPC_RPM || 3000);
const ALLOWED_CKB_RPC_METHODS = new Set([
  "get_tip",
  "get_indexer_tip",
  "get_tip_block_number",
  "get_tip_header",
  "get_header",
  "get_header_by_number",
  "get_block",
  "get_block_by_number",
  "get_block_hash",
  "get_block_median_time",
  "get_transaction",
  "get_transaction_proof",
  "get_live_cell",
  "get_cells",
  "get_cells_capacity",
  "get_transactions",
  "get_epoch_by_number",
  "get_current_epoch",
  "get_blockchain_info",
  "get_fee_rate_statistics",
  "get_fee_rate_statics",
  "get_consensus",
  "local_node_info",
  "send_transaction",
  "test_tx_pool_accept",
]);

// Daily caps for faucet, reserve fallback (testnet-only), and demo-buyer funding
// Sized so multiple judges sharing hackathon Wi-Fi / NAT are not locked out.
const DAILY_CAPS = {
  faucetPerIpPerDay: Number(process.env.CARLY_FAUCET_PER_IP_DAY || 15),
  faucetGlobalPerDay: Number(process.env.CARLY_FAUCET_GLOBAL_DAY || 60),
  faucetReserveFallbackPerDay: Number(process.env.CARLY_FAUCET_RESERVE_DAY || 25),
  faucetReserveCkbPerSend: 600, // Hard testnet-only per-send cap
  demoBuyerPerIpPerDay: Number(process.env.CARLY_DEMO_BUYER_PER_IP_DAY || 100),
  demoBuyerGlobalPerDay: Number(process.env.CARLY_DEMO_BUYER_GLOBAL_DAY || 500),
  demoBuyerMaxOrderCkb: Number(process.env.CARLY_DEMO_BUYER_MAX_CKB || 150),
  maxOpenOrdersPerIp: Number(process.env.CARLY_MAX_OPEN_ORDERS_PER_IP || 200),
  maxTotalOpenOrders: Number(process.env.CARLY_MAX_TOTAL_OPEN_ORDERS || 2000),
  selfTestPerIpCooldownMs: Number(process.env.CARLY_SELFTEST_COOLDOWN_MS || 10 * 60 * 1000),
  selfTestGlobalPerDay: Number(process.env.CARLY_SELFTEST_GLOBAL_DAY || 12),
  selfTestCyclesPerRun: 10,
};

const selfTestLastRunByIp = new Map(); // ip -> timestampMs
let selfTestInFlight = false;

function loadLatestRailwayCredit() {
  try {
    const limitsPath = path.resolve("docs/LIMITS.md");
    if (!fs.existsSync(limitsPath)) return null;
    const text = fs.readFileSync(limitsPath, "utf8");
    const rows = [...text.matchAll(/^\|\s*(20\d{2}-\d{2}-\d{2})\s*\|\s*([^|]+)\|\s*\$([0-9.]+)\s*\|\s*\$([0-9.]+)\s*\|\s*\$([0-9.]+)\s*\(([0-9.]+)%\s*used\)\s*\|\s*([^|]+)\|/gm)];
    if (!rows.length) return null;
    const last = rows[rows.length - 1];
    return {
      dateUtc: last[1].trim(),
      plan: last[2].trim(),
      usedUsd: Number(last[3]),
      creditUsd: Number(last[4]),
      remainingUsd: Number(last[5]),
      usedPct: Number(last[6]),
      warning: last[7].trim(),
    };
  } catch {
    return null;
  }
}

function getSelfTestCapState(ip) {
  const ds = getDailyState();
  const now = Date.now();
  const lastRun = selfTestLastRunByIp.get(ip) || 0;
  const elapsedMs = now - lastRun;
  const ipCooldownRemainingSec = lastRun && elapsedMs < DAILY_CAPS.selfTestPerIpCooldownMs
    ? Math.ceil((DAILY_CAPS.selfTestPerIpCooldownMs - elapsedMs) / 1000)
    : 0;
  const globalUsedToday = ds.selfTestGlobal || 0;
  const globalRemainingToday = Math.max(0, DAILY_CAPS.selfTestGlobalPerDay - globalUsedToday);
  return {
    label: "[SELF-TEST]",
    cyclesPerRun: DAILY_CAPS.selfTestCyclesPerRun,
    perIpCooldownSec: Math.round(DAILY_CAPS.selfTestPerIpCooldownMs / 1000),
    ipCooldownRemainingSec,
    ipAllowed: ipCooldownRemainingSec === 0,
    globalUsedToday,
    globalMaxPerDay: DAILY_CAPS.selfTestGlobalPerDay,
    globalRemainingToday,
    globalAllowed: globalRemainingToday > 0,
    inFlight: selfTestInFlight,
    dateUtc: ds.dateUtc,
  };
}

let lastHubVolumeUsage = null;
const VOLUME_ALERT_THRESHOLD_PCT = 70;

async function fetchHubVolumeUsage() {
  if (!HUB_RPC_TOKEN) return null;
  try {
    const base = SELLER_FIBER_RPC.replace(/\/+$/, "");
    const r = await fetch(`${base}/volume-usage`, {
      headers: { Authorization: `Bearer ${HUB_RPC_TOKEN}` },
      signal: AbortSignal.timeout(5_000),
    });
    if (!r.ok) return null;
    const vol = await r.json();
    lastHubVolumeUsage = { ...vol, checkedAt: new Date().toISOString() };
    if (typeof vol.usedPct === "number" && vol.usedPct >= VOLUME_ALERT_THRESHOLD_PCT) {
      console.warn(`[VOLUME_ALERT] Hub /data volume at ${vol.usedPct}% (>= ${VOLUME_ALERT_THRESHOLD_PCT}% threshold)!`);
    }
    return lastHubVolumeUsage;
  } catch {
    return lastHubVolumeUsage;
  }
}

// Hourly Hub volume check with 70% alert
setTimeout(() => fetchHubVolumeUsage().catch(() => {}), 8_000).unref();
setInterval(() => fetchHubVolumeUsage().catch(() => {}), 3_600_000).unref();

// On-chain CKB Testnet Log Head Anchor (commits CARLY-ANCHOR-V1|<seq>|<headHash> in outputData)
async function anchorLogHeadOnCkb() {
  const events = escrowService.getPublicVerifyLog();
  if (!events.length) {
    return { ok: false, error: "No events in log yet to anchor" };
  }
  const head = events[events.length - 1];
  const existing = escrowService.getLatestAnchor();
  if (existing && existing.anchoredSeq === head.seq && existing.anchoredHeadHash === head.entryHash) {
    return { ok: true, alreadyAnchored: true, anchor: existing };
  }
  const rawReserveKey =
    FAUCET_FALLBACK_KEY_ENV ||
    (FAUCET_FALLBACK_KEY_PATH && fs.existsSync(FAUCET_FALLBACK_KEY_PATH)
      ? fs.readFileSync(FAUCET_FALLBACK_KEY_PATH, "utf8").trim()
      : "");
  if (!rawReserveKey) {
    return { ok: false, error: "Testnet anchor key not configured" };
  }
  const keyHex = rawReserveKey.startsWith("0x") ? rawReserveKey : "0x" + rawReserveKey;
  const client = new ccc.ClientPublicTestnet();
  const signer = new ccc.SignerCkbPrivateKey(client, keyHex);
  const myLock = (await signer.getRecommendedAddressObj()).script;
  const payloadStr = `CARLY-ANCHOR-V1|${head.seq}|${head.entryHash}`;
  const payloadHex = "0x" + Buffer.from(payloadStr, "utf8").toString("hex");
  const tx = ccc.Transaction.from({
    outputs: [{ lock: myLock, capacity: ccc.fixedPointFrom(160) }],
    outputsData: [payloadHex],
  });
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer, 2000);
  const txHash = await signer.sendTransaction(tx);
  const anchor = escrowService.recordAnchor({
    txHash,
    network: "ckb-testnet",
    anchoredSeq: head.seq,
    anchoredHeadHash: head.entryHash,
    payload: payloadStr,
    anchoredAt: new Date().toISOString(),
    explorerUrl: `https://pudge.explorer.nervos.org/transaction/${txHash}`,
  });
  console.log(`[ckb-anchor] Anchored log seq=${head.seq} head=${head.entryHash.slice(0, 14)}... tx=${txHash}`);
  return { ok: true, anchor };
}

// Schedule periodic CKB testnet anchoring every 6 hours
setInterval(() => anchorLogHeadOnCkb().catch(() => {}), 6 * 3_600_000).unref();

function loadBenchmarkFixtures() {
  const readJson = (rel) => {
    try {
      return JSON.parse(fs.readFileSync(path.resolve(rel), "utf8"));
    } catch {
      return null;
    }
  };
  return {
    label: "[BENCHMARK / TESTNET HARNESS DATA — SEPARATED FROM PRODUCT ORDERS]",
    run300Harness: readJson("fixtures/pillar3/run100_summary.json"),
    railwayPublicHub300: readJson("fixtures/railway_public_hub_300.json")?.summary || null,
    oneHopCappedExpire30: readJson("fixtures/pillar3/one_hop_capped_expire_30.json"),
    m6Tusd30: readJson("fixtures/m6_tusd_30.json"),
    tlcExpiryCapTest: readJson("fixtures/pillar3/tlc_expiry_cap_test.json"),
    browserOneHop30: readJson("fixtures/pillar4/one_hop_hold_30.json"),
    railwayColdStarts10: readJson("fixtures/pillar4/railway_cold_starts_10.json"),
    m1AttackPass: readJson("fixtures/m1_attack_pass.json"),
    m2AttackPass: readJson("fixtures/m2_attack_pass.json"),
    authAttackPass: readJson("fixtures/railway_auth_attack_pass.json"),
    m4AttackPass: readJson("fixtures/m4_attack_pass.json"),
    m7AttackPass: readJson("fixtures/m7_attack_pass.json"),
  };
}

let dailyState = {
  dateUtc: new Date().toISOString().slice(0, 10),
  faucetGlobal: 0,
  faucetReserveFallbacks: 0,
  faucetByIp: {},
  demoBuyerGlobal: 0,
  demoBuyerByIp: {},
  ckbRpcAllowed: 0,
  ckbRpcBlocked: 0,
};

function getDailyState() {
  const today = new Date().toISOString().slice(0, 10);
  if (dailyState.dateUtc !== today) {
    dailyState = {
      dateUtc: today,
      faucetGlobal: 0,
      faucetReserveFallbacks: 0,
      faucetByIp: {},
      demoBuyerGlobal: 0,
      demoBuyerByIp: {},
      ckbRpcAllowed: 0,
      ckbRpcBlocked: 0,
      selfTestGlobal: 0,
    };
  }
  return dailyState;
}

fs.mkdirSync(DATA_DIR, { recursive: true });
const UPTIME_LOG_PATH = path.join(DATA_DIR, "uptime.log");

const sellerFiber = new FiberClient(SELLER_FIBER_RPC, HUB_RPC_TOKEN);
const demoBuyerFiber = DEMO_BUYER_FIBER_RPC ? new FiberClient(DEMO_BUYER_FIBER_RPC, HUB_RPC_TOKEN) : null;
const escrowService = new EscrowService({
  sellerFiber,
  demoBuyerFiber,
  dataDir: DATA_DIR,
});

function resolvePayoutKeyHex() {
  if (PAYOUT_KEY_ENV) {
    return PAYOUT_KEY_ENV.startsWith("0x") ? PAYOUT_KEY_ENV.trim() : "0x" + PAYOUT_KEY_ENV.trim();
  }
  if (fs.existsSync(PAYOUT_KEY_PATH)) {
    const raw = fs.readFileSync(PAYOUT_KEY_PATH, "utf8").trim();
    if (raw) return raw.startsWith("0x") ? raw : "0x" + raw;
  }
  return "";
}

const payoutService = new PayoutService({
  dataDir: DATA_DIR,
  payoutKeyHex: resolvePayoutKeyHex(),
  payoutSalt: PAYOUT_SALT,
  demoAddress: DEMO_PAYOUT_ADDRESS,
  ckbRpcUrl: FIXED_CKB_RPC_URL,
  onEvent: (type, details) => {
    const { orderId, ...rest } = details;
    escrowService._appendEvent(type, orderId, rest);
  },
});
payoutService.reconcilePendingPayouts().then(() => {
  // Sync any auto-forward order whose payout was interrupted on restart back to FAILED_FALLBACK
  for (const order of Object.values(escrowService.orders)) {
    if (order.payoutAddress && (order.autoForwardStatus === "CONFIGURED" || order.autoForwardStatus === "FORWARDED")) {
      const rec = payoutService.getPayoutForOrder(order.id);
      if (rec && rec.status === "FAILED") {
        escrowService.recordAutoForwardOutcome(order.id, {
          status: "FAILED_FALLBACK",
          error: rec.error || "Interrupted before broadcast completed; funds remain in hosted balance until withdrawn.",
        });
      }
    }
  }
}).catch(() => {});

const B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function base58Encode(buf) {
  let n = BigInt("0x" + buf.toString("hex"));
  let out = "";
  while (n > 0n) {
    out = B58_ALPHABET[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (const b of buf) {
    if (b === 0) out = "1" + out;
    else break;
  }
  return out;
}

function pubkeyToPeerId(pubkeyHex) {
  if (!pubkeyHex) return "";
  const pk = Buffer.from(pubkeyHex.replace(/^0x/, ""), "hex");
  const digest = crypto.createHash("sha256").update(pk).digest();
  return base58Encode(Buffer.concat([Buffer.from([0x12, 0x20]), digest]));
}

function resolveHubWsMultiaddr(nodeInfo) {
  if (HUB_WS_MULTIADDR_OVERRIDE) return HUB_WS_MULTIADDR_OVERRIDE;
  const peerId = pubkeyToPeerId(nodeInfo?.pubkey);
  if (HUB_WS_DOMAIN && peerId) {
    return `/dns4/${HUB_WS_DOMAIN}/tcp/443/wss/p2p/${peerId}`;
  }
  const wsPort = process.env.CARLY_LOCAL_WS_PORT || "8238";
  if (peerId) {
    return `/ip4/127.0.0.1/tcp/${wsPort}/ws/p2p/${peerId}`;
  }
  return `/ip4/127.0.0.1/tcp/${wsPort}/ws/p2p/QmW8rimpbyX5JytEv9FwYCeyU8fvUkgZDCULf69E7XiQCG`;
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".wasm": "application/wasm",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

const SECURITY_HEADERS = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

function serveStaticFile(res, reqPath) {
  if (!fs.existsSync(WEB_DIST_DIR)) return false;
  const safePath = path.normalize(reqPath === "/" ? "/index.html" : reqPath).replace(/^(\.\.(\/|\\|$))+/, "");
  let fullPath = path.join(WEB_DIST_DIR, safePath);
  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    fullPath = path.join(WEB_DIST_DIR, "index.html");
  }
  if (!fs.existsSync(fullPath)) return false;
  const ext = path.extname(fullPath).toLowerCase();
  const data = fs.readFileSync(fullPath);
  res.writeHead(200, {
    ...SECURITY_HEADERS,
    "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600",
  });
  res.end(data);
  return true;
}

function loadReplayFixtures() {
  const readJson = (rel) => {
    try {
      return JSON.parse(fs.readFileSync(path.resolve(rel), "utf8"));
    } catch {
      return null;
    }
  };
  return {
    mode: "REPLAY_MODE",
    disclaimer: "[REPLAY MODE — RECORDED CKB TESTNET RUNS] Displayed because live Hub is unreachable or replay was requested. All numbers come from saved real fnn v0.10.1 testnet fixtures.",
    m2LocalE2E: readJson("fixtures/m2_attack_pass.json"),
    run100Summary: readJson("fixtures/pillar3/run100_summary.json"),
    browserOneHop30: readJson("fixtures/pillar4/one_hop_hold_30.json"),
  };
}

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

// Operator-configured merchant destination. No public endpoint accepts arbitrary webhook URLs.
const webhookOutbox = new WebhookOutbox({ service: escrowService, url: process.env.CARLY_WEBHOOK_URL, secret: process.env.CARLY_WEBHOOK_SECRET });
setInterval(() => webhookOutbox.flush().catch(() => {}), 1000).unref();

// P2.1: Background expiry/reconciliation sweeper (60s, unref'd + startup sweep after 5s)
setTimeout(() => escrowService.sweepExpiredOrders().catch(() => {}), 5_000).unref();
setInterval(() => escrowService.sweepExpiredOrders().catch(() => {}), 60_000).unref();

// One-time background bootstrap: fund Hub & demo-buyer on L1 if needed and open 1-hop channel to Hub
async function ensureDemoBuyerChannel() {
  if (!demoBuyerFiber) return;
  try {
    const hubInfo = await sellerFiber.nodeInfo();
    const client = new ccc.ClientPublicTestnet();

    // 1. Ensure Hub itself has L1 CKB so it can auto-accept incoming buyer channels (100 CKB reserve per channel)
    if (hubInfo.default_funding_lock_script) {
      const hubLock = ccc.Script.from({
        codeHash: hubInfo.default_funding_lock_script.code_hash,
        hashType: hubInfo.default_funding_lock_script.hash_type,
        args: hubInfo.default_funding_lock_script.args,
      });
      const hubAddr = ccc.Address.from({ script: hubLock, prefix: "ckt" }).toString();
      const hubBal = await client.getBalanceSingle(hubLock);
      if (hubBal < ccc.fixedPointFrom(500)) {
        console.log("[hub-bootstrap] Funding Hub L1 address via testnet faucet:", hubAddr);
        await fundTestnetAddressWithFallback(hubAddr);
      } else {
        console.log("[hub-bootstrap] Hub L1 balance OK:", Number(hubBal) / 1e8, "CKB");
      }
    }

    const dChs = await demoBuyerFiber.listChannels();
    if (dChs.some((c) => ["ChannelReady", "AwaitingTxSignatures", "AwaitingChannelReady"].includes(c.state?.state_name))) {
      return;
    }
    const buyerInfo = await demoBuyerFiber.nodeInfo();
    const peerId = pubkeyToPeerId(hubInfo.pubkey);
    await demoBuyerFiber.call("connect_peer", [{ address: `/ip4/127.0.0.1/tcp/8238/p2p/${peerId}`, save: true }]);

    const lock = ccc.Script.from({
      codeHash: buyerInfo.default_funding_lock_script.code_hash,
      hashType: buyerInfo.default_funding_lock_script.hash_type,
      args: buyerInfo.default_funding_lock_script.args,
    });
    const addr = ccc.Address.from({ script: lock, prefix: "ckt" }).toString();
    let bal = await client.getBalanceSingle(lock);
    if (bal < ccc.fixedPointFrom(600)) {
      console.log("[demo-bootstrap] Funding demo-buyer L1 address via testnet faucet:", addr);
      await fundTestnetAddressWithFallback(addr);
      for (let i = 0; i < 45; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        bal = await client.getBalanceSingle(lock);
        if (bal >= ccc.fixedPointFrom(600)) break;
      }
    }
    if (bal >= ccc.fixedPointFrom(600)) {
      const opened = await demoBuyerFiber.openChannel({
        pubkey: hubInfo.pubkey,
        fundingAmountHex: "0xba43b7400", // 500 CKB
        publicChannel: false,
      });
      console.log("[demo-bootstrap] Opened 500 CKB demo-buyer -> hub channel:", opened.temporary_channel_id);
    }
  } catch (err) {
    console.warn("[demo-bootstrap] notice:", err.message);
  }
}
setTimeout(() => ensureDemoBuyerChannel().catch(() => {}), 5_000).unref();
setInterval(() => ensureDemoBuyerChannel().catch(() => {}), 45_000).unref();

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
    // Fallback: send 600 CKB directly from testnet funding reserve key (never logged, strictly capped per day)
    const ds = getDailyState();
    const rawReserveKey =
      FAUCET_FALLBACK_KEY_ENV ||
      (FAUCET_FALLBACK_KEY_PATH && fs.existsSync(FAUCET_FALLBACK_KEY_PATH)
        ? fs.readFileSync(FAUCET_FALLBACK_KEY_PATH, "utf8").trim()
        : "");
    if (rawReserveKey && ds.faucetReserveFallbacks < DAILY_CAPS.faucetReserveFallbackPerDay) {
      try {
        const keyHex = rawReserveKey.startsWith("0x") ? rawReserveKey : "0x" + rawReserveKey;
        const client = new ccc.ClientPublicTestnet();
        const signer = new ccc.SignerCkbPrivateKey(client, keyHex);
        const destLock = (await ccc.Address.fromString(address, client)).script;
        const tx = ccc.Transaction.from({
          outputs: [{ lock: destLock, capacity: ccc.fixedPointFrom(600) }],
        });
        await tx.completeInputsByCapacity(signer);
        await tx.completeFeeBy(signer, 2000);
        const txHash = await signer.sendTransaction(tx);
        ds.faucetReserveFallbacks += 1;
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
      error: `Official faucet failed (${faucetErr.message}) and reserve fallback unavailable or daily cap reached. Fund ${address} manually at https://faucet.nervos.org/`,
    };
  }
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(statusCode, {
    ...SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Carly-Seller-Token, X-Carly-Buyer-Token, X-Carly-Rider-Token, X-Carly-Order-Kind",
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
      "Access-Control-Allow-Headers": "Content-Type, X-Carly-Seller-Token, X-Carly-Buyer-Token, X-Carly-Rider-Token, X-Carly-Order-Kind",
    });
    return res.end();
  }

  const ip = getClientIp(req);
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;

  // Serve static Vite build for non-/api requests (with COOP/COEP headers)
  if (!p.startsWith("/api/")) {
    if ((req.method === "GET" || req.method === "HEAD") && serveStaticFile(res, p)) return;
    return sendJson(res, 404, { error: "Not found" });
  }

  // Apply per-IP rate limits (skip /api/health, /api/replay, /api/ckb-rpc, /api/stats, /api/verify-log, /api/benchmarks, /api/reconciliation, /api/fx-rate)
  if (p !== "/api/health" && p !== "/api/replay" && p !== "/api/ckb-rpc" && p !== "/api/stats" && p !== "/api/verify-log" && p !== "/api/benchmarks" && p !== "/api/reconciliation" && p !== "/api/selftest/status" && p !== "/api/fx-rate") {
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
    if (req.method === "POST" && p === "/api/ckb-rpc") {
      const ds = getDailyState();
      const isLoopback = ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
      const rpcLimit = isLoopback ? { allowed: true } : checkRateLimit(ip, "ckb-rpc", CKB_RPC_RPM_PER_IP, 60_000);
      if (!rpcLimit.allowed) {
        ds.ckbRpcBlocked += 1;
        return sendJson(
          res,
          429,
          { error: `CKB RPC rate limit exceeded (${CKB_RPC_RPM_PER_IP} req/min per IP)` },
          { "Retry-After": String(rpcLimit.retryAfterSec) }
        );
      }

      const chunks = [];
      let totalBytes = 0;
      for await (const c of req) {
        totalBytes += c.length;
        if (totalBytes > MAX_CKB_RPC_BYTES) {
          ds.ckbRpcBlocked += 1;
          return sendJson(res, 413, {
            error: `Payload too large (max ${MAX_CKB_RPC_BYTES} bytes)`,
          });
        }
        chunks.push(c);
      }
      const rawBody = Buffer.concat(chunks).toString("utf8");
      let parsed;
      try {
        parsed = JSON.parse(rawBody);
      } catch {
        ds.ckbRpcBlocked += 1;
        return sendJson(res, 400, { error: "Invalid JSON-RPC body" });
      }

      const calls = Array.isArray(parsed) ? parsed : [parsed];
      if (calls.length === 0 || calls.length > 25) {
        ds.ckbRpcBlocked += 1;
        return sendJson(res, 400, { error: "JSON-RPC batch must contain 1..25 calls" });
      }
      for (const call of calls) {
        if (!call || typeof call.method !== "string" || !ALLOWED_CKB_RPC_METHODS.has(call.method)) {
          ds.ckbRpcBlocked += 1;
          console.warn("[ckb-rpc] blocked method:", call?.method);
          return sendJson(res, 403, {
            error: `Disallowed CKB RPC method: ${String(call?.method ?? "missing")}`,
          });
        }
      }

      ds.ckbRpcAllowed += 1;
      const upstream = await fetch(FIXED_CKB_RPC_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: rawBody,
        signal: AbortSignal.timeout(15_000),
      });
      const text = await upstream.text();
      res.writeHead(upstream.status, {
        ...SECURITY_HEADERS,
        "Cross-Origin-Resource-Policy": "same-origin",
        "Content-Type": "application/json; charset=utf-8",
      });
      return res.end(text);
    }

    if (req.method === "GET" && p === "/api/selftest/status") {
      return sendJson(res, 200, {
        ...getSelfTestCapState(ip),
        demoHostedBuyerAvailable: Boolean(demoBuyerFiber),
      });
    }

    if (req.method === "POST" && p === "/api/selftest/run") {
      const caps = getSelfTestCapState(ip);
      if (!demoBuyerFiber) {
        return sendJson(res, 503, {
          error: "Hosted demo buyer node is unavailable on this server.",
          caps,
        });
      }
      if (selfTestInFlight) {
        return sendJson(res, 429, {
          error: "Another [SELF-TEST] run is currently in progress. Please retry in a few seconds.",
          caps,
        });
      }
      if (!caps.ipAllowed) {
        return sendJson(
          res,
          429,
          {
            error: `[SELF-TEST] Per-IP cooldown active (1 run per IP per 10 minutes). Retry in ${caps.ipCooldownRemainingSec}s.`,
            caps,
          },
          { "Retry-After": String(caps.ipCooldownRemainingSec) }
        );
      }
      if (!caps.globalAllowed) {
        return sendJson(res, 429, {
          error: `[SELF-TEST] Global daily cap reached (${caps.globalUsedToday}/${caps.globalMaxPerDay} runs today).`,
          caps,
        });
      }

      selfTestInFlight = true;
      selfTestLastRunByIp.set(ip, Date.now());
      const ds = getDailyState();
      ds.selfTestGlobal = (ds.selfTestGlobal || 0) + 1;

      const startedAtRun = new Date().toISOString();
      const cycles = [];
      const lockTimes = [];
      const settleTimes = [];
      const cancelTimes = [];
      try {
        // 10 cycles: 5 settle + 5 cancel, tagged kind: "benchmark" so excluded from product stats
        const plan = [
          "settle", "cancel", "settle", "cancel", "settle",
          "cancel", "settle", "cancel", "settle", "cancel",
        ];
        for (let i = 0; i < plan.length; i++) {
          const mode = plan[i];
          const tCycle0 = Date.now();
          const entry = {
            idx: i + 1,
            mode,
            orderId: null,
            lockMs: null,
            actionMs: null,
            totalMs: null,
            ok: false,
            error: null,
          };
          try {
            const { order } = escrowService.createOrder({
              sellerHandle: "@carly_selftest",
              itemName: `[SELF-TEST] Cycle #${i + 1} (${mode})`,
              asset: "CKB",
              amountCkb: 1,
              depositCkb: 0,
              kind: "benchmark",
              creatorIp: ip,
            });
            entry.orderId = order.id;

            const s2Bytes = crypto.randomBytes(32);
            const s2Hex = "0x" + s2Bytes.toString("hex");
            const h2Hex = "0x" + crypto.createHash("sha256").update(s2Bytes).digest("hex");

            await escrowService.issueHoldInvoice(order.id, h2Hex);

            const tLock0 = Date.now();
            await escrowService.payWithDemoHostedBuyer(order.id);
            entry.lockMs = Date.now() - tLock0;
            lockTimes.push(entry.lockMs);

            const tAct0 = Date.now();
            if (mode === "settle") {
              await escrowService.settleWithDeliveryCode(order.id, s2Hex);
              entry.actionMs = Date.now() - tAct0;
              settleTimes.push(entry.actionMs);
            } else {
              await escrowService.cancelOrder(order.id);
              entry.actionMs = Date.now() - tAct0;
              cancelTimes.push(entry.actionMs);
            }
            entry.ok = true;
          } catch (err) {
            entry.error = err.message || String(err);
          }
          entry.totalMs = Date.now() - tCycle0;
          cycles.push(entry);
        }
      } finally {
        selfTestInFlight = false;
      }

      const medianOf = (arr) => {
        if (!arr.length) return null;
        const s = [...arr].sort((a, b) => a - b);
        return s[Math.floor(s.length / 2)];
      };
      const passed = cycles.filter((c) => c.ok).length;
      const settlePassed = cycles.filter((c) => c.mode === "settle" && c.ok).length;
      const cancelPassed = cycles.filter((c) => c.mode === "cancel" && c.ok).length;
      return sendJson(res, 200, {
        label: "[SELF-TEST]",
        kind: "benchmark",
        excludedFromProductStats: true,
        topology: "Public Hub + Hosted Demo Buyer (10 cycles: 5 settle + 5 cancel)",
        startedAt: startedAtRun,
        finishedAt: new Date().toISOString(),
        passed,
        total: cycles.length,
        summary: {
          settlePassed,
          settleTotal: 5,
          cancelPassed,
          cancelTotal: 5,
          medianLockMs: medianOf(lockTimes),
          medianSettleMs: medianOf(settleTimes),
          medianCancelMs: medianOf(cancelTimes),
        },
        cycles,
        caps: getSelfTestCapState(ip),
      });
    }

    if (req.method === "GET" && p === "/api/benchmarks") {
      return sendJson(res, 200, {
        ...loadBenchmarkFixtures(),
        outsideTesters: escrowService.getOutsideTesterAggregates(),
      });
    }

    if (req.method === "POST" && p === "/api/tester-sessions") {
      const body = await readJsonBody(req);
      // Privacy-safe: IP is NEVER passed or persisted into tester session records
      const result = escrowService.recordTesterSession(body);
      return sendJson(res, 201, result);
    }

    if (req.method === "POST" && p === "/api/anchor") {
      const aLimit = checkRateLimit(ip, "anchor", 2, 60_000);
      if (!aLimit.allowed) {
        return sendJson(res, 429, { error: "Anchor rate limit exceeded (2 req/min per IP)" });
      }
      const resAnchor = await anchorLogHeadOnCkb();
      return sendJson(res, resAnchor.ok ? 200 : 400, resAnchor);
    }

    if (req.method === "GET" && p === "/api/stats") {
      const stats = escrowService.getStats();
      const hubVolumeUsage = await fetchHubVolumeUsage();
      const hubVolumeAlert = {
        thresholdPct: VOLUME_ALERT_THRESHOLD_PCT,
        triggered: Boolean(hubVolumeUsage && typeof hubVolumeUsage.usedPct === "number" && hubVolumeUsage.usedPct >= VOLUME_ALERT_THRESHOLD_PCT),
        usedPct: hubVolumeUsage?.usedPct ?? null,
      };
      let fiberVersion = "0.10.1";
      try {
        fiberVersion = (await sellerFiber.nodeInfo()).version;
      } catch {}
      return sendJson(res, 200, {
        ok: true,
        network: "ckb-testnet",
        fiberVersion,
        ...stats,
        hubVolumeUsage,
        hubVolumeAlert,
      });
    }

    if (req.method === "GET" && p === "/api/reconciliation") {
      const [hubChannels, floatBalances] = await Promise.all([
        sellerFiber.listChannels().catch(() => null),
        payoutService.getFloatBalances().catch(() => null),
      ]);
      const report = buildFinancialReconciliation({
        orders: escrowService.orders,
        payouts: payoutService.payouts,
        hubChannels,
        floatBalances,
      });
      return sendJson(res, 200, report);
    }

    if (req.method === "GET" && p === "/api/fx-rate") {
      const now = Date.now();
      if (!globalThis.__carlyFxCache || now - globalThis.__carlyFxCache.ts > 10 * 60 * 1000) {
        try {
          const r = await fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(4000) });
          const j = await r.json();
          const ngn = Number(j?.rates?.NGN);
          if (Number.isFinite(ngn) && ngn > 0) {
            globalThis.__carlyFxCache = {
              ts: now,
              data: {
                ok: true,
                pair: "USD/NGN",
                rate: +ngn.toFixed(2),
                source: "open.er-api.com",
                fetchedAt: new Date(now).toISOString(),
                disclaimer: "Illustrative reference only; settled on CKB Testnet in test TUSD (no real money).",
              },
            };
          }
        } catch {}
      }
      if (globalThis.__carlyFxCache?.data) {
        return sendJson(res, 200, globalThis.__carlyFxCache.data);
      }
      return sendJson(res, 200, {
        ok: false,
        pair: "USD/NGN",
        rate: null,
        source: "open.er-api.com",
        fetchedAt: null,
        disclaimer: "rate unavailable — illustrative reference only; testnet has no real money",
      });
    }

    if (req.method === "GET" && p === "/api/verify-log") {
      return sendJson(res, 200, {
        ok: true,
        genesisHash: "0x" + "00".repeat(32),
        latestAnchor: escrowService.getLatestAnchor(),
        events: escrowService.getPublicVerifyLog(),
      });
    }

    if (req.method === "GET" && p === "/api/replay") {
      return sendJson(res, 200, loadReplayFixtures());
    }

    if (req.method === "GET" && p === "/api/health") {
      const okCount = recentChecks.filter((c) => c.ok).length;
      try {
        const info = await sellerFiber.nodeInfo();
        const channels = await sellerFiber.listChannels();
        let demoReady = false;
        let demoBuyerLiquidity = null;
        let demoBuyerTusdReady = false;
        let demoBuyerTusdLiquidity = null;
        let demoBuyerFundingAddress = null;
        if (demoBuyerFiber) {
          try {
            const [dChs, dInfo] = await Promise.all([
              demoBuyerFiber.listChannels(),
              demoBuyerFiber.nodeInfo(),
            ]);
            const readyList = dChs.filter((c) => c.state?.state_name === "ChannelReady" && !c.funding_udt_type_script);
            demoReady = readyList.length > 0;
            demoBuyerLiquidity = {
              readyChannels: readyList.length,
              localCkb: +(readyList.reduce((s, c) => s + Number(BigInt(c.local_balance || "0")), 0) / 1e8).toFixed(2),
              remoteCkb: +(readyList.reduce((s, c) => s + Number(BigInt(c.remote_balance || "0")), 0) / 1e8).toFixed(2),
              pendingTlcs: readyList.reduce((s, c) => s + (c.pending_tlcs?.length || 0), 0),
            };
            const tusdList = dChs.filter((c) => c.state?.state_name === "ChannelReady" && Boolean(c.funding_udt_type_script));
            demoBuyerTusdReady = tusdList.length > 0;
            demoBuyerTusdLiquidity = {
              readyChannels: tusdList.length,
              localTusd: +(tusdList.reduce((s, c) => s + Number(BigInt(c.local_balance || "0")), 0) / 1e6).toFixed(2),
              remoteTusd: +(tusdList.reduce((s, c) => s + Number(BigInt(c.remote_balance || "0")), 0) / 1e6).toFixed(2),
              pendingTlcs: tusdList.reduce((s, c) => s + (c.pending_tlcs?.length || 0), 0),
            };
            const fls = dInfo?.default_funding_lock_script;
            if (fls?.code_hash && fls?.args) {
              demoBuyerFundingAddress = ccc.Address.from({
                script: ccc.Script.from({ codeHash: fls.code_hash, hashType: fls.hash_type, args: fls.args }),
                prefix: "ckt",
              }).toString();
            }
          } catch {}
        }
        const hubVolumeUsage = await fetchHubVolumeUsage();
        const hubVolumeAlert = {
          thresholdPct: VOLUME_ALERT_THRESHOLD_PCT,
          triggered: Boolean(hubVolumeUsage && typeof hubVolumeUsage.usedPct === "number" && hubVolumeUsage.usedPct >= VOLUME_ALERT_THRESHOLD_PCT),
          usedPct: hubVolumeUsage?.usedPct ?? null,
        };
        const openCounts = escrowService.countOpenOrders();
        const railwayCredit = loadLatestRailwayCredit();
        const uptimeSecs = Math.floor((Date.now() - startedMs) / 1000);
        const wdRate = recentChecks.length ? +((okCount / recentChecks.length) * 100).toFixed(2) : 100;
        const creditPart = railwayCredit
          ? `Railway credit: $${railwayCredit.remainingUsd.toFixed(4)} / $${railwayCredit.creditUsd.toFixed(2)} remaining (${railwayCredit.usedPct}% used, ${railwayCredit.dateUtc})`
          : "Railway credit: see docs/LIMITS.md";
        const hubUptimeLine = `Hub uptime: ${wdRate}% (${okCount}/${recentChecks.length} checks, up ${uptimeSecs}s) · ${creditPart}`;
        return sendJson(res, 200, {
          ok: true,
          hubOnline: true,
          replayFallback: false,
          service: "carly-escrow-api",
          milestone: "M4+M7",
          network: "ckb-testnet",
          startedAt,
          uptimeSeconds: uptimeSecs,
          uptimeLogPath: "data/uptime.log",
          watchdogChecks: recentChecks.length,
          watchdogOkRatePct: wdRate,
          railwayCredit,
          hubUptimeLine,
          recentChecks: recentChecks.slice(-10),
          fiberVersion: info.version,
          hubPubkey: info.pubkey,
          hubWsMultiaddr: resolveHubWsMultiaddr(info),
          readyChannels: channels.filter((c) => c.state?.state_name === "ChannelReady").length,
          demoHostedBuyerAvailable: demoReady,
          demoBuyerLiquidity,
          demoBuyerTusdReady,
          demoBuyerTusdLiquidity,
          demoBuyerFundingAddress,
          hubVolumeUsage,
          hubVolumeAlert,
          openOrders: openCounts.total,
          dailyUsageCounters: {
            dateUtc: getDailyState().dateUtc,
            faucetGlobal: getDailyState().faucetGlobal,
            faucetReserveFallbacks: getDailyState().faucetReserveFallbacks,
            demoBuyerGlobal: getDailyState().demoBuyerGlobal,
            selfTestGlobal: getDailyState().selfTestGlobal || 0,
            ckbRpcAllowed: getDailyState().ckbRpcAllowed,
            ckbRpcBlocked: getDailyState().ckbRpcBlocked,
            caps: DAILY_CAPS,
          },
          demoPayoutAddress: DEMO_PAYOUT_ADDRESS,
          minPayoutCapacityCkb: 61,
          settledBalanceNotice: "Buyer locked funds are non-custodial; settled seller funds are forwarded at settlement if you set an address, otherwise held until withdrawn [DISCLOSED].",
        });
      } catch (hubErr) {
        const railwayCredit = loadLatestRailwayCredit();
        const uptimeSecs = Math.floor((Date.now() - startedMs) / 1000);
        const wdRate = recentChecks.length ? +((okCount / recentChecks.length) * 100).toFixed(2) : 0;
        const creditPart = railwayCredit
          ? `Railway credit: $${railwayCredit.remainingUsd.toFixed(4)} / $${railwayCredit.creditUsd.toFixed(2)} remaining (${railwayCredit.usedPct}% used, ${railwayCredit.dateUtc})`
          : "Railway credit: see docs/LIMITS.md";
        return sendJson(res, 200, {
          ok: true,
          hubOnline: false,
          replayFallback: true,
          hubError: hubErr.message,
          service: "carly-escrow-api",
          milestone: "M2",
          network: "ckb-testnet",
          startedAt,
          uptimeSeconds: uptimeSecs,
          watchdogChecks: recentChecks.length,
          watchdogOkRatePct: wdRate,
          railwayCredit,
          hubUptimeLine: `Hub uptime: ${wdRate}% (${okCount}/${recentChecks.length} checks, up ${uptimeSecs}s, OFFLINE) · ${creditPart}`,
        });
      }
    }

    if (req.method === "GET" && p === "/api/orders") {
      return sendJson(res, 403, {
        error: "Global order listing is disabled to prevent order enumeration. Open your specific 128-bit order link.",
      });
    }

    if (req.method === "POST" && p === "/api/orders") {
      const openCounts = escrowService.countOpenOrders(ip);
      if (openCounts.byIp >= DAILY_CAPS.maxOpenOrdersPerIp || openCounts.total >= DAILY_CAPS.maxTotalOpenOrders) {
        return sendJson(res, 429, {
          error: `Open-order cap reached (per-IP max ${DAILY_CAPS.maxOpenOrdersPerIp}, total max ${DAILY_CAPS.maxTotalOpenOrders}).`,
        });
      }
      const body = await readJsonBody(req);
      if (body.depositPreimage || body.depositSecret || body.s1 || body.S1) {
        return sendJson(res, 400, {
          error: "SECURITY_VIOLATION: Never send deposit secret S1 when creating an order; send only depositPaymentHash = sha256(S1).",
        });
      }
      if (body.payoutAddress) {
        await validateTestnetAddressAndMinCapacity(body.payoutAddress, payoutService.client);
      }
      const kind = body.kind || req.headers["x-carly-order-kind"] || "product";
      const { order, sellerToken } = escrowService.createOrder({ ...body, kind, creatorIp: ip });
      return sendJson(res, 201, { order, sellerToken });
    }

    const sellerProfileMatch = p.match(/^\/api\/sellers\/([a-f0-9]{16,32})\/orders$/);
    if (req.method === "GET" && sellerProfileMatch) {
      const sellerId = sellerProfileMatch[1];
      const orders = escrowService.listOrdersBySellerId(sellerId);
      const events = escrowService.events;
      const { computeSellerAggregates } = await import("../packages/escrow-core/shared.mjs");
      const allAgg = computeSellerAggregates(events);
      const aggregate = allAgg.find((a) => a.sellerId === sellerId) || {
        sellerId,
        sellerKey: sellerId,
        sellerHandle: orders[0]?.sellerHandle || null,
        verifiedIdentity: true,
        settled: 0,
        refundedBeforeDispatch: 0,
        refundedAfterDispatch: 0,
        demoOrders: 0,
        totalOrders: orders.length,
      };
      return sendJson(res, 200, {
        sellerId,
        sellerHandle: aggregate.sellerHandle || orders[0]?.sellerHandle || null,
        identityNote: "Handle is self-declared. Check this sellerId matches the Carly link in the seller's Instagram or WhatsApp bio.",
        aggregate,
        orders: orders.map((o) => ({
          ...o,
          receiptEventSeq: events.filter((event) => event.orderId === o.id).at(-1)?.seq || null,
          receiptEventHash: events.filter((event) => event.orderId === o.id).at(-1)?.entryHash || null,
          receiptAnchor: escrowService.latestAnchor && escrowService.latestAnchor.anchoredSeq >= (events.filter((event) => event.orderId === o.id).at(-1)?.seq || Infinity) ? escrowService.latestAnchor : null,
          payout: payoutService.getPayoutForOrder(o.id),
        })),
      });
    }

    const orderMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]{12,32})$/);
    if (req.method === "GET" && orderMatch) {
      const synced = await escrowService.syncOrder(orderMatch[1], { useCache: true });
      const sellerHeader = req.headers["x-carly-seller-token"] || "";
      const buyerHeader = req.headers["x-carly-buyer-token"] || "";
      const riderHeader = req.headers["x-carly-rider-token"] || "";
      const sellerAuthorized = sellerHeader ? escrowService.verifySellerToken(orderMatch[1], String(sellerHeader)) : false;
      const buyerAuthorized = buyerHeader ? escrowService.verifyBuyerToken(orderMatch[1], String(buyerHeader)) : false;
      const riderAuthorized = riderHeader ? escrowService.verifyRiderToken(orderMatch[1], String(riderHeader)) : false;
      const payout = payoutService.getPayoutForOrder(orderMatch[1]);
      return sendJson(res, 200, {
        order: escrowService.sanitizeOrder(synced),
        payout,
        sellerAuthorized,
        buyerAuthorized,
        riderAuthorized,
      });
    }

    const riderLinkMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]{12,32})\/rider-link$/);
    if (req.method === "POST" && riderLinkMatch) {
      const body = await readJsonBody(req).catch(() => ({}));
      const token = String(req.headers["x-carly-seller-token"] || body.sellerToken || "");
      if (!token) {
        return sendJson(res, 401, { error: "Seller capability token required (X-Carly-Seller-Token) to issue a rider link." });
      }
      if (!escrowService.verifySellerToken(riderLinkMatch[1], token)) {
        return sendJson(res, 403, { error: "Invalid seller capability token for this order." });
      }
      const { riderToken } = escrowService.issueRiderToken(riderLinkMatch[1]);
      return sendJson(res, 200, { ok: true, orderId: riderLinkMatch[1], riderToken });
    }

    const invMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]{12,32})\/invoice$/);
    if (req.method === "POST" && invMatch) {
      const body = await readJsonBody(req);
      if (body.preimage || body.preimageHex || body.deliveryCode || body.secret) {
        return sendJson(res, 400, {
          error: "SECURITY_VIOLATION: Never send delivery secret S when creating a hold invoice; send only paymentHash = sha256(S).",
        });
      }
      const { order, buyerToken } = await escrowService.issueHoldInvoice(invMatch[1], body.paymentHash);
      return sendJson(res, 200, { order, buyerToken });
    }

    const dispatchMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]{12,32})\/dispatch$/);
    if (req.method === "POST" && dispatchMatch) {
      const body = await readJsonBody(req).catch(() => ({}));
      const token = String(req.headers["x-carly-seller-token"] || body.sellerToken || "");
      const riderTok = String(req.headers["x-carly-rider-token"] || body.riderToken || "");
      if (!token && riderTok) {
        return sendJson(res, 403, { error: "Rider capability token cannot mark an order dispatched; seller token required." });
      }
      if (!token) {
        return sendJson(res, 401, { error: "Seller capability token required (X-Carly-Seller-Token) to mark dispatched." });
      }
      if (!escrowService.verifySellerToken(dispatchMatch[1], token)) {
        return sendJson(res, 403, { error: "Invalid seller capability token for this order." });
      }
      const order = await escrowService.dispatchWithDepositPreimage(dispatchMatch[1], body.depositPreimage || null);
      return sendJson(res, 200, { order });
    }

    const preCancelMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]{12,32})\/cancel-pre-dispatch$/);
    if (req.method === "POST" && preCancelMatch) {
      const body = await readJsonBody(req).catch(() => ({}));
      const buyerTok = String(req.headers["x-carly-buyer-token"] || body.buyerToken || "");
      const sellerTok = String(req.headers["x-carly-seller-token"] || body.sellerToken || "");
      let role = null;
      if (buyerTok && escrowService.verifyBuyerToken(preCancelMatch[1], buyerTok)) role = "buyer";
      else if (sellerTok && escrowService.verifySellerToken(preCancelMatch[1], sellerTok)) role = "seller";
      if (!role) {
        return sendJson(res, 401, { error: "Valid buyer or seller capability token required for pre-dispatch cancel." });
      }
      const order = await escrowService.cancelOrder(preCancelMatch[1], { preDispatchOnly: true, initiatedBy: role });
      return sendJson(res, 200, { order });
    }

    const stmtMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]{12,32})\/statement$/);
    if (req.method === "POST" && stmtMatch) {
      const body = await readJsonBody(req);
      const buyerTok = String(req.headers["x-carly-buyer-token"] || "");
      const sellerTok = String(req.headers["x-carly-seller-token"] || "");
      let role = null;
      if (sellerTok && escrowService.verifySellerToken(stmtMatch[1], sellerTok)) role = "seller";
      else if (buyerTok && escrowService.verifyBuyerToken(stmtMatch[1], buyerTok)) role = "buyer";
      if (!role) {
        return sendJson(res, 401, { error: "Valid seller or buyer capability token required to attach a statement." });
      }
      const order = escrowService.addStatement(stmtMatch[1], role, body.text);
      return sendJson(res, 200, { order });
    }

    const demoPayMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]{12,32})\/demo-buyer-pay$/);
    if (req.method === "POST" && demoPayMatch) {
      const ds = getDailyState();
      const ipCount = ds.demoBuyerByIp[ip] || 0;
      if (ipCount >= DAILY_CAPS.demoBuyerPerIpPerDay || ds.demoBuyerGlobal >= DAILY_CAPS.demoBuyerGlobalPerDay) {
        return sendJson(res, 429, {
          error: `Demo hosted buyer daily cap reached (per-IP ${DAILY_CAPS.demoBuyerPerIpPerDay}/day, global ${DAILY_CAPS.demoBuyerGlobalPerDay}/day).`,
        });
      }
      const existing = escrowService.getOrder(demoPayMatch[1]);
      if (existing && Number(existing.amountCkb) > DAILY_CAPS.demoBuyerMaxOrderCkb) {
        return sendJson(res, 400, {
          error: `Demo hosted buyer max order size is ${DAILY_CAPS.demoBuyerMaxOrderCkb} CKB.`,
        });
      }
      const order = await escrowService.payWithDemoHostedBuyer(demoPayMatch[1]);
      ds.demoBuyerGlobal += 1;
      ds.demoBuyerByIp[ip] = ipCount + 1;
      return sendJson(res, 200, {
        order: escrowService.sanitizeOrder(order),
        fallbackNotice: "[FALLBACK — DEMO HOSTED BUYER NODE] Paid via Carly demo testnet buyer node; delivery secret S remained exclusively client-side.",
      });
    }

    const verifyHandoverMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]{12,32})\/verify-handover$/);
    if (req.method === "POST" && verifyHandoverMatch) {
      const body = await readJsonBody(req);
      const sellerTok = String(req.headers["x-carly-seller-token"] || body.sellerToken || "");
      const riderTok = String(req.headers["x-carly-rider-token"] || body.riderToken || "");
      let authorizedRole = null;
      let tokenKey = null;
      if (sellerTok && escrowService.verifySellerToken(verifyHandoverMatch[1], sellerTok)) {
        authorizedRole = "seller";
        tokenKey = `seller:${sellerTok.slice(0, 16)}`;
      } else if (riderTok && escrowService.verifyRiderToken(verifyHandoverMatch[1], riderTok)) {
        authorizedRole = "rider";
        tokenKey = `rider:${riderTok.slice(0, 16)}`;
      }
      if (body.deliveryCode !== undefined || body.preimageHex !== undefined || body.preimage !== undefined) {
        return sendJson(res, 400, { code: "SECURITY_VIOLATION", error: "Check the delivery code on your device. Send it only when confirming payment." });
      }
      const arg = { codeMatchedLocally: body.codeMatchedLocally === true };
      const result = await escrowService.verifyHandoverEligibility(verifyHandoverMatch[1], arg, {
        authorizedRole,
        tokenKey,
      });
      return sendJson(res, 200, result);
    }

    const settleMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]{12,32})\/settle$/);
    if (req.method === "POST" && settleMatch) {
      const body = await readJsonBody(req);
      if (body.payoutAddress !== undefined || body.address !== undefined || body.destinationAddress !== undefined) {
        return sendJson(res, 400, {
          error: "TAMPERED_PAYOUT_ADDRESS: Payout address cannot be supplied or overridden at settlement; only the immutable address set at link creation is used.",
          code: "TAMPERED_PAYOUT_ADDRESS",
        });
      }
      const sellerTok = String(req.headers["x-carly-seller-token"] || body.sellerToken || "");
      const riderTok = String(req.headers["x-carly-rider-token"] || body.riderToken || "");
      let authorizedRole = null;
      let tokenKey = null;
      if (sellerTok && escrowService.verifySellerToken(settleMatch[1], sellerTok)) {
        authorizedRole = "seller";
        tokenKey = `seller:${sellerTok.slice(0, 16)}`;
      } else if (riderTok && escrowService.verifyRiderToken(settleMatch[1], riderTok)) {
        authorizedRole = "rider";
        tokenKey = `rider:${riderTok.slice(0, 16)}`;
      }
      const code = body.deliveryCode ?? body.preimageHex;
      let order = await escrowService.settleWithDeliveryCode(settleMatch[1], code, { authorizedRole, tokenKey });
      let autoForward = { attempted: false, ok: false, status: "NONE", payout: null, error: null };
      if (order.payoutAddress) {
        const rawOrder = escrowService.getOrder(settleMatch[1]);
        autoForward = await payoutService.autoForwardOrder(rawOrder);
        order = escrowService.recordAutoForwardOutcome(settleMatch[1], {
          status: autoForward.status,
          error: autoForward.error,
          txHash: autoForward.payout?.txHash || null,
          saltedAddressHash: autoForward.payout?.saltedAddressHash || null,
        }) || order;
      }
      return sendJson(res, 200, {
        order: escrowService.sanitizeOrder(order),
        payout: autoForward.payout || payoutService.getPayoutForOrder(settleMatch[1]),
        autoForward,
      });
    }

    const cancelMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]{12,32})\/cancel$/);
    if (req.method === "POST" && cancelMatch) {
      const body = await readJsonBody(req).catch(() => ({}));
      const token = String(req.headers["x-carly-seller-token"] || body.sellerToken || "");
      const riderTok = String(req.headers["x-carly-rider-token"] || body.riderToken || "");
      if (!token && riderTok) {
        return sendJson(res, 403, { error: "Rider capability token cannot cancel an escrow; seller token required." });
      }
      if (!token) {
        return sendJson(res, 401, {
          error: "Seller capability token required (X-Carly-Seller-Token) to cancel an escrow.",
        });
      }
      if (!escrowService.verifySellerToken(cancelMatch[1], token)) {
        return sendJson(res, 403, {
          error: "Invalid seller capability token for this order.",
        });
      }
      const order = await escrowService.cancelOrder(cancelMatch[1]);
      return sendJson(res, 200, { order: escrowService.sanitizeOrder(order) });
    }

    const withdrawMatch = p.match(/^\/api\/orders\/(ord_[a-f0-9]{12,32})\/withdraw$/);
    if (req.method === "POST" && withdrawMatch) {
      const body = await readJsonBody(req).catch(() => ({}));
      const token = String(req.headers["x-carly-seller-token"] || body.sellerToken || "");
      const riderTok = String(req.headers["x-carly-rider-token"] || body.riderToken || "");
      if (!token && riderTok) {
        return sendJson(res, 403, { error: "Rider capability token cannot withdraw seller funds; seller token required." });
      }
      if (!token) {
        return sendJson(res, 401, {
          error: "Seller capability token required (X-Carly-Seller-Token) to withdraw.",
        });
      }
      if (!escrowService.verifySellerToken(withdrawMatch[1], token)) {
        return sendJson(res, 403, {
          error: "Invalid seller capability token for this order.",
        });
      }
      const order = escrowService.getOrder(withdrawMatch[1]);
      if (!order) {
        return sendJson(res, 404, { error: "Order not found" });
      }
      const result = await payoutService.withdrawOrder(order, body);
      return sendJson(res, 200, {
        ok: true,
        idempotent: result.idempotent,
        payout: result.payout,
        order: escrowService.sanitizeOrder(order),
      });
    }

    if (req.method === "GET" && p === "/api/events") {
      const orderId = url.searchParams.get("orderId");
      if (!orderId || !/^ord_[a-f0-9]{12,32}$/.test(orderId)) {
        return sendJson(res, 400, {
          error: "Specify ?orderId=ord_<id> to fetch events for a specific order (global enumeration disabled).",
        });
      }
      return sendJson(res, 200, { events: escrowService.getEventsForOrder(orderId) });
    }

    if (req.method === "POST" && p === "/api/faucet") {
      const ds = getDailyState();
      const ipCount = ds.faucetByIp[ip] || 0;
      if (ipCount >= DAILY_CAPS.faucetPerIpPerDay || ds.faucetGlobal >= DAILY_CAPS.faucetGlobalPerDay) {
        return sendJson(res, 429, {
          error: `Faucet daily cap reached (per-IP ${DAILY_CAPS.faucetPerIpPerDay}/day, global ${DAILY_CAPS.faucetGlobalPerDay}/day).`,
        });
      }
      const body = await readJsonBody(req);
      if (!body.address || !/^ckt1[a-z0-9]+$/.test(body.address)) {
        return sendJson(res, 400, { error: "Valid CKB testnet address (ckt1...) required" });
      }
      const resFund = await fundTestnetAddressWithFallback(body.address);
      if (resFund.ok) {
        ds.faucetGlobal += 1;
        ds.faucetByIp[ip] = ipCount + 1;
      }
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
    return sendJson(res, status, {
      error: err.message || String(err),
      ...(err.code ? { code: err.code } : {}),
    });
  }
});

server.listen(PORT, BIND_HOST, () => {
  console.log(`Carly API + Web listening on http://[${BIND_HOST}]:${PORT} (Seller Fiber RPC: ${SELLER_FIBER_RPC})`);
});
