# System Invariants (`docs/INVARIANTS.md`)

Every Carly invariant is defined as **(1) Rule**, **(2) Enforcement Layer**, and **(3) Attacking Test** (with live CKB Testnet fixture evidence where already run).

> **Custody Disclosure (`[DISCLOSED]`):** Buyer **locked** funds are **non-custodial**—neither Carly nor the seller can claim them without the buyer's delivery secret `S`. Once `S` is revealed and the hold invoice settles, the **seller's settled balance is a hosted balance on Carly's Hub `[DISCLOSED]`** until withdrawn/swept by the seller.

---

## Invariant 1 — Delivery-Code Preimage Exclusivity (Core Rule)
- **Rule:** A locked escrow payment can settle **only** when the exact buyer-generated delivery secret `S` satisfying `sha256(S) == payment_hash` is submitted. Neither the seller nor Carly's hub can claim locked funds without `S`. **Delivery code encoding:** QR scan (256-bit `S`) is the primary handover path; manual fallback is **at least 80 bits** of CSPRNG entropy in grouped Base32 characters (`CARLY-XXXX-...`). **Never ship a short PIN.**
- **Enforcement:** Cryptographic Hash Time-Locked Contract (TLC) in `fnn v0.10.1` (`new_invoice` with caller-supplied `payment_hash` only — no `payment_preimage` stored on payee node; `settle_invoice` verifies hash match before releasing TLC preimage upstream).
- **Attacking Tests:**
  1. Submit random wrong 32-byte preimage `0x11...11` / `0xaa...aa` to `settle_invoice` → **Must fail** with `-32000 Hash mismatch`; invoice must remain `Received` (locked). *(Verified: `fixtures/pillar1/1b_wrong_and_missing_preimage.json`, `fixtures/pillar4/one_hop_hold_30.json`.)*
  2. Omit `payment_preimage` in `settle_invoice` → **Must fail** with `-32602 Invalid params`. *(Verified: `fixtures/pillar1/1b_wrong_and_missing_preimage.json`.)*
  3. Inspect hub/seller database and RPC (`get_invoice`) while `Received` → Preimage `S` must **never** appear anywhere server-side prior to delivery reveal.

## Invariant 2 — Irreversible Cancellation (No Post-Cancel Settlement)
- **Rule:** Once an escrow is cancelled (`cancel_invoice`), locked funds return to the buyer and the invoice can never be settled even if `S` is later obtained.
- **Enforcement:** `fnn` state machine marks invoice `Cancelled` and fails the incoming TLC upstream with `InvoiceCancelled`.
- **Attacking Test:** Lock hold → call `cancel_invoice(H)` → confirm buyer payment transitions to `Failed (InvoiceCancelled)` → immediately call `settle_invoice(H, S)` with the **valid** preimage `S` → **Must fail** with `-32000 Invoice is already cancelled`. *(Verified: `fixtures/pillar1/1a_1b_hold_cancel_and_settle_after_cancel.json`, plus 30/30 in `fixtures/pillar3/path2_cancel_30.json`.)*

## Invariant 3 — Checkout Expiry vs. Hold TLC Expiry Separation
- **Rule:** Unpaid checkout links expire after `invoice.expiry` (rejecting late locks), while **locked** escrows remain claimable until `final_expiry_delta` (protocol range `160 min` to `327.9h` on 2-hop / `332h` on 1-hop) and auto-refund if `S` is never revealed before TLC expiry.
- **Enforcement:** `fnn` validates `invoice.expiry` on `send_payment` (`Open → Expired`) and enforces `final_expiry_delta` on the channel TLC. Carly's UI **must never** conflate `invoice.expiry` with escrow refund time (see Finding #1 in [FINDINGS.md](FINDINGS.md)).
- **Attacking Tests:**
  1. Wait past `invoice.expiry` on an unpaid invoice, attempt `send_payment` → **Must fail** with `"invoice is expired"`. *(Verified: 30/30 in `fixtures/pillar3/path3A_unpaid_expiry_30.json`.)*
  2. Pass `final_expiry_delta = 9,599,999 ms` (`MIN - 1`) or `1,209,600,001 ms` (`MAX + 1`) → **Must fail** at `new_invoice`. *(Verified: `fixtures/pillar2/2a_expiry_delta.json`.)*
  3. **Reconciled TLC Expiry Behaviour (`fixtures/pillar3/path3B_tlc_expire_30.json` & `fixtures/pillar3/tlc_expiry_cap_test.json`):**
     - When `send_payment` omits `tlc_expiry_limit` (default 14 days), `fnn v0.10.1` randomly pads the actual TLC expiry far beyond `final_expiry_delta` (measured **`400 min` to `16,480 min` = 11.4 days** on a 160-min invoice; our earlier 2-hop 30-hold default run had **0/30** refunded by `+210m`, Wilson 95% CI `[0.00%, 11.35%]`).
     - `fnn v0.10.1` enforces a hardcoded **`14,400,000 ms` (4-hour / 240-min) random expiry reserve** in `send_payment` (passing `9,660,000 ms` fails with `tlc_expiry_limit 9660000 is too small for random expiry reserve 14400000`).
     - Therefore Carly passes **`tlc_expiry_limit = deliveryWindowMs + 14,400,000 ms`** on every payment, capping worst-case non-responsive seller wait at **`deliveryWindow + 4 hours`** (minimum **`6h 40m` / `400 min`** on 1-hop; verified 3/3 exact `400.00 min` in `tlc_expiry_cap_test.json`). In the completed 30-hold 1-hop capped expiry run (`fixtures/pillar3/one_hop_capped_expire_30.json`), **`30/30` (`100.0%`, Wilson 95% CI `[88.65%, 100.00%]`)** auto-refunded with `ExpiryTooSoon` (no force-close) at **`min 262.66 / p50 262.68 / p95 262.69 / max 262.69 min`** (`<= 4h 23m`; host Mac slept `03:40–06:13 UTC` and all 30 failed immediately upon wakeup at `+262.69m`). Cooperative seller `cancel_invoice` refunds in `< 100 ms`.

