<a id="top"></a>

<h1 align="center">Carly</h1>

<p align="center">
  <strong>Your money waits until your parcel arrives.</strong><br>
  Buyers lock payment in a CKB Fiber hold invoice (<code>H = sha256(S)</code>) where only the buyer holds the release stub <code>S</code>; money moves to the seller only at physical handover, or refunds automatically.
</p>

<p align="center">
  <a href="https://github.com/Non19614/carly/actions/workflows/ci.yml">
    <img src="https://github.com/Non19614/carly/actions/workflows/ci.yml/badge.svg" alt="CI">
  </a>
</p>

<p align="center">
  <a href="https://carly-five.vercel.app"><strong>Live app ↗</strong></a>
  &nbsp; · &nbsp;
  <a href="https://carly-five.vercel.app/#/verify"><strong>Public /verify ↗</strong></a>
  &nbsp; · &nbsp;
  <a href="https://carly-five.vercel.app/#/how-it-works"><strong>Judges dashboard ↗</strong></a>
  &nbsp; · &nbsp;
  <a href="#run-it-yourself">Run it locally</a>
</p>

<p align="center">
  <sub><strong>Team Carly:</strong> Emmanuel Olagbemisoye (Software Developer) — solo builder, Lagos, Nigeria.</sub>
</p>

<p align="center">
  <sub>CKB FIBER v0.10.1 &nbsp; / &nbsp; FIBER-JS WASM &nbsp; / &nbsp; HOLD INVOICES &nbsp; / &nbsp; xUDT STABLECOIN &nbsp; / &nbsp; L1 ANCHOR</sub>
</p>

<p align="center">
  <img src="docs/screenshots/buyer-checkout.png" alt="Carly buyer dispatch slip locked with QR code and 80-bit release stub" width="760">
</p>

| Measured on CKB Testnet (`fnn v0.10.1`) | Result | Fixture |
| :--- | :--- | :--- |
| Public Railway Hub browser-WASM holds (150 settle + 150 cancel) | **300/300** (100%, CI `[98.74%, 100%]`) | [`railway_public_hub_300.json`](fixtures/railway_public_hub_300.json) |
| 1-hop capped auto-expiry refunds (400 min cap, no seller action) | **30/30** (100%, CI `[88.65%, 100%]`, 262.7 min) | [`one_hop_capped_expire_30.json`](fixtures/pillar3/one_hop_capped_expire_30.json) |
| Stablecoin xUDT (`test TUSD`) settle + cancel holds | **60/60** (30 settle + 30 cancel, 5/5 attacks) | [`m6_tusd_30.json`](fixtures/m6_tusd_30.json) |

---

## Open it in 10 seconds

Everything below works logged out on the live CKB Testnet deployment.

