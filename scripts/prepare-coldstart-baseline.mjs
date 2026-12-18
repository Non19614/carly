// Rebuild the historical UI with observation hooks only. Payment behavior is unchanged.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const dir = process.env.CARLY_BASELINE_DIR || "/tmp/carly-coldstart-baseline";
fs.mkdirSync(dir, { recursive: true });
const archive = execFileSync("rtk", ["proxy", "git", "archive", "4a0c1fb"], { maxBuffer: 50 * 1024 * 1024 });
execFileSync("rtk", ["proxy", "tar", "-x", "-C", dir], { input: archive });
if (!fs.existsSync(path.join(dir, "node_modules"))) fs.symlinkSync(path.resolve("node_modules"), path.join(dir, "node_modules"), "dir");
const file = path.join(dir, "web/main.js");
let source = fs.readFileSync(file, "utf8");
source = "window.__carlyWalletMeasurements = [];\nfunction measureLegacy(stage) { window.__carlyWalletMeasurements.push({stage,at:new Date().toISOString(),elapsedMs:performance.now()}); }\n" + source;
const hooks = [
  ["function getOrCreateBrowserKeys() {", 'function getOrCreateBrowserKeys() { measureLegacy("key-generation-start");'],
  ['return { fiberKey: hexToBytes(fk), ckbKey: hexToBytes(ck) };', 'measureLegacy("keys-ready"); return { fiberKey: hexToBytes(fk), ckbKey: hexToBytes(ck) };'],
  ['const fiber = new Fiber();', 'measureLegacy("wasm-boot-start"); const fiber = new Fiber();'],
  ['coldStartState.timings.wasmBootMs = Math.round(performance.now() - t0);', 'coldStartState.timings.wasmBootMs = Math.round(performance.now() - t0); measureLegacy("wasm-ready");'],
  ['const tFund0 = Date.now();', 'const tFund0 = Date.now(); measureLegacy("faucet-start");'],
  ['if (bal === 0n) throw new Error("Testnet faucet confirmation timed out. Try again or use Demo Hosted Buyer.");', 'if (bal === 0n) throw new Error("Testnet faucet confirmation timed out. Try again or use Demo Hosted Buyer."); measureLegacy("funds-detected");'],
  ['await wasmFiber.invokeCommand("open_channel", [', 'measureLegacy("channel-request-start"); await wasmFiber.invokeCommand("open_channel", ['],
  ['wasmReadyChannel = ready;', 'wasmReadyChannel = ready; measureLegacy("channel-ready");'],
];
for (const [before, after] of hooks) {
  if (!source.includes(before)) throw new Error(`Baseline hook missing: ${before}`);
  source = source.replace(before, after);
}
fs.writeFileSync(file, source);
execFileSync("rtk", ["npm", "run", "build"], { cwd: dir, stdio: "inherit" });
console.log(`Historical build with observation hooks: ${dir}/web/dist`);
