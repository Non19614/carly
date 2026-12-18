import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { FiberClient } from "../packages/escrow-core/fiber-client.mjs";
const source = process.env.CARLY_SWEEPER_SOURCE || "data";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "carly-real-sweeper-"));
for (const file of ["orders.json", "events.json"]) fs.copyFileSync(path.join(source, file), path.join(dir, file));
const before = JSON.parse(fs.readFileSync(path.join(dir, "orders.json"), "utf8"));
const report = { recordedAt: new Date().toISOString(), mode: "REAL_LOCAL_FNN_WITH_COPIED_LEGACY_ORDERS", opensOrderInBrowser: false, createsNewPayment: false, cancelsOverdueTestnetHolds: true, transitions: [], pass: false };
let proc;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function boot() {
  proc = spawn(process.execPath, ["server/index.mjs"], { env: { ...process.env, PORT: "4229", CARLY_BIND_HOST: "127.0.0.1", CARLY_DATA_DIR: dir, CARLY_DEMO_BUYER_FIBER_RPC: "", CARLY_WEBHOOK_URL: "", CARLY_WEBHOOK_SECRET: "" }, stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Sweeper API failed to start")), 10000);
    proc.stdout.on("data", (data) => { if (data.toString().includes("listening")) { clearTimeout(timeout); resolve(); } });
    proc.once("exit", (code) => { clearTimeout(timeout); reject(new Error(`Sweeper API exited ${code}`)); });
  });
}
async function stop() { if (!proc || proc.exitCode !== null || proc.signalCode !== null) return; const exited = new Promise((resolve) => proc.once("exit", resolve)); proc.kill("SIGTERM"); await exited; }
try {
  await boot();
  await sleep(8000);
  const after = JSON.parse(fs.readFileSync(path.join(dir, "orders.json"), "utf8"));
  const hub = new FiberClient("http://127.0.0.1:8237");
  for (const order of Object.values(after)) {
    if (before[order.id]?.status !== "LOCKED" || order.status === "LOCKED") continue;
    const invoice = await hub.getInvoice(order.paymentHash).catch(() => null);
    report.transitions.push({ orderId: order.id, from: "LOCKED", to: order.status, fiberInvoiceStatus: invoice?.status || "NOT_FOUND_UNVERIFIED", deliveryWindowMs: order.deliveryWindowMs });
  }
  assert.ok(report.transitions.some((item) => (item.to === "EXPIRED" && item.fiberInvoiceStatus === "Expired") || (item.to === "CANCELLED" && item.fiberInvoiceStatus === "Cancelled")), "No overdue order was refunded on real fnn");
  await stop();
  const eventCount = JSON.parse(fs.readFileSync(path.join(dir, "events.json"), "utf8")).length;
  await boot();
  await sleep(6500);
  await stop();
  const eventsAfterRestart = JSON.parse(fs.readFileSync(path.join(dir, "events.json"), "utf8")).length;
  assert.equal(eventsAfterRestart, eventCount);
  report.restartAddsNoDuplicateEvents = true;
  report.pass = true;
} catch (error) { report.error = error.stack; process.exitCode = 1; }
finally { await stop(); fs.writeFileSync("fixtures/sweeper_real.json", JSON.stringify(report, null, 2) + "\n"); console.log(JSON.stringify(report)); }
