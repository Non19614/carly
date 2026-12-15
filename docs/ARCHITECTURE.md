# System Architecture (`docs/ARCHITECTURE.md`)

---

## 1. Primary Topology — One-Hop Hub-Hosted Seller + Browser WASM Buyer

> **Custody Disclosure (`[DISCLOSED]`):** Buyer **locked** funds are **non-custodial**—neither Carly nor the seller can claim them without `S`. Once `S` is revealed and the hold invoice settles, the **seller's settled balance is a hosted balance on Carly's Hub `[DISCLOSED]`** until withdrawn/swept.

Our Pillar 4 feasibility test proved that a browser WASM light node (`@nervosnetwork/fiber-js@0.10.1`) opening a private channel to Carly's Hub cannot route 2-hop payments without trampoline routing (`PathFind error: no path found`), whereas **1-hop payments from Browser WASM → Hub-Hosted Seller** succeeded **30/30 (100%, p50 188ms lock / 105ms settle)** with full cryptographic preimage exclusivity (`Hash mismatch` on wrong preimage).

```mermaid
sequenceDiagram
    participant B as Buyer Browser (WASM Node + Passkey)
    participant A as Carly App / API (Stateless Coordinator)
    participant H as Carly Hub-Hosted Seller Node (fnn v0.10.1)
    participant L1 as CKB Testnet L1

    Note over B,H: One-time setup: Buyer opens 1-hop private channel to Hub (WSS, ~92s L1 confirm)
    B->>L1: Channel funding tx (CKB or xUDT)
    B->>B: Generate secret S (32B CSPRNG), compute H = sha256(S)
    B->>A: POST /escrow/lock { orderId, payment_hash: H } (S NEVER sent)
    A->>H: RPC new_invoice(payment_hash=H, hash_algorithm="sha256", final_expiry_delta)
    H-->>A: Fiber hold invoice
    A-->>B: Return hold invoice
    B->>H: Fiber send_payment(invoice) over WSS (1-hop, ~188ms)
    Note over B,H: Funds LOCKED in channel TLC (status = Received). Neither Hub nor Seller has S.

    alt Happy Path: Physical Delivery Handover
        B->>A: Buyer reveals delivery code S to seller at doorstep
        A->>H: RPC settle_invoice(payment_hash=H, payment_preimage=S)
        H-->>B: TLC fulfilled upstream (~105ms) -> Payment Success
    else Cancel Path: Order Cancelled / Out of Stock
        A->>H: RPC cancel_invoice(payment_hash=H)
        H-->>B: TLC failed (InvoiceCancelled, ~53ms) -> Instant Refund
    else Expiry Path: Delivery Never Arrives (S never revealed)
        Note over B,H: TLC expires after final_expiry_delta (>= 160 min) -> Auto-Refund
    end
```

---

## 2. Three Buyer-Wallet Tiers (Primary, Stretch, Fallback)

| Mode | Topology | Status | Impact on *"Pays From Their Own Wallet"* Claim |
| --- | --- | --- | --- |
| **Primary (M3)** | **Browser WASM (`@nervosnetwork/fiber-js@0.10.1`) + Passkey** paying **1-hop** to Carly Hub-Hosted Seller (`fnn v0.10.1`) over WSS | **VERIFIED** (30/30 hold→settle, 50/50 payments on Desktop & Android Chrome, IndexedDB reload OK) | **TRUE (Non-Custodial).** Buyer holds channel keys in browser/IndexedDB (gated by WebAuthn passkey) and exclusively holds delivery code `S`. |
| **Stretch** | **Browser WASM** paying **2-hop** (`browser -> hub -> external seller node`) via **`trampoline_hops`** | **UNVERIFIED (Stretch)** | **TRUE (Non-Custodial)** even when sellers run their own independent `fnn` nodes. |
| **Fallback (Disclosed)** | **Carly-Managed Hosted Buyer Node** (`fnn v0.10.1`) + Buyer Browser generates & holds `S` | **VERIFIED** (30/30 2-hop settle & cancel) | **FALSE for self-custodial channel keys** — MUST be labeled **`[DEMO HOSTED BUYER NODE]`** in UI: *"Carly operates the buyer's demo Fiber channel node for instant testing; your browser exclusively holds delivery code `S`."* |