| What to try | Link or command | Time |
| :--- | :--- | :---: |
| Buyer path: lock a test slip and get your QR + 80-bit stub | [Open live app ↗](https://carly-five.vercel.app) → **Try a test order** | 10 s |
| Wrong-code attack: prove `fnn` rejects a fake stub (`Hash mismatch`) | Open **Seller view →** → **Judge proof: try wrong code** | 15 s |
| Public `/verify` tamper test: break the SHA-256 chain & CKB anchor | [Open /verify ↗](https://carly-five.vercel.app/#/verify) → **Tamper Test** | 15 s |
| Run the local M6 `test TUSD` + M7 verification scripts | `node scripts/verify-m6-udt.mjs` & `node scripts/verify-m7-attack-pass.mjs` | 2 min |

---

## What has been observed, and where the boundary is

| What has been observed on CKB Testnet | Where the boundary is |
| :--- | :--- |
| Browser WASM node (`@nervosnetwork/fiber-js@0.10.1`) locks, settles, and cancels 300/300 holds over public WSS | First order defaults to a demo buyer node for instant clicks; own-wallet cold start takes ~93–213 s on L1. |
| Wrong delivery codes fail inside `fnn` (`-32000: Hash mismatch`); cancelled holds cannot be settled even with real `S` | Buyer secret `S` lives in browser `localStorage`; clearing site data without exporting a backup loses `S`. |
| Seller dispatch deposit (`H₁`, ≤ 20%) settles on dispatch while goods hold (`H₂`) stays locked | Covers rider dispatch costs only — a buyer who inspects the parcel and still refuses to reveal `S₂` can wait for the goods hold to refund; settled seller balance sits on our Hub until withdrawn. |
| Capped `tlc_expiry_limit` auto-refunds 30/30 unrevealed 1-hop holds in ≤ 4h 23m without force-closing | `fnn v0.10.1` enforces a hardcoded 4h random expiry reserve (`400 min` cap on a `160 min` window); all 30 holds refunded at `262.7 min` on wakeup after `fnn`'s expiry safety margin tripped. |
| `test TUSD` xUDT hold invoices pass 5/5 asset/preimage attacks and 60/60 settle/cancel runs | Verified on local CKB Testnet `fnn` nodes; public Railway Hub currently runs native CKB channels only. |
| In-browser `/verify` recomputes the SHA-256 event chain and checks the CKB Testnet L1 anchor tx | Tamper-evidence covers published log records, not standalone proof of an off-chain payment. |
| Full 6-step judge flow verified on iPhone 14 Pro Max Safari over mobile data (`R9`, settled preimage `0x6ab6402a…947df`) | Tested by the builder on cellular data (`2026-12-17`); 2 unverified Discord testers tried the live link (catching a QR-scan bug, now fixed), while structured Lagos buyer/seller interviews remain open work. |

- **Built but not observed:** Public Railway Hub `test TUSD` channel is not yet provisioned (local CKB Testnet `test TUSD` channel is verified `60/60`).
- **Deliberately absent:** No fiat/Naira custody, no real bank off-ramp, no short numeric PINs (brute-forceable offline), no arbitrary N-milestone escrow (M5), and no embeddable store `<script>` widget (M8).
- **Open work:** Provisioning a `test TUSD` channel on the public Railway Hub, standalone watchtower for long-offline browser tabs, 2-hop `trampoline_hops` routing, and legal review with a licensed Nigerian off-ramp partner.

---

## The gap

Social-commerce buyers in Instagram and WhatsApp DMs face a broken choice: transfer money up front to a stranger, or ask for cash on delivery and get refused because sellers lose dispatch fees on no-shows.

The US Federal Trade Commission's 2025 Data Spotlight (published April 2026) reports that online shopping scams were the #1 social-media scam category, with **over 40%** of victims ordering after a social-media ad and **\$95M+** in reported losses ([FTC](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020)). In our Lagos beachhead, NIBSS logged **67,518** digital payment fraud cases totalling **₦25.85B** in 2025, with **Lagos accounting for 63.43%** ([NIBSS](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/)). In the UK, Lloyds Bank claims data shows **68%** of purchase scams started on Meta platforms in 2023 ([Lloyds 2023](https://www.lloydsbankinggroup.com/media/press-releases/2023/lloyds-banking-group-2023/two-thirds-of-all-online-shopping-scams-now-start-on-facebook-and-instagram.html)) and **over 70%** in 2025 ([Lloyds 2025](https://www.lloydsbankinggroup.com/media/press-releases/2025/lloyds-bank-2025/top-five-purchase-scams-2025.html)).

<details>
<summary><strong>More market figures (UK Finance, India COD/RTO & full source tags — DIRECT / PROXY)</strong></summary>

| Market | Figure | Tag | Sample / Period | Source |
| :--- | :--- | :---: | :--- | :--- |
| US (Social Shopping) | >40% of social-scam victims ordered after an ad; \$95M+ losses | `DIRECT` | FTC Consumer Sentinel 2025 (pub. Apr 2026) | [ftc.gov](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020) |
| UK (Meta Platforms, 2023) | 68% of purchase scams start on Facebook/Instagram | `DIRECT` | Single UK bank claims data (2023) | [Lloyds 2023](https://www.lloydsbankinggroup.com/media/press-releases/2023/lloyds-banking-group-2023/two-thirds-of-all-online-shopping-scams-now-start-on-facebook-and-instagram.html) |
| UK (Meta Platforms, 2025) | >70% of purchase scams start on Meta platforms | `DIRECT` | Single UK bank claims data (2025) | [Lloyds 2025](https://www.lloydsbankinggroup.com/media/press-releases/2025/lloyds-bank-2025/top-five-purchase-scams-2025.html) |
| Nigeria (Digital Fraud) | 67,518 fraud cases, ₦25.85B lost; Lagos 63.43% share | `PROXY` | NIBSS 2025 fraud report | [NIBSS](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/) |
| UK (Purchase Scams) | 131,447 cases (70.7% of APP volume), £662 mean loss | `PROXY` | UK Finance 2024 Annual Fraud Report | [UK Finance](https://www.ukfinance.org.uk/news-and-insight/press-release/fraud-report-2025-press-release) |
| India (Seller RTO) | 20%–30% RTO on COD (up to 40% fashion) vs 10%–15% prepaid | `PROXY` | GoKwik / Shiprocket industry reports | [`docs/DEMAND.md`](docs/DEMAND.md) |

Full citations, sample caveats, and what is unproven outside Nigeria live in [`docs/DEMAND.md`](docs/DEMAND.md).

</details>

---

## The promise

1. **Locked until you say so:** Your browser generates an 80-bit release code `S₂` locally and sends only `H₂ = sha256(S₂)`. Neither Carly nor the seller can settle without `S₂` — tested in [`m2_attack_pass.json`](fixtures/m2_attack_pass.json) (`0` pre-reveal leaks, `-32000: Hash mismatch` on wrong codes).
2. **Refund if nothing happens:** A seller cancel refunds immediately (`28 ms` local p50, `472 ms` public Railway p50). If a seller disappears, our capped TLC ceiling (`400 min` max on a `160 min` window) auto-refunds without force-closing — in [`one_hop_capped_expire_30.json`](fixtures/pillar3/one_hop_capped_expire_30.json), `30/30` holds refunded via `ExpiryTooSoon` at `262.7 min` when the host Mac woke from sleep (`03:40–06:13 UTC`) after `fnn`'s expiry safety margin tripped.
3. **Rider costs covered:** An optional dispatch deposit (`H₁ = sha256(S₁)`, capped at ≤ 20%, refundable until dispatch) covers rider delivery fees without unlocking the 80%–90% goods hold — tested in [`m4_attack_pass.json`](fixtures/m4_attack_pass.json) (`10/10` pass). It does not force a buyer to reveal `S₂` after inspecting the parcel.

---

## How it works

Lagos riders already carry paper waybills, so Carly uses one object everyone recognizes: a **dispatch slip with a perforated tear-off stub**. Locking staples the slip to the parcel with the stub attached; handing over the stub stamps it **`RELEASED`**; cancellation or expiry stamps it **`VOID`** with the amount returned.

```mermaid
sequenceDiagram
    participant B as Buyer Browser
    participant H as Carly Hub (fnn)
    participant S as Seller View
    S->>H: Create slip (H1 deposit hash only)
    B->>B: Generate 80-bit stub S2 locally
    B->>H: Send H2 = sha256(S2) only
    B->>H: Lock funds on hold invoice (capped TLC)
    S->>H: Dispatch parcel & reveal S1 (claims deposit)
    Note over B,S: Physical handover — buyer inspects parcel
    alt Buyer reveals S2 (QR or manual stub)
        S->>H: settle_invoice(H2, S2)
        H-->>S: RELEASED (funds settled)
    else Seller cancels or window expires
        H-->>B: VOID (funds refunded automatically)
    end
```

*Text fallback:* Seller creates a slip with deposit hash `H₁` → Buyer generates `S₂` locally, sends only `H₂ = sha256(S₂)`, and locks funds → Seller dispatches and claims deposit `S₁` → At handover, buyer inspects and reveals `S₂` to stamp **`RELEASED`**, or cancel/expiry stamps **`VOID`** and refunds the buyer.

1. Seller creates a Pay-Safely link (`#/create`) and sends it in a DM.
2. Buyer opens the link (`#/pay/:orderId`), picks **Demo wallet** or **Own browser wallet**, and locks payment.
3. Buyer's device generates and keeps the QR + 80-bit `CARLY-XXXX-...` tear-off stub privately.
4. At handover, buyer inspects the parcel and lets the rider scan the QR (or read the stub).
5. Seller enters the stub (`#/seller/:orderId`) to release funds, and anyone can audit the hash chain on `#/verify`.

<details>
<summary><strong>All 6 live UI captures (homepage, locked, released, void, seller, /verify)</strong></summary>

![Carly animated Lagos dispatch hero](docs/screenshots/hero-landing.png)
![Carly buyer slip stamped RELEASED with detached stub](docs/screenshots/buyer-released.png)
![Carly buyer slip stamped VOID with amount returned](docs/screenshots/buyer-void.png)
![Carly seller handover slip rejecting wrong code with Hash mismatch](docs/screenshots/seller-handover.png)
![Carly public verification log with hash chain and CKB anchor](docs/screenshots/verify-chain.png)

</details>

---

## Why only on Fiber

- **Hold invoices (`payment_hash` only):** `fnn v0.10.1` lets a seller mint a `sha256` hold invoice without knowing preimage `S`, enforcing delivery-code release at the channel layer ([`packages/escrow-core/fiber-client.mjs`](packages/escrow-core/fiber-client.mjs)).
- **In-browser WASM light node:** `@nervosnetwork/fiber-js@0.10.1` runs a real 1-hop buyer node inside a COOP/COEP browser tab with IndexedDB persistence and WebAuthn passkeys ([`web/main.js`](web/main.js)).
- **Native xUDT stablecoin channels:** Fiber routes official CKB xUDT assets (`test TUSD`) over the same hold-invoice primitive, rejecting wrong assets and CKB-only channels ([`packages/escrow-core/escrow-service.mjs`](packages/escrow-core/escrow-service.mjs)).
- **CKB L1 anchor:** The public audit log commits `CARLY-ANCHOR-V1|<seq>|<headHash>` into a CKB Testnet cell `outputData` and verifies it in-browser via `get_transaction` ([`server/index.mjs`](server/index.mjs)).

---

## The numbers

| Testnet benchmark (`fnn v0.10.1`) | Sample (`n`) | Success | Wilson 95% CI | Median timing |
| :--- | :---: | :---: | :---: | :--- |
| Public Railway Hub browser-WASM settle | 150 | **150/150** | `[97.50%, 100.00%]` | lock `50 ms` · settle `1,544 ms` |
| Public Railway Hub browser-WASM cancel | 150 | **150/150** | `[97.50%, 100.00%]` | lock `48 ms` · cancel `472 ms` |
| Local 1-hop settle / cancel / unpaid expiry | 300 | **300/300** | `[96.30%, 100.00%]` each | lock `33 ms` · settle `27 ms` · cancel `28 ms` |
| 1-hop capped TLC auto-expiry (`400 min` cap) | 30 | **30/30** | `[88.65%, 100.00%]` | refunded in `262.68 min` (`ExpiryTooSoon`) |
| Stablecoin xUDT (`test TUSD`) settle + cancel | 60 | **60/60** | `[88.65%, 100.00%]` each | settle `43 ms` · cancel `1 ms` |
| Own-wallet browser cold start (public Railway) | 10 | **10/10** | `[72.25%, 100.00%]` | `116 s` (`min 93 s`, `max 213 s`) |

<details>
<summary><strong>Full breakdown, attack-pass counts & Railway safeguard metrics</strong></summary>

- **Attack passes:** M1 Core (`9/9`), M2 Local Chrome WASM (`7/7`), Railway Auth & Proxy (`8/8`), M4 Dispatch Deposit (`10/10`), M6 `test TUSD` xUDT (`5/5`), M7 Public Verify (`4/4`).
- **Selected attack checks:** Unauthenticated Hub RPC probe → HTTP `502` / TCP timeout; `/api/ckb-rpc` disallowed method `set_ban` → `403`, 70 KB body → `413`, 100-req burst → `73×200 / 27×429`; `/api/verify-log` secret scan → `0` leaked tokens; live CKB Testnet anchor → `ANCHOR MATCH` and `Tamper Test` → `ANCHOR_MISMATCH`.
- **Browser WASM payments:** `50/50` Desktop Chrome (`100%`, CI `[92.87%, 100%]`), `50/50` Android Chrome (`100%`), `30/30` 1-hop browser hold→settle (`p50 188 ms` lock / `105 ms` settle).
- **Cold-start breakdown:** Warm IndexedDB reload `~2.5 s`; funded cold start `~96.1 s` (`2.96 s` WASM boot + `92.4 s` L1 confirm, `+26.5 s` if faucet needed).
- **Full measurements and failure modes:** [`docs/LIMITS.md`](docs/LIMITS.md).

</details>

---

## Safe by design

| Rule | Enforced by | Attacked by |
| :--- | :--- | :--- |
| Goods hold releases **only** with buyer's `S₂` | `fnn settle_invoice` (`sha256(S₂) == H₂`) | Wrong-code attack (`-32000: Hash mismatch`) |
| Server never sees `S₁` or `S₂` before reveal | Client CSPRNG + API rejects secret fields (`400`) | Network sniffer (`0` leaks) + `F1/F2` |
| Cancelled hold cannot settle even with real `S₂` | `fnn` invoice state machine | Post-cancel settle attack (`-32000`) |
| Dispatch deposit capped at ≤ 20%, unique `H₁` | `EscrowService.createOrder` (`400` / `409`) | `M4-A1` (>20%) & `F3` (duplicate `H₁`) |
| Wrong asset or CKB-only channel cannot pay `TUSD` | Whitelisted xUDT script + `fnn` router | `M6-A1/A2` (`400`) & `M6-A3` (`liquidity 0`) |
| Public log tampering is detectable in-browser | SHA-256 hash chain + CKB L1 anchor | `M7-A4` & `F7` (`CHAIN_BROKEN` / `ANCHOR_MISMATCH`) |

<details>
<summary><strong>Threat model (T1–T9) and why we never ship a short PIN</strong></summary>

A 6-digit PIN (`10⁶` guesses) falls in `~0.0001 s` at `10¹⁰` SHA-256/s on a single GPU; an 8-digit PIN falls in `~0.01 s`. Carly scans a 256-bit QR preimage by default and uses an **80-bit CSPRNG grouped Base32** manual stub (`2⁸⁰ ≈ 1.2 × 10²⁴` hashes, >3.8 million years at `10¹⁰` H/s).

| ID | Threat | Mitigation | Residual boundary |
| :---: | :--- | :--- | :--- |
| T1 | Seller claims without delivering | `H₂` only; `fnn` rejects wrong `S₂` | Seller can still claim ≤20% `H₁` on dispatch |
| T2 | Buyer withholds `S₂` after receiving parcel | Dispatch deposit `H₁` + neutral public record | Buyer can still grief; courier-only mode is `[WEAKER]` |
| T3 | Buyer pays fake seller / wrong item | Inspect parcel before revealing `S₂` | Physical inspection required at handover |
| T4 | Seller brute-forces `S₂` from `H₂` | 256-bit QR / ≥80-bit Base32 stub | Never ship a short PIN |
| T5 | Hub goes offline mid-hold | Verified 11.7 s reconnect replay (`2e_state.json`) | Prolonged outage triggers capped TLC refund |
| T6 | Buyer clears browser storage | AES-256-GCM encrypted backup download | Unbacked `localStorage` wipe loses `S₂` |
| T7 | Phishing link in DM | Canonical domain + seller handle + `/verify` | User must verify domain before locking |
| T8 | Spam / faucet drain on public demo | Per-IP rate limits + daily faucet/demo caps | Shared NAT caps tuned for hackathon Wi-Fi |
| T9 | Leaked seller private link `#st=...` | Fragment stripped on load; never hits server logs | Bearer capability lets holder cancel (cannot steal) |

Full analysis in [`docs/THREATS.md`](docs/THREATS.md).

</details>

---

## What we found building it

1. **Default `send_payment` padded 160-minute holds out to 11.4 days.** On our first expiry test, `fnn v0.10.1` padded actual TLC expiries to `400 min`, `2,080 min`, and `16,480 min` (0/30 refunded by +210 min). Passing `tlc_expiry_limit = deliveryWindowMs + 14,400,000 ms` (the hardcoded 4h random reserve) capped 30/30 holds at exact `400 min` and refunded all 30 in `262.7 min`.
2. **`fnn` enforces a 160-minute minimum `final_expiry_delta`.** Invoices with shorter deltas are rejected at `new_invoice`. We validate `deliveryWindowMs` inside `[160 min, 312 h]` in `packages/escrow-core/constants.mjs`.
3. **Browser WASM requires strict `COOP: same-origin` and `COEP: require-corp`.** Without both headers, `SharedArrayBuffer` fails and `@nervosnetwork/fiber-js` cannot boot. We self-host all assets and set both headers in `server/index.mjs` and `vercel.json` (`0` cross-origin requests).
4. **First-time browser channel open takes ~116 s on CKB Testnet.** Making a DM visitor wait two minutes breaks checkout. We default the first test order to a clearly disclosed demo buyer node (`239 ms` lock) with an inline pill switcher to **Own browser wallet** (and a background setup option).
5. **Hub offline mid-hold replays queued settles on reconnect.** Killing the Hub mid-hold and restarting recovered settlement in `11.7 s` (`fixtures/pillar2/2e_state.json`), and if the Hub stays unreachable, `#/replay` serves recorded testnet fixtures automatically.

All 15 platform findings live in [`docs/FINDINGS.md`](docs/FINDINGS.md).

---

## Real vs demo

| Component | Status | How it works today |
| :--- | :--- | :--- |
| **Escrow lock, wrong-code reject, settle, cancel** | **REAL (CKB Testnet)** | Live `fnn v0.10.1` hold invoices + `@nervosnetwork/fiber-js@0.10.1` WASM. |
| **Default first-order buyer wallet** | **DEMO FALLBACK (switchable)** | Carly-hosted testnet buyer node for instant clicks; switch to **Own browser wallet** on the slip. |
| **Seller settled balance** | **HOSTED ON HUB (disclosed)** | Locked buyer funds are non-custodial; settled seller balance sits on Carly Hub until withdrawn. |
| **Naira (₦) figures & bank cash-out** | **MOCKED PREVIEW** | Indicative FX preview only; real Naira payout requires a licensed Nigerian VASP/off-ramp partner. |

---

## Who it is for and how it grows

Carly targets **Lagos Instagram and WhatsApp micro-vendors** (sneakers, phones, wigs, electronics — ₦20,000–₦250,000 orders) and buyers paying strangers in DMs. Distribution needs no app store: every seller link is a shareable WhatsApp/IG checkout card with a rich preview image (`/og-carly.png`) and a public `#/verify` track record.

Our fee model charges **`0%` on cancelled or expired orders** and targets `0.5%–1.0%` only on settled handovers. Growth starts with a 10–20 vendor Lagos pilot paired with dispatch riders, graduating to real Naira settlement only via a licensed Nigerian SEC/CBN-compliant off-ramp partner (`xUDT → USDT/USDC → NGN`).

**Early outside feedback:** Two people from Discord (roles unverified — not confirmed as Lagos buyers or sellers) tested the live link after we posted the build. One tester scanned the buyer QR code with her phone camera and got a raw hex string / Google Search instead of Carly; we fixed it immediately so the QR encodes a `#/seller/<id>#code=...` fragment deep link (never sent to the server, preserving Invariant 7) that opens the seller handover screen with the code pre-filled. Structured Lagos buyer/seller interviews remain open work.

<details>
<summary><strong>Go-to-market plan, segments & regulatory path</strong></summary>

Full segment sizing, 4 acquisition channels, phased pilot milestones, unit economics, and Nigeria licensing open questions live in [`docs/GTM.md`](docs/GTM.md) and [`docs/DEMAND.md`](docs/DEMAND.md).

</details>

---

## Run it yourself

```bash
npm ci
npm run build
npm start          # serves built app + API on http://localhost:4000
```

Without a local `fnn v0.10.1` node running, `/api/health` detects `hubOnline: false` and automatically enables `[REPLAY MODE]` at `#/replay`. To run the full live CKB Testnet harness against local `fnn` nodes:

```bash
node scripts/verify-m6-udt.mjs
CARLY_PUBLIC_URL=http://127.0.0.1:4000 node scripts/verify-m7-attack-pass.mjs
```

---

## Provenance and AI tool use

Built solo by **Emmanuel Olagbemisoye (Odun)** in Lagos, Nigeria for the *Show Me the Use Case: Fiber Network Product Hackathon* (December 2026). All code, CSS, copy, and hand-drawn SVG/PNG art were written from scratch for this repository; zero external template code was copied.

Per the hackathon page: *"Successful submissions can claim up to \$20 as an AI tooling allowance."* AI coding assistants (Antigravity / Gemini) were used for scaffolding, test harness generation, security hardening, and documentation auditing. Every on-chain transaction, Fiber hold-invoice run, and attack pass was executed and verified directly against live `fnn v0.10.1` nodes and CKB Testnet.

---

## For judges

| Judging criterion | Where to verify |
| :--- | :--- |
| **User demand & PMF** | [`docs/DEMAND.md`](docs/DEMAND.md), [`docs/GTM.md`](docs/GTM.md), WhatsApp preview card (`/og-carly.png`) |
| **User experience** | [Live app ↗](https://carly-five.vercel.app) (3-screen buyer path, 0 jargon on buyer/seller slips, 390 px Chrome + WebKit) |
| **Technical soundness & Fiber primitives** | [`docs/INVARIANTS.md`](docs/INVARIANTS.md), [`docs/FINDINGS.md`](docs/FINDINGS.md), [`railway_public_hub_300.json`](fixtures/railway_public_hub_300.json), [`m6_tusd_30.json`](fixtures/m6_tusd_30.json) |
| **Completeness & transparency** | [`docs/JUDGES.md`](docs/JUDGES.md) (Edges table), [`docs/LIMITS.md`](docs/LIMITS.md), [Live /verify ↗](https://carly-five.vercel.app/#/verify) |

---

## Deeper docs

- [`docs/JUDGES.md`](docs/JUDGES.md) — Time-boxed judge paths, mock table, and Edges evidence matrix
- [`docs/INVARIANTS.md`](docs/INVARIANTS.md) & [`docs/THREATS.md`](docs/THREATS.md) — Formal rules, attacking tests, and T1–T9 threat model
- [`docs/LIMITS.md`](docs/LIMITS.md) & [`docs/FINDINGS.md`](docs/FINDINGS.md) — Full benchmark tables and 15 `fnn v0.10.1` platform findings
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) & [`docs/DESIGN.md`](docs/DESIGN.md) — System boundaries, COOP/COEP rules, and design system
- [`docs/DEMAND.md`](docs/DEMAND.md), [`docs/GTM.md`](docs/GTM.md), & [`docs/SUBMISSION.md`](docs/SUBMISSION.md) — Sourced market data, GTM, and submission checklist
