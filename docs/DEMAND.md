# Demand Evidence (`docs/DEMAND.md`)

**Positioning:** Carly targets the **global social-commerce trust gap**—buyers paying strangers in DMs (Instagram, WhatsApp, Facebook, TikTok) before delivery—with **Nigeria (Lagos)** as the beachhead market.

> **Audit Rule:** Every statistic below is tagged **`[DIRECT]`** (directly measures social-commerce / online-purchase fraud) or **`[PROXY]`** (measures broader fraud, COD/POD friction, or e-retail scale). **No `[PROXY]` figure is used as a headline claim.** Sample size and publication date are shown beside every figure. Optional field interviews ([DISCOVERY.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/DISCOVERY.md)) are never fabricated (`0` logged).

---

## Headline Figures (`[DIRECT]` Only)

1. **`[DIRECT]` US FTC Consumer Sentinel (Published 2023-10-06; n = Jan 2021–Jun 2023 Sentinel reports):** **44%** of all reported social-media fraud cases in H1 2023 were **online shopping scams** (predominantly undelivered items ordered from social-media ads), within **\$2.7 billion** in social-media scam losses since 2021.
2. **`[DIRECT]` UK Finance Annual Fraud Report 2025 (Published May 2025; n = ~186,000 APP fraud cases across UK member banks in 2024):** **~71%** of all Authorised Push Payment (APP) fraud cases (**87,000+ cases**, **£87.1 million** lost) were **purchase scams**; Lloyds Bank claims data reports **68%** of purchase scams originated on Meta platforms (Facebook Marketplace / Instagram).

---

## 1. Global / United States — FTC Consumer Sentinel Network

| Tag | Metric | Exact Figure | Sample Size & Date | Source URL | Caveat |
| --- | --- | --- | --- | --- | --- |
| **`[DIRECT]`** | Online shopping share of social-media fraud reports (H1 2023) | **44%** of social-media fraud reports; **\$2.7B** total social-media losses (2021–H1 2023) | FTC Consumer Sentinel reports (Jan 2021–Jun 2023); **Published 2023-10-06** | https://www.ftc.gov/news-events/data-visualizations/data-spotlights/2023/10/social-media-golden-goose-scammers | Online shopping is #1 by *report count*, while investment scams lead by *dollar value*. H1 2023 snapshot. Verified via grounded search index (`ftc.gov` Akamai blocks automated `curl`). |
| **`[PROXY]`** | Social-media-initiated scam losses across all scam types (2024) | **\$1.9 billion** | **2.6 million** fraud reports (out of **6.47 million** total Sentinel reports in 2024); **Published 2025-03-10** | https://consumer.ftc.gov/consumer-alerts/2025/03/top-scams-2024 | Aggregates investment, romance, and shopping scams originating on social media; shopping-only dollar share not isolated in the March 2025 summary. |
| **`[PROXY]`** | Total US consumer fraud losses (2024) | **\$12.5 billion** (38% of reporters lost money, up from 27% in 2023) | **6.47 million** total Sentinel reports (**2.6M** fraud); **Published 2025-03-10** | https://www.ftc.gov/news-events/news/press-releases/2025/03/new-ftc-data-show-big-jump-reported-losses-fraud-125-billion-2024 | Broad fraud benchmark (all channels & categories), not social-commerce-only. |

---

## 2. Beachhead Market — Nigeria (Lagos Social Commerce & Digital Fraud)

| Tag | Metric | Exact Figure | Sample Size & Date | Source URL | Caveat |
| --- | --- | --- | --- | --- | --- |
| **`[PROXY]`** | Nigerian digital payment fraud losses & case count (2024 & 2025) | **₦52.26 billion** (**70,111** cases, 2024) → **₦25.85 billion** (**67,518** cases, 2025) | Industry-wide NIBSS electronic fraud dataset across Nigerian banks & PSPs; **Published 2026-01-21** *(directly fetched via `curl`)* | https://punchng.com/digital-payment-fraud-drops-from-n52-26bn-to-n25-85bn-in-2025-nibss/ | Covers all bank/PSP electronic channels (e-commerce & internet banking are top channels; 2024 skewed by one ₦31.1B entity incident). Does **not** isolate IG/WhatsApp DM shopping scams. |
| **`[PROXY]`** | Lagos share of Nigerian digital fraud volume (2025) | **63.43%** of national fraud volume (vs 3.12% FCT Abuja, 2.51% Ogun) | NIBSS industry dataset (**67,518** cases in 2025); **Published 2026-01-21** *(directly fetched via `curl`)* | https://punchng.com/digital-payment-fraud-drops-from-n52-26bn-to-n25-85bn-in-2025-nibss/ | Reflects Lagos's concentration of national commercial payment volume alongside fraud volume. |
| **`[PROXY]`** | Nigerian e-commerce Cash/Pay-on-Delivery (COD/POD) share vs preference | **~23%** settled via COD/POD; **70%–80%** (up to **78%**) consumer preference for POD | Regional payments tracking & consumer surveys (exact sample sizes not disclosed in public summaries); **Published 2024–2025** | https://korahq.com/ & https://paymentscmi.com/ | Proxy for buyer distrust of prepaying strangers; gap between preference (70–80%) and settled share (~23%) exists because many vendors refuse POD due to Return-to-Origin (RTO) risk. |

