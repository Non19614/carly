# Platform Findings Log (`docs/FINDINGS.md`)

Empirical, surprising, or undocumented platform behaviours discovered while running live CKB Testnet (`Pudge`) feasibility experiments on **`fnn v0.10.1 (d9b6bbd 2026-11-14)`** and **`@nervosnetwork/fiber-js@0.10.1`** on **2026-12-15**.

---

## 1. `invoice.expiry` Does NOT Expire a Held TLC (Critical Escrow Discovery)
- **What we expected:** Setting `expiry = 6` seconds on a hold invoice would auto-cancel/refund the held payment after 6 seconds.
- **What actually happened (verified live, `fixtures/pillar1/1a_1b_expiry_behaviour.json`):**
  - If the invoice is **unpaid** (`Open`), `expiry` transitions it to `Expired` and `send_payment` rejects late attempts (`"invoice is expired"`).
  - If the invoice is **already paid/held** (`Received`), `expiry` elapsing does **NOT** change status or refund the buyer! The invoice stays `Received`, the buyer's payment stays `Inflight`, and `settle_invoice(payment_hash, preimage)` **still succeeds** (`Paid` / `Success`) after `invoice.expiry` has elapsed.
- **Implication for Carly:** `invoice.expiry` is ONLY the *checkout window* (how long the buyer has to lock funds). The *escrow delivery hold window* is governed solely by **`final_expiry_delta`** (the TLC timelock), whose hard protocol floor is **160 minutes (2h 40m)**!

## 2. Hard Floor & Exact Multi-Hop Ceiling on `final_expiry_delta`
- **Hard minimum:** `MIN_TLC_EXPIRY_DELTA = 9,600,000 ms` (**160 minutes / 2h 40m**). Passing `9,599,999` is rejected by `new_invoice` (`"final_expiry_delta must be greater than or equal to 9600000"`).
- **Hard invoice maximum:** `MAX_PAYMENT_TLC_EXPIRY_LIMIT = 1,209,600,000 ms` (**14 days / 336 hours**). Passing `1,209,600,001` is rejected by `new_invoice`.
- **Multi-hop routing ceiling (verified live, `fixtures/pillar2/2a_expiry_delta.json` + boundary probe):**
  - `new_invoice` accepts `final_expiry_delta = 336h`, **but `send_payment` fails** with `PathFind error: no path found` if `final_expiry_delta + hop_deltas > 336h`, and fails in-flight with `ExpiryTooFar` (`The tlc expiry too far`) at exact boundary `336h - (hops * 4h)`.
  - On our 2-hop topology (`buyer -> hub -> seller`, default `tlc_expiry_delta = 4h` per hop):
    - `332h` → `PathFind error: no path found`
    - `328h` → `The tlc expiry too far`
    - **`327.9h` (13 days, 15 hours, 54 minutes)** → **ACCEPTED & HELD!**
  - **Formula:** Safe max `final_expiry_delta` ≈ `336h - (hops × tlc_expiry_delta) - safety_margin`.

## 3. CLI `--help` vs Runtime Default Mismatch for `tlc_expiry_delta`
- `fnn --help` prints: `--fiber-tlc-expiry-delta ... [default: 86400000 (1 day)]`.
- Actual compiled runtime default (`crates/fiber-lib/src/fiber/config.rs:42` and live `node_info` RPC `tlc_expiry_delta: "0xdbba00"`): **`14,400,000 ms` (4 hours)**!

## 4. Live In-Flight TLC Cap Hit 90 (vs 125 Constant in `channel.rs`)
- `crates/fiber-lib/src/fiber/channel.rs:353` defines `MAX_TLC_NUMBER_IN_FLIGHT: u64 = 125`.
- In our live concurrent hold stress test (`fixtures/pillar2/2b_in_flight_tlc_cap.json`, 1 CKB each on a 9,900 CKB channel `buyer -> hub`), **90 concurrent in-flight TLCs succeeded**, and attempt **#91 failed** with `PathFind error: no path found`.
- **Implication for Carly:** A single `hub -> seller` channel can hold at most ~90 concurrent active escrow orders per direction (more than enough for a single social-commerce vendor, but a **hub** serving many buyers through a single channel or a high-volume merchant needs multiple channels or higher negotiated limits).

## 5. `open_channel` RPC Parameter Change (`pubkey`, Not `peer_id`)
- In `fnn v0.10.1`, `open_channel` requires `"pubkey"` (33-byte compressed secp256k1 pubkey), NOT `"peer_id"` (base58 PeerId). Passing `peer_id` returns `-32602 Invalid params: missing field pubkey`.

