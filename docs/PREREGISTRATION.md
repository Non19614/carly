# Pre-Registered Evaluation Protocol (Carly GO/NO-GO)

- **Pre-registered at:** 2026-12-15T11:27:00Z (prior to executing Pillars 1–4)
- **Network:** CKB Testnet (`Pudge`) ONLY — `https://testnet.ckbapp.dev/`
- **Node Binary:** `fnn v0.10.1 (d9b6bbd 2026-11-14)` (latest stable release)
- **Browser WASM Package:** `@nervosnetwork/fiber-js@0.10.1`
- **Topology:** 3-node testnet mesh (`buyer` -> `hub` -> `seller`), public channels, no direct `buyer <-> seller` channel during multi-hop tests.

## Fixed Pass/Fail Thresholds

| Metric | GO | FIX | NO-GO |
| --- | --- | --- | --- |
| Pillar 3: Hold → Settle with code (n = 30) | ≥ 95% (≥ 29/30) | 80%–<95% (24–28/30) | < 80% (< 24/30) |
| Pillar 3: Hold → Cancel (n = 30) | ≥ 95% (≥ 29/30) | 80%–<95% (24–28/30) | < 80% (< 24/30) |
| Pillar 3: Hold → Expire & Refund (n = 30) | ≥ 95% (≥ 29/30) | 80%–<95% (24–28/30) | < 80% (< 24/30) |
| Pillar 4: Browser WASM payments (n = 50) | ≥ 90% (≥ 45/50) | 80%–<90% (40–44/50) | < 80% (< 40/50) |
| Pillar 2: Safe max delivery window | Covers same-day delivery (≥ 8–12h) | N/A | Shorter than same-day delivery → NO-GO as written (propose alternatives) |

## Fixed Decision Rules
1. Pillars 1 and 3 MUST be GO.
2. If max safe hold expiry < same-day delivery window, design is NO-GO as written; propose alternatives before dropping.
3. If Pillar 4 (browser) is FIX, human reviewer decides whether to accept a hosted-buyer fallback.
4. For any FIX or NO-GO, distinguish **invalid idea** vs **invalid implementation**.
5. Any deviation from this pre-registered protocol MUST be explicitly disclosed in `docs/GONOGO.md`.
