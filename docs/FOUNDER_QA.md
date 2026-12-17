# Founder Defense & Judge Q&A Guide (`docs/FOUNDER_QA.md`)

Plain-English answers to the 20 hardest questions a skeptical hackathon judge can ask about Carly — each mapped to the exact implementation files and honest about every current limitation.

---

### 1. What problem does Carly solve?
In Instagram and WhatsApp DMs, buyers hesitate to transfer money upfront to strangers because once the money leaves, they have zero power if the wrong item arrives or nothing arrives. Sellers hesitate to offer Cash on Delivery because ghost buyers waste `₦3,000–₦6,000` in Lagos dispatch-rider fees. Carly lets a buyer lock payment upfront so the seller knows the money is real, protects the seller's rider cost with a refundable dispatch deposit (≤ 20%), and holds the goods payment until the buyer inspects the parcel at the doorstep and reveals their private release code.
- **Files:** `README.md`, `docs/DEMAND.md`, `web/main.js`

### 2. Why does Carly need Fiber?
On regular L1 blockchains, locking and cancelling small orders costs on-chain gas and confirmation time, and a traditional escrow requires a smart contract or trusted middleman. Fiber Network's **hold invoices** enforce the delivery-code lock natively inside the payment channel: cancelled orders refund off-chain in `<100 ms` at `0` L1 gas and `0%` fee, and neither Carly nor the seller can settle the goods payment without the buyer's SHA-256 preimage `S₂`.
- **Files:** `packages/escrow-core/fiber-client.mjs`, `packages/escrow-core/escrow-service.mjs`

### 3. How does a hold invoice work?
Normally, the receiver generates a secret `S` and its hash `H = sha256(S)`. With a hold invoice, the **buyer's browser** generates `S₂` locally and sends only `H₂` to Carly. Carly calls `new_invoice` with `payment_hash: H₂` (no preimage). When the buyer pays it, Fiber locks the funds in state `Received` — the money has left the buyer's spendable balance, but cannot complete until `settle_invoice(H₂, S₂)` is called with the matching preimage `S₂`, or it is cancelled (`cancel_invoice`) or expires.
- **Files:** `packages/escrow-core/fiber-client.mjs` (`newHoldInvoice`, `settleInvoice`, `cancelInvoice`), `web/main.js` (`getOrCreateOrderSecret`)

### 4. Who controls the release secret?
The **buyer's browser** generates an 80-bit CSPRNG code (`CARLY-XXXX-XXXX-XXXX-XXXX`), derives `S₂ = sha256("carly-v1:" + cleanedCode)`, and sends only `H₂ = sha256(S₂)` to Carly. `POST /api/orders/:id/invoice` explicitly rejects any request containing a preimage or secret (`400 SECURITY_VIOLATION`). The seller's browser independently generates the dispatch-deposit secret `S₁` and sends only `H₁`.
- **Files:** `packages/escrow-core/crypto.mjs`, `web/main.js` (`getOrCreateOrderSecret`), `server/index.mjs` (lines 805–809, 829–833)

### 5. Can Carly steal buyer funds?
- **While locked (Own Browser Wallet mode):** **No.** Carly never knows `S₂`, so `fnn` cryptographically rejects any settle attempt with `-32000 Hash mismatch`. If the hub goes offline, the capped TLC timelock (`deliveryWindowMs + 4h` reserve) expires and refunds the buyer automatically.
- **Honest boundary #1 (Hosted Demo Buyer mode):** In the instant demo fallback, Carly operates the demo sending node (though `S₂` still stays in the buyer's browser).
- **Honest boundary #2 (After settlement):** Once the buyer reveals `S₂` and the goods hold settles, those settled funds become a **hosted seller balance on Carly Hub** until the seller withdraws them on L1.
- **Files:** `packages/escrow-core/escrow-service.mjs`, `scripts/phase1-financial-safety.test.mjs`

### 6. Where does seller money sit?
Once `S₂` settles the hold invoice on Carly Hub, the seller's net balance (`settled total - 0.5% goods fee`) sits as a **hosted balance on Carly Hub** until the seller calls `POST /api/orders/:id/withdraw`. Withdrawals are paid on CKB Testnet L1 from a separate prefunded testnet float (`[DISCLOSED]`), tracked and verified by `GET /api/reconciliation`. Direct buyer-to-seller settlement via Fiber `v0.11+` LSP/trampoline is documented for post-hackathon once `v0.11` stabilizes out of RC.
- **Files:** `packages/escrow-core/payout-service.mjs`, `packages/escrow-core/reconciliation.mjs`, `docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md`

