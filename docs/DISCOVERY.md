# Customer Validation, Field Protocol & Dispatch Deposit Fairness (`docs/DISCOVERY.md`)

> **Honest Status Disclosure (2026-12-17):**
> - **Verified Lagos vendor / buyer / rider field interviews completed before the December 18, 2026 submission deadline:** **`0`** (insufficient time to recruit and interview verified Lagos commercial participants before submission).
> - **Actual external testing completed to date:** 5 unverified Discord testers + 1 unguided friend walkthrough ([`docs/OUTSIDE_TESTERS.md`](OUTSIDE_TESTERS.md)), which caught and fixed a real native phone-camera QR scanning bug (commits `df49638` and `5da2e06`).
> - **Zero fabricated responses:** No synthetic testimonials, pilot commitments, or invented customer counts appear anywhere in this repository. The interview guides, evidence template, and physical delivery test protocol below are ready for the 30-day post-hackathon validation sprint.

---

## 1. Target Participant Plan (First 30 Days Post-Submission)

- **5 Lagos Instagram / WhatsApp vendors** (prioritizing gadget, sneaker, and fashion merchants who already use same-day dispatch riders and/or accept USDT/USDC).
- **3 Lagos social-commerce buyers** (people who have ordered from IG/WhatsApp vendors in the past 6 months).
- **2 Lagos same-day dispatch riders** (who currently handle waybills and doorstep handovers).

---

## 2. Natural Interview Questions (No Pitch First)

### A. Vendors (5 Instagram / WhatsApp Sellers)
1. **Existing payment methods:** *How do your customers normally pay you today (bank transfer, OPay/Moniepoint, Paystack link, cash on delivery, or USDT/USDC)?*
2. **Customer distrust of upfront transfers:** *How often do new DM customers back out when you ask them to pay before dispatch?*
3. **Cash-on-delivery failures & wasted dispatch costs:** *When you allow pay-on-delivery, how often does a buyer vanish or reject the parcel, and how much do you lose on rider fees each month?*
4. **Wrong-item / size disputes:** *Tell me about the last time a customer complained that an item was the wrong size, colour, or quality — how was it resolved?*
5. **Current transaction fees & settlement speed:** *What fees do you pay today on transfers or payment links, and how fast do you need funds in Naira?*
6. **Stablecoin acceptance:** *Do you already accept USDT/USDC from any buyers? If not, what would it take for you to accept a dollar stablecoin that settles to Naira?*
7. **Willingness to use Carly & pay 0.5%:** *If a buyer locked payment up front so you knew the money was real, your rider deposit was protected, and you paid 0.5% only on delivered orders (0% on cancelled orders), would you actually send that link in DMs? What would still stop you from using it?*

### B. Buyers (3 Social-Commerce Shoppers)
1. **Previous negative experiences:** *Tell me about the last time an Instagram or WhatsApp order went wrong (wrong size, fake item, or seller stopped replying).*
2. **Trust & upfront payment:** *What makes you hesitate before transferring money to a vendor you haven't bought from before?*
3. **Release code understanding:** *If your money stayed locked until you inspected the parcel and showed the rider a QR/code, would that feel safer or too complicated?*
4. **Dispatch deposit & refund concerns:** *How would you feel about a small dispatch deposit (up to 20%) that is refundable before dispatch, but kept by the seller if you reject the parcel after the rider arrives?*
5. **Stablecoin comfort:** *Do you already hold USDT/USDC or use a crypto wallet? If not, would you use a link that required crypto, or only Naira?*

### C. Dispatch Riders (2 Lagos Same-Day Riders)
1. **Handover procedure today:** *Walk me through what happens at the customer's gate — do customers usually open the parcel before paying or signing?*
2. **Failed deliveries & return logistics:** *When a customer rejects an item or doesn't pick up their phone, who pays for the return trip and how long do you wait?*
3. **QR verification & connectivity:** *If you scanned a QR code on the customer's phone and waited 1–2 seconds for a green "Payment confirmed — safe to hand over" screen before leaving the parcel, would that work with your phone and mobile data?*

---

## 3. Evidence Collection Template (Post-Submission Field Log)

Record every response verbatim, including negative feedback and objections. Explicitly distinguish **polite interest** from **actual adoption** (sending a real link or completing a test order).

```markdown
### Interview #[N]
- **Date (YYYY-MM-DD):**
- **Role & Segment:** (Vendor [category] / Buyer / Rider · Lagos area)
- **Already uses stablecoins?** (Yes / No)
- **Channel:** (In-person / WhatsApp / IG DM / Phone)
- **Consent to quote anonymously?** (Yes / No)
- **Key pain points (verbatim):**
  >
- **Willingness to use Carly / pay 0.5%:** (Polite interest only / Willing to test / Declined — why?)
- **Top objections & adoption barriers (do NOT edit out):**
  >
- **Concrete product change suggested by this interview:**
  >
```

---

## 4. Physical Delivery Demonstration Protocol (Testnet Assets)