## Invariant 4 — Seller-Held Dispatch Deposit (M4), Neutral Record & Staged Independence
- **Rule:** Carly's default seller protection combines **Option A (M4 Seller-Held Dispatch Deposit)** and **Option C (Two-Sided Neutral Protocol Record on `/verify`)**; **Option B (Courier-Evidence-Only Release)** is opt-in and explicitly labelled **`[WEAKER — TRUSTS COURIER EVIDENCE]`**.
  - **Seller-held dispatch deposit (M4):** A separate Fiber hold invoice (`H₁ = sha256(S₁)`) capped at **≤ 20% of the total order amount**, where `S₁` is a unique per-order 256-bit CSPRNG secret generated on the seller side and revealed only at dispatch/pickup (`POST /api/orders/:id/dispatch`). The deposit is **refundable until dispatch** (via buyer pre-dispatch cancel or expiry if never dispatched). The remaining goods amount (`≥ 80%`) stays locked under the buyer's secret `S₂` (`H₂ = sha256(S₂)`). **Residual risk (disclosed):** A malicious seller can falsely mark an order dispatched and claim the ≤20% deposit without actually shipping (mitigated by the 20% cap and the public neutral record).
  - **Two-sided neutral protocol record (Option C, M4/M7):** The hash-chained public log records **neutral protocol facts only** (`DEPOSIT_SETTLED`, `DEPOSIT_CANCELLED`, `GOODS_HOLD_SETTLED`, `GOODS_HOLD_CANCELLED`, `GOODS_HOLD_EXPIRED_UNREVEALED`, `ORDER_CANCELLED`, `PARTY_STATEMENT`) with **no fault labels**. Each party may optionally attach a short statement (≤ 280 chars).
  - **Cross-stage cryptographic independence:** `S₁` can never unlock `H₂`, and Order A's `S₁` can never be reused on Order B.
- **Enforcement:** Distinct per-order CSPRNG secrets (`S₁ ≠ S₂`, unique `S₁` per order) and separate Fiber hold invoices (`H₁ ≠ H₂`), plus hard `depositCkb <= 0.20 * amountCkb` validation.
- **Attacking Tests (`fixtures/m4_attack_pass.json`, **10/10 PASS** on live Railway):** Deposit > 20% rejected (`400`); wrong `S₁` rejected (`-32000 Hash mismatch`); buyer pre-dispatch cancel refunds both `H₁` and `H₂`; valid `S₁` settles deposit and replay fails (`-32000 Invoice is already paid`); post-dispatch buyer cancel rejected (`409`); `S₁` rejected on goods hold `H₂` (`-32000 Hash mismatch`); Order A's `S₁` rejected on Order C (`-32000 Hash mismatch`); neutral statements authenticated (`401` unauth, `0` fault labels).

## Invariant 5 — Stablecoin Asset Integrity (Milestone M6)
- **Rule:** A USD-pegged xUDT escrow invoice can only be paid and settled in the exact whitelisted `udt_type_script` (`code_hash`, `hash_type`, `args`)—never silently substituted with native CKB or an unverified UDT.
- **Enforcement:** `fnn` binds `udt_type_script` inside the signed Fiber invoice and validates channel asset type on `send_payment`.
- **Attacking Test:** Create a `TUSD` xUDT hold invoice and attempt payment from a node with only a native CKB channel (no matching UDT channel) → **Must fail** route finding / asset check. *(Verified positive xUDT path: `fixtures/pillar1/1c_udt_hold_settle.json`.)*