### 7. How does Carly make money?
Carly charges **0.5% (`50 bps`) on successfully settled goods only**, paid by the seller. Carly charges **0%** on dispatch deposits and **0%** on cancelled or expired orders. The 0.5% fee is live on testnet, computed in exact BigInt integer arithmetic (`(goods * 50n) / 10_000n`), disclosed upfront on `#/create`, and verified on-chain on both `test CKB` and `test TUSD`.
- **Files:** `packages/escrow-core/constants.mjs` (`computePlatformFeeBaseUnits`), `packages/escrow-core/escrow-service.mjs` (`_recordGoodsSettled`), `packages/escrow-core/payout-service.mjs`

### 8. What happens when the buyer refuses to pay (withholds code)?
Inspection happens *in the rider's presence before physical handover*. The rider does **not** hand over the parcel until `POST /api/orders/:id/settle` confirms `Paid` on Fiber and displays **`Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL.`** If the buyer refuses to share the code, the rider keeps the parcel and returns it to the seller, the seller keeps the dispatch deposit (covering rider fees), and the goods hold cancels or expires back to the buyer (`0%` fee).
- **Files:** `web/main.js` (`verifyCodeAndLivePayment`, `btn-settle`), `packages/escrow-core/escrow-service.mjs` (`verifyHandoverEligibility`)

### 9. What happens when the seller sends the wrong item?
The buyer inspects the parcel at the doorstep, sees it is wrong or damaged, **keeps `S₂` private**, and lets the rider return the parcel. The goods hold refunds to the buyer (`0%` fee). **Honest trade-off:** Because the dispatch deposit `H₁` settled when the seller dispatched, the seller currently retains the dispatch deposit (capped at ≤ 20%), because a payment protocol cannot verify physical truth without a human arbitrator. Both buyer and seller can attach timestamped neutral statements anchored to CKB L1, and a one-tap voluntary seller deposit refund is proposed for post-pilot if vendors want it.
- **Files:** `docs/DISCOVERY.md` (Section 5), `web/main.js` (buyer & seller neutral statement drawers)

### 10. What happens if the hub goes offline?
- **During handover:** `POST /api/orders/:id/verify-handover` returns `503 HUB_UNAVAILABLE` and the UI displays **`Payment verification unavailable — DO NOT HAND OVER PARCEL`** — never authorizing handover blindly.
- **When the hub returns:** Active holds recover in `Received` state and can settle normally (verified in Scenario E of `fixtures/phase2_independent_e2e.json` and `fixtures/pillar2/2e_state.json`).
- **If the hub never returns:** The capped TLC timelock (`deliveryWindowMs + 4h`) expires and refunds the buyer automatically (`30/30` verified in `fixtures/pillar3/one_hop_capped_expire_30.json`). The web UI switches to clearly labelled `[REPLAY MODE]` at `#/replay`.
- **Files:** `packages/escrow-core/escrow-service.mjs`, `server/index.mjs`, `fixtures/phase2_independent_e2e.json`

### 11. Why use stablecoins?
A Lagos sneaker or gadget vendor cannot absorb CKB price swings over a 12-hour to 7-day delivery window. Pricing and settling in a USD-pegged xUDT stablecoin (`test TUSD` on testnet today; a liquid mainnet xUDT stablecoin in production) preserves purchasing power and matches the USDT/USDC that crypto-native Lagos vendors and buyers already use.
- **Files:** `packages/escrow-core/constants.mjs` (`TEST_TUSD_UDT_SCRIPT`), `docs/DEMAND.md`, `fixtures/phase2_independent_e2e.json` (Scenario F)

### 12. What prevents double withdrawals?
Three layers in `PayoutService.withdrawOrder()`:
1. **In-memory single-flight lock (`this.inFlight`):** 20 simultaneous requests share 1 execution and produce exactly 1 L1 tx (verified in `fixtures/payout_attack_pass.json`).
2. **Persisted atomic state (`data/payouts.json`):** Written as `REQUESTED` *before* broadcast; any repeat call for a `REQUESTED`/`SENT`/`CONFIRMED` order returns idempotently (or `409 PAYOUT_ADDRESS_MISMATCH` if someone tries to redirect it to a different address).
3. **Startup reconciliation (`reconcilePendingPayouts()`):** Checks on-chain `getTransaction(txHash)` after a crash before marking a `REQUESTED` payout retryable.
- **Files:** `packages/escrow-core/payout-service.mjs`, `scripts/phase1-financial-safety.test.mjs`, `fixtures/payout_attack_pass.json`

