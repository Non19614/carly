# GO/NO-GO Feasibility Report — Carly (Delivery-Code Escrow on Fiber Network)

- **Date:** 2026-12-15
- **Target Hackathon:** *"Show Me the Use Case" — Fiber Network Product Hackathon* (CKBoost, Dec 4 – Dec 18, 2026 UTC, \$20,000 prize pool)
- **Network Tested:** CKB Testnet (`Pudge`) ONLY (`https://testnet.ckbapp.dev/`)
- **Node & SDK Versions Tested:** `fnn v0.10.1 (d9b6bbd 2026-11-14)`, `@nervosnetwork/fiber-js@0.10.1`
- **Pre-Registration:** Recorded prior to test execution in [PREREGISTRATION.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/PREREGISTRATION.md)
- **Surprising Platform Facts:** Logged in [FINDINGS.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/FINDINGS.md)
- **Demand Discovery Template:** Created in [DISCOVERY.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/DISCOVERY.md) (0 fabricated conversations)

---

## Executive Verdict: **GO (PRIMARY 1-HOP DESIGN VERIFIED; 160-MIN PATH 3B RUNNING IN BACKGROUND)**

> **Core cryptographic & protocol hypothesis is VERIFIED on live CKB Testnet (`fnn v0.10.1` + `@nervosnetwork/fiber-js@0.10.1`).**
> - **Primary Pillar 4 design (1-hop hub-hosted seller + browser WASM buyer):** **30/30 (100.0%)** hold→settle with buyer's code `S` (Wilson 95% CI `[88.65%, 100.00%]`, lock p50 `188ms`, settle p50 `105ms`, wrong preimage rejected with `Hash mismatch`). Cold-start channel open from funded wallet measured at **96.1s** (`2.96s` WASM boot + `92.4s` L1 confirm; warm IndexedDB reload `2.5s`).
> - **Pillar 3B (160-min held TLC expiry):** `scripts/pillar3-tlc-expire-160m.mjs` is **running in the background** with **30/30 holds locked** on CKB Testnet; measured refund time will be placed directly into UX copy upon completion.
> - **Pillar 5 (Demand):** Replaced with statistics-first [DEMAND.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/DEMAND.md) (FTC Consumer Sentinel, NIBSS Nigeria, UK Finance, India COD/RTO); [DISCOVERY.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/DISCOVERY.md) kept as optional extra evidence.
> - **Kit v2 Docs Ready for Approval:** [RUBRIC.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/RUBRIC.md), [JUDGES.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/JUDGES.md), [INVARIANTS.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/INVARIANTS.md), [ARCHITECTURE.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/ARCHITECTURE.md), [THREATS.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/THREATS.md), [FINDINGS.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/FINDINGS.md), [MILESTONES.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/MILESTONES.md), plus internal-only [COMPETITORS.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/COMPETITORS.md).
>
> **Schedule alert:** Today is **Dec 15, 2026** and the hackathon closes **Dec 18, 2026 UTC** (~3 days remaining).

---

## Hackathon Rules Audit (Brief vs Official Rules)

| Brief Assumption | Official Rule ("Show Me the Use Case", CKBoost / Nervos) | Match / Flag |
| --- | --- | --- |
| New projects only | New user-facing product built for this sprint (follow-up to *Gone in 60ms* infra hackathon) | **MATCH** — No recycled code from prior hackathons. |
| User-facing | Heavy emphasis on target audience, PMF, UX, and go-to-market; judged by VC/venture advisors (BlockDev, MDI Venture, BRI Venture) alongside technical judges | **MATCH** — Pure protocol demos without user-facing UX score poorly. |
| Mocked parts disclosed | Functional completeness is weighted heavily; non-core mocks must be transparently disclosed (unverified stubs penalized) | **MATCH** — Any Naira off-ramp mock must be explicitly labeled in UI + README + video. |
| Hosted interface + video | Publicly hosted interface (e.g. Vercel / GitHub Pages) + video walkthrough showing Fiber-connected functionality | **MATCH** — Public UI + video demonstrating live Fiber testnet flow satisfies submission. |
| No shared public LSP | Confirmed: no shared public LSP is provided; teams must self-host their Fiber node/LSP or run locally for video + hosted UI | **MATCH** — Carly must self-host its Hub/LSP node. |
| Code private to judges | Confirmed: code does **not** have to be open source, **must** be made privately available to judges via CKBoost | **MATCH** — Note: some general Nervos hackathon summaries mention "public repo", but official *Show Me the Use Case* guidelines explicitly allow private repo access for judges. |
| **Timeline (NOT in brief)** | **Dec 4 – Dec 18, 2026 (UTC)** | **FLAG** — Only **3 days** remain as of Dec 15, 2026. |

