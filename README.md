# Carly — Non-Custodial Delivery-Code Escrow on Fiber Network

> **Show Me the Use Case: Fiber Network Product Hackathon (December 2026)**
> A self-contained submission guide. Every figure below is tied to a live CKB Testnet fixture, verification script, or primary source URL.

---

## 1. Problem

Social commerce on Instagram, WhatsApp, and Facebook is stuck in a two-sided trust deadlock: buyers refuse to prepay strangers in DMs for fear of undelivered goods, while honest sellers refuse Pay-on-Delivery (POD) because ghost orders force them to absorb Return-to-Origin (RTO) dispatch costs.

### Sourced Headline Statistics (`[DIRECT]` First)

- **`[DIRECT]` US FTC 2025 Social-Media Fraud Data Spotlight (Published April 2026; 2025 Consumer Sentinel reports):** Online shopping scams were the **#1 most frequently reported** social-media scam type; **>40%** of people who reported losing money to a social-media scam ordered an item from a social-media ad, with **\$95 million+** in reported losses specifically tied to social-ad orders ([FTC April 2026 Data Spotlight](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020), [FTC Consumer Alert](https://consumer.ftc.gov/consumer-alerts/2026/04/how-spot-top-scams-started-social-media)).
- **`[DIRECT]` US FTC H1 2023 Social-Media Data Spotlight (Published 2023-10-06; Jan 2021–Jun 2023 reports):** **44%** of all reported social-media fraud cases were online shopping scams ([FTC Oct 2023 Data Spotlight](https://www.ftc.gov/news-events/data-visualizations/data-spotlights/2023/10/social-media-golden-goose-scammers)).
- **`[DIRECT]` Lloyds Banking Group (Published 2023 & 2025; single UK bank claims data):** **68%** (2023) to **>70%** (2025) of customer purchase-scam claims originated on Meta platforms ([Lloyds 2023](https://www.lloydsbankinggroup.com/media/press-releases/2023/lloyds-banking-group-2023/two-thirds-of-all-online-shopping-scams-now-start-on-facebook-and-instagram.html), [Lloyds 2025](https://www.lloydsbankinggroup.com/media/press-releases/2025/lloyds-bank-2025/top-five-purchase-scams-2025.html); verified via grounded search index, page text blocked automated `curl`).
- **`[PROXY]` Broader Fraud Context (FTC 2025):** **\$2.1 billion** total reported losses across all scams starting on social media in 2025 (8× 2020; investment scams lead by dollars at \$1.1B) ([FTC April 2026 Data Spotlight](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020)).
- **`[PROXY]` UK All-Channel Purchase Scams (UK Finance Annual Fraud Report 2025, Published May 2025):** **131,447** Authorised Push Payment (APP) purchase scam cases (**70.7%** of ~186,000 APP cases), **£87.1M** lost, averaging **£662.62** per case ([UK Finance 2025](https://www.ukfinance.org.uk/news-and-insight/press-release/fraud-report-2025-press-release)).
- **`[PROXY]` Nigeria Beachhead (NIBSS, Published Jan 2026):** **67,518** electronic payment fraud cases (**₦25.85B**) in 2025 (down from **70,111** cases / **₦52.26B** in 2024), with **Lagos accounting for 63.43%** of national fraud volume ([NIBSS Jan 2026](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/), [Punch](https://punchng.com/digital-payment-fraud-drops-from-n52-26bn-to-n25-85bn-in-2025-nibss/)). KPMG Nigeria (Oct 2025) cites fraud/dispute fear as a primary constraint on online retail ([KPMG Nigeria](https://kpmg.com/ng/en/insights/2025/10/navigating-the-evolving-landscape-of-consumer-and-retail-trends.html)).
- **`[PROXY]` Seller-Side COD RTO Cost (India D2C Benchmarks):** **20%–30%** Return-to-Origin rate on COD orders (up to **40%** in fashion/footwear) vs **10%–15%** prepaid, with **35%** ghost customers disappearing at delivery ([GoKwik Jun 2026](https://www.gokwik.co/blog/what-is-return-to-origin-rto-in-ecommerce), [Shiprocket](https://www.shiprocket.in/blog/rto-protection-for-sellers/)).

*Full source table, sample sizes, and caveats: [docs/DEMAND.md](docs/DEMAND.md).*

---

## 2. One-Line Mechanism & Try It

**One-line mechanism:** The buyer's browser picks a secret `S₂` and sends only `H₂ = sha256(S₂)` so funds lock in a **CKB Fiber hold invoice**—neither Carly nor the seller can claim the goods hold until the buyer inspects the item and reveals `S₂` (QR or 80-bit grouped Base32 code), while a seller-held **10%** dispatch deposit (`H₁`, hard-capped at **≤ 20%**, refundable until dispatch) covers rider no-show risk.

- **Live Hosted App (HTTPS + COOP/COEP):** https://app-production-cad57e53.up.railway.app
- **Public Verification Log (In-Browser SHA-256 Chain + CKB L1 Anchor):** https://app-production-cad57e53.up.railway.app/#/verify
- **Testnet Benchmarks Page:** https://app-production-cad57e53.up.railway.app/#/benchmarks
- **Offline Replay Fallback:** https://app-production-cad57e53.up.railway.app/#/replay

> **Where the depth lives (if you want to drill into any judge question):**
> | Judge Question | Go Directly To | Time |
> | --- | --- | --- |
> | Market demand, primary sources & `[DIRECT]`/`[PROXY]` tags | [docs/DEMAND.md](docs/DEMAND.md) · [docs/GTM.md](docs/GTM.md) | 2 min |
> | Rubric mapping & hackathon submission checklist | [docs/RUBRIC.md](docs/RUBRIC.md) · [docs/SUBMISSION.md](docs/SUBMISSION.md) | 2 min |
> | Security invariants, threat model & brute-force math | [docs/INVARIANTS.md](docs/INVARIANTS.md) · [docs/THREATS.md](docs/THREATS.md) | 3 min |
> | All measured numbers, attack-pass logs & Railway caps | [docs/LIMITS.md](docs/LIMITS.md) | 3 min |
> | Architecture, 15 `fnn v0.10.1` platform findings & judge guide | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/FINDINGS.md](docs/FINDINGS.md) · [docs/JUDGES.md](docs/JUDGES.md) | 4 min |

### 10-Second Path
1. Open https://app-production-cad57e53.up.railway.app and click **Generate Pay-Safely Link** (defaults: `10 CKB`, `1 CKB` dispatch deposit, `12h` window).
2. Click **Open Buyer Checkout** → click **Lock 10 CKB via `[DEMO HOSTED BUYER NODE]`** (~239 ms lock on Railway) → copy the generated 80-bit delivery code `CARLY-XXXX-XXXX-XXXX-XXXX`.
3. Click **Switch to Seller Handover View** → click **Judge Proof: Try Wrong Code** (watch `fnn` reject with `-32000: Hash mismatch`) → paste the real code → click **Claim Payment** (~143 ms settle).
4. Optional: click **Own Browser Node (WASM + Passkey)** on checkout to boot `@nervosnetwork/fiber-js@0.10.1` inside your tab and open a real 1-hop CKB Testnet channel over WSS (median `116.2 s`).

---

## 3. Screenshots (Current UI — Live CKB Testnet Captures)

Captured from the current UI running on live CKB Testnet (`fnn v0.10.1`) on `2026-12-16`:

### Homepage — Five-Second Idea & Animated Lagos Dispatch Hero (`#/`)
![Carly Homepage Hero](docs/screenshots/hero-landing.png)

### Buyer Checkout — Funds Locked + QR & 80-Bit Release Stub (`#/pay/:orderId`)
![Buyer Checkout Locked with QR and 80-Bit Code](docs/screenshots/buyer-checkout.png)

### Seller Handover — Live `-32000 Hash mismatch` Attack Proof (`#/seller/:orderId`)
![Seller Handover Wrong Code Rejected by Fiber](docs/screenshots/seller-handover.png)

### Public Verification Log — In-Browser Hash Chain & CKB L1 Anchor (`#/verify`)
![Public Verify Hash Chain and CKB Anchor](docs/screenshots/verify-chain.png)

---

## Judging Rubric Alignment

### Rubric → Proof Mapping

| Judging Criterion | What Judges Look For | How Carly Proves It (Verifiable Evidence) |
| --- | --- | --- |
| **User Demand & Product-Market Fit** | Real target audience, concrete pain point, credible market sizing, realistic acquisition path | Sourced FTC Consumer Sentinel (`>40%` social-ad shopping share, `\$95M+`), UK Finance (`131,447` APP purchase cases, `70.7%`), India COD/RTO (`20%–30%`), and Nigeria NIBSS (`₦25.85B`, `63.43%` Lagos); seller-shared WhatsApp/IG links (M2) + planned embeddable widget (M8) provide zero-app-download distribution ([docs/DEMAND.md](docs/DEMAND.md), [docs/GTM.md](docs/GTM.md)). |
| **User Experience (UX)** | Abstracts away channels, invoices, hex hashes, and node management | Buyer sees a QR + human-readable grouped delivery code (`CARLY-XXXX-...`), not a 64-char hex preimage; Passkey-backed browser Fiber node (M3) removes seed phrases; staged cold-start progress UX + disclosed `[DEMO HOSTED BUYER NODE]` fallback for instant judge testing. |
| **Technical Soundness & Fiber Primitives** | Correct use of Fiber hold invoices, TLC timelocks, xUDT channels, and L1/L2 boundaries | Verified live on CKB Testnet `fnn v0.10.1`: **30/30** 1-hop browser hold→settle (`p50 188ms` lock / `105ms` settle), **30/30** 2-hop hold→settle & cancel, **100/100** 1-hop hold→settle & cancel, live testnet xUDT (`TUSD`) hold→settle, seller & hub offline recovery (`11.7s`), and wrong-preimage rejection (`Hash mismatch`). See [docs/INVARIANTS.md](docs/INVARIANTS.md) and [docs/FINDINGS.md](docs/FINDINGS.md). |
| **Completeness & Transparency** | Hosted interface + video demo + judge repo access; mocked parts honestly disclosed | Every mock (`[MOCKED]` Naira off-ramp, `[DEMO HOSTED BUYER NODE]`, `[DISCLOSED]` hosted seller balance) is badged in UI and documented in [docs/JUDGES.md](docs/JUDGES.md); public `#/verify` (M7) exposes real testnet hashes, hash-chained events, and live CKB L1 anchor verification. |

### Sponsor & Ecosystem Parts

| Component | Version / Source | Role in Carly | Status |
| --- | --- | --- | --- |
| **Fiber Network Node (`fnn`)** | `v0.10.1 (d9b6bbd 2026-11-14)` | Hub-hosted seller node + routing hub (`new_invoice`, `settle_invoice`, `cancel_invoice`, WS+TCP dual-stack P2P) | **LIVE ON CKB TESTNET** |
| **Fiber Browser WASM (`@nervosnetwork/fiber-js`)** | `0.10.1` (npm) | In-browser non-custodial buyer light node with IndexedDB persistence (COOP/COEP) | **LIVE ON CKB TESTNET** (Desktop & Android Chrome verified) |
| **CKB L1 & xUDT Stablecoin (`@ckb-ccc/core`)** | CKB Testnet (`Pudge`) + official xUDT script (`0x25c29dc3...`) | Channel funding, L1 anchoring, USD-pegged xUDT channel (`TUSD`/`RUSD`) for price-stable escrow (M6) | **LIVE ON CKB TESTNET** |
| **WebAuthn Passkeys** | Browser CTAP2 platform authenticator | Key protection / login without seed phrases (M3) | **VERIFIED IN DESKTOP CHROME** |
| **Built-in / Standalone Watchtower** | `fnn` watchtower actor | Monitors CKB L1 for revoked/expired commitments on Hub; standalone watchtower required for long-offline browser clients | **VERIFIED ON HUB** (standalone browser watchtower planned post-M3) |
| **Trampoline Routing (`trampoline_hops`)** | `fnn v0.10.1` (`TRAMPOLINE_ROUTING_REQUIRED`) | Stretch: 2-hop `browser -> hub -> external seller` without full gossip sync | **STRETCH (Not yet verified)** |
| **Naira Bank Off-Ramp** | N/A | Displays seller NGN bank payout preview after settlement | **`[MOCKED]` — Explicitly labeled** |

---

## 4. Judges: Start Here

| Time | Goal | Action / Path | What You Verify |
| --- | --- | --- | --- |
| **1 min** | Verify live escrow lock, wrong-code rejection & settle | Run the **10-Second Path** on https://app-production-cad57e53.up.railway.app | Live `fnn v0.10.1` rejects wrong code (`-32000 Hash mismatch`) and settles real `S₂` in ~143 ms. |
| **2 min** | Verify tamper-evident public log & CKB L1 anchor | Open https://app-production-cad57e53.up.railway.app/#/verify → click **Tamper Test** | Browser recomputes SHA-256 chain + `sha256(S) == H` + live CKB Testnet anchor tx; Tamper Test trips `CHAIN_BROKEN` + `ANCHOR_MISMATCH`. |
| **3 min** | Verify non-custodial browser WASM node (no seed phrase) | On `#/pay/:id`, switch to **Own Browser Node (WASM + Passkey)** → click **Create Passkey & Open Browser Channel** | `crossOriginIsolated: true`, `@nervosnetwork/fiber-js@0.10.1` opens a 1-hop 500 CKB channel over WSS (median `116.2 s`) and locks directly from your tab. |
| **3 min** | Audit invariants, limits & attack passes | Read Sections 5–10 below (or deep-dive [docs/LIMITS.md](docs/LIMITS.md), [docs/INVARIANTS.md](docs/INVARIANTS.md)) | Every claim mapped to saved JSON fixtures under `fixtures/`. |

---

## 5. Measured Results (CKB Testnet `fnn v0.10.1` + `@nervosnetwork/fiber-js@0.10.1`)

All figures match [docs/LIMITS.md](docs/LIMITS.md) and the raw fixtures under `fixtures/`. Pending runs are explicitly labelled **pending**.

| Suite / Path | Topology & Environment | Runs (`n`) | Successes | Rate | Wilson 95% CI | Measured Latency (p50 / p95 / max) | Fixture |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Core Hold → Settle (`S`)** | Local 1-hop `buyer → hub-hosted-seller` | 100 | 100 | **100.0%** | `[96.30%, 100.00%]` | Lock `33 / 36 / 41 ms` · Settle `27 / 28 / 29 ms` | [run100_summary.json](fixtures/pillar3/run100_summary.json) |
| **Core Hold → Cancel & Refund** | Local 1-hop `buyer → hub-hosted-seller` | 100 | 100 | **100.0%** | `[96.30%, 100.00%]` | Lock `33 / 35 / 39 ms` · Cancel `28 / 29 / 57 ms` | [run100_summary.json](fixtures/pillar3/run100_summary.json) |
| **Unpaid Invoice Expiry (`2s`)** | Local 1-hop `buyer → hub-hosted-seller` | 100 | 100 | **100.0%** | `[96.30%, 100.00%]` | Rejected after `2s` expiry | [run100_summary.json](fixtures/pillar3/run100_summary.json) |
| **Earlier 2-Hop Baseline (Disclosed)** | Local 2-hop `buyer → hub → seller` | 30 / 30 | 30 / 30 | **100.0%** | `[88.65%, 100.00%]` | Lock `55 ms` · Settle `53 ms` · Cancel `53 ms` | [summary.json](fixtures/pillar3/summary.json) |
| **Browser WASM 1-Hop Hold → Settle** | Desktop Chrome → Hub-hosted seller | 30 | 30 | **100.0%** | `[88.65%, 100.00%]` | Lock `188 / 190 / 195 ms` · Settle `105 / 124 / 143 ms` | [one_hop_hold_30.json](fixtures/pillar4/one_hop_hold_30.json) |
| **Browser WASM Payments (Desktop & Android)** | Desktop Chrome & Android 17 Chrome | 50 / 50 | 50 / 50 | **100.0%** | `[92.87%, 100.00%]` | Desktop p50 `132 ms` · Android p50 `264 ms` | [desktop_chrome.json](fixtures/pillar4/desktop_chrome.json), [android_chrome.json](fixtures/pillar4/android_chrome.json) |
| **Public Railway Cold Starts (Final Build)** | 10 fresh Chrome contexts → public WSS Hub | 10 | 10 | **100.0%** | `[72.25%, 100.00%]` | min `92.7 s` · p50 `116.2 s` · p95 `121.9 s` · max `212.7 s` | [railway_cold_starts_10.json](fixtures/pillar4/railway_cold_starts_10.json) |
| **Earlier Local Cold Starts (Dev HMR)** | 10 fresh Chrome contexts → local Vite | 10 | 5 | **50.0%** | `[23.66%, 76.34%]` | p50 `118.1 s` (2 L1 timeouts >240s, 3 dev HMR reloads) | [cold_starts_10.json](fixtures/pillar4/cold_starts_10.json) |
| **Uncapped 160m TLC Auto-Expire** | Local 2-hop, default `send_payment` (no cap) | 30 | 0 | **0.0% at +210m** | `[0.00%, 11.35%]` | Actual TLC expiries padded to `38.0h–138.7h` | [path3B_tlc_expire_30.json](fixtures/pillar3/path3B_tlc_expire_30.json) |
| **Capped 1-Hop TLC Auto-Expire (`400m`)** | Local 1-hop with `tlc_expiry_limit = 400m` | 30 | 30 | **100.0%** | `[88.65%, 100.00%]` | `ExpiryTooSoon` auto-refund `min 262.66 / p50 262.68 / p95 262.69 / max 262.69 min` (`<= 4h 23m`, host slept `03:40–06:13 UTC`) | [one_hop_capped_expire_30.json](fixtures/pillar3/one_hop_capped_expire_30.json) |
| **Public Railway Hub 300-Hold Benchmark** | Browser WASM → public Railway WSS (`150 settle + 150 cancel`) | 300 | 300 | **100.0%** | `[98.74%, 100.00%]` | Settle `150/150` (`100%`, CI `[97.50%, 100%]`, lock p50 `50ms` / settle p50 `1,544ms`, server `518ms`) · Cancel `150/150` (`100%`, CI `[97.50%, 100%]`, lock p50 `48ms` / cancel p50 `472ms`, server `22ms`) | [railway_public_hub_300.json](fixtures/railway_public_hub_300.json) |
| **Live Attack Passes (M1, M2, Auth, M4, M7)** | Local & live Railway CKB Testnet | 38 checks | 38 | **100.0%** | — | M1 `9/9` · M2 `7/7` · Auth `8/8` · M4 `10/10` · M7 `4/4` | [m1_attack_pass.json](fixtures/m1_attack_pass.json), [m2_attack_pass.json](fixtures/m2_attack_pass.json), [railway_auth_attack_pass.json](fixtures/railway_auth_attack_pass.json), [m4_attack_pass.json](fixtures/m4_attack_pass.json), [m7_attack_pass.json](fixtures/m7_attack_pass.json) |
| **Testnet xUDT (`TUSD`) Hold → Settle** | Local `buyer → hub` on live minted xUDT | 1 | 1 | **100.0%** | — | Live testnet xUDT tx `0x9ab3e30e...` (`ChannelReady` → `Paid`) | [1c_udt_hold_settle.json](fixtures/pillar1/1c_udt_hold_settle.json) |

### Selected Attack-Pass & Operational Hardening Detail

Highest-signal live Railway checks from [docs/LIMITS.md](docs/LIMITS.md):

- **R5 — External no-auth Hub probe:** `GET /`, `GET /healthz`, `POST /` (`node_info` / `settle_invoice` / `cancel_invoice` / `send_payment`) on the Hub domain + direct TCP `:8237`/`:8239` → all HTTP/RPC returned `HTTP 502`; direct ports timed out (private network + Bearer auth only).
- **R6 — `/api/ckb-rpc` abuse tests:** Disallowed method `set_ban` → `HTTP 403`; `70 KB` body → `HTTP 413`; `100`-request burst (`80/min` per-IP cap) → `73 × 200`, `27 × 429`.
- **M7-A2 — `/api/verify-log` secret hygiene:** `22` events inspected, `0` leaked `sel_`/`buy_`/`sellerTokenHash` ([m7_attack_pass.json](fixtures/m7_attack_pass.json)).
- **F6/F7 — On-chain CKB L1 anchor:** Live CKB Testnet tx `0xbdd217edb91d14731a1c2940aeeaecb77fe3650777224a03d42a65861598249e` → **`ANCHOR MATCH`** in-browser at `#/verify`; Tamper Test → **`ANCHOR_MISMATCH`** ([fixes_attack_pass.json](fixtures/fixes_attack_pass.json)).
- **M4-A10 — Hub `/data` volume at `/api/health`:** `156.36 MB / 433.25 MB` (`36.09%` used, `267.17 MB` available; [m4_attack_pass.json](fixtures/m4_attack_pass.json)).
- **F5/F8 — Order separation & volume alert:** `productOrders` separated from `benchmarkOrders` in `/api/stats` (`#/benchmarks` renders `[BENCHMARK / TESTNET HARNESS DATA]`); hourly Hub volume alert active (`thresholdPct: 70`, `triggered: false`, `usedPct: 36.12`).
- **R9 — Phone-on-mobile-data judge run:** **pending** (not yet run on a physical phone over cellular data).
- **Railway resource caps & credit log:** `0.5 vCPU / 512 MB RAM` per service (`0.5 GB` `/data` volume on Hub); daily credit usage (`node scripts/railway-usage-check.mjs`): Dec 15 `\$0.4568` (`9.1%`), Dec 16 `\$0.5573` (`11.1%` of `\$5.00` trial; `\$4.4427` remaining).

---

## 6. Sequence Diagram (Lock, Dispatch, Handover, Settle, Cancel, Expire)

```mermaid
sequenceDiagram
    participant S as Seller Browser
    participant API as Carly API + Event Log
    participant H as Carly Hub (fnn v0.10.1)
    participant B as Buyer Browser (WASM + Passkey)

    Note over S,API: 1. Create Link (M4 Dispatch Deposit H1 <= 20%)
    S->>S: Generate 256-bit S1, compute H1 = sha256(S1)
    S->>API: POST /api/orders { amountCkb, depositCkb, depositPaymentHash: H1 }
    API-->>S: orderId + private sellerToken + buyer link

    Note over B,H: 2. Lock Funds (Buyer Holds S2 Exclusively)
    B->>B: Generate 80-bit/256-bit S2, compute H2 = sha256(S2)
    B->>API: POST /api/orders/:id/invoice { paymentHash: H2 } (S2 NEVER sent)
    API->>H: new_invoice(H1) + new_invoice(H2) with final_expiry_delta
    H-->>B: Hold invoices (H1 deposit + H2 goods)
    B->>H: send_payment(H1, tlc_expiry_limit) + send_payment(H2, tlc_expiry_limit)
    Note over B,H: Both holds LOCKED (status = Received). Neither Hub nor Seller has S2.

    alt Pre-Dispatch Cancel (Seller never dispatches)
        B->>API: POST /api/orders/:id/buyer-cancel (buyerToken)
        API->>H: cancel_invoice(H1) + cancel_invoice(H2)
        H-->>B: 100% instant refund (InvoiceCancelled)
    else Dispatch + Handover + Settle (Happy Path)
        S->>API: POST /api/orders/:id/dispatch { depositPreimage: S1 } (sellerToken)
        API->>H: settle_invoice(H1, S1)
        H-->>S: 10% Dispatch Deposit SETTLED (H2 goods hold stays LOCKED)
        Note over B,S: Physical handover: Buyer inspects item first, THEN reveals S2 (QR / Base32)
        S->>API: POST /api/orders/:id/settle { deliveryCode: S2 } (sellerToken)
        API->>H: settle_invoice(H2, S2)
        H-->>B: TLC fulfilled upstream -> Goods hold SETTLED
        API->>API: Append SETTLED(S2) to SHA-256 hash chain + anchor to CKB L1
    else Seller Cancel (Out of stock / mutual abort)
        S->>API: POST /api/orders/:id/cancel (sellerToken)
        API->>H: cancel_invoice(H2)
        H-->>B: Instant goods refund (InvoiceCancelled)
    else Unrevealed S2 Expiry (Delivery never arrives)
        Note over B,H: S2 never revealed -> TLC expires at capped tlc_expiry_limit -> Auto-refund
    end
```

---

## 7. How Fiber Is Used

| Fiber / CKB Feature | What Carly Does With It | File |
| --- | --- | --- |
| **Hold Invoices (`new_invoice` with `payment_hash` only, `sha256`)** | Creates independent deposit (`H₁`) and goods (`H₂`) hold invoices without ever storing `S₁` or `S₂` on the Hub before reveal. | [packages/escrow-core/fiber-client.mjs](packages/escrow-core/fiber-client.mjs) |
| **Cryptographic Settlement (`settle_invoice`) & Cancellation (`cancel_invoice`)** | Releases funds only on valid preimage (`Hash mismatch` on wrong code); cancels and unwinds TLCs off-chain in `<100 ms`. | [packages/escrow-core/escrow-service.mjs](packages/escrow-core/escrow-service.mjs) |
| **Capped `tlc_expiry_limit` on `send_payment`** | Sets `tlc_expiry_limit = deliveryWindowMs + 14,400,000 ms` (4h reserve) so `fnn` does not pad a 3h hold into a multi-day lock. | [packages/escrow-core/fiber-client.mjs](packages/escrow-core/fiber-client.mjs), [web/main.js](web/main.js) |
| **In-Browser WASM Light Node (`@nervosnetwork/fiber-js@0.10.1`)** | Runs a real Fiber node inside the buyer's browser tab over public WSS (`COOP: same-origin` / `COEP: require-corp`) with IndexedDB channel recovery and WebAuthn Passkey login. | [web/main.js](web/main.js) |
| **xUDT Multi-Asset Channels (`funding_udt_type_script`)** | Verified live CKB Testnet xUDT (`TUSD`) minting, channel open, and hold→settle for price-stable escrows (product UI planned in M6). | [scripts/pillar1c-udt.mjs](scripts/pillar1c-udt.mjs), [fixtures/pillar1/1c_udt_hold_settle.json](fixtures/pillar1/1c_udt_hold_settle.json) |
| **CKB L1 Transaction Anchoring (`@ckb-ccc/core`)** | Commits `CARLY-ANCHOR-V1|<seq>|<headHash>` into a CKB Testnet tx (`outputData`), verified in-browser at `#/verify` via `get_transaction`. | [server/index.mjs](server/index.mjs), [web/main.js](web/main.js) |
| **Dual-Stack P2P WebSocket Hub (`fnn v0.10.1`)** | Self-hosted Hub on Railway exposes WSS P2P (`:8238`) for browser WASM nodes while keeping JSON-RPC private with Bearer auth. | [deploy/railway/](deploy/railway/), [server/index.mjs](server/index.mjs) |

---

## 8. Invariants

| Invariant Rule | Enforcement Layer | Attacking Test (Verified Live) |
| --- | --- | --- |
| **1. Delivery-Code Exclusivity:** Goods hold `H₂` settles only with buyer's `S₂` (QR 256-bit primary / ≥80-bit Base32 fallback; never a short PIN). | `fnn v0.10.1` TLC hash-lock (`settle_invoice` verifies `sha256(S₂) == H₂`). | Submit wrong code → `HTTP 422`, `fnn -32000 Hash mismatch`, order stays `LOCKED` ([m1_attack_pass.json](fixtures/m1_attack_pass.json) A4, [m2_attack_pass.json](fixtures/m2_attack_pass.json) C5). |
| **2. Irreversible Cancel:** Cancelled holds refund immediately and can never settle even with valid `S₂`. | `fnn` transitions invoice to `Cancelled` and rejects subsequent `settle_invoice`. | Cancel locked hold, then submit valid `S₂` → `HTTP 422`, `-32000 Invoice is already cancelled` ([m1_attack_pass.json](fixtures/m1_attack_pass.json) A8). |
| **3. Expiry Bounds & Capped Wait:** `final_expiry_delta` clamped to `[160m, 312h]`; `tlc_expiry_limit` capped to `window + 4h`. | Validated in `constants.mjs` before `fnn` + `tlc_expiry_limit` passed on `send_payment`. | `159m` and `313h` rejected `HTTP 400` ([m1_attack_pass.json](fixtures/m1_attack_pass.json) A1); capped 1-hop holds stamped exact `400.00m` ([tlc_expiry_cap_test.json](fixtures/pillar3/tlc_expiry_cap_test.json)). |
| **4. Dispatch Deposit Cap & Stage Independence:** Deposit `H₁` ≤ 20% of order; `S₁` cannot unlock goods hold `H₂` or another order. | Cap check in `escrow-service.mjs`; distinct CSPRNG `S₁ ≠ S₂` and `H₁ ≠ H₂` in `fnn`. | 30% deposit → `HTTP 400` (M4-A1); `settle(H₂, S₁)` → `-32000 Hash mismatch` (M4-A6); cross-order `S₁` reuse → `-32000` (M4-A7) ([m4_attack_pass.json](fixtures/m4_attack_pass.json)). |
| **5. Pre-Reveal Secret Hygiene:** Neither `S₁` nor `S₂` is sent to any server before its reveal step. | `POST /api/orders` and `POST /invoice` reject payloads containing secrets (`400 SECURITY_VIOLATION`). | Send `S₂` to `/invoice` or `S₁` to `/orders` → blocked `400`; `0` secret occurrences in server files while locked ([m1_attack_pass.json](fixtures/m1_attack_pass.json) A2–A3, [fixes_attack_pass.json](fixtures/fixes_attack_pass.json) F1–F2). |
| **6. Capability Auth on Mutating Routes:** Unauthenticated callers cannot list orders, cancel, dispatch, or settle. | 128-bit order IDs + hashed `sellerToken` / `buyerToken` Bearer checks in `server/index.mjs`. | `GET /api/orders` → `403`; unauth cancel → `401`; wrong `sellerToken` → `403` ([railway_auth_attack_pass.json](fixtures/railway_auth_attack_pass.json) 8/8). |
| **7. Public Log & CKB Anchor Integrity:** `#/verify` recomputes SHA-256 chain, `sha256(S)==H`, and CKB L1 anchor tx in-browser. | Client-side verifier in `web/main.js` + live `get_transaction` against CKB Testnet. | Click **Tamper Test** → `CHAIN_BROKEN` + `PREIMAGE_MISMATCH` + `ANCHOR_MISMATCH` ([m7_attack_pass.json](fixtures/m7_attack_pass.json) M7-A4, [fixes_attack_pass.json](fixtures/fixes_attack_pass.json) F6–F7). |

---

## 8.5 Threat Model

Summary of all 9 threats evaluated against Carly's 1-hop hub-hosted seller + browser WASM buyer architecture (full details in [docs/THREATS.md](docs/THREATS.md)):

> **Why ≥ 80 bits, never a PIN (T4):** Because the seller learns `H₂ = sha256(S₂)` the moment funds lock, a short PIN can be brute-forced offline before shipping. A 6-digit PIN has 10⁶ possibilities (~`0.0001 s` at 10¹⁰ SHA-256/s on a single RTX 4090); an 8-digit PIN has 10⁸ (~`0.01 s`); a 6-char alphanumeric code has 36⁶ ≈ 2.2 × 10⁹ (~`0.22 s`). All short PINs are completely broken. Carly's primary handover is a **QR scan of full 256-bit CSPRNG `S₂`** (2²⁵⁶ search space); the manual fallback is **≥ 80 bits of CSPRNG entropy** in grouped Base32 (`CARLY-XXXX-...`, 2⁸⁰ ≈ 1.2 × 10²⁴ hashes — >3.8 million years at 10¹⁰ H/s).

| # | Threat / Attacker | Attack Vector | Mitigation in Carly | Residual Risk / Honest Boundary |
| --- | --- | --- | --- | --- |
| **T1** | **Malicious Seller (No-Delivery Rug)** | Takes payment and never ships, or tries to guess `S₂`. | Seller receives only `H₂ = sha256(S₂)`; `fnn` rejects wrong preimages (`Hash mismatch`); unrevealed TLC expires and auto-refunds. | Buyer funds stay locked until capped TLC expiry (min `400m` / `6h 40m` on 1-hop) unless seller cancels. |
| **T2** | **Malicious Hub Operator (Premature Claim)** | Hub attempts to steal locked buyer funds before delivery. | Hub never receives `S₂` before buyer reveal and cannot forge `S₂` for `H₂`. | **Post-settlement custody (`[DISCLOSED]`):** Once settled with `S₂`, seller balance sits on Carly's Hub until withdrawn. |
| **T3** | **Buyer Griefing & Seller False-Dispatch** | Buyer refuses `S₂` after handover — or seller falsely claims dispatch deposit `S₁` without shipping. | Default **A + C**: seller-held dispatch deposit `H₁` capped at **≤ 20%** (refundable until dispatch) + two-sided neutral `#/verify` record (no fault labels, ≤ 280-char statements); buyer inspects item first, **then** reveals `S₂`. Option B (courier-evidence-only) is opt-in **`[WEAKER]`**. | Malicious seller can claim the ≤ 20% deposit without shipping (bounded by 20% cap + neutral public log); Fiber holds remain binary (100% settle or 100% refund). |
| **T4** | **Seller Offline Brute-Force of Short Code** | Offline GPU dictionary attack against `H₂ = sha256(code)`. | Never ship a PIN; QR primary (256-bit) + ≥ 80-bit grouped Base32 manual fallback (see callout above). | QR scan recommended at doorstep to avoid manual transcription typos. |
| **T5** | **Hub Outage Mid-Hold** | Carly Hub crashes or loses network while escrows are locked. | Verified live ([2e_state.json](fixtures/pillar2/2e_state.json)): `fnn v0.10.1` replays queued fulfills on reconnect (**11.7 s** recovery); `store_sync_writes: true` on production Hub. | If Hub is permanently dead past TLC expiry, buyer's node/watchtower must force-close on CKB L1. |
| **T6** | **Buyer Browser Offline / IndexedDB Wiped** | Mobile browser closed for hours or storage cleared while channel is open. | IndexedDB survives graceful & hard reloads (Desktop & Android Chrome verified); AES-256-GCM encrypted backup + Passkey recovery (M3). | Closed browser tab cannot run a watchtower; long-running channels need a standalone watchtower. |
| **T7** | **Phishing / Spoofed Checkout Link** | Attacker sends fake WhatsApp link to capture buyer's `S₂` early. | Canonical domain + seller handle + public `#/verify` track record + share `S₂` only at physical handover. | Standard web phishing risk; mitigated by canonical domain & verification link. |
| **T8** | **Mocked Naira Off-Ramp Misrepresentation** | User/judge mistakes simulated NGN payout for real fiat settlement. | Every NGN element carries an explicit **`[MOCKED]`** badge; real path requires a licensed Nigerian VASP/off-ramp partner. | Zero real bank credentials collected in demo. |
| **T9** | **Unauthorized Cancel & Order Enumeration** | Third party lists orders/events, guesses IDs, or cancels another seller's escrow. | 128-bit CSPRNG order IDs; SHA-256-hashed 128-bit `sellerToken` (`401`/`403` on unauth/wrong token); `GET /api/orders` → `403`; `GET /api/events` requires `?orderId=`. | Seller private link (`?st=...`) is a bearer capability — if leaked, holder can cancel (cannot steal funds without `S₂`). |

---

## 9. What We Found Building It

Real empirical quirks uncovered on live CKB Testnet `fnn v0.10.1` and `@nervosnetwork/fiber-js@0.10.1` (full 15-item log in [docs/FINDINGS.md](docs/FINDINGS.md)):

1. **`invoice.expiry` does NOT expire a held TLC:** Once a hold invoice reaches `Received`, `invoice.expiry` elapsing does nothing—only the channel TLC timelock (`final_expiry_delta`, hard floor **160 minutes**) governs expiry ([1a_1b_expiry_behaviour.json](fixtures/pillar1/1a_1b_expiry_behaviour.json)).
2. **Default `send_payment` randomly pads TLC expiry up to days:** Our first 160-minute expiry batch refunded **0/30 at +210m** because `send_payment` defaults `tlc_expiry_limit` to 14 days and pads actual TLC expiries to **38h–139h**! Passing `tlc_expiry_limit = window + 4h` fixed this cleanly to exact `400.00m` ([path3B_tlc_expire_30.json](fixtures/pillar3/path3B_tlc_expire_30.json), [tlc_expiry_cap_test.json](fixtures/pillar3/tlc_expiry_cap_test.json)).
3. **Browser WASM private channels fail 2-hop routing without trampoline:** 1-hop `browser → hub-hosted-seller` succeeded **30/30**, while 2-hop `browser → hub → seller` returned `PathFind error: no path found` because the browser light node lacks downstream gossip—motivating our 1-hop hub-hosted seller design ([desktop_chrome.json](fixtures/pillar4/desktop_chrome.json)).
4. **Live in-flight TLC cap hit 90 (vs `125` constant in `channel.rs`):** Attempt #91 rejected with `PathFind error: no path found` ([2b_in_flight_tlc_cap.json](fixtures/pillar2/2b_in_flight_tlc_cap.json)).
5. **Queued fulfills survive hub crashes:** Killing the Hub mid-hold and calling `settle_invoice(S)` on the seller auto-propagated to the buyer **11.7 s** after Hub restart ([2e_state.json](fixtures/pillar2/2e_state.json)).
6. **`fnn` CLI `--help` vs runtime default mismatch:** `--help` prints `tlc_expiry_delta` default as `1 day`, whereas runtime `node_info` uses `4 hours` (`0xdbba00`).
7. **`@nervosnetwork/fiber-js@0.10.1` README `yaml` bug:** `parseDocument(..., { schema: "failsafe" })` throws on boolean `false`—must pass `"false"`.

---

## 10. Real vs Demo

| Component | Status | Label / Disclosure | Notes |
| --- | --- | --- | --- |
| **Fiber Hold Invoice Lock / Dispatch / Settle / Cancel** | **REAL** | `LIVE CKB TESTNET` | Executes on live `fnn v0.10.1` Hub + `@nervosnetwork/fiber-js@0.10.1` WASM. |
| **Own Browser Wallet (WASM + Passkey + IndexedDB)** | **REAL** | `OWN BROWSER WALLET` | Verified 10/10 cold starts on public Railway WSS (median `116.2 s`). |
| **CKB Testnet L1 Anchor (`#/verify`)** | **REAL** | `ANCHOR MATCH` | Live CKB Testnet tx (e.g. `0xbdd217ed...`) verified in-browser via `get_transaction`. |
| **Seller Settled Balance on Hub** | **REAL (Hosted)** | `[DISCLOSED] HOSTED SELLER BALANCE` | Buyer **locked** funds are non-custodial; once settled with `S₂`, seller balance sits on Carly's Hub until withdrawn. |
| **Default First Escrow Buyer Node** | **DEMO FALLBACK** | `[DEMO HOSTED BUYER NODE]` | Carly-operated testnet buyer node (~239 ms lock) for instant judge testing without ~116 s L1 channel wait; buyer browser still exclusively generates and holds `S₂`. |
| **Naira (NGN) Bank Cash-Out Preview** | **MOCKED** | `[MOCKED]` | Indicative FX preview only; zero real fiat movement. Real production NGN off-ramp requires a licensed Nigerian VASP/off-ramp partner (`xUDT → USDT/USDC → NGN`). |
| **Offline Replay Mode (`#/replay`)** | **FALLBACK** | `[REPLAY MODE]` | Serves recorded real CKB Testnet runs only if the live Hub is unreachable. |

---

## 11. Market Evidence & Go-To-Market

### Target Audience Segments

| Segment | Pain Point | Sourced Market Signal | Primary Source |
| --- | --- | --- | --- |
| **Beachhead: Lagos IG & WhatsApp Social-Commerce Sellers & Buyers (Nigeria)** | Buyers refuse to prepay strangers in DMs; sellers refuse POD due to ghost orders & RTO dispatch costs. | **`[PROXY]`** **98%** of Nigerian smartphone users use social/comms apps, **88%** use banking/fintech apps, and **88%** are on **Android** (matching Carly's verified Android Chrome WASM target). NIBSS logged **67,518** digital payment fraud cases (**₦25.85B**) in 2025 with **Lagos at 63.43%**; KPMG Nigeria (Oct 2025) cites fraud/dispute fear as a primary constraint on online retail. | [NIBSS (Jan 2026)](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/), [KPMG Nigeria (Oct 2025)](https://kpmg.com/ng/en/insights/2025/10/navigating-the-evolving-landscape-of-consumer-and-retail-trends.html), [Punch / Smartphone Study 2025](https://punchng.com/fintech-apps-reach-88-of-nigerian-smartphone-users-report/) |
| **Secondary: Emerging-Market Social Merchants Facing COD RTO** | COD carries **20%–30%** RTO rates (up to **40%** in fashion/footwear) vs **10%–15%** prepaid, with **35%** ghost customers. | **`[PROXY]`** GoKwik & Shiprocket logistics benchmarks show double-freight loss on refused COD parcels; Loqate/GBG (`n = 304` retail executives) measured **\$17.20** average direct merchant cost per failed US first-time delivery. | [GoKwik (Jun 2026)](https://www.gokwik.co/blog/what-is-return-to-origin-rto-in-ecommerce), [Shiprocket](https://www.shiprocket.in/blog/rto-protection-for-sellers/), [Loqate PDF](https://www.loqate.com/media/bjgbpizl/fixing-failed-deliveries-final.pdf) |
| **Global Reference: Social-Ad & Marketplace Buyers** | Paying upfront after clicking social ads leads to undelivered goods or counterfeits. | **`[DIRECT]`** US FTC Apr 2026 Spotlight: **>40%** of social-media scam victims ordered from a social ad (**\$95M+** losses); Lloyds: **68%–>70%** of UK purchase scams start on Meta; **`[PROXY]`** UK Finance 2025: **131,447** APP purchase cases (**£87.1M**, avg **£662.62**). | [FTC Apr 2026 Spotlight](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020), [UK Finance 2025](https://www.ukfinance.org.uk/news-and-insight/press-release/fraud-report-2025-press-release) |

### Acquisition Channels, Fee Model, Phased Pilot & Regulatory Path
- **Four Acquisition Channels:** (1) **Zero-install DM link loop** (`#/pay/<128-bit-id>` shared in IG/WhatsApp DMs); (2) **Public `#/verify` reputation link** in vendor bios/WhatsApp catalogs; (3) **Lagos dispatch-rider & high-ticket micro-vendor partnerships** (sneakers, gadgets, wigs/fashion); (4) **Embeddable `"Pay Safely with Carly"` widget (Planned M8)** for third-party bio-link storefronts.
- **Fee Model:** **`0` fee** on cancelled or expired holds (off-chain unwind in `<100 ms`, `0` L1 gas); target **`0.5%–1.0%`** micro-fee on settled escrows only, with zero card-network chargeback reserve overhead.
- **Phased Pilot Plan:**

| Phase | Scope | Observable Success Gate |
| --- | --- | --- |
| **Phase 0 (Current — Hackathon Testnet)** | Public Railway deployment on CKB Testnet (`fnn v0.10.1` + `@nervosnetwork/fiber-js@0.10.1`) with M4 dispatch deposit (≤ 20%) + M7 `#/verify` CKB anchor. | `10/10` public cold-start pass (verified), M4 + M7 attack passes (verified), phone-on-mobile-data judge run (`pending`). |
| **Phase 1 (Closed Lagos Pilot — 10–20 Vendors)** | Lagos IG/WhatsApp vendors already holding/accepting USDT/USDC running live mainnet xUDT (`RUSD`/`USDI`) escrows with real dispatch riders. | Measure doorstep QR/80-bit handover completion rate, dispatch-deposit RTO reduction, and verbatim field interviews ([docs/DISCOVERY.md](docs/DISCOVERY.md)). |
| **Phase 2 (Licensed Off-Ramp Integration)** | Integrate a Nigerian SEC-registered / CBN-compliant VASP & off-ramp partner for regulated `xUDT → USDT/USDC → NGN` bank payouts. | Regulated NGN settlement with zero unlabelled mocks, seller self-custodial sweep, and local legal counsel sign-off. |

- **Real Naira Cash-Out Regulatory Path:** NGN previews in this demo are **`[MOCKED]`**. Production launch keeps buyer locked funds non-custodial, moves sellers to self-custodial/swept xUDT wallets, and delegates KYC/AML (NIN/BVN) + fiat payout to a Nigerian SEC-registered / CBN-compliant VASP partner after local legal review.
- **Honest Boundaries:** `0` fabricated interviews ([docs/DISCOVERY.md](docs/DISCOVERY.md)); no regulator-published `[DIRECT]` Nigerian IG/WhatsApp scam dataset; crypto checkout adoption in card-chargeback markets (US/UK) is unproven. *Full evidence & GTM: [docs/DEMAND.md](docs/DEMAND.md), [docs/GTM.md](docs/GTM.md).*

---

## 12. Limits (Including Measured Refund Wait) & Roadmap

### Measured Limits
- **Delivery window bounds:** Minimum **160 minutes** (`MIN_TLC_EXPIRY_DELTA`), safe maximum **312 hours / 13 days** (`327.9 h` verified on 2-hop).
- **Why the TLC cap matters (measured refund wait):** `fnn v0.10.1` defaults `send_payment`'s `tlc_expiry_limit` to **14 days** and randomly pads actual TLC expiries far beyond `final_expiry_delta` — we measured **`400 min`**, **`2,080 min` (`34.7 h`)**, and **`16,480 min` (`11.4 days`)** on a `160`-min invoice ([tlc_expiry_cap_test.json](fixtures/pillar3/tlc_expiry_cap_test.json)), and our earlier 2-hop 30-hold default run had **`0/30` refunded by `+210m`** (Wilson 95% CI `[0.00%, 11.35%]`) with actual TLC expiries padded to **`38.0 h–138.7 h`** ([path3B_tlc_expire_30.json](fixtures/pillar3/path3B_tlc_expire_30.json)). Meanwhile, `fnn v0.10.1` enforces a hardcoded **`14,400,000 ms` (`4-hour / 240-min`)** random expiry reserve in `send_payment` (passing `9,660,000 ms` fails with `tlc_expiry_limit 9660000 is too small for random expiry reserve 14400000`). Therefore Carly passes **`tlc_expiry_limit = deliveryWindowMs + 14,400,000 ms`** on every payment, bounding worst-case non-responsive seller wait at **`deliveryWindow + 4 hours`** (minimum **`6h 40m / 400 min`** on 1-hop; verified **`3/3` exact `400.00 min`** in [tlc_expiry_cap_test.json](fixtures/pillar3/tlc_expiry_cap_test.json)). In the completed 30-hold 1-hop capped expiry run ([one_hop_capped_expire_30.json](fixtures/pillar3/one_hop_capped_expire_30.json)), **`30/30` (`100.0%`, Wilson 95% CI `[88.65%, 100.00%]`)** auto-refunded (`ExpiryTooSoon`, no force-close) at **`min 262.66 / p50 262.68 / p95 262.69 / max 262.69 min`** (`<= 4h 23m`; host Mac slept `03:40–06:13 UTC` and all 30 refunded immediately upon wakeup). Cooperative seller `cancel_invoice` refunds in **`<100 ms`** (measured **`28–79 ms`**).
- **Channel & cold-start breakdown:** **90** concurrent in-flight TLCs per channel direction; cold-start from a funded wallet is **`96.1 s`** (`2.96 s` WASM boot + `92.4 s` L1 confirmation, `+26.5 s` if faucet needed; warm IndexedDB reload `~2.5 s`); on public Railway, **10/10** fresh cold starts succeeded with p50 **`116.2 s`** (max `212.7 s`); `fnn v0.10.1` has no `push_amount` on `open_channel`.
- **Pending user verification:** Phone on mobile cellular data (`R9` in [docs/LIMITS.md](docs/LIMITS.md)).

### Roadmap (Built vs. Planned)
- **Built & Verified on Live Railway CKB Testnet:** M1 Escrow Core (`9/9`), M2 Hosted Pay-Safely Link (`7/7` + Auth `8/8`), M3 Own Browser WASM + Passkey (`10/10` Railway cold starts), M4 Seller-Held Dispatch Deposit ≤20% + Neutral Statements (`10/10`), M7 `#/verify` In-Browser Hash Chain + CKB L1 Anchor (`4/4`).
- **Planned (Not Yet Built in Product UI):**
  - **M5:** General N-stage service milestones (`S₁ / S₂ / S₃`).
  - **M6:** Mainnet xUDT stablecoin (`RUSD`/`USDI`) UI pricing (protocol xUDT hold+settle already verified in [1c_udt_hold_settle.json](fixtures/pillar1/1c_udt_hold_settle.json)).
  - **M7 Extension:** Dedicated per-seller `/seller/:handle` reputation profile page.
  - **M8:** Embeddable `<script>` `"Pay Safely with Carly"` widget + standalone watchtower + 2-hop `trampoline_hops`.

---

## 13. Run It Yourself

Requires **Node.js ≥ 20**. Tested in a fresh clone (`npm ci && npm run build` completed in `817 ms`).

```bash
# 1. Install dependencies & build the web app
npm ci
npm run build

# 2. Start Carly API + static web server (auto-falls back to [REPLAY MODE] if no local fnn node is running)
npm start
# Open http://127.0.0.1:4000
```

To run against live local `fnn v0.10.1` testnet nodes (`buyer:8227`, `hub:8237`, `seller:8247`):
```bash
# Run M1 9-check attack pass against local API
node scripts/m1-attack-pass.mjs

# Reproduce Pillars 1–4 testnet feasibility fixtures
bash scripts/reproduce-all.sh

# Run live Railway attack passes (Auth, M4, M7)
node scripts/verify-railway-auth.mjs
node scripts/verify-m4-attack-pass.mjs
node scripts/verify-m7-attack-pass.mjs
```

---

## 14. Provenance & AI Tool Use

- **Builder:** **Emmanuel Olagbemisoye (Odun)** — solo builder, Lagos, Nigeria. Built from scratch for the *Show Me the Use Case: Fiber Network Product Hackathon* (December 2026); zero recycled code from prior hackathons.
- **AI Tool Use & Allowance:** AI coding assistants (Antigravity / Gemini) were used for code scaffolding, Playwright/attack-pass harness generation, security hardening, and documentation auditing. All protocol behavior, CKB Testnet transactions, Fiber hold-invoice timings, browser WASM channel opens, and attack passes were executed directly against live `fnn v0.10.1` nodes and CKB Testnet (`Pudge`) with saved JSON fixtures. Per hackathon guidelines, the builder is claiming the **up to \$20 AI tooling allowance** upon valid submission.

---

### Deep-Dive Documentation
- [docs/LIMITS.md](docs/LIMITS.md) · [docs/INVARIANTS.md](docs/INVARIANTS.md) · [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/THREATS.md](docs/THREATS.md) · [docs/FINDINGS.md](docs/FINDINGS.md) · [docs/DEMAND.md](docs/DEMAND.md) · [docs/GTM.md](docs/GTM.md) · [docs/JUDGES.md](docs/JUDGES.md) · [docs/SUBMISSION.md](docs/SUBMISSION.md)
