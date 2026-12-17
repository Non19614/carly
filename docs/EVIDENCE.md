# Carly — Detailed Evidence, Benchmarks & Attack Passes (`docs/EVIDENCE.md`)

> Every benchmark below is explicitly labelled **`[PUBLIC]`** (run against the live public Railway Hub) or **`[LOCAL]`** (run on local `fnn v0.10.1` testnet nodes). All figures match the raw JSON fixtures in `fixtures/`.

---

## 1. Benchmark Matrix (`fnn v0.10.1` + `@nervosnetwork/fiber-js@0.10.1`)

| Scope | Testnet Benchmark | Sample (`n`) | Success | Wilson 95% CI | Median Timing | Raw Fixture |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **`[PUBLIC]`** | Public Railway Hub browser-WASM hold → settle | 150 | **150/150** | `[97.50%, 100.00%]` | lock `50 ms` · settle `1,544 ms` (server `518 ms`) | [`railway_public_hub_300.json`](../fixtures/railway_public_hub_300.json) |
| **`[PUBLIC]`** | Public Railway Hub browser-WASM hold → cancel | 150 | **150/150** | `[97.50%, 100.00%]` | lock `48 ms` · cancel `472 ms` (server `22 ms`) | [`railway_public_hub_300.json`](../fixtures/railway_public_hub_300.json) |
| **`[PUBLIC]`** | Own-wallet browser WASM cold start (Railway) | 10 | **10/10** | `[72.25%, 100.00%]` | `116 s` (`min 93 s`, `max 213 s`; warm reload `~2.5 s`) | [`railway_cold_starts_10.json`](../fixtures/pillar4/railway_cold_starts_10.json) |
| **`[PUBLIC]`** | Stablecoin `test TUSD` (xUDT) live E2E checks | 6 | **6/6** | `[60.97%, 100.00%]` | lock `581 ms` · dispatch `608 ms` · settle `118 ms` · cancel `42 ms` | [`railway_public_tusd_live.json`](../fixtures/railway_public_tusd_live.json) |
| **`[PUBLIC]`** | Independent 3-role E2E delivery (Scenarios A–F) | 6 | **6/6** | `[60.97%, 100.00%]` | 3 isolated contexts (Seller, WASM Buyer, Rider); 0 reconciliation anomalies | [`phase2_independent_e2e.json`](../fixtures/phase2_independent_e2e.json) |
| **`[LOCAL]`** | 1-hop hold → settle (`S₂`) | 100 | **100/100** | `[96.30%, 100.00%]` | lock `33 ms` · settle `27 ms` | [`run100_summary.json`](../fixtures/pillar3/run100_summary.json) |
| **`[LOCAL]`** | 1-hop hold → cancel & refund | 100 | **100/100** | `[96.30%, 100.00%]` | lock `33 ms` · cancel `28 ms` | [`run100_summary.json`](../fixtures/pillar3/run100_summary.json) |
| **`[LOCAL]`** | 1-hop unpaid invoice expiry (`2s`) | 100 | **100/100** | `[96.30%, 100.00%]` | deterministic expiry | [`run100_summary.json`](../fixtures/pillar3/run100_summary.json) |
| **`[LOCAL]`** | 1-hop capped TLC auto-expiry (`400 min` cap) | 30 | **30/30** | `[88.65%, 100.00%]` | auto-refunded (`ExpiryTooSoon`) at `262.7 min` on host wakeup | [`one_hop_capped_expire_30.json`](../fixtures/pillar3/one_hop_capped_expire_30.json) |
| **`[LOCAL]`** | Stablecoin `test TUSD` (xUDT) settle + cancel | 60 | **60/60** | `[88.65%, 100.00%]` each | settle `43 ms` · cancel `1 ms` | [`m6_tusd_30.json`](../fixtures/m6_tusd_30.json) |
| **`[LOCAL]`** | Browser WASM 1-hop hold → settle | 30 | **30/30** | `[88.65%, 100.00%]` | lock `188 ms` · settle `105 ms` | [`one_hop_hold_30.json`](../fixtures/pillar4/one_hop_hold_30.json) |
| **`[LOCAL]`** | Browser WASM Desktop & Android Chrome | 50 / 50 | **50/50** | `[92.87%, 100.00%]` | Desktop p50 `132 ms` · Android p50 `264 ms` | [`desktop_chrome.json`](../fixtures/pillar4/desktop_chrome.json) |

---

## 2. Live On-Chain CKB Testnet Withdrawals & Anchors (`[PUBLIC]`)

