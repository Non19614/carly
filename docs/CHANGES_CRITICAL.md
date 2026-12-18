# Critical path changes

## Review on 2026-12-18

I corrected the seller form's use of the shared deposit computation. It read nonexistent `depositAmount` and `goodsAmount` properties instead of `depositDisplay` and `goodsDisplay`. A positive dispatch cost consequently displayed undefined values and omitted the deposit hash when creating the order. The fix restores browser generation of the deposit secret and its hash before order creation. It does not change the server's deposit policy or existing order amounts.

The real browser regression creates an order with a positive dispatch cost and rejects undefined or NaN copy. The independent-wallet E2E suite passed all six scenarios, including dispatch and settlement on real fnn. Evidence is in `fixtures/phase2_independent_e2e.json`.

I changed payout transaction submission. The service signs first, persists the signed transaction and its hash, then calls the client broadcast method. Recovery queries that hash or rebroadcasts exactly those bytes. An ambiguous broadcast stays REQUESTED instead of being marked retryable with a newly built transaction. Legacy interrupted records without a preparation marker also stay reserved for operator reconciliation.

The real-node test is `node scripts/payout-crash-real.mjs`. Its fixture `fixtures/payout_crash_real.json` records a real local fnn settlement, SIGKILL after CKB Testnet broadcast, restart with the original hash, one payout record and an idempotent repeated withdrawal. The observed transaction is `0x339e03844aad96548dcf98e8fd6ebdfde480a011b3df8d702a79199d24d4f001`.

I also made cached handover synchronization share in-flight RPC work. The failure matrix rerun proves valid settle, wrong-code rejection inside fnn, cancellation and deposit forfeiture still work on real local nodes. Stable lock timestamps and recovered cancellation events correct expiry reconciliation without changing settle/cancel RPC arguments. The isolated v0.11 experiment uses separate keys, ports and directories and has no access to production node stores.

Inherited critical-path changes require a separate history review. This file does not certify their real-node evidence.

## Reconciliation and event durability

The expiry sweeper now cancels lingering Received holds after the immutable lock deadline plus the fnn reserve. It records intent before cancellation, reconciles Paid races, and finishes pending deposit refunds after restart. Cancellation is single-flight and terminal retries do not duplicate events. `fixtures/sweeper_real.json` records 28 real overdue testnet holds cancelled without opening their pages and no duplicate events after restart. `scripts/phase2-lifecycle.test.mjs` covers the paid race and fake-clock deadlines. Missing invoices remain unresolved and increment the reconciliation error count; absence is not proof of refund.

A deterministic SIGKILL after the settled orders projection but before the event projection reproduced a lost event (`fixtures/persistence_crash_red.json`). Orders and events now commit together in an atomic, fsynced authoritative `state.json` before compatibility projections. Corrupt snapshots fail closed. `scripts/persistence-crash.test.mjs` verifies recovery and corruption behavior. Backups and restores must include `state.json`; a single writer per data directory is required.

The eligibility endpoint rejects delivery secrets before settlement. The rider UI reconciles an already Paid hold after a lost response and authorizes handover without submitting settlement again. `fixtures/buyer_rider_browser.json` records real Chrome and fnn success. Buyer mode is persisted at payment time so demo payments cannot later appear as external-wallet reputation. No settle_invoice preimage derivation or expiry safety cap was weakened.
