# Judging Rubric Alignment & Sponsor Parts (`docs/RUBRIC.md`)

Target event: **"Show Me the Use Case" — Fiber Network Product Hackathon** (CKBoost, Dec 4 – Dec 18, 2026 UTC).

---

## 1. Official Judging Rubric → Carly Proof Mapping

| Judging Criterion | What Judges Look For | How Carly Proves It (Verifiable Evidence) |
| --- | --- | --- |
| **User Demand & Product-Market Fit** | Real target audience, concrete pain point, credible market sizing, realistic acquisition path | [DEMAND.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/DEMAND.md) grounds the global social-commerce trust gap in FTC Consumer Sentinel (\$1.9B social media losses in 2024; 44% online shopping share), UK Finance (71% of APP cases are purchase scams), India COD/RTO (25–30% RTO), and Nigeria NIBSS (₦25.85B fraud in 2025, 63.43% in Lagos) as our beachhead. Seller-shared WhatsApp/IG pay-safely links (M2) + embeddable widget (M8) provide zero-app-download distribution. |
| **User Experience (UX)** | Abstracts away channels, invoices, hex hashes, and node management | Buyer sees a 6–8 character human-readable **delivery code**, not a 64-char hex preimage. Passkey-backed browser Fiber node (M3) removes seed phrases. Fresh-channel setup (136.6s in the dated successful local product trial) is transparently staged with progress UX (and optional disclosed hosted-buyer fallback for instant judge testing). |
| **Technical Soundness & Fiber Primitives** | Correct use of Fiber hold invoices (`new_invoice`, `settle_invoice`, `cancel_invoice`), TLC timelocks, xUDT channels, and L1/L2 boundaries | Verified live on CKB Testnet `fnn v0.10.1` + `@nervosnetwork/fiber-js@0.10.1`: **30/30** 1-hop browser hold→settle (p50 188ms lock / 105ms settle), **30/30** 2-hop hold→settle, **30/30** hold→cancel, live testnet xUDT (`TUSD`) hold→settle, seller & hub offline recovery, and wrong-preimage rejection (`Hash mismatch`). See [INVARIANTS.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/INVARIANTS.md) and [FINDINGS.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/FINDINGS.md). |
| **Completeness & Transparency** | Hosted interface + video demo + private repo access for judges; mocked parts honestly disclosed | Every mock (NGN bank off-ramp, optional hosted-buyer demo mode) is explicitly badged in UI and documented in [JUDGES.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/JUDGES.md). Public `/verify` page (M7) exposes real testnet hashes and hash-chained escrow events. |

---

## 2. Sponsor & Ecosystem Parts Table

| Fiber / CKB Ecosystem Component | Version / Source | Role in Carly | Status |
| --- | --- | --- | --- |
| **Fiber Network Node (`fnn`)** | `v0.10.1 (d9b6bbd 2026-11-14)` | Hub-hosted seller node + routing hub (`new_invoice`, `settle_invoice`, `cancel_invoice`, WS+TCP dual-stack P2P) | **LIVE ON CKB TESTNET** |
| **Fiber Browser WASM (`@nervosnetwork/fiber-js`)** | `0.10.1` (npm) | In-browser non-custodial buyer light node with IndexedDB persistence (COOP/COEP) | **LIVE ON CKB TESTNET** (Desktop & Android Chrome verified) |
| **CKB L1 & xUDT Stablecoin (`@ckb-ccc/core`)** | CKB Testnet (`Pudge`) + official xUDT script (`0x25c29dc3...`) | Channel funding, L1 settlement, and USD-pegged xUDT stablecoin channel (`TUSD` / `RUSD`) for price-stable escrow (M6) | **LIVE ON CKB TESTNET** |
| **WebAuthn Passkeys** | Browser CTAP2 platform authenticator | Key protection / login without seed phrases for browser buyer node (M3) | **VERIFIED IN DESKTOP CHROME** |
| **Built-in / Standalone Watchtower** | `fnn` watchtower actor | Monitors CKB L1 for revoked/expired commitments on hub; standalone watchtower required for long-offline browser clients | **VERIFIED ON HUB** (standalone browser watchtower planned post-M3) |
| **Trampoline Routing (`trampoline_hops`)** | `fnn v0.10.1` (`TRAMPOLINE_ROUTING_REQUIRED`) | **Stretch:** Enables 2-hop `browser -> hub -> external seller` without full gossip sync | **VERIFIED in isolated funded v0.11 native-node experiment; production integration not built** |
| **Naira Bank Off-Ramp** | N/A (no live CKB/xUDT → NGN rail exists) | Displays seller NGN bank payout preview after stablecoin settlement | **`[MOCKED]` — Explicitly labeled** |
