# Judge Guide — Start Here (`docs/JUDGES.md`)

**Carly** is a non-custodial delivery-code escrow for social-commerce buyers and sellers, built on **Nervos CKB Fiber Network** hold invoices.

> **One-sentence invariant:** Neither Carly nor the seller can claim locked funds without the buyer's delivery code `S` (`sha256(S) == payment_hash`); wrong codes fail, cancellation refunds immediately, and unrevealed codes expire and refund automatically.
> **Custody Disclosure (`[DISCLOSED]`):** Buyer **locked** funds are **non-custodial**; once settled, the **seller's settled balance is a hosted balance on our Hub `[DISCLOSED]`** until withdrawn.
> **Seller Protection Defaults:** Option A (**Dispatch Deposit**, M4 — buyer-held `S₁` hold or seller-held upfront delivery fee) + Option C (**Public Withheld-Code Record**) are defaults; Option B (**Courier-Evidence-Only Release**) is opt-in and explicitly labelled **`[WEAKER — TRUSTS COURIER EVIDENCE]`**.

---

## 1. Start-Here Table (Time-Boxed Judge Paths)

| Time Budget | What to Review | Where to Go | What You Will Verify |
| --- | --- | --- | --- |
| **2 min** | Executive feasibility & live testnet metrics | [GONOGO.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/GONOGO.md) | 30/30 1-hop browser hold→settle, 30/30 2-hop settle & cancel, xUDT channel hold→settle, 327.9h max hold window. |
| **3 min** | Core security rules & attacking tests | [INVARIANTS.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/INVARIANTS.md) | Exact enforcement + attacking test for wrong code, missing code, post-cancel settle, staged codes, and expiry. |
| **3 min** | Market evidence (statistics-first) | [DEMAND.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/DEMAND.md) | Primary-source FTC, NIBSS (Nigeria), UK Finance, and India COD/RTO data + explicit boundaries on what is unproven. |
| **5 min** | Architecture, threat model & platform findings | [ARCHITECTURE.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/ARCHITECTURE.md), [THREATS.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/THREATS.md), [FINDINGS.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/FINDINGS.md) | Why 1-hop hub-hosted seller + browser WASM works, 14 real `fnn v0.10.1` findings, and honest threat boundaries. |
| **5 min** | Complete a live testnet escrow unassisted *(M2+ hosted app)* | Hosted App URL *(added at M2)* + [LIMITS.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/LIMITS.md) | Open app → create passkey & browser WASM node (pre-opens 1-hop channel with progress screen + one-click testnet funding) → lock escrow → test wrong code (`Hash mismatch`) → settle with real code `S`. |
| **5 min** | Reproduce all testnet fixtures locally | `bash scripts/reproduce-all.sh` & `node scripts/m1-attack-pass.mjs` | Re-runs 100-hold reliability, M1 9-check attack pass, and real Chrome WASM tests on CKB Testnet. |
| **2 min** | Build roadmap & independent demos | [MILESTONES.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/MILESTONES.md) | 8 deepening milestones (M1–M8), each independently demoable on live testnet. |

---

## 2. Explicit Mock Disclosure Table

Every mocked or fallback component is labeled here and in the UI:

| Component | Status | Label Shown in UI | Why |
| --- | --- | --- | --- |
| **Fiber Hold Invoice Lock / Settle / Cancel** | **REAL (CKB Testnet)** | `LIVE CKB TESTNET` | Runs on live `fnn v0.10.1` & `@nervosnetwork/fiber-js@0.10.1`. |
| **xUDT Stablecoin Channel (`TUSD`)** | **REAL (CKB Testnet)** | `LIVE TESTNET xUDT` | Real CKB Testnet xUDT minted on-chain and routed over Fiber channel. |
| **Naira (NGN) Bank Payout / Off-Ramp** | **`[MOCKED]`** | `MOCKED NAIRA OFF-RAMP (DEMO)` | **Real path to Naira** requires a licensed Nigerian off-ramp/VASP partner (`xUDT → USDT/USDC → regulated NGN bank payout`). Demo shows a simulated `[MOCKED]` preview only. |
| **Seller Settled Balance on Hub** | **`[DISCLOSED — HOSTED]`** | `HOSTED SELLER BALANCE ON HUB` | Buyer locked funds are non-custodial; after `S` is revealed and settled, seller's balance sits on Carly's Hub until withdrawn. |
| **Hosted Buyer Fallback Mode** *(prominent toggle for instant judge clicks)* | **`[FALLBACK — DISCLOSED]`** | `[DEMO HOSTED BUYER NODE]` | Cold-start browser WASM channel open requires ~92s of L1 confirmation. Toggle lets a judge complete an instant escrow while their browser still exclusively holds delivery secret `S`. |

---

## 3. Judge-Proof Failure Tests (Run These First)

When reviewing the live demo (M1+), verify that **failure is enforced by Fiber, not just UI validation**:
1. **Wrong Delivery Code:** Enter any code other than `S` → `fnn` rejects `settle_invoice` with `-32000 Hash mismatch`; funds stay `Received` (locked).
2. **Cancel & Refund:** Seller clicks *Cancel Order* → `cancel_invoice` refunds buyer in ~53–105ms; subsequent `settle_invoice(S)` is rejected with `-32000 Invoice is already cancelled`.
3. **Unrevealed Code Expiry:** Buyer never reveals `S` → TLC expires after `final_expiry_delta` (protocol minimum 160 min; measured refund time displayed in UX copy) and funds return to buyer.
