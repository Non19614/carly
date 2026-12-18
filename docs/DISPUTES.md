# Disputes & Residual Risk (`docs/DISPUTES.md`)

Carly is a payment protocol with a refundable-until-dispatch delivery deposit, **not an arbitrator**. I do not inspect parcels, hold a dispute desk, or decide who is telling the truth.

## Threat model (plain truth)

- **Goods are never at risk if the rider follows the handover rule** — **"no handover until the screen shows `Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL`"** — which is the exact same rule as Cash on Delivery (don't hand over the box before cash is in hand).
- **The deposit exists only to pay the wasted dispatch trip.** It is strictly bounded to **`min(declared dispatch cost, 20% of order)`** (optional lower cap `10%`). Higher uncapped tiers (`35%` / `50%`) were intentionally removed because letting an unverified seller claim half the order on self-asserted dispatch re-creates the upfront-transfer scam Carly exists to prevent.
- **Buyer's worst-case loss:** the declared dispatch cost (capped at `20%` of the order) if the seller falsely marks dispatched or sends the wrong item. The goods payment itself cannot be taken without the buyer's delivery code (`S₂`).
- **Seller's worst-case loss:** physical theft if the buyer snatches the parcel during inspection and refuses to give the code — identical to Cash on Delivery.

---

## BurnaGadget's objection (verbatim)

During our Ikeja, Lagos testnet walkthrough (2026-12-16, [`docs/OUTSIDE_TESTERS.md`](OUTSIDE_TESTERS.md)), **BurnaGadget** asked:

> **"what if there is a dispute?"**

**Our answer:**
1. **Before physical handover:** Inspection happens with the rider standing there. If the gadget is wrong or damaged, the buyer keeps the code private and hands the box back to the rider. The goods hold refunds (`0%` fee). If the buyer refuses to share the code, the rider does not leave the item.
2. **Dispatch deposit covers the rider's trip, not the whole item:** The deposit is `min(declared dispatch cost, 20%)` and stays 100% refundable until dispatch. It compensates the seller for a wasted trip without exposing the buyer to an upfront-payment scam.
3. **Public cryptographic seller record:** Sellers sign orders with a persistent P-256 key (`sellerId`) linked from their Instagram/WhatsApp bio. `/verify` and `#/s/<sellerId>` show protocol-provable counts only: settled orders (own wallet, excluding demo/benchmark orders), refunded pre-dispatch, and refunded post-dispatch — with zero buyer identity. Both buyer and seller can attach short neutral statements anchored on CKB Testnet L1.
4. **What Carly still cannot do:** If a buyer physically snatches the item without giving the code, or if a seller ships a hidden defect that only shows up the next day, Carly cannot reverse a settled Fiber payment or adjudicate physical reality.

---

## Three failure cases: what Carly does, does not do, and who bears the loss

| Case | What Carly does | What Carly does NOT do | Who bears the loss |
| :--- | :--- | :--- | :--- |
| **1. Buyer refuses to share the code at the doorstep** | Rider keeps the parcel and returns it to the seller. Seller keeps the settled dispatch deposit (`min(dispatch cost, 20%)`) to cover the wasted rider trip. Goods hold cancels or expires (`0%` fee). | Carly cannot force-release the goods hold without `S₂`, and cannot prevent physical theft if the rider hands over the parcel before seeing `SAFE TO HAND OVER`. | **Nobody loses goods** if the rider waits for `SAFE TO HAND OVER`; if the parcel is physically snatched, **the seller** bears the physical theft (identical to COD). |
| **2. Seller ships the wrong or damaged item** | Buyer inspects at the doorstep, keeps `S₂` private, and hands the parcel back to the rider. Goods hold cancels or auto-refunds at expiry (`0%` fee). Both sides can attach L1-anchored neutral statements on `/verify`. | Carly cannot verify what was inside the box or force the seller to return the already-settled dispatch deposit. | **The buyer** loses at most the declared dispatch cost (capped at `20%`), while keeping 100% of the goods payment. |
| **3. Rider never arrives (seller never dispatches or delivery fails)** | If the seller never dispatches, the buyer cancels pre-dispatch (`POST /cancel-pre-dispatch`) and gets 100% of both deposit and goods back (`0%` fee). If the seller falsely marked dispatched without shipping, the goods hold still auto-refunds under the capped TLC expiry (`window + 4h`). | Carly cannot track GPS or verify whether a rider actually left the shop. | **Nobody** if cancelled before dispatch. If a dishonest seller falsely claims dispatch without shipping, **the buyer** loses at most the declared dispatch cost while recovering 100% of the goods hold, and the seller's `/verify` history records a post-dispatch refund. |

---

## Roadmap (not built)

These mechanisms are **NOT BUILT** in this hackathon submission:

- **Timed release window after rider scan with auto-release unless disputed (NOT BUILT):** After a verified doorstep scan, start a short timer (e.g., 30 minutes) that auto-releases payment to the seller unless the buyer actively triggers a dispute hold.
- **Rider-signed delivery attestation (NOT BUILT):** A cryptographic signature from a registered dispatch rider's device confirming physical handover/rejection, written into the `/verify` log.
