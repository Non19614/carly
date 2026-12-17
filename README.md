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
  <sub><strong>Team Carly:</strong> Emmanuel Olagbemisoye (Software Developer) — solo builder, Lagos, Nigeria, seeking complementary partners.</sub>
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

1. **Seller sends a Pay-Safely link** in WhatsApp or Instagram DM, entering their dispatch cost (deposit defaults to `min(dispatch cost, 20% of order)`, refundable until dispatch).
2. **Buyer locks payment** in one tap — their browser creates a private QR code and 80-bit release stub (with AES-256-GCM encrypted backup, show-again recovery, and send-to-myself on WhatsApp) and tracks status across **Locked → Dispatched → Released / Refunded / Expired**.
3. **Rider delivers the parcel.** The buyer inspects it and lets the rider scan the QR. The seller's browser checks `sha256(code) == H₂` **locally first** — showing **`Valid. Hand over the parcel.`** before settling and rejecting bad codes without calling Fiber. One tap stamps **`RELEASED`**.
4. **If the parcel never arrives**, the seller can cancel for an instant refund (`REFUNDED`), or the slip auto-refunds at expiry (`EXPIRED`). One-tap `wa.me` share buttons cover locked, dispatched, and released updates (no push notifications).

---

## Try it in 10 seconds

Everything below works logged out on the live CKB Testnet deployment.

