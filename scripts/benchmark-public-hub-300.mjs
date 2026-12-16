#!/usr/bin/env node
/**
 * Public Railway Hub Benchmark — 300 Holds (150 Settle + 150 Cancel)
 *
 * Uses a real browser WASM Fiber node (@nervosnetwork/fiber-js@0.10.1) connected over
 * public WSS to https://hub-production-cd367ca1.up.railway.app (Railway hub) and calls
 * https://app-production-cad57e53.up.railway.app/api/orders with kind: "benchmark"
 * so product stats remain cleanly separated from benchmark runs.
 *
 * Saves progress & final results with Wilson 95% CIs and latency intervals to:
 *   fixtures/railway_public_hub_300.json
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { ccc } from "@ckb-ccc/core";

const APP_URL = process.env.CARLY_PUBLIC_URL || "https://app-production-cad57e53.up.railway.app";
const SETTLE_COUNT = Number(process.env.BENCH_SETTLE_COUNT || 150);
const CANCEL_COUNT = Number(process.env.BENCH_CANCEL_COUNT || 150);
const TOTAL_COUNT = SETTLE_COUNT + CANCEL_COUNT;
const PACE_MS = Number(process.env.BENCH_PACE_MS || 3650);
const OUT_PATH = path.resolve("fixtures/railway_public_hub_300.json");
const VITE_PORT = 5199;

function wilson95(k, n) {
  if (n === 0) return { p: 0, low: 0, high: 0 };
  const z = 1.959963984540054;
  const p = k / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denom;
  return {
    p: +(p * 100).toFixed(2),
    low: +(Math.max(0, center - half) * 100).toFixed(2),
    high: +(Math.min(1, center + half) * 100).toFixed(2),
  };
}

function summarizeMs(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const sum = s.reduce((a, b) => a + b, 0);
  return {
    n: s.length,
    min: s[0],
    p50: s[Math.floor(s.length * 0.5)],
    p95: s[Math.min(s.length - 1, Math.floor(s.length * 0.95))],
    max: s[s.length - 1],
    mean: +(sum / s.length).toFixed(1),
  };
}

async function apiJson(method, route, body = null, headers = {}) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = await fetch(`${APP_URL}${route}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(25_000),
    });
    if (res.status === 429) {
      const retryAfter = Number(res.headers.get("retry-after") || 6);
      await new Promise((r) => setTimeout(r, (retryAfter + 2) * 1000));
      continue;
    }
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    return { status: res.status, ok: res.ok, json };
  }
  throw new Error(`Exceeded 429 retries for ${method} ${route}`);
}

async function startViteHarness() {
  const proc = spawn(
    "npx",
    ["vite", "--config", "feasibility-browser/vite.config.mjs", "--port", String(VITE_PORT), "--strictPort"],
    { stdio: ["ignore", "pipe", "pipe"] }
  );
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${VITE_PORT}/`);
      if (r.ok) return proc;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  proc.kill();
  throw new Error("Vite harness failed to start on port " + VITE_PORT);
}

async function main() {
  const resume = process.argv.includes("--resume") && fs.existsSync(OUT_PATH);
  const existingRuns = resume ? (JSON.parse(fs.readFileSync(OUT_PATH, "utf8")).runs || []) : [];
  const report = {
    label: "[BENCHMARK / PUBLIC RAILWAY HUB — 300 HOLDS (SEPARATED FROM PRODUCT ORDERS)]",
    startedAt: resume ? (JSON.parse(fs.readFileSync(OUT_PATH, "utf8")).startedAt || new Date().toISOString()) : new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: resume ? "RESUMING" : "STARTING",
    appUrl: APP_URL,
    targetCounts: { settle: SETTLE_COUNT, cancel: CANCEL_COUNT, total: TOTAL_COUNT },
    hub: {},
    setup: {},
    summary: {},
    runs: existingRuns,
  };
  const save = () => {
    report.updatedAt = new Date().toISOString();
    const settleRuns = report.runs.filter((r) => r.mode === "settle");
    const cancelRuns = report.runs.filter((r) => r.mode === "cancel");
    const settleOk = settleRuns.filter((r) => r.ok);
    const cancelOk = cancelRuns.filter((r) => r.ok);
    const allOk = report.runs.filter((r) => r.ok);
    report.summary = {
      completed: report.runs.length,
      totalOk: allOk.length,
      totalWilson95: wilson95(allOk.length, report.runs.length),
      settle: {
        attempted: settleRuns.length,
        ok: settleOk.length,
        wilson95: wilson95(settleOk.length, settleRuns.length),
        lockMs: summarizeMs(settleOk.map((r) => r.lockMs)),
        settleMs: summarizeMs(settleOk.map((r) => r.actionMs)),
      },
      cancel: {
        attempted: cancelRuns.length,
        ok: cancelOk.length,
        wilson95: wilson95(cancelOk.length, cancelRuns.length),
        lockMs: summarizeMs(cancelOk.map((r) => r.lockMs)),
        cancelMs: summarizeMs(cancelOk.map((r) => r.actionMs)),
      },
    };
    fs.writeFileSync(OUT_PATH, JSON.stringify(report, null, 2));
  };
  save();

  const health = await (await fetch(`${APP_URL}/api/health`)).json();
  if (!health.hubOnline || !health.hubWsMultiaddr || !health.hubPubkey) {
    throw new Error("Public Railway Hub is not online: " + JSON.stringify(health));
  }
  report.hub = {
    hubPubkey: health.hubPubkey,
    hubWsMultiaddr: health.hubWsMultiaddr,
    fiberVersion: health.fiberVersion,
    readyChannelsBefore: health.readyChannels,
  };
  save();

  const viteProc = await startViteHarness();
  let browser = null;
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    const harnessUrl = `http://localhost:${VITE_PORT}/?hubMultiaddr=${encodeURIComponent(health.hubWsMultiaddr)}`;
    await page.goto(harnessUrl, { waitUntil: "networkidle" });

    // 1. Start browser WASM node connected to Public Railway Hub over WSS
    report.status = "BOOTING_WASM";
    save();
    const nodeStart = await page.evaluate(() => window.__fiberHarness.startNode());
    report.setup.wasmBootMs = nodeStart.elapsedMs;
    report.setup.buyerPubkey = nodeStart.pubkey;

    // 2. Fund buyer L1 CKB address
    const client = new ccc.ClientPublicTestnet();
    const lock = ccc.Script.from({
      codeHash: nodeStart.default_funding_lock_script.code_hash,
      hashType: nodeStart.default_funding_lock_script.hash_type,
      args: nodeStart.default_funding_lock_script.args,
    });
    const addr = ccc.Address.from({ script: lock, prefix: "ckt" }).toString();
    report.setup.buyerAddress = addr;
    report.status = "FUNDING_L1";
    save();

    const tFund0 = Date.now();
    let faucetOk = false;
    try {
      const fRes = await fetch("https://faucet-api.nervos.org/claim_events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ claim_event: { address_hash: addr, amount: "10000" } }),
        signal: AbortSignal.timeout(15_000),
      });
      faucetOk = fRes.ok;
    } catch {}
    if (!faucetOk) {
      await apiJson("POST", "/api/faucet", { address: addr });
    }
    for (let i = 0; i < 90; i++) {
      const cap = await client.getBalanceSingle(lock);
      if (cap > 0n) {
        report.setup.l1FundingConfirmMs = Date.now() - tFund0;
        report.setup.fundedCkb = Number(cap) / 1e8;
        break;
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (!report.setup.fundedCkb) throw new Error("L1 funding did not confirm within 180s");

    // 3. Open 250 CKB 1-hop channel to Public Railway Hub over WSS
    report.status = "OPENING_CHANNEL";
    save();
    const tOpen0 = Date.now();
    await page.evaluate(
      async ({ pubkey }) => {
        await window.__fiberHarness.invoke("open_channel", [
          { pubkey, funding_amount: "0x5d21dba00", public: false },
        ]);
      },
      { pubkey: health.hubPubkey }
    );
    let readyChannelId = null;
    for (let i = 0; i < 120; i++) {
      const chs = await page.evaluate(() => window.__fiberHarness.listChannels());
      const ready = chs.find((c) => c.state?.state_name === "ChannelReady");
      if (ready) {
        readyChannelId = ready.channel_id;
        break;
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (!readyChannelId) throw new Error("Channel did not reach ChannelReady within 240s");
    report.setup.channelId = readyChannelId;
    report.setup.channelOpenMs = Date.now() - tOpen0;
    report.status = "RUNNING_300_HOLDS";
    save();
    console.log(`[bench-300] Channel ready (${readyChannelId}) in ${report.setup.channelOpenMs}ms. Starting ${TOTAL_COUNT} holds...`);

    // 4. Execute remaining holds from plan (supports --resume)
    const doneIdx = new Set(report.runs.map((r) => r.idx));
    const plan = [
      ...Array.from({ length: SETTLE_COUNT }, (_, i) => ({ idx: i + 1, mode: "settle" })),
      ...Array.from({ length: CANCEL_COUNT }, (_, i) => ({ idx: SETTLE_COUNT + i + 1, mode: "cancel" })),
    ].filter((item) => !doneIdx.has(item.idx));
    console.log(`[bench-300] Remaining holds to run: ${plan.length} (already completed: ${doneIdx.size})`);

    for (const item of plan) {
      const iterStart = Date.now();
      const entry = {
        idx: item.idx,
        mode: item.mode,
        ok: false,
        orderId: null,
        lockMs: null,
        actionMs: null,
        error: null,
      };
      try {
        // Create benchmark-tagged order (0.1 CKB, no deposit)
        const createRes = await apiJson("POST", "/api/orders", {
          sellerHandle: "@public_hub_bench",
          itemName: `Public Hub Bench #${item.idx} (${item.mode})`,
          amountCkb: 0.1,
          depositCkb: 0,
          kind: "benchmark",
        });
        if (!createRes.ok) throw new Error(`createOrder HTTP ${createRes.status}: ${JSON.stringify(createRes.json)}`);
        const orderId = createRes.json.order.id;
        const sellerToken = createRes.json.sellerToken;
        entry.orderId = orderId;

        // Generate S2 locally and send only H2 = sha256(S2)
        const s2Bytes = crypto.randomBytes(32);
        const s2Hex = "0x" + s2Bytes.toString("hex");
        const h2Hex = "0x" + crypto.createHash("sha256").update(s2Bytes).digest("hex");

        const invRes = await apiJson("POST", `/api/orders/${orderId}/invoice`, { paymentHash: h2Hex });
        if (!invRes.ok) throw new Error(`issueInvoice HTTP ${invRes.status}: ${JSON.stringify(invRes.json)}`);
        const invoiceAddr = invRes.json.order.invoiceAddress;

        // Lock hold invoice from browser WASM node over public WSS (capped tlc_expiry_limit = deliveryWindowMs + 4h)
        const cappedLimitHex = "0x" + ((invRes.json.order.deliveryWindowMs || 43_200_000) + 14_400_000).toString(16);
        const tLock0 = Date.now();
        await page.evaluate(
          async ({ invoice, tlcLimit }) => {
            await window.__fiberHarness.invoke("send_payment", [
              { invoice, tlc_expiry_limit: tlcLimit },
            ]);
          },
          { invoice: invoiceAddr, tlcLimit: cappedLimitHex }
        );
        entry.lockMs = Date.now() - tLock0;

        // Give hub 250ms to register Received status before settle/cancel
        await new Promise((r) => setTimeout(r, 250));

        // Settle or Cancel on Public Railway Hub (retry once if invoice still transitioning to Received)
        const tAct0 = Date.now();
        let actRes = null;
        for (let retry = 0; retry < 3; retry++) {
          if (item.mode === "settle") {
            actRes = await apiJson(
              "POST",
              `/api/orders/${orderId}/settle`,
              { preimageHex: s2Hex },
              { "x-carly-seller-token": sellerToken }
            );
          } else {
            actRes = await apiJson(
              "POST",
              `/api/orders/${orderId}/cancel`,
              {},
              { "x-carly-seller-token": sellerToken }
            );
          }
          if (actRes.ok) break;
          await new Promise((r) => setTimeout(r, 400));
        }
        entry.actionMs = Date.now() - tAct0;
        if (!actRes.ok) throw new Error(`${item.mode} HTTP ${actRes.status}: ${JSON.stringify(actRes.json)}`);
        entry.ok = true;
      } catch (err) {
        entry.error = err.message;
      }

      report.runs.push(entry);
      if (item.idx % 10 === 0 || item.idx === TOTAL_COUNT) {
        save();
        console.log(
          `[bench-300] ${item.idx}/${TOTAL_COUNT} (${item.mode}) ok=${report.summary.totalOk}/${report.summary.completed} | last lock=${entry.lockMs}ms act=${entry.actionMs}ms err=${entry.error || "none"}`
        );
      }

      // Pace to stay safely below 60 req/min general rate limit
      const elapsed = Date.now() - iterStart;
      if (elapsed < PACE_MS && item.idx < TOTAL_COUNT) {
        await new Promise((r) => setTimeout(r, PACE_MS - elapsed));
      }
    }

    report.status = "DONE";
    report.finishedAt = new Date().toISOString();
    save();
    console.log("[bench-300] COMPLETE:", JSON.stringify(report.summary, null, 2));
  } catch (err) {
    report.status = "ERROR";
    report.fatalError = err.message;
    save();
    console.error("[bench-300] FATAL:", err.message);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    try { viteProc.kill("SIGKILL"); } catch {}
    process.exit(process.exitCode || 0);
  }
}

main();