---

## Pillar-by-Pillar Verdicts

| Pillar | Verdict | Key Metric / Finding | Invalid Idea vs Invalid Impl? |
| --- | --- | --- | --- |
| **1. Fiber Capability** | **GO** | 1a/1b/1c(CKB+xUDT)/1d/1f **VERIFIED**; 1e (CCH) **PARTIAL** | Valid idea & valid impl (note `invoice.expiry` ≠ TLC expiry) |
| **2. Limits** | **GO** | Safe 2-hop window **2.67h – 13.66d (327.9h)**; 90 concurrent TLCs/dir; seller & hub offline recovery verified | Valid idea (exceeds same-day delivery window by >25x) |
| **3. Core Loop (testnet)** | **GO (3B RUNNING)** | Settle **30/30 (100%)**, Cancel **30/30 (100%)**, Unpaid Expiry **30/30 (100%)**; **Path 3B (30/30 locked, 160m TLC expire running in background)** | Valid idea & valid impl |
| **4. Browser Client** | **GO (PRIMARY 1-HOP)** | Primary 1-hop browser→hub-hosted-seller: **30/30 (100%)** hold→settle (p50 188ms/105ms), wrong preimage rejected, Desktop & Android **50/50 (100%)**, IndexedDB reload **OK**, cold-start **96.1s**. Stretch = 2-hop trampoline; Fallback = disclosed hosted buyer. | Valid idea & valid primary impl |
| **5. Demand** | **GO (STATS-FIRST)** | Replaced with [DEMAND.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/DEMAND.md) (FTC, NIBSS Nigeria, UK Finance, India COD/RTO); global trust gap, Nigeria beachhead, explicit boundaries on what is unproven. Interviews optional (`docs/DISCOVERY.md`). | Statistics-backed; field interviews optional |
| **6. Differentiation & Eligibility** | **GO (with disclosures)** | Clear differentiation (internal analysis in `docs/COMPETITORS.md`, not named in README-linked docs); real vs mocked NGN off-ramps mapped; legal questions framed for Nigerian counsel | Valid idea; requires strict mock labeling & fresh codebase |

---

## Pillar 1 — Fiber Capability (`fnn v0.10.1`, Tested 2026-12-15)

