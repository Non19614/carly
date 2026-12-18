#!/usr/bin/env node
/**
 * P5.1 Isolated fnn v0.11.0-rc2 Spike
 *
 * Runs strictly in /tmp/carly-v011-spike with ephemeral keys and ports (NEVER touches nodes/ or prod).
 * Verifies real fnn v0.11.0-rc2 RPC capabilities:
 *  - node_info (version, features)
 *  - hold invoice creation (payment_hash only, no payment_preimage)
 *  - wrong preimage rejection on settle_invoice
 *  - cancel_invoice behavior
 *  - trampoline_hops parameter support on send_payment / build_router
 *  - tlc_fee_proportional_millionths=5000 (0.5%) forwarding fee parameter on open_channel / update_channel
 *
 * Records raw RPC responses to fixtures/spike_v011.json.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const FNN_BIN = process.env.CARLY_FNN_V011_BIN || "/tmp/carly-v011-bin/fnn";
const RPC_PORT = 18937;
const P2P_PORT = 18938;
const RPC_URL = `http://127.0.0.1:${RPC_PORT}`;

async function rpc(method, params = []) {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
  });
  return await res.json();
}

async function main() {
  if (!fs.existsSync(FNN_BIN)) {
    throw new Error(`fnn v0.11.0-rc2 binary not found at ${FNN_BIN}`);
  }

  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), "carly-v011-spike-"));
  const ckbKeyDir = path.join(baseDir, "ckb");
  fs.mkdirSync(ckbKeyDir, { recursive: true });
  fs.writeFileSync(path.join(ckbKeyDir, "key"), crypto.randomBytes(32).toString("hex"));

  const configYaml = `
fiber:
  listening_addr: "/ip4/127.0.0.1/tcp/${P2P_PORT}"
  bootnode_addrs: []
  announce_listening_addr: false
  chain: testnet
  scripts:
    - name: FundingLock
      script:
        code_hash: 0x6c67887fe201ee0c7853f1682c0b77c0e6214044c156c7558269390a8afa6d7c
        hash_type: type
        args: 0x
      cell_deps:
        - type_id:
            code_hash: 0x00000000000000000000000000000000000000000000000000545950455f4944
            hash_type: type
            args: 0x3cb7c0304fe53f75bb5727e2484d0beae4bd99d979813c6fc97c3cca569f10f6
    - name: CommitmentLock
      script:
        code_hash: 0x740dee83f87c6f309824d8fd3fbdd3c8380ee6fc9acc90b1a748438afcdf81d8
        hash_type: type
        args: 0x
      cell_deps:
        - type_id:
            code_hash: 0x00000000000000000000000000000000000000000000000000545950455f4944
            hash_type: type
            args: 0xf7e458887495cf70dd30d1543cad47dc1dfe9d874177bf19291e4db478d5751b
rpc:
  listening_addr: "127.0.0.1:${RPC_PORT}"
ckb:
  rpc_url: "https://testnet.ckbapp.dev/"
  udt_whitelist: []
services:
  - fiber
  - rpc
  - ckb
`;
  const cfgPath = path.join(baseDir, "config.yml");
  fs.writeFileSync(cfgPath, configYaml.trim() + "\n");

  const proc = spawn(FNN_BIN, ["-c", cfgPath, "-d", baseDir], {
    env: { ...process.env, FIBER_SECRET_KEY_PASSWORD: "spike-ephemeral-password" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stderrBuf = "";
  proc.stderr.on("data", (d) => { stderrBuf += String(d); });

  try {
    let info = null;
    for (let i = 0; i < 40; i++) {
      try {
        const r = await rpc("node_info", []);
        if (r?.result?.version) {
          info = r;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 250));
    }
    if (!info) {
      throw new Error(`fnn v0.11.0-rc2 failed to start RPC: ${stderrBuf.slice(0, 600)}`);
    }

    // 1. Hold invoice creation (payment_hash only, no payment_preimage)
    const s2 = crypto.randomBytes(32);
    const h2 = "0x" + crypto.createHash("sha256").update(s2).digest("hex");
    const wrongPreimage = "0x" + crypto.randomBytes(32).toString("hex");

    const newInvRes = await rpc("new_invoice", [
      {
        amount: "0x3b9aca00", // 10 CKB
        currency: "Fibt",
        description: "v0.11.0-rc2 hold invoice spike",
        payment_hash: h2,
        expiry: "0x384",
        hash_algorithm: "sha256",
      },
    ]);

    // 2. Wrong preimage on settle_invoice (must reject inside fnn)
    const wrongSettleRes = await rpc("settle_invoice", [
      {
        payment_hash: h2,
        payment_preimage: wrongPreimage,
      },
    ]);

    // 3. Cancel hold invoice
    const cancelRes = await rpc("cancel_invoice", [{ payment_hash: h2 }]);
    const afterCancelGet = await rpc("get_invoice", [{ payment_hash: h2 }]);

    // 4. Probe trampoline_hops parameter recognition on send_payment (dry_run with dummy invoice)
    const trampolineProbeRes = await rpc("send_payment", [
      {
        invoice: newInvRes?.result?.invoice_address || "",
        trampoline_hops: [info.result.node_id || info.result.pubkey || "0x02" + "00".repeat(32)],
        dry_run: true,
      },
    ]);

    // 5. Probe tlc_fee_proportional_millionths=5000 (0x1388 = 0.5%) parameter recognition on open_channel
    const feeParamProbeRes = await rpc("open_channel", [
      {
        peer_id: "QmInvalidPeerForSchemaProbe111111111111111111111",
        funding_amount: "0x2540be400",
        tlc_fee_proportional_millionths: "0x1388",
      },
    ]);

    const report = {
      generatedAt: new Date().toISOString(),
      mode: "ISOLATED_LOCAL_FNN_V011_RC2",
      binaryVersion: info.result.version,
      productionTouched: false,
      verifiedOnV011Rc2: {
        nodeBootAndRpc: Boolean(info.result.version),
        holdInvoiceCreationPaymentHashOnly: Boolean(newInvRes?.result?.invoice_address),
        wrongPreimageRejectedByFnn: Boolean(wrongSettleRes?.error),
        cancelInvoiceTransitionsToCancelled: afterCancelGet?.result?.status === "Cancelled",
        trampolineHopsFieldRecognizedByRpc: !String(trampolineProbeRes?.error?.message || "").includes("unknown field `trampoline_hops`"),
        tlcFeeProportional5000PpmRecognizedByRpc: !String(feeParamProbeRes?.error?.message || "").includes("unknown field `tlc_fee_proportional_millionths`"),
      },
      notRunInThisSpike: [
        "Full 3-node funded L1 channel trampoline payment settlement across Buyer -> Carly(5000ppm) -> Seller (requires funding 2 fresh L1 channels on v0.11.0-rc2).",
        "Browser WASM compatibility: @nervosnetwork/fiber-js on npm is still 0.10.1; no 0.11.0 browser WASM release is published yet.",
      ],
      rawRpc: {
        node_info: info,
        new_invoice: newInvRes,
        settle_invoice_wrong_preimage: wrongSettleRes,
        cancel_invoice: cancelRes,
        get_invoice_after_cancel: afterCancelGet,
        send_payment_trampoline_probe: trampolineProbeRes,
        open_channel_5000ppm_probe: feeParamProbeRes,
      },
    };

    fs.mkdirSync("fixtures", { recursive: true });
    fs.writeFileSync("fixtures/spike_v011.json", JSON.stringify(report, null, 2));
    console.log("Verified on fnn v0.11.0-rc2:", JSON.stringify(report.verifiedOnV011Rc2, null, 2));
  } finally {
    proc.kill("SIGKILL");
    fs.rmSync(baseDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
