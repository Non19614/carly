# Disputes & Residual Risk (`docs/DISPUTES.md`)

Carly is a payment protocol with a refundable-until-dispatch deposit, **not an arbitrator**. I do not inspect parcels, hold a dispute desk, or decide who is telling the truth.

That leaves a real residual risk I want to state plainly: **a determined buyer who somehow takes physical possession of the parcel before the rider checks the code can still keep the goods for the price of the deposit.** Open-box inspection in the rider's presence before handover and seller-selectable commitment tiers (`10%`, `20%`, `35%`, `50%`) reduce that incentive, but they do not eliminate it.

---

## BurnaGadget's objection (verbatim)

During our Ikeja, Lagos testnet walkthrough (2026-12-16, [`docs/OUTSIDE_TESTERS.md`](OUTSIDE_TESTERS.md)), **BurnaGadget** asked:

> **"what if there is a dispute?"**

**Our answer:**
1. **Before physical handover:** Inspection happens with the rider standing there. If the gadget is wrong or damaged, the buyer keeps the code private and hands the box back to the rider. The goods hold refunds (`0%` fee). If the buyer tries to withhold the code, the rider does not leave the item.
2. **Choosing the right deposit for high-value items:** For a phone or laptop, a 10% deposit is small, so sellers can now set a `10%`, `20%`, `35%`, or `50%` commitment deposit (default remains `min(dispatch cost, 20%)`). The buyer sees the exact forfeit amount before locking, and the deposit stays 100% refundable until dispatch.
3. **Public neutral record:** Every code submission (including wrong codes) writes a timestamped `HANDOVER_ATTEMPT` event with zero secret material to the hash-chained log on `/verify`. Both buyer and seller can attach short neutral statements anchored on CKB Testnet L1, and `/verify` shows per-seller counts of settled orders, cancelled/expired orders, and orders expired after a handover attempt (with zero buyer identity).
4. **What Carly still cannot do:** If a buyer walks away with the item without giving the code, or if a seller ships a hidden defect that only shows up the next day, Carly cannot reverse a settled Fiber payment or adjudicate physical reality.

---

## Three failure cases: what Carly does, does not do, and who bears the loss

| Case | What Carly does | What Carly does NOT do | Who bears the loss |
| :--- | :--- | :--- | :--- |
| **1. Buyer keeps the goods and withholds the code** | Seller keeps the settled dispatch/commitment deposit (`10%`, `20%`, `35%`, or `50%` tier). Any code attempt is logged as `HANDOVER_ATTEMPT` on `/verify`, and the order shows as expired after a handover attempt if unrevealed. | Carly cannot force-release the goods hold without `S₂`, and cannot physically recover the parcel from the buyer. | **The seller** bears the goods value minus the deposit (that is why the rider must wait for `Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL` before leaving the item). |
| **2. Seller ships the wrong or damaged item** | Buyer inspects at the doorstep, keeps `S₂` private, and returns the parcel to the rider. Goods hold cancels or auto-refunds at expiry (`0%` fee). Both sides can attach L1-anchored neutral statements on `/verify`. | Carly cannot verify what was inside the box or force the seller to return the already-settled dispatch deposit. | **The buyer** loses the dispatch/commitment deposit if the seller already dispatched (`S₁` settled), while keeping 100% of the goods payment. |
| **3. Rider never arrives (seller never dispatches or delivery fails)** | If the seller never dispatches, the buyer cancels pre-dispatch (`POST /cancel-pre-dispatch`) and gets 100% of both deposit and goods back (`0%` fee). If the seller falsely marked dispatched without shipping, the goods hold still auto-refunds under the capped TLC expiry (`window + 4h`). | Carly cannot track GPS or verify whether a rider actually left the shop. | **Nobody** if cancelled before dispatch. If a dishonest seller falsely claims dispatch without shipping, **the buyer** loses the deposit while recovering the goods hold, and the seller's `/verify` history records an unresolved/expired order. |

---

## Roadmap (not built)

These two mechanisms would narrow the residual buyer-withholds-code window further, but are **NOT BUILT** in this hackathon submission:

- **Timed release window after rider scan with auto-release unless disputed (NOT BUILT):** After a verified doorstep scan, start a short timer (e.g., 30 minutes) that auto-releases payment to the seller unless the buyer actively triggers a dispute hold.
- **Rider-signed delivery attestation (NOT BUILT):** A cryptographic signature from a registered dispatch rider's device confirming physical handover/rejection, written into the `/verify` log alongside `HANDOVER_ATTEMPT`.
