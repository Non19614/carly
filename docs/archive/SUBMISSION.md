> Historical document. Use the active document and dated fixtures for current status.

# Hackathon Submission Mapping (`docs/SUBMISSION.md`)

> **Show Me the Use Case: Fiber Network Product Hackathon (December 2026)**
> Every deliverable below maps directly to a live URL, code file, or verified CKB Testnet artifact. All mocks and custody boundaries are explicitly marked.

---

## 1. Project Summary
**Carly** is a non-custodial **delivery-code escrow** for social commerce (Instagram & WhatsApp DMs) built on **CKB Fiber Network (`fnn v0.10.1`) hold invoices** and **`@nervosnetwork/fiber-js@0.10.1`** in the browser.
- **One rule that cannot be broken (Invariant 1):** Buyer funds lock in a Fiber hold invoice (`H₂ = sha256(S₂)`) and release **only** when the buyer reveals their delivery secret `S₂` (QR scan or 80-bit Base32 code) at physical handover. Wrong codes fail cryptographically inside `fnn` (`-32000 Hash mismatch`); cancelled holds cannot be settled even with the real `S₂`.
- **Two-sided protection (M4 + M7):** A seller-held dispatch deposit hold invoice (`H₁ = sha256(S₁)`, generated in the seller's browser; **10%** default example, hard-capped at **≤ 20%** max, refundable until dispatch) protects honest sellers against Return-to-Origin (RTO) no-shows, paired with a tamper-evident public verification log (`#/verify`) anchored to CKB Testnet.

---

## 2. Hosted Live URLs (Verified on Vercel + Railway)
- **Live Web App (Vercel — HTTPS + `COOP: same-origin` / `COEP: require-corp`):** `https://carly-five.vercel.app`
- **Live API + Hub App (Railway):** `https://app-production-cad57e53.up.railway.app`
- **Unified Judges & Protocol Dashboard (`#/how-it-works` / `#/judges`):** `https://carly-five.vercel.app/#/how-it-works`
- **Public Verification Log (`#/verify`):** `https://carly-five.vercel.app/#/verify`
- **Labelled Testnet Harness & Outside Testers (`#/benchmarks`):** `https://carly-five.vercel.app/#/benchmarks`
- **Fallback Replay Mode (`#/replay`):** `https://carly-five.vercel.app/#/replay`
- **Public Hub WSS P2P Endpoint (port `8238` only; RPC private + Bearer auth):** `https://hub-production-cd367ca1.up.railway.app`

---

## 3. Audience & Market Research
- **Primary Evidence:** [`docs/DEMAND.md`](../DEMAND.md)
  - **`[DIRECT]` US FTC 2025 Data Spotlight (Apr 2026):** Online shopping scams were the #1 most reported social-media scam (**>40%** of victims ordered after a social ad; **\$95M+** reported losses).
  - **`[DIRECT]` Lloyds Bank (2023/2025):** **68%–>70%** of UK purchase scams originate on Meta platforms (single UK bank claims data).
  - **`[PROXY]` Nigeria Beachhead:** NIBSS logged **67,518** digital payment fraud cases (**₦25.85B**) in 2025 with **Lagos at 63.43%**; KPMG Nigeria (Oct 2025) highlights fraud/dispute fears constraining online retail; KPMG/Orange *Nigeria Smartphone Study 2025* shows **98%** social/comms, **88%** fintech, **88%** Android.
  - **`[PROXY]` Seller-Side RTO Cost:** GoKwik/Shiprocket measure **20%–30%** RTO on COD orders (up to **40%** in fashion/footwear) vs **10%–15%** prepaid.
  - **Outside Tester & Vendor Walkthroughs ([`docs/OUTSIDE_TESTERS.md`](../OUTSIDE_TESTERS.md)):** **2 Ikeja, Lagos crypto-accepting gadget vendors** (BurnaGadget & Gizmo Stores, CKB Testnet walkthroughs — flagged dispute/timeframe clarity and rider onboarding), plus `5` Discord testers (caught QR camera bug, fixed) and `1` unguided friend walkthrough. Formal structured interview kit in [`docs/DISCOVERY.md`](../DISCOVERY.md) (`0` real-money sales yet).

---

## 4. Acquisition Strategy, Roadmap & Go-To-Market
- **Primary Evidence:** [`docs/GTM.md`](../GTM.md)
  - **Acquisition:** Zero-install `"Pay Safely with Carly"` links in IG/WhatsApp DMs, one-tap `wa.me` share buttons for locked/dispatched/released updates, and a 10–20 vendor Lagos pilot paired with dispatch riders.
  - **Fee Model:** `0%` fee on cancelled/expired holds and dispatch deposits; **0.5%** fee on settled goods only (**live on testnet**, enforced in `escrow-service.mjs` & `payout-service.mjs`).
  - **Real Cash-Out Regulatory Path:** Partnering with a licensed third-party crypto-to-Naira off-ramp (`xUDT → USDT/USDC → NGN`) after formal Nigerian CBN/SEC legal review; Carly never holds NGN fiat custody without proper legal clearance.
  - **Roadmap (not built):** Direct seller-controlled settlement via stable Fiber `v0.11+` LSP & `trampoline_hops` (evaluated in [`docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md`](../PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md)), regulated Naira off-ramp integration, reusable merchant links, and standalone watchtower ([`docs/ROADMAP.md`](../ROADMAP.md)).

---

## 5. Technical Breakdown — How Fiber Network & CKB Are Used
- **Primary Evidence:** [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md), [`docs/INVARIANTS.md`](../INVARIANTS.md), [`docs/LIMITS.md`](../LIMITS.md)
  - **Hold Invoices (`new_invoice` with `payment_hash` only, `hash_algorithm: "sha256"`):**
    - Seller's browser generates 256-bit `S₁` and sends only `H₁` for the **10%** dispatch deposit (hard-capped at **≤ 20%** max; `POST /api/orders` rejects `S₁` with `400 SECURITY_VIOLATION`).
    - Buyer's browser generates 80-bit/256-bit `S₂` and sends only `H₂` for the remaining **90%** goods hold (`POST /api/orders/:id/invoice` rejects `S₂` with `400 SECURITY_VIOLATION`).
  - **1-Hop Browser WASM (`@nervosnetwork/fiber-js@0.10.1`) over Public WSS:** Connects directly to `wss://hub-production-cd367ca1.up.railway.app:443` with COOP/COEP headers and IndexedDB persistence (**10 of 10 in this run, median 116 s, max 213 s**; Wilson 95% CI `[72.25%, 100.00%]`).
  - **Capped `tlc_expiry_limit`:** Every `send_payment` passes `tlc_expiry_limit = deliveryWindowMs + 14,400,000 ms` (4h hardcoded `fnn` random expiry reserve), capping worst-case non-responsive seller wait at `window + 4h` (min `6h 40m / 400m` on 1-hop) instead of `fnn`'s default 14-day padding.
  - **CKB Testnet L1 Anchoring (`#/verify`):** Periodically commits `CARLY-ANCHOR-V1|<seq>|<headHash>` into a CKB Testnet transaction (`outputData`), verified directly in the browser via `get_transaction`.
  - **Measured Reliability:** **300/300** local 1-hop harness runs (`100` settle, `100` cancel, `100` unpaid expiry — Wilson 95% CI `[96.30%, 100%]`), plus **M1 (9/9)**, **M2 (7/7)**, **Auth (8/8)**, **M4 (10/10)**, and **M7 (4/4)** attack passes, plus public Railway hub benchmark runs (see [`docs/LIMITS.md`](../LIMITS.md)).

---

## 6. Explicit Disclosure of Everything Mocked or Scoped
- **No Fiat / Naira Conversion:** Testnet CKB has no fiat value; all UI amounts are displayed in `test CKB` or `test TUSD`.
- **`[DEMO HOSTED BUYER NODE]` Default First Escrow:** First escrow defaults to a Carly-operated testnet buyer Fiber node (measured **`239 ms`** lock on Railway) so judges can test immediately without waiting for L1 confirmation; **Own Browser Wallet (WASM + Passkey)** is claimed only after switching tabs and opening a browser channel (measured **`1,824 ms`** browser lock; cold-start channel open **10 of 10 in this run, median 116 s, max 213 s**).
- **`[DISCLOSED]` Custody Scope & Seller Withdrawal:** Buyer **locked** funds are non-custodial. Once settled with `S₂` (minus Carly's live **0.5% fee on goods**, 0% on deposits), the seller's settled balance is a **hosted balance until withdrawn**; `POST /api/orders/:id/withdraw` sends an idempotent L1 transfer from a separate prefunded testnet float `[DISCLOSED]` for **both native `test CKB` (min 61 CKB) and `test TUSD` (xUDT)**, monitored via `GET /api/reconciliation`. No arbitration by design — expiry, neutral record, and two-sided L1-anchored statements only.
- **`[REPLAY MODE]` Fallback:** If the live Hub is unreachable, `#/replay` serves clearly labelled real recorded CKB Testnet runs.
- **Testnet Only:** Uses free CKB Testnet (`Pudge`) coins and a strictly capped testnet-only reserve fallback (`600 CKB/send`, `25/day` max).

---

## 7. Demo Video Script (≤ 3 Minutes — Wallet Flow Shown)
- **0:00–0:25 — Problem & One Unbreakable Rule:** Show a typical IG/WhatsApp DM scam risk (FTC >40% shopping share / \$95M+ reported losses, Lagos 63.43% digital fraud share, seller 20–30% COD RTO). State Invariant 1: *funds lock on Fiber and release ONLY when the buyer shares code `S₂` at handover.*
- **0:25–0:55 — Seller Creates Pay-Safely Link (`#/`):** Enter `@lagos_kicks`, `10 CKB` total, **`1 CKB` (10%)** dispatch deposit (refundable until dispatch, hard-capped at 20% max; `S₁` generated in seller's browser, only `H₁` sent) and `9 CKB` (90%) goods hold. Copy the 128-bit buyer link.
- **0:55–1:45 — Buyer Wallet Flow (`#/pay/:id`):**
  - Show active badge **`ACTIVE: [DEMO HOSTED BUYER NODE]`** and lock the first escrow (measured **`239 ms`** hosted lock on Railway, showing QR + 80-bit `CARLY-XXXX-...` code + AES-256-GCM encrypted backup button).
  - Switch to **"Own Browser Node (WASM + Passkey)"** tab, show `crossOriginIsolated: true` + real `@nervosnetwork/fiber-js` WSS channel ready (`ACTIVE: OWN BROWSER WALLET`; cold-start measured **10 of 10 in this run, median 116 s, max 213 s**; browser WASM hold lock measured **`1,824 ms`** on Railway).
- **1:45–2:30 — Seller Dispatch, Wrong-Code Attack & Settle (`#/seller/:id`):**
  - Click **Mark Dispatched** (reveals `S₁`, settles the **`1 CKB` (10%)** deposit — measured **`129 ms`**; the `9 CKB` (90%) goods hold stays locked).
  - Click **Judge Proof: Try Wrong Code** → `fnn` rejects with **`-32000: Hash mismatch`**, funds remain `LOCKED`.
  - Paste buyer's real `S₂` → confirms live Fiber status, settles goods hold, authorizes handover (**`Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL`**), deducts 0.5% fee on goods, and withdraws net `test CKB` / `test TUSD` on L1 (`[DISCLOSED]` hosted seller balance until withdrawn).
- **2:30–2:55 — Public Verification & Anchor Tamper Test (`#/verify` + `#/benchmarks`):**
  - Open `#/verify`: show **`VERIFIED`** SHA-256 chain + **`ANCHOR MATCH`** against the live CKB Testnet tx (Pudge Explorer link).
  - Click **Tamper Test** → immediate **`TAMPER DETECTED` (`CHAIN_BROKEN` + `ANCHOR_MISMATCH`)**. Flash `#/benchmarks` (300/300 local harness holds + public Railway hub benchmark + 10 of 10 cold starts).

---

## 8. Team & AI Tooling Allowance
- **Team:**
  - **Emmanuel Olagbemisoye (Odun)** — Software Developer, Lagos, Nigeria
  - **Ajose Joshua** — Project Manager
  - **Echo** — Product Manager, Guangzhou, China
- **AI Tooling Allowance:** Per the *Show Me the Use Case: Fiber Network Product Hackathon* page: *"Successful submissions can claim up to \$20 as an AI tooling allowance."* AI coding assistants (Antigravity / Gemini) were used during development; all protocol checks, CKB Testnet transactions, Fiber hold-invoice runs, and attack passes were executed and verified directly against live `fnn v0.10.1` nodes and CKB Testnet.

---

## 9. Pre-Submission Checklist (Audited 2026-12-16)

| Check | Status | Verified Evidence / Action Needed |
| --- | --- | --- |
| **All public links open logged out** | **PASS** | `200 OK` logged out on `/`, `/api/health`, `/api/stats`, `/api/benchmarks`, `/api/verify-log`, `/api/replay`; `0` broken relative links and `0` `file:///` links in `README.md`, `SUBMISSION.md`, `LIMITS.md`, `INVARIANTS.md`, `GTM.md`. |
| **Fresh-clone README steps** | **PASS** | Tested in clean `/tmp/carly-fresh-clone`: `npm ci && npm run build` succeeded in `817 ms`; `npm start` booted `/api/health` cleanly (`ok: true`, automatic `[REPLAY MODE]` fallback when no local `fnn` node is running). |
| **Secret scan of full git history** | **PASS** | Scanned all commits (`git log --all --stat` + full diff regex scan): `0` private keys, `0` `.key`/`.env` files, `0` Railway/Hub/Bearer tokens committed. `.gitignore` excludes `.env*`, `*.key`, `nodes/`, `data/`, `**/fiber/sk`. |
| **Private repo pushed (`Non19614/carly`)** | **PASS (Invite judges)** | Pushed privately to `https://github.com/Non19614/carly`. Add hackathon judge GitHub handles as **Read** collaborators in Settings → Collaborators before judging opens. |
| **Demo video (≤ 3 min, wallet flow shown)** | **ACTION REQUIRED** | Record ≤ 3-minute walkthrough following Section 7 script on `https://app-production-cad57e53.up.railway.app` (showing `[DEMO HOSTED BUYER NODE]` lock + switch to Own Browser Node WASM + dispatch `S₁` + wrong-code reject + settle `S₂` + `#/verify` anchor tamper test). |
| **Railway trial credit remaining** | **PASS** | `\$4.4427` remaining of `\$5.00` (`\$0.5573` used, `11.1%` as of `2026-12-16`; daily cron active; stop warning at `<= \$1.50`). |
| **Hub uptime & volume headroom** | **PASS** | `hubOnline: true`, `watchdogOkRatePct: 100%`, `readyChannels: 13`, Hub `/data` volume `156.67 / 433.25 MB` (`36.16%`, alert threshold `70%`). |
| **CKB Testnet faucet health** | **PASS** | `https://faucet-api.nervos.org/` returned `HTTP 200` and funded `10,000 CKB` in `42.7 s` during the 2026-12-16 public hub benchmark setup (plus spend-capped `600 CKB/send` testnet-only reserve fallback). |
| **Offline Replay Mode (hub stopped)** | **PASS** | Verified with local server pointed at closed hub port `19999`: `/api/health` → `hubOnline: false, replayFallback: true`, home shows offline banner, `#/replay` renders `[REPLAY MODE]` recorded runs with `0` page errors. |
| **Android Chrome (Pixel 7) & WebKit (iPhone 14 + Desktop)** | **PASS (after 2 real bugs fixed)** | Caught & fixed stray `sellerAuthorized` ReferenceError in Create/Buyer views and `390px` iOS WebKit header overflow (`452px → 390px`). Re-verified on live Railway: `crossOriginIsolated: true`, `0` overflows, `0` page errors, full seller→buyer→dispatch `S₁`→wrong-code reject→settle `S₂`→`#/verify` `CHAIN MATCH`, and Own-Wallet WASM boot with `0` errors on both Android Chrome & WebKit. *(Note: Playwright Pixel 7 emulation used; no local Android AVD SDK installed.)* |
| **300-hold public Railway hub benchmark** | **DONE (`300/300`, 100%)** | **`300/300` (`100.00%`, Wilson 95% CI `[98.74%, 100.00%]`)** — `150/150` settle (`100%`, CI `[97.50%, 100%]`, lock p50 `50 ms` / settle p50 `1,544 ms`, server `518 ms`) + `150/150` cancel (`100%`, CI `[97.50%, 100%]`, lock p50 `48 ms` / cancel p50 `472 ms`, server `22 ms`); independently verified live on `/api/stats` (`productOrders: 0`, `benchmarkOrders: 300`). Artifact: `fixtures/railway_public_hub_300.json`. |
| **30-hold 1-hop capped-expiry run** | **DONE (`30/30`, 100%)** | **`30/30`** (`100.0%`, Wilson 95% CI `[88.65%, 100.00%]`) auto-refunded (`ExpiryTooSoon`, no force-close) on `400m` capped TLC at **`min 262.66 / p50 262.68 / p95 262.69 / max 262.69 min`** (`<= 4h 23m`; host Mac slept `03:40–06:13 UTC` and all 30 refunded immediately on wakeup). Updated `LIMITS.md`, `INVARIANTS.md`, `README.md`, and UI copy. Artifact: `fixtures/pillar3/one_hop_capped_expire_30.json`. |

