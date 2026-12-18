# Business Model, Unit Economics & Pilot Plan (`docs/GTM.md`)

> **Honest status:** Carly is CKB Testnet only. No real-money fees have been collected, and **the fee level is untested** with paying merchants. Two Ikeja, Lagos gadget vendors (**BurnaGadget** and **Gizmo Stores**) completed live testnet walkthroughs ([`docs/OUTSIDE_TESTERS.md`](OUTSIDE_TESTERS.md)), but neither has paid a fee yet. Every revenue stream and input below is explicitly labelled **`[ASSUMPTION]`** unless cited from [`docs/DEMAND.md`](DEMAND.md).

---

## 1. Initial Customer & Market Scope

- **Beachhead:** Lagos Instagram and WhatsApp vendors selling mid-to-high-ticket goods (`₦20,000–₦250,000`) with same-day dispatch riders, starting with merchants and buyers who already hold dollar stablecoins (`$59B` Nigeria crypto inflows Jul 2023–Jun 2024, [IMF](https://www.imf.org/en/news/articles/2026/06/16/stablecoins-in-nigeria)).
- **Market ceiling (not addressable today):** Nigeria's social commerce market was estimated at ~US\$2.05B in 2025 ([PayNXT360](https://www.marketresearch.com/PayNXT360-v4075/Nigeria-Social-Commerce-Intelligence-Future-41108885) — market-research estimate, not official data). NIBSS logged 67,518 digital fraud cases (`₦25.85B`) in 2025 with Lagos at **63.43%** ([NIBSS](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/)). Everyday Naira-only shoppers are out of scope until a licensed third-party Naira off-ramp exists.

---

## 2. Revenue Model — Three Streams (All `[ASSUMPTION]`)

1. **Stream 1 — Fee on settled goods `[ASSUMPTION]`:** **`0.5%` placeholder** on successfully settled goods only (live on testnet today in `escrow-service.mjs` & `payout-service.mjs`), paired with a **minimum fee floor** (e.g., `₦200` / `~$0.15` `[ASSUMPTION]`, **not built**) so small orders still cover operational overhead. Cancelled/expired orders pay `0%`. **The 0.5% rate and minimum floor are untested.**
2. **Stream 2 — Small share of forfeited deposits `[ASSUMPTION]` (not built):** Taking a small cut (e.g., `10%` `[ASSUMPTION]`) of retained dispatch/commitment deposits when a post-dispatch order is rejected or expires, aligning Carly's revenue with protecting sellers from no-shows.
3. **Stream 3 — Paid verified-seller tier on `/verify` `[ASSUMPTION]` (not built):** Optional monthly subscription (e.g., `₦5,000–₦10,000/month` `[ASSUMPTION]`) for established IG/WhatsApp vendors wanting an embeddable bio badge, CSV settlement/reconciliation exports, and reusable product links built on top of their public `/verify` record.

---

## 3. Seller-Side Unit Economics (All Inputs Visible)

Every input below is exposed so a judge can swap in different assumptions. **The 0.5% fee level is untested.**

| Input / Output | Value | Formula / Source |
| :--- | :---: | :--- |
| **Orders per month ($O$)** | **40** | `[ASSUMPTION]` Small Lagos IG/WhatsApp vendor |
| **Average order value ($V$)** | **₦50,000** | `[ASSUMPTION]` Mid-range sneakers/gadgets/fashion |
| **Dispatch cost ($D$)** | **₦4,000** | `[ASSUMPTION]` Typical Lagos same-day rider fee (`₦3,000–₦6,000`) |
| **Failed-delivery rate ($r$)** | **20%** (`8` failed / `32` delivered) | **Proxy:** India COD return benchmark (`20%–30%`, GoKwik / Shiprocket — [`docs/DEMAND.md`](DEMAND.md)); no primary Lagos COD failure dataset exists |
| **Carly goods fee rate ($f$)** | **0.5%** | Placeholder `[ASSUMPTION]` (live on testnet; **untested** with paying sellers) |
| **Monthly loss without Carly (plain COD)** | **₦32,000** | $O \times r \times D = 40 \times 0.20 \times ₦4,000$ (wasted rider fees alone) |
| **Monthly fee with Carly (on settled orders)** | **₦8,000** | $O \times (1 - r) \times V \times f = 32 \times ₦50,000 \times 0.005$ *(before third-party off-ramp costs, which are not yet known)* |
| **Net monthly saving for seller** | **₦24,000** | `₦32,000 − ₦8,000` (assuming the dispatch deposit covers rider fees on failed orders; before off-ramp costs) |
| **Break-even failed-delivery rate ($r_{\text{BE}}$)** | **5.88%** (`~2.4` failed orders/mo) | $r_{\text{BE}} = \frac{f \cdot V}{D + f \cdot V} = \frac{₦250}{₦4,000 + ₦250} = 5.88\%$ |

**How to read the break-even:** At a `₦50,000` average order and `₦4,000` dispatch cost, Carly's `0.5%` fee (`₦250` per delivered order) pays for itself as soon as a vendor's failed-delivery rate exceeds **5.88%** — less than a third of the 20% proxy benchmark — **before** third-party Naira off-ramp spreads (which would raise the break-even if the seller converts to Naira instead of keeping USDT/USDC).

### Illustrative Gross Platform Revenue (`[ASSUMPTION]`, Stream 1 only, not profit)
At 32 settled orders/month × `$35` (`~₦50,000`) = `$1,120` settled GMV/merchant/month (`$5.60/merchant/month` at 0.5%):
- **20 merchants:** `$112/mo` (`$1,344/yr`) gross
- **100 merchants:** `$560/mo` (`$6,720/yr`) gross
- **500 merchants:** `$2,800/mo` (`$33,600/yr`) gross
- **1,000 merchants:** `$5,600/mo` (`$67,200/yr`) gross

**Cost reality:** Fiber lowers settlement gas, not business costs. Cloud hosting (`$50–$200/mo`), channel liquidity capital, merchant support, security audits, and Nigerian CBN/SEC legal review still cost real money. Third-party off-ramp spreads (`0.5%–1.5%`) cannot be absorbed inside a `0.5%` fee and must be passed through transparently when sellers cash out to Naira.

---

## 4. What We Will Measure in the Pilot & Kill Criteria

In the first 30-day closed pilot (target: **10 Lagos IG/WhatsApp vendors**):

| Metric to Measure | What We Track | Explicit Kill / Pivot Criterion |
| :--- | :--- | :--- |
| **1. Seller willingness to pay** | How many of 10 pilot sellers agree to keep using Carly at `0.5%` (with a `₦200` minimum) after completing 5 test/pilot orders. | **If fewer than 4 of 10 sellers will pay `0.5%`**, we change the pricing model (e.g., flat per-waybill fee or verified-seller subscription). |
| **2. Settled vs. expired share** | Share of locked orders ending in `SETTLED` vs. `EXPIRED` (and specifically `expiredAfterHandoverAttempt` on `/verify`). | **If > 15% of dispatched orders expire after a handover attempt**, deposit tiers alone are insufficient and we must build timed auto-release + rider attestation before scaling. |
| **3. Buyer drop-off at deposit screen** | Share of buyers who open a Pay-Safely link and abandon before locking, segmented by `10%`, `20%`, `35%`, and `50%` commitment tiers. | **If > 30% of buyers drop off at the deposit screen**, we cap or lower default tiers and simplify pre-lock copy. |
| **4. Rider adoption** | Share of deliveries where the rider completes the doorstep QR/code check cleanly on mobile data without bypassing Carly. | **If riders refuse or fail the doorstep scan on > 25% of deliveries**, we simplify rider UX (e.g., WhatsApp bot or SMS/USSD confirmation) before onboarding more vendors. |

---

## 5. Commercial & Regulatory Prerequisites (Not Built)

Before handling real money: (1) Fiber mainnet + liquid mainnet xUDT stablecoin, (2) direct seller settlement (`v0.11+` LSP/trampoline) or audited custody, (3) licensed third-party Naira off-ramp API, (4) external security review, and (5) formal Nigerian CBN/SEC legal opinion (*using a third-party off-ramp does not automatically remove Carly's own regulatory obligations*).
