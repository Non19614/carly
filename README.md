<a id="top"></a>

<h1 align="center">Carly</h1>

<p align="center">
  <strong>Your money waits until your parcel arrives.</strong><br>
  Pay a seller you have never met in Instagram or WhatsApp DMs. Your money stays locked until you inspect the parcel and hand over your release code, or it refunds automatically.
</p>

<p align="center">
  <a href="https://github.com/Non19614/carly/actions/workflows/ci.yml">
    <img src="https://github.com/Non19614/carly/actions/workflows/ci.yml/badge.svg" alt="CI">
  </a>
</p>

<p align="center">
  <a href="https://carly-five.vercel.app"><strong>Live app ↗</strong></a>
  &nbsp; · &nbsp;
  <a href="https://carly-five.vercel.app/#/verify"><strong>Public /verify ↗</strong></a>
  &nbsp; · &nbsp;
  <a href="https://carly-five.vercel.app/#/how-it-works"><strong>Judges dashboard ↗</strong></a>
  &nbsp; · &nbsp;
  <a href="#run-it-yourself">Run it locally</a>
</p>

<p align="center">
  <sub>CKB FIBER v0.10.1 &nbsp; / &nbsp; FIBER-JS WASM &nbsp; / &nbsp; HOLD INVOICES &nbsp; / &nbsp; XUDT STABLECOIN &nbsp; / &nbsp; L1 ANCHOR</sub>
</p>

<p align="center">
  <img src="docs/screenshots/buyer-checkout.png" alt="Carly buyer dispatch slip locked with QR code and 80-bit release stub" width="760">
</p>

---

## How a sale works

Lagos riders already carry paper waybills, so Carly uses a dispatch slip with a tear-off stub.

1. **Seller sends a link** in WhatsApp or Instagram DM and enters their dispatch cost. The deposit defaults to `min(dispatch cost, 20% of order)` and is refundable until dispatch.
2. **Buyer locks payment** in one tap. Their browser creates a private QR code and 80-bit release stub, with encrypted backup, a show-again screen, and send-to-myself on WhatsApp. Status moves through **Locked → Dispatched → Released / Refunded / Expired**.
3. **Rider delivers the parcel.** The buyer inspects it and lets the rider scan the QR. The seller/rider screen checks `sha256(code) == H₂` locally and verifies live Fiber payment state (`/api/orders/:id/verify-handover`) — rejecting invalid, cancelled, or expired holds without authorizing handover. One tap settles on Fiber and displays **`Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL.`** (`RELEASED`).
4. **If the parcel never arrives**, the seller can cancel for an instant refund (`REFUNDED`), or the slip auto-refunds at expiry (`EXPIRED`). One-tap `wa.me` buttons share locked, dispatched, and released updates without push notifications.

---

## Try it in 10 seconds

Everything below works logged out on the live CKB Testnet deployment.

