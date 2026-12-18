import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { ccc } from "@ckb-ccc/core";
import { PayoutService } from "../packages/escrow-core/payout-service.mjs";
import { EscrowService } from "../packages/escrow-core/escrow-service.mjs";
import { FiberClient } from "../packages/escrow-core/fiber-client.mjs";
import { generateDeliverySecret } from "../packages/escrow-core/crypto.mjs";

const payoutKeyHex = "0x" + fs.readFileSync("nodes/payout-float.key", "utf8").trim().replace(/^0x/, "");
if (process.argv[2] === "--child") {
  const dir = process.argv[3];
  const service = new EscrowService({ sellerFiber: {}, dataDir: dir });
  const order = Object.values(service.orders)[0];
  const payout = new PayoutService({ dataDir: dir, payoutKeyHex, payoutSalt: "crash-test", onEvent: (type, details) => service._appendEvent(type, details.orderId, details) });
  const send = payout.client.sendTransaction.bind(payout.client);
  payout.client.sendTransaction = async (...args) => {
    await send(...args);
    process.kill(process.pid, "SIGKILL");
  };
  await payout.withdrawOrder(order, { address: order.payoutAddress });
  throw new Error("Fault injection did not execute");
} else {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "carly-real-payout-crash-"));
  const report = { recordedAt: new Date().toISOString(), mode: "REAL_FNN_AND_CKB_TESTNET", fault: "SIGKILL after L1 broadcast before response persistence", pass: false };
  try {
    const hub = new FiberClient("http://127.0.0.1:8237");
    const buyer = new FiberClient(process.env.CARLY_CRASH_BUYER_RPC || "http://127.0.0.1:8247");
    const client = new ccc.ClientPublicTestnet();
    const recipientKey = "0x" + fs.readFileSync("nodes/demo-seller-recipient.key", "utf8").trim().replace(/^0x/, "");
    const address = await new ccc.SignerCkbPrivateKey(client, recipientKey).getRecommendedAddress();
    const service = new EscrowService({ sellerFiber: hub, demoBuyerFiber: buyer, dataDir: dir });
    const { order } = service.createOrder({ sellerHandle: "@crash-test", itemName: "Crash test", amountCkb: 100, dispatchCost: 0, payoutAddress: address, kind: "benchmark" });
    const secret = generateDeliverySecret({ orderId: order.id, derivationVersion: 2 });
    await service.issueHoldInvoice(order.id, secret.paymentHashHex);
    await service.payWithDemoHostedBuyer(order.id);
    await service.settleWithDeliveryCode(order.id, secret.deliveryCode);
    const child = spawn(process.execPath, ["scripts/payout-crash-real.mjs", "--child", dir], { stdio: ["ignore", "pipe", "pipe"] });
    let diagnostic = "";
    child.stderr.on("data", (data) => { diagnostic += data.toString(); });
    const exit = await new Promise((resolve) => child.on("exit", (code, signal) => resolve({ code, signal })));
    assert.equal(exit.signal, "SIGKILL", diagnostic);
    const persisted = JSON.parse(fs.readFileSync(path.join(dir, "payouts.json"), "utf8"))[order.id];
    assert.equal(persisted.status, "REQUESTED");
    assert.ok(persisted.txHash && persisted.signedTransactionHex);
    const recovered = new PayoutService({ dataDir: dir, payoutKeyHex, payoutSalt: "crash-test" });
    await recovered.reconcilePendingPayouts();
    const result = await recovered.withdrawOrder(service.getOrder(order.id), { address });
    assert.equal(result.idempotent, true);
    assert.equal(result.payout.txHash, persisted.txHash);
    const tx = await recovered.client.getTransaction(persisted.txHash);
    assert.ok(["pending", "proposed", "committed"].includes(tx.status));
    Object.assign(report, { pass: true, signal: exit.signal, orderId: order.id, txHash: persisted.txHash, chainStatus: tx.status, replayIdempotent: result.idempotent, payoutRecords: Object.keys(recovered.payouts).length });
  } catch (error) { report.error = error.stack; process.exitCode = 1; }
  finally { fs.writeFileSync("fixtures/payout_crash_real.json", JSON.stringify(report, null, 2) + "\n"); console.log(JSON.stringify(report)); }
}