- **Native CKB withdrawal (demo address):** [`0x6ce0fc5f…4371235`](https://pudge.explorer.nervos.org/transaction/0x6ce0fc5f4a813e37b6b4a37a8194b9a2b205d166fa14ef577b49a4ddf4371235)
- **Native CKB withdrawal (external JoyID wallet):** [`0xf0b2847f…f71e7a85`](https://pudge.explorer.nervos.org/transaction/0xf0b2847ffe30bb04c9a63d8421297d42dfed0b29c394f5e59a005ee1f71e7a85)
- **`test TUSD` (xUDT) withdrawal with live 0.5% goods fee** (`0.225` fee on `45` goods → `49.775 test TUSD` net): [`0xfdc74705…33500b72`](https://pudge.explorer.nervos.org/transaction/0xfdc747056f0387bdcee778f173df68fe72ae7b1ea83cb6f5925d404333500b72) ([`railway_public_tusd_payout_live.json`](../fixtures/railway_public_tusd_payout_live.json))
- **3-Role E2E L1 withdrawals:** CKB [`0x11c7521d…f166e93d`](https://pudge.explorer.nervos.org/transaction/0x11c7521d887acf4c6c866c46be13216f12a017c388a45b846af7c606f166e93d) & `test TUSD` [`0x676748a5…4d0d8d44`](https://pudge.explorer.nervos.org/transaction/0x676748a5af6fce6d6f4391f3b2e3fd751b5430e857f162538b18bde04d0d8d44)
- **CKB L1 Log-Head Anchor:** [`0xbdd217ed…598249e`](https://pudge.explorer.nervos.org/transaction/0xbdd217edb91d14731a1c2940aeeaecb77fe3650777224a03d42a65861598249e)

---

## 3. Security & Protocol Attack Passes

- **`[LOCAL]` M1 Core Attack Pass (`9/9`):** wrong code `-32000 Hash mismatch`, replay, post-cancel settle rejected, zero `S` leak ([`m1_attack_pass.json`](../fixtures/m1_attack_pass.json))
- **`[LOCAL]` M2 Chrome WASM E2E (`7/7`):** browser WASM hold/settle/wrong-code/cancel ([`m2_attack_pass.json`](../fixtures/m2_attack_pass.json))
- **`[PUBLIC]` Railway Auth & Proxy Hardening (`8/8`):** `GET /api/orders` `403`, unauth cancel `401`, wrong token `403`, `/api/ckb-rpc` allowlist `403`/`413`/`429`, Hub RPC unreachable publicly (`HTTP 502`) ([`railway_auth_attack_pass.json`](../fixtures/railway_auth_attack_pass.json))
- **`[PUBLIC]` M4 Dispatch Deposit (`10/10`):** deposit > 20% `400`, wrong `S₁` `-32000`, pre-dispatch cancel refunds both, `S₁` cannot unlock `H₂`, `S₁` reuse blocked ([`m4_attack_pass.json`](../fixtures/m4_attack_pass.json))
- **`[PUBLIC]` M6 `test TUSD` xUDT (`5/5`):** live xUDT hold/dispatch/wrong-code/settle/cancel/wrong-asset `400` ([`railway_public_tusd_live.json`](../fixtures/railway_public_tusd_live.json))
- **`[PUBLIC]` M7 `/verify` & Anchor (`4/4`):** SHA-256 chain + CKB L1 anchor `MATCH`, tamper triggers `CHAIN_BROKEN` + `ANCHOR_MISMATCH`, `0` leaked tokens ([`m7_attack_pass.json`](../fixtures/m7_attack_pass.json), [`fixes_attack_pass.json`](../fixtures/fixes_attack_pass.json))
- **`[PUBLIC]` Seller Payout & Auto-Forward Attack Pass (`10/10` + unit invariant suite):** 20 parallel requests → 1 tx, double-settle idempotency, address tampering (`400`/`409`), empty float graceful fallback, restart reconciliation ([`payout_attack_pass.json`](../fixtures/payout_attack_pass.json))
- **`[PUBLIC]` Mobile, WebKit & Offline Replay:** Passed at `360 px` and `375 px` (`0` overflows, `0` console/page errors) with 4× CPU and 4 Mbps throttling on `https://carly-five.vercel.app`, physical iPhone 14 Pro Max on Safari mobile data, Playwright Android Chrome Pixel 7 & WebKit iPhone 14, and offline Replay Mode with Hub stopped ([`cross_browser_and_replay.json`](../fixtures/cross_browser_and_replay.json)).

---

## 4. Deeper Documentation

- [`docs/INVARIANTS.md`](INVARIANTS.md) — Formal protocol & payout invariants
- [`docs/THREATS.md`](THREATS.md) — Threat model & residual risks
- [`docs/LIMITS.md`](LIMITS.md) — Measured Fiber/CKB limits, Railway daily credit & hub uptime log
- [`docs/FINDINGS.md`](FINDINGS.md) — 15 platform findings on `fnn v0.10.1` & `@nervosnetwork/fiber-js`
- [`docs/DEMAND.md`](DEMAND.md) — Primary market sources (FTC, Lloyds, UK Finance, NIBSS, IMF, BPS, trade.gov, MSC)
- [`docs/GTM.md`](GTM.md) & [`docs/ROADMAP.md`](ROADMAP.md) — Go-to-market, fee unit economics & 12-month roadmap
- [`docs/FOUNDER_QA.md`](FOUNDER_QA.md), [`docs/WALKTHROUGH.md`](WALKTHROUGH.md), [`docs/JUDGES.md`](JUDGES.md), [`docs/SUBMISSION.md`](SUBMISSION.md)
- [`docs/DISCOVERY.md`](DISCOVERY.md) & [`docs/OUTSIDE_TESTERS.md`](OUTSIDE_TESTERS.md)
- [`docs/GITHUB_ISSUES.md`](GITHUB_ISSUES.md) — 5 upstream `nervosnetwork/fiber` issues (`#1872`–`#1876`, all verified open under `Non19614`)
