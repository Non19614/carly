import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { parse } from "espree";

function catalog(source) {
  const ast = parse(source, { ecmaVersion: "latest", sourceType: "module", loc: true, range: true });
  const entries = [];
  function visit(node, context = "module") {
    if (!node || typeof node !== "object") return;
    const scope = node.type === "FunctionDeclaration" && node.id ? node.id.name : context;
    if ((node.type === "Literal" && typeof node.value === "string") || node.type === "TemplateLiteral") {
      entries.push({ context: scope, line: node.loc.start.line, type: node.type, source: source.slice(node.range[0], node.range[1]) });
    }
    for (const [key, value] of Object.entries(node)) {
      if (["loc", "range", "parent"].includes(key)) continue;
      if (Array.isArray(value)) value.forEach((child) => visit(child, scope));
      else if (value && typeof value === "object" && value.type) visit(value, scope);
    }
  }
  visit(ast);
  return entries;
}

const baseline = spawnSync("rtk", ["proxy", "git", "show", "4a0c1fb:web/main.js"], { encoding: "utf8" });
if (baseline.status !== 0) throw new Error(baseline.stderr);
const before = catalog(baseline.stdout);
const after = catalog(fs.readFileSync("web/main.js", "utf8"));
const contexts = [...new Set([...before, ...after].map((entry) => entry.context))];
const report = { recordedAt: new Date().toISOString(), baseline: "4a0c1fb", method: "Complete AST inventory of string literals and template expressions. Includes internal strings as well as visible copy, so no message is silently omitted by a visibility heuristic. Dynamic values remain expressions. Compare by function context and source line.", before, after };
fs.writeFileSync("fixtures/copy_catalog.json", JSON.stringify(report, null, 2) + "\n");
const lines = ["# Complete source copy inventory", "", "I inventory every string literal and template expression before and after the implementation. This includes internal identifiers and technical disclosures as well as visible copy. Dynamic values remain expressions. The reviewed payment messages are summarized in [COPY_DECK.md](COPY_DECK.md).", "", "Run `node scripts/copy-catalog.mjs` to regenerate this document and `fixtures/copy_catalog.json`.", ""];
for (const context of contexts) {
  const old = before.filter((entry) => entry.context === context);
  const current = after.filter((entry) => entry.context === context);
  const unchanged = new Set(old.map((entry) => entry.source).filter((text) => current.some((entry) => entry.source === text)));
  lines.push(`## ${context}`, "", "The linked machine-readable catalog retains unchanged entries too.", "", "### Before", "", "```text", ...old.filter((entry) => !unchanged.has(entry.source)).map((entry) => `line ${entry.line}\n${entry.source}`), "```", "", "### After", "", "```text", ...current.filter((entry) => !unchanged.has(entry.source)).map((entry) => `line ${entry.line}\n${entry.source}`), "```", "");
}
fs.writeFileSync("docs/COPY_CATALOG.md", lines.join("\n") + "\n");
console.log(JSON.stringify({ before: before.length, after: after.length, contexts: contexts.length }));
