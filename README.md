<a id="top"></a>

<h1 align="center">Carly</h1>

<p align="center">
  <strong>Your money waits until your parcel arrives.</strong><br>
  Pay a seller you have never met in Instagram or WhatsApp DMs. Your money stays locked until you inspect the parcel and hand over your release code — or it refunds automatically.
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

---

## How a sale works

Lagos riders already carry paper waybills, so Carly uses one object everyone recognizes: a **dispatch slip with a perforated tear-off stub**.

1. **Seller sends a Pay-Safely link** in a WhatsApp or Instagram DM, entering their dispatch cost (deposit defaults to `min(dispatch cost, 20% of order)`, refundable until dispatch).
2. **Buyer locks payment** in one tap — their browser creates a private QR code and 80-bit release stub (with encrypted backup, show-again recovery, and send-to-myself on WhatsApp) and tracks status across **Locked → Dispatched → Released / Refunded / Expired**.
3. **Rider delivers the parcel.** The buyer inspects it and lets the rider scan the QR (or read the stub). The seller's browser checks `sha256(code) == H₂` **locally first** — showing **`Valid. Hand over the parcel.`** before settling and rejecting bad codes without calling Fiber. One tap stamps **`RELEASED`**.
4. **If the parcel never arrives**, the seller can cancel for an instant refund (`REFUNDED`), or the slip automatically refunds when the delivery window expires (`EXPIRED`). WhatsApp share buttons (`wa.me`) cover locked, dispatched, and released updates (no push notifications).

> Neither Carly nor the seller can take the locked payment without the buyer's release code.

---

## Try it in 10 seconds

Everything below works logged out on the live CKB Testnet deployment.

