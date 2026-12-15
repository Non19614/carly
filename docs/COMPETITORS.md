# Internal Competitive Analysis (`docs/COMPETITORS.md`)

> **INTERNAL ONLY — DO NOT LINK FROM `README.md` OR JUDGE-FACING DOCS.**
> Every claim below is grounded in fetched primary sources (GitHub repos, live sites, and public product pages) as of **2026-12-15**.
> **Pre-Submission Rule:** Before final submission, re-check every competitor's live app and repo and update this table with fresh evidence. Never assume they stopped shipping. Re-fetch live apps and repos before submission and update this comparison with what you find.

### Carly Status Legend
- **`VERIFIED (product)`** — Shipped and verified in Carly's live end-user product app. *(None yet; M1 is feasibility only.)*
- **`FEASIBILITY FIXTURE`** — Verified on CKB testnet via M1 test harnesses and saved JSON fixtures (`fixtures/pillar{1..4}/`), not yet wrapped in a live end-user product UI.
- **`PLANNED`** — Designed in `docs/ARCHITECTURE.md` / milestones M2–M8, not yet built or verified.

---

## Comparison Matrix

| Dimension | **Carly (This Project)** | **Carly Status** | **Aldgate** | **Truce (`0xdopewilly/truce`)** | **AgentPay** | **EscrowPay (EscrowPay Africa)** |
| --- | --- | --- | --- | --- | --- | --- |
| **Primary Source** | Local CKB testnet harnesses (`fixtures/pillar{1..4}/`) | `FEASIBILITY FIXTURE` | `https://github.com/angelraph/aldgate` (`https://aldgate-five.vercel.app`) — *fetched 2026-12-15* | `https://github.com/0xdopewilly/truce` (`https://truce-ballot.vercel.app`) — *fetched 2026-12-15* | `https://github.com/alefnt/AgentPay` — *fetched 2026-12-15* | `https://escrowpay.app/` — *fetched 2026-12-15* |
| **Domain & User** | Social-commerce buyers & sellers (Lagos beachhead, global trust gap) | `PLANNED` (product) | Indonesian *arisan* (rotating savings circles: *arisan*, *ajo*, *esusu*) | Oversubscribed ticket ballots (concerts, sports, festivals, drops) where losing holds unwind free | Autonomous AI agents paying each other for API/MCP tasks | Nigerian WhatsApp/IG shoppers, vendors & freelancers |
| **Core Hold-Invoice Rail** | CKB Fiber Network (`fnn v0.10.1`) hold invoices (`sha256` preimage exclusivity, settle, cancel, 160m TLC expiry) | `FEASIBILITY FIXTURE` | CKB Fiber Network (`fnn v0.10.1`) hold invoices + signed hub witness statement + hash-chained circle log | CKB Fiber Network (`fnn v0.10.1`, 5 nodes) hold invoices (`ckb_hash`, pinned routes `fan → hub → organiser`, 230 in-flight cap across 2 channels) + CKB block hash (`tip + 3`) draw seed | CKB Fiber Network hold invoices + BTC Lightning CCH + `@agentpay-dev/mcp-server` | Fiat Naira (CBN-licensed **Rubies Microfinance Bank**) + NIN/BVN KYC (Prembly) |
| **Browser Self-Custodial Node** | `@nervosnetwork/fiber-js@0.10.1` WASM light node paying 1-hop over WSS (30/30 hold→settle, IndexedDB reload) | `FEASIBILITY FIXTURE` *(Passkey & checkout UI: `PLANNED`)* | Browser Fiber testnet node (`/dompet`) with passkey (boots & opens channel; end-to-end circle share payment not yet run) | Not built — browsers do not run Fiber nodes; 3 Truce-run demo fan nodes pay holds on the user's behalf | None (CLI / SDK / MCP server for agents) | N/A (custodial fiat bank transfer) |
| **Stablecoin / Asset Support** | Testnet xUDT (`TUSD`) channel hold + settle (`fixtures/pillar1/1c_udt_hold_settle.json`) | `FEASIBILITY FIXTURE` *(UI: `PLANNED`)* | CKB live on testnet; RUSD waiting on faucet/mint (`ASSET=rusd` config ready) | Testnet CKB only | CKB / BTC Lightning | Nigerian Naira (NGN) |
| **Live Product & Verification** | Product checkout UI, staged escrow (M5), `/verify` log (M7), embeddable widget (M8) | `PLANNED` | Live Vercel site (`aldgate-five.vercel.app`) replaying real CKB testnet runs: 3-round circle, rolling guarantee (*jaminan bergulir*), sealed-bid *arisan*, JIT inbound (101s), public `/verifikasi` verifier | Live Vercel app (`truce-ballot.vercel.app`, HTTP 200 on 2026-12-15; `/api/stats` returned `DNS_HOSTNAME_NOT_FOUND` when quick tunnel was offline). README logs 63 draws, 2,789 holds, 732 settled (0.73s median), 2,014 cancelled (1.05s median), 0 refunds owed, 250-entry stress test in 4.7s; `/gate` QR scanner + `/verify` in-browser blake2b draw check | Published npm packages (`@agentpay-dev/core`, `sdk`, `mcp-server`), MCP Registry listing | Live commercial Nigerian product (`escrowpay.app`) on WhatsApp + EscrowPay Services + API + Scam Check |
| **What Is Mocked / Missing** | Product app not built yet; NGN bank payout off-ramp (**labeled mock**, `PLANNED`); 2-hop browser trampoline (`PLANNED` stretch) | `PLANNED` | Hosted coordinator offline (site replays recorded testnet runs); browser node hasn't paid a circle share end-to-end; RUSD blocked by faucet; cash-in/cash-out mocked | Users cannot pay from their own wallet yet (3 demo fan nodes pay); fictional shows/venues; no per-fan sybil cap; 4h hold expiry limits ballot window to hours | No human commerce UX, no fiat off-ramp, no browser wallet | Custodial (funds held in MFB bank account); Nigeria/Naira only |