## Invariant 6 — Tamper-Evidence of Published Records & On-Chain CKB Anchor (Milestone M7)
- **Rule (Honest Scope):** The append-only hash-chained log on `/verify` provides **tamper-evidence of published protocol records** (and commits its head hash on-chain to CKB Testnet) — it is **not** standalone cryptographic proof that an off-chain Fiber payment occurred.
- **Enforcement:**
  1. Every event commits `entryHash = sha256(prevHash | canonical_payload)`.
  2. Settled events include revealed `preimage`, allowing the browser to verify `sha256(S) == paymentHash`.
  3. Carly periodically anchors `CARLY-ANCHOR-V1|<seq>|<headHash>` into a CKB Testnet transaction (`outputData`), and `/verify` independently fetches that tx from CKB Testnet (`get_transaction`) to check **`ANCHOR MATCH`**.
- **Attacking Test (`fixtures/fixes_attack_pass.json`):** Mutate the anchored record in-browser via **Tamper Test** → `/verify` immediately flags **`CHAIN_BROKEN`** and **`ANCHOR_MISMATCH`** against the live on-chain CKB Testnet tx.

## Invariant 7 — Pre-Reveal Secret Hygiene, Own-Wallet Key Custody & Reserve Cap
- **Rule:**
  1. **Own-wallet key custody (scoped to Own-Wallet mode):** In **Own Browser Wallet (WASM + Passkey)** mode, the buyer's channel keys (`fiberKey` / `ckbKey`) are generated and stored exclusively in browser storage/IndexedDB and are **never** transmitted to Carly servers or printed to logs. In **`[DEMO HOSTED BUYER NODE]`** mode, Carly explicitly operates the demo buyer's testnet Fiber node.
  2. **Pre-reveal secret hygiene:** In **both** modes, the buyer's delivery secret `S` is **never sent to any server before the delivery reveal**. During checkout and while funds are locked, only `H = sha256(S)` is sent to Carly's API and Hub. **At delivery reveal, `S` reaches the API and Hub by design** so the Hub-hosted seller node can execute `settle_invoice(H, S)` on Fiber.
  3. **Testnet reserve fallback key (strictly scoped):** The optional `CARLY_FAUCET_FALLBACK_KEY` is **testnet-only** (enforced by rejecting any non-`ckt1` address), never committed to git or printed to logs, and strictly capped at **600 testnet CKB per send** and **25 sends/day** (`15,000 testnet CKB/day` max).
  4. **Custody boundary (`[DISCLOSED]`):** Buyer locked funds are non-custodial; once settled, the seller's settled balance is a hosted balance on Carly's Hub until withdrawn.

## Invariant 8 — Endpoint Authorization & Non-Enumeration
- **Rule:**
  - **Order IDs** are **128-bit CSPRNG** (`ord_<32 hex>`), preventing ID guessing.
  - **`POST /api/orders`** returns a one-time **128-bit CSPRNG `sellerToken`** (`sel_<32 hex>`); only `sha256(sellerToken)` is stored server-side.
  - **`POST /api/orders/:id/cancel`** requires a valid `X-Carly-Seller-Token` (verified via constant-time `timingSafeEqual`; missing → `401`, invalid → `403`).
  - **`POST /api/orders/:id/settle`** is authorized cryptographically by possessing the exact delivery secret `S` satisfying `sha256(S) == payment_hash` (enforced by `fnn`).
  - **Seller capability token storage:** Passed ONLY in the **URL hash fragment** (`#/seller/<orderId>#st=<sellerToken>`) and immediately stripped into `localStorage` via `history.replaceState` — **never in URL query strings or server access logs**.
  - **Buyer delivery secret `S₂` storage:** Stored in browser `localStorage` with an explicit UI warning against clearing site data plus a 1-click **AES-256-GCM (PBKDF2-SHA256)** encrypted backup download.
  - **Open-order caps:** Per-IP max `10` open orders and global max `200` open orders (`HTTP 429` when exceeded).
- **Attacking Tests:** Unauthenticated cancel (`401`), wrong `sellerToken` cancel (`403`), global `GET /api/orders` (`403`), global `GET /api/events` (`400`), random 128-bit order ID lookup (`404`). *(Verified on live Railway URL: `fixtures/railway_auth_attack_pass.json`.)*

---