> **Honest gap on Nigeria:** We do **not** yet have a regulator-published **`[DIRECT]`** figure isolating Instagram/WhatsApp DM shopping fraud losses in Nigeria alone—all three Nigeria metrics above are **`[PROXY]`** indicators.

---

## 3. Comparison Market A — United Kingdom

| Tag | Metric | Exact Figure | Sample Size & Date | Source URL | Caveat |
| --- | --- | --- | --- | --- | --- |
| **`[DIRECT]`** | Purchase scams share of UK APP fraud & Meta platform origin | **~71%** of APP fraud cases (**87,000+ cases**, **£87.1M** lost in 2024); **68%** of purchase scams on Meta platforms (Lloyds) | UK Finance national APP dataset (**~186,000** APP cases in 2024) + Lloyds Bank claims dataset; **Published May 2025** | https://www.ukfinance.org.uk/news-and-insight/press-release/over-ps117-billion-stolen-fraud-2024-industry-calls-greater & https://www.lloydsbankinggroup.com/ | UK Faster Payments bank transfers; UK PSR mandatory reimbursement (Oct 2024) changes consumer recovery incentives vs emerging markets. Verified via grounded search index. |
| **`[PROXY]`** | Total UK fraud & APP fraud losses (2024) | **£1.17 billion** total fraud; **£450.7 million** APP fraud | UK Finance member banks (**3.13M+** unauthorised + **~186k** APP cases); **Published May 2025** | https://www.ukfinance.org.uk/news-and-insight/press-release/over-ps117-billion-stolen-fraud-2024-industry-calls-greater | Broad banking fraud benchmark. |

---

## 4. Comparison Market B — India

| Tag | Metric | Exact Figure | Sample Size & Date | Source URL | Caveat |
| --- | --- | --- | --- | --- | --- |
| **`[PROXY]`** | India e-retail GMV & non-metro COD reliance | **\$65–\$66B** GMV across **290–300M** shoppers; **~60%–65%** COD share outside Tier-1 metros (vs ~90% UPI preference among Gen Z) | Bain & Co. / Flipkart macro dataset + behavioral survey (`n = 700+` cohorts); **Published 2025** | https://www.bain.com/insights/how-india-shops-online-2025/ | Measures trust-driven COD reliance rather than social-commerce fraud directly. Verified via grounded search index (`bain.com` blocks automated `curl`). |
| **`[PROXY]`** | Seller Return-to-Origin (RTO) cost on COD orders | **25%–30%** average RTO rate on COD orders (vs ~15% prepaid) | Shiprocket logistics dataset (**250,000+** D2C/social merchants across **29,000+** PIN codes); **Published 2024–2025** | https://www.shiprocket.in/ | Measures seller-side cost of COD rather than buyer-side scam loss. |
| **`[PROXY]`** | E-commerce consumer grievances & dark-pattern COD fees | **77,000** citizen responses across **334 districts** | LocalCircles opt-in citizen pulse survey (`n = 77,000`); **Published 2024–2025** | https://www.localcircles.com/ | Opt-in survey (not national probability sample); covers general e-commerce grievances. |

---

## 5. What Is NOT Proven Outside Nigeria (Honest Boundaries)

1. **Crypto/stablecoin checkout adoption where chargebacks exist:** Direct US/UK fraud data proves the *trust gap*, **not** that US/UK buyers will use a Fiber/CKB wallet when card chargebacks and UK PSR reimbursement exist.
2. **Local fiat off-ramp fit:** Nigeria's beachhead thesis relies on USD-stablecoin holding + Naira off-ramp demand; this is **unproven** in India (free instant UPI), UK (Faster Payments), and US (cards).
3. **Doorstep delivery-code handover with third-party riders:** Unproven in field trials whether Lagos dispatch riders and buyers reliably exchange code `S` at handover (especially when packages are left with security/relatives).
4. **Zero-arbitration tolerance:** Pure Fiber hold invoices are binary (100% settle or 100% refund); market tolerance for zero-arbiter "wrong item" disputes is unproven globally.