---

## Honest Comparison (No "Stronger" Claims Resting on Planned Items)

### vs. Truce (`0xdopewilly/truce` — Fiber Ticket-Ballot App)
- **What Truce already ships (where Carly is currently behind):**
  - Truce has a complete, deployed end-to-end product (`truce-ballot.vercel.app`) with a live organiser desk (`/organise`), holographic QR ticket (`truce:<preimage>`), single-use door scanner (`/gate`), and in-browser CKB block-hash draw verifier (`/verify`), backed by 2,789 recorded testnet holds and a 250-entry stress test. Carly currently has **zero** shipped product pages (only M1 feasibility fixtures).
  - Truce's preimage design is remarkably tight for its domain: settling a winning hold *simultaneously* delivers the payment preimage to the fan as their admission ticket.
- **Architectural & feasibility differences (grounded in fetched data and M1 fixtures):**
  - **Self-custodial browser payer (`FEASIBILITY FIXTURE` vs demo fan nodes):** Truce's README explicitly notes that browsers cannot reliably hold a Fiber channel today, so its demo uses 3 Truce-operated fan nodes to pay holds. Carly's Pillar 4 feasibility harness proved `@nervosnetwork/fiber-js@0.10.1` WASM light node 1-hop hold→settle (30/30, p50 188ms lock / 105ms settle, IndexedDB reload) directly in Desktop & Android Chrome — though Carly has **not** yet shipped this inside a live product UI.
  - **xUDT asset hold (`FEASIBILITY FIXTURE` vs CKB-only):** Carly's Pillar 1 fixture proved xUDT hold+settle on testnet; Truce runs CKB only.
  - **Different domain & hold duration fit:** Truce runs short-lived (minutes-to-hours, 4h expiry) many-to-one ballots where the organiser holds the preimage until draw time. Carly targets bilateral physical-delivery commerce where the **buyer** holds the preimage `S` for hours-to-days until doorstep handover (testing `160m`–`332h` TLC expiry).
- **What Carly must learn from Truce:**
  - Explicit *"What is real and what is demo"* transparency table, live `/api/stats` telemetry, and an independent browser-side `/verify` check that talks to public CKB/verifiable records rather than trusting the app server.

