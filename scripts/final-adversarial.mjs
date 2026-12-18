#!/usr/bin/env node
/**
 * Phase 7 Final Adversarial Review across all 5 roles:
 *   seller, buyer, rider, outsider, carly-operator
 *
 * Writes fixtures/final_adversarial.json.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

import { EscrowService } from "../packages/escrow-core/escrow-service.mjs";
import { generateDeliverySecret } from "../packages/escrow-core/crypto.mjs";
import { computeSellerAggregates } from "../packages/escrow-core/shared.mjs";

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "carly-p7-adv-"));
}

async function main() {
  const dir = makeTmpDir();
  const port = 45000 + Math.floor(Math.random() * 4000);
  const serverProc = spawn(process.execPath, ["server/index.mjs"], {
    env: {
      ...process.env,
      PORT: String(port),
      CARLY_BIND_HOST: "127.0.0.1",
      CARLY_DATA_DIR: dir,
      CARLY_SELLER_FIBER_RPC: "http://127.0.0.1:8237",
      CARLY_DEMO_BUYER_FIBER_RPC: "http://127.0.0.1:8227",
      CARLY_MAX_OPEN_ORDERS_PER_IP: "5",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("Server start timeout")), 8000);
    serverProc.stdout.on("data", (d) => {
      if (String(d).includes("listening")) {
        clearTimeout(t);
        resolve();
      }
    });
    serverProc.on("exit", (c) => {
      clearTimeout(t);
      reject(new Error(`Server exited (${c})`));
    });
  });

  const base = `http://127.0.0.1:${port}`;
  const attempts = [];
  const record = async (id, role, attack, fn) => {
    try {
      const outcome = await fn();
      attempts.push({ id, role, attack, mode: id === "ADV-09" ? "MOCKED_EVENT_FIXTURE" : "REAL_LOCAL_API", blockedOrHandled: true, outcome });
      console.log(`PASS [${role}] ${id}: ${attack}`);
    } catch (err) {
      attempts.push({ id, role, attack, blockedOrHandled: false, error: err.message });
      console.error(`FAIL [${role}] ${id}: ${attack} -> ${err.message}`);
    }
  };

  try {
    // 1. Malicious seller tries 50% deposit & deposit > dispatchCost
    await record("ADV-01", "seller", "Create order with 50% deposit tier or deposit > dispatchCost", async () => {
      const r1 = await fetch(`${base}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sellerHandle: "@scam",
          itemName: "Fake iPhone",
          amountCkb: 200,
          dispatchCost: 10,
          depositRatePct: 50,
          depositPaymentHash: "0x" + crypto.randomBytes(32).toString("hex"),
        }),
      });
      const j1 = await r1.json();
      if (r1.status !== 400 || j1.code !== "DEPOSIT_EXCEEDS_DISPATCH_POLICY") {
        throw new Error(`Expected 400 DEPOSIT_EXCEEDS_DISPATCH_POLICY, got ${r1.status} ${JSON.stringify(j1)}`);
      }
      return { httpStatus: r1.status, code: j1.code };
    });

    // 2. Outsider impersonates seller handle with forged signature
    await record("ADV-02", "outsider", "Impersonate @burnagadget with tampered signed payload", async () => {
      const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
      const spkiB64 = publicKey.export({ type: "spki", format: "der" }).toString("base64");
      const sellerSignedAt = new Date().toISOString();
      const sig = crypto.sign("sha256", Buffer.from("wrong-payload"), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64");
      const r = await fetch(`${base}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sellerHandle: "@burnagadget",
          itemName: "Tampered",
          amountCkb: 100,
          dispatchCost: 0,
          depositCkb: 0,
          sellerPubkeySpkiB64: spkiB64,
          sellerSignatureB64: sig,
          sellerSignedAt,
        }),
      });
      const j = await r.json();
      if (r.status !== 401 || j.code !== "INVALID_SELLER_SIGNATURE") {
        throw new Error(`Expected 401 INVALID_SELLER_SIGNATURE, got ${r.status}`);
      }
      return { httpStatus: r.status, code: j.code };
    });

    // Create a valid order for rider, tamper, secret-leak, and spam tests
    const createRes = await fetch(`${base}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sellerHandle: "@honest_shop",
        itemName: "Sneakers",
        amountCkb: 50,
        dispatchCost: 5,
        depositCkb: 5,
        depositPaymentHash: "0x" + crypto.randomBytes(32).toString("hex"),
      }),
    });
    const { order, sellerToken } = await createRes.json();
    const privateBuyerSecret = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    const invoiceResponse = await fetch(`${base}/api/orders/${order.id}/invoice`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentHash: privateBuyerSecret.paymentHashHex }),
    });
    if (!invoiceResponse.ok) throw new Error("Privacy probe invoice issuance failed");

    // 3. Outsider tries to enumerate all orders
    await record("ADV-03", "outsider", "Enumerate global /api/orders", async () => {
      const r = await fetch(`${base}/api/orders`);
      if (r.status !== 403) throw new Error(`Expected 403, got ${r.status}`);
      return { httpStatus: r.status };
    });

    // 4. Rider tries to cancel, dispatch, and withdraw using riderToken
    await record("ADV-04", "rider", "Use rider capability token on /dispatch, /cancel, /withdraw", async () => {
      const rl = await fetch(`${base}/api/orders/${order.id}/rider-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Carly-Seller-Token": sellerToken },
        body: JSON.stringify({}),
      });
      const { riderToken } = await rl.json();
      const statuses = {};
      for (const ep of ["dispatch", "cancel", "withdraw"]) {
        const r = await fetch(`${base}/api/orders/${order.id}/${ep}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Carly-Rider-Token": riderToken },
          body: JSON.stringify({}),
        });
        statuses[ep] = r.status;
        if (r.status !== 403) throw new Error(`Expected 403 on /${ep}, got ${r.status}`);
      }
      return { statuses };
    });

    // 5. Attacker tries to redirect payoutAddress at /settle
    await record("ADV-05", "outsider", "Tamper payoutAddress in POST /settle body", async () => {
      const r = await fetch(`${base}/api/orders/${order.id}/settle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryCode: "CARLY-AAAA-BBBB-CCCC-DDDD",
          payoutAddress: "ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqtluwtr2kvklhu2q5kz9fsedtmsvummjtqrm4tu0",
        }),
      });
      const j = await r.json();
      if (r.status !== 400 || j.code !== "TAMPERED_PAYOUT_ADDRESS") {
        throw new Error(`Expected 400 TAMPERED_PAYOUT_ADDRESS, got ${r.status}`);
      }
      return { httpStatus: r.status, code: j.code };
    });

    // 6. Buyer/outsider sends secret S2 to /invoice (Invariant 7)
    await record("ADV-06", "buyer", "Send deliveryCode / preimage to POST /invoice", async () => {
      const sec = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
      const r = await fetch(`${base}/api/orders/${order.id}/invoice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentHash: sec.paymentHashHex, deliveryCode: sec.deliveryCode }),
      });
      if (r.status !== 400) throw new Error(`Expected 400 SECURITY_VIOLATION, got ${r.status}`);
      return { httpStatus: r.status };
    });

    // 7. Carly operator / outsider inspects orders.json & events.json -> zero secrets or tokens
    await record("ADV-07", "carly-operator", "Inspect persisted orders.json & events.json for secret/token leaks", async () => {
      const rawOrders = fs.readFileSync(path.join(dir, "orders.json"), "utf8");
      const rawEvents = fs.readFileSync(path.join(dir, "events.json"), "utf8");
      if (rawOrders.includes(sellerToken) || rawEvents.includes(sellerToken)) {
        throw new Error("Raw sellerToken leaked on disk!");
      }
      const publicState = await fetch(`${base}/api/orders/${order.id}`).then((response) => response.text());
      const authoritativeState = fs.readFileSync(path.join(dir, "state.json"), "utf8");
      for (const secret of [privateBuyerSecret.deliveryCode, privateBuyerSecret.preimageHex]) {
        if (secret && [rawOrders, rawEvents, publicState, authoritativeState].some((value) => value.includes(secret))) throw new Error("Buyer secret leaked before settlement");
      }
      return { sellerTokenLeaked: false, buyerSecretLeakedBeforeSettlement: false, ordersJsonBytes: rawOrders.length, eventsJsonBytes: rawEvents.length };
    });

    // 8. Outsider tries to exhaust hub with open orders (> CARLY_MAX_OPEN_ORDERS_PER_IP=5)
    await record("ADV-08", "outsider", "Flood POST /api/orders past per-IP open-order cap", async () => {
      let hit429 = false;
      for (let i = 0; i < 8; i++) {
        const r = await fetch(`${base}/api/orders`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sellerHandle: "@flood", itemName: `Flood ${i}`, amountCkb: 10, dispatchCost: 0, depositCkb: 0 }),
        });
        if (r.status === 429) {
          hit429 = true;
          break;
        }
      }
      if (!hit429) throw new Error("Expected 429 open-order cap");
      return { rateLimitedWith429: true };
    });

    // 9. Wash-trading via hosted demo buyer excluded from settled reputation
    await record("ADV-09", "seller", "Wash-trade reputation using hosted demo buyer node", async () => {
      const fakeEvents = [
        { orderId: "ord_1", type: "ORDER_CREATED", sellerId: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", sellerHandle: "@wash" },
        { orderId: "ord_1", type: "DEMO_HOSTED_BUYER_FALLBACK" },
        { orderId: "ord_1", type: "GOODS_HOLD_SETTLED" },
      ];
      const aggs = computeSellerAggregates(fakeEvents);
      if (aggs[0].settled !== 0 || aggs[0].demoOrders !== 1) {
        throw new Error(`Wash trade leaked into settled: ${JSON.stringify(aggs[0])}`);
      }
      return { settled: aggs[0].settled, demoOrders: aggs[0].demoOrders };
    });
    for (const probe of [
      { id: "ADV-10", role: "outsider", attack: "Stored HTML attempts to read a simulated private-code canary", fixture: "fixtures/browser_xss.json", valid: (value) => value.pass === true, mode: "REAL_CHROME_STORED_XSS" },
      { id: "ADV-11", role: "buyer", attack: "Replay settlement and race settlement against cancellation", fixture: "fixtures/failure_matrix.json", valid: (value) => value.summary.failed === 0, mode: "REAL_FNN_REPLAY_AND_MOCKED_RACE" },
      { id: "ADV-12", role: "rider", attack: "Retry after lost settlement response and intermittent connectivity", fixture: "fixtures/buyer_rider_browser.json", valid: (value) => value.pass && value.singleSettlementRequest && value.offlineFailsClosed, mode: "REAL_CHROME_AND_FNN" },
      { id: "ADV-13", role: "carly-operator", attack: "Interrupt payout broadcast and restart withdrawal", fixture: "fixtures/payout_crash_real.json", valid: (value) => value.pass === true, mode: "REAL_CKB_TESTNET_SIGKILL" },
    ]) {
      await record(probe.id, probe.role, probe.attack, async () => {
        const value = JSON.parse(fs.readFileSync(probe.fixture, "utf8"));
        if (!probe.valid(value)) throw new Error(`Failed referenced experiment ${probe.fixture}`);
        return { evidence: probe.fixture, experimentMode: probe.mode, recordedAt: value.recordedAt || value.generatedAt, boundary: "This record consolidates the referenced dated experiment; it does not rerun that experiment." };
      });
    }
  } finally {
    serverProc.kill("SIGKILL");
    fs.rmSync(dir, { recursive: true, force: true });
  }

  const report = {
    generatedAt: new Date().toISOString(),
    summary: {
      total: attempts.length,
      blockedOrHandled: attempts.filter((a) => a.blockedOrHandled).length,
      failed: attempts.filter((a) => !a.blockedOrHandled).length,
    },
    attempts,
  };
  fs.writeFileSync("fixtures/final_adversarial.json", JSON.stringify(report, null, 2));
  console.log("\nAdversarial Summary:", JSON.stringify(report.summary));
  if (report.summary.failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
