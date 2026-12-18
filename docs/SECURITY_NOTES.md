# Security & Dependency Hygiene Notes (`docs/SECURITY_NOTES.md`)

Recorded on `2026-12-18` after installing ESLint (`devDependency` only) and auditing production dependencies.

## 1. Static Analysis (`npm run lint`)

`npm run lint` runs ESLint (`eslint.config.mjs`, `@eslint/js` recommended rules with explicit Node/browser globals) across `server/**/*.mjs`, `packages/**/*.mjs`, and `web/main.js` to catch `no-undef`, `no-unused-vars`, and syntax/logic errors, in addition to `node --check` on core test scripts.

## 2. Production Dependency Audit (`npm audit --omit=dev`)

Command run: `npm audit --omit=dev`

Result: **6 vulnerabilities (3 low, 3 high)**, all transitive inside `@ckb-ccc/core@^1.25.0`:

| Transitive Package | Advisory | Severity | Dependency Chain | Exposure in Carly |
| :--- | :--- | :--- | :--- | :--- |
| `elliptic` | [GHSA-848j-6mx2-7j84](https://github.com/advisories/GHSA-848j-6mx2-7j84) | Low | `@ckb-ccc/core` -> `@joyid/ckb` -> `@nervosnetwork/ckb-sdk-utils` -> `elliptic` | Carly does not use `@joyid/ckb` or `elliptic` for signing; seller P-256 identity uses native WebCrypto/Node `crypto`, and Fiber uses `fnn` Rust/WASM. |
| `ws` (`8.0.0 - 8.22.2`) | [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) | High | `@ckb-ccc/core` -> `ethers` -> `ws` | Carly does not expose an `ethers` WebSocket server; CKB RPC calls use HTTP JSON-RPC (`ClientPublicTestnet`). `npm audit fix --force` would downgrade `@ckb-ccc/core` to `0.0.4` (breaking). Track upstream `@ckb-ccc/core` release bumping `ethers`/`ws`. |

## 3. Runtime Dependencies Policy

No new runtime dependencies were added in Phase 1. `eslint` is installed under `devDependencies` only.
