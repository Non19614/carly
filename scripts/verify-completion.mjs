import fs from "node:fs";
import { spawnSync } from "node:child_process";
const report = { recordedAt: new Date().toISOString(), checks: [], pass: true };
for (const [name, args] of [
  ["lint", ["npm", "run", "lint"]],
  ["unit-and-api-integration", ["npm", "test"]],
  ["production-build", ["npm", "run", "build"]],
  ["claim-consistency", ["npm", "run", "check-claims"]],
  ["runtime-audit", ["proxy", "npm", "audit", "--omit=dev", "--audit-level=high", "--json"]],
]) {
  const start = Date.now();
  const result = spawnSync("rtk", args, { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
  const check = { name, command: "rtk " + args.join(" "), exitCode: result.status, durationMs: Date.now() - start, stdout: result.stdout, stderr: result.stderr, error: result.error?.message };
  report.checks.push(check);
  report.pass &&= result.status === 0;
  console.log(`${result.status === 0 ? "PASS" : "FAIL"} ${name}`);
}
fs.writeFileSync("fixtures/completion_verification.json", JSON.stringify(report, null, 2) + "\n");
if (!report.pass) process.exitCode = 1;
