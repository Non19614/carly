# Internal Competitive Analysis (`docs/COMPETITORS.md`)

> **INTERNAL ONLY — DO NOT LINK FROM `README.md` OR JUDGE-FACING DOCS.**
> Every claim below is grounded in fetched primary sources (GitHub repos, live sites, and public product pages) as of **2026-12-15**.

---

## Comparison Matrix

| Dimension | **Carly (This Project)** | **Aldgate** | **AgentPay** | **Truce (TruceHQ)** | **EscrowPay (EscrowPay Africa)** |
| --- | --- | --- | --- | --- | --- |
| **Primary Source** | Local testnet fixtures (`fixtures/pillar{1..4}/`) | `https://github.com/angelraph/aldgate` (`https://aldgate-five.vercel.app`) — *fetched README directly* | `https://github.com/alefnt/AgentPay` — *fetched README directly* | `https://trucehq.com/` — *fetched homepage directly* | `https://escrowpay.app/` — *fetched homepage directly* |
| **Domain & User** | Social-commerce buyers & sellers (Lagos beachhead, global trust gap) | Indonesian *arisan* (rotating savings circles: *arisan*, *ajo*, *esusu*) | Autonomous AI agents paying each other for API/MCP tasks | Human & AI dispute mediation (deposits, unpaid invoices, personal debts) | Nigerian WhatsApp/IG shoppers, vendors & freelancers |
| **Rail / Tech Stack** | CKB Fiber Network (`fnn v0.10.1`) hold invoices + `@nervosnetwork/fiber-js` browser WASM + xUDT stablecoins | CKB Fiber Network (`fnn v0.10.1`) hold invoices + browser Fiber node (`/dompet`) with passkey + hub witness signatures | CKB Fiber Network hold invoices + BTC Lightning CCH + `@agentpay-dev/mcp-server` | AI mediator + MIT open-source **EVM** escrow template (not Fiber/CKB) | Fiat Naira (CBN-licensed **Rubies Microfinance Bank**) + NIN/BVN KYC (Prembly) |
| **What Is Live / Proven** | CKB testnet `fnn v0.10.1`: 30/30 2-hop settle, 30/30 cancel, xUDT channel hold+settle, 30/30 1-hop browser WASM hold+settle (all fixtures saved); 160m TLC expiry running in background | Live Vercel site + CKB testnet `fnn v0.10.1` proofs: 3-round circle, rolling guarantee (*jaminan bergulir*), sealed-bid *arisan*, JIT inbound (101s), public `/verifikasi` hash-chained log, browser `/dompet` node | Published npm packages (`@agentpay-dev/core`, `sdk`, `mcp-server`), MCP Registry listing, Fiber hold-invoice API escrow | Live web app (`trucehq.com`) for free AI mediation + EVM escrow contract template | Live commercial Nigerian product (`escrowpay.app`) on WhatsApp + EscrowPay Services (milestones) + EscrowPay API + Scam Check |
| **What Is Mocked / Missing** | NGN bank payout from CKB/xUDT (**labeled mock**); 2-hop browser trampoline (stretch) | No fiat IDR off-ramp; relies on hub witness signature to coordinate simultaneous multi-party reveal | No human commerce UX, no fiat off-ramp, no mobile browser wallet | Not on CKB/Fiber; mediation is advisory unless paired with EVM escrow | Not non-custodial (funds held in MFB bank account); Nigeria/Naira only |

---

## Where Carly Is Stronger vs Weaker (With Evidence)

### vs. Aldgate (`angelraph/aldgate`)
- **Where Carly is stronger:**
  - **2-party commerce vs N-party coordination:** Carly's core loop needs only 1 buyer + 1 seller and **zero** hub-witness coordination to unlock (`H = sha256(S)` revealed directly at doorstep), whereas Aldgate requires all N circle members to lock + hub to sign a witness statement before secrets are revealed.
  - **1-hop hub-hosted seller:** Buyer browser node pays in **1 hop** (~188 ms lock, ~105 ms settle, 30/30 verified), avoiding multi-hop gossip issues.
  - **Staged delivery/service milestones + embeddable widget:** Directly serves everyday e-commerce & services, not only savings circles.
- **Where Carly is weaker (and what to learn from Aldgate):**
  - Aldgate already ships a polished live Vercel site, public `/verifikasi` hash-chained proof viewer, `/dompet` browser passkey node, rolling guarantee, and JIT inbound channel opening (101s proven). Carly's Milestones M3, M7, and M8 must reach the same level of verifiable testnet proof.

### vs. AgentPay (`alefnt/AgentPay`)
- **Where Carly is stronger:**
  - **Human-facing product & market:** *"Show Me the Use Case"* explicitly prioritizes real-world consumer/merchant UX and PMF over developer/infra SDKs. Carly targets a measurable multi-billion-dollar human social-commerce fraud problem (`docs/DEMAND.md`), with WhatsApp/IG pay-safely links and doorstep delivery codes.
  - **Browser WASM wallet + Passkey:** Humans pay from a mobile/desktop browser without running a CLI or MCP server.
- **Where Carly is weaker:**
  - AgentPay already has published npm packages, MCP Registry integration, and BTC Lightning CCH framing for agent-to-agent workflows.

### vs. Truce (`trucehq.com`)
- **Where Carly is stronger:**
  - **True Fiber L2 off-chain hold invoices:** Sub-200ms lock/settle on CKB Fiber with zero L1 gas per escrow and multi-asset xUDT support (Truce uses EVM smart contracts + AI mediation, not CKB Fiber).
  - **No third-party mediator needed for happy path:** Cryptographic preimage `S` releases funds automatically at physical handover.
- **Where Carly is weaker:**
  - **Dispute resolution:** Truce explicitly handles grey-area disputes ("item damaged / partial refund / split") via AI mediation and signed splits. Pure Fiber hold invoices are binary (100% settle with `S` or 100% refund on cancel/expiry) — Carly's **M5 Staged Escrow** partially mitigates this by splitting deposit vs delivery codes, but does not offer arbitrated partial splits.

### vs. EscrowPay (`escrowpay.app`)
- **Where Carly is stronger:**
  - **Cryptographically non-custodial hold:** EscrowPay holds buyer Naira in a CBN-licensed MFB account (custodial trust + bank settlement delays + Nigeria-only). Carly cannot move or steal locked funds — only the buyer's secret `S` can settle the hold invoice.
  - **Global / cross-border ready:** Works anywhere with a browser and stablecoin liquidity (USD-pegged xUDT avoids Naira depreciation during multi-day holds).
  - **Publicly verifiable track record (M7):** Seller completion/cancel history is derived from verifiable cryptographic records rather than opaque centralized ratings.
- **Where Carly is weaker:**
  - **Fiat Naira UX & regulatory footing:** EscrowPay works natively inside WhatsApp with Naira bank transfers and NIN/BVN identity checks today, with zero crypto onboarding or 90-second L1 channel opens. Carly's Naira off-ramp is **mocked** for the hackathon and requires real off-ramp partnership + legal counsel before production launch in Nigeria.
