# Business Proposition, Go-To-Market & Commercial Sustainability (`docs/GTM.md`)

> **Audit Rule:** Every external market statistic below cites its primary source in [`docs/DEMAND.md`](DEMAND.md). Every unverified operational input is explicitly labelled **`[ASSUMPTION]`**. No partnerships, pilot commitments, or customer interviews are fabricated (`0` verified Lagos vendor interviews completed pre-submission; see [`docs/DISCOVERY.md`](DISCOVERY.md)).

---

## 1. Initial Target Customer (Narrow Beachhead)

- **Beachhead segment:** Lagos Instagram and WhatsApp vendors selling mid-to-high-ticket physical goods (`₦20,000–₦250,000` / `~$15–$165`, e.g., sneakers, phones/gadgets, fashion, wigs) delivered via same-day dispatch riders — **specifically starting with merchants and buyers who already hold or accept dollar stablecoins (USDT/USDC)**.
- **Honest scope boundary:** Carly does **not** assume that every Nigerian social-commerce buyer or seller is immediately addressable today. Everyday Naira-only shoppers will not adopt a crypto checkout without a seamless Naira on/off-ramp. Starting with existing crypto-native Lagos gadget/fashion buyers and vendors (supported by the IMF's report of ~\$59B in Nigerian crypto inflows in Jul 2023–Jun 2024 and ~60% of sub-Saharan Africa's stablecoin inflows since 2019, [IMF](https://www.imf.org/en/news/articles/2026/06/16/stablecoins-in-nigeria)) tests doorstep delivery-code escrow *before* taking on fiat licensing complexity.

---

## 2. Market Sizing (Transparent TAM / SAM / SOM)

| Tier | Definition | Figure / Estimate | Source / Methodology |
| :--- | :--- | :--- | :--- |
| **TAM (Ceiling)** | Total Nigerian social-commerce GMV | **~US\$2.05B / year (2025)** | [PayNXT360](https://www.marketresearch.com/PayNXT360-v4075/Nigeria-Social-Commerce-Intelligence-Future-41108885) market-research estimate (not official government data; national ceiling across all social sellers, not Carly's addressable market). Context: NIBSS logged 67,518 digital fraud cases (`₦25.85B`) in 2025 with Lagos at **63.43%** ([NIBSS](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/)). |
| **SAM (Realistic Near-Term)** | Lagos IG/WhatsApp vendors using same-day dispatch riders who already accept (or are willing to accept) dollar stablecoins | **~500–3,000 active vendors** (`~$6.7M–$40M` annual settled GMV) | **`[ASSUMPTION — BOTTOM-UP]`** No official census exists. Estimated from 5,000–15,000 active Lagos mid-ticket IG/WhatsApp dispatch vendors × 10%–20% crypto-comfortable × `$1,120` monthly settled goods GMV/vendor. **How to validate:** 30-day closed Lagos vendor outreach ([`docs/DISCOVERY.md`](DISCOVERY.md)). |
| **SOM (Year 1 Realistic)** | Vendors Carly can realistically acquire and retain in Year 1 | **20–100 active merchants** (pre-off-ramp), scaling toward **500–1,000** only after Naira off-ramp launch | **`[ASSUMPTION — BOTTOM-UP]`** Direct founder-led Lagos onboarding + DM link viral loop + rider referrals. |

---

## 3. Customer Acquisition Strategy

1. **DM Link Viral Loop (Zero-Install Buyer Discovery):** Every merchant drops a `"Pay Safely with Carly"` link directly inside existing Instagram/WhatsApp DMs. Buyers experience the dispatch slip without installing an app, exposing new shoppers and repeat merchants organically.
2. **Public `/verify` Bio Badge:** Honest vendors link their tamper-evident `/verify` completion history in Instagram bios and WhatsApp Business catalogs to stand out from scam pages.
3. **Targeted Onboarding of Stablecoin-Accepting Lagos Vendors:** Direct outreach to Lagos gadget, sneaker, and fashion pages that already advertise USDT/USDC acceptance.
4. **Merchant Referrals & Dispatch-Rider Partnerships (Planned — `0` confirmed today):** Partnering with independent Lagos same-day riders who already carry paper waybills and lose time on ghost COD orders. *(Disclosure: no dispatch-fleet or merchant partnerships are signed today.)*
5. **Why a vendor switches from bank transfers or COD:** Upfront bank transfers lose skeptical first-time DM buyers; plain COD loses `₦3,000–₦6,000` per ghost order in wasted rider fees. Carly proves the buyer's money is locked *before* dispatch and protects the rider fee via the ≤ 20% deposit.
6. **Acquisition costs & adoption risks:** High initial touch per merchant during pilot (manual WhatsApp onboarding, rider education), buyer wallet-funding friction until fiat on-ramps exist, and seller need for fast Naira liquidity to restock inventory.

---

## 4. Revenue Model & Bottom-Up Scenarios

- **Live testnet pricing rule (enforced in `escrow-service.mjs` & `payout-service.mjs`):**
  - **0.5%** fee on **successfully settled goods only**, paid by the seller.
  - **0%** fee on dispatch deposits.
  - **0%** fee on cancelled or expired orders.

### Illustrative Monthly & Annual Gross Revenue Scenarios (`[ASSUMPTION]`)
*Base assumptions per active merchant:* **40 orders/month** × **\$35 average goods value** (`~₦50,000`) × **80% successful delivery rate** = **32 settled orders/month** = **\$1,120 settled goods GMV/merchant/month** → **\$5.60 gross platform revenue/merchant/month** at 0.5%. *(Gross revenue is NOT profit; see Section 5 for costs.)*

| Active Merchants | Settled Orders / Mo | Settled Goods GMV / Mo | Gross Revenue / Mo (0.5%) | Gross Revenue / Year (0.5%) |
| :---: | :---: | :---: | :---: | :---: |
| **20** | 640 | \$22,400 | **\$112** | **\$1,344** |
| **100** | 3,200 | \$112,000 | **\$560** | **\$6,720** |
| **500** | 16,000 | \$560,000 | **\$2,800** | **\$33,600** |
| **1,000** | 32,000 | \$1,120,000 | **\$5,600** | **\$67,200** |

*(Higher-ticket gadget vendors averaging \$100 goods/order at 32 settled orders/mo would generate \$16/merchant/month, or \$16,000/month gross at 1,000 merchants — still `[ASSUMPTION]` until measured in pilot.)*

---

## 5. Honest Unit Economics & Sustainability Check

**Fiber does NOT make the entire service cost-free.** Real operating costs for a commercial launch include:

| Cost Category | Estimated Cost (`[ASSUMPTION]`) | Impact on 0.5% Fee |
| :--- | :--- | :--- |
| **Fiber Hub & API cloud infrastructure** | \$50–\$200 / month (early stage) | Fixed cost; covered at ~20–40 active merchants. |
| **Channel liquidity & working capital** | Capital tied up in Hub outbound/inbound channels + withdrawal float | Opportunity cost of capital; reduced once `v0.11` direct seller settlement matures. |
| **CKB L1 withdrawal fees** | Minimal per tx (~0.002 CKB) + xUDT cell capacity | Negligible on CKB, but batching/sweeping is needed at scale. |
| **Stablecoin → Naira off-ramp fees** | Typically 0.5%–1.5% charged by third-party off-ramp | **Cannot be absorbed inside Carly's 0.5% fee** — must be passed through transparently when sellers choose Naira bank payout (crypto-to-crypto stays 0.5%). |
| **Merchant onboarding & WhatsApp support** | Founder time early; \$300–\$800/mo part-time support later | Dominant variable cost on failed deliveries and buyer questions. |
| **Legal, compliance & security maintenance** | \$3,000–\$10,000+ initial legal/audit + ongoing upkeep | Requires either seed funding or >1,000 active merchants to self-fund. |

**Honest sustainability verdict:** At 20–100 merchants, 0.5% (\$112–\$560/mo gross) covers cloud servers but **cannot fund full-time salaries, legal compliance, or subsidized off-ramp spreads**. Commercial sustainability requires: (1) keeping off-ramp conversion fees transparently separate from Carly's 0.5% escrow fee, (2) scaling past ~1,000 active merchants (or higher average order values like \$100+ gadgets), and (3) testing 0.5% vs. 0.75%–1.0% willingness to pay during the Lagos pilot.

---

## 6. Competitive Positioning (Verified Pricing & Honest Trade-Offs)

| Option | Pricing | Buyer Inspection Protection | Seller RTO / Dispatch Protection | Where It Beats Carly Today |
| :--- | :--- | :---: | :---: | :--- |
| **Upfront Bank Transfer** | ~₦10–₦50 NIP fee | **None** (irreversible; high scam risk) | Full | Instant Naira, universal familiarity, zero onboarding. |
| **Cash on Delivery (COD)** | ₦0 gateway fee (but 20%–30% proxy RTO cost) | High (pay only if satisfied) | **None** (seller eats rider fees on no-shows) | Familiar to everyday Naira buyers; no wallet needed. |
| **Traditional Gateway (Paystack)** | **1.5% + ₦100** local (capped at ₦2,000; [Paystack](https://support.paystack.com/en/articles/2130306)) | **None** (payment link, not delivery-gated) | Full | Instant Naira cards/bank transfers, licensed, trusted brand. |
| **Custodial Escrow Apps** | Typically 2.5%–5.0% (`[ASSUMPTION]`) | High (with manual arbitration) | Medium–High | Native Naira bank accounts & human dispute resolution. |
| **Carly (Fiber Hold Escrow)** | **0.5% on settled goods only** (`0%` on deposits & cancels) | **Cryptographic** (funds locked until buyer reveals `S₂`) | **Built-in** (≤ 20% dispatch deposit) | *Carly's edge:* non-custodial buyer lock, instant `<100 ms` off-chain refunds, 0% cancel fee — **but** currently testnet-only with no Naira fiat rail yet. |

---

## 7. Commercial & Regulatory Readiness (Future Real-Money Launch)

Carly will **not** launch with real money until all seven prerequisites are met:
1. **Fiber mainnet readiness** (stable release, audited V2 channels).
2. **Liquid mainnet CKB xUDT stablecoin** (USD-pegged, deep liquidity).
3. **Direct seller-controlled settlement** (post-`v0.11` trampoline/LSP) or properly audited, segregated custody.
4. **Reliable, licensed third-party crypto-to-Naira off-ramp partner.**
5. **Independent Nigerian legal & regulatory assessment (CBN / SEC VASP rules):** *Integrating a third-party off-ramp does **not** automatically remove Carly's own regulatory obligations; formal legal counsel is mandatory before handling real value.*
6. **External security audit** of backend, payout automation, and browser WASM signer storage.
7. **Dedicated merchant support & incident-response playbook.**

---

## 8. Early-Stage Funding Proposition (\$20,000–\$50,000 Hypothetical Plan)

A lean **\$30,000** 6-month pre-seed / grant plan (scalable within \$20,000–\$50,000):

| Allocation | Amount | Concrete Deliverable & Success Metric |
| :--- | :---: | :--- |
| **1. Lagos Merchant Validation & Pilot Ops** | \$6,000 | Interview 20+ Lagos vendors/buyers/riders; onboard 10–20 active pilot merchants; measure doorstep completion rate (target ≥ 75%) and deposit impact on RTO. |
| **2. Engineering & Direct Settlement (`v0.11+`)** | \$10,000 | Upgrade to stable Fiber `v0.11+`, implement direct seller settlement + atomic 0.5% trampoline fee, code-split WASM bundle for slow 3G mobile networks, integrate off-ramp API. |
| **3. Security Audit & Nigerian Legal Review** | \$7,000 | External smart-contract/backend security review + formal Nigerian CBN/SEC regulatory opinion on non-custodial escrow + third-party off-ramp structure. |
| **4. Infrastructure & Mainnet Channel Liquidity** | \$4,000 | 6 months redundant cloud hosting, monitoring/watchtower, and initial mainnet Fiber channel liquidity for pilot merchants. |
| **5. Contingency & Merchant Support** | \$3,000 | Pilot dispute/support buffer and hardware testing on low-end Android devices. |
| **Total** | **\$30,000** | **Go/No-Go Gate at Month 6:** ≥ 15 repeat monthly merchants, verified ≥ 70% completion rate, positive merchant willingness to pay ≥ 0.5%, and cleared legal/security sign-off. |

