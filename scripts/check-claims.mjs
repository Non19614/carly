#!/usr/bin/env node
/**
 * P6.2 Claims & Fixture Consistency Checker (CI-enforced)
 *
 * Verifies:
 *  1. Every fact in facts.json resolves its JSON pointer against its committed fixture and matches exactly.
 *  2. README.md stays concise (<= 7,168 bytes) and contains zero retired/contradicted claims.
 */

import fs from "node:fs";
import path from "node:path";

function resolvePointer(obj, pointer) {
  const parts = String(pointer || "")
    .replace(/^\//, "")
    .split("/")
    .filter(Boolean);
  let cur = obj;
  for (const part of parts) {
    if (cur == null || typeof cur !== "object" || !(part in cur)) {
      throw new Error(`Pointer ${pointer} failed at segment "${part}"`);
    }
    cur = cur[part];
  }
  return cur;
}

const factsDoc = JSON.parse(fs.readFileSync("facts.json", "utf8"));
let checked = 0;
const failures = [];

for (const [key, spec] of Object.entries(factsDoc.facts || {})) {
  try {
    const fixturePath = path.resolve(spec.fixture);
    if (!fs.existsSync(fixturePath)) {
      failures.push(`${key}: missing fixture ${spec.fixture}`);
      continue;
    }
    const fixtureJson = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
    const actual = resolvePointer(fixtureJson, spec.pointer);
    if (actual !== spec.value) {
      failures.push(`${key}: expected ${JSON.stringify(spec.value)} at ${spec.fixture}#${spec.pointer}, got ${JSON.stringify(actual)}`);
    } else {
      checked += 1;
    }
  } catch (err) {
    failures.push(`${key}: ${err.message}`);
  }
}

const readme = fs.readFileSync("README.md", "utf8");
const readmeBytes = Buffer.byteLength(readme, "utf8");
if (readmeBytes > 7168) {
  failures.push(`README.md is ${readmeBytes} bytes (limit: 7168 bytes / 7 KB)`);
}

const forbiddenPatterns = [
  /buyer can keep the goods for the price of the deposit/i,
  /35%\s*or\s*50%/i,
  /forfeited-deposit share/i,
];
for (const pat of forbiddenPatterns) {
  if (pat.test(readme)) {
    failures.push(`README.md contains retired/forbidden claim matching ${pat}`);
  }
}

if (failures.length) {
  console.error("CLAIM CHECK FAILED:");
  for (const f of failures) console.error(" -", f);
  process.exit(1);
}

console.log(`CLAIM CHECK PASSED: ${checked}/${checked} facts verified against fixtures; README.md = ${readmeBytes} bytes (<= 7168).`);
