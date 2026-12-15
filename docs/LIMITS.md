# Measured Limits & Post-Milestone Attack Pass Log (`docs/LIMITS.md`)

All figures below were measured live on **CKB Testnet (`Pudge`)** using **`fnn v0.10.1 (d9b6bbd 2026-11-14)`** and **`@nervosnetwork/fiber-js@0.10.1`**. Updated after every milestone's Kit v2 attack pass.

---

## 1. Headline Reliability (100-Hold Rerun — Primary 1-Hop Architecture)

Fixture: [run100_summary.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/pillar3/run100_summary.json) (2026-12-15, `buyer -> hub-hosted-seller`, running alongside 30 active 160-min TLC holds).

| Core Path | Runs (`n`) | Success | Rate | Wilson 95% CI | Lock ms (p50 / p95 / max) | Settle or Cancel ms (p50 / p95 / max) |
| --- | --- | --- | --- | --- | --- | --- |
| **Hold → Settle with code `S`** | 100 | 100 | **100.0%** | **`[96.30%, 100.00%]`** | `33 / 36 / 41` | `27 / 28 / 29` |
| **Hold → Cancel & Refund** | 100 | 100 | **100.0%** | **`[96.30%, 100.00%]`** | `33 / 35 / 39` | `28 / 29 / 57` |
| **Unpaid Invoice Expiry (`2s`)** | 100 | 100 | **100.0%** | **`[96.30%, 100.00%]`** | N/A | N/A |
| **Held TLC Auto-Expire (`160m` invoice, default `send_payment`)** | 30 | **0** | **0.0% at +210m** | **`[0.00%, 11.35%]`** | 30/30 locked | **Root cause found:** `send_payment` omitted `tlc_expiry_limit` (defaults to 14d), so `fnn` randomly padded actual TLC `expiry` to **38.0h–138.7h**! See Finding #15 in `FINDINGS.md`. Must cap `tlc_expiry_limit` in `send_payment` and re-run. |

### Disclosed Earlier Runs (30-Run Baselines)
- **2-Hop `buyer -> hub -> seller` (`fixtures/pillar3/summary.json`, 2026-12-15):** Hold→Settle **30/30 (100%)** CI `[88.65%, 100.00%]` (lock p50 `55ms`, settle p50 `53ms`); Hold→Cancel **30/30 (100%)** CI `[88.65%, 100.00%]` (cancel p50 `53ms`); Unpaid Expiry **30/30 (100%)**.
- **1-Hop Browser WASM → Hub-Hosted Seller (`fixtures/pillar4/one_hop_hold_30.json`, 2026-12-15):** Hold→Settle **30/30 (100%)** CI `[88.65%, 100.00%]` (lock p50 `188ms`, settle p50 `105ms`); 50 consecutive payments **50/50 (100%)** on Desktop Chrome (`p50 132ms`) and **50/50 (100%)** on Android Emulator Chrome (`p50 264ms`).

---

## 2. Hard Protocol & Operational Limits

| Limit | Measured Value | Enforcement / Caveat |
| --- | --- | --- |
| **Minimum hold refund window (`final_expiry_delta`)** | **160 minutes (`9,600,000 ms`)** | Hard floor in `fnn v0.10.1` (`MIN_TLC_EXPIRY_DELTA`). Uncooperative seller cannot auto-refund faster than 160 min; cooperative `cancel_invoice` refunds in `~28 ms`. |
| **Maximum safe hold window (`final_expiry_delta`)** | **312 hours (13 days)** safe bound (`327.9h` verified on 2-hop, `336h` invoice ceiling) | `max_final_expiry_delta < 336h - (hops × 4h)`. Enforced in `packages/escrow-core/constants.mjs`. |
| **In-flight TLC cap per channel direction** | **90** concurrent active holds | Attempt #91 rejected (`PathFind error: no path found`), below `125` constant in `channel.rs`. |
| **Minimum / maximum payment amount** | **1 shannon (`0x1`)** min; outbound channel balance max | `0` shannons rejected on `send_payment`. |
| **Browser WASM cold-start channel open** | **96.1 s** from funded wallet (`2.96s` WASM boot + `92.4s` L1 confirm; `+26.5s` if faucet needed) | Warm reload from IndexedDB takes `~2.5 s`. Pre-open channel during passkey setup + show progress screen (M2/M3). |
| **2-Hop browser WASM without trampoline** | **UNSUPPORTED** (`PathFind error: no path found`) | Primary design uses 1-hop hub-hosted seller; 2-hop trampoline is Stretch only. |
| **Naira Cash-Out** | **`[MOCKED]` in demo** | Real Naira cash-out requires a licensed Nigerian off-ramp/VASP partner (`xUDT → USDT/USDC → regulated NGN bank payout`). |

