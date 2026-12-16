# Carly — Code Walkthrough & Judge Q&A Study Guide

A compact, accurate guide to every critical code path in Carly, what can go wrong, and honest answers to the 15 questions judges are most likely to ask.

---

## Part 1 — The 10 Key Code Paths

### 1. Client-side 80-bit delivery secret (`S₂`) and payment hash (`H₂`)
- **Files:** [`web/main.js`](../web/main.js) (`getOrCreateOrderSecret`, `encodeBase32Grouped`) and [`packages/escrow-core/crypto.mjs`](../packages/escrow-core/crypto.mjs) (`generateDeliverySecret`, `decodeDeliveryCode`, `verifyPreimage`).
- **How it works:** Buyer's browser draws 10 CSPRNG bytes (80 bits) → formats `CARLY-XXXX-XXXX-XXXX-XXXX` (Crockford-like Base32 without `0/O/1/I`) → computes `S₂ = sha256("carly-v1:" + cleaned)` (32 bytes) → computes `H₂ = sha256(S₂)`. Only `H₂` is sent to `POST /api/orders/:id/invoice`. `S₂` stays in `localStorage`.
- **What can go wrong:** If the buyer clears browser storage before handover without backing up, `S₂` is lost (order refunds at expiry). Mitigated by AES-256-GCM encrypted backup download, show-again screen, and send-to-myself on WhatsApp.

### 2. Order creation & 20% dispatch deposit cap (`H₁`)
- **Files:** [`web/main.js`](../web/main.js) (`renderCreateView`) and [`packages/escrow-core/escrow-service.mjs`](../packages/escrow-core/escrow-service.mjs) (`createOrder`).
- **How it works:** Seller enters their dispatch cost; UI defaults deposit to `min(dispatchCost, 20% of order)`. Seller's browser generates 32-byte CSPRNG `S₁`, stores it in `localStorage`, and sends only `H₁ = sha256(S₁)`. Server enforces `deposit <= 0.20 * amount`, rejects duplicate `H₁` (`409`), and returns a 128-bit `sellerToken` (stored server-side as SHA-256 hash only).
- **What can go wrong:** If the seller loses `S₁` or switches browsers before dispatching, they cannot claim the dispatch deposit (buyer can still cancel pre-dispatch or settle goods at handover).

### 3. Hold invoice minting (`new_invoice` with `payment_hash` only)
- **Files:** [`packages/escrow-core/escrow-service.mjs`](../packages/escrow-core/escrow-service.mjs) (`attachBuyerHashAndCreateInvoice`) and [`packages/escrow-core/fiber-client.mjs`](../packages/escrow-core/fiber-client.mjs) (`newHoldInvoice`).
- **How it works:** Calls `fnn` `new_invoice` on the Carly Hub with `payment_hash: H₂`, `hash_algorithm: "sha256"`, and `final_expiry_delta` validated inside `[160 min, 312 h]`. Also mints a separate hold invoice for `H₁` if `deposit > 0`.
- **What can go wrong:** `fnn v0.10.1` rejects `final_expiry_delta < 160 min` (`9,600,000 ms`). Enforced in `packages/escrow-core/constants.mjs` (`validateDeliveryWindowMs`).

### 4. Locking funds with capped TLC expiry (`send_payment`)
- **Files:** [`web/main.js`](../web/main.js) (`handlePayWasm`) and [`packages/escrow-core/fiber-client.mjs`](../packages/escrow-core/fiber-client.mjs) (`sendPayment`).
- **How it works:** Every payment passes `tlc_expiry_limit = deliveryWindowMs + 14,400,000 ms` (the hardcoded 4-hour random expiry reserve in `fnn v0.10.1`). Without this cap, `fnn` defaults to 14 days and pads 160-minute holds out to 11.4 days.
- **What can go wrong:** If a channel has insufficient outbound balance or wrong asset (`CKB` vs `test TUSD`), `fnn` rejects the payment immediately (`max outbound liquidity 0`).

### 5. Own-browser WASM node (`@nervosnetwork/fiber-js`) + auto-switch
- **Files:** [`web/main.js`](../web/main.js) (`bootBrowserWasmNode`, `runPasskeyAndPreopenChannel`), [`server/index.mjs`](../server/index.mjs) (`/api/ckb-rpc`, `/api/faucet`), [`vercel.json`](../vercel.json) (COOP/COEP headers).
- **How it works:** One explicit tap starts Passkey + WASM boot in parallel, claims testnet CKB via `/api/faucet` (with per-IP & daily caps), and opens a 500 CKB 1-hop channel to Carly Hub over WSS. Hosted demo wallet stays usable meanwhile; once `ChannelReady` arrives, `walletMode` auto-switches to `"browser"`. IndexedDB persists the channel for ~2.5 s reloads.
- **What can go wrong:** Missing `COOP: same-origin` or `COEP: require-corp` breaks `SharedArrayBuffer`. First-time L1 funding + 4-block confirmation takes ~93–213 s (unavoidable on CKB Testnet without 0-conf JIT channels).