## Seller Protection Design Decision (Adopted Defaults: A + C; Opt-in: B `[WEAKER]`)

**Invariant Boundary (Buyer-Withholds-Code Risk):**
Invariant 1 (*Delivery-Code Preimage Exclusivity*) guarantees that no seller or hub can claim locked funds without the buyer's secret `S`. At handover, the **buyer inspects the item first, then reveals `S`** (if the buyer refuses `S` after inspecting, the rider keeps the item). To protect sellers against dispatch no-shows and serial withholders:

- **Default — Option A (Seller-Held Dispatch Deposit, M4):** Separate Fiber hold invoice (`H₁ = sha256(S₁)`, capped at **≤ 20%** of order total, **refundable until dispatch**). `S₁` is generated in the **seller's browser** and only `H₁` is sent to the server on order creation; the server never sees `S₁` before dispatch. Goods hold (`≥ 80%`) stays locked under buyer secret `S₂`. Seller false-dispatch is a documented residual risk.
- **Default — Option C (Two-Sided Neutral Protocol Record, M4/M7):** Records **neutral protocol facts only** (`deposit_settled`, `dispatch_recorded`, `goods_hold_expired_unrevealed`, etc.) with **no fault labels**; each party may attach a short statement.
- **Opt-In — Option B (Courier-Evidence-Only Release `[WEAKER — TRUSTS COURIER EVIDENCE]`):** Allows settlement gated on courier handover evidence; explicitly labelled weaker because it weakens Invariant 1 by trusting the courier not to collude with the seller.

---

## Invariant 8 — Seller Payout Accounting, Auto-Forward & Single-Withdrawal Idempotency

- **Rule:** Total CKB or `test TUSD` withdrawn per order never exceeds the order's settled total (`deposit + goods` if deposit settled, else `goods` only) minus Carly's `0.5%` goods fee (`0%` on deposits) and L1 network fee (for CKB). At most **one** on-chain payout transaction can be broadcast per order, strictly after `status === "SETTLED"`, to a valid CKB Testnet (`ckt1...`) address meeting its lock script's measured minimum output capacity (`61 CKB` for `secp256k1_blake160`).
- **Auto-Forward at Settlement:** Sellers may optionally supply a validated `ckt1...` `payoutAddress` at link creation (`POST /api/orders`). Once set, `payoutAddress` is **immutable** on the order:
  1. When the goods hold settles (`POST /api/orders/:id/settle`), `PayoutService.autoForwardOrder(order)` automatically forwards the net settled amount using the exact same idempotency lock, per-payout caps (`400 CKB` / `500 test TUSD`), daily caps (`25/day`), and address checks.
  2. Any attempt to pass or override `payoutAddress`/`address`/`destinationAddress` on `/settle` is rejected (`400 TAMPERED_PAYOUT_ADDRESS`), and manual fallback `/withdraw` rejects any address different from `order.payoutAddress` (`409 PAYOUT_ADDRESS_LOCKED`).
  3. **Graceful fallback:** If auto-forward fails (empty/unconfigured float, daily cap, below min capacity, or L1 RPC error), the Fiber settlement **still succeeds**; the order records `autoForwardStatus = "FAILED_FALLBACK"` and the full net amount stays accurately in `availableSellerLiability` until manually withdrawn.
  4. **Restart safety:** On restart, `reconcilePendingPayouts()` checks any interrupted `REQUESTED` auto-forward before rebroadcasting and transitions unbroadcast records to `FAILED_FALLBACK` so the seller can retry safely without double-paying.
- **Custody wording:** Buyer **locked** funds are held by Fiber's hashlock (neither Carly nor the seller can claim without `S₂`). Settled seller funds are **forwarded at settlement if you set an address, otherwise held until withdrawn** from a separate throwaway testnet float `[DISCLOSED]`.
- **Enforcement:** `packages/escrow-core/payout-service.mjs` (`withdrawOrder`, `autoForwardOrder`), `packages/escrow-core/escrow-service.mjs` (`createOrder`, `recordAutoForwardOutcome`), `packages/escrow-core/reconciliation.mjs` (tracks `autoForwardedWithdrawals`, `autoForwardFallbackOrders`, and flags `AUTO_FORWARD_WITHOUT_ORDER_ADDRESS`), and `server/index.mjs`.
- **Attacking tests:** `scripts/phase1-financial-safety.test.mjs` (auto-forward double-settle idempotency, address tampering on `/settle` and `/withdraw`, empty float graceful fallback + reconciliation conservation, restart recovery) + `scripts/verify-payout-attack-pass.mjs` (10-check live pass) + `scripts/ci-invariants.mjs`.