---

## 3. Cold-Start Channel Open UX & Buyer Funding Model (Measured on Testnet)

Measured in [one_hop_hold_30.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar4/one_hop_hold_30.json) (`fnn v0.10.1` + `@nervosnetwork/fiber-js@0.10.1`, Desktop Chrome):

| Step | Measured Time | What Happens |
| --- | --- | --- |
| 1. Page load + COOP/COEP check | `~748 ms` | Verifies `window.crossOriginIsolated === true` for `SharedArrayBuffer`. |
| 2. WASM Light Node boot + WSS connect | **`2,961 ms`** (`4,286 ms` Android) | Starts Fiber WASM workers, loads IndexedDB store, connects to Hub over WSS. |
| 3. Fund buyer's L1 address *(first time only)* | **`26,452 ms`** | Buyer's side is funded by L1 CKB / xUDT cells owned by the browser node's `ckbKey` (on testnet: faucet claim; in production: external wallet via `openChannelWithExternalFunding` using JoyID/CCC signer). |
| 4. `open_channel` → `ChannelReady` *(first time only)* | **`92,361 ms`** (`83,961 ms` Android) | L1 funding tx broadcast + 4-block CKB testnet confirmation. |
| **Total cold-start (from funded wallet)** | **`96.1 s`** | One-time per buyer; persisted in IndexedDB across reloads (`2.5s` warm restart). |
| **Subsequent escrows (warm channel)** | **`188 ms` lock / `105 ms` settle** | Zero L1 transactions, zero gas. |

**UX Mitigation for Cold Start:**
- Show a clear 3-step progress stepper during first-time channel setup (`1. Booting wallet ~3s → 2. Opening escrow channel on CKB ~90s → 3. Ready for instant 0.2s escrows`).
- Persist channel state in IndexedDB (verified across both graceful and hard page reloads).
- Offer an explicitly badged **`[DEMO HOSTED BUYER NODE]`** toggle for judges who want to test the delivery-code flow in < 5 seconds without waiting for L1 confirmation.

---

## 4. Hub-Hosted Seller Architecture & Multi-Stage Escrow

- **Why hub-hosted seller works for social commerce:** Lagos IG/WhatsApp vendors use phones, not always-on Linux servers. Hosting each seller's Fiber account/invoice endpoint on Carly's always-on `fnn v0.10.1` Hub means:
  1. Sellers are online 24/7 to accept hold locks and process doorstep `settle_invoice(S)` calls from any mobile browser.
  2. Buyers pay in **1 hop** (no routing fees, no gossip sync failures).
  3. **Non-custodial hold invariant holds:** Even though Carly runs the Hub node, the Hub only receives `H = sha256(S)` and **cannot** settle the hold invoice until the buyer reveals `S`.
- **Staged Escrow (M5):** One order creates *k* independent hold invoices (`H₁ = sha256(S₁)` for deposit/dispatch, `H₂ = sha256(S₂)` for final delivery). Each stage locks and settles independently.
- **Stablecoin Channel (M6):** Priced in USD-pegged xUDT (`TUSD` on testnet, `RUSD`/`USDI` on mainnet) so neither buyer nor seller takes CKB price volatility during a 3–72 hour delivery window.
- **Public Verification Log (M7):** Append-only hash-chained ledger of `(orderId, sellerId, payment_hash, amount, asset, status, preimage_after_settle, prev_hash, entry_hash)` exposed at `/verify` and via JSON API.
- **Embeddable Widget (M8):** Lightweight `<script>` / `<iframe>` "Pay Safely with Carly" button opening the exact same checkout flow with `postMessage` status callbacks.

---

## 5. Seller Protection Design Note (Open Decision — Trade-Offs Only)

> **Status: OPEN DESIGN DECISION.** Do not implement a seller-protection policy until one or more options below are chosen.