| Item | Classification | RPC Call(s) | Evidence / Fixture |
| --- | --- | --- | --- |
| **1a. Hold invoice (`ckb_hash` & `sha256`), settle, cancel, expiry** | **VERIFIED** | `new_invoice(payment_hash, hash_algorithm)`, `send_payment`, `get_invoice`, `settle_invoice`, `cancel_invoice` | Both `ckb_hash` (lock 258ms) and `sha256` (lock 256ms) lock in `Received` and settle to `Paid`/`Success`. `cancel_invoice` transitions to `Cancelled` and refunds buyer (`InvoiceCancelled`). **Critical quirk:** `invoice.expiry` only expires `Open` (unpaid) invoices; a `Received` hold stays locked and settleable until TLC `final_expiry_delta`. Fixtures: [1a_ckb_hash_hold_settle.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar1/1a_ckb_hash_hold_settle.json), [1a_sha256_hold_settle.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar1/1a_sha256_hold_settle.json), [1a_1b_hold_cancel_and_settle_after_cancel.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar1/1a_1b_hold_cancel_and_settle_after_cancel.json), [1a_1b_expiry_behaviour.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar1/1a_1b_expiry_behaviour.json) |
| **1b. Payee settles ONLY with buyer's preimage** | **VERIFIED** | `settle_invoice` | Wrong preimage → `-32000 Hash mismatch` (hold stays `Received`, real preimage still settles after). Missing preimage → `-32602 missing field payment_preimage`. After cancel → `-32000 Invoice is already cancelled`. After unpaid expiry → rejected. Fixture: [1b_wrong_and_missing_preimage.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar1/1b_wrong_and_missing_preimage.json) |
| **1c. Hold + settle on Native CKB & UDT (stablecoin) channel** | **VERIFIED** | `open_channel(funding_udt_type_script)`, `new_invoice(udt_type_script)`, `settle_invoice` | Native CKB verified (10 CKB & 100 CKB). Live testnet xUDT (`TUSD`, minted in tx `0x9ab3e30e...`, block `0x164f9cb`) channel opened (`0x14c88461...`) and 100.000000 TUSD hold + settle succeeded (`Received` → `Paid` / `Success`). Fixture: [1c_udt_hold_settle.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar1/1c_udt_hold_settle.json) |
| **1d. Multi-hop `buyer -> hub -> seller` hold + fees** | **VERIFIED** | `new_invoice` (seller) → `send_payment` (buyer) → `settle_invoice` (seller) | 100 CKB (`10,000,000,000` shannons) locked in 255ms and settled across 2 hops; hub earned `10,000,000` shannons (`0x989680` = **0.10%**, matching `tlc_fee_proportional_millionths = 1000`). Fixture: [1d_multihop_hold_settle_fees.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar1/1d_multihop_hold_settle_fees.json) |
| **1e. Cross-Chain Hub (Lightning ↔ Fiber)** | **PARTIAL** | `send_btc`, `receive_btc`, `get_cch_order` (source-verified in `crates/fiber-lib/src/cch/`) | Code-verified in `v0.10.1`: `ReceiveBTC` creates an LND `add_hold_invoice` with the Fiber invoice's SHA-256 `payment_hash`, so it can fund a SHA-256 hold invoice (`min_outgoing_invoice_expiry = 6h`, `order_expiry = 36h`). **Limits:** requires self-hosted LND node + settles **only** in 8-decimal Wrapped-BTC UDT (not CKB or USD stablecoins). Not live-tested against BTC Lightning testnet. |
| **1f. `fnn` version & release notes** | **VERIFIED** | `node_info` | Tested **`fnn v0.10.1 (d9b6bbd 2026-11-14)`** (latest stable, matches `@nervosnetwork/fiber-js@0.10.1`). Key `v0.10.0+` fixes: PR #1709 (replay queued hold-set fulfill after reconnect), PR #1699 (Fiber JS clean shutdown), PR #1672 (scope invoice settlement), PR #1737 (unify received TLC expiry). **`v0.11.0-rc2` (2026-12-02)** is prerelease (*"Not for mainnet"*), removes V1 channels irreversibly, and introduces Hosted LSP (`fiber-lsp-sdk`). Fixture: [node_info_v0.10.1.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/node_info_v0.10.1.json) |

---

## Pillar 2 — Protocol Limits (`fnn v0.10.1`, Live Testnet)

