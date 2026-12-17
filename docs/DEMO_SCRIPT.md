# Final Hackathon Demo Script & Submission Checklist (`docs/DEMO_SCRIPT.md`)

> **Target runtime:** `2:45–3:00` (under 3 minutes).
> **Rule:** Every screen, click, and transaction in the recording must be real live CKB Testnet activity (no fabricated footage, no simulated transactions presented as genuine).

---

## Shot-by-Shot Narration Script (3 Minutes)

### 0:00–0:25 — Opening: The Real Problem
- **On screen:** Homepage (`https://carly-five.vercel.app`) showing **"Your money waits until your parcel arrives."**
- **Narration:**
  > "If you buy sneakers or a phone from an unfamiliar Instagram or WhatsApp vendor in Lagos, transferring money upfront is a gamble — once it leaves, you have zero power if the wrong item shows up. On the other side, sellers hate Cash on Delivery because ghost buyers waste ₦3,000 to ₦6,000 in dispatch-rider fees. Carly fixes both sides with a single Pay-Safely link built on CKB Fiber hold invoices."

### 0:25–1:30 — Live Product Demonstration (Seller → Buyer → Rider → Withdrawal)
- **On screen:** `#/create` → Create `100 test CKB` order (`10 test CKB` dispatch deposit, `90 test CKB` goods) — pause 2 seconds on the upfront `0.5% on settled goods (0.45 test CKB) · 0% on deposit & cancels` line.
- **Narration:**
  > "First, the seller creates a dispatch slip in seconds. Notice the pricing right up front: 0.5% on delivered goods only, 0% on the dispatch deposit, and 0% if an order cancels."
- **On screen:** Open `#/pay/:orderId` in a second tab/window. Point to the Goods vs. Dispatch Deposit breakdown and wallet selector (explicitly mention *"instant demo wallet for quick judging, or one tap to switch to your own non-custodial browser Fiber WASM node"*). Click **Lock 100 test CKB**. Show the generated QR code and 80-bit `CARLY-XXXX-...` delivery code.
- **Narration:**
  > "The buyer opens the link — no app install needed — and locks payment. Their browser generates a private 80-bit delivery code locally; Carly only receives its SHA-256 hash, never the secret."
- **On screen:** Switch to Seller slip (`#/seller/:orderId`). Confirm `LOCKED`, click **Mark dispatched & claim deposit** (10 CKB settles).
- **Narration:**
  > "Once the seller sees the funds are locked, they dispatch the parcel and claim the 10% dispatch deposit so their rider cost is protected."
- **On screen:** Switch to Rider view (`#/seller/:orderId` without seller token). Paste the buyer's `CARLY-...` code. Pause 2 seconds on the amber warning (*"do NOT hand over the parcel until settlement is confirmed"*). Click **Confirm payment & authorize handover** → green banner **`Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL.`**
- **Narration:**
  > "At the doorstep, the buyer inspects the parcel first. Carly never authorizes handover on a local hash check alone — it verifies live Fiber status, settles the hold invoice, and only then tells the rider it's safe to hand over the parcel. Carly deducts 0.45 test CKB (0.5% on the 90 CKB goods), and the seller withdraws 99.548 test CKB straight to their external wallet on CKB Testnet L1."
- **On screen:** Click **Withdraw to my wallet** and flash the confirmed Pudge Explorer tx link.

### 1:30–2:00 — Meaningful Failure Demonstration
- **On screen:** On a second locked order, click **Judge proof: send wrong code to Fiber** → show `-32000: Hash mismatch` and status still `LOCKED`. Then click **Void slip & refund** → show instant off-chain refund (`REFUNDED`, `0%` fee) and the red doorstep banner **`RETURN PARCEL — Do NOT hand over.`**
- **Narration:**
  > "What if someone tries a fake code? Live Fiber rejects it cryptographically with `Hash mismatch`, and the money stays locked. If the buyer rejects a wrong item, they keep their code private, the rider returns the parcel, and the goods hold refunds off-chain in under 100 milliseconds with zero platform fee."