### 13. How does CKB L1 verification work?
Every order event (`ORDER_CREATED`, `GOODS_HOLD_LOCKED`, `DEPOSIT_SETTLED`, `GOODS_HOLD_SETTLED`, `PAYOUT_SENT`, etc.) is hashed into an append-only SHA-256 chain (`entryHash = sha256(prevHash | canonicalPayload)`). Periodically (`anchorLogHeadOnCkb`), Carly commits `CARLY-ANCHOR-V1|<seq>|<headHash>` into a real CKB Testnet transaction's `outputData`. The `#/verify` page recomputes every hash in the browser, verifies every revealed `sha256(S) == H`, and calls CKB Testnet `get_transaction` to verify the anchor and payout transactions directly on-chain.
- **Files:** `server/index.mjs` (`anchorLogHeadOnCkb`), `web/main.js` (`verifyEventsInBrowser`, `verifyAnchorOnCkb`, `verifyPayoutsOnCkb`)

### 14. What does the verification record actually prove?
It proves: (1) no past logged event was silently altered or deleted after the CKB L1 anchor block, (2) every `SETTLED` event includes a cryptographically valid preimage `S` matching `sha256(S) == payment_hash`, and (3) every `PAYOUT_SENT` tx hash exists on CKB Testnet with the recorded net amount (without leaking raw seller addresses, using salted hashes).
- **Files:** `web/main.js` (`#/verify`), `packages/escrow-core/crypto.mjs`

### 15. What does it NOT prove?
It does **not** prove physical reality (whether the shoes inside the box were authentic or the right size), does **not** prove whether a seller failed to log an off-system order, and is **not** a portable cross-app reputation protocol (it is Carly's own anchored event log).
- **Files:** `README.md` (Long-term record), `docs/THREATS.md`

### 16. What is still mocked or demo-scoped?
- **No fiat / Naira conversion:** Completely removed (no fake Naira payouts); amounts are `test CKB` and `test TUSD` only.
- **Default first-order buyer wallet on live public app:** Defaults to a disclosed `[DEMO HOSTED BUYER NODE]` for instant clicks, switchable in one tap to the buyer's own browser Fiber WASM node (local single-node mode and Phase 2 E2E disable the hosted demo wallet completely).
- **Browser WASM `test TUSD`:** Browser WASM currently opens native CKB channels only; `test TUSD` runs on hosted/local `fnn` channels.
- **Hosted seller balance & testnet payout float:** Explicitly disclosed in UI, API, and `/api/reconciliation`.
- **Replay mode (`#/replay`):** Clearly labelled `[REPLAY MODE]` fallback when the Hub is offline.
- **Files:** `README.md` (Real vs. demo), `docs/SUBMISSION.md`

### 17. Why is mainnet not live?
Four concrete safety prerequisites are not ready yet: (1) Fiber mainnet & stable `v0.11+` direct seller settlement, (2) a liquid mainnet CKB xUDT stablecoin, (3) an external security audit + formal Nigerian CBN/SEC legal opinion, and (4) a licensed third-party crypto-to-Naira off-ramp partner.
- **Files:** `docs/GTM.md` (Section 7), `docs/ROADMAP.md` (Milestone 2)

### 18. How will customers discover Carly?
Through a **zero-install DM link loop** (sellers paste `"Pay Safely with Carly"` links directly in Instagram/WhatsApp DMs), **public `/verify` completion logs** in vendor bios, direct outreach to Lagos gadget/fashion vendors who already accept USDT/USDC, and future Lagos dispatch-rider partnerships (none signed yet).
- **Files:** `docs/GTM.md` (Section 3)

### 19. Why would vendors pay 0.5%?
Because plain Cash on Delivery exposes vendors to wasted `₦3,000–₦6,000` Lagos dispatch fees on ghost orders (at a 20% proxy COD return rate on 40 × ₦50,000 orders/month, that's `₦32,000/month` lost), while Paystack charges `1.5% + ₦100` (`₦27,200/month`) with zero delivery-gated escrow. Carly charges `0.5%` (`₦8,000/month` on 32 delivered orders, `₦0` on cancels — before third-party off-ramp fees) and protects the rider cost with the dispatch deposit.
- **Files:** `docs/GTM.md` (Sections 4–6), `README.md`

### 20. What would \$20,000–\$50,000 in funding achieve?
A lean **\$30,000** 6-month plan funds: (1) Lagos merchant/buyer/rider validation & 10–20 vendor pilot (\$6,000), (2) `v0.11+` direct seller settlement + atomic 0.5% trampoline fee + mobile WASM bundle code-splitting + off-ramp integration (\$10,000), (3) external security review & formal Nigerian CBN/SEC legal opinion (\$7,000), (4) 6 months mainnet infra & pilot channel liquidity (\$4,000), and (5) support/device contingency (\$3,000) — gated at Month 6 on ≥ 15 repeat monthly merchants and cleared legal/security sign-off.
- **Files:** `docs/GTM.md` (Section 8), `docs/ROADMAP.md`
