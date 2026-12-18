import fs from "node:fs";
const file = "fixtures/completion_matrix.json";
const matrix = JSON.parse(fs.readFileSync(file, "utf8"));
const verified = "Implemented and independently verified";
const partial = "Partially implemented";
const blocked = "Blocked by a genuine external dependency";
const entries = {
  "P0.1": [verified, ["fixtures/baseline_2026-12-18.json", "fixtures/browser_before_after.json", "docs/UX_BASELINE.md"], "Historical snapshot retained; missing route measurements supplied by controlled historical-build comparison. CDP fallback used because Lighthouse was unavailable."],
  "P1.1": [verified, ["scripts/phase1-adversarial.test.mjs", "fixtures/product_browser.json", "fixtures/phase2_independent_e2e.json"], "Existing orders remain unchanged. Declared dispatch cost is self-declared, not verified transport expense."],
  "P1.2": [verified, ["scripts/phase1-adversarial.test.mjs", "scripts/phase2-lifecycle.test.mjs"], "Includes 1,000 parallel cold-cache outsider checks, one RPC and zero written attempts."],
  "P1.3": [verified, ["scripts/seller-key.test.mjs", "fixtures/product_browser.json", "fixtures/seller_book_browser.json", "docs/SELLER_KEY_SECURITY.md"], "Durable key cannot be exported. Transient enrollment material and same-origin signing remain explicit threat boundaries; handle and real-person identity are unverified."],
  "P1.4": [verified, ["README.md", "docs/GTM.md", "docs/UNIT_ECONOMICS.md"], "Documentation-only requirement. No fee share on failed delivery or dispatch deposit."],
  "P1.5": [verified, ["scripts/phase1-adversarial.test.mjs", "fixtures/failure_matrix.json"], "Legacy derivation still settles; real fnn rejects a version-two code from another order."],
  "P1.6": [verified, ["eslint.config.mjs", "fixtures/completion_verification.json", "docs/SECURITY_NOTES.md"], "No high/critical runtime advisories. Four low affected packages remain in an inherited dependency chain."],
  "P2.1": [partial, ["scripts/phase2-lifecycle.test.mjs", "fixtures/sweeper_real.json"], "Real overdue holds reconciled without page opens and remained idempotent after restart. Post-deployment product and benchmark staleLockedCount are zero (fixtures/live_release_health.json)."],
  "P2.2": [verified, ["fixtures/buyer_rider_browser.json", "scripts/phase2-lifecycle.test.mjs", "web/main.js"], "Storage clear, wrong local restore and correct restore followed by real settlement pass. Physical WhatsApp handoff is accounted for separately."],
  "P2.3": [verified, ["fixtures/buyer_rider_browser.json", "scripts/phase2-lifecycle.test.mjs", "fixtures/final_adversarial.json"], "Scoped capability checks, 360px rider flow, offline failure and lost-response recovery pass."],
  "P2.4": [verified, ["fixtures/failure_matrix.json", "fixtures/buyer_rider_browser.json"], "Five real-node cases and four mocked fault cases are labelled separately; actual browser recovery supplements service-level scenarios."],
  "P2.5": [verified, ["scripts/persistence-crash.test.mjs", "scripts/phase2-lifecycle.test.mjs", "fixtures/payout_crash_real.json", "fixtures/persistence_crash_red.json"], "One writer per data directory. Backups must include authoritative state.json. Real payout broadcast crash and deterministic split-projection crash are covered."],
  "P3.1": [partial, ["fixtures/browser_before_after.json", "fixtures/product_browser.json", "fixtures/pillar4/desktop_chrome.json", "fixtures/pillar4/android_chrome.json"], "Local route split and real desktop/Android WASM paths pass. Public production routes verified after deployment (fixtures/product_browser_live.json); core routes do not load Fiber."],
  "P3.2": [partial, ["fixtures/product_coldstart_full.json", "fixtures/coldstart_breakdown.json", "scripts/prepare-coldstart-baseline.mjs"], "Measured warm and cold stages, real progress, channel reuse and source findings exist. Historical observation-only trial failed before ChannelReady after 265,258 ms (fixtures/product_coldstart_baseline.json); no controlled cold-start speedup is claimed. Transaction build is bounded by observable request/broadcast milestones, not independently timed inside fnn."],
  "P3.3": [verified, ["fixtures/buyer_rider_browser.json", "docs/BEFORE_AFTER.md"], "One hosted lock tap and one rider confirmation after entry. Navigation and typing are stated separately."],
  "P3.4": [verified, ["fixtures/ngn_browser.json", "scripts/phase2-lifecycle.test.mjs", "web/main.js"], "Actual browser conversion/disclosure/fallback with MOCKED deterministic FX; public provider access is external and unavailable rates fail explicitly."],
  "P3.5": [verified, ["docs/COPY_DECK.md", "docs/COPY_CATALOG.md", "fixtures/copy_catalog.json"], "Exhaustive source literal/template inventory accompanies the reviewed user-flow copy deck. Technical protocol fields remain in disclosures."],
  "P3.6": [verified, ["fixtures/a11y_report.json", "scripts/a11y-check.mjs"], "Seven core routes, mobile 375px, zero axe violations. Automation does not establish human comprehension."],
  "P4.1": [verified, ["fixtures/seller_book_browser.json", "scripts/seller-book-browser.mjs"], "Real settled CKB/TUSD and cancelled orders verify filters, per-asset totals, formula-safe CSV and receipt protocol references. Pending anchors are labelled honestly."],
  "P4.2": [blocked, ["web/main.js", "fixtures/buyer_rider_browser.json"], "Prefilled links are implemented. Native WhatsApp iOS/Android handoff requires installed apps and an authorized recipient/device. No physical iOS device or WhatsApp test account is connected; no messages were sent."],
  "P4.3": [verified, ["scripts/unit-economics.mjs", "fixtures/unit_economics.json", "docs/GTM.md", "docs/COMPETITORS.md", "docs/CAPACITY.md"], "Documentation/model requirement. Commercial inputs remain ASSUMPTION; interviews, fiat off-ramp and minimum fee remain NOT BUILT or externally unverified."],
  "P5.1": [verified, ["scripts/spike-v011-funded.mjs", "fixtures/spike_v011_funded.json", "docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md"], "Three separate native nodes, trampoline hold, wrong secret, settlement, cancellation and atomic fee pass using free test CKB. Production remains v0.10.1."],
  "P5.2": [verified, ["docs/openapi.yaml", "examples/merchant-quickstart.mjs", "scripts/phase5-webhooks.test.mjs", "scripts/webhook-outbox.test.mjs"], "Server event integration, durable retry cursor and HMAC tests pass. One operator-configured merchant destination; per-merchant registration is NOT BUILT."],
  "P5.3": [verified, ["docs/CAPACITY.md", "fixtures/pillar3/run100_summary.json", "fixtures/railway_public_hub_300.json", "fixtures/pillar4/one_hop_hold_30.json"], "Measured constants are separated from scenario arithmetic. Two holds per undelivered order are included in conservative capacity planning; liquidity ownership is distinguished."],
  "P6.1": [partial, ["README.md"], "README size and evidence links pass. Isolated working-source installation passes npm ci, lint, 40 tests, build and claims (fixtures/clean_checkout.json). Publication and remote-clone verification remain pending."],
  "P6.2": [verified, ["facts.json", "scripts/check-claims.mjs", "fixtures/claims_gate_adversarial.json", ".github/workflows/ci.yml"], "Gate rejects unsupported document numbers and verifies fixture pointers and protocol constants."],
  "P6.3": [verified, ["docs/JUDGES.md"], "Each official criterion has executable or inspectable evidence and a specific limitation."],
  "P6.4": [verified, ["docs/ARCHITECTURE.md", "packages/escrow-core/escrow-service.mjs"], "Diagrams include custody, capability and refund boundaries; prose distinguishes explicit cancellation, expiry and unresolved invoices."],
  "P6.5": [verified, ["docs/THREATS.md", "docs/SELLER_KEY_SECURITY.md", "fixtures/browser_xss.json"], "Threats include deposit abuse, sybil/wash limits, custody, rider collusion, downtime, origin compromise and DoS."],
  "P6.6": [verified, ["docs/archive/README.md", "docs/MILESTONES.md", "docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md"], "Historical documents archived with index and current redirect documents."],
  "P6.7": [verified, [".github/workflows/ci.yml", "fixtures/failure_matrix.json"], "Real-node job requires both RPC secrets and refuses silent mock fallback. Dated local execution committed; hosted CI execution requires repository secrets."],
  "P7.1": [partial, ["docs/BEFORE_AFTER.md", "fixtures/browser_before_after.json"], "Historical cold trial completed with failure retained; final live baseline remains pending."],
  "P7.2": [partial, ["fixtures/completion_verification.json", "fixtures/failure_matrix.json", "fixtures/pillar4/android_chrome.json", "fixtures/pillar4/desktop_chrome.json"], "Full suite and browser pillars pass with explicit known two-hop routing limitation. Isolated working-source installation passes npm ci, lint, 40 tests, build and claims (fixtures/clean_checkout.json). Publication and remote-clone verification remain pending."],
  "P7.3": [partial, [], "Vercel frontend and Railway app redeployed successfully. Live seller-key, signed creation, ten route/viewport checks and real buyer/rider recovery pass. See fixtures/railway_deployment.json, fixtures/product_browser_live.json and fixtures/buyer_rider_browser_live.json."],
  "P7.4": [partial, ["docs/JUDGES.md"], "Final evidence-based scoring follows deployment observations."],
  "P7.5": [partial, ["fixtures/final_adversarial.json", "fixtures/browser_xss.json", "fixtures/failure_matrix.json"], "Role-based checks pass. Consolidated attack ledger is being completed."],
  "P7.6": [partial, [], "Final report follows completed verification and records exact external dependencies."],
};
for (const row of matrix.requirements) {
  const entry = entries[row.id];
  if (!entry) throw new Error(`Unaccounted requirement ${row.id}`);
  [row.status, row.evidence, row.remaining] = entry;
  for (const evidence of row.evidence) if (!fs.existsSync(evidence)) throw new Error(`Missing evidence ${evidence}`);
}
matrix.updatedAt = new Date().toISOString();
fs.writeFileSync(file, JSON.stringify(matrix, null, 2) + "\n");
const lines = ["# Requirement completion matrix", "", "I account for every numbered acceptance requirement in the original prompt. The JSON ledger retains its original acceptance text. Status refers to observed evidence, with remaining limits stated explicitly. No automated check establishes commercial validation or physical-device app handoff.", "", "| Requirement | Classification | Evidence | Remaining work or boundary |", "| --- | --- | --- | --- |"];
for (const row of matrix.requirements) lines.push(`| ${row.id} ${row.requirement.replaceAll("|", "\\|")} | ${row.status} | ${row.evidence.map((p) => `[${p}](../${p})`).join(", ")} | ${row.remaining.replaceAll("|", "\\|")} |`);
fs.writeFileSync("docs/COMPLETION_MATRIX.md", lines.join("\n") + "\n");
console.log(JSON.stringify({ requirements: matrix.requirements.length, statuses: matrix.requirements.reduce((sum, row) => { sum[row.status] = (sum[row.status] || 0) + 1; return sum; }, {}) }));
