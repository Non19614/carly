# UX & Performance Baseline (`docs/UX_BASELINE.md`)

Recorded on **2026-12-18** at commit `4a0c1fb` via [`scripts/baseline.mjs`](../scripts/baseline.mjs) → [`fixtures/baseline_2026-12-18.json`](../fixtures/baseline_2026-12-18.json).

## 1. Build & Cold-Load Performance (Mobile 375px, Slow 4G: 1.6 Mbps / 150 ms RTT)

| Metric | Baseline (`4a0c1fb`) | Notes |
| :--- | :---: | :--- |
| **Total JS bundle (raw)** | `16,943.15 KB` (`1` chunk) | `@nervosnetwork/fiber-js` WASM inlined into main entry |
| **Total JS bundle (gzip)** | `7,416.89 KB` | Every route downloads 7.4 MB gzip even without own-wallet WASM |
| **Mobile `#/` cold load (Slow 4G)** | **`40,877 ms` (40.9 s)** | FCP `2,863 ms`, 1 JS request |
| **Stale `LOCKED` orders on live `/api/stats`** | **`5`** | Past `lockedAt + deliveryWindowMs + 4h` without a background sweeper |
| **Automated tests (`npm test`)** | `20/20` pass | `lint` is `node --check` only (no ESLint) |
| **Horizontal overflow (`375px` & `1440px`)** | `0` across `/`, `#/create`, `#/verify` | Verified via Playwright |

## 2. Baseline Tap / Step Counts (Manual Flow Audit)

| Flow | Taps / Steps | Breakdown |
| :--- | :---: | :--- |
| **Seller create link (`#/create`)** | **4 steps** | Open `#/create` → fill/accept defaults → tap **Create Pay-Safely link** → tap **Copy buyer link** (or WhatsApp share) |
| **Buyer lock — hosted demo path (`#/pay/:id`)** | **2 taps** | Open link → tap **Lock X test CKB** (optional consent bar dismissal adds 1 tap) |
| **Buyer lock — own WASM node path (`#/pay/:id`)** | **4 steps (historical wait claim unverified)** | Open link → tap **Own browser wallet** tab → tap **Continue with Passkey** → wait for 4-block channel open → tap **Lock X test CKB (Own wallet)** |
| **Seller/rider handover + settle (`#/seller/:id`)** | **3 steps** | Open seller/rider slip → scan QR or paste `CARLY-...` code → tap **Confirm payment & authorize handover** |
| **Buyer refuse wrong item** | **1–2 steps** | Keep code private & return parcel to rider (0 taps on buyer phone; seller taps **Void slip & refund** or wait for expiry) |

## 3. Baseline Screenshots (`375px` Mobile & `1440px` Desktop)

- Mobile 375px: [`mobile-375-home.png`](screenshots/baseline/mobile-375-home.png) · [`mobile-375-create.png`](screenshots/baseline/mobile-375-create.png) · [`mobile-375-verify.png`](screenshots/baseline/mobile-375-verify.png)
- Desktop 1440px: [`desktop-1440-home.png`](screenshots/baseline/desktop-1440-home.png) · [`desktop-1440-create.png`](screenshots/baseline/desktop-1440-create.png) · [`desktop-1440-verify.png`](screenshots/baseline/desktop-1440-verify.png)

The historical tap table counts opening the link as a step. Current automated measurements count interactions after link navigation. See [BEFORE_AFTER.md](BEFORE_AFTER.md) and the buyer/rider fixture for that definition. The inherited 96-second estimate has no stage-level evidence and is not a verified baseline.