> **Label:** All financial transactions in this demonstration use **CKB Testnet (`test CKB` / `test TUSD`)** with zero real-world fiat value.

### Run 1 — Successful Physical Handover
1. **Seller (Phone 1):** Opens Carly `#/create`, enters a real physical item (e.g., sneakers/shirt), `100 test CKB` total (`10 test CKB` dispatch deposit), and sends the Pay-Safely link to the Buyer on WhatsApp.
2. **Buyer (Phone 2):** Opens the link, locks funds from their browser wallet, and shows the locked slip + QR delivery code.
3. **Seller (Phone 1):** Confirms status is `LOCKED`, taps **Mark dispatched & claim deposit**, hands physical parcel to Rider.
4. **Rider (Phone 3 — no seller token):** Brings parcel to Buyer. Buyer opens and inspects the physical item.
5. **Handover:** Buyer lets Rider scan the QR (or enter the `CARLY-...` code). Rider taps **Confirm payment & authorize handover**, waits for **`Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL`**, and hands over the parcel.
6. **Settlement:** Seller confirms `0.45 test CKB` fee (0.5% on 90 CKB goods) and withdraws `99.548 test CKB` to an external `ckt1...` wallet.

### Run 2 — Rejected Physical Delivery
1. **Seller (Phone 1):** Creates a `50 test CKB` (`5 test CKB` deposit) link and intentionally sends a mismatched item.
2. **Buyer (Phone 2):** Locks funds; Seller dispatches (5 CKB deposit settles).
3. **Doorstep Rejection:** Buyer inspects the wrong item, **keeps the delivery code private**, and returns the parcel to the Rider.
4. **Refund:** Seller voids/cancels the goods hold (`REFUNDED`) — `45 test CKB` returns to Buyer with `0%` platform fee; Buyer and Seller may each attach a timestamped neutral statement to `/verify`.

---

## 5. Dispatch Deposit Fairness Policy Analysis

### The real trade-off (stated honestly)
Under Carly's current two-hold design (`H₁` dispatch deposit + `H₂` goods hold), once the seller marks dispatched (`S₁` settles `H₁`), the seller retains the dispatch deposit even if the buyer rejects the parcel because the seller sent a **wrong or damaged item**.

**Why Carly does not pretend to arbitrate this automatically:** A payment protocol cannot verify physical reality inside a cardboard box without introducing a trusted human arbitrator (which creates high operational cost, slow dispute resolution, and custodian liability). Carly therefore does **not** claim it can independently determine who is telling the truth.

### How each of the 6 real-world scenarios is handled

| Scenario | Goods Hold (`H₂`) | Dispatch Deposit (`H₁`, ≤ 20%) | Platform Fee | Notes |
| :--- | :--- | :--- | :---: | :--- |
| **1. Buyer cancels before dispatch** | Refunded to buyer (`CANCELLED`) | Refunded to buyer (`CANCELLED`) | `0%` | Enforced via `POST /cancel-pre-dispatch` (blocked once dispatched). |
| **2. Buyer no-show at doorstep** | Cancelled or auto-refunds at expiry | Retained by seller (`SETTLED`) | `0%` | Protects seller against wasted Lagos rider fees. |
| **3. Buyer rejects a correct item** | Cancelled or auto-refunds at expiry; rider returns parcel | Retained by seller (`SETTLED`) | `0%` | Covers seller's dispatch cost on return-to-origin (RTO). |
| **4. Seller sends an incorrect item** | Refunded to buyer (buyer withholds `S₂`); rider returns parcel | **Currently retained by seller** (known trade-off) | `0%` | Buyer & seller can attach L1-anchored neutral statements on `/verify`. |
| **5. Goods arrive damaged** | Refunded to buyer (buyer withholds `S₂`); rider returns parcel | **Currently retained by seller** (known trade-off) | `0%` | Same neutral-statement transparency; seller's public `/verify` record reflects unresolved/cancelled orders. |
| **6. Failed delivery (rider/address issue)** | Cancelled or auto-refunds at expiry | Retained by seller if already dispatched | `0%` | Seller can re-dispatch or cancel goods hold immediately. |

### Simplest practical improvements (no complex arbitration)
1. **Already live today:**
   - Hard **20% cap** on dispatch deposit (and default `min(dispatch cost, 20% of order)`), plus **`0` deposit option** for repeat/trusted buyers.
   - **Pre-dispatch buyer cancel** refunds 100% of both deposit and goods before the seller dispatches.
   - **Two-sided timestamped neutral statements** anchored to CKB L1 (now live in both Buyer and Seller UIs as of Phase 4), giving buyers public visibility if a vendor repeatedly ships wrong items.
2. **Proposed post-pilot enhancement (only if vendor/buyer interviews confirm demand):**
   - **Voluntary Seller Deposit Refund button:** Allows an honest seller who accidentally shipped the wrong size/item to refund the settled dispatch deposit back to the buyer in one tap (preserving goodwill and a clean `/verify` record without requiring third-party arbitration).