### vs. Aldgate (`angelraph/aldgate` — Fiber Arisan App)
- **Architectural fit (not a "strength" claim):**
  - **Bilateral 2-party fit vs N-party coordination:** Carly's bilateral commerce model (1 buyer + 1 seller) fits direct buyer-to-seller preimage reveal (`H = sha256(S)` revealed at doorstep) without needing a hub witness. By contrast, Aldgate's N-party *arisan* circle requires all N members to lock before anyone reveals, so Aldgate's signed hub witness is the right mechanism for its domain — this is a **domain fit difference**, not Carly being stronger.
  - **1-hop browser WASM hold+settle (`FEASIBILITY FIXTURE`):** Carly's Pillar 4 fixture verified 30/30 1-hop browser WASM hold→settle directly to a hub-hosted seller; Aldgate's `/dompet` browser node boots and opens a channel with a passkey, but its README notes it has not yet paid a circle share end-to-end.
- **Where Carly is currently weaker (and what to learn from Aldgate):**
  - Aldgate already ships a live Vercel site, public `/verifikasi` hash-chained proof viewer with tamper-test button, `/dompet` browser passkey node, rolling guarantee (*jaminan bergulir*), sealed-bid *arisan*, and JIT inbound channel opening (101s proven). Carly's planned milestones (M3, M5, M7, M8) are not yet built.

### vs. AgentPay (`alefnt/AgentPay`)
- **Domain fit & verified fixture differences:**
  - AgentPay targets autonomous AI agents via CLI/SDK/MCP (`@agentpay-dev/*` npm packages already published and listed in MCP Registry). Carly targets human social-commerce buyers and sellers (`docs/DEMAND.md`), and has verified a browser WASM light-node hold+settle path (`FEASIBILITY FIXTURE`) rather than requiring a local CLI or MCP server.
- **Where Carly is currently weaker:**
  - AgentPay already ships published npm packages, MCP Registry integration, and BTC Lightning CCH support; Carly's human-facing product UI, Passkey flow, and WhatsApp/IG links are still `PLANNED`.

### vs. Reviewi (`https://reviewi.app/` — fetched directly 2026-12-15)
- **What Reviewi is:** Live Nigerian business-review and reputation platform (*"Nigeria's Review Platform — Search any Nigerian business, leave honest reviews... Own a business? Add your profile free and reply to reviews"*), listing online, hybrid, and physical Nigerian SMEs (e.g. skincare, couture, pastries, kids stores) with star ratings and text reviews.
- **What is live:** Live consumer review directory, business profiles, categories, and customer reviews (recent reviews dated Oct 2026 observed on homepage).
- **What is mocked / missing:** No payment rail, no escrow, no cryptographic proof that a reviewer actually paid or received goods.
- **Where Carly is stronger:** Carly solves the *transaction layer* (cryptographically locking funds until delivery code `S` is revealed) AND derives its M7 seller track record from **verifiable settled/cancelled/withheld-code Fiber records** rather than self-reported text reviews that can be astroturfed.
- **Where Carly is weaker:** Reviewi already has live Nigerian merchant discovery, zero-crypto onboarding, and rich qualitative reviews (product quality, responsiveness) that cryptographic completion counts alone don't capture.

### vs. EscrowPay (`escrowpay.app`)
- **Verified protocol difference (`FEASIBILITY FIXTURE`) vs custodial fiat:**
  - EscrowPay is a live commercial product holding buyer Naira in a CBN-licensed microfinance bank account (Rubies MFB) — custodial by design and Naira-only. Carly's M1 feasibility fixtures (`fixtures/pillar1/`, `fixtures/pillar4/`) prove cryptographically non-custodial hold invoices where neither Carly's hub nor the seller can settle without the buyer's preimage `S` (and xUDT hold+settle is proven at fixture level).
- **Where Carly is currently weaker:**
  - EscrowPay is live in production inside WhatsApp today with native Naira bank transfers, NIN/BVN KYC, and zero crypto onboarding or 90-second L1 channel opens. Carly's product UI is `PLANNED`, its NGN off-ramp is a `PLANNED` labeled mock, and real Nigeria deployment would require licensed off-ramp partners and legal review.