| What to try | Link or command | Time |
| :--- | :--- | :---: |
| Buyer path: lock a test slip and get a QR + delivery code | [Open live app ↗](https://carly-five.vercel.app) → **Try a test order** | 10 s |
| Stablecoin path (`test TUSD` xUDT): create, lock & settle or cancel | [Create a link ↗](https://carly-five.vercel.app/#/create) → select **test TUSD (xUDT)** → **Open buyer slip →** → Lock | 20 s |
| Seller local check + wrong-code proof on Fiber (`Hash mismatch`) | Open **Seller view →** → enter fake code or **Judge proof** | 15 s |
| Public `/verify` tamper test: break the SHA-256 chain & L1 anchor | [Open /verify ↗](https://carly-five.vercel.app/#/verify) → **Tamper Test** | 15 s |
| Run with a real local `fnn v0.10.1` node from a fresh checkout | `bash scripts/run-local-fnn.sh --check` | 20 s |

<details>
<summary><strong>All 6 live UI captures (homepage, locked, released, void, seller, /verify)</strong></summary>

![Carly animated Lagos dispatch hero](docs/screenshots/hero-landing.png)
![Carly buyer slip stamped RELEASED with detached stub](docs/screenshots/buyer-released.png)
![Carly buyer slip stamped VOID with amount returned](docs/screenshots/buyer-void.png)
![Carly seller handover slip rejecting wrong code with Hash mismatch](docs/screenshots/seller-handover.png)
![Carly public verification log with hash chain and CKB anchor](docs/screenshots/verify-chain.png)

</details>

---

## The problem

My neighbour bought a pair of sneakers from an Instagram page. When they were delivered, they looked very different from what he saw online. He reached out to the vendor and the seller just said nothing could be done and he should manage it.

It happened to me too. I saw an ad for a T-shirt and paid upfront. The seller told me it was my size, but it wasn't. In the end I just gave the T-shirt away because it was useless to me.

Neither of us was scammed in the "seller ran away" way. We paid first, and after that we had no power. The seller already had the money, so there was no reason to help us.

The same lack of buyer power shows up as both plain disputes over wrong items and outright non-delivery scams. Public data shows the same pattern across markets:

- **US:** Online shopping scams were the #1 social-media scam category in 2025. Over **40%** of victims ordered after a social ad, with **\$95M+** in reported losses ([FTC](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020)).
- **UK:** Lloyds Bank claims data shows **68%** of purchase scams started on Facebook and Instagram in 2023 ([Lloyds 2023](https://www.lloydsbankinggroup.com/media/press-releases/2023/lloyds-banking-group-2023/two-thirds-of-all-online-shopping-scams-now-start-on-facebook-and-instagram.html)).
- **Nigeria (beachhead):** NIBSS logged **67,518** cases across **all digital payment fraud** (not social commerce alone), totalling **₦25.85B** in 2025, with **Lagos at 63.43%** ([NIBSS](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/)).
- **Indonesia (second market):** BPS *Statistik E-Commerce 2022* reports **Cash on Delivery (COD)** as the most frequently used payment method among **surveyed e-commerce businesses (`n = 15,677`)** ([BPS 2022](https://www.bps.go.id/id/publication/2022/12/19/d215899e13b89e516caa7a44/statistik-e-commerce-2022.html)). The US Commercial Service forecasts Indonesia's social commerce GMV at **USD 22B by 2028** ([trade.gov](https://www.trade.gov/country-commercial-guides/indonesia-ecommerce)). MicroSave Consulting (Sep 2025) documents off-platform chat sales, manual transfer checks, and trust friction ([MicroSave 2025](https://www.microsave.net/2025/09/11/the-landscape-and-financial-access-of-social-commerce-sellers-in-indonesia/)). No primary Indonesian COD failure-rate figure exists in BPS data, so I do not cite blog estimates.

---

## Who it is for

Carly is built for Lagos Instagram and WhatsApp vendors who sell goods in the 20,000 to 250,000 naira range using same-day dispatch riders. I am starting with Lagos as the initial case study before expanding to other COD-heavy social-commerce markets. On the buyer side, the first pilot starts with customers who already hold dollar stablecoins (USDT/USDC) and already pay Lagos gadget vendors in crypto, rather than asking everyday buyers to hold volatile CKB. The IMF's *Stablecoins in Nigeria* page reports about **\$59B** in crypto-asset inflows from July 2023 to June 2024, and about **60%** of sub-Saharan Africa's stablecoin inflows since 2019 ([IMF](https://www.imf.org/en/news/articles/2026/06/16/stablecoins-in-nigeria)).

**Market size:** Nigeria's social commerce market was estimated at about US\$2.05B in 2025 by [PayNXT360](https://www.marketresearch.com/PayNXT360-v4075/Nigeria-Social-Commerce-Intelligence-Future-41108885) (a market-research estimate, not official data). That number is a ceiling for all social sellers across Nigeria, not my addressable market. I do not have a sourced count of Lagos vendors or stablecoin buyers yet — the closed pilot is how I will measure it.

Today Carly is **CKB Testnet only**. Mainnet is not live, and the first pilot depends on Fiber mainnet, a liquid mainnet stable asset, and a third-party crypto-to-Naira off-ramp API (Carly does not hold Naira or apply for a payment license), **none of which are live yet**.

---

## How users find Carly

- **DM link loop:** Every seller sends a "Pay Safely with Carly" link inside existing Instagram and WhatsApp DMs, so buyers see the slip without installing an app.
- **Public `/verify` link in vendor bios:** Sellers can link their public Carly `/verify` completion log in their Instagram bio or WhatsApp Business catalog.
- **Dispatch-rider partnerships:** Working with Lagos same-day riders who already carry paper waybills and handle doorstep handovers.
- **Closed Lagos vendor pilot:** I am looking for 10 to 20 Lagos Instagram and WhatsApp vendors who already accept crypto and use dispatch riders.

---

## How Carly makes money

Lagos social-commerce vendors lose thousands of naira every month to ghost cash-on-delivery orders, while buyers hesitate to transfer money upfront to strangers. Carly turns that trust gap into a simple pay-on-success model: buyers lock payment for free, sellers protect their rider costs with a refundable dispatch deposit, and Carly takes **0.5%** only when a parcel is actually delivered. Because Fiber settles off-chain at near-zero cost, Carly charges nothing on cancelled or expired orders — keeping fees far below local card gateways while giving both sides delivery-gated protection.

- **0% fee** on cancelled or expired orders, and **0% fee** on dispatch deposits.
- **0.5% fee** on settled goods only, paid by the seller (**live on testnet now** — enforced in `escrow-service.mjs` and `payout-service.mjs`, logged in `/verify`, and verified live on `test TUSD` at `0.225 test TUSD` on `45 test TUSD` goods in [`railway_public_tusd_payout_live.json`](fixtures/railway_public_tusd_payout_live.json)).
- *Worked vendor illustration (not live mainnet data; full breakdown in [`docs/GTM.md`](docs/GTM.md)):* Assume one vendor ships **40 orders/month** at **₦50,000** average (`₦2,000,000` GMV, `[ASSUMPTION]`) with a **₦4,000** Lagos dispatch fee (`[ASSUMPTION]`). Using the **20% India COD return benchmark as a proxy** ([`docs/DEMAND.md`](docs/DEMAND.md)), plain cash-on-delivery loses **₦32,000/month** in wasted rider fees (`8 × ₦4,000`). Assuming the dispatch deposit covers rider costs on failed orders, at Carly's **0.5%** fee on 32 settled orders (`₦1,600,000`), the vendor pays **₦8,000/month** (`₦0` on cancelled orders), **before off-ramp costs (converting stablecoin to naira), which are not yet known**. For reference: [Paystack's published Nigeria local pricing](https://support.paystack.com/en/articles/2130306) is **1.5% + ₦100** per transaction (capped at ₦2,000; ₦100 waived under ₦2,500) — **₦27,200/month** across 32 × ₦50,000 orders (`32 × ₦850`), without delivery-gated escrow. Custodial escrow platforms are omitted from a direct comparison here (`2.5%–5.0%` category range is an `[ASSUMPTION]`, not a single published Nigerian schedule).

---

## Why Fiber & architecture

With a hold invoice, the money leaves the buyer but doesn't reach the seller yet. It sits locked, and only the buyer holds the code that releases it.

So the buyer inspects the parcel first. If it's the right shoe or the right size, they give the rider the code and the seller gets paid. If it isn't, they don't give the code, and the money goes back to them. The buyer has the power at the exact moment I didn't have it.

Fiber matters here because the lock is enforced by the payment itself. Carly and the seller can't release the money without the buyer's code. I tested this: a wrong code is rejected with `Hash mismatch`.

```mermaid
flowchart LR
    B["Buyer Browser<br/>fiber-js WASM + local S2"] -->|"WSS 1-hop hold (capped TLC)"| H["Carly Hub<br/>fnn v0.10.1"]
    B -->|"HTTPS: H2 only"| A["Carly API +<br/>SHA-256 Event Log"]
    A -->|"Private RPC + Bearer"| H
    A -->|"Periodic anchor tx"| L1["CKB Testnet L1<br/>get_transaction"]
    S["Seller Browser<br/>local sha256(code)==H2"] -->|"HTTPS: S2 on settle"| A
    A -.->|"If Hub offline"| R["Replay Fallback<br/>#/replay fixtures"]
```

*Text fallback:* Buyer Browser (`@nervosnetwork/fiber-js` WASM, holding `S₂` locally) sends only `H₂ = sha256(S₂)` to the Carly API and locks funds over WSS to the Carly Hub (`fnn v0.10.1`) with a capped `tlc_expiry_limit`. The Carly API talks to Hub `fnn` over private RPC, writes every transition to a SHA-256 hash-chained event log, and periodically anchors the log head to CKB Testnet L1 (`outputData`). At handover, Seller Browser verifies `sha256(code) == H₂` locally before calling settle. If the Hub is unreachable, the app switches to `[REPLAY MODE]` at `#/replay`.

### How Fiber is used

| Feature | What Carly does | File |
| :--- | :--- | :--- |
| **Hold invoices (`payment_hash` only)** | Mints `sha256` hold invoices for goods (`H₂`) and dispatch deposit (`H₁`) without knowing `S`. | [`packages/escrow-core/fiber-client.mjs`](packages/escrow-core/fiber-client.mjs) |
| **Capped `tlc_expiry_limit`** | Passes `deliveryWindowMs + 14,400,000 ms` on every `send_payment` so holds don't pad to 11+ days. | [`packages/escrow-core/escrow-service.mjs`](packages/escrow-core/escrow-service.mjs) |
| **Browser WASM light node** | Runs `@nervosnetwork/fiber-js@0.10.1` in a COOP/COEP tab with IndexedDB persistence and Passkeys. | [`web/main.js`](web/main.js) |
| **Two-stage settle & cancel** | Settles `H₁` on dispatch (`S₁`), `H₂` at handover (`S₂`), or cancels off-chain (`cancel_invoice`). | [`packages/escrow-core/escrow-service.mjs`](packages/escrow-core/escrow-service.mjs) |
| **xUDT stablecoin (`test TUSD`, live)** | Routes official CKB Testnet xUDT hold invoices on the public Railway Hub (`5,000 test TUSD` channel); rejects wrong asset. | [`packages/escrow-core/constants.mjs`](packages/escrow-core/constants.mjs) |
| **CKB L1 anchor, payout & reconciliation** | Commits log head to CKB Testnet `outputData`, sends idempotent CKB & `test TUSD` L1 withdrawals, and reconciles liabilities vs. float reserves (`/api/reconciliation`). | [`packages/escrow-core/payout-service.mjs`](packages/escrow-core/payout-service.mjs), [`packages/escrow-core/reconciliation.mjs`](packages/escrow-core/reconciliation.mjs) |

**Depends on:** Railway hub (`fnn v0.10.1` + API volume), Vercel (COOP/COEP frontend), CKB Testnet faucet (`faucet-api.nervos.org`), and CKB Testnet RPC (`testnet.ckbapp.dev`).

### Long-term record

- **Exists today:** This app's append-only SHA-256 event log (`data/verify-log.json`), anchored to CKB Testnet L1 (`CARLY-ANCHOR-V1|<seq>|<headHash>`) and verified in-browser at [`#/verify`](https://carly-five.vercel.app/#/verify).
- **Does not exist:** Portable per-seller reputation across other apps is **NOT BUILT**. There is no arbitration by design (expiry, neutral record, and statements only).

### How dishonest buyers & rejected deliveries are handled

- **Buyer inspects the parcel and refuses to share the delivery code:** Open-box inspection happens *in the rider's presence before physical handover*. The rider does not leave the parcel until live Fiber settlement confirms `Paid` and displays **`Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL.`**
- **Buyer rejects a wrong, fake, or damaged item:** The buyer keeps the delivery code private, and the rider returns the parcel to the seller. The seller keeps the **dispatch deposit** (covering rider costs; full 6-scenario fairness analysis in [`docs/DISCOVERY.md`](docs/DISCOVERY.md)), and the goods hold cancels or auto-refunds back to the buyer (`0%` fee).
- **Post-handover dispute:** Carly has no third-party arbitration by design. Both buyer and seller can attach timestamped neutral statements in the UI, anchored in the SHA-256 event log on CKB L1 as tamper-evident proof.

---

## What I built & measured

I built Carly, a Pay-Safely link that a seller sends in a DM. The demo default is **100 test CKB** with a **10 test CKB** dispatch deposit, and sellers can also price orders in **`test TUSD`** (xUDT stablecoin). The buyer locks payment, gets a QR code and delivery code, and hands it to the rider only after inspecting the parcel. It runs live on CKB Testnet with a real Fiber node inside the buyer's browser. On settlement, Carly deducts its **0.5% fee on goods** (`0%` on dispatch deposits and cancelled orders), and the seller can withdraw the net **test CKB** (min **61 CKB**) or **test TUSD (xUDT)** directly to their own external `ckt1...` wallet or a demo address.

What still doesn't work, in plain words:

- There is no Naira conversion or bank cash-out. Testnet CKB and `test TUSD` have no fiat value, and no real money reaches a bank account.
- It's testnet only. I haven't run real money through it.
- Buyer locked funds are non-custodial. After a sale, the seller's settled balance sits on my hub until withdrawn on L1 from a testnet float (supported for both `test CKB` and `test TUSD`).
- No real Lagos vendor has used Carly yet. Outside testing so far is limited to five unverified Discord testers and one unguided friend walkthrough ([`docs/OUTSIDE_TESTERS.md`](docs/OUTSIDE_TESTERS.md)).

Live CKB Testnet results (each linked once below):

- **Public hub holds:** **300/300** settled or cancelled ([`railway_public_hub_300.json`](fixtures/railway_public_hub_300.json)).
- **Capped auto-expiry:** **30/30** unrevealed 1-hop holds auto-refunded under the 400-minute cap ([`one_hop_capped_expire_30.json`](fixtures/pillar3/one_hop_capped_expire_30.json)).
- **Stablecoin xUDT (`test TUSD`):** On local `fnn`, **60/60** holds settled or cancelled ([`m6_tusd_30.json`](fixtures/m6_tusd_30.json)). On the live public Railway Hub (`https://carly-five.vercel.app`), **6/6** end-to-end checks passed: `50 test TUSD` lock (`581 ms`), wrong-code `422 Hash mismatch`, dispatch (`608 ms`), settle (`118 ms`), cancel (`42 ms`), and wrong-asset `400` ([`railway_public_tusd_live.json`](fixtures/railway_public_tusd_live.json)).
- **Seller withdrawal (`test CKB` & `test TUSD`) + 0.5% fee:** **10/10** attack checks passed, including 20 parallel requests producing 1 tx ([`payout_attack_pass.json`](fixtures/payout_attack_pass.json)). Confirmed live on CKB Testnet for native CKB to a demo address ([`0x6ce0fc5f…4371235`](https://pudge.explorer.nervos.org/transaction/0x6ce0fc5f4a813e37b6b4a37a8194b9a2b205d166fa14ef577b49a4ddf4371235)) and to my external JoyID wallet ([`0xf0b2847f…f71e7a85`](https://pudge.explorer.nervos.org/transaction/0xf0b2847ffe30bb04c9a63d8421297d42dfed0b29c394f5e59a005ee1f71e7a85)), and for **`test TUSD` (xUDT)** with the live **0.5% fee** (`0.225 test TUSD` fee on `45 test TUSD` goods → **`49.775 test TUSD`** committed on-chain: [`0xfdc74705…33500b72`](https://pudge.explorer.nervos.org/transaction/0xfdc747056f0387bdcee778f173df68fe72ae7b1ea83cb6f5925d404333500b72); [`railway_public_tusd_payout_live.json`](fixtures/railway_public_tusd_payout_live.json)).
- **Independent 3-role E2E delivery (Scenarios A–F):** **6/6** scenarios passed across 3 isolated browser contexts (Seller, genuine independent Browser-WASM Buyer with hosted demo disabled, and Dispatch Rider without seller token) covering successful delivery, rejected delivery, undispatched pre-cancel, wrong/cancelled/expired/duplicate rejection, Hub outage recovery, `test TUSD` full lifecycle, and zero-anomaly `/api/reconciliation` ([`fixtures/phase2_independent_e2e.json`](fixtures/phase2_independent_e2e.json); committed L1 withdrawals: CKB [`0x11c7521d…f166e93d`](https://pudge.explorer.nervos.org/transaction/0x11c7521d887acf4c6c866c46be13216f12a017c388a45b846af7c606f166e93d) & `test TUSD` [`0x676748a5…4d0d8d44`](https://pudge.explorer.nervos.org/transaction/0x676748a5af6fce6d6f4391f3b2e3fd751b5430e857f162538b18bde04d0d8d44)).
- **Automated financial-safety & invariant suite:** **14/14** tests passing (`npm test`), covering delivery-code crypto, protocol bounds, handover refusal on expired/cancelled/offline holds, concurrent `/settle` single-flight locking, withdrawal asset/fee/address-redirection tampering, CKB/TUSD reconciliation, and crash recovery.
- **Mobile & throttled checks:** Passed at `360 px` and `375 px` (0 overflows, 0 console/page errors) with 4× CPU and 4 Mbps throttling on `https://carly-five.vercel.app`, and on a physical iPhone 14 Pro Max on Safari mobile data.

<details>
<summary><strong>Detailed benchmarks, Wilson 95% confidence intervals & attack passes</strong></summary>

| Testnet benchmark (`fnn v0.10.1`) | Sample (`n`) | Success | Wilson 95% CI | Median timing |
| :--- | :---: | :---: | :---: | :--- |
| Public Railway Hub browser-WASM settle | 150 | **150/150** | `[97.50%, 100.00%]` | lock `50 ms` · settle `1,544 ms` |
| Public Railway Hub browser-WASM cancel | 150 | **150/150** | `[97.50%, 100.00%]` | lock `48 ms` · cancel `472 ms` |
| Local 1-hop settle / cancel / unpaid expiry | 300 | **300/300** | `[96.30%, 100.00%]` each | lock `33 ms` · settle `27 ms` · cancel `28 ms` |
| 1-hop capped TLC auto-expiry (`400 min` cap) | 30 | **30/30** | `[88.65%, 100.00%]` | refunded at `262.7 min` on host wakeup (`ExpiryTooSoon`) |
| Stablecoin xUDT (`test TUSD`) settle + cancel | 60 | **60/60** | `[88.65%, 100.00%]` each | settle `43 ms` · cancel `1 ms` |
| Own-wallet browser cold start (public Railway) | 10 | **10/10** | `[72.25%, 100.00%]` | `116 s` (`min 93 s`, `max 213 s`; warm reload `~2.5 s`) |

- **Attack passes:** M1 Core (`9/9`), M2 Local Chrome WASM (`7/7`), Railway Auth & Proxy (`8/8`), M4 Deposit (`10/10`), M6 `test TUSD` (`5/5`), M7 `/verify` (`4/4`), Payout (`10/10`).
- **Full measurements & boundaries:** [`docs/LIMITS.md`](docs/LIMITS.md), [`docs/INVARIANTS.md`](docs/INVARIANTS.md), [`docs/THREATS.md`](docs/THREATS.md).

</details>

### Real vs. demo

| Component | Status | How it works today |
| :--- | :--- | :--- |
| **Escrow lock, local check, wrong-code reject, settle, cancel** | **REAL (CKB Testnet)** | Live `fnn v0.10.1` hold invoices + `@nervosnetwork/fiber-js@0.10.1` WASM. |
| **Default first-order buyer wallet** | **DEMO FALLBACK (switchable)** | Hosted testnet buyer node for instant clicks; one tap starts the buyer's own browser channel in the background and auto-switches when ready. |
| **Seller settled balance & L1 withdrawal** | **HOSTED UNTIL WITHDRAWN** | Buyer locked funds are non-custodial. Once settled (minus Carly's **0.5% fee on goods**, 0% on deposits), the seller's balance sits on Carly Hub until withdrawn on L1 from a throwaway testnet float — live for both **native `test CKB`** (min 61 CKB) and **`test TUSD` (xUDT)**. |
| **Fiat / Naira conversion** | **NONE (removed)** | Testnet CKB and `test TUSD` have no fiat value; the public app runs both `test CKB` and `test TUSD` (xUDT) live on the Railway Hub. |

---

## What I learned

The biggest surprise was expiry. I assumed a 160-minute hold would refund in about 160 minutes. In my first test, **0 of 30** had refunded after 210 minutes, because the default payment setting stretched the real expiry to anywhere between 38 and 139 hours. Some were even longer, up to 11 days. Once I capped the limit myself, it behaved.

Two smaller ones: an invoice's own expiry time does nothing once the payment is held, because only the channel timelock matters. And a buyer in the browser can't reach a seller two hops away without trampoline routing, which is why my design uses a hub-hosted seller. On the good side, when I killed the hub mid-hold and restarted it, the queued settle went through about 12 seconds later (`11.7 s` in `fixtures/pillar2/2e_state.json`).

I re-verified and **reported 5 upstream issues on `nervosnetwork/fiber`**: `tlc_expiry_limit` padding ([#1872](https://github.com/nervosnetwork/fiber/issues/1872)), `--help` vs. runtime `tlc_expiry_delta` ([#1873](https://github.com/nervosnetwork/fiber/issues/1873)), `fiber-js` README YAML bug ([#1874](https://github.com/nervosnetwork/fiber/issues/1874)), in-flight TLC cap 90 vs. 125 ([#1875](https://github.com/nervosnetwork/fiber/issues/1875)), and browser WASM 2-hop routing ([#1876](https://github.com/nervosnetwork/fiber/issues/1876)) — full reproductions in [`docs/GITHUB_ISSUES.md`](docs/GITHUB_ISSUES.md). Early feedback from unverified Discord testers (which caught and fixed a QR-camera scan bug) is logged in [`docs/OUTSIDE_TESTERS.md`](docs/OUTSIDE_TESTERS.md).

---

## Team

- **Emmanuel Olagbemisoye (Software Developer)** — solo builder, Lagos, Nigeria, seeking complementary partners.

---

## What's next & Roadmap (not built)

Next I'd run a closed pilot with 10 to 20 Lagos Instagram and WhatsApp vendors who already use dispatch riders, and watch what really happens at the doorstep: how often the handover completes, and whether the deposit cuts no-shows.

After that, in order:

- A third-party crypto-to-Naira off-ramp API, so sellers can cash out settled stablecoins straight to a bank account without Carly holding fiat (**NOT BUILT**).
- Trampoline routing, so sellers run their own node and stop depending on my hub (**NOT BUILT**).
- The "Pay Safely with Carly" widget, so any vendor can add it to a bio link (**NOT BUILT**).
- The Fiber LSP introduced in `v0.11.0-rc2` is evaluated in [`docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md`](docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md) and intentionally deferred until `v0.11.0` stabilizes out of RC (irreversible DB epoch, Rust-only `fiber-lsp-sdk` external signer); full milestone-gated 12-month plan in [`docs/ROADMAP.md`](docs/ROADMAP.md) (**NOT BUILT**).
- Standalone watchtower and portable per-seller reputation (**NOT BUILT**).

I am looking for 10 to 20 Lagos vendors who already accept crypto payments to run the pilot alongside dispatch riders, and I plan to work with the Fiber developer team on trampoline routing.

---

## Run it yourself

### Option A — Real local `fnn v0.10.1` node (tested from fresh checkout)

Single-node local mode hides the hosted demo wallet and runs directly on your own browser Fiber WASM node (first-time channel open takes ~1–2 min on CKB Testnet; reloads recover in ~2 s). For instant `<1s` demo-wallet testing, use the [live app ↗](https://carly-five.vercel.app).

```bash
git clone https://github.com/Non19614/carly.git && cd carly
npm ci
bash scripts/run-local-fnn.sh --check   # downloads fnn v0.10.1, uses deploy/local-hub.config.yml, verifies hubOnline: true
bash scripts/run-local-fnn.sh           # runs local fnn + Carly on http://localhost:4100
```

### Option B — Labelled `[REPLAY MODE]` fallback (no local `fnn` required)

```bash
npm ci
npm run lint && npm test && npm run build
npm start                               # serves http://localhost:4000; auto-switches to #/replay when Hub is offline
```

---

## Provenance and AI tool use

Built solo in Lagos, Nigeria for the *Show Me the Use Case: Fiber Network Product Hackathon* (December 2026). I studied two prior UI/README reference projects (`capybara` and `draw`) for layout rhythm only; a SHA-256 file diff across all 10 Carly source files (`web/`, `packages/`, `server/`) confirmed **0 reused files** — all JS, CSS, HTML, copy, and hand-drawn SVG/PNG art were written from scratch for this repository.

The hackathon rules allow claiming up to \$20 for AI tooling. I used AI coding assistants (Antigravity / Gemini) for scaffolding, test harness generation, security hardening, financial-safety & reconciliation implementation, and documentation auditing. Code written or edited with AI assistance is explicitly disclosed as AI-assisted (not claimed as manually handwritten), and I reviewed, tested, and verified every behavior, on-chain transaction, Fiber hold-invoice run, and attack pass directly against live `fnn v0.10.1` nodes and CKB Testnet.

---

## Deeper docs

- [`docs/FOUNDER_QA.md`](docs/FOUNDER_QA.md) & [`docs/WALKTHROUGH.md`](docs/WALKTHROUGH.md) — 20 plain-English judge Q&As mapped to source files, key code paths, and failure modes
- [`docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md`](docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md) — Verified Fiber `v0.11.0-rc2` LSP, trampoline routing, and atomic 0.5% forwarding-fee analysis
- [`docs/ROADMAP.md`](docs/ROADMAP.md) & [`docs/GTM.md`](docs/GTM.md) — 12-month Go/No-Go roadmap, TAM/SAM/SOM, 20–1,000 merchant revenue scenarios, unit economics, and \$30k funding plan
- [`docs/DISCOVERY.md`](docs/DISCOVERY.md) & [`docs/OUTSIDE_TESTERS.md`](docs/OUTSIDE_TESTERS.md) — Lagos interview kit, honest `n = 0` pre-deadline field disclosure, dispatch deposit fairness policy, and real Discord/friend tester log
- [`docs/GITHUB_ISSUES.md`](docs/GITHUB_ISSUES.md) — 5 reported Fiber issues (`#1872`–`#1876`)
- [`docs/JUDGES.md`](docs/JUDGES.md) & [`docs/SUBMISSION.md`](docs/SUBMISSION.md) — Time-boxed judge paths, disclosures, and submission checklist
- [`docs/DEMAND.md`](docs/DEMAND.md) — Primary market sources (FTC, Lloyds, UK Finance, NIBSS, IMF, BPS, trade.gov, MSC)
- [`docs/INVARIANTS.md`](docs/INVARIANTS.md), [`docs/THREATS.md`](docs/THREATS.md), [`docs/LIMITS.md`](docs/LIMITS.md), [`docs/FINDINGS.md`](docs/FINDINGS.md) — Formal rules, threat model, benchmarks, and 15 platform findings
