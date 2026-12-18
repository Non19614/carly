# Plain-English Copy Deck (`docs/COPY_DECK.md`)

Every user-facing message on the buyer, seller, and rider screens avoids protocol jargon (`S₁`, `S₂`, `H₂`, `xUDT`, `TLC`, `preimage`) outside the collapsible **Technical details** drawer, and states **who gets the money and when**.

| Screen / Element | Before | After | Who gets the money & when |
| :--- | :--- | :--- | :--- |
| **Buyer pre-lock summary** | `Locked until your parcel arrives. Only you hold the delivery code.` | `Your money stays locked until your parcel arrives. Only your delivery code can release it to the seller.` | Seller gets paid only when buyer shares code after inspection. |
| **Buyer deposit rule** | `Exact forfeit if rejected after dispatch: 35% tier — kept by seller...` | `Dispatch deposit: min(dispatch cost, 20%) — 100% refundable until seller dispatches; covers rider trip if you reject after dispatch.` | Buyer gets 100% back if cancelled before dispatch; seller keeps only the declared dispatch cost if rejected after dispatch. |
| **Buyer missing secret / other device** | `Different device or cleared storage: This browser does not hold the delivery code...` | `Your money is safe; it refunds automatically at <local time> unless you restore your code.` | Buyer gets 100% of goods payment back automatically at expiry if code is not shared. |
| **Buyer NGN reference** | *(not shown)* | `~NGN X (illustrative; 1 TUSD = NGN Y from open.er-api.com at HH:MM UTC; testnet, no real money)` | Clearly marked illustrative only; never presented as settled Naira. |
| **Seller create deposit selector** | `Commitment deposit tier: 10% / 20% / 35% / 50%` | `Your dispatch cost (required when deposit > 0)` + `Max deposit cap: Default min(dispatch cost, 20%) / Lower cap 10%` | Deposit is bounded to the rider's trip cost, never half the item price. |
| **Seller wrong-code toast** | `Rejected locally (Fiber not called): Code does not match H₂.` | `Invalid code: That code does not match this order. Do NOT hand over the parcel.` | Seller keeps parcel until valid code confirms payment. |
| **Rider handover status** | *(shared seller view)* | Dedicated 360px screen: `WAIT FOR BUYER CODE` -> `SAFE TO HAND OVER` / `DO NOT HAND OVER — RETURN PARCEL` | Rider hands over parcel ONLY when `SAFE TO HAND OVER` appears. |
