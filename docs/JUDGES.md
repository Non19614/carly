# Judge Guide — Start Here (`docs/JUDGES.md`)

**Carly** is a non-custodial delivery-code escrow for social-commerce buyers and sellers, built on **Nervos CKB Fiber Network** hold invoices.

> **One-sentence invariant:** Neither Carly nor the seller can claim locked funds without the buyer's delivery code `S` (`sha256(S) == payment_hash`); wrong codes fail, cancellation refunds immediately, and unrevealed codes expire and refund automatically.
> **Custody Disclosure (`[DISCLOSED]`):** Buyer **locked** funds are **non-custodial**; once settled, the **seller's settled balance is a hosted balance until withdrawn**, and L1 payouts come from a separate throwaway testnet float `[DISCLOSED]`.
> **Seller Protection Defaults:** Option A (**Dispatch Deposit**, M4 — buyer-held `S₁` hold or seller-held upfront delivery fee) + Option C (**Public Withheld-Code Record**) are defaults; Option B (**Courier-Evidence-Only Release**) is opt-in and explicitly labelled **`[WEAKER — TRUSTS COURIER EVIDENCE]`**.

---

## 1. Start-Here Table (Time-Boxed Judge Paths)

| Time Budget | What to Review | Where to Go | What You Will Verify |
| --- | --- | --- | --- |
| **2 min** | Executive feasibility & live testnet metrics | [GONOGO.md](GONOGO.md) | 30/30 1-hop browser hold→settle, 30/30 2-hop settle & cancel, xUDT channel hold→settle, 327.9h max hold window. |
| **3 min** | Core security rules & attacking tests | [INVARIANTS.md](INVARIANTS.md) | Exact enforcement + attacking test for wrong code, missing code, post-cancel settle, staged codes, and expiry. |
| **3 min** | Market evidence (statistics-first) | [DEMAND.md](DEMAND.md) | Primary-source FTC, NIBSS (Nigeria), UK Finance, and India COD/RTO data + explicit boundaries on what is unproven. |
| **5 min** | Architecture, threat model & platform findings | [ARCHITECTURE.md](ARCHITECTURE.md), [THREATS.md](THREATS.md), [FINDINGS.md](FINDINGS.md) | Why 1-hop hub-hosted seller + browser WASM works, 15 real `fnn v0.10.1` findings, and honest threat boundaries. |
| **5 min** | Complete a live testnet escrow unassisted | `https://carly-five.vercel.app/#/how-it-works` + [LIMITS.md](LIMITS.md) | Open app → choose Demo wallet or Own Browser Wallet (WASM + Passkey) → lock escrow → test wrong code (`Hash mismatch`) → settle with real code `S` → verify `#/verify`. |
| **5 min** | Reproduce all testnet fixtures locally | `bash scripts/reproduce-all.sh` & `node scripts/verify-m6-udt.mjs` | Re-runs 100-hold reliability, M6 `test TUSD` xUDT 30× settle/cancel, and attack passes on CKB Testnet. |
| **2 min** | Build roadmap & independent demos | [MILESTONES.md](MILESTONES.md) | 8 deepening milestones (M1–M8), each independently demoable on live testnet. |

---

## 2. Explicit Mock Disclosure Table

Every mocked or fallback component is labeled here and in the UI:

| Component | Status | Label Shown in UI | Why |
| --- | --- | --- | --- |
| **Fiber Hold Invoice Lock / Settle / Cancel** | **REAL (CKB Testnet)** | `LIVE CKB TESTNET` | Runs on live `fnn v0.10.1` & `@nervosnetwork/fiber-js@0.10.1`. |
| **xUDT Stablecoin Channel (`TUSD`)** | **REAL (CKB Testnet)** | `LIVE TESTNET xUDT` | Real CKB Testnet xUDT minted on-chain and routed over Fiber channel. |
| **Fiat / Naira Conversion** | **NONE (Removed)** | `TESTNET CKB ONLY` | Testnet CKB has no fiat value; all amounts are shown in `test CKB` or `test TUSD`. |
| **Seller Settled Balance & L1 Payout** | **`[DISCLOSED — HOSTED UNTIL WITHDRAWN]`** | `HOSTED BALANCE / TESTNET FLOAT` | Buyer locked funds are non-custodial; once settled, seller balance is hosted until withdrawn via `POST /api/orders/:id/withdraw` from a throwaway testnet float (min 61 CKB). |
| **Hosted Buyer Fallback Mode** *(prominent toggle for instant judge clicks)* | **`[FALLBACK — DISCLOSED]`** | `[DEMO HOSTED BUYER NODE]` | Cold-start browser WASM channel open requires ~92s of L1 confirmation. Toggle lets a judge complete an instant escrow while their browser still exclusively holds delivery secret `S`. |

---

## 3. Judge-Proof Failure Tests (Run These First)

When reviewing the live demo (M1+), verify that **failure is enforced by Fiber, not just UI validation**:
1. **Wrong Delivery Code:** Enter any code other than `S` → `fnn` rejects `settle_invoice` with `-32000 Hash mismatch`; funds stay `Received` (locked).
2. **Cancel & Refund:** Seller clicks *Cancel Order* → `cancel_invoice` refunds buyer in ~53–105ms; subsequent `settle_invoice(S)` is rejected with `-32000 Invoice is already cancelled`.
3. **Unrevealed Code Expiry:** Buyer never reveals `S` → TLC expires after `final_expiry_delta` (capped at `window + 4h` Fiber reserve; `30/30` 1-hop holds auto-refunded in `262.66–262.69 min` on `400m` cap) and funds return to buyer.

