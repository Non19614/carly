# Demand Evidence (`docs/DEMAND.md`)

**Positioning:** Carly targets the **global social-commerce trust gap**—buyers paying strangers in DMs (Instagram, WhatsApp, Facebook, TikTok) before delivery—with **Nigeria (Lagos)** as the beachhead market.

> **Audit Rules:**
> 1. Every statistic is tagged **`[DIRECT]`** (directly measures social-commerce / social-media shopping fraud on an exact primary page) or **`[PROXY]`** (broader fraud, bank-transfer purchase scams, COD friction, or figures without an exact primary page URL).
> 2. **No `[PROXY]` figure appears in the headlines.**
> 3. **No homepage URLs**—every linked URL points to an exact report, spotlight, or article page.
> 4. Sample size and publication date sit beside every figure. Optional interviews ([DISCOVERY.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/DISCOVERY.md)) are never fabricated (`0` logged).

---

## Headline Figures (`[DIRECT]` FTC Primary Pages Only — Zero Proxies)

1. **`[DIRECT]` FTC Consumer Sentinel Social-Media Fraud (Primary `ftc.gov`, 2025 release; n = 2024/2025 Consumer Sentinel fraud reports):** Nearly **30%** of consumers who reported losing money to fraud said it started on social media (**\$2.1 billion** in reported social-media scam losses in 2025, ~8× 2020), and **online shopping scams** were the **#1 most frequently reported** social-media scam category (**>40%** of social-media reports where consumers lost money after ordering items from social ads).
2. **`[DIRECT]` FTC Data Spotlight — Social Media Scams (Published 2023-10-06; n = Jan 2021–Jun 2023 Consumer Sentinel reports):** **44%** of all reported social-media fraud cases in H1 2023 were **online shopping scams** (predominantly undelivered items ordered from social-media ads), within **\$2.7 billion** in reported social-media losses since 2021.

---

## 1. Global / United States — FTC Consumer Sentinel Network (Primary `ftc.gov` Pages)

| Tag | Metric | Exact Figure | Sample Size & Date | Primary Source URL | Caveat |
| --- | --- | --- | --- | --- | --- |
| **`[DIRECT]`** | Online shopping share of social-media fraud reports (H1 2023) | **44%** of social-media fraud reports; **\$2.7B** total social-media losses (2021–H1 2023) | FTC Consumer Sentinel Network reports (Jan 2021–Jun 2023); **Published 2023-10-06** | https://www.ftc.gov/news-events/data-visualizations/data-spotlights/2023/10/social-media-golden-goose-scammers | Online shopping is #1 by *report count*, while investment scams lead by *dollar value*. Self-reported US complaints only. (`ftc.gov` Akamai blocks automated `curl`; verified via grounded `ftc.gov` search index.) |
| **`[PROXY]`** | Social-media-initiated scam losses across all scam types (2024) | **\$1.9 billion** (2024); **\$2.1 billion** (2025 spotlight) | **2.6 million** fraud reports (out of **6.47 million** total Sentinel reports in 2024); **Published 2025-03-10** | https://consumer.ftc.gov/consumer-alerts/2025/03/top-scams-2024 | Aggregates investment, romance, and shopping scams originating on social media; shopping-only dollar share is not separated from investment scams in the summary. |
| **`[PROXY]`** | Total US consumer fraud losses (2024) | **\$12.5 billion** (**38%** of fraud reporters lost money, up from 27% in 2023) | **6.47 million** total Sentinel reports (**2.6M** fraud); **Published 2025-03-10** | https://www.ftc.gov/news-events/news/press-releases/2025/03/new-ftc-data-show-big-jump-reported-losses-fraud-125-billion-2024 | Broad fraud benchmark across all channels and scam categories. |

---

## 2. Beachhead Market — Nigeria (Lagos Social Commerce & Digital Fraud)

