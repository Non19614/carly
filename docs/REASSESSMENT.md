# Carly reassessment — deployed testnet release

Internal assessment: **87.8/100**. The target of 95 is not yet supported by the evidence.

Internal equal-weight evidence review; subjective scores, not official judging weights or win probabilities. Same implementation agent performed this review; not an independent external audit.

The organizer lists nine criteria without published numerical weights. Equal weighting is an analytical assumption, not an official scoring rule. Scores assess the hackathon testnet product; mainnet absence is not treated as an eligibility failure. Market and practical-use deductions concern the unproven path to commercial adoption.

Official source: https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371

## Functional completeness: 92/100

The deployed seller, buyer and rider loop works, including real settlement and recovery. Failure, crash and payout tests cover important boundaries.

Deduction: Fresh own-wallet setup remains slow and funding-sensitive; direct seller settlement is isolated rather than production-integrated.

Evidence: [fixtures/product_browser_live.json](../fixtures/product_browser_live.json), [fixtures/buyer_rider_browser_live.json](../fixtures/buyer_rider_browser_live.json), [fixtures/failure_matrix.json](../fixtures/failure_matrix.json)

## User flow and experience: 89/100

Core routes avoid Fiber downloads; live desktop/mobile checks and buyer/rider interaction tests pass.

Deduction: Fresh wallet setup took 136.6 seconds in one successful local trial. No controlled successful cold-start speedup or representative latency distribution is established.

Evidence: [fixtures/product_browser_live.json](../fixtures/product_browser_live.json), [fixtures/browser_before_after.json](../fixtures/browser_before_after.json), [fixtures/product_coldstart_full.json](../fixtures/product_coldstart_full.json)

## Relevance to Fiber Network and CKB: 98/100

Conditional holds, independent browser payment, settlement, cancellation, xUDT and CKB payout evidence make Fiber central to the product.

Deduction: The v0.11 forwarding experiment uses native nodes; it is not the deployed seller path.

Evidence: [fixtures/spike_v011_funded.json](../fixtures/spike_v011_funded.json), [fixtures/phase2_independent_e2e.json](../fixtures/phase2_independent_e2e.json), [fixtures/payout_crash_real.json](../fixtures/payout_crash_real.json)

## Technical soundness: 91/100

Forty tests pass; key export rejection, order binding, concurrency, crash recovery and live fail-closed handover have evidence.

Deduction: No independent external security audit. Same-origin malicious code can request signatures; enrollment temporarily handles exportable key material. Custodial seller liabilities and a separate payout float add operational risk.

Evidence: [fixtures/completion_verification.json](../fixtures/completion_verification.json), [fixtures/final_adversarial.json](../fixtures/final_adversarial.json), [docs/SELLER_KEY_SECURITY.md](../docs/SELLER_KEY_SECURITY.md)

## User friendliness: 87/100

Plain-language roles, recovery, mobile layouts and accessibility checks support a usable testnet flow.

Deduction: Physical WhatsApp handoff and target-user comprehension are not freshly verified. Vendor feedback identifies rider education as necessary.

Evidence: [fixtures/a11y_report.json](../fixtures/a11y_report.json), [fixtures/buyer_rider_browser_live.json](../fixtures/buyer_rider_browser_live.json), [docs/OUTSIDE_TESTERS.md](../docs/OUTSIDE_TESTERS.md)

## Market viability: 70/100

A specific Lagos gadget-shop segment, two reported vendor walkthroughs, acquisition plan and explicit unit economics exist.

Deduction: Walkthrough notes are team-reported, not independently authenticated research. No paid orders, retention, fee acceptance or signed commitments. Revenue assumptions are modest and support/compliance costs unvalidated.

Evidence: [docs/OUTSIDE_TESTERS.md](../docs/OUTSIDE_TESTERS.md), [docs/GTM.md](../docs/GTM.md), [fixtures/unit_economics.json](../fixtures/unit_economics.json)

## Documentation quality: 88/100

Concise README, claims gate, API specification, threats and individual acceptance ledger provide substantial reproducibility.

Deduction: Some older documents remain stale, including the quest response test count. Remote publication/fresh remote clone and judge access are not established. The completion ledger still includes partial requirements.

Evidence: [README.md](../README.md), [fixtures/claims_gate_adversarial.json](../fixtures/claims_gate_adversarial.json), [fixtures/clean_checkout.json](../fixtures/clean_checkout.json), [docs/COMPLETION_MATRIX.md](../docs/COMPLETION_MATRIX.md)

## Practical usefulness: 82/100

Payment links, rider authorization, seller order book, CSV/receipts and recovery implement a concrete commerce workflow.

Deduction: Only testnet commerce is established. No fiat off-ramp or physical doorstep pilot. Inspection, code-sharing behavior and disputes can defeat the intended real-world benefit.

Evidence: [fixtures/seller_book_browser.json](../fixtures/seller_book_browser.json), [fixtures/buyer_rider_browser_live.json](../fixtures/buyer_rider_browser_live.json), [docs/DISPUTES.md](../docs/DISPUTES.md)

## Potential for further development: 93/100

The funded forwarding experiment, durable webhooks, merchant API and measured capacity give credible next steps.

Deduction: Mainnet asset liquidity, regulated partners, independent merchant configuration and sustained operations remain dependencies or future work.

Evidence: [fixtures/spike_v011_funded.json](../fixtures/spike_v011_funded.json), [docs/API.md](../docs/API.md), [docs/CAPACITY.md](../docs/CAPACITY.md)

## What could prevent a win

The strongest competing entry could pair a simpler onboarding flow with measured repeat use by its target audience. Carly has deeper failure evidence than its commercial validation. A long own-wallet setup, custody explanation, rider connectivity or code-sharing error can dominate a judge’s first impression. Passing automated tests does not establish product-market fit.

## Highest-value next evidence

1. Record independently attributable vendor/rider pilot sessions, including rejected parcels, assisted steps, second orders and fee acceptance. Obtain consent before publishing identities or quotes.
2. Measure fresh wallet completion and abandonment across multiple trials/devices; preserve failures and report distributions.
3. Verify physical WhatsApp handoff and comprehension of dispatch-loss, custody and inspection terms.
4. Reconcile remaining stale submission copy, publish the verified source, test a remote clone and confirm judge access.
5. Obtain external security review and qualified regulatory guidance before real-money operations. These are readiness checks, not claims that the hackathon requires mainnet.

Deployment readiness: the testnet frontend and backend are deployed and the recorded live acceptance checks pass. Commercial/mainnet readiness is not established.
