# Carly video audit · V0

Reviewed working tree at 633d2cb. No recording, synthesis, transaction or submission. Preview by opening this Markdown file. No media runtime yet.

## Editorial decisions for approval

- Open with a labelled dramatization. Show the homepage by 12 seconds. Match web/styles.css with warm paper #faf8f4, ink #182028, red stamp #b91c1c, system sans and monospaced amounts. Use docs/screenshots for framing only. Never show a reusable release secret, QR, token or private URL.
- Scenes 3–5 should follow one Sneakers order. Enter 100 test CKB in Order amount and 10 in Your dispatch cost. The total includes the deposit, leaving 90 for goods. Show the WhatsApp share preview without sending. Use a warmed independent browser wallet, disclose setup cuts, and show commitment, dispatch, inspection, release, Fiber confirmation and withdrawal separately. The seller receives the deposit at dispatch. Say “Your goods payment waits until you approve delivery.” Keep the original tagline as branding.
- Keep “CKB Testnet · Test assets have no monetary value” visible. Use “Live” only for fresh live sequences. Label replay, prior evidence and staged delivery explicitly. Seller proceeds stay on Carly Hub until withdrawal. The external L1 transfer uses a separate prefunded testnet wallet. Direct seller settlement is unavailable.
- Scene 6 should distinguish cancelled goods from a confirmed balance return. Show actual before and after balances for a refund claim. A blocked handover alone proves no refund. Never imply instantaneous expiry. After dispatch the seller keeps the deposit.
- Scene 7 should distinguish Fiber enforcing the secret and timeout from Carly checking handover. CKB anchors records, not physical delivery. Use two groups of three metrics. Reserve at least 78 seconds of a 120-second edit for UI, architecture and evidence.
- Scene 8 should introduce a separate test TUSD example. Total 50 = goods 45 + dispatch 5. Fee 45 × 0.005 = 0.225. Seller receives 49.775 including dispatch. Zero fee on deposits and cancelled or expired goods. Present Lagos as a planned pilot and mainnet and naira withdrawal as future work. No verified adoption. Public GitHub URL returned 404 anonymously. Confirm judge access before including it.

## Verification record

Public homepage and /api/stats returned HTTP 200. Carly title matched. Stats indicated ckb-testnet, Fiber 0.10.1, 24 orders, 9 settled, 4 cancelled and 0 expired. These are service counters, not customers. No fresh transactions or independent chain verification in V0.

| Claim | Evidence and scope |
|---|---|
| 300/300 | fixtures/railway_public_hub_300.json, 150 settles and 150 cancellations, separate from local harness |
| 30/30 | fixtures/pillar3/one_hop_capped_expire_30.json, one-hop capped refunds, host sleep affected timing |
| 6/6 | fixtures/phase2_independent_e2e.json, A–E browser WASM, F independent local fnn for TUSD. All passed without fallback. B goods cancelled, D expired handover denied. Never describe all six as browser TUSD. |
| 14/14 | npm test rerun passed locally |
| 10/10 | fixtures/payout_attack_pass.json, withdrawal checks |
| 5 reports | README.md and docs/GITHUB_ISSUES.md reference nervosnetwork/fiber #1872–1876. Repository attribution only, no claim of fixes. |
| TUSD payout | fixtures/railway_public_tusd_payout_live.json records committed payout. web/main.js routes TUSD demo through hosted buyer. Exclude that path from primary proof. |

## Production readiness

260 written words across scenes (30, 17, 30, 32, 40, 34, 35, 42). At 145–155 wpm expect roughly 101–108 seconds before pauses and spelling out letters. Allow deliberate holds for verification and the closing card. Measure after audition. Target 120 seconds, internal ceiling 130 seconds subject to organizer rules.

Playwright and Chromium available. FFmpeg supports H.264 and AAC, ffprobe available. No subtitles filter detected, so composite timed captions in browser frames and export matching SRT. Plan 1920 × 1080 at 30 fps. No ElevenLabs key detected in shell or project .env.local under standard names. Voice access, credits, music rights and capture quality remain untested.

[CKBoost campaign](https://ckboost.netlify.app/campaign/0x279c0e333974713deec12ddb210bb787ae07ae54b884cbc141d26fe9f03ca450) and [organizer announcement](https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371) require a functional video demo. No runtime cap found in published instructions. CKBoost requests external links and permits private code with judge access.
