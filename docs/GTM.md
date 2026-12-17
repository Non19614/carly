# Go-To-Market & Commercialization Plan (`docs/GTM.md`)

> **Audit Rule:** Every market figure below is cited from verified sources in [`docs/DEMAND.md`](DEMAND.md). No numbers are invented. Field interviews ([`docs/DISCOVERY.md`](DISCOVERY.md)) are optional and **0** are logged; none are fabricated.

---

## 1. Target Audience Segments (Sourced Sizes)

| Segment | Pain Point | Sourced Market Signal | Primary Source |
| --- | --- | --- | --- |
| **Beachhead: Lagos Instagram & WhatsApp Social-Commerce Sellers & Buyers (Nigeria)** | Buyers refuse to prepay strangers in DMs; sellers refuse Pay-on-Delivery (POD) due to ghost orders & Return-to-Origin (RTO) dispatch costs. | **98%** of Nigerian smartphone users use social/comms apps, **88%** use banking/fintech apps, and **88%** are on **Android** (matching Carly's verified Android Chrome WASM target). NIBSS logged **67,518** digital payment fraud cases (**₦25.85B**) in 2025 with **Lagos accounting for 63.43%** of national fraud volume; KPMG Nigeria (Oct 2025) identifies fraud/dispute fear as a primary constraint on online retail growth. *(Directional context: TechCabal 2022 survey reported 24% scammed on social media; sample size undisclosed.)* | [NIBSS (Jan 2026)](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/), [KPMG Nigeria (Oct 2025)](https://kpmg.com/ng/en/insights/2025/10/navigating-the-evolving-landscape-of-consumer-and-retail-trends.html), [KPMG/Orange Smartphone Study 2025 via Punch](https://punchng.com/fintech-apps-reach-88-of-nigerian-smartphone-users-report/) |
| **Secondary: Cross-Border / Emerging-Market Social Merchants Facing COD RTO** | COD carries **20%–30%** RTO rates (up to **40%** in fashion/footwear) vs **10%–15%** for prepaid, with **35%** ghost customers disappearing at delivery. | GoKwik & Shiprocket logistics benchmarks show sellers lose forward + reverse freight and ad spend on every refused COD parcel; Loqate/GBG (304 retail executives) measured **\$17.20** average direct merchant cost per failed US first-time delivery. | [GoKwik (Jun 2026)](https://www.gokwik.co/blog/what-is-return-to-origin-rto-in-ecommerce), [Shiprocket](https://www.shiprocket.in/blog/rto-protection-for-sellers/), [Loqate PDF](https://www.loqate.com/media/bjgbpizl/fixing-failed-deliveries-final.pdf) |
| **Global Reference: Social-Ad & Marketplace Buyers** | Paying upfront after clicking social ads leads to undelivered goods or counterfeits. | US FTC 2025 Data Spotlight (Apr 2026): **>40%** of social-media scam victims ordered after a social ad (**\$95M+** reported losses); UK Finance 2025: **131,447** APP purchase scam cases (**£87.1M**, avg **£662.62**); Lloyds Bank: **68%–>70%** of purchase scams start on Meta platforms. *(Honest boundary: US/UK buyers have card chargebacks & UK PSR reimbursement, so crypto checkout adoption there is unproven.)* | [FTC Apr 2026 Spotlight](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020), [UK Finance 2025](https://www.ukfinance.org.uk/news-and-insight/press-release/fraud-report-2025-press-release) |

---

## 2. Acquisition Channels

1. **Link-Driven Viral Loop (Zero-Install Buyer Entry):** Every seller shares a `"Pay Safely with Carly"` link (`#/pay/<128-bit-id>`) inside existing Instagram/WhatsApp DMs. Buyers do not install an app or register an account before seeing the escrow link.
2. **Public `/verify` Reputation Badge for Honest Vendors:** Vendors link their public Carly `/verify` completion history in their Instagram bio / WhatsApp Business catalog to differentiate themselves from scam pages.
3. **Lagos Dispatch-Rider & Micro-Vendor Partnerships:** Partnering with Lagos same-day dispatch fleets and high-ticket IG categories (sneakers, phones/gadgets, wigs/fashion) where a single ghost POD order costs ₦3,000–₦6,000 in wasted dispatch fees.
4. **Embeddable Widget (Not Built / Roadmap):** Drop-in `"Pay Safely with Carly"` button for third-party social storefronts.

---

## 3. Fee Model (Fiber Micro-Fee Economics)

- **Zero fee on cancelled / expired holds:** Cancelled Fiber hold invoices unwind off-chain in `<100 ms` with **0 L1 gas** and **0 settlement fee**.
- **Settled escrow fee (live on testnet):** **0.5%** of settled goods value only (0% on dispatch deposits, 0% on cancelled/expired orders), enforced in `escrow-service.mjs` and `payout-service.mjs` and verified live on `test TUSD` (`0.225 test TUSD` fee on `45 test TUSD` goods, [`fixtures/railway_public_tusd_payout_live.json`](../fixtures/railway_public_tusd_payout_live.json)).
- **No chargeback overhead:** Because Fiber settlement is cryptographically final upon buyer reveal of `S₂`, Carly does not carry card-network chargeback reserves.

### Worked Unit-Economics Example (One Vendor, Monthly — Illustration)

| Input / Output | Figure | Source / Label |
| :--- | :--- | :--- |
| Monthly orders fulfilled by one vendor | **40 orders / month** | `[ASSUMPTION]` Small Lagos IG/WhatsApp vendor |
| Average order value | **₦50,000** | `[ASSUMPTION]` Within ₦20,000–₦250,000 target range |
| Monthly gross merchandise volume (GMV) | **₦2,000,000** | Calculated (`40 × ₦50,000`) |
| Typical same-day Lagos dispatch fee | **₦4,000 / order** | `[ASSUMPTION]` Within ₦3,000–₦6,000 Lagos rider range |
| Failed COD / ghost-order rate without deposit | **20%** (`8` failed orders/mo) | **India COD return benchmark (20%–30%) used as a proxy** ([`docs/DEMAND.md`](DEMAND.md)) |
| Monthly wasted dispatch cost under plain COD | **₦32,000 / month** (`8 × ₦4,000`) | Calculated (`1.6%` of GMV lost to rider fees alone) |
| Carly fee at **0.5%** on 32 settled orders (₦1,600,000) | **₦8,000 / month** | **Live in code on testnet** (`0.5%` on settled goods, `0%` on cancels/deposits); **before off-ramp costs (converting stablecoin to naira), which are not yet known** |
| Nigerian card/bank gateway reference — [Paystack Nigeria local pricing](https://support.paystack.com/en/articles/2130306) (`1.5% + ₦100`, capped at `₦2,000`) | **₦27,200 / month** (`32 × ₦850`) | **Published pricing** ([Paystack Help Center](https://support.paystack.com/en/articles/2130306), verified HTTP 200; payment gateway only, no delivery-gated escrow) |
| Custodial escrow service (`2.5%–5.0%` category range) | **₦40,000–₦80,000 / month** | `[ASSUMPTION]` Category range only — no single published Nigerian social-commerce escrow schedule cited |

*Key takeaway (illustration only, not live mainnet data):* Assuming the dispatch deposit covers rider costs on failed orders, even if it only prevents half of failed COD no-shows (`4` saved dispatches = `₦16,000` saved), the vendor comes out ahead after paying `₦8,000` in planned settled fees (before off-ramp costs, which are not yet known) — and pays `₦0` to Carly on cancelled or expired orders.

---

## 4. Phased Pilot Plan (Lagos Beachhead)

| Phase | Scope | Success Gate (Observable, No Made-Up Forecasts) |
| --- | --- | --- |
| **Phase 0 (Current — Hackathon Testnet)** | Public Railway deployment on CKB Testnet (`fnn v0.10.1` + `@nervosnetwork/fiber-js@0.10.1`) with M4 seller-held dispatch deposit (≤20%) + M7 public `/verify` log. | 10/10 public cold-start pass (verified), M4 + M7 attack passes, phone-on-mobile-data judge run. |
| **Phase 1 (Closed Lagos Vendor Pilot — 10–20 Vendors)** | Invite 10–20 Lagos IG/WhatsApp vendors (gadgets, sneakers, fashion) who already hold/accept USDT/USDC; run live xUDT stablecoin (`RUSD`/`USDI`) escrows on CKB Mainnet with real dispatch riders. | Measure real doorstep QR/80-bit handover completion rate, dispatch-deposit RTO reduction, and seller/buyer feedback ([`docs/DISCOVERY.md`](DISCOVERY.md)). |
| **Phase 2 (Off-Ramp API Integration)** | Integrate an existing third-party crypto-to-Naira off-ramp API so sellers can convert settled USD-pegged xUDT to NGN bank payouts without Carly holding fiat custody or applying for a payment license. | End-to-end xUDT → NGN bank payout with zero mocks. |

---

## 5. Real Cash-Out Regulatory Path (Nigeria)

- **Current Hackathon State:** Testnet CKB has no fiat value; all UI amounts are displayed in `test CKB` or `test TUSD`. Carly does **not** show Naira conversions, hold NGN fiat, collect bank credentials, or execute fiat transfers in this demo.
- **Production Path:**
  1. **Keep Carly strictly non-custodial on locked buyer funds** (`H₂ = sha256(S₂)` Fiber hold invoices).
  2. **Move sellers to self-custodial or swept xUDT stablecoin wallets** (removing the `[DISCLOSED]` post-settlement Hub hosted balance).
  3. **Integrate an existing third-party crypto-to-Naira off-ramp API** to handle `xUDT → USDT/USDC → NGN` bank payouts without Carly holding fiat or needing a payment license.
  4. Obtain local Nigerian fintech legal counsel review prior to any public NGN launch.

---

## 6. Post-Hackathon Roadmap

1. **M5 — Multi-Milestone Staged Escrow:** Independent hold invoices (`S₁, S₂, S₃`) for custom tailoring, freelance work, and interstate deliveries.
2. **M6 — Live Mainnet Stablecoin (`RUSD` / `USDI`) Channels:** Price and settle all escrows in USD-pegged xUDT to eliminate CKB volatility over multi-day delivery windows.
3. **Standalone Watchtower & Hub-Free Seller Nodes:** Add `--fiber-standalone-watchtower-rpc-url` for offline mobile browsers and 2-hop `trampoline_hops` routing so power sellers can run their own independent `fnn` nodes.
4. **M8 — Embeddable Checkout Widget:** Drop-in `<script>` / `<iframe>` button for third-party social storefronts.