### 6. QR deep-link handover (`#/seller/:id?code=...`)
- **Files:** [`web/main.js`](../web/main.js) (`renderBuyerView`, `route`, `renderSellerView`).
- **How it works:** Buyer's QR encodes `${location.origin}/#/seller/${orderId}?code=${deliveryCode}`. Because `?code=` is inside the `#` URL hash fragment, browsers never send it in HTTP GET requests or server logs. On load, `renderSellerView` strips `?code=` via `history.replaceState` and pre-fills `#code-input`.
- **What can go wrong:** Older double-hash URLs (`#code=`) get percent-encoded to `%23code=` by iOS Safari — our router accepts both `?code=` and `%23code=`.

### 7. Seller local `sha256(code) == H₂` check before settling on Fiber
- **Files:** [`web/main.js`](../web/main.js) (`computeCodeHashBrowser`, `verifyCodeLocally`, `#btn-settle`).
- **How it works:** As the seller types or scans a code, `computeCodeHashBrowser` derives `S = sha256("carly-v1:" + code)` and `H = sha256(S)` locally in WebCrypto and compares against `order.paymentHash`. Valid codes display **`Valid. Hand over the parcel.`**; invalid codes are rejected locally **without calling Fiber**. A separate judge button sends a wrong code directly to `fnn` to prove `-32000: Hash mismatch`.
- **What can go wrong:** A malicious caller bypassing the UI still hits `fnn`'s `settle_invoice(H₂, wrong_S)` check, which rejects cryptographically.

### 8. Dispatch deposit claim & pre-dispatch cancel
- **Files:** [`packages/escrow-core/escrow-service.mjs`](../packages/escrow-core/escrow-service.mjs) (`markDispatched`, `cancelPreDispatch`, `cancelOrder`).
- **How it works:** Before dispatch, either buyer (`X-Carly-Buyer-Token`) or seller (`X-Carly-Seller-Token`) can cancel both holds (`cancel_invoice` refunds in <100 ms local / 472 ms public Railway). Once seller reveals `S₁` at dispatch, `H₁` settles to cover rider cost while `H₂` stays locked until handover.
- **What can go wrong:** If the buyer inspects the parcel and still refuses to reveal `S₂`, the deposit covers rider cost only — the goods hold still refunds at expiry (no arbitration by design).

### 9. Hash-chained event log + CKB L1 anchor (`/verify`)
- **Files:** [`packages/escrow-core/escrow-service.mjs`](../packages/escrow-core/escrow-service.mjs) (`appendEvent`), [`server/index.mjs`](../server/index.mjs) (`/api/verify-log`, CKB L1 anchor), [`web/main.js`](../web/main.js) (`verifyEventsInBrowser`, `verifyAnchorOnCkb`).
- **How it works:** Every state transition appends `entryHash = sha256(prevHash | canonicalPayload)` to `data/verify-log.json` and periodically anchors `CARLY-ANCHOR-V1|<seq>|<headHash>` into a CKB Testnet cell's `outputData`. `#/verify` recomputes the entire chain and fetches the L1 tx via `get_transaction` in the browser.
- **What can go wrong:** Tamper-evidence proves whether published log records were altered after anchoring; it is not standalone cryptographic proof of an off-chain channel state.

### 10. Server security boundaries (tokens, rate limits, RPC proxy)
- **Files:** [`server/index.mjs`](../server/index.mjs) (`DAILY_CAPS`, `/api/ckb-rpc`, `checkRateLimit`).
- **How it works:** Global `GET /api/orders` returns `403` (prevents enumeration). `sellerToken` and `buyerToken` are stored only as SHA-256 hashes. `/api/ckb-rpc` allowlists only read/tx methods (`403` on `set_ban`, `413` >64 KB, `429` >80/min). Hub RPC is private-network + Bearer-token only.
- **What can go wrong:** Shared hackathon Wi-Fi NAT shares an IP; caps are tuned (`200` open orders/IP, `100` demo locks/IP/day) so multiple judges on one network don't block each other.

---

## Part 2 — 15 Likely Judge Questions & Accurate Answers

1. **Why do you need CKB Fiber instead of a normal Stripe/Paystack escrow?**
   - Normal payment gateways hold custody of the buyer's funds and require a licensed escrow entity + manual dispute desk. Fiber hold invoices (`new_invoice` with `payment_hash` only) enforce the release condition (`sha256(S₂) == H₂`) at the payment-channel layer so neither Carly nor the seller can touch locked funds without the buyer's code.

2. **Is Carly fully non-custodial?**
   - **While locked:** yes for the buyer — the buyer generates `S₂` locally, and in Own Browser Wallet mode pays from their own `@nervosnetwork/fiber-js` WASM node. **Two honest boundaries:** (1) the first order defaults to a disclosed Demo Hosted Buyer Node for instant clicks (switchable to Own Browser Wallet), and (2) once settled with `S₂`, the seller's settled balance stays on the Carly Hub in this testnet demo (seller withdrawal is not built).

