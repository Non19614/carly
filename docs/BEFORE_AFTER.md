# Measured before and after

I compared baseline commit `4a0c1fb` with the updated product using the same Chrome, fresh contexts, a 375px viewport and CDP network throttling at 1.6 Mbps down, 750 Kbps up and 150 ms latency. The local static servers sent uncompressed JavaScript. Gzip sizes below are measured separately. These are single samples, not percentile or Lighthouse results. Reproduce with `node scripts/compare-browser-performance.mjs`; inspect [raw evidence](../fixtures/browser_before_after.json).

| Measurement | Before | After |
| --- | ---: | ---: |
| Initial requested JavaScript, gzip | 7,594,897 bytes | 53,694 bytes |
| Home DOMContentLoaded | 83,310 ms | 1,382 ms |
| Buyer slip DOMContentLoaded | 83,306 ms | 1,383 ms |
| Verify DOMContentLoaded | 83,278 ms | 1,387 ms |
| Verify LCP | 83,790 ms | 1,940 ms |

Home and buyer-slip LCP stayed near 600 ms because the initial shell already painted before JavaScript became usable. DOMContentLoaded is a load milestone, not a measured TTI. Later small security and copy changes can alter the exact asset size. The final build output is recorded separately in the verification fixture.

The Fiber runtime remains a large lazy asset. Core routes do not request it. Selecting the own-wallet tab begins preparation and displays actual stages. Existing ready channels are reused; the first channel funds several orders. No confirmation threshold was reduced.

## Wallet timing

The inherited 96-second claim had no reproducible stage measurements, so it is not a valid controlled baseline. I removed fabricated estimates and retained them under `fixtures/archive/`. The updated real product run measured 136,648 ms blocked on first setup, 2,887 ms warm recovery and 3,213 ms warm lock. It then locked and settled a real hold using the browser WASM node. See [full observations](../fixtures/product_coldstart_full.json) and [derived breakdown](../fixtures/coldstart_breakdown.json).

The funding transaction was broadcast at 02:12:38.730 UTC, committed at 02:13:15.507 and reached ChannelReady at 02:13:56.490. The matching fnn source requires four blocks beyond commitment and polls transaction tracing every four seconds by default. Both funding confirmation and channel synchronization contribute. Earlier failures included insufficient usable funding capacity; they are retained as failures. This evidence establishes a faster route load and a reusable warm path, but does not establish a cold-start speedup over the unsupported historical claim.

## Interaction and correctness

[Actual buyer/rider checks](../fixtures/buyer_rider_browser.json) record one hosted lock tap and one rider confirmation tap after entering the code. They also cover storage loss, local wrong-code rejection, offline refusal to authorize handover, and recovery after losing the settlement response without a second settlement request. Seller creation includes first-time encrypted identity enrollment, which adds passphrase entry.

[The verification ledger](../fixtures/completion_verification.json) records the current lint, test, build, claims and dependency-audit commands. [The failure matrix](../fixtures/failure_matrix.json) distinguishes real testnet operations from mocked network faults. [The crash regression](../scripts/persistence-crash.test.mjs) reproduces and fixes a lost settlement-event boundary; [the payout crash fixture](../fixtures/payout_crash_real.json) covers an actual testnet broadcast interrupted by SIGKILL.

The original live deployment had stale locked orders and the old large bundle. Local reconciliation cancelled overdue real testnet holds without opening their pages, with no duplicate events after restart. Live readiness requires a separate post-deployment observation; local evidence must not be described as a live deployment result.

## Completed historical cold trial

The observation-only historical build failed before ChannelReady after 265,258 ms. Raw stages and RPC observations are retained in `fixtures/product_coldstart_baseline.json`. This is a failed setup observation, not a valid successful latency baseline; no cold-start speedup percentage is claimed. The successful updated run and warm reuse measurements above remain separate observations.

## Isolated installation verification

`node scripts/verify-clean-checkout.mjs` copies tracked and non-ignored working source into a new temporary directory without dependencies, keys or node stores. The completed run passed npm ci, lint, all 40 tests, production build and claims checks. See `fixtures/clean_checkout.json`. This verifies the uncommitted working source; it does not establish that the remote repository contains these changes.
