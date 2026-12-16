# Internal Competitive Analysis (`docs/COMPETITORS.md`)

> **INTERNAL ONLY — DO NOT LINK FROM `README.md` OR JUDGE-FACING DOCS.**
> Every claim below is grounded in fetched primary sources (GitHub repos, live sites, and public product pages), **re-fetched on 2026-12-16**.
> **What changed since 2026-12-15:**
> - **Truce (`0xdopewilly/truce`):** Live tunnel is **back online** (`truce-ballot.vercel.app/api/stats` HTTP 200 on 2026-12-16): now **335 draws** (up from 63), **14,430 holds locked** (up from 2,789), **3,888 won**, **10,421 released**, **324 failed**, **0 refunds owed**, median lock **123 ms**, settle **594 ms**, release **759 ms**. Repo pushed `2026-12-15T21:56:15Z`.
> - **Aldgate (`angelraph/aldgate`):** `aldgate-five.vercel.app` HTTP 200; repo pushed `2026-12-15T21:21:35Z`.
> - **AgentPay (`alefnt/AgentPay`):** No new commits (last push `2026-03-21T13:21:52Z`).
> - **EscrowPay (`escrowpay.app`) & Reviewi (`reviewi.app`):** Both HTTP 200 live commercial sites; unchanged.
> - **Carly (This Project):** **PUBLICLY HOSTED on Railway** (`https://app-production-cad57e53.up.railway.app`, M1, M2, M4, and M7 verified live with 10 of 10 public cold-starts, endpoint auth hardening, seller-held dispatch deposit, and CKB Testnet anchor).
> **Rule:** Never claim Carly is "stronger" based on planned or unverified work, and never use "simpler" as a strength claim. Compare verified facts and domain fit only.

### Carly Status Legend
- **`VERIFIED (product)`** — Shipped and verified on the public Railway deployment (`https://app-production-cad57e53.up.railway.app`).
- **`FEASIBILITY FIXTURE`** — Verified on CKB Testnet via automated harnesses (`fixtures/`), not yet exposed as a user-facing product flow on the public URL.
- **`PLANNED`** — Designed for post-hackathon / later milestones (M5 multi-milestone, M6 mainnet xUDT UI, M8 embeddable widget).

---

## Comparison Matrix (Verified State as of 2026-12-16)

| Dimension | **Carly (Public Railway: M1, M2, M4, M7)** | **Carly Status** | **Truce (`0xdopewilly/truce`)** | **Aldgate (`angelraph/aldgate`)** | **AgentPay (`alefnt/AgentPay`)** | **EscrowPay (`escrowpay.app`)** | **Reviewi (`reviewi.app`)** |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Primary Source** | Public Railway app (`https://app-production-cad57e53.up.railway.app`) & CKB Testnet fixtures (`fixtures/`) — *verified 2026-12-16* | `VERIFIED (product)` | `https://github.com/0xdopewilly/truce` (`https://truce-ballot.vercel.app`) — *re-fetched 2026-12-16* | `https://github.com/angelraph/aldgate` (`https://aldgate-five.vercel.app`) — *re-fetched 2026-12-16* | `https://github.com/alefnt/AgentPay` — *re-fetched 2026-12-16* | `https://escrowpay.app/` — *re-fetched 2026-12-16* | `https://reviewi.app/` — *re-fetched 2026-12-16* |
| **Domain & User** | Social-commerce buyers & sellers (Lagos/Nigeria beachhead, global DM trust gap) | `VERIFIED (product)` | Oversubscribed ticket ballots (concerts, sports, festivals, drops) where losing holds unwind free | Indonesian *arisan* (rotating savings circles: *arisan*, *ajo*, *esusu*) | Autonomous AI agents paying for API/MCP tasks | Nigerian WhatsApp/IG shoppers, vendors & freelancers | Nigerian business reviews & social proof |
| **Rail / Stack** | CKB Fiber (`fnn v0.10.1`) hold invoices (`sha256`, capped `tlc_expiry_limit`) + `@nervosnetwork/fiber-js@0.10.1` browser WASM over public WSS + Passkey + CKB Testnet L1 anchor | `VERIFIED (product)` | CKB Fiber (`fnn v0.10.1`, 5 nodes) hold invoices (`ckb_hash`, pinned routes `fan → hub → organiser`, 230 in-flight cap) + CKB block hash (`tip + 3`) draw seed + Next.js 16 + SQLite | CKB Fiber (`fnn v0.10.1`) hold invoices + browser Fiber node (`/dompet`) + signed hub witness + hash-chained circle log | CKB Fiber hold invoices + BTC Lightning CCH + `@agentpay-dev/mcp-server` | Fiat Naira (CBN-licensed Rubies MFB) + NIN/BVN KYC (Prembly) | Web directory (no payment rail) |
| **What Is Live / Verified Today** | **PUBLICLY HOSTED on Railway** (`app-production-cad57e53.up.railway.app`): M1 (9/9) + M2 (7/7) + Auth (8/8) + M4 seller-held dispatch deposit `S₁` (10/10) + M7 `#/verify` CKB-anchored verifier (4/4) + `#/benchmarks` + `#/replay` fallback; **10 of 10** public Railway WASM cold-starts (median `116 s`, max `213 s`); **300/300** 1-hop harness holds | `VERIFIED (product)` | **PUBLICLY HOSTED** (`truce-ballot.vercel.app`, HTTP 200 on 2026-12-16; `/api/stats` LIVE): **335 draws**, **14,430 holds**, **3,888 won** (594 ms median), **10,421 released** (759 ms median), **324 failed**, **0 refunds owed**; `/gate` QR scanner + `/verify` in-browser blake2b check | **PUBLICLY HOSTED** (`aldgate-five.vercel.app`, HTTP 200 on 2026-12-16) replaying real CKB testnet runs: 3-round circle, rolling guarantee (*jaminan bergulir*), sealed-bid *arisan*, JIT inbound (101s), public `/verifikasi` hash-chain, browser `/dompet` node | Published npm packages (`@agentpay-dev/core`, `sdk`, `mcp-server`), MCP Registry listing | **LIVE COMMERCIAL** (`escrowpay.app`, HTTP 200 on 2026-12-16) WhatsApp fiat escrow + Services milestones + API + Scam Check | **LIVE COMMERCIAL** (`reviewi.app`, HTTP 200 on 2026-12-16) Nigerian business profiles & reviews |
| **What Is Mocked / Scoped / Planned** | NGN payout preview **`[MOCKED]`**; first escrow defaults to **`[DEMO HOSTED BUYER NODE]`** (own browser WASM wallet available via tab switch); post-settlement seller balance hosted on Hub **`[DISCLOSED]`**; xUDT hold+settle is `FEASIBILITY FIXTURE` only (`M6` UI `PLANNED`); `M5` multi-milestone & `M8` embeddable widget `PLANNED` | `PLANNED` (M5, M6 UI, M8) / `FEASIBILITY FIXTURE` (xUDT) | Users do not pay from their own wallet yet (3 demo fan nodes pay); fictional shows/venues; testnet CKB only; no per-fan sybil cap; 4h hold expiry limits ballot window | Hosted coordinator offline (site replays recorded testnet runs); browser `/dompet` node hasn't paid a circle share end-to-end; RUSD blocked by faucet; cash-in/out mocked | No human commerce UX, no fiat off-ramp, no browser wallet | Custodial MFB bank account (not non-custodial); Nigeria/Naira only | No escrow, no payment rail, no cryptographic purchase proof |

