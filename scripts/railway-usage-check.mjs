#!/usr/bin/env node
/**
 * Daily Railway Trial Credit Usage Check
 * Queries the user's logged-in Railway CLI session (never prints tokens)
 * and logs current usage vs $5.00 trial credit into docs/LIMITS.md.
 */

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const query = "{ me { workspaces { id name plan customer { creditBalance currentUsage isTrialing } } } }";
const raw = execSync(`npx -y @railway/cli api '${query}'`, { encoding: "utf8" });
const json = JSON.parse(raw);
const ws = json?.data?.me?.workspaces?.[0];
if (!ws) {
  console.error("Could not read Railway workspace usage.");
  process.exit(1);
}

const credit = Number(ws.customer?.creditBalance ?? 5);
const used = Number(ws.customer?.currentUsage ?? 0);
const remaining = +(credit - used).toFixed(4);
const pct = +((used / credit) * 100).toFixed(1);
const date = new Date().toISOString().slice(0, 10);

const STOP_THRESHOLD_USD = 1.50;
const warning =
  remaining <= STOP_THRESHOLD_USD
    ? `STOP WARNING: Remaining credit (\$${remaining.toFixed(4)}) <= \$${STOP_THRESHOLD_USD.toFixed(2)} — pause or scale down Railway services immediately!`
    : `OK (stop warning triggers at <= \$${STOP_THRESHOLD_USD.toFixed(2)} remaining)`;

console.log(JSON.stringify({ date, plan: ws.plan, isTrialing: ws.customer?.isTrialing, credit, used: +used.toFixed(4), remaining, pct, warning }, null, 2));

const limitsPath = path.resolve("docs/LIMITS.md");
let md = fs.readFileSync(limitsPath, "utf8");
const row = `| ${date} | ${ws.plan} (Trial=${ws.customer?.isTrialing}) | \$${used.toFixed(4)} | \$${credit.toFixed(2)} | \$${remaining.toFixed(4)} (${pct}% used) | ${warning} |`;

const header = "## 4. Railway Trial Resource Caps & Daily Credit Usage Log";
if (!md.includes(header)) {
  md += `\n---\n\n${header}\n\n- **Per-service caps:** \`hub\` capped at **0.5 vCPU / 512 MB RAM** (0.5 GB volume); \`app\` capped at **0.5 vCPU / 512 MB RAM**.\n- **Stop warning policy:** Triggered automatically when remaining trial credit drops to **<= \$1.50** (70% of \$5.00 credit).\n- **Run check:** \`node scripts/railway-usage-check.mjs\`\n\n| Date (UTC) | Plan | Used | Credit | Remaining | Status / Warning |\n| --- | --- | --- | --- | --- | --- |\n${row}\n`;
} else {
  md = md.replace(/\| Date \(UTC\) \| Plan \| Used \| Credit \| Remaining \|\n\| --- \| --- \| --- \| --- \| --- \|\n[\s\S]*$/, `| Date (UTC) | Plan | Used | Credit | Remaining | Status / Warning |\n| --- | --- | --- | --- | --- | --- |\n${row}\n`);
}
fs.writeFileSync(limitsPath, md);
console.log("Updated docs/LIMITS.md with daily Railway usage check & stop warning.");
