# Internal Competitive Analysis (`docs/COMPETITORS.md`)

> **INTERNAL ONLY — DO NOT LINK FROM `README.md` OR JUDGE-FACING DOCS.**
> Every claim below is grounded in fetched primary sources (GitHub repos, live sites, and public product pages) as of **2026-12-15**.
> **Rule:** Compare ONLY what Carly has **built and verified today** (M1 Escrow Core + M2 **LOCAL** web app, not yet publicly hosted). Never claim Carly is "stronger" based on planned/unbuilt milestones.
> **Pre-Submission Rule:** Before final submission, re-check every competitor's live app and repo and update this table with fresh evidence. Never assume they stopped shipping.

---

## Comparison Matrix (Current Verified State as of 2026-12-15)

| Dimension | **Carly (Current: M1 + M2 LOCAL)** | **Aldgate** | **AgentPay** | **Truce (TruceHQ)** | **EscrowPay (EscrowPay Africa)** | **Reviewi** |
| --- | --- | --- | --- | --- | --- | --- |
| **Primary Source** | Local testnet fixtures (`fixtures/`) & local app (`localhost:5173`) | `https://github.com/angelraph/aldgate` (`https://aldgate-five.vercel.app`) — *fetched README* | `https://github.com/alefnt/AgentPay` — *fetched README* | `https://trucehq.com/` — *fetched homepage* | `https://escrowpay.app/` — *fetched homepage* | `https://reviewi.app/` — *fetched homepage* |
| **Domain & User** | Social-commerce buyers & sellers (Nigeria beachhead, global trust gap) | Indonesian *arisan* (rotating savings circles) | Autonomous AI agents paying for API/MCP tasks | Human & AI dispute mediation | Nigerian WhatsApp/IG shoppers, vendors & freelancers | Nigerian business reviews & social proof |
| **Rail / Stack** | CKB Fiber (`fnn v0.10.1`) hold invoices + `@nervosnetwork/fiber-js@0.10.1` browser WASM + Passkey | CKB Fiber (`fnn v0.10.1`) hold invoices + browser Fiber node (`/dompet`) + hub witness | CKB Fiber hold invoices + BTC Lightning CCH + MCP server | AI mediator + MIT open-source **EVM** escrow template | Fiat Naira (CBN-licensed Rubies MFB) + NIN/BVN KYC | Web directory (no payment rail) |
| **What Is Live / Verified Today** | **LOCAL ONLY (not yet publicly hosted):** CKB testnet `fnn v0.10.1` 100/100 1-hop settle & cancel, xUDT hold+settle, 30/30 1-hop browser WASM hold+settle, M1 9/9 + M2 7/7 local Chrome E2E attack pass | **PUBLICLY HOSTED** (`aldgate-five.vercel.app`) + CKB testnet `fnn v0.10.1` proofs: 3-round circle, rolling guarantee, sealed-bid, JIT inbound (101s), public `/verifikasi` hash-chain, browser `/dompet` | Published npm packages (`@agentpay-dev/core`, `sdk`, `mcp-server`), MCP Registry listing | **PUBLICLY HOSTED** (`trucehq.com`) free AI mediation + EVM escrow template | **LIVE COMMERCIAL** (`escrowpay.app`) WhatsApp fiat escrow + Services milestones + API + Scam Check | **LIVE COMMERCIAL** (`reviewi.app`) Nigerian business profiles & reviews (recent reviews Oct 2026) |
| **What Is Mocked / Missing** | **Not publicly hosted yet**; NGN off-ramp **`[MOCKED]`**; seller settled balance hosted on Hub `[DISCLOSED]`; M4–M8 not built yet | No fiat IDR off-ramp; requires hub witness for simultaneous multi-party reveal | No human commerce UX, no fiat off-ramp, no mobile browser wallet | Not on CKB/Fiber; mediation is advisory unless paired with EVM escrow | Custodial MFB bank account (not non-custodial); Nigeria/Naira only | No escrow, no payment rail, no cryptographic purchase proof |

---

## Honest Stronger / Weaker Comparison (Verified Capabilities ONLY)

### vs. Aldgate (`angelraph/aldgate`)
- **Where Carly is stronger today:** Simpler 2-party commerce flow (1 buyer + 1 seller, zero hub-witness coordination needed to unlock `H = sha256(S)`), 100/100 measured reliability with Wilson 95% CI `[96.30%, 100.00%]` on 1-hop hold→settle & cancel, and explicit 80-bit QR/Base32 delivery-code handover UX.
- **Where Carly is weaker today:** Aldgate is **already publicly hosted** on Vercel, ships a live `/verifikasi` public proof viewer, rolling guarantee, and JIT inbound channel opening (101s proven), whereas Carly M2 is currently **LOCAL** and M4–M8 are not yet built.

### vs. AgentPay (`alefnt/AgentPay`)
- **Where Carly is stronger today:** Human-facing social-commerce checkout UI (create link → browser WASM + Passkey → QR delivery code → seller settle/cancel) running in Chrome, targeting a consumer/merchant use case rather than CLI/MCP agent tooling.
- **Where Carly is weaker today:** AgentPay already ships published npm packages and MCP Registry integration, whereas Carly is local M1/M2.

### vs. Truce (`trucehq.com`)
- **Where Carly is stronger today:** Verified sub-200ms off-chain CKB Fiber hold invoices with zero L1 gas per escrow and cryptographic preimage release (Truce is EVM/AI mediation, not Fiber).
- **Where Carly is weaker today:** Truce is publicly hosted and handles grey-area partial-refund disputes via AI mediation; Carly's Fiber hold invoices are strictly binary (100% settle or 100% refund).

### vs. EscrowPay (`escrowpay.app`)
- **Where Carly is stronger today:** Buyer **locked** funds are cryptographically non-custodial (neither Carly nor the seller can claim locked funds without `S`; EscrowPay holds buyer Naira custodially in an MFB account).
- **Where Carly is weaker today:** EscrowPay is live in production on WhatsApp with native Naira bank transfers, NIN/BVN KYC, and milestone services; Carly is local CKB testnet with a **`[MOCKED]`** Naira off-ramp and a **`[DISCLOSED]`** hosted seller balance post-settlement.

### vs. Reviewi (`reviewi.app`)
- **Where Carly is stronger today:** Carly actually locks and settles funds cryptographically on delivery (`fnn v0.10.1`); Reviewi has no payment or escrow layer.
- **Where Carly is weaker today:** Reviewi is live with real Nigerian business discovery and qualitative customer reviews; Carly's public track record (M7) is not built yet.