---

## Domain Fit & Honest Gap Analysis (Verified Facts Only; No "Stronger" Claims)

### vs. Truce (`0xdopewilly/truce` — Fiber Ticket-Ballot App)
- **Where Truce is ahead today:** Truce has **14,430 holds** across **335 live draws** on CKB testnet (`truce-ballot.vercel.app/api/stats`, re-fetched 2026-12-16), an organiser desk (`/organise`), holographic QR ticket (`truce:<preimage>`), single-use door scanner (`/gate`), in-browser CKB block-hash verifier (`/verify`), and a 250-entry concurrent stress test.
- **Domain & architectural fit differences:** Truce runs short-lived (minutes-to-hours, 4h expiry) many-to-one ticket ballots where the **organiser** holds the preimage until the draw and settling hands the preimage to the winner as their ticket; 3 demo fan nodes pay on the user's behalf. Carly targets bilateral physical-delivery commerce where the **seller** holds deposit preimage `S₁` (refundable until dispatch) and the **buyer** holds goods preimage `S₂` until doorstep handover, supporting both an instant `[DEMO HOSTED BUYER NODE]` default and an opt-in 1-hop browser WASM wallet (`@nervosnetwork/fiber-js`) over public WSS.
- **What we learned from Truce:** Explicit *"What is real and what is demo"* disclosure, live `/api/stats` telemetry, and independent in-browser `/verify` verification (which Carly pairs with CKB Testnet L1 anchoring).

### vs. Aldgate (`angelraph/aldgate` — Fiber Arisan App)
- **Where Aldgate is ahead today:** Aldgate has multi-round circle orchestration, rolling guarantee (*jaminan bergulir*), sealed-bid *arisan*, and JIT inbound channel opening (101s proven on CKB testnet), alongside `/verifikasi` and `/dompet`.
- **Domain & architectural fit differences:** Carly's bilateral commerce model (1 buyer + 1 seller) fits direct buyer-to-seller preimage reveal (`H₂ = sha256(S₂)` at doorstep) without hub-witness coordination. Aldgate's N-party rotating savings circle requires simultaneous multi-party lock confirmation, so its signed hub witness is the appropriate mechanism for its domain — this is a **domain fit difference**, not a strength claim. Carly's public Railway coordinator and Hub are live online (with `#/replay` as fallback), while Aldgate's public site replays recorded testnet runs.

### vs. AgentPay (`alefnt/AgentPay`)
- **Where AgentPay is ahead today:** Published npm packages (`@agentpay-dev/core`, `sdk`, `mcp-server`), MCP Registry listing, and BTC Lightning CCH support.
- **Domain fit difference:** AgentPay serves autonomous AI agents via CLI/SDK/MCP; Carly serves human social-commerce buyers and sellers in a mobile/desktop web browser with public link-sharing (`#/` → `#/pay/:id` → `#/seller/:id` → `#/verify`).

### vs. EscrowPay (`escrowpay.app`)
- **Where EscrowPay is ahead today:** Live commercial product inside WhatsApp in Nigeria with native Naira bank transfers (Rubies MFB), NIN/BVN KYC (Prembly), and milestone services. Carly runs on CKB Testnet with a **`[MOCKED]`** Naira off-ramp and a **`[DISCLOSED]`** hosted seller balance post-settlement.
- **Protocol difference:** EscrowPay holds buyer Naira custodially in a microfinance bank account; Carly's Fiber hold invoices keep buyer **locked** funds cryptographically non-custodial (neither hub nor seller can claim the goods hold without `S₂`), verified on the public Railway deployment and CKB Testnet fixtures.

### vs. Reviewi (`reviewi.app`)
- **Where Reviewi is ahead today:** Live Nigerian merchant discovery and qualitative reviews across real merchants.
- **Domain fit difference:** Reviewi is a review directory with no payment or escrow rail; Carly pairs hold-invoice escrow with a live tamper-evident neutral protocol record (`#/verify`, anchored to CKB Testnet) that records verified settlement, expiry, and cancellation facts without fault labels.