## 6. Auto-Accept Channel Funding Locks Counterparty's Only L1 UTXO
- By default, `auto_accept_channel_ckb_funding_amount` is `100 CKB` (`0x2540be400`). When `hub` auto-accepted `buyer`'s channel open, `hub` spent its single 100,000 CKB UTXO to contribute 100 CKB, locking its 99,900 CKB change cell until the funding tx confirmed on L1.
- **Implication for Carly Hub Ops:** A production Hub MUST pre-split L1 CKB into a pool of UTXOs (e.g. 20–50 cells) so concurrent channel opens don't serialize on L1 block confirmation.

## 7. `fnn` Encrypts `ckb/key` In-Place on First Startup
- Even with `FIBER_SECRET_KEY_PASSWORD=""`, `fnn` encrypts the raw hex key file in `nodes/<role>/ckb/key` in-place on first boot (scrypt + AES-GCM JSON) and logs `Successfully backed up key: key`. External tools cannot read `ckb/key` as raw hex after `fnn` has started.

## 8. Queued Fulfill Survives Hub Outage Mid-Hold (`v0.10.0+` PR #1709)
- In Pillar 2e (`fixtures/pillar2/2e_state.json`), we killed `hub` while a 2-hop hold was `Received` on `seller`, called `settle_invoice(S)` on `seller` while `hub` was completely offline (`settle_invoice` returned `null` error, status stayed `Received`), and then restarted `hub`.
- `seller` automatically replayed the queued fulfill upon reconnection, and `buyer` reached `Success` in **11.7 seconds** after `hub` came back up.

## 9. `fnn v0.10.1` Native WebSocket Port Sharing
- `--fiber-reuse-port-for-websocket` defaults to `true`, so a single `fnn` listening port (e.g., `8238`) serves BOTH TCP (`/tcp/8238/p2p/...`) and WebSocket (`/tcp/8238/ws/p2p/...`) P2P peers simultaneously.

## 10. `@nervosnetwork/fiber-js@0.10.1` README Config Bug & Browser Requirements
- The official `@nervosnetwork/fiber-js@0.10.1` README example uses `parseDocument(..., { schema: "failsafe" })` and then calls `config.setIn(["fiber", "announce_listening_addr"], false)`. In `yaml`'s `failsafe` schema, JS booleans have no tag and throw `Error: Tag not resolved for Boolean value` — callers must pass the string `"false"` (or omit `schema: "failsafe"`).
- Multithreaded WASM strictly requires `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` (`window.crossOriginIsolated === true`).
- WebAuthn Passkeys require a valid RP domain (`localhost` or HTTPS domain) — IP literals like `127.0.0.1` throw `SecurityError: This is an invalid domain`.

## 11. `v0.11.0-rc2` Breaking Changes & Hosted LSP Preview
- `v0.11.0-rc2` (2026-12-02, prerelease, explicitly marked *"Not for mainnet"*) removes V1 channels completely, moves the DB epoch irreversibly, requires `channel_features: "0x1"` for watchtowers, and introduces the first cut of **Hosted LSP** (`fiber-lsp-sdk` + isolated tenant runtimes with remote `RootSigner` + offline buffered delivery).
- `v0.10.1` (2026-11-13) is the latest stable release and matches `@nervosnetwork/fiber-js@0.10.1` (`latest` tag on npm).

## 12. Cross-Chain Hub (`cch`) Bridges Wrapped-BTC UDT Only, Not Native CKB or Stablecoins
- In `fnn v0.10.1` (`crates/fiber-lib/src/cch/`), `ReceiveBTC` creates an LND hold invoice with the Fiber invoice's `payment_hash` (SHA-256 only), so protocol-wise it can fund a SHA-256 Fiber hold invoice — **but** it requires self-hosting an LND node and settles exclusively in an 8-decimal **Wrapped BTC UDT** (`cch-wrapped-btc-type-script-args`), with `DEFAULT_MIN_OUTGOING_INVOICE_EXPIRY_DELTA_SECONDS = 6h` and `DEFAULT_ORDER_EXPIRY_DELTA_SECONDS = 36h`.