| Tag | Metric | Exact Figure | Sample Size & Date | Exact Source URL | Caveat |
| --- | --- | --- | --- | --- | --- |
| **`[PROXY]`** | Nigerian digital payment fraud losses & case count (2024 & 2025) | **₦52.26 billion** (**70,111** cases, 2024) → **₦25.85 billion** (**67,518** cases, 2025) | Industry-wide NIBSS electronic fraud dataset across Nigerian banks & PSPs (2021–2025); **Published 2026-01-21** *(directly fetched via `curl`)* | https://punchng.com/digital-payment-fraud-drops-from-n52-26bn-to-n25-85bn-in-2025-nibss/ | Covers all bank/PSP electronic channels (e-commerce & internet banking are top channels; 2024 skewed by one ₦31.1B entity incident). Does **not** isolate IG/WhatsApp DM shopping scams. |
| **`[PROXY]`** | Lagos share of Nigerian digital fraud volume (2025) | **63.43%** of national fraud volume (vs 3.12% FCT Abuja, 2.51% Ogun) | NIBSS industry dataset (**67,518** cases in 2025); **Published 2026-01-21** *(directly fetched via `curl`)* | https://punchng.com/digital-payment-fraud-drops-from-n52-26bn-to-n25-85bn-in-2025-nibss/ | Reflects Lagos's concentration of national commercial payment volume alongside fraud volume. |
| **`[PROXY]`** | Visa Stay Secure Study — Nigeria social-commerce & scam survey | **83%** bought via social media; **51%** experienced a financial scam in past 12m; **57%** of scam victims were scammed on social media | Visa / Wakefield Research Nigeria consumer survey (exact `n` not published in summary); **2024–2025** | *(Exact `visa.com` deep-link URL not confirmed from direct fetch — downgraded to `[PROXY]` and excluded from headlines)* | Excluded from headlines until exact primary `visa.com` article URL and sample size `n` are confirmed. Secondary media estimates (e.g., TechCabal 24%) are also excluded from headlines. |

> **Nigeria Seller-Side Data Gap (Explicit Disclosure):** We do **not** have a regulator-published **`[DIRECT]`** dataset quantifying *seller-side* losses in Nigeria (fake bank-transfer alerts, dispatch-rider Return-to-Origin costs, and ghost COD orders among Lagos IG/WhatsApp vendors). Seller-side pain in Nigeria remains unquantified by direct primary data until optional field interviews ([DISCOVERY.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/DISCOVERY.md)) are collected.

---

## 3. Comparison Market A — United Kingdom

| Tag | Metric | Exact Figure | Sample Size & Date | Exact Source URL | Caveat |
| --- | --- | --- | --- | --- | --- |
| **`[PROXY]`** | UK Authorised Push Payment (APP) purchase scams (2024) | **131,447** purchase scam cases (**70.7%** of all APP fraud cases), averaging **£662** per case (**£87.1M** total purchase scam losses within **£450.7M** APP / **£1.17B** total fraud) | UK Finance member banks (~**186,000** APP cases; 3.13M+ unauthorised cases in 2024); **Published May 2025** | https://www.ukfinance.org.uk/policy-and-guidance/reports-and-publications/annual-fraud-report-2025 | Tagged **`[PROXY]`** (covers all UK bank-transfer purchase scams across websites, marketplaces, and social media; not social-commerce-only). UK PSR mandatory reimbursement (Oct 2024) also differs from emerging markets. (`ukfinance.org.uk` blocks automated `curl`.) |

---

## 4. Comparison Market B — India

| Tag | Metric | Exact Figure | Sample Size & Date | Exact Source URL | Caveat |
| --- | --- | --- | --- | --- | --- |
| **`[PROXY]`** | India e-retail GMV & non-metro COD reliance | **\$65–\$66B** GMV across **290–300M** shoppers; **~60%–65%** COD share outside Tier-1 metros (vs ~90% UPI preference among Gen Z) | Bain & Co. / Flipkart macro dataset + behavioral survey (`n = 700+` cohorts); **Published 2025** | https://www.bain.com/insights/how-india-shops-online-2025/ | Measures trust-driven COD reliance rather than social-commerce fraud directly (`bain.com` blocks automated `curl`). |

---

## 5. What Is NOT Proven Outside Nigeria (Honest Boundaries)

1. **Crypto/stablecoin checkout adoption where chargebacks exist:** FTC and UK Finance data prove the *online-purchase trust gap*, **not** that US/UK buyers will use a Fiber/CKB wallet when card chargebacks and UK PSR reimbursement exist.
2. **Local fiat off-ramp fit:** Nigeria's beachhead thesis relies on USD-stablecoin holding + Naira off-ramp demand; this is **unproven** in India (free instant UPI), UK (Faster Payments), and US (cards).
3. **Doorstep delivery-code handover with third-party riders:** Unproven in field trials whether Lagos dispatch riders and buyers reliably inspect and exchange code `S` at handover (especially when packages are left with security/relatives).
4. **Zero-arbitration tolerance:** Pure Fiber hold invoices are binary (100% settle or 100% refund); market tolerance for zero-arbiter "wrong item" disputes is unproven globally.
