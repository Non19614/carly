# Plain-English Copy Deck (`docs/COPY_DECK.md`)

This deck records the reviewed core payment copy. Technical protocol fields remain in the collapsible Technical details drawer. The complete before/after source inventory, including unchanged strings and dynamic message templates, is in [COPY_CATALOG.md](COPY_CATALOG.md) and [the machine-readable catalog](../fixtures/copy_catalog.json). The table below summarizes the reviewed payment copy.

| Screen / Element | Before | After | Who gets the money & when |
| :--- | :--- | :--- | :--- |
| **Buyer pre-lock summary** | `Locked until your parcel arrives. Only you hold the delivery code.` | `Your money stays locked until your parcel arrives. Only your delivery code can release it to the seller.` | Seller gets paid only when buyer shares code after inspection. |
| **Buyer deposit rule** | `Exact forfeit if rejected after dispatch: 35% tier — kept by seller...` | `Dispatch deposit: min(dispatch cost, 20%) — 100% refundable until seller dispatches; covers rider trip if you reject after dispatch.` | Buyer gets 100% back if cancelled before dispatch; seller keeps only the declared dispatch cost if rejected after dispatch. |
| **Buyer missing secret / other device** | `Different device or cleared storage: This browser does not hold the delivery code...` | `Your money is safe; it refunds automatically at <local time> unless you restore your code.` | Buyer gets 100% of goods payment back automatically at expiry if code is not shared. |
| **Buyer NGN reference** | *(not shown)* | `~NGN X (illustrative; 1 TUSD = NGN Y from open.er-api.com at HH:MM UTC; testnet, no real money)` | Clearly marked illustrative only; never presented as settled Naira. |
| **Seller create deposit selector** | `Commitment deposit tier: 10% / 20% / 35% / 50%` | `Your dispatch cost (required when deposit > 0)` + `Max deposit cap: Default min(dispatch cost, 20%) / Lower cap 10%` | Deposit is bounded to the rider's trip cost, never half the item price. |
| **Seller wrong-code toast** | `Rejected locally (Fiber not called): Code does not match H₂.` | `Invalid code: That code does not match this order. Do NOT hand over the parcel.` | Seller keeps parcel until valid code confirms payment. |
| **Rider handover status** | *(shared seller view)* | Dedicated 360px screen: `WAIT FOR BUYER CODE` -> `SAFE TO HAND OVER` / `DO NOT HAND OVER — RETURN PARCEL` | Rider hands over parcel ONLY when `SAFE TO HAND OVER` appears. |

| Seller asset option | test TUSD (testnet xUDT) | test TUSD (test dollars) | Names the test asset without protocol jargon. |
| Seller custody note | Funds held by a hashlock, requires S₂ | The buyer’s goods payment stays locked until the buyer shares their delivery code. | Goods release to the seller only after the buyer shares the code. |
| Seller missing dispatch key | Seller secret S₁ is stored only in the original browser | Use the browser that created this order to confirm dispatch. Its private dispatch key stays on that device until you send the parcel. | The seller must confirm dispatch from the original browser. |
| Rider check | Checking payment on Fiber | Checking the locked payment. Do NOT hand over yet. | The rider keeps the parcel while confirmation is pending. |
| Missing buyer code action | Restore delivery code from backup (.enc.json) | Restore your delivery code | Both typed recovery and encrypted-file recovery are available. |
| Wallet confirmation stage | Confirming on network (4 blocks, ~1–2 min) | Waiting for network confirmation | Removes an unsupported wall-clock guarantee. |
| Wallet ready stage | Future visits open in ~2 seconds | This device can reuse it for later orders. | Reuse is described without an unverified timing guarantee. |


## Deadline copy/layout candidate (reverted, not deployed)

The exact before/after messages, dynamic summaries, disclosure locations and per-screen measurements are recorded in [UI_SIMPLIFICATION.md](UI_SIMPLIFICATION.md), including a source diff of every changed template. The payment implementation is unchanged. Buyer main copy: “Your money stays locked. Check your parcel before sharing your delivery code.” Rejection copy retains the exact seller-kept deposit and buyer-returned goods amounts. Optional controls use native More options, Seller account and Details disclosures.

Release gate failed on independent browser-WASM readiness. The candidate UI and modified existing scripts were reverted. The proposed copy appendix is historical candidate evidence, not shipped copy.


## Simplified UI reapplied for production

At the user’s explicit request, the saved simplification is reapplied. The exact messages remain in UI_SIMPLIFICATION.md and the saved patch. More options, Seller account, buyer Details and secondary wallet controls use the same element IDs. Fresh demo lock/settle/refund and accessibility checks pass. See fixtures/ui_production_release.json for deployment status; the prior independent-wallet readiness timeout is not claimed resolved.