---

## 3. Post-Milestone Kit v2 Attack Pass Log

### M1 — Escrow Core with Measured Outcomes (`2026-12-15`, **PASS — 9/9**)
Fixture: [m1_attack_pass.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/m1_attack_pass.json)

| Attack ID | Attack Vector | Expected | Measured Result | Status |
| --- | --- | --- | --- | --- |
| **A1** | `deliveryWindowMs` = `159m` (< floor) & `313h` (> safe max) | HTTP `400` rejected before `fnn` | Rejected `400` with explicit bounds error | **PASS** |
| **A2** | Send `deliveryCode` `S` in `POST /api/orders/:id/invoice` | HTTP `400 SECURITY_VIOLATION` | Blocked before touching `fnn` | **PASS** |
| **A3** | Inspect `data/orders.json`, `data/events.json`, and `GET /api/orders/:id` while `LOCKED` | Zero occurrences of `S` server-side | Absent everywhere (`lockMs: 62`) | **PASS** |
| **A4** | Submit wrong Base32 delivery code to `/settle` | `fnn` `-32000 Hash mismatch`; stays `LOCKED` | HTTP `422`, `fiberCode: -32000`, `Hash mismatch`, status `LOCKED` | **PASS** |
| **A5** | Omit `deliveryCode` on `/settle` | HTTP `400` | Rejected `400` | **PASS** |
| **A6** | Submit valid Base32 `CARLY-...` 256-bit code | `SETTLED` (`Paid`), `sha256(S) == H` | Settled in `54 ms`, preimage verified | **PASS** |
| **A7** | Replay `/settle` with valid `S` a second time | Rejected by `fnn` | HTTP `422`, `fiberCode: -32000`, `Invoice is already paid` | **PASS** |
| **A8** | Cancel order, then call `/settle` with VALID `S` | Cancel succeeds; post-cancel settle rejected | Cancelled in `3 ms`; post-cancel settle rejected (`Invoice is already cancelled`) | **PASS** |
| **A9** | Recompute SHA-256 hash chain over `GET /api/events` | Every `prevHash` and `entryHash` matches | 8/8 events verified intact | **PASS** |