## 13. Browser WASM (`@nervosnetwork/fiber-js@0.10.1`) 2-Hop Private Channel Routing & Reload Persistence
- **IndexedDB persistence:** Both graceful reload (`await fiber.stop()` + reload) and **hard reload** (reloading the tab WITHOUT calling `fiber.stop()`) cleanly recovered the `ChannelReady` channel from IndexedDB on Desktop Chrome (`fixtures/pillar4/desktop_chrome.json`) and Android Emulator Chrome (`fixtures/pillar4/android_chrome.json`).
- **2-hop routing failure from browser light node:** While 1-hop payments (`browser -> hub`) succeeded **50/50 (100%)** on Desktop Chrome (p50 132ms) and **50/50 (100%)** on Android Chrome (p50 264ms), a 2-hop hold payment (`browser -> hub -> seller`) failed immediately with `PathFind error: no path found`. Because the browser node opened a private channel (`public: false`) to `hub` and did not hold the downstream gossip graph for `hub -> seller`, multi-hop payments from a browser light node require **trampoline routing** (`trampoline_hops: [hub_pubkey]`) or explicit `hop_hints`.
- **Cold-start channel open latency:** Opening a brand-new channel from a browser WASM node took **80.4s** (Desktop) and **84.0s** (Android) of L1 CKB testnet confirmation time before the first off-chain payment could run.
- **Backgrounded tab caveat under CDP:** In both Playwright Desktop Chrome and Android Chrome over CDP, `document.visibilityState` remained `'visible'` even when another tab was focused or `KEYCODE_HOME` was pressed. True multi-hour mobile OS tab freezing / WebSocket suspension is therefore **not** proven by a 10-second CDP background test.

## 14. Primary Design Verified: 1-Hop Browser WASM → Hub-Hosted Seller (30/30 + Cold-Start Timings)
- **Fixture:** `fixtures/pillar4/one_hop_hold_30.json` (2026-12-15, Desktop Chrome, `@nervosnetwork/fiber-js@0.10.1` → `fnn v0.10.1` Hub).
- **Preimage exclusivity on 1-hop:** Wrong preimage (`0xaa...aa`) was rejected by Hub with `-32000 Hash mismatch`; real buyer preimage `S` settled in `157 ms`.
- **30 consecutive 1-hop hold→settle trials:** **30/30 (100.0%)**, Wilson 95% CI **`[88.65%, 100.00%]`**.
  - Lock latency: min `183 ms`, p50 **`188 ms`**, p95 `190 ms`, max `195 ms`, mean `187.4 ms`.
  - Settle latency: min `104 ms`, p50 **`105 ms`**, p95 `124 ms`, max `143 ms`, mean `107.5 ms`.
- **Cold-start channel open UX breakdown (fresh browser wallet):**
  - WASM boot: **`2,961 ms`** (~3.0s)
  - L1 testnet funding confirmation: **`26,452 ms`** (~26.5s)
  - `open_channel` → `ChannelReady` L1 confirmation: **`92,361 ms`** (~92.4s)
  - Total cold-start from already-funded wallet: **`96,070 ms`** (~96.1s); warm reload from IndexedDB takes ~`2.5s`.
- **Buyer-side funding:** Funded by L1 CKB / xUDT cells owned by the browser node's `ckbKey` (or an external wallet such as JoyID/CCC via `openChannelWithExternalFunding`).

## 15. `send_payment` Random Shadow-Route Expiry Padding (160m Hold Padded to 38–139 Hours!)
- **What we ran (`scripts/pillar3-tlc-expire-160m.mjs`, 2026-12-15, `fixtures/pillar3/path3B_tlc_expire_30.json`):** Locked 30 parallel holds on `buyer -> hub -> seller` with `final_expiry_delta = 9,600,000 ms` (160 min) and waited **210 minutes (3.5 hours)** without calling `settle_invoice` or `cancel_invoice`.
- **What actually happened:** **`0/30` refunded at `+210m`** (Wilson 95% CI `[0.00%, 11.35%]`) — all 30 remained `Inflight` / `Received`!
- **Root cause verified directly from `list_channels.pending_tlcs`:** Even though `get_invoice` confirmed `final_htlc_minimum_expiry_delta: 0x927c00` (160 min), `buyer`'s `send_payment` did not cap `tlc_expiry_limit` (which defaults to `MAX_PAYMENT_TLC_EXPIRY_LIMIT = 14 days` in `payment.rs:118`). `fnn`'s router added **randomized privacy padding** to each TLC's actual `expiry` timestamp—observed values across the first 5 holds ranged from **`+38.0 hours` (`0x1a281ed0068`) to `+138.67 hours` (`0x1a297622924`, 5.78 days)**!
- **Implication for Carly (CRITICAL):**
  1. Never promise a buyer an exact auto-refund time based solely on `new_invoice.final_expiry_delta`!
  2. Buyer's `send_payment` call **MUST explicitly pass `tlc_expiry_limit`** (tightly bounding `final_expiry_delta + hop_deltas`) to prevent `fnn` from randomly padding a 3-hour escrow into a 5-day lock!
  3. Carly's UI should read and display the **actual TLC `expiry` timestamp** from `list_channels` (not just the requested `final_expiry_delta`) so UX copy is 100% honest.