---

## 4. Edges (Claims of Difference, Evidence & Honest Status)

No ahead-claims: every row states what is verified today and what remains unmeasured or out of scope.

| Edge / Claim of Difference | Evidence Link | Measured Result | Status |
| --- | --- | --- | --- |
| **Non-custodial buyer-side key & secret custody in a real browser WASM node (`@nervosnetwork/fiber-js@0.10.1`)** | [`fixtures/railway_public_hub_300.json`](../fixtures/railway_public_hub_300.json), [`fixtures/pillar4/railway_cold_starts_10.json`](../fixtures/pillar4/railway_cold_starts_10.json), [`fixtures/m2_attack_pass.json`](../fixtures/m2_attack_pass.json) | `300/300` (`100%`, CI `[98.74%, 100%]`) live browser-WASM holds on public Railway Hub (`150/150` settle + `150/150` cancel); `10/10` (`100%`, CI `[72.25%, 100%]`) cold starts; `0` pre-reveal leaks of `S`. | **VERIFIED** |
| **Two-sided protection: seller dispatch deposit (`H₁ = sha256(S₁)`, ≤ 20%) + buyer goods hold (`H₂ = sha256(S₂)`)** | [`fixtures/m4_attack_pass.json`](../fixtures/m4_attack_pass.json), [`fixtures/fixes_attack_pass.json`](../fixtures/fixes_attack_pass.json) | `10/10` M4 attack pass + `F1–F4` S₁ client-only secrecy & reuse rejection (`409`); wrong `S₁` rejected (`-32000`), real `S₁` settles deposit while `H₂` stays locked. | **VERIFIED** |
| **Bounded worst-case auto-refund (`tlc_expiry_limit = window + 4h`) instead of `fnn`'s default 14-day padding** | [`fixtures/pillar3/tlc_expiry_cap_test.json`](../fixtures/pillar3/tlc_expiry_cap_test.json), [`fixtures/pillar3/one_hop_capped_expire_30.json`](../fixtures/pillar3/one_hop_capped_expire_30.json) | `30/30` (`100%`, CI `[88.65%, 100%]`) 1-hop capped holds auto-refunded via `ExpiryTooSoon` in `262.66–262.69 min` (vs. up to `16,480 min` / 11.4 days uncapped). | **VERIFIED** |
| **M6 stablecoin-priced escrow (`test TUSD` xUDT) + 0.5% fee + external L1 withdrawal** | [`fixtures/m6_tusd_30.json`](../fixtures/m6_tusd_30.json), [`fixtures/railway_public_tusd_live.json`](../fixtures/railway_public_tusd_live.json), [`fixtures/railway_public_tusd_payout_live.json`](../fixtures/railway_public_tusd_payout_live.json), [`fixtures/phase2_independent_e2e.json`](../fixtures/phase2_independent_e2e.json) | `60/60` local settle/cancel + `5/5` attack pass + `6/6` live public Railway `test TUSD` checks + committed `49.775 test TUSD` L1 withdrawal after `0.225` (0.5%) fee. | **VERIFIED** *(Hosted & local `fnn` `test TUSD` channels live; browser WASM currently opens native CKB channels only)* |
| **Tamper-evident public log anchored to CKB Testnet L1 (`#/verify`)** | [`fixtures/m7_attack_pass.json`](../fixtures/m7_attack_pass.json), [`fixtures/fixes_attack_pass.json`](../fixtures/fixes_attack_pass.json) | `4/4` M7 pass + `F6/F7` live CKB Testnet anchor `ANCHOR MATCH` and `Tamper Test` → `CHAIN_BROKEN` + `ANCHOR_MISMATCH`; `0` capability token leaks. | **VERIFIED** |
| **Plain-language dispatch-slip UX (0 protocol jargon on buyer & seller main screens, WhatsApp OG card, 390 px Chrome + WebKit)** | [`web/index.html`](../web/index.html), [`web/main.js`](../web/main.js), [`docs/DESIGN.md`](DESIGN.md) | `0` banned protocol words (`channel`, `hold invoice`, `CKB`, `Fiber`) on `#/`, `#/pay/:id`, and `#/seller/:id` main slip; `0 px` overflow at `390 px` in Chrome & WebKit; `1200×630` `/og-carly.png` WhatsApp preview card. | **VERIFIED** |
| **Privacy-safe outside-tester measurement (consented, zero IP/identity, separated from harness)** | [`server/index.mjs`](../server/index.mjs), `GET /api/stats` (`outsideTesters`), `#/benchmarks` | Consent bar + `POST /api/tester-sessions` + separate aggregate display live; `0` outside testers logged yet (never invented). | **VERIFIED (Instrumentation) / PENDING (Real tester sample n=0)** |
| **Direct buyer-to-seller settlement (`v0.11` LSP & 2-hop trampoline routing)** | [`docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md`](PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md), [`docs/ROADMAP.md`](ROADMAP.md) | External L1 seller withdrawal (CKB & `test TUSD`) is **LIVE**; direct hub-free seller settlement via `v0.11.0-rc2` LSP is evaluated and deferred until `v0.11.0` stabilizes out of RC. | **ROADMAP (EVALUATED, NOT BUILT)** |
