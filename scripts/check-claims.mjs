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
import { DEFAULT_DEPOSIT_CAP_PCT, ALLOWED_DEPOSIT_CAP_PCTS, PLATFORM_FEE_BPS } from "../packages/escrow-core/constants.mjs";

function resolvePointer(obj, pointer) {
  const parts = String(pointer || "")
    .replace(/^\//, "")
    .split("/")
    .filter(Boolean);
  let cur = obj;
  for (const encodedPart of parts) {
    const part = encodedPart.replace(/~1/g, "/").replace(/~0/g, "~");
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

for (const [key, actual] of Object.entries({ deposit_cap_pct: DEFAULT_DEPOSIT_CAP_PCT, deposit_lower_cap_pct: Math.min(...ALLOWED_DEPOSIT_CAP_PCTS), settlement_fee_pct: PLATFORM_FEE_BPS / 100 })) {
  if (factsDoc.facts[key]?.value !== actual) failures.push(`${key}: fact disagrees with implemented protocol configuration`);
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

// Every displayed numeric claim in the three judge-facing documents needs a fact marker.
// Ordered-list indices, fenced commands and link destinations are structural syntax.
for (const file of ["README.md", "docs/JUDGES.md", "docs/SUBMISSION.md"]) {
  const document = fs.readFileSync(file, "utf8");
  let fenced = false;
  for (const [index, rawLine] of document.split("\n").entries()) {
    if (/^\s*```/.test(rawLine)) { fenced = !fenced; continue; }
    if (fenced) continue;
    const marker = rawLine.match(/<!--\s*facts:\s*([^>]+?)\s*-->/);
    const keys = marker ? marker[1].split(",").map((key) => key.trim()) : [];
    const line = rawLine.replace(/<!--.*?-->/g, "").replace(/\]\([^)]*\)/g, "]").replace(/^\s*\d+\.\s*/, "");
    const numbers = line.match(/(?<![\w.])\d+(?:[,.]\d+)*(?![\w.])/g) || [];
    const allowed = new Set();
    for (const key of keys) {
      const fact = factsDoc.facts[key];
      if (!fact) { failures.push(`${file}:${index + 1}: unknown fact ${key}`); continue; }
      allowed.add(String(fact.value).replace(/,/g, ""));
    }
    for (const number of numbers) {
      if (!allowed.has(number.replace(/,/g, ""))) failures.push(`${file}:${index + 1}: numeric claim ${number} needs a matching fixture-backed fact marker`);
    }
  }
}

if (failures.length) {
  console.error("CLAIM CHECK FAILED:");
  for (const f of failures) console.error(" -", f);
  process.exit(1);
}

console.log(`CLAIM CHECK PASSED: ${checked}/${checked} facts verified against fixtures; README.md = ${readmeBytes} bytes (<= 7168).`);