### M2 — Seller Pay-Safely Link & Unaided Judge Browser Flow (`2026-12-15`, **PASS — 7/7 Local E2E**)
Fixture: [m2_attack_pass.json](file:///Users/mac/Desktop/Hackathons/ckb%20/fixtures/m2_attack_pass.json) (real Chrome, live CKB Testnet `fnn v0.10.1` + `@nervosnetwork/fiber-js@0.10.1`)

| Check ID | Verification / Attack | Measured Result | Status |
| --- | --- | --- | --- |
| **C1** | COOP/COEP (`crossOriginIsolated`) + live Fiber health | `crossOriginIsolated: true`, `Fiber v0.10.1` live | **PASS** |
| **C2** | Seller creates WhatsApp/IG Pay-Safely link (`#/`) | Order `ord_33b1b7b63080` created with `/pay/:id` & `/seller/:id` | **PASS** |
| **C3** | Judge Passkey + WASM boot + 1-click faucet + 1-hop channel open | `ChannelReady` in **`103,093 ms` (103.1 s)** end-to-end | **PASS** |
| **C4** | Browser WASM 10 CKB lock + QR/80-bit code + network sniffer | Locked in **`300 ms`**; QR PNG + 80-bit `CARLY-XXXX-XXXX-XXXX-XXXX` rendered; **0 pre-reveal leaks of `S`** | **PASS** |
| **C5** | Seller UI *"Judge Proof: Try Wrong Code"* attack | `fnn` rejected with `-32000: Hash mismatch`; funds stayed `LOCKED` | **PASS** |
| **C6** | Seller settles with buyer's real 80-bit code + disclosure labels | Settled in **`89 ms`**; `[MOCKED]` NGN & `[DISCLOSED]` hosted balance labels verified | **PASS** |
| **C7** | Prominent `[DEMO HOSTED BUYER NODE]` toggle + Cancel & Refund | Locked via demo fallback + cancelled & refunded cleanly | **PASS** |

### M2 — Public Railway Deployment, Security Hardening & Authorization Attack Pass (`2026-12-15`, **PASS**)
Public URL: `https://app-production-cad57e53.up.railway.app` · Public Hub WSS: `https://hub-production-cd367ca1.up.railway.app` (`0.5 vCPU / 512 MB RAM` per service, `0.5 GB` `/data` volume on Hub).

| Check | Target / Attack | Measured Result | Status |
| --- | --- | --- | --- |
| **R1 — COOP/COEP + Public WSS** | `window.crossOriginIsolated` + `@nervosnetwork/fiber-js@0.10.1` connect to `wss://hub-production-cd367ca1.up.railway.app:443` | `crossOriginIsolated: true`; 500 CKB channel opened in `125.5 s` (`ACTIVE: OWN BROWSER WALLET (WASM + Passkey)`) | **PASS** |
| **R2 — Public Hold → Wrong Code → Settle** | Order `ord_fdbf2a8d0905` locked via browser WASM over public WSS, attacked with wrong code, then settled with `S` | Lock `1,824 ms`; wrong code rejected `-32000: Hash mismatch`; settled in `824 ms` | **PASS** |
| **R3 — Public Hold → Cancel & Post-Cancel Settle** | Order `ord_b87dfea3e170` via `[DEMO HOSTED BUYER NODE]` → cancel → settle with valid `S` | Locked `239 ms`; cancelled `79 ms`; post-cancel settle rejected `HTTP 422 (-32000 Invoice is already cancelled)` | **PASS** |
| **R4 — Hub Redeploy & Volume Persistence** | Redeploy `hub` (`7f488ac9...`) and verify `/data` store recovery | Identical `hubPubkey` (`03a78c04...`), `readyChannels: 2`, and `demoHostedBuyerAvailable: true` survived restart | **PASS** |
| **R5 — External No-Auth Hub Probe** | `GET /`, `GET /healthz`, `POST /` (`node_info`/`settle_invoice`/`cancel_invoice`/`send_payment`) on Hub domain + direct TCP `:8237`/`:8239` | All HTTP/RPC calls returned `HTTP 502`; direct `:8237`/`:8239` timed out (private network + Bearer auth only) | **PASS** |
| **R6 — `/api/ckb-rpc` Abuse Tests** | Disallowed method (`set_ban`), `70 KB` body, 100-request burst (80/min per-IP cap) | `set_ban` → `HTTP 403`; `70 KB` → `HTTP 413`; 100-request burst → `73 × 200`, `27 × 429` | **PASS** |
| **R7 — Endpoint Authorization Attack Pass** | `fixtures/railway_auth_attack_pass.json` (8/8 checks): `GET /api/orders`, `GET /api/events`, random 128-bit ID guess, unauth cancel, wrong `sellerToken` cancel, valid `sellerToken` cancel | `GET /api/orders` → `403`; `GET /api/events` → `400`; random ID → `404`; unauth cancel → `401`; wrong token → `403`; valid token → `200 CANCELLED (47 ms)` | **PASS (8/8)** |
| **R8 — 10× Cold-Start Benchmark (Final Build)** | `fixtures/pillar4/railway_cold_starts_10.json` (10 fresh Chrome contexts against public Railway URL) | **10/10 (100.0%)**, Wilson 95% CI **`[72.25%, 100.00%]`** · min `92.7 s`, p50 `116.2 s`, p95 `121.9 s`, max `212.7 s`, mean `120.5 s` (Run 6 tail spike `212.7 s` explains earlier local 240 s timeout variance) | **PASS (10/10)** |
| **R9 — 5-Min Judge Path on Phone (Mobile Data)** | Physical phone on cellular data + fallback video | *Not yet run by user* | *Pending* |

- **Hub-funded buyer channel note:** `fnn v0.10.1` `OpenChannelParams` has no `push_amount` field (`crates/fiber-json-types/src/channel.rs`); the default first-escrow path runs on `[DEMO HOSTED BUYER NODE]` (`~239 ms` lock) with an optional advanced **"Switch to Own Browser Wallet (WASM + Passkey)"** flow + retry button.

---

## 4. Railway Trial Resource Caps & Daily Credit Usage Log

- **Per-service caps:** `hub` capped at **0.5 vCPU / 512 MB RAM** (0.5 GB volume); `app` capped at **0.5 vCPU / 512 MB RAM**.
- **Run check:** `node scripts/railway-usage-check.mjs`

| Date (UTC) | Plan | Used | Credit | Remaining | Status / Warning |
| --- | --- | --- | --- | --- | --- |
| 2026-12-15 | HOBBY (Trial=true) | $0.4568 | $5.00 | $4.5432 (9.1% used) | OK (stop warning triggers at <= $1.50 remaining) |
