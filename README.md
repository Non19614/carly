<a id="top"></a>

<h1 align="center">Carly</h1>

<p align="center">
  <strong>Your money waits until your parcel arrives.</strong><br>
  Pay a seller you have never met in Instagram or WhatsApp DMs. Your payment stays locked on CKB Fiber until you inspect the parcel and hand over your release code, or it refunds automatically.
</p>

<p align="center">
  <a href="https://github.com/Non19614/carly/actions/workflows/ci.yml">
    <img src="https://github.com/Non19614/carly/actions/workflows/ci.yml/badge.svg" alt="CI">
  </a>
</p>

<p align="center">
  <a href="https://youtu.be/5_vSMubCDo8"><strong>Demo video (2:00) ↗</strong></a>
  &nbsp; · &nbsp;
  <a href="https://carly-five.vercel.app"><strong>Live app ↗</strong></a>
  &nbsp; · &nbsp;
  <a href="https://carly-five.vercel.app/#/selftest"><strong>Run [SELF-TEST] ↗</strong></a>
  &nbsp; · &nbsp;
  <a href="https://carly-five.vercel.app/#/verify"><strong>Public /verify ↗</strong></a>
  &nbsp; · &nbsp;
  <a href="#run-it-yourself">Run locally</a>
</p>

<p align="center">
  <sub>CKB FIBER v0.10.1 &nbsp; / &nbsp; FIBER-JS WASM &nbsp; / &nbsp; HOLD INVOICES &nbsp; / &nbsp; XUDT STABLECOIN &nbsp; / &nbsp; L1 ANCHOR</sub>
</p>

<a id="demo-video"></a>
<p align="center">
  <a href="https://youtu.be/5_vSMubCDo8"><img src="docs/video-cover.jpg" width="880" alt="Watch the Carly demo (2:00)" /></a>
  <br />
  <sub><a href="https://youtu.be/5_vSMubCDo8">▶ Watch demo (2:00)</a></sub>
</p>

---

## How a sale works

Lagos riders already carry paper waybills, so Carly uses a dispatch slip with a tear-off stub.

1. **Seller sends a link** in WhatsApp or Instagram DM, sets their dispatch cost (deposit defaults to `min(dispatch cost, 20% of order)`, refundable until dispatch), and optionally sets a `ckt1...` payout address.
2. **Buyer locks payment** in one tap after seeing the deposit rule (*kept by the seller to cover the rider if the parcel is rejected*). Their browser creates a private QR + 80-bit release code (`H₂ = sha256(S₂)`).
3. **Rider delivers the parcel.** The buyer inspects it before handover and lets the rider scan the QR. The seller/rider view verifies `sha256(code) == H₂` locally and live Fiber state (`/api/orders/:id/verify-handover`), settles on Fiber, and shows **`Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL.`**
4. **If the parcel never arrives or is rejected**, the buyer keeps the code private: the seller keeps the dispatch deposit (covering rider costs) and the goods hold cancels or auto-refunds at expiry (`0%` fee). Settled funds are **forwarded at settlement if you set an address, otherwise held until withdrawn**.

---

## The problem, market & acquisition

My neighbour paid upfront for sneakers on Instagram and received a completely different pair; I paid upfront for a T-shirt in the wrong size and had to give it away. Once you pay first in DMs, you have no leverage. Public data confirms the same pattern: US social-ad shopping scams are #1 (**>40%** of social-scam victims, **\$95M+** reported losses — [FTC](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020)); UK purchase scams are **68%** Meta-originated ([Lloyds 2023](https://www.lloydsbankinggroup.com/media/press-releases/2023/lloyds-banking-group-2023/two-thirds-of-all-online-shopping-scams-now-start-on-facebook-and-instagram.html)); Nigeria's NIBSS logged **67,518** digital payment fraud cases (**₦25.85B**, Lagos **63.43%** — [NIBSS](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/)).

