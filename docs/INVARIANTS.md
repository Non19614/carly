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
- **Enforcement:** `fnn` validates `invoice.expiry` on `send_payment` (`Open → Expired`) and enforces `final_expiry_delta` on the channel TLC. Carly's UI **must never** conflate `invoice.expiry` with escrow refund time (see Finding #1 in [FINDINGS.md](file:///Users/mac/Desktop/Hackathons/ckb%20/docs/FINDINGS.md)).
- **Attacking Tests:**
  1. Wait past `invoice.expiry` on an unpaid invoice, attempt `send_payment` → **Must fail** with `"invoice is expired"`. *(Verified: 30/30 in `fixtures/pillar3/path3A_unpaid_expiry_30.json`.)*
  2. Pass `final_expiry_delta = 9,599,999 ms` (`MIN - 1`) or `1,209,600,001 ms` (`MAX + 1`) → **Must fail** at `new_invoice`. *(Verified: `fixtures/pillar2/2a_expiry_delta.json`.)*
  3. Lock 30 holds at `final_expiry_delta = 9,600,000 ms` (160 min), never reveal `S`, never cancel → All 30 TLCs must auto-expire and refund buyer. *(Running live in background: `scripts/pillar3-tlc-expire-160m.mjs`.)*

## Invariant 4 — Seller Protection Defaults & Staged Escrow Independence (M4 Dispatch Deposit + M5 Milestones)
- **Rule:** Carly's default seller protection combines **Option A (Dispatch Deposit — moved into M4)** and **Option C (Public Withheld-Code Record on `/verify`)**; **Option B (single-code honor mode without deposit)** is opt-in and explicitly labelled **`[WEAKER — NO DISPATCH DEPOSIT]`**. In every multi-stage escrow (Stage 1 Dispatch Deposit `S₁` + Stage 2 Delivery `S₂`, or service milestones), revealing `S₁` settles **only** Stage 1 (`H₁ = sha256(S₁)`) and **never** unlocks Stage 2 (`H₂ = sha256(S₂)`), because `S₁` and `S₂` are independent CSPRNG secrets.
- **Enforcement:** Distinct `payment_hash` values (`H₁ ≠ H₂`) and separate Fiber hold invoices per stage.
- **Attacking Test:** Lock Stage 1 (`H₁`) and Stage 2 (`H₂`) → reveal `S₁` and settle Stage 1 → attempt `settle_invoice(H₂, S₁)` → **Must fail** with `-32000 Hash mismatch`; Stage 2 must remain `Received` until `S₂` is revealed or Stage 2 is cancelled/expired.

## Invariant 5 — Stablecoin Asset Integrity (Milestone M6)
- **Rule:** A USD-pegged xUDT escrow invoice can only be paid and settled in the exact whitelisted `udt_type_script` (`code_hash`, `hash_type`, `args`)—never silently substituted with native CKB or an unverified UDT.
- **Enforcement:** `fnn` binds `udt_type_script` inside the signed Fiber invoice and validates channel asset type on `send_payment`.
- **Attacking Test:** Create a `TUSD` xUDT hold invoice and attempt payment from a node with only a native CKB channel (no matching UDT channel) → **Must fail** route finding / asset check. *(Verified positive xUDT path: `fixtures/pillar1/1c_udt_hold_settle.json`.)*

## Invariant 6 — Public Track Record Verifiability (Milestone M7)
- **Rule:** Every seller completion/cancel record shown on `/verify` must be backed by an append-only hash-chained event log referencing real Fiber `payment_hash` values (and `S` after settlement, proving `sha256(S) == payment_hash`), so neither Carly nor the seller can forge a fake settled order without a valid preimage matching a real locked hash.
- **Enforcement:** Client-side verifier recomputes `sha256(S) == payment_hash` for every `SETTLED` entry and verifies the event hash chain `entry_hash = sha256(prev_hash || canonical_payload)`.
- **Attacking Test:** Mutate any historical order amount, status, or preimage in the exported log → `/verify` client verifier **must** flag `CHAIN_BROKEN` or `PREIMAGE_MISMATCH`.

## Invariant 7 — Pre-Reveal Secret Hygiene & Key Custody Boundary
- **Rule:**
  1. No private keys (`ckb/key`, `fiber/sk`, browser WASM `fiberKey`/`ckbKey`) are ever printed to logs, committed to git, or transmitted to Carly servers.
  2. The buyer's delivery secret `S` is **never sent to any server before the delivery reveal**. During checkout and while funds are locked, only `H = sha256(S)` is sent to Carly's API and Hub. **At delivery reveal, `S` reaches the API and Hub by design** so the Hub-hosted seller node can execute `settle_invoice(H, S)` on Fiber.
  3. **Custody boundary (`[DISCLOSED]`):** Buyer locked funds are non-custodial; once settled, the seller's settled balance is a hosted balance on Carly's Hub until withdrawn.
- **Enforcement:** `.gitignore` excludes `nodes/`, `data/`, `*.key`, `.env*`; `POST /api/orders/:id/invoice` actively rejects any payload containing `deliveryCode`/`preimage`/`secret` (`400 SECURITY_VIOLATION`); `S` is generated client-side via CSPRNG.
- **Attacking Test:** (1) Attempt to pass `S` to `/invoice` → blocked `400 SECURITY_VIOLATION`. (2) Inspect `data/orders.json`, `data/events.json`, and `GET /api/orders/:id` while `LOCKED` → zero occurrences of `S`. *(Verified: `fixtures/m1_attack_pass.json`, A2 & A3.)*

---

## Seller Protection Design Note (Boundary of Invariant 1 — Open Decision)

> **Status: OPEN DESIGN DECISION.** Listed for trade-off review only; no option is selected yet.

**Invariant Boundary (Buyer-Withholds-Code Risk):**
Invariant 1 (*Delivery-Code Preimage Exclusivity*) guarantees that no seller or hub can claim locked funds without the buyer's secret `S`. The symmetric exposure is that **nothing in Fiber's TLC prevents a buyer from withholding `S` after the seller incurs dispatch costs—or after physical handover—and waiting for `final_expiry_delta` to auto-refund the full hold.**

Any mitigation trades off against buyer protection, buyer privacy, or Invariant 1 itself:

1. **Non-refundable dispatch deposit (Stage-1 `H₁` settled at dispatch + Stage-2 `H₂` settled at delivery):**
   - *Seller benefit:* Recovers shipping/RTO cost on no-shows; leaves item value (`H₂`) still exposed to take-and-withhold.
   - *Cost to buyer:* Buyer absorbs **irrecoverable prepayment risk** on `H₁` if the seller never ships or ships a fraudulent item, plus extra checkout friction.
2. **Handover evidence from a delivery partner (rider/courier oracle):**
   - *Seller benefit:* Mitigates doorstep take-and-withhold by gating parcel release on courier-attested handover.
   - *Cost to buyer:* **Weakens or violates Invariant 1**—buyer loses sole control of `S` and must trust the delivery partner not to collude with the seller or settle on a wrong/damaged item; locks out independent riders.
3. **Public withheld-code record (buyer expiry/withhold history on M7 hash-chained log):**
   - *Seller benefit:* Deters repeat abusers by letting sellers inspect a buyer's historical expiry rate before shipping; ineffective against fresh sybil/burner wallets.
   - *Cost to buyer:* **Privacy loss and false-positive risk**—requires a persistent buyer identifier (new wallets face friction/refusal), and an honest buyer whose seller never delivered can be unfairly flagged because the protocol cannot prove physical non-delivery.