| What to try | Link or command | Time |
| :--- | :--- | :---: |
| Buyer path: lock a test slip and get your QR + tear-off stub | [Open live app ↗](https://carly-five.vercel.app) → **Try a test order** | 10 s |
| Seller local check + wrong-code proof on Fiber (`Hash mismatch`) | Open **Seller view →** → enter fake code or **Judge proof** | 15 s |
| Public `/verify` tamper test: break the SHA-256 chain & L1 anchor | [Open /verify ↗](https://carly-five.vercel.app/#/verify) → **Tamper Test** | 15 s |
| Run with a real local `fnn v0.10.1` node from a fresh checkout | `bash scripts/run-local-fnn.sh --check` | 20 s |

<details>
<summary><strong>All 6 live UI captures (homepage, locked, released, void, seller, /verify)</strong></summary>

![Carly animated Lagos dispatch hero](docs/screenshots/hero-landing.png)
![Carly buyer slip stamped RELEASED with detached stub](docs/screenshots/buyer-released.png)
![Carly buyer slip stamped VOID with amount returned](docs/screenshots/buyer-void.png)
![Carly seller handover slip rejecting wrong code with Hash mismatch](docs/screenshots/seller-handover.png)
![Carly public verification log with hash chain and CKB anchor](docs/screenshots/verify-chain.png)

</details>

---

## The problem: global social-commerce trust gap

My neighbour bought a pair of sneakers from an Instagram page. When they were delivered, they looked very different from what he saw online. He reached out to the vendor and the seller just said nothing could be done and he should manage it.

It happened to me too. I saw an ad for a T-shirt and paid upfront. The seller told me it was my size, but it wasn't. In the end I just gave the T-shirt away because it was useless to me.

Neither of us was scammed in the "seller ran away" way. We paid first, and after that we had no power. The seller already had the money, so there was no reason to help us.

- **US:** Online shopping scams were the #1 social-media scam category in 2025 (**over 40%** of victims ordered after a social ad; **\$95M+** reported losses — [FTC](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020)).
- **UK:** Lloyds Bank claims data shows **68%** of purchase scams started on Meta platforms in 2023 ([Lloyds 2023](https://www.lloydsbankinggroup.com/media/press-releases/2023/lloyds-banking-group-2023/two-thirds-of-all-online-shopping-scams-now-start-on-facebook-and-instagram.html)) and **over 70%** in 2025 ([Lloyds 2025](https://www.lloydsbankinggroup.com/media/press-releases/2025/lloyds-bank-2025/top-five-purchase-scams-2025.html)).
- **Nigeria (beachhead):** NIBSS logged **67,518** digital payment fraud cases totalling **₦25.85B** in 2025, with **Lagos accounting for 63.43%** ([NIBSS](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/)).
- **Indonesia (second market):** BPS *Statistik E-Commerce 2022* (**15,677** sampled businesses) reports **Cash on Delivery (COD)** as the most frequently used payment method among informal social/messaging sellers ([BPS 2022](https://www.bps.go.id/id/publication/2022/12/19/d215899e13b89e516caa7a44/statistik-e-commerce-2022.html)); the US Commercial Service forecasts Indonesia's social commerce GMV to reach **USD 22B by 2028** ([trade.gov](https://www.trade.gov/country-commercial-guides/indonesia-ecommerce)); and MicroSave Consulting (Sep 2025) documents off-platform chat transactions, manual transfer checks, and trust friction ([MicroSave 2025](https://www.microsave.net/2025/09/11/the-landscape-and-financial-access-of-social-commerce-sellers-in-indonesia/)). No primary Indonesian COD failure-rate figure exists in BPS data, so we do not cite secondary blog estimates.

### Why would a Lagos buyer hold CKB?

They would not. Phase 1 starts on **both sides** with Nigerians who already hold dollar stablecoins (USDT/USDC) to hedge Naira depreciation — specifically the crypto-native buyers who already pay Lagos gadget vendors like **BurnaGadget** and **Gizmo** in crypto, funding their Fiber stablecoin channel from the wallets or exchanges they already use. The IMF's *Stablecoins in Nigeria* page reports approximately **\$59B** in crypto-asset inflows from **July 2023 to June 2024**, with Nigeria accounting for **about 60%** of sub-Saharan Africa's stablecoin inflows since 2019, driven by households, freelancers, and small businesses ([IMF](https://www.imf.org/en/news/articles/2026/06/16/stablecoins-in-nigeria)). Today Carly is **CKB Testnet only** — mainnet is not live, and Phase 1 depends on Fiber mainnet, a liquid mainnet stable asset, and a licensed on/off-ramp partner, **none of which are built**.

---

## Why Fiber & architecture

With a hold invoice, the money leaves the buyer but doesn't reach the seller yet. It sits locked, and only the buyer holds the code that releases it.

So the buyer inspects the parcel first. If it's the right shoe or the right size, they give the rider the code and the seller gets paid. If it isn't, they don't give the code, and the money goes back to them. The buyer has the power at the exact moment I didn't have it.

Fiber matters here because the lock is enforced by the payment itself. Carly and the seller can't release the money without the buyer's code. I tested this: a wrong code is rejected with `Hash mismatch`.

```mermaid
flowchart LR
    B["Buyer Browser\n(fiber-js WASM + local S₂)"] -- "WSS 1-hop hold\n(capped TLC)" --> H["Carly Hub\n(fnn v0.10.1)"]
    B -- "HTTPS: H₂ only" --> A["Carly API +\nSHA-256 Event Log"]
    A -- "Private RPC + Bearer" --> H
    A -- "Periodic anchor tx\n(outputData)" --> L1["CKB Testnet L1\n(get_transaction)"]
    S["Seller Browser\n(local sha256(code)==H₂)"] -- "HTTPS: S₂ on settle" --> A
    A -. "If Hub offline" .-> R["Replay Fallback\n(#/replay fixtures)"]
```

*Text fallback:* Buyer Browser (`@nervosnetwork/fiber-js` WASM, holding `S₂` locally) sends only `H₂ = sha256(S₂)` to the Carly API and locks funds over WSS directly to the Carly Hub (`fnn v0.10.1`) with a capped `tlc_expiry_limit`. The Carly API talks to Hub `fnn` over private RPC, appends every transition to a SHA-256 hash-chained event log, and periodically anchors the log head to CKB Testnet L1 (`outputData`). At handover, Seller Browser verifies `sha256(code) == H₂` locally (`Valid. Hand over the parcel.`) before calling settle. If the Hub is unreachable, the app switches to labelled `[REPLAY MODE]` at `#/replay`.

### Long-term record (what exists vs. what does not)

- **What exists today:** This app's append-only SHA-256 hash-chained event log (`data/verify-log.json`), anchored periodically into live CKB Testnet L1 transactions (`CARLY-ANCHOR-V1|<seq>|<headHash>`) and verified in-browser at [`#/verify`](https://carly-five.vercel.app/#/verify) via `get_transaction`.
- **What does not exist yet:** Portable per-seller reputation across independent apps or marketplaces is **NOT BUILT**. No arbitration is offered by design (expiry, neutral record, and party statements only).

---

## What I built & measured

I built Carly, a Pay-Safely link that a seller sends in a DM (demo default: **100 test CKB** with a **10 test CKB** dispatch deposit). The buyer locks payment, gets a QR code and a delivery code, and gives it to the rider only after inspecting the parcel. It runs live on CKB Testnet, with a real Fiber node running inside the buyer's browser. After settlement, the seller can withdraw the settled CKB total (minus network fee, minimum **61 CKB** for standard `secp256k1` addresses) to their own `ckt1...` testnet wallet or a labelled `[DEMO ADDRESS]`. I also added a public record anyone can check at `/verify` (including `PAYOUT ON-CHAIN` checks), and tests for the attacks I could think of (**300 of 300** holds succeeded on the public hub — [`railway_public_hub_300.json`](fixtures/railway_public_hub_300.json)).

What still doesn't work, in plain words:

- There is no Naira conversion or bank cash-out. Testnet CKB has no fiat value, and no real money reaches a bank account.
- It's testnet only. I haven't run real money through it.
- A buyer who inspects the parcel and still refuses to give the code can wait for a refund. The deposit covers the rider's costs, but it can't force the buyer to release.
- Buyer locked funds are non-custodial; after a sale, the seller's settled balance is a hosted balance until withdrawn, and payouts come from a testnet float `[DISCLOSED]`.

Additional live testnet proof: **30/30** unrevealed 1-hop holds auto-refunded under our capped TLC ceiling ([`one_hop_capped_expire_30.json`](fixtures/pillar3/one_hop_capped_expire_30.json)), **60/60** stablecoin xUDT (`test TUSD`) holds + **5/5** attacks passed on local `fnn` ([`m6_tusd_30.json`](fixtures/m6_tusd_30.json)), **10/10** live seller-withdrawal attack checks including 20 parallel requests → 1 tx ([`payout_attack_pass.json`](fixtures/payout_attack_pass.json); live confirmed withdrawals to both `[DEMO ADDRESS]` [`0x6ce0fc5f…4371235`](https://pudge.explorer.nervos.org/transaction/0x6ce0fc5f4a813e37b6b4a37a8194b9a2b205d166fa14ef577b49a4ddf4371235) and an external JoyID CKB testnet wallet [`0xf0b2847f…f71e7a85`](https://pudge.explorer.nervos.org/transaction/0xf0b2847ffe30bb04c9a63d8421297d42dfed0b29c394f5e59a005ee1f71e7a85)), **360 px + 4× CPU + 4 Mbps throttled live E2E** passed on `https://carly-five.vercel.app`, and a physical iPhone 14 Pro Max Safari mobile-data run (`R9`).

<details>
<summary><strong>Detailed benchmarks, Wilson 95% confidence intervals & attack passes</strong></summary>

| Testnet benchmark (`fnn v0.10.1`) | Sample (`n`) | Success | Wilson 95% CI | Median timing |
| :--- | :---: | :---: | :---: | :--- |
| Public Railway Hub browser-WASM settle | 150 | **150/150** | `[97.50%, 100.00%]` | lock `50 ms` · settle `1,544 ms` |
| Public Railway Hub browser-WASM cancel | 150 | **150/150** | `[97.50%, 100.00%]` | lock `48 ms` · cancel `472 ms` |
| Local 1-hop settle / cancel / unpaid expiry | 300 | **300/300** | `[96.30%, 100.00%]` each | lock `33 ms` · settle `27 ms` · cancel `28 ms` |
| 1-hop capped TLC auto-expiry (`400 min` cap) | 30 | **30/30** | `[88.65%, 100.00%]` | refunded at `262.7 min` on host wakeup (`ExpiryTooSoon`) |
| Stablecoin xUDT (`test TUSD`) settle + cancel | 60 | **60/60** | `[88.65%, 100.00%]` each | settle `43 ms` · cancel `1 ms` |
| Own-wallet browser cold start (public Railway) | 10 | **10/10** | `[72.25%, 100.00%]` | `116 s` (`min 93 s`, `max 213 s`; warm reload `~2.5 s`) |

- **Attack passes:** M1 Core (`9/9`), M2 Local Chrome WASM (`7/7`), Railway Auth & Proxy (`8/8`), M4 Deposit (`10/10`), M6 `test TUSD` (`5/5`), M7 `/verify` (`4/4`).
- **Full measurements & boundaries:** [`docs/LIMITS.md`](docs/LIMITS.md), [`docs/INVARIANTS.md`](docs/INVARIANTS.md), [`docs/THREATS.md`](docs/THREATS.md).

</details>

### Real vs. demo

| Component | Status | How it works today |
| :--- | :--- | :--- |
| **Escrow lock, local check, wrong-code reject, settle, cancel** | **REAL (CKB Testnet)** | Live `fnn v0.10.1` hold invoices + `@nervosnetwork/fiber-js@0.10.1` WASM. |
| **Default first-order buyer wallet** | **DEMO FALLBACK (switchable)** | Hosted testnet buyer node for instant clicks; one tap starts own browser channel in background and auto-switches when ready. |
| **Seller settled balance & L1 withdrawal** | **HOSTED UNTIL WITHDRAWN `[DISCLOSED]`** | Buyer locked funds are non-custodial; once settled, the seller's balance is hosted on Carly Hub until withdrawn via L1 CKB transfer from a throwaway testnet float (native CKB only, min 61 CKB). |
| **Fiat / Naira conversion** | **NONE (removed)** | Testnet CKB has no fiat value; all amounts display in `test CKB` or `test TUSD`. |

---

## What I learned (5 Fiber issues drafted)

The biggest surprise was expiry. I assumed a 160-minute hold would refund in about 160 minutes. In my first test, **0 of 30** had refunded after 210 minutes, because the default payment setting stretched the real expiry to anywhere between 38 and 139 hours. Some were even longer, up to 11 days. Once I capped the limit myself, it behaved.

Two smaller ones: an invoice's own expiry time does nothing once the payment is held, because only the channel timelock matters. And a buyer in the browser can't reach a seller two hops away without trampoline routing, which is why my design uses a hub-hosted seller. On the good side, when I killed the hub mid-hold and restarted it, the queued settle went through about 12 seconds later (`11.7 s` in `fixtures/pillar2/2e_state.json`).

Every finding below was re-verified on `fnn v0.10.1 (d9b6bbd 2026-11-14)` and `@nervosnetwork/fiber-js@0.10.1`. Full reproductions are **drafted** in [`docs/GITHUB_ISSUES.md`](docs/GITHUB_ISSUES.md) (not yet filed):

1. **Default `tlc_expiry_limit` padding (drafted):** Omitting `tlc_expiry_limit` in `send_payment` defaults to 14 days and padded 160-min holds up to **11.4 days** (`fixtures/tlc_expiry_cap_test.json`). Workaround: pass `deliveryWindowMs + 14,400,000 ms`.
2. **`--help` vs. runtime `tlc_expiry_delta` (drafted):** `./fnn --help` prints `[default: 86400000 (1 day)]`, while live `node_info` returns `0xdbba00` (`14,400,000 ms` = 4 hours).
3. **`fiber-js` README YAML bug (drafted):** Passing `{ schema: "failsafe" }` with boolean `false` throws `Error: Tag not resolved for Boolean value`; requires string `"false"`.
4. **Live in-flight TLC cap 90 vs. 125 (drafted):** Concurrent holds hit a cap at #90 (#91 returned `PathFind error: no path found`) vs `MAX_TLC_NUMBER_IN_FLIGHT = 125` in `channel.rs` (`fixtures/pillar2/2b_in_flight_tlc_cap.json`).
5. **Browser WASM 2-hop routing (drafted):** 1-hop `browser -> hub` succeeds 100/100, while 2-hop `browser -> hub -> seller` fails with `PathFind error: no path found` without `trampoline_hops` (`fixtures/pillar4/4_desktop_chrome.json`).

**Early outside feedback:** Two unverified Discord testers tried the live app after we shared the build. One tester scanned the buyer QR with her phone camera and got a raw hex string / Google Search; we fixed it so the QR encodes `#/seller/<id>?code=...` (stays in the URL fragment, never sent to the server) and opens the seller handover screen pre-filled.

---

## What's next & Roadmap (not built)

Next I'd run a closed pilot with 10 to 20 Lagos Instagram and WhatsApp vendors who already use dispatch riders, and watch what really happens at the doorstep: how often the handover completes, and whether the deposit cuts no-shows.

After that, in order:

- A licensed Nigerian off-ramp partner, so sellers can cash out to a bank account for real (**NOT BUILT**).
- Trampoline routing, so sellers run their own node and stop depending on my hub (**NOT BUILT**).
- The "Pay Safely with Carly" widget, so any vendor can add it to a bio link (**NOT BUILT**).
- Hosted LSP so sellers hold their own channel, standalone watchtower, and portable per-seller reputation (**NOT BUILT**).

I'd do it with **BurnaGadget** and **Gizmo** (vendors I have already approached who currently accept crypto payments), a few dispatch riders, and the Fiber developer team for the trampoline work.

---

## Run it yourself

### Option A — Real local `fnn v0.10.1` node (tested from fresh checkout)

```bash
git clone https://github.com/Non19614/carly.git && cd carly
npm ci
bash scripts/run-local-fnn.sh --check   # downloads fnn v0.10.1, uses deploy/local-hub.config.yml, verifies hubOnline: true
bash scripts/run-local-fnn.sh           # runs local fnn + Carly on http://localhost:4100
```

### Option B — Labelled `[REPLAY MODE]` fallback (no local `fnn` required)

```bash
npm ci
npm run lint && npm test && npm run build
npm start                               # serves http://localhost:4000; auto-switches to #/replay when Hub is offline
```

---

## Provenance and AI tool use

Built solo in Lagos, Nigeria for the *Show Me the Use Case: Fiber Network Product Hackathon* (December 2026). All code, CSS, copy, and hand-drawn SVG/PNG art were written from scratch for this repository; zero external template code was copied.

Per the hackathon page: *"Successful submissions can claim up to \$20 as an AI tooling allowance."* AI coding assistants (Antigravity / Gemini) were used for scaffolding, test harness generation, security hardening, and documentation auditing. Every on-chain transaction, Fiber hold-invoice run, and attack pass was executed and verified directly against live `fnn v0.10.1` nodes and CKB Testnet.

---

## Deeper docs

- [`docs/WALKTHROUGH.md`](docs/WALKTHROUGH.md) — 10 key code paths, failure modes, and 15 judge Q&As
- [`docs/GITHUB_ISSUES.md`](docs/GITHUB_ISSUES.md) — 5 drafted Fiber / `fiber-js` GitHub issues (re-verified on v0.10.1)
- [`docs/JUDGES.md`](docs/JUDGES.md) & [`docs/SUBMISSION.md`](docs/SUBMISSION.md) — Time-boxed judge paths, disclosures, and submission checklist
- [`docs/DEMAND.md`](docs/DEMAND.md) & [`docs/GTM.md`](docs/GTM.md) — Primary market sources (FTC, Lloyds, NIBSS, BPS, trade.gov, MicroSave, IMF)
- [`docs/INVARIANTS.md`](docs/INVARIANTS.md), [`docs/THREATS.md`](docs/THREATS.md), [`docs/LIMITS.md`](docs/LIMITS.md), [`docs/FINDINGS.md`](docs/FINDINGS.md) — Formal rules, threat model, benchmarks, and 15 platform findings