**Target audience & market size:** Carly targets **Lagos Instagram & WhatsApp vendors** (₦20k–₦250k orders with same-day riders) starting with crypto-ready buyers (`\$59B` Nigeria crypto inflows — [IMF](https://www.imf.org/en/news/articles/2026/06/16/stablecoins-in-nigeria)), before expanding to COD-heavy markets like Indonesia ([`docs/DEMAND.md`](docs/DEMAND.md)). Nigeria's social commerce market was estimated at about **US\$2.05B** in 2025 by [PayNXT360](https://www.marketresearch.com/PayNXT360-v4075/Nigeria-Social-Commerce-Intelligence-Future-41108885) (a market-research estimate, not official data). That number is a ceiling for all social sellers across Nigeria, not my addressable market — I do not have a sourced count of Lagos vendors or stablecoin buyers yet, and the closed pilot is how I will measure it. Today Carly is **CKB Testnet only**; the first mainnet pilot depends on Fiber mainnet, a liquid mainnet stable asset, and a third-party crypto-to-Naira off-ramp API, **none of which are live yet**.

### How users find Carly (Acquisition strategy)

- **DM link loop:** Every seller sends a "Pay Safely with Carly" link inside existing Instagram and WhatsApp DMs, so buyers open the dispatch slip without installing an app.
- **Public `/verify` link in vendor bios:** Sellers link their tamper-evident Carly `/verify` completion log in their Instagram bio or WhatsApp Business catalog as proof of delivered orders.
- **Dispatch-rider partnerships:** Working with Lagos same-day riders who already carry paper waybills and verify QR codes at doorstep handover.
- **Closed Lagos vendor pilot:** Onboarding 10 to 20 Lagos Instagram and WhatsApp vendors who already accept crypto and use same-day dispatch riders.

### Business model

**0% fee** on cancelled/expired orders and dispatch deposits; **0.5% fee** on settled goods only (live on testnet now). `[ASSUMPTION]` Lagos social-commerce vendors lose thousands of naira monthly to ghost COD orders: on an illustrative **40 orders/month × ₦50,000** with **₦4,000** dispatch (`[ASSUMPTION]`) and a **20% India COD return proxy**, plain COD loses **₦32,000/month** in wasted rider fees, whereas Carly's 0.5% fee on 32 settled orders is **₦8,000/month before off-ramp costs** (vs. [Paystack's](https://support.paystack.com/en/articles/2130306) 1.5% + ₦100 = **₦27,200/month**, **before off-ramp costs**, without delivery-gated escrow; full breakdown in [`docs/GTM.md`](docs/GTM.md)).

---

## Why Fiber & architecture

A Fiber hold invoice locks the buyer's funds in-flight without giving them to the seller or Carly — neither can settle without the buyer's secret `S₂` (wrong codes fail inside `fnn` with `-32000 Hash mismatch`).

```mermaid
flowchart LR
    B["Buyer Browser<br/>fiber-js WASM + local S2"] -->|"WSS 1-hop hold (capped TLC)"| H["Carly Hub<br/>fnn v0.10.1"]
    B -->|"HTTPS: H2 only"| A["Carly API +<br/>SHA-256 Log + Auto-Forward"]
    A -->|"Private RPC + Bearer"| H
    A -->|"Anchor + L1 Payout"| L1["CKB Testnet L1"]
    S["Seller Browser<br/>local sha256(code)==H2"] -->|"HTTPS: S2 on settle"| A
```

### How Fiber is used

| Feature | What Carly does | File |
| :--- | :--- | :--- |
| **Hold invoices (`payment_hash` only)** | Mints `sha256` hold invoices for goods (`H₂`) and dispatch deposit (`H₁`) without knowing `S`. | [`packages/escrow-core/fiber-client.mjs`](packages/escrow-core/fiber-client.mjs) |
| **Capped `tlc_expiry_limit`** | Passes `deliveryWindowMs + 14,400,000 ms` on every `send_payment` so holds don't pad to 11+ days. | [`packages/escrow-core/escrow-service.mjs`](packages/escrow-core/escrow-service.mjs) |
| **Browser WASM light node** | Runs `@nervosnetwork/fiber-js@0.10.1` in a COOP/COEP tab with IndexedDB persistence and Passkeys. | [`web/main.js`](web/main.js) |
| **Two-stage settle & cancel** | Settles `H₁` on dispatch (`S₁`), `H₂` at handover (`S₂`), or cancels off-chain (`cancel_invoice`). | [`packages/escrow-core/escrow-service.mjs`](packages/escrow-core/escrow-service.mjs) |
| **xUDT stablecoin (`test TUSD`, live)** | Routes official CKB Testnet xUDT hold invoices on the `[PUBLIC]` Railway Hub (`5,000 test TUSD` channel); rejects wrong asset. | [`packages/escrow-core/constants.mjs`](packages/escrow-core/constants.mjs) |
| **CKB L1 anchor, auto-forward & reconciliation** | Commits log head to CKB L1 `outputData`, auto-forwards or withdraws CKB & `test TUSD` on L1 (idempotent, capped, fallback to hosted balance), and reconciles liabilities (`/api/reconciliation`). | [`packages/escrow-core/payout-service.mjs`](packages/escrow-core/payout-service.mjs), [`packages/escrow-core/reconciliation.mjs`](packages/escrow-core/reconciliation.mjs) |

---

## Four headline results (CKB Testnet)

Full benchmark tables, Wilson 95% CIs, on-chain tx links, and all 7 attack passes live in **[`docs/EVIDENCE.md`](docs/EVIDENCE.md)** and [`docs/LIMITS.md`](docs/LIMITS.md).

1. **`[PUBLIC]` Public Railway Hub holds:** **300/300** (`100.0%`, CI `[98.74%, 100%]`) browser-WASM holds settled (`150/150`, lock p50 `50 ms`) or cancelled (`150/150`, cancel p50 `472 ms`) over public WSS ([`railway_public_hub_300.json`](fixtures/railway_public_hub_300.json)).
2. **`[LOCAL]` Capped 1-hop TLC auto-expiry:** **30/30** (`100.0%`, CI `[88.65%, 100%]`) unrevealed holds auto-refunded (`ExpiryTooSoon`, no force-close) under the `400 min` cap at `262.7 min` on host wakeup ([`one_hop_capped_expire_30.json`](fixtures/pillar3/one_hop_capped_expire_30.json)).
3. **`[PUBLIC]` Live `test TUSD` (xUDT) + 0.5% fee L1 payout:** **6/6** live public xUDT checks + committed on-chain withdrawal (`0.225` fee on `45` goods → `49.775 test TUSD`, tx [`0xfdc74705…33500b72`](https://pudge.explorer.nervos.org/transaction/0xfdc747056f0387bdcee778f173df68fe72ae7b1ea83cb6f5925d404333500b72), [`railway_public_tusd_payout_live.json`](fixtures/railway_public_tusd_payout_live.json)).
4. **`[PUBLIC]` Independent 3-role E2E & CI invariant suite:** **6/6** isolated Seller/Buyer/Rider scenarios with `0` reconciliation anomalies ([`phase2_independent_e2e.json`](fixtures/phase2_independent_e2e.json)) + automated lint, unit, and invariant tests passing in CI (`npm run lint && npm test`).

### Real vs. demo

| Component | Status | How it works today |
| :--- | :--- | :--- |
| **Escrow lock, local check, wrong-code reject, settle, cancel** | **REAL (CKB Testnet)** | Live `fnn v0.10.1` hold invoices + `@nervosnetwork/fiber-js@0.10.1` WASM. |
| **Default first-order buyer wallet** | **DEMO FALLBACK (switchable)** | Hosted testnet buyer node for instant clicks; one tap starts the buyer's own browser channel in the background and auto-switches when ready. |
| **Seller settled funds & L1 payout** | **AUTO-FORWARD OR HOSTED UNTIL WITHDRAWN** | Buyer locked funds are held by Fiber's hashlock. Settled seller funds (minus `0.5%` goods fee, `0%` on deposits) are **forwarded at settlement if you set an address, otherwise held until withdrawn** from a throwaway testnet float `[DISCLOSED]` — live for both `test CKB` (min 61 CKB) and `test TUSD` (xUDT). |
| **Fiat / Naira conversion & real vendors** | **NONE / NOT LIVE** | Testnet CKB and `test TUSD` have no fiat value; no real Naira bank payout or Lagos vendor yet (`5` Discord testers + `1` friend walkthrough in [`docs/OUTSIDE_TESTERS.md`](docs/OUTSIDE_TESTERS.md)). |

---

## Verify it yourself

Everything below works logged out on the live deployment:

| Check | Live URL | What it proves |
| :--- | :--- | :--- |
| **Live `[SELF-TEST]` (10 cycles)** | [carly-five.vercel.app/#/selftest ↗](https://carly-five.vercel.app/#/selftest) | Runs 5 settle + 5 cancel cycles on the `[PUBLIC]` hub (benchmark-tagged, 1 run/IP/10m + global cap) |
| **Live `/api/stats` & `/api/health`** | [api/stats ↗](https://app-production-cad57e53.up.railway.app/api/stats) · [api/health ↗](https://app-production-cad57e53.up.railway.app/api/health) | Product vs. benchmark separation, daily Railway credit & hub uptime line |
| **Public `/verify` tamper test** | [carly-five.vercel.app/#/verify ↗](https://carly-five.vercel.app/#/verify) | Recomputes SHA-256 chain + CKB L1 anchor in your browser; **Tamper Test** breaks both |
| **Interactive buyer & seller slip** | [carly-five.vercel.app ↗](https://carly-five.vercel.app) → **Try a test order** | Lock a slip, test wrong code (`Hash mismatch`), settle with `S₂`, and auto-forward or withdraw on L1 |

---

## What I learned & upstream issues

The biggest surprise was `fnn v0.10.1` default `tlc_expiry_limit` padding (160-min holds stretched to 38–139 hours until explicitly capped to `deliveryWindowMs + 4h`). I filed and verified **5 open upstream issues under `Non19614` on `nervosnetwork/fiber`**: [#1872](https://github.com/nervosnetwork/fiber/issues/1872), [#1873](https://github.com/nervosnetwork/fiber/issues/1873), [#1874](https://github.com/nervosnetwork/fiber/issues/1874), [#1875](https://github.com/nervosnetwork/fiber/issues/1875), and [#1876](https://github.com/nervosnetwork/fiber/issues/1876) ([`docs/GITHUB_ISSUES.md`](docs/GITHUB_ISSUES.md)).

---

## Run it yourself

```bash
# Option A — Real local fnn v0.10.1 node (fresh checkout)
git clone https://github.com/Non19614/carly.git && cd carly && npm ci
bash scripts/run-local-fnn.sh --check   # verifies local fnn hubOnline: true
bash scripts/run-local-fnn.sh           # runs local fnn + Carly on http://localhost:4100

# Option B — Lint, invariant suite & [REPLAY MODE] fallback (no fnn required)
npm ci && npm run lint && npm test && npm run build && npm start
```

---

## Team, Roadmap & AI Disclosure

- **Team:** **Emmanuel Olagbemisoye (Odun)** — Software Developer (Lagos, Nigeria) · **Ajose Joshua** — Project Manager · **Echo** — Product Manager (Guangzhou, China).
- **Next (not built):** Closed 10–20 Lagos vendor pilot → licensed third-party crypto-to-NGN off-ramp API → Fiber `v0.11` trampoline routing/LSP → embeddable bio widget ([`docs/ROADMAP.md`](docs/ROADMAP.md)).
- **Provenance & AI allowance:** I studied `capybara` and `draw` for layout rhythm only (`0` reused files across all Carly source files). Per the *Show Me the Use Case* hackathon rules (up to \$20 AI tooling allowance), I used Antigravity / Gemini for scaffolding, test harnesses, hardening, and doc audits, and verified every protocol behavior, L1 transaction, and attack pass live on `fnn v0.10.1` and CKB Testnet.
- **Full evidence & deeper docs:** [`docs/EVIDENCE.md`](docs/EVIDENCE.md) · [`docs/INVARIANTS.md`](docs/INVARIANTS.md) · [`docs/LIMITS.md`](docs/LIMITS.md) · [`docs/THREATS.md`](docs/THREATS.md) · [`docs/SUBMISSION.md`](docs/SUBMISSION.md) · [`docs/JUDGES.md`](docs/JUDGES.md)