3. **Why does Own Browser Wallet setup take ~90–120 seconds when Passkeys are fast?**
   - Passkey + WASM boot only takes **~2–3 seconds**. The remaining time is CKB Testnet L1 physics: ~15–30 s for the testnet faucet tx (1 block) + ~60–90 s for `open_channel` (4 L1 block confirmations required by `fnn v0.10.1`). Return visits in the same browser recover from IndexedDB in **~2.5 s**. Meanwhile, the demo wallet stays usable and auto-switches when ready.

4. **Why didn't you use a 6-digit PIN for the delivery code?**
   - Because `H₂ = sha256(S₂)` is public to the seller/hub. A 6-digit PIN (`10⁶` possibilities) is brute-forced offline in `~0.0001 s` on a single RTX 4090 (`10¹⁰` SHA-256/s). Carly uses an **80-bit CSPRNG** grouped Base32 code (`2⁸⁰ ≈ 1.2 × 10²⁴` hashes) scanned via QR deep link by default.

5. **What stops a buyer from taking the parcel and refusing to reveal the code?**
   - Nothing forces a buyer to reveal `S₂` — there is **no arbitration by design**. To protect the seller's rider cost, Carly adds an optional dispatch deposit (`H₁`, defaulted to `min(dispatch cost, 20% of order)`) that settles when the seller dispatches. For the remaining 80%+, Carly relies on physical inspection-then-scan handover, expiry, and the neutral public record + statements.

6. **What happens if the seller disappears after the buyer locks funds?**
   - If the seller never settles or cancels, the hold expires and refunds automatically without force-closing. Because `fnn v0.10.1` defaults `tlc_expiry_limit` to 14 days and pads expiries up to 11.4 days, Carly passes `tlc_expiry_limit = deliveryWindowMs + 14,400,000 ms` (4h hardcoded reserve). Tested 30/30 auto-refunded cleanly (`fixtures/pillar3/one_hop_capped_expire_30.json`).

7. **What happens if the buyer loses their code or clears browser storage?**
   - The buyer has three recovery tools: (1) AES-256-GCM encrypted `.enc.json` backup download, (2) the Show-again screen on the slip, and (3) a one-tap "Send to myself on WhatsApp" button. If unbacked storage is wiped before handover, the code cannot be recovered by Carly, and the hold refunds automatically at expiry.

8. **Why doesn't Carly use WebAuthn PRF to derive the code from the Passkey?**
   - WebAuthn PRF support is still inconsistent across Safari/WebKit and mobile authenticators. Per our scope rule, anything not verified across Chrome desktop, Android Chrome, and WebKit with cleared storage is cut rather than half-shipped.

9. **Can the seller verify the buyer's code BEFORE handing over the parcel?**
   - Yes. The seller's browser computes `sha256("carly-v1:" + code)` and checks `sha256(S) == H₂` locally, displaying **`Valid. Hand over the parcel.`** before calling Fiber — and rejecting bad codes locally with zero RPC calls.

10. **Does Carly work with stablecoins, or only volatile CKB?**
    - `test TUSD` (official CKB Testnet xUDT script) is implemented and verified `60/60` (30 settle + 30 cancel) plus `5/5` attack tests (rejecting wrong asset, spoofed script, and CKB-only channels) on local `fnn v0.10.1` nodes (`fixtures/m6_tusd_30.json`). On the public Railway Hub, only native CKB channels are provisioned today; `test TUSD` on the public Hub is on the Roadmap (not built).

11. **Why are there no Naira (₦) prices in the app?**
    - Testnet CKB has no fiat value. Showing fake Naira conversions or mocked bank payouts creates misleading UX; Carly shows exact `test CKB` / `test TUSD` amounts and leaves regulated fiat off-ramps on the Roadmap (not built).

12. **What happens if the Carly Hub goes offline mid-hold?**
    - Tested live (`fixtures/pillar2/2e_state.json`): killing the Hub mid-hold and restarting recovered settlement in `11.7 s` (`fnn` replays queued fulfills on reconnect). If the Hub stays unreachable, the web app automatically switches to `[REPLAY MODE]` at `#/replay`.

13. **How do we know your `/verify` log isn't faked by the server?**
    - Every event is SHA-256 hash-chained and periodically anchored into a live CKB Testnet transaction's `outputData` (`CARLY-ANCHOR-V1|<seq>|<headHash>`). Clicking **Tamper Test** on `#/verify` mutates a record and proves the browser catches both `CHAIN_BROKEN` and `ANCHOR_MISMATCH` against CKB L1.

14. **Have real users tested this outside your laptop?**
    - The full 6-step judge flow was verified on a physical iPhone 14 Pro Max over cellular data (`R9`). Two unverified Discord testers also tried the live link and caught a real QR-camera scanning bug (raw hex opening Google Search), which we fixed immediately with a `#/seller/<id>?code=...` fragment deep link. Structured Lagos buyer/seller interviews remain open work.

15. **What is NOT built yet?**
    - Four things, listed openly under *Roadmap (not built)*: (1) public Railway Hub `test TUSD` channel, (2) seller withdrawal from the Carly Hub, (3) 2-hop `trampoline_hops` routing, and (4) a regulated fiat off-ramp via a licensed partner.
