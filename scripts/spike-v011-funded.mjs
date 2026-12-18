import fs from "node:fs";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { parse, stringify } from "yaml";
import { ccc } from "@ckb-ccc/core";

const root = process.env.CARLY_SPIKE_DIR || "/tmp/carly-v011-funded";
const binary = process.env.CARLY_FNN_V011_BIN || "/tmp/carly-v011-bin/fnn";
const template = process.env.CARLY_FNN_V011_CONFIG || "/tmp/carly-v011-bin/config/testnet/config.yml";
const report = { recordedAt: new Date().toISOString(), mode: "REAL_TESTNET_ISOLATED_V011", productionTouched: false, nodes: [], calls: [], pass: false };
const processes = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function rpc(index, method, params = []) {
  const response = await fetch(`http://127.0.0.1:${19037 + index * 10}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(20000) }).then((r) => r.json());
  // Never record settlement preimages or private keys.
  report.calls.push({ at: new Date().toISOString(), index, method, response: JSON.parse(JSON.stringify(response, (key, value) => /preimage/i.test(key) && value ? "[REDACTED]" : value)) });
  return response;
}
function save() { fs.writeFileSync("fixtures/spike_v011_funded.json", JSON.stringify(report, (key, value) => /preimage/i.test(key) && value && typeof value === "string" ? "[REDACTED]" : value, 2) + "\n"); }
try {
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  for (let i = 0; i < 3; i++) {
    const dir = `${root}/${i}`;
    fs.mkdirSync(`${dir}/ckb`, { recursive: true, mode: 0o700 });
    if (!fs.existsSync(`${dir}/ckb/key`)) fs.writeFileSync(`${dir}/ckb/key`, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
    const config = parse(fs.readFileSync(template, "utf8"), { schema: "failsafe" });
    if (config.fiber.chain !== "testnet") throw new Error("Spike requires testnet configuration");
    config.fiber.listening_addr = `/ip4/127.0.0.1/tcp/${19038 + i * 10}`;
    config.fiber.bootnode_addrs = [];
    config.fiber.announce_listening_addr = false;
    config.fiber.open_channel_auto_accept_min_ckb_funding_amount = 10000000000;
    config.fiber.auto_accept_channel_ckb_funding_amount = 10000000000;
    config.ckb.udt_whitelist = [];
    config.fiber.announced_addrs = [];
    config.rpc = { listening_addr: `127.0.0.1:${19037 + i * 10}` };
    delete config.lsp;
    config.services = ["fiber", "rpc", "ckb"];
    fs.writeFileSync(`${dir}/config.yml`, stringify(config));
    const log = fs.openSync(`${dir}/run.log`, "a", 0o600);
    processes.push(spawn(binary, ["-c", `${dir}/config.yml`, "-d", dir], { env: { ...process.env, FIBER_SECRET_KEY_PASSWORD: "isolated-testnet-experiment" }, stdio: ["ignore", log, log] }));
    let info;
    for (let n = 0; n < 40; n++) { try { info = (await rpc(i, "node_info")).result; if (info) break; } catch {} await sleep(250); }
    if (!info?.version?.startsWith("0.11.0-rc2")) throw new Error(`Node ${i} did not start on required version`);
    const lock = ccc.Script.from({ codeHash: info.default_funding_lock_script.code_hash, hashType: info.default_funding_lock_script.hash_type, args: info.default_funding_lock_script.args });
    const address = ccc.Address.from({ script: lock, prefix: "ckt" }).toString();
    report.nodes.push({ role: ["buyer", "carly", "seller"][i], address, pubkey: info.pubkey, version: info.version, requiredTestCkb: [1100, 1200, 200][i], lock });
    save();
  }
  const client = new ccc.ClientPublicTestnet({ url: "https://testnet.ckbapp.dev/" });
  for (const node of report.nodes) {
    const balance = await client.getBalanceSingle(node.lock);
    node.balanceBefore = balance.toString();
    if (balance < BigInt(node.requiredTestCkb) * 100000000n) {
      try {
        const res = await fetch("https://faucet-api.nervos.org/claim_events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ claim_event: { address_hash: node.address, amount: "10000" } }), signal: AbortSignal.timeout(25000) });
        node.faucet = { status: res.status, body: (await res.text()).slice(0, 1500) };
      } catch (error) { node.faucet = { error: error.message }; }
    }
    save();
  }
  for (let n = 0; n < 90; n++) {
    for (const node of report.nodes) node.balance = (await client.getBalanceSingle(node.lock)).toString();
    save();
    if (report.nodes.every((node) => BigInt(node.balance) >= BigInt(node.requiredTestCkb) * 100000000n)) break;
    if (n === 89) throw new Error("Funding unavailable. Fund the listed isolated CKB TESTNET addresses to requiredTestCkb, then rerun this script with the same CARLY_SPIKE_DIR.");
    await sleep(2000);
  }
  for (const [a, b] of [[0, 1], [1, 2]]) {
    const peerInfo = (await rpc(b, "node_info")).result;
    // Tentacle peer ID uses SHA256 of the compressed public key.
    const bytes = Buffer.concat([Buffer.from([0x12, 0x20]), crypto.createHash("sha256").update(Buffer.from(peerInfo.pubkey.replace(/^0x/, ""), "hex")).digest()]);
    let value = BigInt("0x" + bytes.toString("hex"));
    let encoded = "";
    const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
    while (value > 0n) { encoded = alphabet[Number(value % 58n)] + encoded; value /= 58n; }
    const peerId = peerInfo.node_id || peerInfo.peer_id || encoded;
    const address = peerInfo.addresses?.[0] || `/ip4/127.0.0.1/tcp/${19038 + b * 10}/p2p/${peerId}`;
    const connect = await rpc(a, "connect_peer", [{ address, save: true }]);
    if (connect.error) throw new Error(JSON.stringify(connect.error));
    await sleep(2000);
    const existing = (await rpc(a, "list_channels", [{}])).result?.channels || [];
    if (!existing.some((c) => c.pubkey === report.nodes[b].pubkey)) {
      const opened = await rpc(a, "open_channel", [{ pubkey: report.nodes[b].pubkey, funding_amount: "0x174876e800", public: false, tlc_fee_proportional_millionths: "0x1388" }]);
      if (opened.error) throw new Error(JSON.stringify(opened.error));
    }
    for (let n = 0; n < 180; n++) {
      const channels = (await rpc(a, "list_channels", [{}])).result?.channels || [];
      if (channels.some((c) => c.pubkey === report.nodes[b].pubkey && c.state?.state_name === "ChannelReady")) break;
      if (n === 179) throw new Error(`Channel ${a}->${b} not ready`);
      await sleep(2000);
    }
  }
  report.channelsReady = true;
  save();
  // Actual funded hold, reject, settle and cancel probes follow only after both channels are ready.
  const preimage = crypto.randomBytes(32);
  const hash = "0x" + crypto.createHash("sha256").update(preimage).digest("hex");
  const invoice = await rpc(2, "new_invoice", [{ amount: "0x3b9aca00", currency: "Fibt", payment_hash: hash, hash_algorithm: "sha256", expiry: "0xe10" }]);
  if (invoice.error) throw new Error(JSON.stringify(invoice.error));
  const payment = await rpc(0, "send_payment", [{ invoice: invoice.result.invoice_address, trampoline_hops: [report.nodes[1].pubkey], max_fee_amount: "0x5f5e100" }]);
  if (payment.error) throw new Error(JSON.stringify(payment.error));
  const wrong = await rpc(2, "settle_invoice", [{ payment_hash: hash, payment_preimage: "0x" + crypto.randomBytes(32).toString("hex") }]);
  report.wrongPreimageRejected = wrong.error?.code === -32000 && /Hash mismatch/.test(wrong.error.message);
  for (let n = 0; n < 60; n++) { if ((await rpc(2, "get_invoice", [{ payment_hash: hash }])).result?.status === "Received") break; await sleep(1000); }
  report.balancesBeforeSettle = (await rpc(1, "list_channels", [{}])).result;
  const settled = await rpc(2, "settle_invoice", [{ payment_hash: hash, payment_preimage: "0x" + preimage.toString("hex") }]);
  if (settled.error) throw new Error(JSON.stringify(settled.error));
  await sleep(5000);
  report.paymentAfterSettle = await rpc(0, "get_payment", [{ payment_hash: hash }]);
  report.balancesAfterSettle = (await rpc(1, "list_channels", [{}])).result;
  const localSum = (snapshot) => snapshot.channels.reduce((sum, channel) => sum + BigInt(channel.local_balance), 0n);
  report.atomicFee = { expectedShannons: "5000000", actualShannons: (localSum(report.balancesAfterSettle) - localSum(report.balancesBeforeSettle)).toString() };
  const cancelHash = "0x" + crypto.randomBytes(32).toString("hex");
  const cancelInvoice = await rpc(2, "new_invoice", [{ amount: "0x3b9aca00", currency: "Fibt", payment_hash: cancelHash, hash_algorithm: "sha256", expiry: "0xe10" }]);
  const beforeCancel = (await rpc(1, "list_channels", [{}])).result;
  await rpc(0, "send_payment", [{ invoice: cancelInvoice.result.invoice_address, trampoline_hops: [report.nodes[1].pubkey], max_fee_amount: "0x5f5e100" }]);
  let received = false;
  for (let n = 0; n < 60; n++) { if ((await rpc(2, "get_invoice", [{ payment_hash: cancelHash }])).result?.status === "Received") { received = true; break; } await sleep(1000); }
  if (!received) throw new Error("Cancellation probe never reached Received");
  await rpc(2, "cancel_invoice", [{ payment_hash: cancelHash }]);
  for (let n = 0; n < 60; n++) { report.cancelledPayment = await rpc(0, "get_payment", [{ payment_hash: cancelHash }]); if (report.cancelledPayment.result?.status === "Failed") break; await sleep(1000); }
  const afterCancel = (await rpc(1, "list_channels", [{}])).result;
  report.cancelledFeeShannons = (localSum(afterCancel) - localSum(beforeCancel)).toString();
  report.pass = report.wrongPreimageRejected && report.paymentAfterSettle.result?.status === "Success" && report.atomicFee.actualShannons === report.atomicFee.expectedShannons && report.cancelledPayment.result?.status === "Failed" && report.cancelledFeeShannons === "0";
} catch (error) { report.blocker = error.message; process.exitCode = 1; }
finally { save(); for (const proc of processes) proc.kill("SIGTERM"); console.log(JSON.stringify({ pass: report.pass, blocker: report.blocker, nodes: report.nodes.map(({ role, address, requiredTestCkb, balance, faucet }) => ({ role, address, requiredTestCkb, balance, faucet })) }, null, 2)); }
