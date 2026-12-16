# Demand Evidence (`docs/DEMAND.md`)

**Positioning:** Carly targets the **global social-commerce trust gap**—buyers paying strangers in DMs or from social ads (Instagram, WhatsApp, Facebook, TikTok) before delivery, and sellers absorbing Return-to-Origin (RTO) costs on Pay-on-Delivery—with **Nigeria (Lagos)** as the beachhead market.

> **Audit Rules:**
> 1. Every figure is tagged **`[DIRECT]`** (directly measures **social-commerce or social-ad shopping fraud** on an exact primary page) or **`[PROXY]`** (broader social-media fraud, all-channel purchase scams, retail trust context, or seller-side RTO/failed-delivery cost).
> 2. **Headline figures are `[DIRECT]` only, with exact primary URLs.** The FTC \$2.1B total social-media loss figure is placed in context as **`[PROXY]`**.
> 3. **No homepage URLs**—every linked URL points to an exact report, spotlight, or article page with retrieval date `2026-12-15`. Unverifiable or primary-less claims (Bain's 60–65% COD share, Visa Stay Secure without primary `visa.com` page) have been **deleted**.
> 4. Optional field interviews ([DISCOVERY.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/DISCOVERY.md)) are never fabricated (`0` logged).

---

## Headline Figures (`[DIRECT]` Primary Pages Only — Zero Proxies)

1. **`[DIRECT]` US FTC 2025 Social-Media Fraud Data Spotlight (Published April 2026; Consumer Sentinel 2025 reports):** **Online shopping scams** were the **#1 most frequently reported** social-media scam type; **over 40%** of people who reported losing money to a social-media scam said it happened after ordering an item they saw in a social-media ad, with **\$95 million+** in reported losses specifically tied to ordering after a social-media ad ([FTC April 2026 Data Spotlight](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020), retrieved 2026-12-15).
2. **`[DIRECT]` US FTC H1 2023 Social-Media Data Spotlight (Published 2023-10-06; Jan 2021–Jun 2023 Consumer Sentinel reports):** **44%** of all reported social-media fraud cases in H1 2023 were **online shopping scams** (predominantly undelivered items ordered from social-media ads) ([FTC Oct 2023 Data Spotlight](https://www.ftc.gov/news-events/data-visualizations/data-spotlights/2023/10/social-media-golden-goose-scammers), retrieved 2026-12-15).

---

## 1. Global / United States — FTC Consumer Sentinel Network (Primary `ftc.gov` Pages)

| Tag | Metric | Exact Figure | Sample Size / Scope & Date | Exact Source URL & Retrieval Date | Caveat |
| --- | --- | --- | --- | --- | --- |
| **`[DIRECT]`** | Online shopping share of social-media scam victims (2025) | **>40%** of people who reported losing money to a social-media scam ordered an item from a social-media ad (#1 most reported social-media scam type) | FTC Consumer Sentinel 2025 reports; **Published April 2026** | https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020 *(Retrieved 2026-12-15; `ftc.gov` blocks automated `curl`, verified via grounded `ftc.gov` search index)* | Shopping leads by *report count*, while investment scams lead by *dollar value* (\$1.1B). Self-reported US complaints only. |
| **`[DIRECT]`** | Reported losses from ordering after a social-media ad (2025) | **\$95 million+** | FTC Consumer Sentinel 2025 reports; **Published April 2026** | https://consumer.ftc.gov/consumer-alerts/2026/04/how-spot-top-scams-started-social-media & https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020 *(Retrieved 2026-12-15; `ftc.gov` blocks automated `curl`, verified via grounded `ftc.gov` search index)* | Reported losses only (unreported losses not captured); US consumers only. |
| **`[PROXY]`** | Total reported losses to all scams starting on social media (2025) | **\$2.1 billion** (8× higher than 2020; nearly **30%** of all fraud loss reports started on social media) | FTC Consumer Sentinel 2025 reports; **Published April 2026** | https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020 *(Retrieved 2026-12-15)* | **Context only (`[PROXY]`):** aggregates investment (\$1.1B), romance, and shopping scams. Never cite \$2.1B as shopping-only. |
| **`[DIRECT]`** | Online shopping share of social-media fraud reports (H1 2023) | **44%** of social-media fraud reports | FTC Consumer Sentinel reports (Jan 2021–Jun 2023); **Published 2023-10-06** | https://www.ftc.gov/news-events/data-visualizations/data-spotlights/2023/10/social-media-golden-goose-scammers *(Retrieved 2026-12-15)* | Historical baseline showing persistence of shopping scams as #1 by report count. |

---

## 2. Beachhead Market — Nigeria (Context & Caveats)

| Tag | Metric | Exact Figure | Sample Size / Scope & Date | Exact Source URL & Retrieval Date | Caveat |
| --- | --- | --- | --- | --- | --- |
| **`[PROXY]`** *(labelled context)* | TechCabal Nigeria social-commerce scam survey | **24%** of survey respondents admitted being scammed while shopping on social media | TechCabal reader/market survey (**numerical sample size not disclosed**); **Published 2022-09-26** | https://techcabal.com/2022/09/26/what-will-it-take-for-nigerians-to-trust-social-commerce/ *(Retrieved 2026-12-15; HTTP 403 to `curl`, verified via grounded search)* | **Major caveats (excluded from headlines):** 2022 data; undisclosed sample size `n` and non-probability online sampling. Directional context only. |
| **`[PROXY]`** *(labelled context)* | KPMG Nigeria 2025 consumer & retail trust friction | Qualitative finding: low trust in digital systems (*"fears of fraud, poor product quality, or unresolved disputes"*) constrains Nigerian online retail growth despite mobile-first and social-media-driven demand | KPMG Nigeria Consumer & Retail Insights; **Published October 2025** | https://kpmg.com/ng/en/insights/2025/10/navigating-the-evolving-landscape-of-consumer-and-retail-trends.html *(Directly fetched HTTP 200 on 2026-12-15)* | Qualitative industry analysis; provides no standalone quantitative scam-loss figure. |
| **`[PROXY]`** *(labelled context)* | KPMG Nigeria & Orange Group *Nigeria Smartphone Study 2025* | **98%** social/comms apps; **88%** banking/fintech apps; **88%** Android OS | *Nigeria Smartphone Study 2025* (KPMG Nigeria & Orange Group); **Reported 2026** | https://punchng.com/fintech-apps-reach-88-of-nigerian-smartphone-users-report/ *(Retrieved 2026-12-15)* | Measures mobile/fintech readiness (confirming Android Chrome as primary target), not fraud losses. |
| **`[PROXY]`** | Nigerian digital payment fraud losses, cases & Lagos share (2024–2025) | **₦52.26B** (**70,111** cases, 2024) → **₦25.85B** (**67,518** cases, 2025); Lagos accounted for **63.43%** of national fraud activity | NIBSS industry-wide electronic fraud dataset across Nigerian banks & PSPs; **Published Jan 2026** | https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/ & https://punchng.com/digital-payment-fraud-drops-from-n52-26bn-to-n25-85bn-in-2025-nibss/ *(Directly fetched HTTP 200 on 2026-12-15)* | Covers all bank/PSP electronic fraud (2024 skewed by one ₦31.1B incident). Does not isolate IG/WhatsApp DM shopping scams; Lagos's 63.43% share also reflects its commercial volume concentration. |

> **Honest gap on Nigeria:** We do **not** have a regulator-published (CBN/NIBSS) **`[DIRECT]`** figure isolating Instagram/WhatsApp DM shopping fraud losses or Lagos vendor RTO losses in Nigeria.

---

## 3. Comparison Market — United Kingdom (UK Finance & Lloyds Bank)

| Tag | Metric | Exact Figure | Sample Size / Scope & Date | Exact Source URL & Retrieval Date | Caveat |
| --- | --- | --- | --- | --- | --- |
| **`[DIRECT]`** | Share of UK purchase scams originating on Meta platforms | **68%** (two-thirds, 2023 release) to **>70%** (2025 release) started on Meta-owned platforms (Facebook, Facebook Marketplace, Instagram, WhatsApp) | Lloyds Banking Group customer purchase-scam claims; **Published 2023 & 2025** | https://www.lloydsbankinggroup.com/media/press-releases/2023/lloyds-banking-group-2023/two-thirds-of-all-online-shopping-scams-now-start-on-facebook-and-instagram.html & https://www.lloydsbankinggroup.com/media/press-releases/2025/lloyds-bank-2025/top-five-purchase-scams-2025.html *(Retrieved 2026-12-15; page text not directly fetched via `curl`, verified via grounded `lloydsbankinggroup.com` search index)* | Single UK banking group's claims data (Lloyds), not full UK market; Faster Payments bank transfers; exact press-release body text should be re-verified directly in a browser before external publication. |
| **`[PROXY]`** | UK Authorised Push Payment (APP) purchase scams (2024) | **131,447** purchase scam cases (**70.7%** of **~186,000** APP fraud cases; down 16% YoY), **£87.1M** lost (+1% YoY), averaging **£662.62** per case (within **£450.7M** APP / **£1.17B** total fraud) | UK Finance *Annual Fraud Report 2025* (full-year 2024 across UK member banks); **Published May 2025** | https://www.ukfinance.org.uk/news-and-insight/press-release/fraud-report-2025-press-release *(Retrieved 2026-12-15; `ukfinance.org.uk` returns HTTP 403 to `curl`, verified via grounded search & published report tables)* | Covers all-channel bank-transfer purchase scams (websites, auction sites, social media), hence `[PROXY]`. UK PSR mandatory reimbursement (Oct 2024) differs from emerging markets. |

---

## 4. Seller-Side Demand — Return-to-Origin (RTO) & Failed-Delivery Cost (`[PROXY]`)

When buyers refuse to prepay strangers, merchants rely on Cash/Pay-on-Delivery (COD/POD). Because COD carries zero upfront commitment from the buyer, sellers absorb Return-to-Origin (RTO) losses (forward shipping + reverse logistics + wasted ad spend + locked stock).

| Tag | Metric | Exact Figure | Sample Size / Scope & Date | Exact Source URL & Retrieval Date | Caveat |
| --- | --- | --- | --- | --- | --- |
| **`[PROXY]`** | Indian e-commerce average & peak RTO rates | **20%–25%** average RTO rate, rising up to **~40%** depending on category, geography, and pin codes | GoKwik internal Indian D2C/e-commerce network data; **Published 2026-06-07** | https://www.gokwik.co/blog/what-is-return-to-origin-rto-in-ecommerce *(Directly fetched HTTP 200 on 2026-12-15)* | India D2C benchmark (not Nigeria); exact merchant count/order volume not disclosed on blog page. |
| **`[PROXY]`** | COD vs prepaid RTO gap & root causes | **20%–30%** RTO on COD orders vs **10%–15%** on prepaid orders (up to **40%** in fashion/footwear); **35%** ghost customers disappearing at delivery, **22%** incomplete/incorrect addresses | Shiprocket seller logistics analysis (India); **Retrieved 2026-12-15** | https://www.shiprocket.in/blog/rto-protection-for-sellers/ *(Directly fetched HTTP 200 on 2026-12-15)* | India logistics platform benchmark; seller pays both forward and reverse freight on every RTO. |
| **`[PROXY]`** | Merchant cost per failed first-time delivery | **8%** of US domestic first-time deliveries fail, costing merchants an average of **\$17.20** per failed order (**€14.69** in Germany); **68%** of businesses report failed/late deliveries as a significant cost | Loqate / GBG *Fixing Failed Deliveries* survey (**304** retail executives + **3,000+** consumers across US, UK, Germany); **Published 2021** | https://www.loqate.com/media/bjgbpizl/fixing-failed-deliveries-final.pdf *(Primary PDF verified HTTP 200 on 2026-12-15)* | 2020/2021 survey of formal US/UK/DE retailers; per-order Lagos dispatch cost differs, though double-freight economics are analogous. |

---

## 5. What Is NOT Proven Outside Nigeria (Honest Boundaries)

1. **Crypto/stablecoin checkout adoption where chargebacks exist:** FTC and UK Finance data prove the *trust gap*, **not** that US/UK buyers will use a Fiber/CKB wallet when card chargebacks and UK PSR reimbursement exist.
2. **Local fiat off-ramp fit:** Nigeria's beachhead thesis relies on USD-stablecoin holding + Naira off-ramp demand; this is **unproven** in India (free instant UPI), UK (Faster Payments), and US (cards).
3. **Doorstep delivery-code handover with third-party riders:** Unproven in field trials whether Lagos dispatch riders and buyers reliably inspect and exchange code `S` at handover (especially when packages are left with security/relatives).
4. **Zero-arbitration tolerance:** Pure Fiber hold invoices are binary (100% settle or 100% refund); market tolerance for zero-arbiter "wrong item" disputes is unproven globally.

---

## Second Market: Indonesia (Primary Sources Only)

Global social-commerce trust friction is not unique to Nigeria. Indonesia shows the same informal chat-to-COD pattern at scale:

| Source | Primary URL | Exact Figure / Finding | Tag | Caveat |
| :--- | :--- | :--- | :---: | :--- |
| **BPS — Statistik E-Commerce 2022** (Badan Pusat Statistik, pub. Dec 2022) | [bps.go.id](https://www.bps.go.id/id/publication/2022/12/19/d215899e13b89e516caa7a44/statistik-e-commerce-2022.html) | Survey of **15,677 businesses** across Indonesia; majority are informal sellers using instant messaging and social media, and **Cash on Delivery (COD)** is the most frequently used payment method. | `DIRECT` | 2022 survey covering 2021 business activity. **No primary Indonesian COD failure-rate figure exists** in BPS data (we deliberately exclude the 15–25% failed-COD claim circulated in secondary blogs). |
| **US Commercial Service (ITA) — Indonesia eCommerce Guide** | [trade.gov](https://www.trade.gov/country-commercial-guides/indonesia-ecommerce) | Forecasts Indonesia's social commerce market to reach **USD 22 billion in GMV by 2028**, driven by Instagram, TikTok, WhatsApp, and live-commerce channels. | `PROXY` | Market-size forecast (GMV), not a direct fraud-rate measurement. |
| **MicroSave Consulting (MSC) — Social Commerce Sellers in Indonesia (Sep 2025)** | [microsave.net](https://www.microsave.net/2025/09/11/the-landscape-and-financial-access-of-social-commerce-sellers-in-indonesia/) | Documents **off-platform transactions and operational/trust friction** among Indonesian MSME social sellers (chatting in messaging apps, manual bank-transfer screenshot checks, manual logistics, ghosting buyers, and zero platform dispute safeguards). | `DIRECT` | Qualitative/survey research on MSME social sellers; no national COD failure-rate percentage reported. |

---

## Why Would a Lagos Buyer or Vendor Hold a Digital Dollar? (IMF Primary Source)

- **IMF — "Stablecoins in Nigeria" (Jun 2026):** [imf.org](https://www.imf.org/en/news/articles/2026/06/16/stablecoins-in-nigeria) reports approximately **\$59 billion** in crypto-asset inflows to Nigeria between **July 2023 and June 2024**, and notes that Nigeria has accounted for **about 60%** of sub-Saharan Africa's stablecoin inflows since 2019.
- **Phase 1 beachhead reality (both buyer & vendor):** Carly does **not** assume everyday Lagos buyers hold volatile CKB. Phase 1 starts with the crypto-native buyers who *already* hold dollar stablecoins (USDT/USDC) to hedge Naira depreciation and already pay Lagos gadget vendors (such as BurnaGadget and Gizmo) in crypto — funding a Fiber stablecoin (`xUDT`) channel from the wallets or exchanges they already use. **Honest boundary:** Carly today is **CKB Testnet only** — mainnet is not live, and Phase 1 depends on Fiber mainnet, a liquid mainnet stable asset, and a licensed Nigerian on/off-ramp partner, **none of which are built in this demo**.
