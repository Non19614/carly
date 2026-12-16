# Carly — Delivery-Code Escrow on CKB Fiber Network

**Pay strangers in Instagram & WhatsApp DMs without trusting them first.**
Buyer funds lock in a **CKB Fiber Network (`fnn v0.10.1`) hold invoice** and release **only** when the buyer reveals their delivery secret `S₂` (`H₂ = sha256(S₂)`) at physical handover.

---

## Hosted Live URLs (CKB Testnet)

- **Live Web App (HTTPS + COOP/COEP):** https://app-production-cad57e53.up.railway.app
- **Public Verification Log (In-Browser SHA-256 Chain + CKB Anchor):** https://app-production-cad57e53.up.railway.app/#/verify
- **Testnet Harness Benchmarks:** https://app-production-cad57e53.up.railway.app/#/benchmarks
- **Fallback Replay Mode (when Hub is unreachable):** https://app-production-cad57e53.up.railway.app/#/replay

---

## One Rule That Cannot Be Broken

> **Invariant 1 (Delivery-Code Preimage Exclusivity):** Neither the seller nor Carly's Hub can settle a locked escrow without the exact buyer-generated secret `S₂` satisfying `sha256(S₂) == payment_hash`. Wrong codes fail cryptographically inside `fnn` (`-32000 Hash mismatch`); cancelled holds cannot be settled even with the real `S₂` (`-32000 Invoice is already cancelled`). For a non-responsive seller, every payment caps `tlc_expiry_limit = deliveryWindow + 4h` (Fiber's hardcoded `14,400,000 ms` random expiry reserve), bounding worst-case wait at **delivery window + 4 hours** (minimum **6h 40m / 400 min** on 1-hop; cooperative seller cancel refunds in `< 100 ms`).

---

## Wallet Mode & Custody Disclosures (Read Before Testing)

- **First Escrow (Instant Default):** Runs on **`[DEMO HOSTED BUYER NODE]`** — Carly operates a demo testnet buyer Fiber channel (measured **`239 ms`** lock on Railway) so you can test immediately without waiting for L1 channel confirmation. Your browser still exclusively generates and holds delivery secret `S₂`.
- **Own-Wallet Mode (After Switching):** Click **"Own Browser Node (WASM + Passkey)"** on the checkout screen to boot a real **`@nervosnetwork/fiber-js@0.10.1`** WASM light node inside your browser tab (Passkey + IndexedDB, 1-hop WSS to Carly Hub; cold-start measured **10 of 10 in this run, median 116 s, max 213 s**; browser WASM lock **`1,824 ms`**). Own-wallet custody is claimed **only** after this switch completes and the active badge shows **`ACTIVE: OWN BROWSER WALLET (WASM + Passkey)`**.
- **Two-Sided Dispatch Deposit (M4):** Optional seller-held dispatch deposit hold invoice (`H₁ = sha256(S₁)`, generated in the seller's browser; **10%** default example, hard-capped at **≤ 20%** max, refundable until dispatch). Seller false-dispatch is a documented residual risk.
- **Other Explicit Disclosures:**
  - Seller settled balance post-handover is a **`[DISCLOSED]`** hosted balance on Carly's Hub until withdrawn.
  - Naira (NGN) payout preview is **`[MOCKED]`**; real Naira cash-out requires a licensed Nigerian off-ramp/VASP partner.
  - If the live Hub is unreachable, the app enters a clearly labelled **`[REPLAY MODE]`** (`#/replay`) of recorded real CKB testnet runs.

---

## Measured CKB Testnet Results (`fnn v0.10.1` + `@nervosnetwork/fiber-js@0.10.1`)

| Verification | Runs (`n`) | Success | Wilson 95% CI | Median Lock / Settle (or Cancel) | Artifact |
| --- | --- | --- | --- | --- | --- |
| **1-Hop Hold → Settle (`S₂`)** | 100 | 100 | `[96.30%, 100.00%]` | `33 ms` / `27 ms` | [run100_summary.json](fixtures/pillar3/run100_summary.json) |
| **1-Hop Hold → Cancel & Refund** | 100 | 100 | `[96.30%, 100.00%]` | `33 ms` / `28 ms` | [run100_summary.json](fixtures/pillar3/run100_summary.json) |
| **Unpaid Invoice Expiry (`2s`)** | 100 | 100 | `[96.30%, 100.00%]` | N/A | [run100_summary.json](fixtures/pillar3/run100_summary.json) |
| **Browser WASM 1-Hop Hold → Settle** | 30 | 30 | `[88.65%, 100.00%]` | `188 ms` / `105 ms` | [one_hop_hold_30.json](fixtures/pillar4/one_hop_hold_30.json) |
| **Public Railway Browser WASM Cold-Start** | 10 | 10 | `[72.25%, 100.00%]` | `116 s` median (`213 s` max) | [railway_cold_starts_10.json](fixtures/pillar4/railway_cold_starts_10.json) |
| **Security & Protocol Attack Passes (M1+M2+Auth+M4+M7)** | 38 | 38 | — | — | [docs/LIMITS.md](docs/LIMITS.md) |

---

## Run Locally (Fresh Clone)

Requires **Node.js 22+**.

```bash
npm ci
npm run build
# Start the web + API server (enters [REPLAY MODE] automatically if no local fnn node is running):
PORT=4000 CARLY_BIND_HOST=127.0.0.1 npm start
```

Open `http://127.0.0.1:4000` (with COOP/COEP headers enabled). To connect to your own local `fnn v0.10.1` CKB Testnet hub, set `CARLY_SELLER_FIBER_RPC=http://127.0.0.1:8237` and `CARLY_DEMO_BUYER_FIBER_RPC=http://127.0.0.1:8227`.

---

## Documentation

- [Hackathon Submission Mapping (`docs/SUBMISSION.md`)](docs/SUBMISSION.md)
- [Demand Evidence (`docs/DEMAND.md`)](docs/DEMAND.md)
- [Architecture (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)
- [System Invariants (`docs/INVARIANTS.md`)](docs/INVARIANTS.md)
- [Threat Model (`docs/THREATS.md`)](docs/THREATS.md)
- [Measured Limits & Attack Log (`docs/LIMITS.md`)](docs/LIMITS.md)
- [Go-To-Market & Commercialization (`docs/GTM.md`)](docs/GTM.md)
- [Judge 5-Minute Walkthrough (`docs/JUDGES.md`)](docs/JUDGES.md)
