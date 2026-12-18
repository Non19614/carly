# Competitive Comparison (`docs/COMPETITORS.md`)

Only payment methods and providers with verifiable public pricing URLs are included below.

| Alternative | Cited Pricing / Source | Buyer Protection (Wrong / Non-Delivery) | Seller Protection (Ghost Buyer / Wasted Rider) | Speed to Settle | Where Alternative Beats Carly Today |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Upfront Bank Transfer (NIP)** | Free–₦50 per transfer (Nigerian bank NIP schedule) | **None** — irreversible once sent; buyer bears 100% scam risk | **High** — cash in bank before dispatch | Instant | Universal Naira adoption; zero wallet setup |
| **Cash on Delivery (COD)** | ₦0 gateway fee; seller absorbs ₦3,000–₦6,000 wasted rider fee on refusal | **High** — buyer inspects before paying | **Low** — ghost buyers & refusals drain rider fees | Hours–days (rider cash remittance) | Works for Naira-only shoppers with no crypto |
| **Paystack Payment Links** | `1.5% + ₦100` local cards/transfers (capped at `₦2,000`; `₦100` waived under `₦2,500`) — [paystack.com/pricing](https://paystack.com/pricing) | **Low for DM goods** — standard checkout, not delivery-gated; disputes require bank chargeback | **High** — paid upfront before dispatch | T+1 business day | Native NGN cards/bank transfer, familiar brand |
| **Flutterwave Payment Links** | `1.4%` local transactions (capped at `₦2,000`) — [flutterwave.com/ng/pricing](https://flutterwave.com/ng/pricing) | **Low for DM goods** — upfront payment, no doorstep code gate | **High** — paid upfront before dispatch | T+1 business day | Native NGN rails, wide merchant distribution |
| **PayScrow (Nigeria Escrow)** | Published fee tiers (`~1.5%–3%` by transaction size, check live schedule) — [payscrow.net](https://payscrow.net/) | **High** — custodial fiat escrow with human dispute resolution | **Medium–High** — funds held in bank escrow | Manual release / bank settlement | Handles Naira fiat + human arbitration |
| **Carly (CKB Fiber Hold Invoices)** | `0.5%` on settled goods only (`[ASSUMPTION]`, testnet only); `0%` on cancels/expired/deposits | **High (cryptographic)** — funds locked in Fiber hold; seller cannot settle without buyer's `S₂` code; auto-refunds at expiry | **High** — buyer funds provably locked before dispatch; `min(dispatch cost, 20%)` deposit covers wasted trip | Instant off-chain Fiber settlement (~1–2s) | **Testnet only today**; requires stablecoins (no Naira off-ramp yet); no human arbitration |

## Carly's specific wedge

Bank transfers and Paystack/Flutterwave protect the **seller** (upfront payment) while leaving DM buyers exposed to scams. COD protects the **buyer** while bleeding **sellers** on wasted dispatch trips. Carly sits in the middle: the buyer's payment is **cryptographically locked before dispatch**, the rider's trip is covered by a **bounded dispatch deposit**, and the goods payment releases **only when the buyer reveals their code after doorstep inspection**.
