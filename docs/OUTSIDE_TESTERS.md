# Outside Tester Feedback (`docs/OUTSIDE_TESTERS.md`)

Only real, unedited external test reports are logged here. No synthetic or fabricated entries.

---

## Sessions 1–5 — Unverified Discord Testers (2026-12-17)

- **Channel:** Discord (builder shared the live test link in a public channel).
- **Sample size:** `n = 5` people tried the live link.
- **Role / location:** Unknown (not verified as Lagos social-commerce buyers or sellers).
- **Consent for naming:** None requested; kept anonymous.
- **Verbatim / observed feedback:**
  - One tester reported that when she scanned the buyer's delivery QR code with her native phone camera, it showed a raw hex string and offered to redirect to Google Search instead of opening Carly.
- **Root cause & fix shipped:**
  - `web/main.js` had encoded `secret.preimageHex` (`0x...`) as plain text in the QR code.
  - Fixed in commits `df49638` and `5da2e06` so the QR encodes `${location.origin}/#/seller/${orderId}?code=${deliveryCode}` (inside the `#` URL hash fragment, so it is never sent to the server, preserving Invariant 7).
  - Verified on physical iPhone Safari camera: scanning now opens the Seller Handover screen with the release code pre-filled and strips `?code=` from the address bar immediately.

---

## Session 6 — Unguided Friend Walkthrough (2026-12-17)

- **Channel:** In-person / direct link (`https://carly-five.vercel.app`), handed over with no explanation.
- **Sample size:** `n = 1` friend (not a verified Lagos commercial vendor).
- **Consent for naming:** Kept anonymous.
- **Observed result:** Completed the flow without complaints after the turn-tracker, plain `"delivery code"`, and pre-lock warning updates.

---

## Session 7 — BurnaGadget (Ikeja, Lagos Gadget Vendor, 2026-12-16)

- **Business & location:** **BurnaGadget** — sells digital gadgets (phones, MacBooks, monitors) in **Ikeja, Lagos**; uses Instagram actively for sales; already familiar with crypto payments.
- **Test scope:** CKB Testnet walkthrough (`https://carly-five.vercel.app`, no real money moved).
- **What he tested:** Created a Pay-Safely link and walked through both the seller/delivery handover flow and the buyer checkout flow to evaluate whether it solves buyer-seller trust.
- **Feedback:**
  - Described the end-to-end flow as **"really smooth"**.
  - **Key friction / objection:** Raised the question of **what happens if there is a dispute** — this directly prompted us to tighten and clarify the delivery window / time-frame bounds, open-box pre-handover rules, and neutral protocol statements.

---

## Session 8 — Gizmo Stores (Ikeja, Lagos Gadget Vendor, 2026-12-16–17)

- **Business & location:** **Gizmo Stores** — digital gadget store in **Ikeja, Lagos** (female founder); already has clients who pay in crypto.
- **Test scope:** CKB Testnet walkthrough (`https://carly-five.vercel.app`, no real money moved).
- **What she tested:** Tested the live Carly flow end-to-end and understood the workflow immediately.
- **Feedback:**
  - Expressed strong interest in mainnet launch: **"can't wait for the mainnet so as to start using it for her clients that pay in crypto"** because it would increase buyer trust.
  - **Key operational constraint flagged:** Noted that **dispatch riders will need brief education/onboarding** on how the delivery-code handover works in practice.

---

## Fee Follow-up — BurnaGadget and Gizmo Stores (reported 2026-12-18)

- **Question:** “Would you pay 0.5%? What deposit level would you set?”
- **Source:** Builder's account of both vendors' responses; individual verbatim replies were not supplied.
- **Builder's wording, describing both answers:** “they both said they don't have issues paying 0.5% that it's very ok and affordable”
- **BurnaGadget:** Reportedly comfortable paying the 0.5% fee and considers it affordable.
- **Gizmo Stores:** Reportedly comfortable paying the 0.5% fee and considers it affordable.
- **Evidence limit:** These are stated willingness-to-pay responses, not completed paid transactions or measured repeat usage. The quote above is the builder's report, not a verbatim quote from either vendor.
- **Delivery-cost follow-up (builder's report):** Both vendors explained that delivery cost depends on distance and product size, and that the delivery rider usually quotes the amount. No single fixed delivery amount was supplied.
- **Builder's wording on product size and pricing:** “yes but also determine the product how big it is and most times they said it's delivery riders that says the amount for the delivery”
- **Product implication (interpretation):** Support an order-specific dispatch amount based on the rider's quote. This feedback explains how delivery is priced; it does not establish acceptance of the deposit's refund/retention terms or the current percentage caps.
- **Current protocol policy:** The dispatch deposit is refundable before dispatch and retained by the seller once dispatched and settled under the disclosed policy. The default is the lower of declared dispatch cost and 20% of the order value; the seller may select a lower 10% cap. Carly takes no fee on this deposit. A rider's quote may exceed the allowed deposit.

---

## Open Work

- Expanded closed pilot (10–20 Lagos social-commerce vendors) with real-world doorstep rider handovers once Fiber mainnet and a liquid stable asset are live.
