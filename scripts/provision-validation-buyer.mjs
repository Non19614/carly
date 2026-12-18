import fs from "node:fs";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { parse, stringify } from "yaml";
import { ccc } from "@ckb-ccc/core";
const dir = "/tmp/carly-v010-validation-buyer";
const url = "http://127.0.0.1:19137";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const rpc = async (endpoint, method, params = []) => {
  const result = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(20000) }).then((r) => r.json());
  if (result.error) throw new Error(`${method}: ${result.error.message}`);
  return result.result;
};
let info = await rpc(url, "node_info").catch(() => null);
if (!info) {
  fs.mkdirSync(`${dir}/ckb`, { recursive: true, mode: 0o700 });
  if (!fs.existsSync(`${dir}/ckb/key`)) fs.writeFileSync(`${dir}/ckb/key`, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
  const config = parse(fs.readFileSync("nodes/seller/config.yml", "utf8"), { schema: "failsafe" });
  config.fiber.listening_addr = "/ip4/127.0.0.1/tcp/19138";
  config.fiber.announced_node_name = "carly-validation-buyer";
  config.fiber.announced_addrs = [];
  config.fiber.announce_listening_addr = false;
  config.fiber.bootnode_addrs = [];
  config.rpc = { listening_addr: "127.0.0.1:19137" };
  config.ckb.udt_whitelist = [];
  fs.writeFileSync(`${dir}/config.yml`, stringify(config));
  const log = fs.openSync(`${dir}/run.log`, "a", 0o600);
  const proc = spawn("tools/fnn-v0.10.1/fnn", ["-c", `${dir}/config.yml`, "-d", dir], { detached: true, env: { ...process.env, FIBER_SECRET_KEY_PASSWORD: "validation-testnet-only" }, stdio: ["ignore", log, log] });
  fs.writeFileSync(`${dir}/pid`, String(proc.pid));
  proc.unref();
  for (let attempt = 0; attempt < 50; attempt++) { info = await rpc(url, "node_info").catch(() => null); if (info) break; await sleep(250); }
}
if (info?.version !== "0.10.1") throw new Error("Validation node is not the required release");
const lock = ccc.Script.from({ codeHash: info.default_funding_lock_script.code_hash, hashType: info.default_funding_lock_script.hash_type, args: info.default_funding_lock_script.args });
const address = ccc.Address.from({ script: lock, prefix: "ckt" }).toString();
const client = new ccc.ClientPublicTestnet();
if (await client.getBalanceSingle(lock) < 1200_00000000n) {
  const response = await fetch("https://faucet-api.nervos.org/claim_events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ claim_event: { address_hash: address, amount: "10000" } }) });
  if (!response.ok) throw new Error(`Free testnet faucet failed ${response.status}; funding address ${address}`);
  for (let attempt = 0; attempt < 90; attempt++) { if (await client.getBalanceSingle(lock) >= 1200_00000000n) break; await sleep(2000); }
}
const hub = await rpc("http://127.0.0.1:8237", "node_info");
const hash = Buffer.concat([Buffer.from([0x12, 0x20]), crypto.createHash("sha256").update(Buffer.from(hub.pubkey, "hex")).digest()]);
let value = BigInt("0x" + hash.toString("hex")), peer = "";
const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
while (value) { peer = alphabet[Number(value % 58n)] + peer; value /= 58n; }
await rpc(url, "connect_peer", [{ address: `/ip4/127.0.0.1/tcp/8238/p2p/${peer}`, save: true }]);
await sleep(2000);
const channels = (await rpc(url, "list_channels", [{}])).channels;
if (!channels.length) await rpc(url, "open_channel", [{ pubkey: hub.pubkey, funding_amount: "0x174876e800", public: false }]);
let ready;
for (let attempt = 0; attempt < 180; attempt++) {
  ready = (await rpc(url, "list_channels", [{}])).channels.find((channel) => channel.state?.state_name === "ChannelReady");
  if (ready) break;
  await sleep(2000);
}
const report = { recordedAt: new Date().toISOString(), mode: "REAL_CKB_TESTNET_ISOLATED_VALIDATION_BUYER", rpc: url, address, version: info.version, pubkey: info.pubkey, ready: Boolean(ready), channelId: ready?.channel_id };
fs.writeFileSync("fixtures/validation_buyer.json", JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report));
if (!ready) process.exitCode = 1;
