# Future Development Roadmap (`docs/ROADMAP.md`)

> **Important Disclosure:** Every milestone below is a **proposed post-hackathon plan**, not an existing achievement. Progression from one stage to the next is strictly gated by measured **Go / No-Go** criteria rather than calendar dates alone.

---

## Milestone 1 — First 30 Days: Lagos Customer Validation (Testnet / Controlled Pilot)

- **Required work:**
  - Conduct structured field interviews with 5 Lagos IG/WhatsApp vendors, 3 buyers, and 2 same-day dispatch riders ([`docs/DISCOVERY.md`](DISCOVERY.md)).
  - Recruit **10–20 target Lagos vendors** (prioritizing gadget, sneaker, and fashion merchants who already accept USDT/USDC or use same-day riders) for controlled testnet/guided product walkthroughs.
  - Run physical parcel handover tests using real phones on Nigerian mobile data (`3G/4G`).
  - Measure: buyer onboarding friction, doorstep QR/code handover completion rate, failed-delivery reasons, dispatch-deposit fairness feedback (including demand for a voluntary seller deposit refund button), and willingness to pay Carly's 0.5% fee.
- **Dependencies:** Founder field execution in Lagos; stable public Carly testnet deployment (`fnn v0.10.1` on Railway + Vercel).
- **Estimated cost:** **\$1,000–\$2,000** (founder transport, small rider stipends for test deliveries, cloud hosting).
- **Success metrics:**
  - ≥ 10 verified Lagos vendors interviewed and ≥ 5 complete a guided physical-parcel test.
  - ≥ 70% unassisted buyer/rider completion rate on mobile data.
  - Clear qualitative confirmation of whether 0.5% fee and ≤ 20% dispatch deposit solve a real pain point.
- **Risks:** Vendors refuse crypto/stablecoin UX entirely; doorstep riders resist waiting 2 seconds for payment confirmation; buyer wallet cold-start time (~1–2 min first time) causes drop-off.
- **Go / No-Go decision:**
  - **GO** to Days 30–90 if ≥ 5 target vendors confirm willingness to pilot with real stablecoins and ≥ 70% of doorstep tests complete cleanly.
  - **NO-GO / PIVOT** if vendors reject crypto checkout even among USDT-native merchants (pivot to partnering with a licensed Naira payment rail or stop before spending on mainnet/legal).

---

## Milestone 2 — Days 30–90: Commercial & Technical Readiness

