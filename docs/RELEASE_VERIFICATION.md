# Deployed testnet release verification

The Vercel frontend and existing Railway app service were updated on 2026-12-18. The Fiber hub was not redeployed. The app retained its persistent /app/data volume. Railway deployment b9446f4f-ee56-4510-90ab-325818097449 completed successfully.

The Docker build now uses npm ci without an npm install fallback, so a lockfile failure stops deployment rather than silently changing dependencies.

## Executed checks

- Lint, all 40 unit/integration tests, build, claims consistency and runtime dependency audit passed: fixtures/completion_verification.json.
- Live Chrome verified durable seller-key non-extractability, rejected export, reload persistence and signed order creation: fixtures/product_browser_live.json.
- Ten route/viewport combinations passed; Fiber remained unloaded on core routes. Recorded timings are individual observations, not percentile benchmarks.
- Live buyer/rider flow used real CKB testnet payment and settlement. Wrong recovery code was rejected locally, storage-loss recovery worked, offline handover failed closed, and loss of the settlement response recovered with one settlement request and one settlement event: fixtures/buyer_rider_browser_live.json.
- Post-deployment health showed the new process start, online Fiber hub and zero stale locked product and benchmark orders: fixtures/live_release_health.json. This is a point-in-time observation, not a long-duration availability guarantee.

## Remaining boundaries

Remote publication/fresh remote clone is not verified; isolated working-source installation passed. The full original completion assignment still requires final rubric reassessment and report reconciliation, physical-device WhatsApp checks and human commercial validation. The successful native v0.11 experiment remains isolated; production remains v0.10.1. No mainnet deployment or real funds were used.

## Reproduce browser checks

Set CARLY_WEB_URL=https://carly-five.vercel.app and a separate CARLY_BROWSER_OUT path, then run node scripts/product-browser-check.mjs or node scripts/buyer-rider-browser.mjs. These checks create testnet orders; the rider suite settles its benchmark order. Keep the historical fixtures separately.