**The Buyer-Withholds-Code Risk:**
Because Carly's core hold-invoice loop gives the buyer exclusive custody of delivery secret `S` (`H = sha256(S)`), a malicious or negligent buyer can impose two distinct losses on an honest seller:
1. **Dispatch griefing / no-show:** The buyer locks funds, the seller packs and pays a dispatch rider, and the buyer disappears or refuses delivery until `final_expiry_delta` expires and the full hold auto-refunds.
2. **Take-and-withhold (free-item attack):** The buyer receives the parcel at the doorstep (or via a third-party rider/security guard) and refuses to reveal `S`, letting the TLC expire so the buyer keeps both the item and the refunded funds.

Pure Fiber hold invoices cannot cryptographically prove physical handover. Below are three design options and what each costs the buyer:

| Option | How It Works | What It Protects Seller Against | What It Costs the Buyer | Protocol / Operational Trade-Off |
| --- | --- | --- | --- | --- |
| **A. Non-refundable dispatch deposit** | Split checkout into a small Stage-1 hold (`H₁`, shipping/dispatch fee) settled before rider pickup, and a Stage-2 goods hold (`H₂`) settled on doorstep reveal of `S₂` (reuses M5 staged holds). | Covers forward + reverse shipping on no-shows/griefing. Does **not** prevent take-and-withhold on the item value (`H₂`). | **Unprotected prepayment loss on `H₁`:** if a scam seller never dispatches (or ships a fake item), the buyer permanently loses the deposit. Adds a second unlock step to checkout. | Preserves strict Invariant 1 on `H₂`, but weakens "zero money at risk before delivery" on `H₁`. |
| **B. Handover evidence from a delivery partner** | A contracted logistics/dispatch partner verifies physical handover (photo, recipient OTP, or rider scan) and releases a co-custodied preimage or triggers settlement as an oracle. | Directly mitigates take-and-withhold at the doorstep if the rider withholds the parcel until handover is recorded. | **Breaks or weakens Invariant 1 (buyer preimage exclusivity):** buyer must trust the delivery partner not to collude with the seller or trigger settlement for a wrong/damaged item. | Introduces a trusted third party (oracle/custodian) and restricts sellers to integrated courier networks rather than arbitrary Lagos riders. |
| **C. Public withheld-code record** | Keep strict buyer-only `S`, and record expired holds where the seller submitted dispatch proof on a public hash-chained ledger keyed by buyer identity/pubkey (extending M7). Sellers check buyer expiry rate before shipping. | Deters repeat griefers and serial withholders over time. Does **not** stop a first-time attacker using a fresh burner wallet (sybil). | **Privacy & false-positive reputation risk:** buyers either link purchases to a persistent pseudonymous history (or face seller rejection on fresh wallets) and risk unfair negative marks when a seller never actually delivered. | Preserves strict Invariant 1 and zero third-party custody, but cannot cryptographically distinguish "seller never delivered" from "buyer withheld `S`". |

---

## 6. Sponsor & Infrastructure Parts Table

| Layer | Technology | Live vs Mock |
| --- | --- | --- |
| **L2 Payment Channels & Hold Invoices** | `fnn v0.10.1` (Rust) | **LIVE (CKB Testnet)** |
| **Browser Light Node** | `@nervosnetwork/fiber-js@0.10.1` (WASM + IndexedDB) | **LIVE (CKB Testnet)** |
| **L1 CKB & xUDT Minting/Funding** | `@ckb-ccc/core` + official testnet xUDT script | **LIVE (CKB Testnet)** |
| **Passkey Authentication** | Browser WebAuthn (CTAP2) | **LIVE (Browser Native)** |
| **Hosting Requirements** | Public HTTPS server with `COOP: same-origin`, `COEP: require-corp`, and WSS TLS proxy to Hub `fnn` port | **REQUIRED FOR PROD/DEMO** |
| **Naira Bank Off-Ramp** | Simulated payout preview | **`[MOCKED]` — Explicitly labeled** |
