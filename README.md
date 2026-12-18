<a id="top"></a>

<h1 align="center">Carly</h1>

<p align="center">
  <strong>Your money waits until your parcel arrives.</strong><br>
  Delivery-gated escrow on CKB Fiber hold invoices for Lagos Instagram &amp; WhatsApp DM commerce.
</p>

<p align="center">
  <a href="https://github.com/Non19614/carly/actions/workflows/ci.yml"><img src="https://github.com/Non19614/carly/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

<p align="center">
  <a href="https://youtu.be/5_vSMubCDo8"><strong>Demo video (2:00) ↗</strong></a> ·
  <a href="https://carly-five.vercel.app"><strong>Live app ↗</strong></a> ·
  <a href="https://carly-five.vercel.app/#/selftest"><strong>Run [SELF-TEST] ↗</strong></a> ·
  <a href="https://carly-five.vercel.app/#/verify"><strong>Public /verify ↗</strong></a> ·
  <a href="docs/JUDGES.md"><strong>Judge guide</strong></a>
</p>

<p align="center">
  <a href="https://youtu.be/5_vSMubCDo8"><img src="docs/video-cover.jpg" width="840" alt="Watch the Carly demo (2:00)" /></a>
</p>

---

## Problem & 4-step flow

My neighbour paid upfront for sneakers on Instagram and received a different pair; I paid upfront for a T-shirt in the wrong size and had to give it away. Upfront transfers leave DM buyers unprotected, while Cash on Delivery bleeds Lagos sellers `₦3,000–₦6,000` per ghosted rider trip ([FTC](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020), [NIBSS Lagos 63.43%](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/), [`docs/DEMAND.md`](docs/DEMAND.md)).

1. **Seller creates a link** in WhatsApp/IG DM, sets dispatch cost (deposit strictly bounded to `min(dispatch cost, 20%)`, optional `10%` lower cap, refundable until dispatch), signs with their persistent P-256 `sellerId`, and optionally sets an immutable `ckt1...` auto-forward address.
2. **Buyer locks payment** after seeing the exact deposit and `sellerId`. Their browser generates a private QR + 80-bit order-bound code (`S₂ = sha256("carly-v2:" + orderId + ":" + code)`) and sends only `H₂ = sha256(S₂)` to Carly.
3. **Doorstep handover:** The rider opens a scoped 360px rider link (cannot cancel or withdraw). Only after live Fiber verification and settlement does the screen show **`SAFE TO HAND OVER`**.
4. **Refunds & payouts:** Cancelled or unrevealed orders auto-refund (`0%` fee; 60s expiry sweeper) while the seller keeps the settled dispatch deposit. Settled goods pay `0.5%` fee and auto-forward on L1 if configured, otherwise wait for seller withdrawal.

---

## Who holds the money & Real vs. Mocked

| Component | Status | Honest Boundary |
| :--- | :---: | :--- |
| **Locked buyer funds (pre-settle)** | **REAL (Testnet)** | Held by Fiber's hashlock (`H₂`). Neither Carly nor the seller can settle without `S₂`; auto-refunds at `window + 4h`. |
| **Settled seller funds (post-settle)** | **REAL (Testnet, custodial)** | Auto-forwarded on CKB Testnet L1 if an immutable address was set; otherwise held on Carly Hub until withdrawn from a prefunded testnet float. Non-custodial path: `v0.11+` trampoline/LSP ([`fixtures/spike_v011.json`](fixtures/spike_v011.json)). |
| **Buyer wallet** | **REAL + DEMO FALLBACK** | Default first order uses a **disclosed hosted demo buyer node** (1-tap lock); 1-tap switch to lazy-loaded **Own browser WASM node** (`52 KB` initial gzip JS; WASM loads on demand). |
| **Disputes & arbitration** | **PROTOCOL ONLY** | Carly is not an arbitrator. Goods stay safe if the rider waits for `SAFE TO HAND OVER`; buyer worst-case loss is the declared dispatch cost ([`docs/DISPUTES.md`](docs/DISPUTES.md)). |
| **NGN pricing / Mainnet / Fiat** | **ILLUSTRATIVE / NOT BUILT** | NGN shown as illustrative reference only (10m cache, explicit fallback). No mainnet, no Naira off-ramp. |