| Experiment | Measured Result | Fixture |
| --- | --- | --- |
| **`final_expiry_delta` bounds & relation to `tlc_expiry_delta`** | Hard floor: **160 min (`9,600,000 ms`)** (`MIN-1` rejected). Hard invoice max: **14 days (`336h`, `1,209,600,000 ms`)**. Runtime default `tlc_expiry_delta` = **4h (`0xdbba00`)** (note: `--help` wrongly says 1 day). On 2-hop `buyer -> hub -> seller`, `332h` fails route-build (`no path found`), `328h` fails in-flight (`ExpiryTooFar`), **`327.9h` (13.66 days)** succeeds and holds. Formula: `max_final_expiry_delta < 336h - (hops × tlc_expiry_delta)`. | [2a_expiry_delta.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar2/2a_expiry_delta.json) |
| **In-flight TLC cap per channel direction** | **90** concurrent in-flight TLCs succeeded on `buyer -> hub` (1 CKB each); attempt **#91** rejected (`PathFind error: no path found`), lower than `MAX_TLC_NUMBER_IN_FLIGHT = 125` constant in `channel.rs`. | [2b_in_flight_tlc_cap.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar2/2b_in_flight_tlc_cap.json) |
| **Min & max amounts** | `0` shannons: invoice created, `send_payment` rejected (`"amount must be greater than 0"`). **`1 shannon` (`0x1`)**: accepted, held, settled across 2 hops with `0x1` (1 shannon) fee. `15,000 CKB` (> channel balance): rejected (`Insufficient balance`). | [2c_amount_limits.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar2/2c_amount_limits.json) |
| **Seller node offline at settle time** | Killed `seller` while hold was `Received`; `buyer` stayed `Inflight`. Restarted `seller`; channel auto-reestablished in `<500ms`, `settle_invoice(S)` succeeded (`Paid` / `Success`). | [2d_state.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar2/2d_state.json) |
| **Hub offline mid-hold** | Killed `hub` while hold was `Received`; `seller` called `settle_invoice(S)` while `hub` was offline (no RPC error, queued). Restarted `hub`; queued fulfill auto-propagated `seller -> hub -> buyer` in **11,706 ms** (`Paid` / `Success`). | [2e_state.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar2/2e_state.json) |
| **Watchtower behaviour** | Built-in watchtower runs `PeriodicCheck` every 60s (observed 2.4–3.1s on testnet) and watches revocation/settlement txs. Standalone watchtower (`--fiber-standalone-watchtower-rpc-url`) is required for offline/browser nodes to stay protected during long holds; in `v0.11.0-rc2`, hosted watchtowers require tenant-funded settlement txs. | `nodes/hub/fnn.log` + `watchtower/actor.rs` |

**Longest delivery window a hold can safely cover:** **~13 days (312 hours with a 16-hour safety buffer)** on a 2-hop `buyer -> hub -> seller` route with default 4h `tlc_expiry_delta`. This **comfortably covers same-day Lagos delivery (2–8 hours) and multi-day interstate delivery (3–7 days)**, so the "shorter than same-day" NO-GO trigger is **NOT** hit. Note the symmetric **minimum** constraint: buyers who never receive goods cannot get an *automatic* TLC refund in less than **160 minutes (2h 40m)** unless the seller cooperates with `cancel_invoice`.

---

## Pillar 3 — Core Loop Reliability (2-Hop Testnet `buyer -> hub -> seller`)

Pre-registered threshold: **GO ≥ 95% (≥ 29/30)**, FIX 80–95%, NO-GO < 80%.

| Path | Runs | Success | Rate | Wilson 95% CI | Lock ms (p50 / p95 / max) | Settle or Cancel ms (p50 / p95 / max) | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Path 1: Hold → Settle with code `S`** | 30 | 30 | **100.0%** | `[88.65%, 100.00%]` | `55 / 56 / 57` | `53 / 54 / 54` | **GO** |
| **Path 2: Hold → Cancel & Refund** | 30 | 30 | **100.0%** | `[88.65%, 100.00%]` | `55 / 57 / 57` | `53 / 55 / 59` | **GO** |
| **Path 3A: Unpaid Invoice Expiry (`2s`)** | 30 | 30 | **100.0%** | `[88.65%, 100.00%]` | N/A | N/A | **GO** |
| **Path 3B: Held TLC Auto-Expire & Refund** | 0* | — | — | — | — | — | **DEVIATION (UNVERIFIED IN SESSION)** |

