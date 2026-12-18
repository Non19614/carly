# Carly Architecture, State Machine & Trust Boundaries (`docs/ARCHITECTURE.md`)

## 1. Architecture — Who Holds Keys & Money at Each Step

```mermaid
flowchart LR
  subgraph BuyerBrowser["Buyer Browser (Non-Custodial)"]
    BKey["Delivery Code S2 (80-bit, carly-v2:orderId:code)"]
    BWasm["Fiber WASM Node (lazy-loaded on demand)"]
  end

  subgraph SellerBrowser["Seller Browser"]
    SId["P-256 Identity Key (sellerId in IndexedDB)"]
    S1["Dispatch Secret S1 (32-byte)"]
  end

  subgraph RiderPhone["Rider Phone (360px)"]
    RT["Scoped Rider Token (handover & settle ONLY)"]
  end

  subgraph CarlyBackend["Carly API + Railway Hub (fnn v0.10.1, Testnet)"]
    API["server/index.mjs + escrow-core"]
    Hub["Fiber Hub Channel (holds H1/H2 until settle/cancel)"]
    Float["Testnet L1 Payout Float (auto-forward / withdraw)"]
    Log["SHA-256 Hash-Chained Event Log"]
  end

  subgraph CKBL1["CKB Testnet L1"]
    Anchor["Anchor Tx (event chain root)"]
    Payout["L1 CKB / test TUSD Payout Tx"]
  end

  SId -->|"Signed POST /api/orders + H1"| API
  BKey -->|"Only H2 = sha256(S2) to /invoice"| API
  BWasm -->|"Locks Fiber Hold (H1 + H2, capped window+4h)"| Hub
  S1 -->|"POST /dispatch (reveals S1 -> deposit settles)"| API
  RT -->|"Submits S2 after doorstep inspection"| API
  API -->|"settle_invoice(H2, S2)"| Hub
  API -->|"0.5% goods fee, 0% on deposit/cancel"| Float
  Float -->|"Immutable ckt1... payout"| Payout
  Log --> Anchor
```

## 2. Order State Machine (All Transitions Including Refund & Expiry)

```mermaid
stateDiagram-v2
  [*] --> AWAITING_BUYER_HASH : Seller signs & creates order (P-256)
  AWAITING_BUYER_HASH --> INVOICE_OPEN : Buyer sends H2 = sha256(S2)
  INVOICE_OPEN --> LOCKED : Buyer pays H1 + H2 Fiber holds
  INVOICE_OPEN --> EXPIRED : Sweeper / checkout expiry (0% fee)

  LOCKED --> LOCKED : Seller reveals S1 -> DEPOSIT_SETTLED (dispatched)
  LOCKED --> CANCELLED : Pre-dispatch cancel (buyer/seller) -> 100% refund, 0% fee
  LOCKED --> CANCELLED : Post-dispatch reject -> goods refund (0% fee), seller keeps deposit
  LOCKED --> EXPIRED : Unrevealed at window+4h (60s sweeper) -> goods auto-refund, 0% fee
  LOCKED --> SETTLED : Valid S2 confirmed by fnn -> SAFE TO HAND OVER (0.5% goods fee)

  SETTLED --> [*] : L1 auto-forward or seller withdraw
  CANCELLED --> [*]
  EXPIRED --> [*]
```

## 3. Trust Boundaries

| Boundary | Enforced By | What Cannot Be Broken |
| :--- | :--- | :--- |
| **Buyer `S₂` -> Carly Server** | Cryptographic hashlock in `fnn` (`H₂ = sha256(S₂)`) | Neither Carly nor the seller can settle the goods hold without `S₂`. Wrong code fails inside `fnn` (`-32000 Hash mismatch`). |
| **Seller Deposit Cap** | Shared `computeDeposit()` (`packages/escrow-core/shared.mjs`) | Deposit can never exceed `min(declaredDispatchCost, 20%)`; `35%`/`50%` rejected `400`. |
| **Rider Capability Token** | `X-Carly-Rider-Token` checked in `server/index.mjs` | Rider can ONLY view slip, check handover eligibility, and settle. Rejected `403` on `/dispatch`, `/cancel`, `/withdraw`. |
| **Post-Settlement Custody (Testnet)** | Immutable `payoutAddress` set at link creation | Cannot be redirected at settle or withdraw. Without an address, settled funds sit on Carly Hub until withdrawn (**disclosed custodial boundary on testnet**). |
