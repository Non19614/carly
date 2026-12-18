# Judge verification guide

Current scoring and deductions: [deployed-release reassessment](REASSESSMENT.md). Live release evidence: [release verification](RELEASE_VERIFICATION.md).

I separate historical results, current local verification and live deployment evidence. The [completion matrix](COMPLETION_MATRIX.md) gives the detailed acceptance ledger.

| Criterion | Evidence and quick verification | Remaining limitation |
| --- | --- | --- |
| Functional completeness | Run the [failure matrix](../scripts/e2e-failure-matrix.mjs) and inspect [buyer/rider browser results](../fixtures/buyer_rider_browser.json). | A local own-browser fresh-channel trial passed; fresh setup remains slow and funding-sensitive. |
| User flow and experience | Inspect the [controlled comparison](../fixtures/browser_before_after.json), screenshots and [buyer/rider interaction counts](../fixtures/buyer_rider_browser.json). | Live route checks pass after deployment; comparative timings remain controlled local observations. |
| Fiber and CKB relevance | Inspect [funded trampoline results](../fixtures/spike_v011_funded.json), [expiry results](../fixtures/pillar3/one_hop_capped_expire_30.json) and run the live self-test. | The direct-settlement experiment uses native nodes. Production remains on the existing protocol release. |
| Technical soundness | Run `npm test`. Inspect [payout crash recovery](../fixtures/payout_crash_real.json), [seller key tests](../scripts/seller-key.test.mjs), [XSS regression](../fixtures/browser_xss.json) and [cold-cache concurrency test](../scripts/phase1-adversarial.test.mjs). | Same-origin malicious script can still request signatures. Legacy ambiguous payouts require operator reconciliation. |
| User friendliness | Inspect the [copy deck](COPY_DECK.md), [mobile accessibility report](../fixtures/a11y_report.json) and real browser recovery flow. | Physical-device WhatsApp handoff and comprehension testing need human participants. |
| Market viability | Rerun [unit economics](../scripts/unit-economics.mjs). Read [commercial assumptions and pilot criteria](GTM.md). | Fee acceptance and real-money merchant retention remain unverified. |
| Documentation | Check [facts](../facts.json), run `npm run check-claims`, inspect [architecture](ARCHITECTURE.md) and the acceptance ledger. | Completion status must follow executable evidence. |
| Practical usefulness | Open a seller profile, filter the order book, export CSV and inspect a receipt. Follow [API instructions](API.md). | Fiat conversion and mainnet commerce are not built. |
| Further-development potential | Inspect [funded native-node settlement](../fixtures/spike_v011_funded.json), [webhook restart tests](../scripts/webhook-outbox.test.mjs) and [capacity model](CAPACITY.md). | Hosted seller tenants and independent merchant configuration remain outside the current product. |

I do not assign a winning score to unverified features or commercial assumptions. The final reassessment must link evidence for each score and include remaining operational weaknesses.