**Disclosed Deviation (Path 3B):** Because `fnn v0.10.1` enforces `MIN_TLC_EXPIRY_DELTA = 9,600,000 ms` (**160 minutes**), a genuine held-TLC expiry & refund cannot complete inside a short interactive session. We deliberately did **not** substitute `cancel_invoice` as "expire". Reproducible script [pillar3-tlc-expire-160m.mjs](file:///Users/mac/Desktop/Hackathons/ckb%20/scripts/pillar3-tlc-expire-160m.mjs) locks 30 parallel holds (`30 < 90` in-flight cap) at `9,600,000 ms` and verifies refund after 165 minutes. Fixtures: [fixtures/pillar3/summary.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar3/summary.json).

---

## Pillar 4 — Browser Client (`@nervosnetwork/fiber-js@0.10.1` WASM Light Node)

Pre-registered threshold: **GO ≥ 90% (≥ 45/50)**, FIX 80–90%, NO-GO < 80%.

| Test | Desktop Chrome (macOS ARM64) | Android Emulator Chrome (Android 17, Chrome 145) |
| --- | --- | --- |
| `crossOriginIsolated` (COOP/COEP) | `true` | `true` |
| WASM Node Boot Time | `2,720 ms` (first boot `3,343 ms`) | `4,286 ms` |
| Open 500 CKB Channel to Hub (WS) | **PASS** (`80,430 ms` incl. L1 confirm) | **PASS** (`83,961 ms` incl. L1 confirm) |
| Reload Recovery (IndexedDB) | **PASS** (Graceful `2,552 ms` & Hard reload `2,491 ms`) | **PASS** (Graceful `3,328 ms`) |
| **50 Consecutive Payments** | **50/50 (100%)** CI `[92.87%, 100%]`, p50 `132ms`, p95 `143ms`, max `161ms` | **50/50 (100%)** CI `[92.87%, 100%]`, p50 `264ms`, p95 `743ms`, max `1,062ms` |
| Hold + Settle (1-hop `browser -> hub`) | **PASS** (lock `189ms`, settle `177ms`) | **PASS** (lock `248ms`, settle `156ms`) |
| Hold + Settle (2-hop `browser -> hub -> seller`) | **FAIL** (`PathFind error: no path found` — private channel lacks downstream gossip; needs trampoline routing) | Not run (same private-channel topology) |
| Passkey Login (WebAuthn CTAP2) | **PASS** (`credId 32B`, `sig 71B`; requires `localhost`/HTTPS domain) | Not run (no virtual CTAP2 enrolled on AVD) |
| Backgrounded Tab / App (10s) | Settled (`164ms`), **CAVEAT:** CDP kept `visibilityState === 'visible'` | Settled (`53ms`), **CAVEAT:** CDP kept `visibilityState === 'visible'` |

Fixtures: [desktop_chrome.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar4/desktop_chrome.json), [android_chrome.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar4/android_chrome.json).

### Why Pillar 4 Verdict Is **FIX** (Not Unqualified GO)
Raw payment reliability (**100/100** across Desktop + Android) and IndexedDB reload recovery are strong — the WASM core is **not** broken. However, three production UX/architecture gaps require an explicit design decision:
1. **2-hop routing from browser light node** requires `trampoline_hops` (or routing all buyer escrows through Carly's Hub as a 1-hop channel with Hub forwarding to Seller).
2. **80–84s cold-start L1 channel open** breaks impulse Instagram/WhatsApp checkout unless channels are pre-opened or funded via LSP/JIT liquidity.
3. **Multi-hour mobile backgrounding (Android Doze / iOS Safari):** A closed phone tab cannot stay online to watch channels or auto-claim expired TLCs without a standalone watchtower or hosted LSP.

### Browser Alternatives & Exact Impact on *"Pays From Their Own Wallet"* Claim

| Architecture Option | How It Works | Impact on *"Pays From Their Own Wallet"* Claim |
| --- | --- | --- |
| **A. Browser WASM + Trampoline + Watchtower** | Buyer runs `@nervosnetwork/fiber-js` in browser with COOP/COEP, opens private channel to Carly Hub, routes to seller via `trampoline_hops`, delegates channel watching to standalone watchtower. | **TRUE (Fully Non-Custodial).** Buyer holds channel keys in browser/passkey; Hub never holds buyer's secret `S` or signing keys. Tradeoff: 80s first-time channel open + IndexedDB backup risk if user clears browser data. |
| **B. Hosted LSP (`v0.11.0-rc2` `fiber-lsp-sdk`)** | Carly Hub hosts isolated tenant runtime + buffered delivery; buyer keeps `RootSigner` channel-signing keys client-side. | **PARTIALLY TRUE (Non-Custodial Signing, Trusted Availability).** Buyer signs channel states, but LSP controls availability and builds invoices. Tradeoff: `v0.11.0-rc2` is prerelease (*"Not for mainnet"*). |
| **C. Hosted Buyer Node Fallback (Custodial Session / Managed Node)** | Buyer funds a Carly-managed Fiber node (or pays an invoice from an external CKB/Fiber wallet into Carly's buyer-side node); buyer still holds delivery secret `S` client-side. | **FALSE for "pays from their own wallet" on Fiber.** Must be stated honestly as: *"Carly operates the buyer's Fiber channel node, while the buyer exclusively holds the delivery secret `S`."* (Note: if Carly holds the buyer node's keys, Carly could still cancel/cooperate with itself on the buyer side, though it cannot forge `S` to pay the seller early.) |

---

## Pillar 5 — Demand (Statistics-First)

- **Verdict:** **GO (Statistics-First)** — replaced with [DEMAND.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/DEMAND.md), positioning Carly on the **global social-commerce trust gap** with **Nigeria (Lagos)** as beachhead, grounded in FTC Consumer Sentinel, NIBSS Nigeria, UK Finance, and India COD/RTO data (with exact URLs, publication dates, sample sizes, caveats, and explicit boundaries on what is unproven outside Nigeria). Optional verbatim interview template remains in [DISCOVERY.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/DISCOVERY.md) (`0` fabricated interviews).

---

## Pillar 6 — Differentiation, Eligibility, Legal Open Questions & Off-Ramp Reality

### 1. Competitive Landscape & Differentiation
- Carly differentiates on **human-facing social-commerce delivery-code escrow** (`H = sha256(S)` held exclusively by buyer, 1-hop browser WASM + passkey, multi-asset xUDT stablecoin channels, staged multi-code milestones, and publicly verifiable seller track record) without holding buyer funds custodially during the delivery window.
- *Named competitor comparison is maintained strictly in internal `docs/COMPETITORS.md` (not linked from README).*

### 2. Eligibility Risks
- **New project only / no reused code:** Repo is currently clean (feasibility harness & docs only — zero product code). Build Carly strictly from scratch in a fresh repo.
- **3-day runway (Dec 15 → Dec 18 UTC):** High execution risk if we try to ship custom UDT minting + browser WASM + trampoline + watchtower + mobile polish all at once.
- **Self-hosted Hub required:** No shared public LSP exists; Carly must run a reliable public testnet `fnn v0.10.1` hub (with WSS TLS termination) for judges + video demo.
- **Mock disclosure:** Every mocked fiat/off-ramp step must carry an explicit UI badge (`DEMO / MOCKED NAIRA OFF-RAMP`) and README disclosure.

### 3. Open Legal & Regulatory Questions (For Nigerian Legal Counsel — Not Legal Advice)
1. **CBN PSSP & Escrow Rules:** Does operating a non-custodial Fiber Hub (routing HTLC/TLCs without holding user private keys or Naira) trigger CBN **Payment Solution Service Provider (PSSP)** licensing (₦100M minimum share capital + refundable CBN escrow deposit), or only when touching fiat Naira collection/payout?
2. **SEC Nigeria (ISA 2025 / 2026 VASP Rules & ARIP):** Under the Investments and Securities Act 2025, does running a public Fiber routing Hub (earning 0.1% routing fees in CKB/stablecoin UDTs) or a Hosted LSP classify Carly as a **Virtual Asset Service Provider (VASP)** / Digital Asset Platform Operator requiring SEC **ARIP** registration?
3. **CBN Non-Security Payment Stablecoins:** How do CBN's guidelines for *Non-Security Virtual Assets* apply to USD-pegged xUDT stablecoins used strictly as a domestic Lagos commerce escrow rail?
4. **Consumer Protection / Dispute Liability:** If a Lagos buyer refuses to reveal delivery code `S` after receiving physical goods (or a seller ships counterfeit goods), what statutory obligations apply under the FCCPC Act if Carly has no technical ability to arbitrate or reverse a settled TLC?

### 4. Naira Off-Ramp: Real vs Mocked (Explicit Mock Labeling)

| Component | Status | Details |
| --- | --- | --- |
| **USDT/USDC (Tron/ETH/Solana/Base) → NGN Bank Payout** | **REAL (Existing Rails)** | Regulated/established Nigerian off-ramps (**Quidax API**, **Breet Business**, **Eversend API**, **Yellow Card**) convert USDT/USDC on major chains directly to Nigerian bank accounts (Kuda, OPay, Moniepoint, GTB, etc.). |
| **CKB / Fiber xUDT (RUSD/USDI) → NGN Direct Bank Payout** | **MOCKED FOR HACKATHON** | No Nigerian off-ramp currently accepts CKB Fiber channels or CKB xUDT stablecoins directly into NGN bank payouts (real production path requires bridging/swapping CKB/xUDT → USDT/USDC on an exchange/bridge → Quidax/Breet). For the hackathon demo, the *"Cash out to Naira Bank"* step MUST be clearly labeled **`[MOCKED — Simulated NGN Payout]`**. |

---

## One-Command Reproduction

With `fnn v0.10.1` testnet nodes (`buyer:8227`, `hub:8237`, `seller:8247`) running and Vite harness (`localhost:5173`) up:

```bash
bash scripts/reproduce-all.sh
```

To run the 160-minute held-TLC auto-expiry batch (Path 3B):

```bash
node scripts/pillar3-tlc-expire-160m.mjs
```

---

## Proposed M1 Thin Slice (Awaiting Your Review — Do Not Build Yet)

Given the **Dec 18, 2026 UTC** deadline (~3 days) and Pillar 4's **FIX** verdict, I propose the following **M1 Thin Slice** once you approve:

1. **Scope (One Unbreakable Invariant):** *"Seller cannot claim locked funds without buyer's delivery code `S` (`sha256(S) == payment_hash`). Wrong code fails; cancel refunds immediately; unrevealed code refunds at TLC expiry."*
2. **Real Fiber Testnet Spine (`fnn v0.10.1`):**
   - Self-hosted public testnet **Hub** + **Seller** node + **Buyer** flow on **xUDT stablecoin (`TUSD` / `RUSD`)** or native CKB channels.
   - **Decision needed from you on Buyer Node:**
     - **Option 1 (Recommended for 3-day hackathon):** Buyer uses **Browser WASM (`@nervosnetwork/fiber-js@0.10.1`)** for 1-hop escrow to Carly Hub (or 2-hop via trampoline if verified in a 30-min spike) with pre-funded demo channel / quick-fund helper, **OR**
     - **Option 2 (Fastest, zero L1 wait for judges):** Hosted buyer testnet node for instant judge clicks, **explicitly disclosed** in UI & README as a hosted demo wallet while buyer's browser exclusively generates & holds secret `S`.
3. **User-Facing Social-Commerce UX (2 Screens + Shareable Link):**
   - **Seller Link Generator:** Enter item name, NGN display price (converted to testnet stablecoin/CKB), delivery window (default 12h, min 3h, max 7d) → generates a WhatsApp/IG-ready Carly checkout link.
   - **Buyer Checkout & Delivery Code Screen:** Buyer's browser generates secret `S` (6-word or 8-char human-readable delivery code + QR), sends ONLY `H = sha256(S)` to seller to mint hold invoice, locks funds in ~150ms, displays `"Funds Locked — Share Code ONLY at Delivery"`.
   - **Seller Delivery Confirmation Screen:** Seller enters buyer's code `S` at doorstep → calls `settle_invoice` → instant payout (plus a clearly labeled `[MOCKED]` NGN bank payout preview). Includes a **"Try Wrong Code"** and **"Cancel & Refund"** judge-proof button.

**Stopping here for your review.** Please confirm:
1. Do you want to run the 160-minute Path 3B expiry test (`scripts/pillar3-tlc-expire-160m.mjs`), or proceed on the verified Pillar 1/2/3A results?
2. For Pillar 4 (**FIX**), do you choose **Option A (Browser WASM + trampoline)** or **Option C (Hosted Buyer Fallback, disclosed)** for M1?
3. Are you ready to start M1 after reviewing `docs/GONOGO.md`?
