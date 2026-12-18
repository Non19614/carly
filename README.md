<a id="top"></a>

<h1 align="center">Carly</h1>

<p align="center">
  <strong>Your money waits until your parcel arrives.</strong><br>
  Delivery-gated escrow on CKB Fiber hold invoices for Instagram and WhatsApp DM orders.
</p>

<p align="center">
  <a href="https://github.com/Non19614/carly/actions/workflows/ci.yml"><img src="https://github.com/Non19614/carly/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

<p align="center">
  <a href="https://youtu.be/5_vSMubCDo8"><strong>Demo video (2:00) ↗</strong></a> ·
  <a href="https://carly-five.vercel.app"><strong>Live app ↗</strong></a> ·
  <a href="https://carly-five.vercel.app/#/selftest"><strong>Run [SELF-TEST] ↗</strong></a> ·
  <a href="https://carly-five.vercel.app/#/verify"><strong>Public /verify ↗</strong></a> ·
  <a href="#run-it-yourself">Run locally</a>
</p>

<p align="center">
  <a href="https://youtu.be/5_vSMubCDo8"><img src="docs/video-cover.jpg" width="840" alt="Watch the Carly demo (2:00)" /></a>
</p>

---

## The problem & how a sale works

My neighbour paid upfront for sneakers on Instagram and received a different pair; I paid upfront for a T-shirt in the wrong size and had to give it away. Once you transfer upfront in DMs, you have zero leverage — and sellers hate Cash on Delivery because ghost buyers waste `₦3,000–₦6,000` in Lagos rider fees. Public data shows the same pattern ([FTC >40% / \$95M+](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020), [Lloyds 68% Meta](https://www.lloydsbankinggroup.com/media/press-releases/2023/lloyds-banking-group-2023/two-thirds-of-all-online-shopping-scams-now-start-on-facebook-and-instagram.html), [NIBSS Lagos 63.43%](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/); full sources in [`docs/DEMAND.md`](docs/DEMAND.md)).

1. **Seller sends a link** in WhatsApp or IG DM, sets dispatch cost (deposit strictly bounded to `min(dispatch cost, 20%)`, optional `10%` lower cap — validated server-side, refundable until dispatch), signs with their persistent P-256 `sellerId`, and optionally sets an immutable `ckt1...` auto-forward address.
2. **Buyer locks payment** after seeing the exact forfeit amount and the seller's `sellerId`. Their browser generates a private QR + 80-bit order-bound code (`S₂ = sha256("carly-v2:" + orderId + ":" + code)`) and sends only `H₂ = sha256(S₂)` to Carly.
3. **Doorstep handover:** The buyer inspects the parcel with the rider present. Only after live Fiber state verification and settlement does the screen show **`Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL.`**
4. **Refunds & payouts:** If cancelled or unrevealed at expiry, the goods hold refunds (`0%` fee) and the seller keeps the settled dispatch deposit. Settled funds are forwarded on L1 if an address was set, otherwise held until withdrawn.

---

## Disputes & residual risk

Carly is a **protocol with a deposit, not an arbitrator**. Goods are never at risk if the rider follows the rule **"no handover until `SAFE TO HAND OVER`"** (same as Cash on Delivery). The deposit exists only to pay the wasted dispatch trip (`min(dispatch cost, 20%)`). Buyer's worst-case loss is the declared dispatch cost; seller's worst case is physical theft during inspection (identical to COD).

When **BurnaGadget** (Ikeja, Lagos) walked through our live testnet flow, he asked: ***"what if there is a dispute?"*** Our answer: inspect before handover with the rider present, rely on the dispatch deposit to cover wasted trips without exposing buyers to upfront-transfer scams, and check the seller's cryptographic `/verify` record (`#/s/<sellerId>`). Full 3-case breakdown is in **[`docs/DISPUTES.md`](docs/DISPUTES.md)**.

---

## Business model & seller unit economics

Two planned revenue streams (all **`[ASSUMPTION]`**; **fee level is untested**): (1) **0.5% fee** on settled goods (live on testnet) with a minimum fee floor (not built), and (2) a paid verified-seller tier on `/verify` (not built). **We intentionally charge `0%` on forfeited deposits** — Carly must never earn more when deliveries fail.

| Seller Input / Output (`[ASSUMPTION]`) | Figure | Basis |
| :--- | :---: | :--- |
| Orders/month · Avg order · Dispatch cost | **40 · ₦50,000 · ₦4,000** | Editable Lagos vendor baseline |
| Failed-delivery rate | **20%** (`8` failed / `32` delivered) | India COD return proxy (`20%–30%`, [`docs/DEMAND.md`](docs/DEMAND.md)) |
| Monthly loss without Carly (plain COD) | **₦32,000** | `8 × ₦4,000` wasted rider fees |
| Monthly Carly fee (`0.5%` on 32 settled) | **₦8,000** | Before unknown off-ramp costs (`0%` on cancels) |
| **Net seller saving · Break-even failure rate** | **₦24,000/mo · 5.88%** | `₦250 / (₦4,000 + ₦250) = 5.88%` (`~2.4` failed orders/mo) |

**Pilot metrics & kill criteria:** In a 10-vendor Lagos pilot we will measure seller willingness to pay, settled vs. expired-after-attempt rate, buyer drop-off across deposit tiers, and rider scan adoption. If fewer than 4 of 10 sellers will pay `0.5%` after 5 orders, we change the model ([`docs/GTM.md`](docs/GTM.md)).

---

## Why Fiber, verified results & honest boundaries

Fiber hold invoices lock funds in-flight so neither Carly nor the seller can settle without `S₂` (wrong code → `-32000 Hash mismatch`). We also cap `tlc_expiry_limit = deliveryWindowMs + 4h` so holds don't pad to 11+ days, and filed **5 upstream issues** on `nervosnetwork/fiber` ([#1872](https://github.com/nervosnetwork/fiber/issues/1872)–[#1876](https://github.com/nervosnetwork/fiber/issues/1876)).

- **300/300** live browser-WASM holds on the public Railway Hub (`150` settle / `150` cancel, [`railway_public_hub_300.json`](fixtures/railway_public_hub_300.json)).
- **30/30** capped 1-hop TLC auto-expiries under `400 min` ([`one_hop_capped_expire_30.json`](fixtures/pillar3/one_hop_capped_expire_30.json)).
- **Live `test TUSD` (xUDT) + 0.5% fee L1 payout:** `49.775 test TUSD` committed on CKB Testnet ([`0xfdc74705…33500b72`](https://pudge.explorer.nervos.org/transaction/0xfdc747056f0387bdcee778f173df68fe72ae7b1ea83cb6f5925d404333500b72)).
- **6/6** independent 3-role E2E scenarios ([`phase2_independent_e2e.json`](fixtures/phase2_independent_e2e.json)) + **20/20** automated invariant & incentive tests (`npm test`).

**Who holds the money:** Before settlement, buyer funds are **locked in the Fiber hold** (neither Carly nor the seller can take them without `S₂`, and they refund automatically at expiry). After settlement, funds sit in the **Carly hub channel** until auto-forwarded on L1 or withdrawn from the prefunded testnet float (**custodial on testnet**; see [`docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md`](docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md) for the non-custodial `v0.11+` path).

**What is real vs. demo/mocked:** Escrow lock/settle/cancel, `test TUSD` xUDT, browser WASM node, CKB L1 anchor, and L1 payouts are **real on CKB Testnet**. Default first-order buyer uses a **disclosed hosted demo buyer node** (1-tap switch to own browser WASM node). There is **no Naira fiat conversion and no mainnet**. Outside testing so far: **2 Ikeja, Lagos gadget vendors** (BurnaGadget & Gizmo Stores), 5 Discord testers, and 1 friend ([`docs/OUTSIDE_TESTERS.md`](docs/OUTSIDE_TESTERS.md)).

---

## Run it yourself

```bash
git clone https://github.com/Non19614/carly.git && cd carly && npm ci
bash scripts/run-local-fnn.sh --check   # real local fnn v0.10.1 (hubOnline: true)
npm run lint && npm test && npm run build && npm start
```

---

## Team, Roadmap (not built) & AI Disclosure

- **Team:** **Emmanuel Olagbemisoye (Odun)** (Developer, Lagos) · **Ajose Joshua** (PM) · **Echo** (PM, Guangzhou).
- **Roadmap (not built):** 10–20 Lagos vendor pilot · timed release window after rider scan with auto-release unless buyer disputes · rider-signed delivery attestation · minimum fee floor & verified-seller tier · licensed Naira off-ramp API · Fiber `v0.11+` direct seller settlement/LSP ([`docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md`](docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md), [`docs/ROADMAP.md`](docs/ROADMAP.md)).
- **AI disclosure:** Used Antigravity / Gemini (within the \$20 AI tooling allowance) for scaffolding, hardening, tests, and doc audits; every protocol check and on-chain tx was verified directly on live `fnn v0.10.1` and CKB Testnet.
- **Deeper docs:** [`docs/DISPUTES.md`](docs/DISPUTES.md) · [`docs/GTM.md`](docs/GTM.md) · [`docs/EVIDENCE.md`](docs/EVIDENCE.md) · [`docs/INVARIANTS.md`](docs/INVARIANTS.md) · [`docs/LIMITS.md`](docs/LIMITS.md) · [`docs/FOUNDER_QA.md`](docs/FOUNDER_QA.md) · [`docs/SUBMISSION.md`](docs/SUBMISSION.md)
