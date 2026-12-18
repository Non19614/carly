import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

const baseline = fs.mkdtempSync(path.join(os.tmpdir(), "carly-semantic-red-"));
const acceptance = `
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { EscrowService } from "./packages/escrow-core/escrow-service.mjs";
function service() { return new EscrowService({ dataDir: fs.mkdtempSync(path.join(os.tmpdir(), "carly-red-order-")), sellerFiber: { async newHoldInvoice(){return { invoice_address:"fibt1mock" };}, async getInvoice(){return {status:"Received"};} } }); }
test("reject uncapped 35 percent deposit even when legacy tier requested", () => {
  const s=service(); assert.throws(()=>s.createOrder({sellerHandle:"@attacker",itemName:"Item",amountCkb:100,depositCkb:35,dispatchCost:10,depositRatePct:35,depositPaymentHash:"0x"+"11".repeat(32)}));
});
test("outsider eligibility check never appends a handover event", async () => {
  const s=service(); const {order}=s.createOrder({sellerHandle:"@test",itemName:"Item",amountCkb:100,dispatchCost:0});
  await s.issueHoldInvoice(order.id,"0x"+"22".repeat(32)); await s.verifyHandoverEligibility(order.id,{codeMatchedLocally:true});
  assert.equal(s.getEventsForOrder(order.id).filter(e=>e.type==="HANDOVER_ATTEMPT").length,0);
});
test("reject forged seller signature rather than accepting asserted identity", () => {
  const s=service(); assert.throws(()=>s.createOrder({sellerHandle:"@forged",itemName:"Item",amountCkb:100,dispatchCost:0,sellerPubkeySpkiB64:"invalid",sellerSignatureB64:"invalid",sellerSignedAt:new Date().toISOString()}));
});
test("new orders explicitly bind delivery-code derivation to their order", () => {
  const s=service(); assert.equal(s.createOrder({sellerHandle:"@test",itemName:"Item",amountCkb:100,dispatchCost:0}).order.derivationVersion,2);
});
`;
try {
  const archive = execFileSync("rtk", ["proxy", "git", "archive", "4a0c1fb"], { maxBuffer: 50 * 1024 * 1024 });
  execFileSync("rtk", ["proxy", "tar", "-x", "-C", baseline], { input: archive });
  fs.symlinkSync(path.resolve("node_modules"), path.join(baseline, "node_modules"), "dir");
  const results = {};
  for (const [label, cwd] of [["redAgainstBaseline", baseline], ["greenCurrent", process.cwd()]]) {
    const file = path.join(cwd, ".phase1-semantic-acceptance.mjs");
    fs.writeFileSync(file, acceptance);
    try {
      const run = spawnSync(process.execPath, ["--test", file], { cwd, encoding: "utf8" });
      results[label] = { exitCode: run.status, stdout: run.stdout, stderr: run.stderr };
    } finally { fs.rmSync(file); }
  }
  const pass = results.redAgainstBaseline.exitCode === 1 && results.greenCurrent.exitCode === 0;
  fs.writeFileSync("fixtures/phase1_red_green.json", JSON.stringify({ recordedAt: new Date().toISOString(), baselineCommit: "4a0c1fb", method: "Identical semantic acceptance tests import only modules present in both revisions; no missing-module failure is counted as a regression proof.", ...results, pass }, null, 2) + "\n");
  console.log(JSON.stringify({ pass, redExit: results.redAgainstBaseline.exitCode, greenExit: results.greenCurrent.exitCode }));
  if (!pass) process.exitCode = 1;
} finally { fs.rmSync(baseline, { recursive: true, force: true }); }