---

## Why Fiber & verified results (`facts.json`)

Fiber hold invoices lock funds in-flight so wrong codes fail inside `fnn` (`-32000 Hash mismatch`). We cap `tlc_expiry_limit = window + 4h` so holds don't pad to 11+ days, and filed **5 upstream issues** on `nervosnetwork/fiber` ([#1872](https://github.com/nervosnetwork/fiber/issues/1872)–[#1876](https://github.com/nervosnetwork/fiber/issues/1876)).

- **300/300** live browser-WASM holds on Railway Hub (`150` settle / `150` cancel, [`railway_public_hub_300.json`](fixtures/railway_public_hub_300.json)).
- **30/30** capped 1-hop TLC auto-expiries under `400 min` ([`one_hop_capped_expire_30.json`](fixtures/pillar3/one_hop_capped_expire_30.json)).
- **Live `test TUSD` (xUDT) + 0.5% fee L1 payout:** `49.775 test TUSD` on CKB Testnet ([`0xfdc74705…33500b72`](https://pudge.explorer.nervos.org/transaction/0xfdc747056f0387bdcee778f173df68fe72ae7b1ea83cb6f5925d404333500b72)).
- **9/9** failure-state matrix (`5` real local `fnn`, `4` fault-injected, [`failure_matrix.json`](fixtures/failure_matrix.json)) · **0** serious/critical a11y violations at 375px ([`a11y_report.json`](fixtures/a11y_report.json)) · **31/31** automated tests (`npm test`).

---

## Business model (`[ASSUMPTION]`, fee untested)

Two streams: (1) **`0.5%` fee** on settled goods (live on testnet; minimum floor not built), and (2) **paid verified-seller tier** on `/verify` (not built). **We charge `0%` on forfeited deposits** — Carly must never earn more when deliveries fail. At `40` orders/mo, `₦50,000` AOV, `₦4,000` dispatch, and `20%` COD failure proxy, Carly breaks even at **`5.88%`** failure rate before off-ramp spreads. Run `node scripts/unit-economics.mjs` to test your own numbers ([`docs/UNIT_ECONOMICS.md`](docs/UNIT_ECONOMICS.md), [`docs/COMPETITORS.md`](docs/COMPETITORS.md)).

---

## Run locally

```bash
git clone https://github.com/Non19614/carly.git && cd carly && npm ci
bash scripts/run-local-fnn.sh --check
npm run lint && npm test && npm run check-claims && npm run build && npm start
```

---

## Team, Roadmap (not built) & AI Disclosure

- **Team:** **Emmanuel Olagbemisoye (Odun)** (Developer, Lagos) · **Ajose Joshua** (PM) · **Echo** (PM, Guangzhou).
- **Outside testing:** 2 Ikeja, Lagos gadget vendors (**BurnaGadget** & **Gizmo Stores**), 5 Discord testers, 1 friend ([`docs/OUTSIDE_TESTERS.md`](docs/OUTSIDE_TESTERS.md)).
- **Roadmap (not built):** 10-vendor Lagos pilot · timed release window & rider attestation · minimum fee floor & verified-seller tier · licensed Naira off-ramp · production `fnn v0.11+` direct seller settlement/LSP ([`docs/ROADMAP.md`](docs/ROADMAP.md)).
- **AI disclosure:** Used Antigravity / Gemini for scaffolding, hardening, tests, and doc audits; every protocol invariant and on-chain tx was verified directly on live `fnn v0.10.1` and CKB Testnet.
- **Docs:** [`JUDGES.md`](docs/JUDGES.md) · [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`DISPUTES.md`](docs/DISPUTES.md) · [`THREATS.md`](docs/THREATS.md) · [`API.md`](docs/API.md) · [`CAPACITY.md`](docs/CAPACITY.md) · [`GTM.md`](docs/GTM.md) · [`LIMITS.md`](docs/LIMITS.md)