### 2:00–2:25 — Technical Proof (Fiber, `test TUSD`, CKB L1 Anchor, Reconciliation)
- **On screen:** Open `#/how-it-works` → Tab 2 (`Public Verify & Chain`). Show **`VERIFIED / CHAIN MATCH`** + CKB L1 anchor tx, click **Tamper Test** (`TAMPER DETECTED`), and briefly open `/api/reconciliation` (`healthy: true`, separate `CKB` & `TUSD` ledgers).
- **Narration:**
  > "Every state change is hash-chained and anchored to CKB Testnet L1 — tampering breaks verification immediately. We also verified the full stablecoin lifecycle on real `test TUSD` xUDT with a committed 49.775 TUSD external withdrawal, 6-of-6 independent browser-WASM 3-role E2E scenarios, and a live `/api/reconciliation` balance sheet."

### 2:25–2:45 — Business Proposition
- **On screen:** Flash `docs/GTM.md` revenue table or homepage Pricing band.
- **Narration:**
  > "Our beachhead is Lagos Instagram and WhatsApp vendors who already use same-day riders and dollar stablecoins. Every DM link acquires buyers organically. At 0.5% on delivered goods only — zero on cancels — Carly undercuts Paystack's 1.5% + ₦100 while protecting sellers from wasted COD rider fees. Outside testing so far is 5 Discord testers and 1 friend walkthrough; our immediate next 30-day milestone is structured interviews and physical deliveries with 10 to 20 Lagos vendors."

### 2:45–3:00 — Honest Closing
- **On screen:** Homepage (`https://carly-five.vercel.app`) + GitHub repo URL.
- **Narration:**
  > "Today Carly is CKB Testnet only — there is no Naira bank off-ramp yet, and seller settled balances sit on our Hub until withdrawn on L1, with direct `v0.11` LSP seller settlement mapped out once `v0.11` leaves RC. Try a live test order yourself in ten seconds at `carly-five.vercel.app`. Thank you."

---

## Official Submission Deliverables Checklist

| Deliverable | Status | Location / Action Needed |
| :--- | :---: | :--- |
| **Public GitHub repository (`Non19614/carly`)** | **READY (push Phase 1–9 commits after Phase 10 QA)** | Ensure repo is public or judge GitHub handles have Read access before deadline (`2026-12-18 23:59 UTC`). |
| **Live hosted web app (Vercel + Railway)** | **NEEDS REDEPLOY AFTER APPROVAL** | Current live URL `https://carly-five.vercel.app` is on `42cd016`; redeploy Phase 1–9 improvements after your approval in Phase 10. |
| **Concise, honest README.md** | **READY** | `README.md` (0 broken links, synced with code & AI disclosure). |
| **Reproducible tests & evidence** | **READY** | `npm test` (14/14 pass), `fixtures/phase2_independent_e2e.json`, `fixtures/railway_public_tusd_payout_live.json`, `fixtures/payout_attack_pass.json`, `fixtures/railway_public_hub_300.json`. |
| **Business proposition & roadmap** | **READY** | `docs/GTM.md`, `docs/ROADMAP.md`, `docs/DISCOVERY.md`, `docs/DEMAND.md`. |
| **Founder Q&A defense sheet** | **READY** | `docs/FOUNDER_QA.md` (20 judge Q&As mapped to files). |
| **Demo video (≤ 3 minutes)** | **ACTION REQUIRED (Founder)** | Record following this script once live deployment is updated in Phase 10, then attach video URL to the hackathon submission form. |
| **Hackathon submission form** | **ACTION REQUIRED (Founder)** | Submit live URL, GitHub URL, demo video URL, and AI tooling disclosure (up to \$20 allowance) before `2026-12-18 23:59 UTC`. |
