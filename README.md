<a id="top"></a>

<h1 align="center">Carly</h1>

<p align="center">
  <strong>Your money waits until your parcel arrives.</strong><br>
  Delivery-gated escrow on CKB Fiber hold invoices for Instagram and WhatsApp DM orders.
</p>

<p align="center">
  <a href="https://github.com/Non19614/carly/actions/workflows/ci.yml"><img src="https://github.com/Non19614/carly/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

<p align="center">
  <a href="https://youtu.be/5_vSMubCDo8"><strong>Demo video ↗</strong></a> ·
  <a href="https://carly-five.vercel.app"><strong>Live app ↗</strong></a> ·
  <a href="https://carly-five.vercel.app/#/selftest"><strong>Run [SELF-TEST] ↗</strong></a> ·
  <a href="https://carly-five.vercel.app/#/verify"><strong>Public /verify ↗</strong></a> ·
  <a href="#run-it-yourself">Run locally</a>
</p>

<p align="center">
  <a href="https://youtu.be/5_vSMubCDo8"><img src="docs/video-cover.jpg" width="840" alt="Watch the Carly demo" /></a>
</p>

---

## The problem & how a sale works

My neighbour paid upfront for sneakers on Instagram and received a different pair; I paid upfront for a T-shirt in the wrong size and had to give it away. Once you transfer upfront in DMs, recovering your money can be difficult — and sellers hate Cash on Delivery because ghost buyers waste Lagos rider fees. Public data documents related social-shopping fraud and payment risks ([FTC social-media shopping losses](https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2026/04/reported-losses-scams-social-media-eight-times-higher-2020), [Lloyds Meta purchase scams](https://www.lloydsbankinggroup.com/media/press-releases/2023/lloyds-banking-group-2023/two-thirds-of-all-online-shopping-scams-now-start-on-facebook-and-instagram.html), [NIBSS electronic fraud](https://nibss-plc.com.ng/digital-payment-fraud-drops-51-to-n25-85b-lagos-accounts-for-63/); full sources and scope caveats in [`docs/DEMAND.md`](docs/DEMAND.md)). These reports do not establish the frequency or cost of failed Lagos dispatches; local rider costs remain assumptions to validate.

The [IMF](https://www.imf.org/en/news/articles/2026/06/16/stablecoins-in-nigeria) reports about **$59 billion** in Nigerian crypto-asset inflows between July 2023 and June 2024: evidence of crypto usage, not Carly demand or social-commerce volume. [PayNXT360](https://www.paynxt360.com/report-store/view/nigeria-social-commerce-market-analysis-2026) forecasts about **$3.81 billion** in Nigerian social commerce in 2026; **that is a national ceiling, not our addressable market**. <!-- facts: imf_inflows_billion,market_2023,market_2024,tam_billion,market_2026 -->

1. **Seller sends a link** in WhatsApp or IG DM, sets dispatch cost (default deposit `min(dispatch cost, 20% of order value)`, or selects a lower `10%` cap — validated server-side, refundable until dispatch), signs the order with a persistent P256 seller identity, and optionally sets an immutable `ckt1...` auto-forward address. Higher commitment tiers are rejected. <!-- facts: deposit_cap_pct,deposit_lower_cap_pct -->
2. **Buyer locks payment** after seeing the exact possible forfeit amount and seller ID. Their browser generates a private QR + order-bound delivery code. Only the payment hash reaches Carly before release. The dispatched deposit and goods payment are separate holds; the buyer can back up or restore the delivery code.
3. **Doorstep handover:** The buyer inspects the parcel with the rider present. An authenticated request logs a secret-free `HANDOVER_ATTEMPT` event, verifies live Fiber state (`/api/orders/:id/verify-handover`), settles on Fiber, and only then shows **SAFE TO HAND OVER**. A scoped rider capability cannot cancel or withdraw; a correct code alone never authorizes an expired or offline handover.
4. **Refunds & payouts:** Cancellation or protocol expiry returns unsettled goods funds with no Carly fee; the seller keeps any already-settled dispatch deposit. Settled funds can be forwarded on L1 if an immutable address was set, otherwise held until withdrawn. A background reconciliation sweeper handles overdue holds without requiring a page visit and recovers pending deposit refunds after restart.

The delivery code carries **80 bits** of entropy. Its current derivation binds the secret to the order, so a code from another order cannot release it; legacy orders retain their original derivation. <!-- facts: delivery_code_entropy_bits -->

```text
S₂ = sha256("carly-v2:" + orderId + ":" + cleanedDeliveryCode)
H₂ = sha256(S₂)
```

```mermaid
sequenceDiagram
    participant B as Buyer
    participant C as Carly
    participant F as Fiber
    participant R as Rider
    B->>C: Send payment hash and keep code private
    C->>F: Create hold invoice
    B->>F: Lock payment
    R->>B: Deliver parcel for inspection
    B->>R: Share code after inspection
    R->>C: Request release with code
    C->>F: Settle hold using secret
    F-->>C: Settlement confirmed
    C-->>R: SAFE TO HAND OVER
```

### Try the product — judge walkthrough

1. Open [Carly](https://carly-five.vercel.app) and choose **Try a test order** for a prepared slip, or **Create a link** to enter an item, amount and dispatch cost. Seller identity is created without a blocking passphrase prompt; **Back up seller account** is optional.
2. Open the buyer link in another tab/browser context. Check the goods/dispatch split, possible dispatch loss and seller ID. Use the disclosed hosted demo wallet for the quickest testnet lock, or **Own browser wallet** for the independent WASM node. Fresh channels need funding and confirmations; they are not an instant checkout.
3. Keep the buyer's code private. If testing a dispatched order, use the seller controls to mark it dispatched and observe the separate deposit outcome. The goods payment remains locked.
4. At handover, try an incorrect code first: no parcel-release authorization should appear. Then inspect the imaginary parcel, enter the correct code and wait for **SAFE TO HAND OVER**. A screenshot or matching code without live settlement is insufficient.
5. Create a separate order to exercise cancellation/refund. Compare cancellation before dispatch with cancellation after the deposit has settled. Do not expect the original settled order to be reversible.
6. Inspect [public verification](https://carly-five.vercel.app/#/verify), the seller's order book and receipt. Run the [self-test](https://carly-five.vercel.app/#/selftest) for repeatable settlement/cancellation checks. The verification page records protocol events, not independent proof of physical delivery.

Test assets have no monetary value. Browser recovery and connectivity failure scenarios also have [recorded live evidence](fixtures/buyer_rider_browser_live.json).

**Seller operations now include** an identity-keyed order book, filters, per-asset totals, formula-safe CSV export and receipts with protocol references. Seller links are signed rather than attributed solely by display handle. A cryptographic seller ID proves key continuity, not Instagram ownership or a person's honesty. [`Seller-book browser evidence`](fixtures/seller_book_browser.json).

---

## Disputes & residual risk

Carly is a **protocol with a bounded dispatch deposit, not an arbitrator**. **Carly cannot prevent physical theft or verify an Instagram account.** Physical theft is still possible if a rider hands over before settlement. The delivery code proves authorization to release payment; it cannot prove product authenticity, resolve warranty disputes or establish that a parcel reached the right person.

When **BurnaGadget** (Ikeja, Lagos) walked through our live testnet flow, he asked: ***"what if there is a dispute?"*** Our answer: inspect before handover with the rider present and rely on live settlement before releasing the parcel. We do not solve this by increasing deposits beyond the declared dispatch cost or policy cap. Public seller statistics record protocol-confirmed outcomes, including expired-after-handover-attempt counts, with no buyer identity; hash-chained events and L1 anchors support neutral statements, not a verdict about who lied. Buyer-withholds-code, wrong-item and rider-never-arrives cases are explained in **[`docs/DISPUTES.md`](docs/DISPUTES.md)**.

**Recovery and security:** Clearing buyer storage does not require trusting a new code: typed restore verifies against the order hash locally. The rider fails closed while offline and reconciles a settlement whose response was lost instead of paying again. Live browser evidence confirms a single settlement request and event during that recovery. [`Live buyer/rider checks`](fixtures/buyer_rider_browser_live.json).

Seller private keys persist in IndexedDB with `extractable=false`; direct export and wrapping fail, including after reload. New accounts use an automatically generated recovery code with PBKDF2-SHA256 and AES-GCM, without an entry-time passphrase prompt. Optional backup downloads the encrypted file and shows the code to save separately. The code remains in the browser record, so same-origin compromise can obtain both; existing passphrase backups still work. Enrollment temporarily handles exportable key material before importing the durable non-extractable key. Legacy migration preserves seller identity but cannot revoke copies stolen earlier. Same-origin malicious JavaScript can still request signatures or steal an encrypted backup for offline guessing; non-extractability is not XSS immunity. [`Key architecture and adversarial tests`](docs/SELLER_KEY_SECURITY.md) · [`Threat model`](docs/THREATS.md).

---

## Business model & seller unit economics

The implemented stream is **0.5% on successfully settled goods**, excluding dispatch deposits. The fee works on testnet; **willingness to pay is untested**. A minimum fee floor and a paid seller tier remain **NOT BUILT** proposals. Carly takes no share of forfeited deposits. **Carly should never earn more when delivery fails.** A paid seller service could offer reporting or support; it would not make the cryptographic seller ID a verified real-world identity. <!-- facts: settlement_fee_pct -->

| Seller Input / Output (`[ASSUMPTION]`) | Figure | Basis |
| :--- | :---: | :--- |
| Orders/month · Avg order · Dispatch cost | **40 · ₦50,000 · ₦4,000** | Editable vendor baseline, not measured Lagos averages <!-- facts: model_orders,model_aov,model_dispatch --> |
| Failed-delivery rate | **20%** (`8` failed / `32` delivered) | Scenario assumption informed by an India COD proxy, not a Lagos estimate <!-- facts: model_failure_pct,model_failed,model_settled --> |
| Monthly loss without Carly (plain COD) | **₦32,000** | Failed trips multiplied by dispatch cost <!-- facts: model_loss --> |
| Monthly Carly fee (`0.5%` on settled goods) | **₦7,360** | Fee applies after excluding the dispatch deposit <!-- facts: settlement_fee_pct,model_fee --> |
| **Net seller saving before off-ramp** | **₦24,640/mo** | Recovered dispatch less Carly fee; assumes declared cost is covered by the bounded deposit <!-- facts: model_saving --> |
| **Break-even failed-delivery rate** | **5.44%** | Corrected goods-only fee model, rounded; excludes support, capital and off-ramp costs <!-- facts: model_break_even_pct --> |
| If converting through an assumed off-ramp | **1%** spread; **₦8,640/mo** saving | Hypothetical third-party spread; no live Naira conversion exists <!-- facts: model_offramp_pct,model_saving_after --> |

Run `node scripts/unit-economics.mjs` to change assumptions and reproduce the calculation. The model also accounts for residual wasted-trip loss if the deposit cap cannot cover dispatch cost. Channel liquidity, infrastructure and cost of capital appear in the sensitivity/scaling model; none establish commercial margins. **The corrected seller saving is a scenario, not observed earnings.** [`Economics`](docs/UNIT_ECONOMICS.md) · [`Competition`](docs/COMPETITORS.md).

**Pilot metrics & kill criteria:** In a planned **10-vendor** Lagos pilot we will measure seller willingness to pay, settlement versus post-dispatch refunds, buyer drop-off under the allowed caps, and rider scan adoption. If fewer than **4 of 10** sellers will pay **0.5%** after **5** completed test orders, we change the model. These are proposed decision thresholds, not completed pilot results. [`docs/GTM.md`](docs/GTM.md). <!-- facts: pilot_vendors,pilot_min_accept,pilot_test_orders,settlement_fee_pct -->

The starting segment is crypto-familiar gadget shops in Ikeja with existing crypto-paying customers. Acquisition starts with shop visits, onboarding a regular dispatch rider alongside the merchant, then shop/rider referrals. Repeat links without prompting, monthly retention, unassisted doorstep completion and fee acceptance matter more than benchmark order counts. Naira-only buyers need a payment route the current product does not provide.

---

## Why Fiber, verified results & honest boundaries

Fiber hold invoices lock funds in-flight so neither Carly nor the seller can settle an independent buyer's goods hold without `S₂` (wrong code → `Hash mismatch`). The server explicitly caps `tlc_expiry_limit` to the delivery window plus the protocol reserve to avoid the padded long holds found during experiments. Cancellation, protocol expiry and server-side status reconciliation are distinct: a missing invoice remains unresolved rather than being invented as a successful refund. We filed **5 upstream issues** on `nervosnetwork/fiber` ([#1872](https://github.com/nervosnetwork/fiber/issues/1872), [#1873](https://github.com/nervosnetwork/fiber/issues/1873), [#1874](https://github.com/nervosnetwork/fiber/issues/1874), [#1875](https://github.com/nervosnetwork/fiber/issues/1875), [#1876](https://github.com/nervosnetwork/fiber/issues/1876)); their scope and reproductions are in [`docs/GITHUB_ISSUES.md`](docs/GITHUB_ISSUES.md). <!-- facts: upstream_count,issue_1872,issue_1873,issue_1874,issue_1875,issue_1876 -->

- **300/300** historical browser-WASM/public Railway Hub holds (`150` settle / `150` cancel, [`railway_public_hub_300.json`](fixtures/railway_public_hub_300.json)). This is the recorded experiment, not a perpetual availability claim. <!-- facts: railway_hub_total_ok,railway_hub_settle_ok,railway_hub_cancel_ok -->
- **30/30** capped single-hop TLC auto-expiries refunded ([`one_hop_capped_expire_30.json`](fixtures/pillar3/one_hop_capped_expire_30.json)). [`Protocol bounds and timing`](docs/LIMITS.md) explain why expiry is not an instant refund timer. <!-- facts: capped_expire_refunded -->
- **Live test TUSD (xUDT) + goods-only fee L1 payout:** **49.775 test TUSD** committed on CKB Testnet in the refreshed independent lifecycle experiment ([transaction](https://pudge.explorer.nervos.org/transaction/0x903dc1f984e5876c2920b60e5c14eecec808cccfad6d1c90d0290f084b1feb37)). The [original payout](https://pudge.explorer.nervos.org/transaction/0xfdc747056f0387bdcee778f173df68fe72ae7b1ea83cb6f5925d404333500b72) remains historical evidence. The token scenario uses an independent native buyer node; the product browser wallet currently opens native CKB channels. <!-- facts: e2e_net_tusd -->
- **6/6** independent role-based E2E scenarios pass ([`phase2_independent_e2e.json`](fixtures/phase2_independent_e2e.json)). Expiry uses the retained long-running protocol experiment; token payment uses native fnn as explicitly disclosed in the fixture. <!-- facts: independent_scenarios -->
- **40/40 automated tests**, covering invariants, authorization, financial safety, lifecycle recovery, seller keys, webhooks and persistence. This is the test count, not a claim of forty independent protocol invariants. [`Verification ledger`](fixtures/completion_verification.json). <!-- facts: automated_tests -->
- **9/9 failure-matrix cases**, with **5 real local fnn** cases and **4 mocked fault** cases ([fixture](fixtures/failure_matrix.json)). **13/13** consolidated adversarial attempts were blocked or handled; some entries reference prior experiments and one uses mocked events ([attack ledger](fixtures/final_adversarial.json)). <!-- facts: failure_matrix_total,failure_matrix_passed,failure_matrix_real_fnn_cases,failure_matrix_mock_cases,adversarial_total -->
- **0 serious/critical accessibility violations** in the recorded core-route audit. Live Chrome also verified key persistence, signed creation and **10** route/viewport combinations without loading Fiber on core routes. [`Accessibility`](fixtures/a11y_report.json) · [`Live browser results`](fixtures/product_browser_live.json). <!-- facts: a11y_serious_or_critical,live_route_checks -->

A passing historical fixture does not establish the current deployment's behavior.

**Architecture and crash durability:** Thin Node.js endpoints call the escrow domain and Fiber adapter. Orders and events commit together in an atomic, fsynced authoritative `state.json` before compatibility projections. Corrupt snapshots fail closed; backups must include that file, and each data directory requires a single writer. Payout preparation stores signed bytes and transaction hash before broadcast, so restart checks or rebroadcasts the same transaction rather than allocating a second withdrawal. Legacy ambiguous payouts stay reserved for reconciliation. [`Architecture`](docs/ARCHITECTURE.md) · [`Persistence regression`](scripts/persistence-crash.test.mjs) · [`Real payout SIGKILL experiment`](fixtures/payout_crash_real.json).

**Measured browser improvements:** The controlled local comparison reduced initially requested gzip JavaScript from **7,594,897 to 53,694 bytes**. Mobile home DOMContentLoaded fell from **83,310 to 1,382 ms**, rounded from raw observations. Same Chrome, fresh contexts, throttled mobile networking and uncompressed local delivery were used; these are single samples, not percentile results or measured time-to-interactive. Later security/copy changes slightly alter the final bundle. The large Fiber runtime remains lazy-loaded. [`Before/after methodology`](docs/BEFORE_AFTER.md) · [`Raw measurements`](fixtures/browser_before_after.json). <!-- facts: perf_before_js,perf_after_js,perf_before_dcl,perf_after_dcl -->

The successful fresh-wallet trial took **136,648 ms**, with **2,887 ms** warm recovery and **3,213 ms** warm lock, then real WASM settlement. Funding commitment and channel confirmations dominate fresh setup. The historical cold trial failed before ChannelReady; no controlled cold-start speedup is claimed. Existing channels are reused rather than weakening confirmations. [`Cold/warm observations`](fixtures/product_coldstart_full.json) · [`Retained historical failure`](fixtures/product_coldstart_baseline.json). <!-- facts: cold_ms,warm_recovery_ms,warm_lock_ms -->

**Funded newer-Fiber experiment:** Separate buyer, routing and seller native nodes completed trampoline hold settlement, wrong-secret rejection, cancellation and an atomic forwarding fee on testnet. The cancellation charged no forwarding fee. Separate keys/directories isolated this from production; this is stronger than RPC-field recognition, but it does not establish shipped browser-to-independent-seller settlement or offline seller tenants. [`Funded raw RPC evidence`](fixtures/spike_v011_funded.json) · [`Feasibility and boundaries`](docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md).

**What is real vs. demo/mocked:** Escrow lock/settle/cancel, test TUSD xUDT experiments, browser WASM CKB node, CKB L1 anchor and payouts are **real on CKB Testnet**. Default first-order payment uses a **disclosed hosted demo buyer node**; its payments are excluded from seller reputation. Settled seller balances are **custodial on Carly Hub**, even when auto-forward is configured, until payout succeeds from a **separate prefunded testnet float**. The signed payout destination is immutable. **No Naira fiat conversion or mainnet commerce is built.** NGN pricing is illustrative, with explicit unavailable-rate fallback. Merchant APIs and signed durable webhook retries are implemented; per-merchant destination registration is not.

Outside testing so far: **2 Ikeja, Lagos gadget vendors** (BurnaGadget & Gizmo Stores), **5 Discord testers**, and **1 friend**, as team-recorded walkthroughs ([`docs/OUTSIDE_TESTERS.md`](docs/OUTSIDE_TESTERS.md)). These are not paid orders, signed commitments or independently authenticated research. There is no newly established commercial retention. <!-- facts: testers_vendors,testers_discord,testers_friend -->

**Deployment:** The existing Vercel frontend and Railway app were updated successfully. Live Chrome verified seller identity and buyer/rider recovery through the public site; the post-deployment snapshot showed the Fiber hub online and no stale locked product or benchmark orders. Persistent app storage was retained; the hub was not redeployed. These are dated release observations, not a service-level guarantee. [`Release verification`](docs/RELEASE_VERIFICATION.md) · [`Deployment record`](fixtures/railway_deployment.json) · [`Health/stats snapshot`](fixtures/live_release_health.json).


## Who holds the money

| Stage or feature | Status | Custody and authority boundary |
| :--- | :--- | :--- |
| Buyer payment before release | REAL, testnet | The independent buyer's goods payment is locked in a Fiber hold. Carly receives its hash and cannot settle without the buyer's secret. Cancellation or protocol expiry returns unsettled funds. |
| Dispatch deposit | REAL, testnet | Refundable while unsettled; once dispatched and settled, the seller keeps it under the disclosed policy. The protocol cannot verify actual transport expense. |
| Seller balance after settlement | REAL, testnet, custodial | Hosted on Carly Hub until successful payout. Auto-forward configuration does not remove this intermediate custody. Payouts use a separate prefunded testnet float, with signed bytes persisted before broadcast. |
| Default buyer wallet | DEMO, hosted | Carly controls the hosted buyer node. This is a test shortcut, not an independently controlled buyer wallet; these orders are excluded from seller reputation. |
| Own browser wallet | REAL, testnet | Buyer controls the browser node and code. Fresh setup needs usable channel funding and confirmations. Browser/origin compromise remains a risk. |
| Direct seller settlement | REAL isolated experiment | Separate native nodes verified trampoline settlement, cancellation and atomic forwarding fees. Production browser integration and independent offline seller tenants are not shipped. |
| Naira pricing / fiat / mainnet | ILLUSTRATIVE / NOT BUILT | Reference pricing is not Naira settlement. No fiat off-ramp or commercial mainnet flow is built. |
| Merchant integration | IMPLEMENTED | Signed webhooks and durable retries; the destination is operator-configured. Per-merchant registration is not built. |

## Engineering decisions and product features

- **Seller identity:** signed creation binds the amount, deposit policy, payout destination and order derivation. The durable signing key is non-extractable; new enrollment generates recovery material without blocking entry. Optional backup provides an encrypted file and recovery code to store separately. Origin compromise can obtain the locally stored recovery material and request signatures; key continuity does not verify Instagram ownership. [Key architecture](docs/SELLER_KEY_SECURITY.md) · [Live browser verification](fixtures/product_browser_live.json) · [Prompt-free entry regression](fixtures/entry_ux_browser_live.json).
- **Seller operations:** the identity-keyed order book replaces a device-only recent-link list. Filters, separate asset totals, formula-safe CSV and receipts give merchants a usable operational record without mixing currencies or treating pending anchors as confirmed. [Seller-book evidence](fixtures/seller_book_browser.json).
- **Recovery:** local code restoration checks the order hash before sending anything. Riders fail closed offline and reconcile node truth after a lost settlement response, avoiding another settlement request. The expiry sweeper also recovers overdue orders and pending deposit refunds after restart. [Live buyer/rider checks](fixtures/buyer_rider_browser_live.json) · [Sweeper experiment](fixtures/sweeper_real.json).
- **Payout durability:** the server persists signed transaction bytes/hash before broadcast; recovery queries or rebroadcasts that transaction. Authoritative state commits orders and events together before compatibility projections. Ambiguous legacy payouts remain reserved instead of risking a second broadcast. [Real payout crash experiment](fixtures/payout_crash_real.json) · [Persistence regression](scripts/persistence-crash.test.mjs).
- **Merchant integration:** documented order endpoints, an executable quickstart, HMAC-signed deliveries and durable webhook acknowledgement/retry state let another application follow the lifecycle. Receivers still need idempotency; independent merchant destination registration is future work. [API and OpenAPI](docs/API.md) · [Quickstart](examples/merchant-quickstart.mjs) · [Restart tests](scripts/webhook-outbox.test.mjs).
- **Channel economics:** pending goods and deposit holds consume channel slots and liquidity. The capacity model separates measured protocol limits from assumed order duration, infrastructure and capital costs; fee revenue is not net profit. Direct seller channels could change liquidity ownership, but their production integration remains unfinished. [Capacity](docs/CAPACITY.md) · [Economics](docs/UNIT_ECONOMICS.md) · [Funded experiment](fixtures/spike_v011_funded.json).

---

## Run it yourself

### Judge walkthrough with the demo wallet

Run the local UI against Carly’s hosted CKB testnet API. This requires internet access and an available hosted demo wallet. You can skip passkey setup and local node funding.

```bash
git clone https://github.com/Non19614/carly.git
cd carly
npm ci
npm run build
node scripts/ui-preview.mjs
```

Open [Create a link](http://127.0.0.1:4183/#/create), create a fresh order, then open the buyer slip and select **Lock** with the demo wallet. Return to the private seller view in the same browser to try **Create rider link** or **Test wrong code**. Orders created on a separate local backend only exist there.

### Independent local node and checks

After cloning and running `npm ci`, use the commands below to test your own node. A single node without a configured demo buyer opens passkey setup at checkout. If funding stalls, use the walkthrough above for the seller demo.

```bash
npm run lint
npm test
npm run build
npm run check-claims
bash scripts/run-local-fnn.sh --check
bash scripts/run-local-fnn.sh
```

The local script provisions a testnet-only node, attempts faucet funding, configures the API and starts the product. `--check` validates connection then exits; the final command starts the configured local product. Faucet access alone does not guarantee usable channel liquidity or a funded demo buyer. See the API/setup docs before running funded scenarios. `npm start` is available when the required node endpoints and environment are already configured. The isolated working-source install passed; a fresh remote clone also depends on publishing these changes and granting repository access.

```bash
# Real-node matrix must fail rather than silently use mocks if nodes are absent.
CARLY_REQUIRE_REAL_FNN=1 node scripts/e2e-failure-matrix.mjs

# Independent browser checks against the deployed testnet product.
CARLY_WEB_URL=https://carly-five.vercel.app CARLY_BROWSER_OUT=fixtures/product_browser_live.json node scripts/product-browser-check.mjs
CARLY_WEB_URL=https://carly-five.vercel.app CARLY_BROWSER_OUT=fixtures/buyer_rider_browser_live.json node scripts/buyer-rider-browser.mjs

# Editable commercial assumptions, not measured revenue.
node scripts/unit-economics.mjs
```

Browser scripts need Chrome and create verification orders; the rider suite locks and settles testnet funds. Long-running Fiber experiments require their documented nodes, versions and funded testnet channels. Source map: `web/` UI, `server/` endpoints, `packages/escrow-core/` domain/payment rules, `scripts/` verification, `fixtures/` evidence. [`API/OpenAPI and quickstart`](docs/API.md) · [`Local installation evidence`](fixtures/clean_checkout.json).

---

## Team, Roadmap (not built) & AI Disclosure

- **Team:** **Emmanuel Olagbemisoye (Odun)** (Developer, Lagos) · **Ajose Joshua** (Project Manager) · **Echo** (Product Manager, Guangzhou).
- **Roadmap (not built):** Lagos vendor/rider pilot with repeat-use and willingness-to-pay measurements; rider education and attestation research; minimum fee and paid seller services; licensed Naira off-ramp; production direct seller settlement/LSP. The funded native-node experiment is completed, but integration remains future work. Any future timed-release proposal needs a separate consent/security design and must not silently weaken today's buyer-code authorization. A deposit-revenue share is rejected, not a planned revenue stream. [`Roadmap`](docs/ROADMAP.md) · [`Direct-settlement feasibility`](docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md).

### TAM / SAM / SOM — assumptions, not traction

- **TAM:** the **$3.81 billion** national social-commerce forecast is a broad ceiling across categories and payment methods, not revenue Carly can capture. <!-- facts: tam_billion -->
- **SAM:** an assumed **5,000–15,000** relevant Lagos sellers and **10–20%** crypto suitability imply **500–3,000** potentially reachable merchants. These merchant counts and acceptance rates are unverified. <!-- facts: sam_sellers_min,sam_sellers_max,sam_crypto_min,sam_crypto_max,sam_min,sam_max -->
- **SOM:** target **20–100** regularly active merchants in the first commercial year, conditional on readiness and adoption. For a separate planning scenario of **40** monthly orders, **$35 goods value** and **80%** completion, annualized settled goods volume is **$268,800–$1,344,000**. This is scenario GMV at the target run rate, not booked revenue or a first-year sales forecast; it is separate from the NGN seller-cost model above. <!-- facts: som_min,som_max,model_orders,som_goods_usd,som_completion_pct,som_gmv_min,som_gmv_max -->

### Proposed 12-month Go / No-Go roadmap <!-- facts: roadmap_months -->

Every stage is proposed, and progression requires evidence rather than elapsed time. <!-- facts: roadmap_months -->

- **First 30 days:** field interviews and physical phone/rider tests. **GO** if at least **5** target vendors want to pilot and **70%** of doorstep tests complete without assistance. **NO-GO/PIVOT** if even crypto-familiar merchants reject checkout. <!-- facts: roadmap_days_30,pilot_test_orders,roadmap_completion -->
- **Days 30–90:** production direct-settlement work, supported mainnet asset/liquidity assessment, external security review and Nigerian regulatory guidance. Route splitting and the isolated funded experiment are already completed foundations, not future achievements. **HOLD real money** until all security, legal and asset prerequisites are cleared. <!-- facts: roadmap_days_30,roadmap_days_90 -->
- **Months 3–6:** only after clearance, a capped commercial pilot with daily reconciliation, rider partnerships and measured support costs. **GO** toward scale only with **50%** second-month merchant retention and credible fee acceptance/unit economics; otherwise change pricing, segment or support design. <!-- facts: roadmap_month_3,roadmap_month_6,roadmap_retention -->
- **Months 6–12:** expand beyond Lagos only after local operations, retention and economics are stable; evaluate each city's logistics and legal needs separately. International markets require partners and their own validation. [Detailed gated roadmap](docs/ROADMAP.md). <!-- facts: roadmap_month_6,roadmap_months -->

### Proposed $30,000 funding plan — not funding raised <!-- facts: budget_total -->

A **six-month** lean budget allocates **$6,000** to merchant/buyer/rider validation, **$10,000** to production settlement and payment integration, **$7,000** to external security and Nigerian legal review, **$4,000** to infrastructure/liquidity, and **$3,000** to support/device contingency: **$30,000 total**. Rebudget already-completed code splitting and the native-node spike toward production integration and device testing. This is an assumption-based use-of-funds plan, not a quotation, grant award or assurance that licensing fits the budget. Continue beyond Month **6** only with at least **15** repeat monthly merchants and cleared legal/security gates. [Funding rationale](docs/FOUNDER_QA.md). <!-- facts: roadmap_month_6,budget_validation,budget_engineering,budget_review,budget_infra,budget_support,budget_total,budget_repeat_merchants -->

- **AI disclosure:** Antigravity/Gemini and Codex assisted scaffolding, hardening, tests and documentation. Dated artifacts distinguish real node/browser experiments, mocks and assumptions; AI-generated output is not verification. No AI allowance spending amount or reimbursement is asserted here.
- **Deeper docs:** [`DISPUTES`](docs/DISPUTES.md) · [`GTM`](docs/GTM.md) · [`EVIDENCE`](docs/EVIDENCE.md) · [`INVARIANTS`](docs/INVARIANTS.md) · [`LIMITS`](docs/LIMITS.md) · [`FOUNDER_QA`](docs/FOUNDER_QA.md) · [`SUBMISSION`](docs/SUBMISSION.md) · [`THREATS`](docs/THREATS.md) · [`API`](docs/API.md) · [`CAPACITY`](docs/CAPACITY.md) · [`Acceptance ledger`](docs/COMPLETION_MATRIX.md).
