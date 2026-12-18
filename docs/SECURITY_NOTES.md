# Security & Dependency Hygiene Notes (`docs/SECURITY_NOTES.md`)

Recorded on `2026-12-18` after installing ESLint (`devDependency` only) and auditing production dependencies.

## 1. Static Analysis (`npm run lint`)

`npm run lint` runs ESLint (`eslint.config.mjs`, `@eslint/js` recommended rules with explicit Node/browser globals) across `server/**/*.mjs`, `packages/**/*.mjs`, and `web/main.js` to catch `no-undef`, `no-unused-vars`, and syntax/logic errors, in addition to `node --check` on core test scripts.

## 2. Production Dependency Audit (`npm audit --omit=dev`)

Command run: `npm audit --omit=dev`

The refreshed audit initially reported six affected packages, including a high-severity `ws` advisory inherited through `ethers`. I applied an override to the existing `ws` dependency within its compatible major version. The installed tree now resolves `ws` to the patched release, and the refreshed audit reports no high or critical advisories.

Four low-severity affected packages remain in the CCC → JoyID → CKB SDK → elliptic chain. The advisory is [GHSA-848j-6mx2-7j84](https://github.com/advisories/GHSA-848j-6mx2-7j84). npm's proposed automatic fix downgrades CCC across a major API boundary. Carly uses WebCrypto for seller identity and the native/WASM Fiber implementation for hold payments. Replacing CCC requires a separate compatibility investigation.

The override adds no runtime package. `@eslint/js` is a development dependency used to load the official recommended rule set. The package lock records the exact resolved versions.

## 3. Runtime Dependencies Policy

No new runtime dependencies were added in Phase 1. `eslint` is installed under `devDependencies` only.

## Current adversarial evidence

The original build executes hostile seller text on its seller and public verification screens. The current renderers escape untrusted text while preserving raw protocol data for hash-chain verification. `fixtures/browser_xss_red.json` records the failing baseline and `fixtures/browser_xss.json` the passing current browser checks. CSV exports also prefix formula-like item names so spreadsheet software does not interpret merchant text as formulas.

Non-extractable seller-key enrollment and recovery are described in [SELLER_KEY_SECURITY.md](SELLER_KEY_SECURITY.md). The real payout crash test is recorded in `fixtures/payout_crash_real.json`. Legacy interrupted payouts with an unknown broadcast outcome stay reserved for operator reconciliation.