| What to try | Link or command | Time |
| :--- | :--- | :---: |
| Buyer path: lock a test slip and get your QR + tear-off stub | [Open live app ↗](https://carly-five.vercel.app) → **Try a test order** | 10 s |
| Wrong-code proof: watch Fiber reject a fake code (`Hash mismatch`) | Open **Seller view →** → **Judge proof: try wrong code** | 15 s |
| Public `/verify` tamper test: break the audit chain & L1 anchor | [Open /verify ↗](https://carly-five.vercel.app/#/verify) → **Tamper Test** | 15 s |
| Run the local invariant & testnet verification scripts | `npm test` & `node scripts/verify-m6-udt.mjs` | 1–2 min |

<details>
<summary><strong>All 6 live UI captures (homepage, locked, released, void, seller, /verify)</strong></summary>

![Carly animated Lagos dispatch hero](docs/screenshots/hero-landing.png)
![Carly buyer slip stamped RELEASED with detached stub](docs/screenshots/buyer-released.png)
![Carly buyer slip stamped VOID with amount returned](docs/screenshots/buyer-void.png)
![Carly seller handover slip rejecting wrong code with Hash mismatch](docs/screenshots/seller-handover.png)
![Carly public verification log with hash chain and CKB anchor](docs/screenshots/verify-chain.png)

</details>

---

## Why it exists

Social-commerce buyers in Instagram and WhatsApp DMs face a broken choice: transfer money up front to a stranger, or ask for cash on delivery and get refused because sellers lose dispatch fees on no-shows.

- **US:** Online shopping scams were the #1 social-media scam category in 2025 (**over 40%** of victims ordered after a social ad; **\$95M+** reported losses — [FTC](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020)).
- **Nigeria (beachhead):** NIBSS logged **67,518** digital payment fraud cases totalling **₦25.85B** in 2025, with **Lagos accounting for 63.43%** ([NIBSS](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/)).
- **UK:** Lloyds Bank claims data shows **68%** of purchase scams started on Meta platforms in 2023 ([Lloyds 2023](https://www.lloydsbankinggroup.com/media/press-releases/2023/lloyds-banking-group-2023/two-thirds-of-all-online-shopping-scams-now-start-on-facebook-and-instagram.html)) and **over 70%** in 2025 ([Lloyds 2025](https://www.lloydsbankinggroup.com/media/press-releases/2025/lloyds-bank-2025/top-five-purchase-scams-2025.html)).

Full market sizing, UK Finance & India COD/RTO data, and `DIRECT`/`PROXY` source tags live in [`docs/DEMAND.md`](docs/DEMAND.md).

---

## How it works under the hood

Instead of a custodian holding funds, Carly maps the dispatch slip directly to **CKB Fiber hold invoices**:

- **Locked until you say so:** The buyer's browser generates an 80-bit release code `S₂` locally and sends only its SHA-256 hash `H₂ = sha256(S₂)`. The seller mints a Fiber hold invoice for `H₂`. Wrong codes are rejected inside `fnn` (`-32000: Hash mismatch`).
- **Refund if nothing happens:** A seller cancel refunds immediately. If a seller disappears, Carly caps `tlc_expiry_limit` to `deliveryWindow + 4h` so unrevealed holds auto-refund cleanly without force-closing the channel.
- **Rider costs covered:** An optional dispatch deposit (`H₁`, capped at ≤ 20%, refundable until dispatch) covers rider costs without unlocking the 80%–90% goods hold. It does not force a buyer to reveal `S₂` after inspecting the parcel.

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
    alt Buyer reveals S2 (QR deep link or manual stub)
        S->>H: settle_invoice(H2, S2)
        H-->>S: RELEASED (funds settled)
    else Seller cancels or window expires
        H-->>B: VOID (funds refunded automatically)
    end
```

*Text fallback:* Seller creates a slip with deposit hash `H₁` → Buyer generates `S₂` locally, sends only `H₂ = sha256(S₂)`, and locks funds → Seller dispatches and claims deposit `S₁` → At handover, buyer inspects and reveals `S₂` to stamp **`RELEASED`**, or cancel/expiry stamps **`VOID`** and refunds the buyer.

### Why only on Fiber

- **Hold invoices (`payment_hash` only):** `fnn v0.10.1` lets a seller mint a `sha256` hold invoice without knowing preimage `S`, enforcing delivery-code release at the channel layer ([`packages/escrow-core/fiber-client.mjs`](packages/escrow-core/fiber-client.mjs)).
- **In-browser WASM light node:** `@nervosnetwork/fiber-js@0.10.1` runs a real 1-hop buyer node inside a COOP/COEP browser tab with IndexedDB persistence and WebAuthn passkeys ([`web/main.js`](web/main.js)).
- **Native xUDT stablecoin channels:** Fiber routes official CKB xUDT assets (`test TUSD`) over the same hold-invoice primitive, rejecting wrong assets and CKB-only channels ([`packages/escrow-core/escrow-service.mjs`](packages/escrow-core/escrow-service.mjs)).
- **CKB L1 anchor:** The public audit log commits `CARLY-ANCHOR-V1|<seq>|<headHash>` into a CKB Testnet cell `outputData` and verifies it in-browser via `get_transaction` ([`server/index.mjs`](server/index.mjs)).

---

## Proof, benchmarks & boundaries

Everything below was run on live **CKB Testnet (`fnn v0.10.1`)** and backed by raw JSON fixtures:

- **300/300** public Railway Hub browser-WASM holds settled or cancelled cleanly ([`railway_public_hub_300.json`](fixtures/railway_public_hub_300.json)).
- **30/30** unrevealed 1-hop holds auto-refunded under our capped TLC ceiling without force-closing ([`one_hop_capped_expire_30.json`](fixtures/pillar3/one_hop_capped_expire_30.json)).
- **60/60** stablecoin xUDT (`test TUSD`) holds settled/cancelled plus **5/5** wrong-asset & preimage attacks blocked ([`m6_tusd_30.json`](fixtures/m6_tusd_30.json)).
- **43/43** security attack checks passed across M1, M2, Railway auth/proxy, M4 deposit, M6 `test TUSD`, and M7 `/verify`, plus a full 6-step mobile run on iPhone 14 Pro Max Safari over cellular data (`R9`).

<details>
<summary><strong>Detailed benchmarks, Wilson 95% confidence intervals & attack-pass breakdown</strong></summary>

| Testnet benchmark (`fnn v0.10.1`) | Sample (`n`) | Success | Wilson 95% CI | Median timing |
| :--- | :---: | :---: | :---: | :--- |
| Public Railway Hub browser-WASM settle | 150 | **150/150** | `[97.50%, 100.00%]` | lock `50 ms` · settle `1,544 ms` |
| Public Railway Hub browser-WASM cancel | 150 | **150/150** | `[97.50%, 100.00%]` | lock `48 ms` · cancel `472 ms` |
| Local 1-hop settle / cancel / unpaid expiry | 300 | **300/300** | `[96.30%, 100.00%]` each | lock `33 ms` · settle `27 ms` · cancel `28 ms` |
| 1-hop capped TLC auto-expiry (`400 min` cap) | 30 | **30/30** | `[88.65%, 100.00%]` | refunded at `262.7 min` on host wakeup (`ExpiryTooSoon`) |
| Stablecoin xUDT (`test TUSD`) settle + cancel | 60 | **60/60** | `[88.65%, 100.00%]` each | settle `43 ms` · cancel `1 ms` |
| Own-wallet browser cold start (public Railway) | 10 | **10/10** | `[72.25%, 100.00%]` | `116 s` (`min 93 s`, `max 213 s`; warm reload `~2.5 s`) |

- **Attack passes:** M1 Core (`9/9`), M2 Local Chrome WASM (`7/7`), Railway Auth & Proxy (`8/8`), M4 Dispatch Deposit (`10/10`), M6 `test TUSD` xUDT (`5/5`), M7 Public Verify (`4/4`).
- **Selected attack checks:** Unauthenticated Hub RPC probe → HTTP `502` / TCP timeout; `/api/ckb-rpc` disallowed method `set_ban` → `403`, 70 KB body → `413`, 100-req burst → `73×200 / 27×429`; `/api/verify-log` secret scan → `0` leaked tokens; live CKB Testnet anchor → `ANCHOR MATCH` and `Tamper Test` → `ANCHOR_MISMATCH`.
- **Full measurements, failure modes & resource caps:** [`docs/LIMITS.md`](docs/LIMITS.md).

</details>

### What has been observed, and where the boundary is

| What has been observed on CKB Testnet | Where the boundary is |
| :--- | :--- |
| Browser WASM node (`@nervosnetwork/fiber-js@0.10.1`) locks, settles, and cancels 300/300 holds over public WSS | First order defaults to a demo buyer node for instant clicks; one tap starts the buyer's own browser channel in the background and auto-switches when ready (~93–213 s on L1). |
| Wrong delivery codes are rejected locally before calling Fiber, and `fnn` rejects direct wrong-code settles with `-32000: Hash mismatch` | Buyer secret `S` lives in browser `localStorage`; back it up via encrypted `.enc.json` download or send-to-myself on WhatsApp before clearing storage. |
| Seller dispatch deposit (`H₁`, `min(cost, 20%)`) settles on dispatch while goods hold (`H₂`) stays locked | Covers rider dispatch costs only — a buyer who inspects the parcel and still refuses to reveal `S₂` can wait for the goods hold to refund; in this testnet demo, the seller's settled balance stays on the Carly Hub (seller withdrawal is not built). |
| Capped `tlc_expiry_limit` auto-refunds 30/30 unrevealed 1-hop holds in ≤ 4h 23m without force-closing | `fnn v0.10.1` enforces a hardcoded 4h random expiry reserve (`400 min` cap on a `160 min` window); all 30 holds refunded at `262.7 min` on host wakeup after `fnn`'s safety margin tripped. |
| `test TUSD` xUDT hold invoices pass 5/5 asset/preimage attacks and 60/60 settle/cancel runs | Verified on local CKB Testnet `fnn` nodes; public Railway Hub currently runs native CKB channels only. |
| In-browser `/verify` recomputes the SHA-256 event chain and checks the CKB Testnet L1 anchor tx | Tamper-evidence covers published log records, not standalone proof of an off-chain payment. No arbitration by design — expiry, neutral record, and statements only. |
| Full 6-step judge flow verified on iPhone 14 Pro Max Safari over mobile data (`R9`, preimage `0x6ab6402a…947df`) | Tested by the builder on cellular data (`2026-12-17`); 2 unverified Discord testers tried the live link (catching a QR-scan bug, now fixed), while structured Lagos buyer/seller interviews remain open work. |

### Roadmap (not built)

- Provisioning a `test TUSD` channel on the public Railway Hub (local CKB Testnet `test TUSD` is verified `60/60`).
- Seller payout / withdrawal from the Carly Hub to a seller-supplied address.
- 2-hop `trampoline_hops` routing once supported end-to-end.
- Regulated fiat off-ramp via a licensed partner (testnet CKB has no fiat value; no Naira conversion is shipped).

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

A 6-digit PIN (`10⁶` guesses) falls in `~0.0001 s` at `10¹⁰` SHA-256/s on a single GPU; an 8-digit PIN falls in `~0.01 s`. Carly generates **80-bit CSPRNG grouped Base32** stubs (`2⁸⁰ ≈ 1.2 × 10²⁴` hashes, >3.8 million years at `10¹⁰` H/s) delivered via QR deep link (`#/seller/<id>?code=...`) or manual entry.

| ID | Threat | Mitigation | Residual boundary |
| :---: | :--- | :--- | :--- |
| T1 | Seller claims without delivering | `H₂` only; `fnn` rejects wrong `S₂` | Seller can still claim ≤20% `H₁` on dispatch |
| T2 | Buyer withholds `S₂` after receiving parcel | Dispatch deposit `H₁` + neutral public record | Buyer can still grief; courier-only mode is `[WEAKER]` |
| T3 | Buyer pays fake seller / wrong item | Inspect parcel before revealing `S₂` | Physical inspection required at handover |
| T4 | Seller brute-forces `S₂` from `H₂` | ≥80-bit CSPRNG Base32 stub (QR or manual) | Never ship a short PIN |
| T5 | Hub goes offline mid-hold | Verified 11.7 s reconnect replay (`2e_state.json`) | Prolonged outage triggers capped TLC refund |
| T6 | Buyer clears browser storage | AES-256-GCM encrypted backup download | Unbacked `localStorage` wipe loses `S₂` |
| T7 | Phishing link in DM | Canonical domain + seller handle + `/verify` | User must verify domain before locking |
| T8 | Spam / faucet drain on public demo | Per-IP rate limits + daily faucet/demo caps | Shared NAT caps tuned for hackathon Wi-Fi |
| T9 | Leaked seller private link `#st=...` | Fragment stripped on load; never hits server logs | Bearer capability lets holder cancel (cannot steal) |

Full analysis in [`docs/THREATS.md`](docs/THREATS.md).

</details>

---

## Real vs demo

| Component | Status | How it works today |
| :--- | :--- | :--- |
| **Escrow lock, wrong-code reject, settle, cancel** | **REAL (CKB Testnet)** | Live `fnn v0.10.1` hold invoices + `@nervosnetwork/fiber-js@0.10.1` WASM. |
| **Default first-order buyer wallet** | **DEMO FALLBACK (switchable)** | Carly-hosted testnet buyer node for instant clicks; switch to **Own browser wallet** on the slip. |
| **Seller settled balance** | **STAYS ON HUB (demo limit)** | Locked buyer funds are non-custodial; in this testnet demo, the seller's settled balance stays on the Carly Hub (seller withdrawal is not built). |
| **Fiat / Naira conversion** | **NONE (removed)** | Testnet CKB has no fiat value; all amounts are shown in `test CKB` or `test TUSD`. |

---

## What we found building it

1. **Default `send_payment` padded 160-minute holds out to 11.4 days.** On our first expiry test, `fnn v0.10.1` padded actual TLC expiries up to `16,480 min` (0/30 refunded by +210 min). Passing `tlc_expiry_limit = deliveryWindowMs + 14,400,000 ms` (the hardcoded 4h random reserve) capped 30/30 holds at `400 min` and refunded all 30 cleanly.
2. **`fnn` enforces a 160-minute minimum `final_expiry_delta`.** Invoices with shorter deltas are rejected at `new_invoice`. We validate `deliveryWindowMs` inside `[160 min, 312 h]` in `packages/escrow-core/constants.mjs`.
3. **Browser WASM requires strict `COOP: same-origin` and `COEP: require-corp`.** Without both headers, `SharedArrayBuffer` fails and `@nervosnetwork/fiber-js` cannot boot. We self-host all assets and set both headers in `server/index.mjs` and `vercel.json`.
4. **First-time browser channel open takes ~90–120 s on CKB Testnet.** We pre-boot WASM silently, show live step-by-step progress with an elapsed timer, and let buyers lock immediately with the demo wallet while their own browser wallet finishes confirming in the background.
5. **Hub offline mid-hold replays queued settles on reconnect.** Killing the Hub mid-hold and restarting recovered settlement in `11.7 s` (`fixtures/pillar2/2e_state.json`), and `#/replay` serves recorded fixtures if the Hub is unreachable.

All 15 platform findings live in [`docs/FINDINGS.md`](docs/FINDINGS.md).

---

## Who it is for and how it grows

Carly targets **Lagos Instagram and WhatsApp micro-vendors** and buyers paying strangers in DMs. Distribution needs no app store: every seller link is a shareable WhatsApp/IG checkout card with a rich preview image (`/og-carly.png`) and one-tap `wa.me` share buttons for locked, dispatched, and released updates.

Our fee model charges **`0%` on cancelled or expired orders** and targets `0.5%–1.0%` only on settled handovers. Growth starts with a 10–20 vendor Lagos pilot paired with dispatch riders. No arbitration is offered by design (expiry, neutral record, and party statements only).

**Early outside feedback:** Two people from Discord (roles unverified — not confirmed as Lagos buyers or sellers) tested the live link after we posted the build. One tester scanned the buyer QR code with her phone camera and got a raw hex string / Google Search instead of Carly; we fixed it immediately so the QR encodes a single-hash `#/seller/<id>?code=...` fragment deep link (never sent to the server, preserving Invariant 7) that opens the seller handover screen with the code pre-filled. Structured Lagos buyer/seller interviews remain open work.

Full segment sizing, acquisition channels, pilot milestones, and regulatory open questions live in [`docs/GTM.md`](docs/GTM.md) and [`docs/DEMAND.md`](docs/DEMAND.md).

---

## Run it yourself

```bash
npm ci
npm test           # runs 6 escrow-core invariant, header & fixture checks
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

- [`docs/WALKTHROUGH.md`](docs/WALKTHROUGH.md) — 10 key code paths, failure modes, and 15 judge Q&As
- [`docs/JUDGES.md`](docs/JUDGES.md) — Time-boxed judge paths, mock table, and Edges evidence matrix
- [`docs/INVARIANTS.md`](docs/INVARIANTS.md) & [`docs/THREATS.md`](docs/THREATS.md) — Formal rules, attacking tests, and T1–T9 threat model
- [`docs/LIMITS.md`](docs/LIMITS.md) & [`docs/FINDINGS.md`](docs/FINDINGS.md) — Full benchmark tables and 15 `fnn v0.10.1` platform findings
- [`docs/DEMAND.md`](docs/DEMAND.md) & [`docs/GTM.md`](docs/GTM.md) — Sourced market evidence, pilot plan, and Nigeria regulatory open questions
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) & [`docs/SUBMISSION.md`](docs/SUBMISSION.md) — System boundaries and submission checklist
