> Historical document. Use the active document and dated fixtures for current status.

# Milestones Roadmap (`docs/MILESTONES.md`)

All 8 milestones deepen **one connected system** (Carly) on live **CKB Testnet (`fnn v0.10.1` + `@nervosnetwork/fiber-js@0.10.1`)**. Every milestone is independently demoable, verified on live testnet with saved artifacts, and labels every mock explicitly.

> **Do not start building M1 until you approve this plan.**

---

## Milestone Overview

| **1. Core Story (M1–M4) — Build & Verify Strictly in Order** |
| --- |
| Every milestone in M1–M4 is verified with a Kit v2 attack pass and `docs/LIMITS.md` update **before** starting the next. Any milestone not verified is removed from every claim and never shown half-working. |

| # | Milestone | Independently Demoable Outcome | Verification Gate & Status | Labeled Mocks |
| --- | --- | --- | --- | --- |
| **M1** | **Escrow Core with Measured Outcomes** | Pure domain (`packages/escrow-core/`) + thin API (`server/index.mjs`) enforcing `H = sha256(S)` exclusivity, bounds `[160m, 312h]`, hash-chained events, and measured lock/settle/cancel ms. | **VERIFIED (`2026-12-15`):** 9/9 Kit v2 attack pass (`fixtures/m1_attack_pass.json`) + 100/100 hold→settle & 100/100 hold→cancel (`fixtures/pillar3/run100_summary.json`). | `[MOCKED]` NGN FX preview; real Naira cash-out requires licensed partner. |
| **M2** | **Seller Pay-Safely Link + Always-On Hosted App** | Always-on hosted web app where a seller creates a WhatsApp/IG pay-safely link (`/pay/:orderId`), and **a judge opens it, creates a browser node, and completes a real testnet escrow unaided** (5-min path in `JUDGES.md`). Starts channel opening during passkey setup (testing hub-funded buyer channel + one-click testnet funding fallback), shows progress screen, and keeps a prominent **`[DEMO HOSTED BUYER NODE]`** toggle. | **IN PROGRESS (Unverified — not claimed yet).** Gate: external judge completes full flow unaided + 100-run intervals + Kit v2 attack pass. | `[MOCKED]` NGN payout preview (real path: licensed Nigerian partner); `[DISCLOSED]` hosted seller balance on Hub; `[DEMO HOSTED BUYER NODE]` toggle. |
| **M3** | **Buyer Browser Node with Passkey** | WebAuthn Passkey login (no seed phrase) + `@nervosnetwork/fiber-js@0.10.1` WASM node (COOP/COEP + IndexedDB), pre-opening the 1-hop Hub channel during passkey setup, surviving reload. | **PENDING M2 (Unverified).** Gate: Desktop + Android Chrome passkey → pre-open → reload → 1-hop lock + Kit v2 attack pass. | `[DEMO HOSTED BUYER NODE]` fallback toggle; `[MOCKED]` NGN off-ramp. |
| **M4** | **Delivery-Code Flow + Dispatch Deposit (Default Seller Protection A + C)** | QR scan primary path (256-bit `S`) + ≥ 80-bit grouped Base32 manual fallback (**never a PIN**). Default seller protection = **Option A (Dispatch Deposit `S₁` + Delivery `S₂`) + Option C (Public Withheld-Code Record)**; Option B (single-code without deposit) is opt-in and explicitly labelled **`[WEAKER]`**. Shows measured 160m refund copy. | **PENDING M3 (Unverified).** Gate: network trace proves `S` never leaves browser before reveal + wrong-code/cancel/deposit-independence attack pass. | `[MOCKED]` NGN cash-out receipt (real path: licensed partner); `[DISCLOSED]` hosted seller balance on Hub. |

### Expansion Milestones (M5–M8 — Only Claimed If Verified After M1–M4)

| # | Milestone | Independently Demoable Outcome | Verification Gate | Labeled Mocks |
| --- | --- | --- | --- | --- |
| **M5** | **Staged Escrow (Multiple Codes)** | Order split into 2+ independent hold invoices (e.g., **Stage 1: Dispatch/Deposit `S₁`** + **Stage 2: Delivery `S₂`**, or **Service Milestones 1/2/3**). Buyer reveals `S₁` at dispatch without unlocking `S₂`. | Live testnet attacking test: settle Stage 1 with `S₁`, attempt `settle_invoice(H₂, S₁)` → must fail `Hash mismatch`; Stage 2 stays locked until `S₂` is revealed or cancelled. | `[MOCKED]` NGN payout preview. |
| **M6** | **Stablecoin Pricing Through UDT Channel** | Orders priced and settled in live testnet **xUDT stablecoin (`TUSD` / `RUSD`)** instead of volatile CKB, showing USD + NGN equivalent alongside exact on-chain `udt_type_script`. | Live testnet: buyer pays xUDT hold invoice over real xUDT channel (`funding_udt_type_script`), settles with `S`; attempting payment from a CKB-only channel fails cleanly. | `[MOCKED]` NGN/USD FX quote & NGN bank cash-out. |
| **M7** | **Public Verify Page & Seller Track Record** | Public `/verify` and `/seller/:handle` pages derived from an append-only **hash-chained public event log** (showing settled count, cancelled count, expired count, median settle time, and cryptographic `sha256(S) == payment_hash` proof per order). | Live testnet: client-side verifier validates entire hash chain + every settled `preimage → payment_hash` match; mutating any record triggers `CHAIN_BROKEN` / `PREIMAGE_MISMATCH`. | None (100% real testnet records). |
| **M8** | **Embeddable Pay-Safely Widget** | Drop-in `<script src=".../carly-widget.js">` / `<iframe>` **"Pay Safely with Carly"** button that any store or bio-link site can embed, firing `postMessage` events (`LOCKED`, `SETTLED`, `CANCELLED`). | Live testnet: standalone static HTML demo store page embeds widget, completes full hold→settle flow on live CKB testnet, and updates order status via `postMessage`. | `[MOCKED]` Demo store NGN bank payout preview. |

---

## Hackathon Prioritization (Dec 15 → Dec 18 UTC)

- **Must-Ship Core (Days 1–2):** **M1 → M2 → M3 → M4 → M7** (end-to-end non-custodial delivery-code escrow with browser WASM + passkey + disclosed instant-demo fallback + public `/verify` proof).
- **High-Value Differentiators (Day 2–3):** **M5** (staged escrow) + **M6** (xUDT stablecoin channel) + **M8** (embeddable widget).
- **Stretch (if time permits after M1–M8):** 2-hop browser WASM routing via `trampoline_hops` to an independent external seller node.