- **Required work:**
  - Evaluate Fiber mainnet readiness and liquid mainnet CKB xUDT stablecoin availability.
  - Re-evaluate stable Fiber `v0.11+` (post-RC) for direct seller-controlled settlement (`fiber-lsp-sdk` external signer + 2-hop `trampoline_hops` with atomic 0.5% forwarding fee, per [`docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md`](PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md)).
  - Code-split the frontend bundle (`web/dist`) to reduce initial mobile download size on 3G networks.
  - Establish exact Hub/LSP channel liquidity and working-capital requirements.
  - Evaluate and test third-party crypto-to-Naira off-ramp APIs (transparently passing conversion spreads to merchants who choose Naira cash-out).
  - Commission an external security review of the escrow/payout backend and a formal **Nigerian legal & regulatory assessment** (CBN / SEC VASP obligations — explicitly recognizing that a third-party off-ramp does not automatically remove Carly's own regulatory duties).
  - Prepare for a **limited, capped real-money pilot** only after security and legal sign-off.
- **Dependencies:** Go decision from Milestone 1; Fiber mainnet & stable `v0.11+` release; liquid mainnet xUDT stablecoin; early-stage grant/funding (\$20k–\$50k range, see [`docs/GTM.md`](GTM.md)).
- **Estimated cost:** **\$15,000–\$22,000** (engineering, external security review, Nigerian legal opinion, off-ramp integration testing, mainnet infra).
- **Success metrics:**
  - Cleared written security review (zero critical/high open issues) and cleared Nigerian legal compliance memo.
  - End-to-end mainnet stablecoin hold → settle → direct seller settlement (or audited sweep) verified with real small-value transactions.
  - Working off-ramp sandbox/production integration with transparent merchant net-payout breakdown.
- **Risks:** Fiber mainnet or liquid mainnet xUDT stablecoin is delayed; Nigerian regulatory opinion requires licensing beyond lean budget; off-ramp spreads exceed merchant tolerance.
- **Go / No-Go decision:**
  - **GO** to limited real-money pilot ONLY when Fiber mainnet, liquid stablecoin, security audit, and legal clearance are **all** green.
  - **HOLD** real-money launch (remain testnet / R&D) if any single safety or regulatory prerequisite is unresolved.

---

## Milestone 3 — Months 3–6: Limited Real-Money Pilot & Merchant Growth (Lagos)

- **Required work:**
  - Launch a strictly capped real-money pilot with **20–100 active Lagos merchants** (order-size caps and daily volume limits enforced via `/api/reconciliation`).
  - Add practical repeat-merchant features *only where justified by pilot feedback*: reusable product payment links, simple merchant settlement/fee/withdrawal CSV exports, and (if validated) a one-tap voluntary seller deposit refund button.
  - Establish initial Lagos dispatch-rider partnerships to reinforce doorstep verification.
  - Measure real unit economics: merchant retention (Month-2/Month-3 repeat usage), CAC, actual RTO reduction vs. plain COD, support tickets per 100 orders, and net margin after off-ramp/infra costs.
- **Dependencies:** Go decision from Milestone 2; active mainnet liquidity and off-ramp uptime; dedicated part-time merchant support.
- **Estimated cost:** **\$8,000–\$15,000** (pilot liquidity buffer, merchant support, rider outreach, hosting/monitoring).
- **Success metrics:**
  - ≥ 20 active merchants completing ≥ 10 real orders/month each with ≥ 75% delivery completion rate.
  - ≥ 50% Month-2 merchant retention.
  - Zero unexplained balance discrepancies in daily `/api/reconciliation` checks.
- **Risks:** High manual support burden on disputed deliveries; low repeat usage after initial curiosity; off-ramp downtime causing delayed merchant Naira payouts.
- **Go / No-Go decision:**
  - **GO** to scale & regional expansion if ≥ 50% Month-2 merchant retention, positive merchant NPS/willingness to pay ≥ 0.5%, and healthy unit economics are demonstrated.
  - **NO-GO / ADJUST** pricing (test 0.75%–1.0%) or narrow further to higher-ticket gadget orders (\$100+) if 0.5% cannot cover support/operating costs.

---

## Milestone 4 — Months 6–12: Measured Expansion (Only After Lagos Validation)

- **Required work:**
  - Expand within Nigeria (Abuja, Port Harcourt, Ibadan) using proven Lagos onboarding playbooks and interstate delivery windows (already supported up to 13 days in `constants.mjs`).
  - Explore international COD-heavy social-commerce markets (e.g., Indonesia, where BPS documents COD as the dominant e-commerce payment method and US Commercial Service projects \$22B social-commerce GMV by 2028 — [`docs/DEMAND.md`](DEMAND.md)) only via local partners after Nigerian unit economics are proven.
  - Evaluate embeddable `"Pay Safely with Carly"` bio-link/storefront widget only if merchant demand justifies it.
- **Dependencies:** Proven retention, positive unit economics, and repeatable onboarding in Lagos (Milestone 3 Go gate); local regulatory review for any new country.
- **Estimated cost:** **\$20,000–\$50,000+** (funded by follow-on seed capital or revenue, not assumed in initial budget).
- **Success metrics:**
  - 500–1,000 active merchants across Nigerian cities with self-sustaining gross revenue (\$2,800–\$5,600+/mo at base assumptions, or higher in gadget verticals).
  - First non-Lagos city achieving parity with Lagos completion and retention rates.
- **Risks:** Premature geographic expansion diluting support quality; different local logistics/fiat rails in new markets.
- **Go / No-Go decision:**
  - **GO** into each new city or country ONLY if the prior market is operationally stable, legally cleared, and retention-positive.
