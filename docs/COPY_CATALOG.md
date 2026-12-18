# Complete source copy inventory

I inventory every string literal and template expression before and after the implementation. This includes internal identifiers and technical disclosures as well as visible copy. Dynamic values remain expressions. The reviewed payment messages are summarized in [COPY_DECK.md](COPY_DECK.md).

Run `node scripts/copy-catalog.mjs` to regenerate this document and `fixtures/copy_catalog.json`.

## module

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 1
"@nervosnetwork/fiber-js"
line 2
"yaml"
line 4
"@ckb-ccc/core"
```

### After

```text
line 1
"../packages/escrow-core/seller-key.mjs"
line 3
"../packages/escrow-core/shared.mjs"
line 142
"__carlyWalletMeasurements"
line 301
"carly_seller_keys"
line 302
"keys"
line 303
"default_p256"
```

## detectBrowserClass

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## getTesterConsent

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## getTesterSessionId

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## logTesterEvent

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## renderOutsideTestersCard

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## notifyColdStartUi

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## bytesToHex

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## hexToBytes

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## encodeBase32Grouped

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## sha256Bytes

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## waShareUrl

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## formatAssetAmount

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## computeCodeHashBrowser

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 255
`carly-v2:${orderId}:${cleaned}`
```

## getOrCreateOrderSecret

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 284
`carly-v2:${orderId}:${cleaned}`
```

## api

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## getLocalOrders

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## saveLocalOrder

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## getSellerToken

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## getBuyerToken

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## saveBuyerToken

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## exportEncryptedSecretBackup

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## importEncryptedSecretBackup

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## renderOrderStepTracker

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## renderFiberProofDrawer

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## renderCountersCard

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## refreshHealth

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## getOrCreateBrowserKeys

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## bootBrowserWasmNode

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 751
"wasm-import-start"
line 753
"wasm-import-complete"
line 755
"direct-testnet-rpc"
line 755
"https://testnet.ckbapp.dev/"
line 764
"key-generation-start"
line 766
"key-generation-complete"
line 768
"wasm-boot-complete"
```

## mapChannelStateForUi

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 640
"Confirming on network (4 blocks, ~1–2 min)..."
line 640
"fnn state: AwaitingChannelReady (waiting 4 L1 blocks)"
```

### After

```text
line 813
"Waiting for network confirmation..."
line 813
"fnn state: AwaitingChannelReady"
```

## runPasskeyAndPreopenChannel

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 729
"Claiming free test funds (~15–25s)..."
line 766
`Step 2/3: Funded ${(Number(bal) / 1e8).toFixed(0)} CKB! Opening 500 CKB channel to Hub (waiting 4 CKB testnet blocks)...`
line 797
"Own wallet ready! Future visits open in ~2 seconds."
```

### After

```text
line 835
"user-setup-start"
line 903
"Claiming free test funds..."
line 920
"faucet-request"
line 922
"faucet-response"
line 939
"funds-detected"
line 944
`Step 2/3: Funded ${(Number(bal) / 1e8).toFixed(0)} CKB! Opening 500 CKB channel to Hub (waiting for CKB testnet confirmation)...`
line 948
"channel-open-request"
line 973
"channel-ready"
line 977
"Own wallet ready. This device can reuse it for later orders."
line 988
"channel-state"
```

## statusPill

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 828
"SETTLED"
line 829
"pill-ok"
line 830
"LOCKED"
line 831
"pill-info"
line 832
"CANCELLED"
line 832
"EXPIRED"
line 833
"pill-danger"
line 834
"pill-warn"
line 835
`<span class="pill ${cls}">${status}</span>`
```

### After

```text
```

## wrapPhoneShell

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## mountHeroParallax

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## renderLandingView

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 930
`
      <section class="hp-stage-hero" aria-label="Carly hero">
        <div class="hp-sky-layer" aria-hidden="true">
          <svg class="hp-cloud-left" viewBox="0 0 150 74" fill="none">
            <path d="M26 56h94c11 0 19-8 19-18 0-9.2-6.8-16.8-15.6-17.9C119.5 9.8 109.6 3 98 3c-10.2 0-19.1 5.5-23.9 13.7C70.7 15 66.9 14 62.8 14 49.7 14 39 24.4 38.6 37.4 30.8 38.6 25 45.3 25 53.3c0 1 .1 1.9.3 2.7H26z" fill="#ffffff" stroke="#182028" stroke-width="2" stroke-linejoin="round"/>
          </svg>
          <svg class="hp-cloud-right" viewBox="0 0 120 56" fill="none">
            <path d="M18 44h78c8.8 0 16-7.2 16-16 0-8.1-6-14.8-13.8-15.8C94.7 5.2 87.3 1 78.8 1c-8.2 0-15.4 4.5-19.2 11.2-2.6-1-5.5-1.6-8.6-1.6-11.2 0-20.3 8.9-20.6 20-7.2 1.2-12.4 7.3-12.4 13.4z" fill="#ffffff" stroke="#182028" stroke-width="1.8" stroke-linejoin="round"/>
          </svg>
          <svg class="hp-bird" viewBox="0 0 72 48" fill="none">
            <path d="M12 28c8-12 20-16 30-10 4-8 12-12 20-10-6 5-9 10-9 15 6 1 11 4 14 8-8 1-16-1-22-4-9 6-22 6-33 1z" fill="#d8b384" stroke="#182028" stroke-width="1.8" stroke-linejoin="round"/>
            <circle cx="52" cy="18" r="1.6" fill="#182028"/>
          </svg>
        </div>

        <div class="hp-hero-center" id="hero-scroll-copy">
          <h1 class="hp-hero-title">Your money waits <span class="head-italic">until your parcel arrives.</span></h1>
          <p class="hp-hero-sub">Pay a seller you've never met. You hold the release code.</p>
          <div class="hp-hero-actions">
            <button class="btn btn-primary" id="btn-try-test-order" type="button">Try a test order</button>
            <a href="#/create" class="quiet-link">Open the app →</a>
          </div>
          <div id="landing-status"></div>
        </div>

        <div class="hp-scene-stage" id="hero-stage" aria-hidden="true">
          <!-- Layer 1: Lekki-Ikoyi cable-stayed bridge & soft Lagos lagoon -->
          <div class="hp-layer hp-layer-skyline" style="--depth: 0.06;">
            <svg viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" fill="none">
              <!-- Soft distant bank -->
              <path d="M0 218 Q 220 184 480 206 T 980 198 T 1200 214 L 1200 320 L 0 320 Z" fill="#ebe5d8" stroke="#cfc7b7" stroke-width="1.4"/>
              <!-- Lekki-Ikoyi bridge pylon & stay cables -->
              <path d="M475 206 L 492 92 L 509 206" stroke="#8a96a3" stroke-width="2.4" stroke-linejoin="round"/>
              <path d="M492 104 L 350 202 M492 118 L 385 204 M492 132 L 420 205 M492 104 L 636 202 M492 118 L 600 204 M492 132 L 564 205" stroke="#b3bcc6" stroke-width="1.2"/>
              <line x1="280" y1="204" x2="720" y2="204" stroke="#8a96a3" stroke-width="2.2"/>
              <!-- Lagoon water -->
              <path d="M0 242 Q 300 228 600 242 T 1200 236 L 1200 320 L 0 320 Z" fill="#dde5ec" stroke="#b6c3cf" stroke-width="1.5"/>
              <path d="M180 264 H 280 M440 274 H 560 M760 260 H 840" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/>
            </svg>
          </div>

          <!-- Layer 2: Warm Lagos curbside & delivery lane -->
          <div class="hp-layer hp-layer-road" style="--depth: 0.16;">
            <svg viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" fill="none">
              <path d="M0 278 Q 340 264 680 276 T 1200 270 L 1200 320 L 0 320 Z" fill="#f0eadf" stroke="#182028" stroke-width="1.6"/>
              <path d="M90 298 H 170 M240 298 H 320 M390 298 H 470 M540 298 H 620 M690 298 H 770" stroke="#c8bfae" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </div>

          <!-- Layer 3: Original Carly hand-drawn helmet & kraft parcel -->
          <div class="hp-layer-parcel">
            <img src="/art/carly-hero.png" alt="Lagos dispatch helmet and kraft parcel with paper waybill" width="228" height="228" />
          </div>

          <!-- Layer 4: Gently swaying foreground reeds / palm fronds -->
          <div class="hp-layer hp-layer-palms" style="--depth: 0.34;">
            <svg class="hp-palms-sway" viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" fill="none">
              <!-- Left fronds -->
              <path d="M24 320 Q 42 220 96 154 M44 320 Q 52 240 16 178 M68 320 Q 92 238 144 198" stroke="#182028" stroke-width="2" stroke-linecap="round"/>
              <path d="M96 154 C 76 164 64 182 58 202 C 78 192 92 176 96 154 Z" fill="#9fb299" stroke="#182028" stroke-width="1.6"/>
              <path d="M144 198 C 120 202 104 214 96 232 C 118 226 134 214 144 198 Z" fill="#b7c6b0" stroke="#182028" stroke-width="1.6"/>
              <!-- Right fronds -->
              <path d="M1174 320 Q 1152 222 1098 158 M1148 320 Q 1138 242 1184 184" stroke="#182028" stroke-width="2" stroke-linecap="round"/>
              <path d="M1098 158 C 1120 168 1132 186 1138 206 C 1118 196 1104 180 1098 158 Z" fill="#9fb299" stroke="#182028" stroke-width="1.6"/>
            </svg>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">The dispatch slip</p>
              <h2>One paper waybill <span class="head-italic">three clear states.</span></h2>
            </div>
            <div class="slip-state-bar" role="tablist" aria-label="Dispatch slip states" style="margin-bottom:0;">
              <button class="slip-state-btn ${isLocked ? "active" : ""}" data-slip-state="LOCKED" type="button">Locked</button>
              <button class="slip-state-btn ${isReleased ? "active" : ""}" data-slip-state="RELEASED" type="button">Released</button>
              <button class="slip-state-btn ${isVoid ? "active" : ""}" data-slip-state="VOID" type="button">Void</button>
            </div>
          </div>

          <div class="hp-slip-showcase">
            <article class="waybill" aria-label="Sample Lagos dispatch slip">
              ${isLocked ? `<div class="waybill-staple" aria-hidden="true"></div>` : ""}
              <div class="waybill-body">
                <div class="waybill-top">
                  <div class="waybill-meta">
                    <strong>CARLY DISPATCH SLIP</strong>
                    WAYBILL #LAG-4092 · SAME-DAY LAGOS
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;">
                    <span class="test-mode-stamp">TEST MODE</span>
                    ${stampHtml}
                  </div>
                </div>

                <p class="waybill-item">Nike Air Force 1 — Size 43</p>
                <p class="waybill-seller">Seller: @lagos_kicks · Ikeja → Lekki Phase 1</p>

                <div class="waybill-amount-row">
                  <span class="waybill-amount-label">${amountLabel}</span>
                  <span class="waybill-amount-val tabular">100 test CKB</span>
                </div>

                <div class="dispatch-box">
                  <span class="dispatch-box-label">Seller's dispatch deposit, refundable until dispatch</span>
                  <span class="dispatch-box-amount tabular">10 test CKB</span>
                </div>
              </div>

              <div class="perforation">
                <span class="perforation-tag">${perfTag}</span>
              </div>

              <div class="waybill-stub ${isLocked ? "" : "stub-detached"}">
                <div class="stub-header">
                  <span>Buyer's delivery code</span>
                  <span>${isLocked ? "Held by buyer" : isReleased ? "Shared" : "Voided"}</span>
                </div>
                <div class="code-box">CARLY-7K9M-2P4X-8Q3N-5V6R</div>
                <p class="muted" style="margin:10px 0 0;font-size:13px;">${stubCaption}</p>
              </div>

              <div class="waybill-foot">
                <span>Paid from a demo wallet. Switch to your own wallet in settings.</span>
                <a href="#/how-it-works">How it works</a>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">The problem</p>
              <h2>Paying a stranger in DMs <span class="head-italic">shouldn't feel like a gamble.</span></h2>
            </div>
            <img src="/art/carly-locked.png" alt="" class="spot-art" width="92" height="92" />
          </div>

          <div class="hp-two-col">
            <div class="hp-prose">
              <p>Every day, shoppers on Instagram and WhatsApp are asked to transfer money up front to accounts they have never met — and sellers lose dispatch fees when cash-on-delivery buyers vanish.</p>
              <p>Carly replaces blind transfers with a locked dispatch slip. Neither the seller nor Carly can move your money until you share your delivery code.</p>
            </div>
            <ul class="hp-questions">
              <li>What if your money stayed locked until you inspected the parcel?</li>
              <li>What if only your private delivery code could release payment?</li>
              <li>What if it worked from a single link in WhatsApp or Instagram?</li>
            </ul>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">How it works</p>
              <h2>Four steps on a dispatch slip <span class="head-italic">no middleman holding your cash.</span></h2>
            </div>
          </div>

          <div class="hp-steps">
            <div class="hp-step-row">
              <span class="hp-step-num">01</span>
              <div>
                <h3 class="hp-step-title">Open the Pay Safely link</h3>
                <p class="hp-step-desc">The seller sends a link in WhatsApp or Instagram DM. No app download and no seed phrase.</p>
              </div>
            </div>
            <div class="hp-step-row">
              <span class="hp-step-num">02</span>
              <div>
                <h3 class="hp-step-title">Lock money on the slip</h3>
                <p class="hp-step-desc">Your device creates a private delivery code. It never leaves your phone until you choose to share it.</p>
              </div>
            </div>
            <div class="hp-step-row">
              <span class="hp-step-num">03</span>
              <div>
                <h3 class="hp-step-title">Inspect your parcel at handover</h3>
                <p class="hp-step-desc">Check what the rider brings. If the parcel never arrives or the order cancels, your money returns automatically.</p>
              </div>
            </div>
            <div class="hp-step-row">
              <span class="hp-step-num">04</span>
              <div>
                <h3 class="hp-step-title">Share the delivery code to release</h3>
                <p class="hp-step-desc">Show the QR code or read the delivery code. Wrong codes are rejected on the spot; only your code unlocks payment.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">Measured on live testnet</p>
              <h2>Proven in the browser <span class="head-italic">not a mockup.</span></h2>
            </div>
          </div>

          <div class="stat-strip">
            <div class="metric-box">
              <div class="metric-val">300/300</div>
              <div class="metric-label">live holds settled or cancelled on the public hub</div>
            </div>
            <div class="metric-box">
              <div class="metric-val">&lt; 100 ms</div>
              <div class="metric-label">instant refund when an order cancels before handover (28 ms median)</div>
            </div>
            <div class="metric-box">
              <div class="metric-val">100%</div>
              <div class="metric-label">wrong delivery codes rejected on the spot; money stays locked</div>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:24px;margin-top:8px;">
            <a href="#/verify" class="quiet-link">Inspect public verification log →</a>
            <a href="#/benchmarks" class="quiet-link">View reliability benchmarks →</a>
            <a href="#/how-it-works" class="quiet-link">Judges: protocol &amp; wallet guide →</a>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">Simple pricing</p>
              <h2>We only earn <span class="head-italic">when your parcel is delivered.</span></h2>
            </div>
          </div>

          <div class="stat-strip">
            <div class="metric-box">
              <div class="metric-val">0%</div>
              <div class="metric-label">fee on cancelled or expired orders — full refund with zero platform charge</div>
            </div>
            <div class="metric-box">
              <div class="metric-val">0.5%</div>
              <div class="metric-label">fee on settled goods only, paid by the seller (0% on dispatch deposits; live on testnet)</div>
            </div>
            <div class="metric-box">
              <div class="metric-val">Direct L1</div>
              <div class="metric-label">sellers withdraw settled test CKB or test TUSD straight to their own wallet</div>
            </div>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-outro">
            <h2>Try a live test order <span class="head-italic">in ten seconds.</span></h2>
            <p>Lock a test slip, try a wrong code on the seller screen, then release with your real delivery code.</p>
            <div style="display:flex;justify-content:center;gap:14px;flex-wrap:wrap;">
              <button class="btn btn-primary" id="btn-try-test-order-bottom" type="button">Try a test order</button>
              <a href="#/create" class="btn">Create a seller link</a>
            </div>
          </div>
        </div>
      </section>
    `
line 1234
`<div class="banner banner-danger">${err.message}</div>`
```

### After

```text
line 1111
`
      <section class="hp-stage-hero" aria-label="Carly hero">
        <div class="hp-sky-layer" aria-hidden="true">
          <svg class="hp-cloud-left" viewBox="0 0 150 74" fill="none">
            <path d="M26 56h94c11 0 19-8 19-18 0-9.2-6.8-16.8-15.6-17.9C119.5 9.8 109.6 3 98 3c-10.2 0-19.1 5.5-23.9 13.7C70.7 15 66.9 14 62.8 14 49.7 14 39 24.4 38.6 37.4 30.8 38.6 25 45.3 25 53.3c0 1 .1 1.9.3 2.7H26z" fill="#ffffff" stroke="#182028" stroke-width="2" stroke-linejoin="round"/>
          </svg>
          <svg class="hp-cloud-right" viewBox="0 0 120 56" fill="none">
            <path d="M18 44h78c8.8 0 16-7.2 16-16 0-8.1-6-14.8-13.8-15.8C94.7 5.2 87.3 1 78.8 1c-8.2 0-15.4 4.5-19.2 11.2-2.6-1-5.5-1.6-8.6-1.6-11.2 0-20.3 8.9-20.6 20-7.2 1.2-12.4 7.3-12.4 13.4z" fill="#ffffff" stroke="#182028" stroke-width="1.8" stroke-linejoin="round"/>
          </svg>
          <svg class="hp-bird" viewBox="0 0 72 48" fill="none">
            <path d="M12 28c8-12 20-16 30-10 4-8 12-12 20-10-6 5-9 10-9 15 6 1 11 4 14 8-8 1-16-1-22-4-9 6-22 6-33 1z" fill="#d8b384" stroke="#182028" stroke-width="1.8" stroke-linejoin="round"/>
            <circle cx="52" cy="18" r="1.6" fill="#182028"/>
          </svg>
        </div>

        <div class="hp-hero-center" id="hero-scroll-copy">
          <h1 class="hp-hero-title">Your money waits <span class="head-italic">until your parcel arrives.</span></h1>
          <p class="hp-hero-sub">Pay a seller you've never met. You hold the release code.</p>
          <div class="hp-hero-actions">
            <button class="btn btn-primary" id="btn-try-test-order" type="button">Try a test order</button>
            <a href="#/create" class="quiet-link">Open the app →</a>
          </div>
          <div id="landing-status"></div>
        </div>

        <div class="hp-scene-stage" id="hero-stage" aria-hidden="true">
          <!-- Layer 1: Lekki-Ikoyi cable-stayed bridge & soft Lagos lagoon -->
          <div class="hp-layer hp-layer-skyline" style="--depth: 0.06;">
            <svg viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" fill="none">
              <!-- Soft distant bank -->
              <path d="M0 218 Q 220 184 480 206 T 980 198 T 1200 214 L 1200 320 L 0 320 Z" fill="#ebe5d8" stroke="#cfc7b7" stroke-width="1.4"/>
              <!-- Lekki-Ikoyi bridge pylon & stay cables -->
              <path d="M475 206 L 492 92 L 509 206" stroke="#8a96a3" stroke-width="2.4" stroke-linejoin="round"/>
              <path d="M492 104 L 350 202 M492 118 L 385 204 M492 132 L 420 205 M492 104 L 636 202 M492 118 L 600 204 M492 132 L 564 205" stroke="#b3bcc6" stroke-width="1.2"/>
              <line x1="280" y1="204" x2="720" y2="204" stroke="#8a96a3" stroke-width="2.2"/>
              <!-- Lagoon water -->
              <path d="M0 242 Q 300 228 600 242 T 1200 236 L 1200 320 L 0 320 Z" fill="#dde5ec" stroke="#b6c3cf" stroke-width="1.5"/>
              <path d="M180 264 H 280 M440 274 H 560 M760 260 H 840" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/>
            </svg>
          </div>

          <!-- Layer 2: Warm Lagos curbside & delivery lane -->
          <div class="hp-layer hp-layer-road" style="--depth: 0.16;">
            <svg viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" fill="none">
              <path d="M0 278 Q 340 264 680 276 T 1200 270 L 1200 320 L 0 320 Z" fill="#f0eadf" stroke="#182028" stroke-width="1.6"/>
              <path d="M90 298 H 170 M240 298 H 320 M390 298 H 470 M540 298 H 620 M690 298 H 770" stroke="#c8bfae" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </div>

          <!-- Layer 3: Original Carly hand-drawn helmet & kraft parcel -->
          <div class="hp-layer-parcel">
            <img src="/art/carly-hero.png" alt="Lagos dispatch helmet and kraft parcel with paper waybill" width="228" height="228" />
          </div>

          <!-- Layer 4: Gently swaying foreground reeds / palm fronds -->
          <div class="hp-layer hp-layer-palms" style="--depth: 0.34;">
            <svg class="hp-palms-sway" viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" fill="none">
              <!-- Left fronds -->
              <path d="M24 320 Q 42 220 96 154 M44 320 Q 52 240 16 178 M68 320 Q 92 238 144 198" stroke="#182028" stroke-width="2" stroke-linecap="round"/>
              <path d="M96 154 C 76 164 64 182 58 202 C 78 192 92 176 96 154 Z" fill="#9fb299" stroke="#182028" stroke-width="1.6"/>
              <path d="M144 198 C 120 202 104 214 96 232 C 118 226 134 214 144 198 Z" fill="#b7c6b0" stroke="#182028" stroke-width="1.6"/>
              <!-- Right fronds -->
              <path d="M1174 320 Q 1152 222 1098 158 M1148 320 Q 1138 242 1184 184" stroke="#182028" stroke-width="2" stroke-linecap="round"/>
              <path d="M1098 158 C 1120 168 1132 186 1138 206 C 1118 196 1104 180 1098 158 Z" fill="#9fb299" stroke="#182028" stroke-width="1.6"/>
            </svg>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">The dispatch slip</p>
              <h2>One paper waybill <span class="head-italic">three clear states.</span></h2>
            </div>
            <div class="slip-state-bar" role="group" aria-label="Dispatch slip states" style="margin-bottom:0;">
              <button class="slip-state-btn ${isLocked ? "active" : ""}" data-slip-state="LOCKED" type="button">Locked</button>
              <button class="slip-state-btn ${isReleased ? "active" : ""}" data-slip-state="RELEASED" type="button">Released</button>
              <button class="slip-state-btn ${isVoid ? "active" : ""}" data-slip-state="VOID" type="button">Void</button>
            </div>
          </div>

          <div class="hp-slip-showcase">
            <article class="waybill" aria-label="Sample Lagos dispatch slip">
              ${isLocked ? `<div class="waybill-staple" aria-hidden="true"></div>` : ""}
              <div class="waybill-body">
                <div class="waybill-top">
                  <div class="waybill-meta">
                    <strong>CARLY DISPATCH SLIP</strong>
                    WAYBILL #LAG-4092 · SAME-DAY LAGOS
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;">
                    <span class="test-mode-stamp">TEST MODE</span>
                    ${stampHtml}
                  </div>
                </div>

                <p class="waybill-item">Nike Air Force 1 — Size 43</p>
                <p class="waybill-seller">Seller: @lagos_kicks · Ikeja → Lekki Phase 1</p>

                <div class="waybill-amount-row">
                  <span class="waybill-amount-label">${amountLabel}</span>
                  <span class="waybill-amount-val tabular">100 test CKB</span>
                </div>

                <div class="dispatch-box">
                  <span class="dispatch-box-label">Seller's dispatch deposit, refundable until dispatch</span>
                  <span class="dispatch-box-amount tabular">10 test CKB</span>
                </div>
              </div>

              <div class="perforation">
                <span class="perforation-tag">${perfTag}</span>
              </div>

              <div class="waybill-stub ${isLocked ? "" : "stub-detached"}">
                <div class="stub-header">
                  <span>Buyer's delivery code</span>
                  <span>${isLocked ? "Held by buyer" : isReleased ? "Shared" : "Voided"}</span>
                </div>
                <div class="code-box">CARLY-7K9M-2P4X-8Q3N-5V6R</div>
                <p class="muted" style="margin:10px 0 0;font-size:13px;">${stubCaption}</p>
              </div>

              <div class="waybill-foot">
                <span>Paid from a demo wallet. Switch to your own wallet in settings.</span>
                <a href="#/how-it-works">How it works</a>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">The problem</p>
              <h2>Paying a stranger in DMs <span class="head-italic">shouldn't feel like a gamble.</span></h2>
            </div>
            <img src="/art/carly-locked.png" alt="" class="spot-art" width="92" height="92" />
          </div>

          <div class="hp-two-col">
            <div class="hp-prose">
              <p>Every day, shoppers on Instagram and WhatsApp are asked to transfer money up front to accounts they have never met — and sellers lose dispatch fees when cash-on-delivery buyers vanish.</p>
              <p>Carly replaces blind transfers with a locked dispatch slip. Neither the seller nor Carly can move your money until you share your delivery code.</p>
            </div>
            <ul class="hp-questions">
              <li>What if your money stayed locked until you inspected the parcel?</li>
              <li>What if only your private delivery code could release payment?</li>
              <li>What if it worked from a single link in WhatsApp or Instagram?</li>
            </ul>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">How it works</p>
              <h2>Four steps on a dispatch slip <span class="head-italic">no middleman holding your cash.</span></h2>
            </div>
          </div>

          <div class="hp-steps">
            <div class="hp-step-row">
              <span class="hp-step-num">01</span>
              <div>
                <h3 class="hp-step-title">Open the Pay Safely link</h3>
                <p class="hp-step-desc">The seller sends a link in WhatsApp or Instagram DM. No app download and no seed phrase.</p>
              </div>
            </div>
            <div class="hp-step-row">
              <span class="hp-step-num">02</span>
              <div>
                <h3 class="hp-step-title">Lock money on the slip</h3>
                <p class="hp-step-desc">Your device creates a private delivery code. It never leaves your phone until you choose to share it.</p>
              </div>
            </div>
            <div class="hp-step-row">
              <span class="hp-step-num">03</span>
              <div>
                <h3 class="hp-step-title">Inspect your parcel at handover</h3>
                <p class="hp-step-desc">Check what the rider brings. If the parcel never arrives or the order cancels, your money returns automatically.</p>
              </div>
            </div>
            <div class="hp-step-row">
              <span class="hp-step-num">04</span>
              <div>
                <h3 class="hp-step-title">Share the delivery code to release</h3>
                <p class="hp-step-desc">Show the QR code or read the delivery code. Wrong codes are rejected on the spot; only your code unlocks payment.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">Measured on live testnet</p>
              <h2>Proven in the browser <span class="head-italic">not a mockup.</span></h2>
            </div>
          </div>

          <div class="stat-strip">
            <div class="metric-box">
              <div class="metric-val">300/300</div>
              <div class="metric-label">live holds settled or cancelled on the public hub</div>
            </div>
            <div class="metric-box">
              <div class="metric-val">&lt; 100 ms</div>
              <div class="metric-label">instant refund when an order cancels before handover (28 ms median)</div>
            </div>
            <div class="metric-box">
              <div class="metric-val">100%</div>
              <div class="metric-label">wrong delivery codes rejected on the spot; money stays locked</div>
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:24px;margin-top:8px;">
            <a href="#/verify" class="quiet-link">Inspect public verification log →</a>
            <a href="#/benchmarks" class="quiet-link">View reliability benchmarks →</a>
            <a href="#/how-it-works" class="quiet-link">Judges: protocol &amp; wallet guide →</a>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-section-head">
            <div>
              <p class="hp-eyebrow">Simple pricing</p>
              <h2>We only earn <span class="head-italic">when your parcel is delivered.</span></h2>
            </div>
          </div>

          <div class="stat-strip">
            <div class="metric-box">
              <div class="metric-val">0%</div>
              <div class="metric-label">fee on cancelled or expired orders — full refund with zero platform charge</div>
            </div>
            <div class="metric-box">
              <div class="metric-val">0.5%</div>
              <div class="metric-label">fee on settled goods only, paid by the seller (0% on dispatch deposits; live on testnet)</div>
            </div>
            <div class="metric-box">
              <div class="metric-val">Direct L1</div>
              <div class="metric-label">sellers withdraw settled test CKB or test TUSD straight to their own wallet</div>
            </div>
          </div>
        </div>
      </section>

      <section class="hp-band hp-band-bordered">
        <div class="hp-inner">
          <div class="hp-outro">
            <h2>Try a live test order <span class="head-italic">in ten seconds.</span></h2>
            <p>Lock a test slip, try a wrong code on the seller screen, then release with your real delivery code.</p>
            <div style="display:flex;justify-content:center;gap:14px;flex-wrap:wrap;">
              <button class="btn btn-primary" id="btn-try-test-order-bottom" type="button">Try a test order</button>
              <a href="#/create" class="btn">Create a seller link</a>
            </div>
          </div>
        </div>
      </section>
    `
line 1415
`<div class="banner banner-danger">${escapeHtml(err.message)}</div>`
```

## renderCreateView

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 1262
`
        <div class="phone-pad" style="padding-top:10px;" id="create-result">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
            <span class="muted" style="font-size:13px;">Pay-Safely Link Ready!</span>
            <span class="test-mode-stamp">TEST MODE</span>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px;">
            <div>
              <p class="tabular" style="margin:0;font-size:36px;font-weight:600;line-height:1.05;letter-spacing:-0.035em;">${formatAssetAmount(order)}</p>
              <p class="muted" style="margin:4px 0 0;font-size:13.5px;">${order.itemName} · ${order.sellerHandle}</p>
            </div>
            <img src="/art/carly-locked.png" alt="" class="spot-art-sm" style="width:68px;height:54px;" />
          </div>

          <div style="background:var(--surface);border-radius:var(--radius-card);padding:6px 16px;margin:18px 0;">
            <div class="kv"><span>Buyer link</span><a href="#/pay/${order.id}" class="mono" style="font-size:12.5px;">#/pay/${order.id.slice(0, 14)}…</a></div>
            <div class="kv"><span>Dispatch deposit (refundable)</span><strong class="tabular">${formatAssetAmount(order, "deposit")}</strong></div>
            <div class="kv"><span>Goods hold (delivery code)</span><strong class="tabular">${formatAssetAmount(order, "goods")}</strong></div>
          </div>

          <div class="btn-row" style="margin-top:0;">
            <a class="btn btn-primary btn-full" href="${waShareUrl(waMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share on WhatsApp</a>
          </div>
          <button class="btn btn-full" id="copy-wa" type="button" style="margin-top:8px;">Copy DM message</button>

          <div class="inline-actions" style="margin-top:10px;">
            <a href="#/pay/${order.id}">Open buyer slip →</a>
            <a href="${sellerFragHref}">Seller view →</a>
            <a href="#/seller">My seller slips</a>
            <button id="btn-create-another" type="button">Create another</button>
          </div>
          <p class="muted" style="margin:12px 0 0;font-size:12px;text-align:center;">
            Testnet CKB has no fiat value. Keep your seller link private — it lets you mark dispatched or cancel.
          </p>
        </div>
      `
line 1311
`
      <div class="phone-pad" style="padding-top:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
          <span class="muted" style="font-size:13px;">New dispatch slip</span>
          <span class="test-mode-stamp">TEST MODE</span>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;">
          <div>
            <h1 style="margin:0;font-size:30px;font-weight:600;line-height:1.1;letter-spacing:-0.03em;">Create a link</h1>
            <p class="muted" style="margin:4px 0 0;font-size:14px;">Share in Instagram or WhatsApp DMs.</p>
          </div>
          <img src="/art/carly-hero.png" alt="" class="spot-art-sm" style="width:76px;height:52px;" />
        </div>

        <form id="create-form">
          <div style="background:var(--surface);border-radius:var(--radius-card);padding:14px 16px 8px;margin-bottom:14px;">
            <div class="grid-2" style="gap:10px;">
              <div class="field" style="margin-bottom:10px;">
                <label>Seller handle</label>
                <input name="sellerHandle" value="@lagos_kicks" required />
              </div>
              <div class="field" style="margin-bottom:10px;">
                <label>Item</label>
                <input name="itemName" value="Air Max 90 — Size 43" required />
              </div>
            </div>
            <div class="grid-2" style="gap:10px;">
              <div class="field" style="margin-bottom:10px;">
                <label>Testnet asset</label>
                <select name="asset" id="create-asset">
                  <option value="CKB" selected>Testnet CKB</option>
                  <option value="TUSD">test TUSD (testnet xUDT)</option>
                </select>
              </div>
              <div class="field" style="margin-bottom:10px;">
                <label>Order amount</label>
                <input name="amountCkb" id="create-amount" type="number" step="0.1" min="1" max="400" value="100" required />
              </div>
            </div>
            <div class="grid-2" style="gap:10px;">
              <div class="field" style="margin-bottom:6px;">
                <label>Your dispatch cost</label>
                <input name="dispatchCost" id="create-dispatch-cost" type="number" step="0.1" min="0" max="400" value="10" required />
              </div>
              <div class="field" style="margin-bottom:6px;">
                <label>Commitment deposit tier</label>
                <select name="depositRatePct" id="create-deposit-rate">
                  <option value="" selected>Default: min(dispatch cost, 20%)</option>
                  <option value="10">10% of order</option>
                  <option value="20">20% of order</option>
                  <option value="35">35% of order (higher protection)</option>
                  <option value="50">50% of order (high-value items)</option>
                </select>
              </div>
            </div>
            <div class="field" style="margin-bottom:6px;">
              <label>Delivery window</label>
              <select name="deliveryWindowMs">
                <option value="${3 * 3600 * 1000}">3 hours · Express</option>
                <option value="${12 * 3600 * 1000}" selected>12 hours · Same-Day</option>
                <option value="${24 * 3600 * 1000}">24 hours · Next-Day</option>
                <option value="${72 * 3600 * 1000}">72 hours · Interstate</option>
                <option value="${168 * 3600 * 1000}">7 days</option>
              </select>
            </div>
            <p class="muted" id="deposit-calc-note" style="margin:2px 0 10px;font-size:12px;">
              Dispatch deposit: <strong>2 test CKB</strong> — defaults to min(dispatch cost, 20% of order), refundable until dispatch.
            </p>
            <div class="field" style="margin-bottom:4px;">
              <label>Optional payout address (CKB testnet <code>ckt1...</code>)</label>
              <input name="payoutAddress" id="create-payout-addr" class="mono" placeholder="Leave blank to withdraw later, or paste ckt1... to auto-forward" />
              <p class="muted" style="margin:4px 0 0;font-size:11.5px;">
                Settled funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong>.
              </p>
            </div>
          </div>

          <button type="submit" class="btn btn-primary btn-full">Create Pay-Safely link</button>
        </form>
        <div id="create-result"></div>

        <div class="inline-actions" style="margin-top:8px;">
          <a href="#/seller">My seller slips (${myOrders.length})</a>
          <a href="#/how-it-works">How it works</a>
        </div>
      </div>
    `
line 1417
`${rateVal}% commitment tier, refundable until dispatch`
line 1418
"min of dispatch cost & 20% default cap, refundable until dispatch"
line 1420
`Dispatch deposit (forfeit if rejected after dispatch): <strong>${dep} ${unit}</strong> (${ruleText}).<br/>Carly fee: <strong>0.5% on settled goods (${fee} ${unit})</strong> · 0% on deposit &amp; cancelled/expired orders · Est. net on delivery: <strong>${net} ${unit}</strong>.`
line 1470
`<div class="banner banner-danger">${err.message}</div>`
```

### After

```text
line 1443
`
        <div class="phone-pad" style="padding-top:10px;" id="create-result">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
            <span class="muted" style="font-size:13px;">Pay-Safely Link Ready!</span>
            <span class="test-mode-stamp">TEST MODE</span>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px;">
            <div>
              <p class="tabular" style="margin:0;font-size:36px;font-weight:600;line-height:1.05;letter-spacing:-0.035em;">${formatAssetAmount(order)}</p>
              <p class="muted" style="margin:4px 0 0;font-size:13.5px;">${escapeHtml(order.itemName)} · ${escapeHtml(order.sellerHandle)}</p>
            </div>
            <img src="/art/carly-locked.png" alt="" class="spot-art-sm" style="width:68px;height:54px;" />
          </div>

          <div style="background:var(--surface);border-radius:var(--radius-card);padding:6px 16px;margin:18px 0;">
            <div class="kv"><span>Buyer link</span><a href="#/pay/${order.id}" class="mono" style="font-size:12.5px;">#/pay/${order.id.slice(0, 14)}…</a></div>
            <div class="kv"><span>Dispatch deposit (refundable)</span><strong class="tabular">${formatAssetAmount(order, "deposit")}</strong></div>
            <div class="kv"><span>Goods hold (delivery code)</span><strong class="tabular">${formatAssetAmount(order, "goods")}</strong></div>
          </div>

          <div class="btn-row" style="margin-top:0;">
            <a class="btn btn-primary btn-full" href="${waShareUrl(waMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share on WhatsApp</a>
          </div>
          <button class="btn btn-full" id="copy-wa" type="button" style="margin-top:8px;">Copy DM message</button>

          <div class="inline-actions" style="margin-top:10px;">
            <a href="#/pay/${order.id}">Open buyer slip →</a>
            <a href="${sellerFragHref}">Seller view →</a>
            <a href="#/seller">My seller slips</a>
            <button id="btn-create-another" type="button">Create another</button>
          </div>
          <p class="muted" style="margin:12px 0 0;font-size:12px;text-align:center;">
            Testnet CKB has no fiat value. Keep your seller link private — it lets you mark dispatched or cancel.
          </p>
        </div>
      `
line 1492
`
      <div class="phone-pad" style="padding-top:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
          <span class="muted" style="font-size:13px;">New dispatch slip</span>
          <span class="test-mode-stamp">TEST MODE</span>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;">
          <div>
            <h1 style="margin:0;font-size:30px;font-weight:600;line-height:1.1;letter-spacing:-0.03em;">Create a link</h1>
            <p class="muted" style="margin:4px 0 0;font-size:14px;">Share in Instagram or WhatsApp DMs.</p>
          </div>
          <img src="/art/carly-hero.png" alt="" class="spot-art-sm" style="width:76px;height:52px;" />
        </div>

        <form id="create-form">
          <div style="background:var(--surface);border-radius:var(--radius-card);padding:14px 16px 8px;margin-bottom:14px;">
            <div class="grid-2" style="gap:10px;">
              <div class="field" style="margin-bottom:10px;">
                <label for="create-seller-handle">Seller handle</label>
                <input id="create-seller-handle" name="sellerHandle" value="@lagos_kicks" required />
              </div>
              <div class="field" style="margin-bottom:10px;">
                <label for="create-item-name">Item</label>
                <input id="create-item-name" name="itemName" value="Air Max 90 — Size 43" required />
              </div>
            </div>
            <div class="grid-2" style="gap:10px;">
              <div class="field" style="margin-bottom:10px;">
                <label for="create-asset">Testnet asset</label>
                <select name="asset" id="create-asset">
                  <option value="CKB" selected>Testnet CKB</option>
                  <option value="TUSD">test TUSD (test dollars)</option>
                </select>
              </div>
              <div class="field" style="margin-bottom:10px;">
                <label for="create-amount">Order amount</label>
                <input name="amountCkb" id="create-amount" type="number" step="0.1" min="1" max="400" value="100" required />
              </div>
            </div>
            <div class="field" style="margin-bottom:10px;" id="ngn-helper-wrap">
              <label for="create-ngn-ref">Optional: enter price in NGN (fills test TUSD automatically)</label>
              <input id="create-ngn-ref" type="number" min="0" step="100" placeholder="e.g., 50000" />
              <p class="muted" id="ngn-ref-note" style="margin:4px 0 0;font-size:11.5px;">Loading illustrative NGN/USD rate...</p>
            </div>
            <div class="grid-2" style="gap:10px;">
              <div class="field" style="margin-bottom:6px;">
                <label for="create-dispatch-cost">Your dispatch cost (required when deposit &gt; 0)</label>
                <input name="dispatchCost" id="create-dispatch-cost" type="number" step="0.1" min="0" max="400" value="10" required />
              </div>
              <div class="field" style="margin-bottom:6px;">
                <label for="create-deposit-rate">Max deposit cap</label>
                <select name="depositRatePct" id="create-deposit-rate">
                  <option value="20" selected>Default: min(dispatch cost, 20%)</option>
                  <option value="10">Lower cap: min(dispatch cost, 10%)</option>
                </select>
              </div>
            </div>
            <div class="field" style="margin-bottom:6px;">
              <label for="create-delivery-window">Delivery window</label>
              <select id="create-delivery-window" name="deliveryWindowMs">
                <option value="${3 * 3600 * 1000}">3 hours · Express</option>
                <option value="${12 * 3600 * 1000}" selected>12 hours · Same-Day</option>
                <option value="${24 * 3600 * 1000}">24 hours · Next-Day</option>
                <option value="${72 * 3600 * 1000}">72 hours · Interstate</option>
                <option value="${168 * 3600 * 1000}">7 days</option>
              </select>
            </div>
            <p class="muted" id="deposit-calc-note" style="margin:2px 0 10px;font-size:12px;">
              Dispatch deposit: <strong>2 test CKB</strong> — defaults to min(dispatch cost, 20% of order), refundable until dispatch.
            </p>
            <div class="field" style="margin-bottom:4px;">
              <label for="create-payout-addr">Optional payout address (CKB testnet <code>ckt1...</code>)</label>
              <input name="payoutAddress" id="create-payout-addr" class="mono" placeholder="Leave blank to withdraw later, or paste ckt1... to auto-forward" />
              <p class="muted" style="margin:4px 0 0;font-size:11.5px;">
                Settled funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong>.
              </p>
            </div>
          </div>

          <button type="submit" class="btn btn-primary btn-full">Create Pay-Safely link</button>
        </form>
        <div id="create-result"></div>

        <div class="inline-actions" style="margin-top:8px;">
          <a href="#/seller">My seller slips (${myOrders.length})</a>
          <a href="#/how-it-works">How it works</a>
        </div>
        <div id="seller-id-box" style="margin-top:12px;padding:10px 12px;background:var(--surface);border-radius:var(--radius-control);font-size:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span>Seller ID: <code id="seller-id-label">loading...</code></span>
            <span style="display:flex;gap:8px;">
              <a id="seller-profile-link" href="#/verify" style="text-decoration:underline;">Public record</a>
              <button type="button" id="btn-export-seller-key" class="quiet-link" style="background:none;border:none;padding:0;cursor:pointer;font-size:12px;">Export key</button>
              <button type="button" id="btn-import-seller-key" class="quiet-link" style="background:none;border:none;padding:0;cursor:pointer;font-size:12px;">Import key</button>
            </span>
          </div>
          <input type="file" id="import-seller-key-input" accept=".json,.enc.json,application/json" style="display:none;" />
          <div id="seller-key-msg" class="muted" style="margin-top:4px;">Put your public record link in your Instagram/WhatsApp bio so buyers can verify your Seller ID.</div>
        </div>
      </div>
    `
line 1598
"seller-id-label"
line 1599
"seller-profile-link"
line 1601
`#/s/${id.sellerId}`
line 1603
"seller-key-msg"
line 1607
"btn-export-seller-key"
line 1610
"Enter a passphrase to encrypt your Seller Key backup (PBKDF2 + AES-GCM):"
line 1612
"seller-key-msg"
line 1615
`Exported encrypted backup for Seller ID ${sid.slice(0, 12)}...`
line 1617
`Export failed: ${err.message}`
line 1621
"btn-import-seller-key"
line 1622
"import-seller-key-input"
line 1628
"Enter the passphrase for this Seller Key backup:"
line 1632
"seller-id-label"
line 1633
"seller-profile-link"
line 1634
"seller-key-msg"
line 1636
`#/s/${sellerIdentity.sellerId}`
line 1637
`Imported Seller ID ${sellerIdentity.sellerId.slice(0, 12)}...`
line 1639
"seller-key-msg"
line 1640
`Import failed: ${err.message}`
line 1664
`Dispatch deposit: <strong>${dep} ${unit}</strong> (min of your dispatch cost &amp; ${maxCapPct}% cap — refundable until dispatch).<br/>Carly fee: <strong>0.5% on settled goods (${fee} ${unit})</strong> · 0% on deposit &amp; cancelled/expired orders · Est. net on delivery: <strong>${net} ${unit}</strong>.`
line 1668
"Enter a valid order amount and dispatch cost."
line 1676
"create-ngn-ref"
line 1677
"ngn-ref-note"
line 1681
`Illustrative reference: 1 TUSD ≈ NGN ${Math.round(fx.rate).toLocaleString("en-NG")} (${fx.source}; testnet, no real money).`
line 1681
"en-NG"
line 1682
"NGN reference rate unavailable (you can still enter test TUSD or test CKB directly)."
line 1715
"This browser cannot store a secure seller identity."
line 1758
`<div class="banner banner-danger">${escapeHtml(err.message)}</div>`
```

## renderBuyerView

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 1543
"Paid from your own browser wallet."
line 1544
"Paid from a demo wallet (testnet funds have no fiat value)."
line 1556
`
        <div class="phone-pad" style="padding-top:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
            <button id="btn-back-recover" type="button" class="quiet-link" style="background:none;border:none;padding:0;cursor:pointer;font-family:inherit;">← Back to slip</button>
            <span class="test-mode-stamp">CODE RECOVERY</span>
          </div>
          <p class="waybill-amount-val" style="margin:0 0 6px;font-size:26px;">Your delivery code</p>
          <p class="muted" style="margin:0 0 14px;font-size:13.5px;">
            Stored only on this device. Back it up before switching phones or clearing browser storage.
          </p>
          ${
            secretMatchesOrder
              ? `<div class="qr-wrap" style="margin:0 0 12px;">
                   <img src="${qrDataUrl}" alt="Delivery QR code" style="width:168px;height:168px;" />
                 </div>
                 <div class="code-box" style="margin-bottom:14px;">${secret.deliveryCode}</div>
                 <button class="btn btn-primary btn-full" id="btn-backup-secret" type="button">Download encrypted backup (.enc.json)</button>
                 <a class="btn btn-full" href="${waShareUrl(waSelfCodeMsg)}" target="_blank" rel="noopener" style="margin-top:8px;">${WA_ICON_SVG}Send delivery code to myself on WhatsApp</a>`
              : `<div class="banner banner-warn" style="margin-bottom:14px;">
                   <strong>Different device or cleared storage:</strong> This browser does not hold the delivery code for this locked order. Restore it from your encrypted <code>.enc.json</code> backup below.
                 </div>`
          }
          <input type="file" id="restore-backup-input" accept=".json,.enc.json,application/json" style="display:none;" />
          <button class="btn ${secretMatchesOrder ? "" : "btn-primary"} btn-full" id="btn-restore-secret" type="button" style="margin-top:8px;">Restore delivery code from backup (.enc.json)</button>
          <div id="recover-feedback"></div>
          <p class="muted" style="margin:10px 0 0;font-size:12px;text-align:center;">
            Warning: send only to your own WhatsApp chat — never to the seller until you check the parcel.
          </p>
        </div>
      `
line 1568
`<div class="qr-wrap" style="margin:0 0 12px;">
                   <img src="${qrDataUrl}" alt="Delivery QR code" style="width:168px;height:168px;" />
                 </div>
                 <div class="code-box" style="margin-bottom:14px;">${secret.deliveryCode}</div>
                 <button class="btn btn-primary btn-full" id="btn-backup-secret" type="button">Download encrypted backup (.enc.json)</button>
                 <a class="btn btn-full" href="${waShareUrl(waSelfCodeMsg)}" target="_blank" rel="noopener" style="margin-top:8px;">${WA_ICON_SVG}Send delivery code to myself on WhatsApp</a>`
line 1574
`<div class="banner banner-warn" style="margin-bottom:14px;">
                   <strong>Different device or cleared storage:</strong> This browser does not hold the delivery code for this locked order. Restore it from your encrypted <code>.enc.json</code> backup below.
                 </div>`
line 1613
`<div class="banner banner-danger" style="margin-top:10px;">${err.message}</div>`
line 1629
"Own wallet ready! Auto-switched — future visits open in ~2 seconds."
line 1732
`<div class="banner banner-danger">${err.message}</div>`
line 1751
`
        <div class="phone-pad" style="padding-top:12px;">
          ${consentBar}
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <span class="muted" style="font-size:13px;">${order.sellerHandle} · ${order.itemName}</span>
            <span class="test-mode-stamp">TEST MODE</span>
          </div>

          ${renderOrderStepTracker(order, "buyer")}

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <p class="tabular" style="margin:0;font-size:40px;font-weight:600;line-height:1.05;letter-spacing:-0.035em;">${amtLabel}</p>
            <img src="/art/carly-hero.png" alt="" class="spot-art-sm" style="width:76px;height:52px;" />
          </div>
          <p class="muted" style="margin:6px 0 12px;font-size:14px;">
            Locked until your parcel arrives. Only you hold the delivery code.
          </p>

          <div class="prelock-warn" role="note">
            <span>⚠</span>
            <span><strong>Give the delivery code only after you've checked the parcel.</strong> Nobody can release your money without it.</span>
          </div>

          <div style="background:var(--surface);border-radius:var(--radius-card);padding:6px 16px;margin-bottom:12px;">
            <div class="kv">
              <span>Goods payment (locked until handover)</span>
              <strong class="tabular">${formatAssetAmount(order, "goods")}</strong>
            </div>
            ${
              depLabel
                ? `<div class="kv">
                     <span>Dispatch deposit (refundable until dispatch)</span>
                     <strong class="tabular">${depLabel}</strong>
                   </div>`
                : ""
            }
            <div class="kv">
              <span>Paying with</span>
              <strong id="active-wallet-badge">${ownWalletReady ? "Own browser wallet (non-custodial)" : "Demo wallet (hosted testnet fallback)"}</strong>
            </div>
            <div class="kv">
              <span>Auto-refund cap</span>
              <span class="tabular">${maxRefundHours} hours</span>
            </div>
          </div>

          ${
            bgRunning
              ? `<div class="wallet-progress-wrap" style="margin-bottom:12px;" role="status" aria-live="polite">
                   <div class="wallet-progress-meta">
                     <span class="wallet-progress-status">
                       <span class="live-dot"></span>
                       <span id="wallet-substatus" data-mode="buyer">${coldStartState.buyerSubStatus || "Setting up your own browser wallet..."}</span>
                     </span>
                     <strong class="tabular" id="wallet-progress-pct">${coldStartState.progressPct}%</strong>
                   </div>
                   <div class="wallet-progress-track">
                     <div class="wallet-progress-fill" id="wallet-progress-fill" style="width:${coldStartState.progressPct}%;"></div>
                   </div>
                   <div class="wallet-progress-sub">
                     <span id="wallet-elapsed" class="tabular">${coldStartState.startedAt ? `${coldStartState.elapsedSec}s elapsed` : ""}</span>
                     <span>Auto-switches when ready · demo wallet usable now</span>
                   </div>
                 </div>`
              : ""
          }

          ${
            demoAvailable
              ? `<div class="tabs" role="tablist" aria-label="Choose wallet" style="margin-bottom:14px;">
                   <button class="tab ${walletMode === "hosted-demo" ? "active" : ""}" id="tab-demo" type="button">Demo wallet</button>
                   <button class="tab ${walletMode === "browser" ? "active" : ""}" id="tab-browser" type="button">${
                     wasmReadyChannel
                       ? "Own wallet · Ready"
                       : bgRunning
                         ? `Own wallet (${coldStartState.progressPct}%)`
                         : "Own browser wallet"
                   }</button>
                 </div>`
              : ""
          }

          ${
            order.depositCkb > 0
              ? `<div class="banner banner-info" id="buyer-deposit-rule" style="margin:0 0 12px;font-size:12.5px;">
                   <strong>Exact forfeit if rejected after dispatch: ${depLabel}${order.depositRatePct ? ` (${order.depositRatePct}%)` : ""}</strong> — 100% refundable until seller dispatches; kept by the seller to cover dispatch/commitment if the parcel is rejected after dispatch. Remaining goods (${formatAssetAmount(order, "goods")}) release only when you share your code.
                 </div>`
              : ""
          }

          ${
            ownWalletReady
              ? `<button class="btn btn-primary btn-full" id="btn-pay-wasm" type="button">Lock ${amtLabel} (Own wallet)</button>`
              : `<button class="btn btn-primary btn-full" id="btn-pay-demo" type="button">Lock ${amtLabel}</button>`
          }
          <div id="pay-status"></div>

          <div class="inline-actions" style="margin-top:8px;">
            ${
              !wasmReadyChannel && !bgRunning
                ? `<button id="btn-start-own-bg" type="button">Start own wallet in background</button>`
                : ""
            }
          </div>

          <p class="muted" style="margin:14px 0 0;font-size:12px;text-align:center;">
            ${walletFootLine} <a href="#/how-it-works" style="text-decoration:underline;">How it works</a>
          </p>
        </div>
      `
line 1863
`
        <div class="phone-pad" style="padding-top:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <span class="muted" style="font-size:13px;">${order.sellerHandle} · ${order.itemName}</span>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="test-mode-stamp">TEST MODE</span>
              ${stampHtml}
            </div>
          </div>

          ${renderOrderStepTracker(order, "buyer")}

          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
            <div>
              <p class="tabular" style="margin:0;font-size:36px;font-weight:600;line-height:1.05;letter-spacing:-0.035em;">${amtLabel}</p>
              <span class="muted tabular" style="font-size:12.5px;">
                ${isDispatched ? "Seller dispatched parcel · payment still locked until handover" : depLabel ? `Dispatch deposit ${depLabel} (refundable until dispatch)` : "Locked until parcel arrives"}
              </span>
            </div>
            <img src="/art/carly-locked.png" alt="" class="spot-art-sm" style="width:64px;height:50px;" />
          </div>

          <div class="perforation" style="margin:4px 0 14px;">
            <span class="perforation-tag" style="background:var(--paper);">${perfTag}</span>
          </div>

          ${
            secretMatchesOrder
              ? `<div class="qr-wrap" style="margin:0 0 12px;">
                   <img src="${qrDataUrl}" alt="Delivery QR code" style="width:156px;height:156px;" />
                   <span class="muted" style="font-size:12px;">Give the delivery code only after you've checked the parcel</span>
                 </div>

                 <div class="code-box" style="margin-bottom:12px;">${secret.deliveryCode}</div>

                 <button class="btn btn-primary btn-full" id="copy-code" type="button">Copy delivery code</button>`
              : `<div class="banner banner-warn" style="margin-bottom:12px;">
                   <strong>Opened on a different device or cleared browser:</strong> Your delivery code is saved only on the device that locked this order. Restore it from your encrypted backup.
                 </div>
                 <button class="btn btn-primary btn-full" id="btn-open-recover" type="button">Restore delivery code from backup (.enc.json)</button>`
          }
          <div id="buyer-action-fb"></div>

          <div class="inline-actions" style="margin-top:8px;">
            <a href="${waShareUrl(waLockedMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share on WhatsApp</a>
            ${secretMatchesOrder ? `<button id="btn-open-recover" type="button">Back up / recover code</button>` : ""}
            ${
              !isDispatched && getBuyerToken(order.id)
                ? `<button id="btn-pre-cancel" class="danger-link" type="button">Cancel before dispatch</button>`
                : ""
            }
            <a href="#/seller/${order.id}">Seller view →</a>
          </div>

          <div class="prelock-warn" role="note" style="margin:10px 0 6px;">
            <span>↩</span>
            <span><strong>Wrong or damaged item?</strong> Keep your delivery code private and let the rider return the parcel — your goods payment refunds automatically.</span>
          </div>

          ${renderFiberProofDrawer(order, latestAnchorCache)}

          <details class="settings-drawer">
            <summary>Neutral party statements (${(order.statements || []).length})</summary>
            <div class="settings-body">
              <p class="muted" style="margin:0 0 8px;font-size:12px;">Both buyer and seller can attach timestamped statements anchored to the public verification log. Carly does not arbitrate disputes.</p>
              ${
                (order.statements || []).length
                  ? order.statements.map((s) => `<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${s.text}</span></div>`).join("")
                  : `<p class="muted" style="margin:0 0 10px;font-size:0.86rem;">No statements attached yet.</p>`
              }
              ${
                getBuyerToken(order.id)
                  ? `<div class="field" style="margin-top:10px;">
                       <label>Attach Buyer Statement (max 280 chars)</label>
                       <input id="buyer-stmt-input" maxlength="280" placeholder="e.g., Received wrong size at doorstep; parcel returned to rider" />
                     </div>
                     <div class="btn-row"><button class="btn" id="btn-buyer-stmt" type="button">Attach Neutral Statement</button></div>
                     <div id="buyer-stmt-fb"></div>`
                  : ""
              }
            </div>
          </details>

          <p class="muted" style="margin:10px 0 0;font-size:12px;text-align:center;">
            ${walletFootLine}
          </p>
        </div>
      `
line 1899
`<div class="banner banner-warn" style="margin-bottom:12px;">
                   <strong>Opened on a different device or cleared browser:</strong> Your delivery code is saved only on the device that locked this order. Restore it from your encrypted backup.
                 </div>
                 <button class="btn btn-primary btn-full" id="btn-open-recover" type="button">Restore delivery code from backup (.enc.json)</button>`
line 1930
`<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${s.text}</span></div>`
line 1958
`
        <div class="phone-pad" style="padding-top:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <span class="muted" style="font-size:13px;">${order.sellerHandle} · ${order.itemName}</span>
            <span class="test-mode-stamp">TEST MODE</span>
          </div>

          ${renderOrderStepTracker(order, "buyer")}

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;">
            <p class="tabular" style="margin:0;font-size:38px;font-weight:600;line-height:1.05;letter-spacing:-0.035em;">${amtLabel}</p>
            ${stampHtml}
          </div>

          <p class="muted" style="margin:0 0 16px;font-size:15px;">${outcomeLine}</p>

          <div class="perforation" style="margin:0 0 14px;">
            <span class="perforation-tag" style="background:var(--paper);">${perfTag}</span>
          </div>

          ${secretMatchesOrder ? `<div class="code-box" style="opacity:0.55;margin-bottom:14px;">${secret.deliveryCode}</div>` : ""}

          ${
            isReleased
              ? `<a class="btn btn-primary btn-full" href="${waShareUrl(waReleasedMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share receipt on WhatsApp</a>
                 <a class="btn btn-full" href="#/" style="margin-top:8px;">Start another test order</a>`
              : `<a class="btn btn-primary btn-full" href="#/">Start another test order</a>`
          }
          ${
            getTesterConsent() === "allow"
              ? `<div style="display:flex;gap:6px;margin-top:10px;">
                   <input id="tester-fb-input" maxlength="160" placeholder="Optional 1-line feedback..." style="flex:1;min-height:40px;padding:6px 10px;border:1px solid var(--line-strong);border-radius:8px;font-size:13px;" />
                   <button id="btn-tester-fb" class="btn" type="button" style="min-height:40px;padding:6px 12px;">Send</button>
                 </div>`
              : ""
          }
          <div class="inline-actions" style="margin-top:8px;">
            <button id="btn-open-recover" type="button">Show delivery code</button>
            <a href="#/seller/${order.id}">View seller receipt</a>
            <a href="#/how-it-works">How it works</a>
          </div>

          ${renderFiberProofDrawer(order, latestAnchorCache)}

          <details class="settings-drawer">
            <summary>Neutral party statements (${(order.statements || []).length})</summary>
            <div class="settings-body">
              <p class="muted" style="margin:0 0 8px;font-size:12px;">Both buyer and seller can attach timestamped statements anchored to the public verification log. Carly does not arbitrate disputes.</p>
              ${
                (order.statements || []).length
                  ? order.statements.map((s) => `<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${s.text}</span></div>`).join("")
                  : `<p class="muted" style="margin:0 0 10px;font-size:0.86rem;">No statements attached yet.</p>`
              }
              ${
                getBuyerToken(order.id)
                  ? `<div class="field" style="margin-top:10px;">
                       <label>Attach Buyer Statement (max 280 chars)</label>
                       <input id="buyer-stmt-input" maxlength="280" placeholder="e.g., Parcel inspected and confirmed / item returned" />
                     </div>
                     <div class="btn-row"><button class="btn" id="btn-buyer-stmt" type="button">Attach Neutral Statement</button></div>
                     <div id="buyer-stmt-fb"></div>`
                  : ""
              }
            </div>
          </details>
        </div>
      `
line 2008
`<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${s.text}</span></div>`
line 2112
`<div class="banner banner-danger">${err.message}</div>`
line 2137
`<div class="banner banner-danger">${err.message}</div>`
line 2200
`<div class="banner banner-danger">${err.message}</div>`
line 2222
`<div class="banner banner-danger">${err.message}</div>`
```

### After

```text
line 1834
"DEMO_HOSTED_BUYER_FALLBACK"
line 1835
"Paid from Carly’s demo wallet. Testnet funds have no real-money value."
line 1836
"EXTERNAL_FIBER"
line 1837
"Paid through an external Fiber wallet."
line 1838
"The payment source was not recorded for this older order."
line 1839
"Your browser wallet is ready to pay."
line 1839
"The demo wallet uses free testnet funds."
line 1856
`
        <div class="phone-pad" style="padding-top:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
            <button id="btn-back-recover" type="button" class="quiet-link" style="background:none;border:none;padding:0;cursor:pointer;font-family:inherit;">← Back to slip</button>
            <span class="test-mode-stamp">CODE RECOVERY</span>
          </div>
          <p class="waybill-amount-val" style="margin:0 0 6px;font-size:26px;">Your delivery code</p>
          <p class="muted" style="margin:0 0 14px;font-size:13.5px;">
            Stored only on this device. Back it up before switching phones or clearing browser storage.
          </p>
          ${
            secretMatchesOrder
              ? `<div class="qr-wrap" style="margin:0 0 12px;">
                   <img src="${qrDataUrl}" alt="Delivery QR code" style="width:168px;height:168px;" />
                 </div>
                 <div class="code-box" style="margin-bottom:14px;">${secret.deliveryCode}</div>
                 <a class="btn btn-primary btn-full" href="${waShareUrl(waSelfCodeMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Send my code to myself on WhatsApp</a>
                 <button class="btn btn-full" id="btn-print-slip" type="button" style="margin-top:8px;">Print / Save slip with QR</button>
                 <button class="btn btn-full" id="btn-backup-secret" type="button" style="margin-top:8px;">Download encrypted backup (.enc.json)</button>`
              : `<div class="banner banner-warn" id="missing-secret-banner" style="margin-bottom:14px;">
                   <strong>Your money is safe; it refunds automatically at ${autoRefundAt} unless you restore your code.</strong>
                   <br/>This browser does not hold the delivery code for this locked order. Type your backed-up code below (checked locally before anything is sent) or upload your encrypted backup.
                 </div>`
          }
          <div class="field" style="margin-top:12px;">
            <label for="typed-restore-input">Restore by typing your delivery code</label>
            <input id="typed-restore-input" class="mono" placeholder="CARLY-XXXX-XXXX-XXXX-XXXX" />
          </div>
          <button class="btn ${secretMatchesOrder ? "" : "btn-primary"} btn-full" id="btn-restore-typed" type="button">Verify &amp; restore typed code</button>
          <input type="file" id="restore-backup-input" accept=".json,.enc.json,application/json" style="display:none;" />
          <button class="btn btn-full" id="btn-restore-secret" type="button" style="margin-top:8px;">Restore from encrypted backup (.enc.json)</button>
          <div id="recover-feedback"></div>
          <p class="muted" style="margin:10px 0 0;font-size:12px;text-align:center;">
            Warning: send only to your own WhatsApp chat — never to the seller until you check the parcel.
          </p>
        </div>
      `
line 1868
`<div class="qr-wrap" style="margin:0 0 12px;">
                   <img src="${qrDataUrl}" alt="Delivery QR code" style="width:168px;height:168px;" />
                 </div>
                 <div class="code-box" style="margin-bottom:14px;">${secret.deliveryCode}</div>
                 <a class="btn btn-primary btn-full" href="${waShareUrl(waSelfCodeMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Send my code to myself on WhatsApp</a>
                 <button class="btn btn-full" id="btn-print-slip" type="button" style="margin-top:8px;">Print / Save slip with QR</button>
                 <button class="btn btn-full" id="btn-backup-secret" type="button" style="margin-top:8px;">Download encrypted backup (.enc.json)</button>`
line 1875
`<div class="banner banner-warn" id="missing-secret-banner" style="margin-bottom:14px;">
                   <strong>Your money is safe; it refunds automatically at ${autoRefundAt} unless you restore your code.</strong>
                   <br/>This browser does not hold the delivery code for this locked order. Type your backed-up code below (checked locally before anything is sent) or upload your encrypted backup.
                 </div>`
line 1894
"btn-print-slip"
line 1905
"btn-restore-typed"
line 1906
"typed-restore-input"
line 1916
`<div class="banner banner-danger" style="margin-top:10px;">Invalid code format. Expected CARLY-XXXX-XXXX-XXXX-XXXX.</div>`
line 1920
`<div class="banner banner-danger" style="margin-top:10px;">Code does not match this order (verified locally — nothing sent to server).</div>`
line 1930
`carly_secret_${order.id}`
line 1932
`<div class="banner banner-ok" style="margin-top:10px;">Delivery code verified locally and restored!</div>`
line 1953
`<div class="banner banner-danger" style="margin-top:10px;">${escapeHtml(err.message)}</div>`
line 1969
"Own wallet ready. This device can reuse the saved channel."
line 2072
`<div class="banner banner-danger">${escapeHtml(err.message)}</div>`
line 2091
`
        <div class="phone-pad" style="padding-top:12px;">
          ${consentBar}
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span class="muted" style="font-size:13px;">${escapeHtml(order.sellerHandle)} · ${escapeHtml(order.itemName)}</span>
            <span class="test-mode-stamp">TEST MODE</span>
          </div>
          <div style="font-size:11.5px;margin-bottom:12px;" class="muted">
            ${
              order.sellerId
                ? `Seller ID: <a href="#/s/${order.sellerId}" class="mono" style="text-decoration:underline;">${order.sellerId}</a> — Check this matches the Carly link in the seller's Instagram bio.`
                : `Seller identity: <span>legacy, unverified</span> (self-declared handle only)`
            }
          </div>

          ${renderOrderStepTracker(order, "buyer")}

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <p class="tabular" style="margin:0;font-size:40px;font-weight:600;line-height:1.05;letter-spacing:-0.035em;">${amtLabel}</p>
            <img src="/art/carly-hero.png" alt="" class="spot-art-sm" style="width:76px;height:52px;" />
          </div>
          ${
            order.asset === "TUSD"
              ? `<p class="muted" id="buyer-ngn-ref" style="margin:4px 0 6px;font-size:12px;">${formatIllustrativeNgn(order.amountTusd ?? order.amountCkb, fx).text}</p>`
              : ""
          }
          <p class="muted" style="margin:6px 0 12px;font-size:14px;">
            Your money stays locked until your parcel arrives. Only your delivery code can release it to the seller.
          </p>

          <div class="prelock-warn" role="note">
            <span>⚠</span>
            <span><strong>Give the delivery code only after you've checked the parcel.</strong> Nobody can release your money without it.</span>
          </div>

          <div style="background:var(--surface);border-radius:var(--radius-card);padding:6px 16px;margin-bottom:12px;">
            <div class="kv">
              <span>Goods payment (locked until handover)</span>
              <strong class="tabular">${formatAssetAmount(order, "goods")}</strong>
            </div>
            ${
              depLabel
                ? `<div class="kv">
                     <span>Dispatch deposit (refundable until dispatch)</span>
                     <strong class="tabular">${depLabel}</strong>
                   </div>`
                : ""
            }
            <div class="kv">
              <span>Paying with</span>
              <strong id="active-wallet-badge">${ownWalletReady ? "Own browser wallet (non-custodial)" : "Demo wallet (hosted testnet fallback)"}</strong>
            </div>
            <div class="kv">
              <span>Auto-refund cap</span>
              <span class="tabular">${maxRefundHours} hours</span>
            </div>
          </div>

          ${
            bgRunning
              ? `<div class="wallet-progress-wrap" style="margin-bottom:12px;" role="status" aria-live="polite">
                   <div class="wallet-progress-meta">
                     <span class="wallet-progress-status">
                       <span class="live-dot"></span>
                       <span id="wallet-substatus" data-mode="buyer">${coldStartState.buyerSubStatus || "Setting up your own browser wallet..."}</span>
                     </span>
                     <strong class="tabular" id="wallet-progress-pct">${coldStartState.progressPct}%</strong>
                   </div>
                   <div class="wallet-progress-track">
                     <div class="wallet-progress-fill" id="wallet-progress-fill" style="width:${coldStartState.progressPct}%;"></div>
                   </div>
                   <div class="wallet-progress-sub">
                     <span id="wallet-elapsed" class="tabular">${coldStartState.startedAt ? `${coldStartState.elapsedSec}s elapsed` : ""}</span>
                     <span>Auto-switches when ready · demo wallet usable now</span>
                   </div>
                 </div>`
              : ""
          }

          ${
            demoAvailable
              ? `<div class="tabs" role="tablist" aria-label="Choose wallet" style="margin-bottom:14px;">
                   <button class="tab ${walletMode === "hosted-demo" ? "active" : ""}" id="tab-demo" type="button">Demo wallet</button>
                   <button class="tab ${walletMode === "browser" ? "active" : ""}" id="tab-browser" type="button">${
                     wasmReadyChannel
                       ? "Own wallet · Ready"
                       : bgRunning
                         ? `Own wallet (${coldStartState.progressPct}%)`
                         : "Own browser wallet"
                   }</button>
                 </div>`
              : ""
          }

          ${
            order.depositCkb > 0
              ? `<div class="banner banner-info" id="buyer-deposit-rule" style="margin:0 0 12px;font-size:12.5px;">
                   <strong>Exact forfeit if rejected after dispatch: ${depLabel}${order.depositRatePct ? ` (${order.depositRatePct}%)` : ""}</strong> — 100% refundable until seller dispatches; kept by the seller to cover dispatch/commitment if the parcel is rejected after dispatch. Remaining goods (${formatAssetAmount(order, "goods")}) release only when you share your code.
                 </div>`
              : ""
          }

          ${
            ownWalletReady
              ? `<button class="btn btn-primary btn-full" id="btn-pay-wasm" type="button">Lock ${amtLabel} (Own wallet)</button>`
              : `<button class="btn btn-primary btn-full" id="btn-pay-demo" type="button">Lock ${amtLabel}</button>`
          }
          <div id="pay-status"></div>

          <div class="inline-actions" style="margin-top:8px;">
            ${
              !wasmReadyChannel && !bgRunning
                ? `<button id="btn-start-own-bg" type="button">Start own wallet in background</button>`
                : ""
            }
          </div>

          <p class="muted" style="margin:14px 0 0;font-size:12px;text-align:center;">
            ${walletFootLine} <a href="#/how-it-works" style="text-decoration:underline;">How it works</a>
          </p>
        </div>
      `
line 2101
`Seller ID: <a href="#/s/${order.sellerId}" class="mono" style="text-decoration:underline;">${order.sellerId}</a> — Check this matches the Carly link in the seller's Instagram bio.`
line 2102
`Seller identity: <span>legacy, unverified</span> (self-declared handle only)`
line 2114
`<p class="muted" id="buyer-ngn-ref" style="margin:4px 0 6px;font-size:12px;">${formatIllustrativeNgn(order.amountTusd ?? order.amountCkb, fx).text}</p>`
line 2215
`
        <div class="phone-pad" style="padding-top:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <span class="muted" style="font-size:13px;">${escapeHtml(order.sellerHandle)} · ${escapeHtml(order.itemName)}</span>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="test-mode-stamp">TEST MODE</span>
              ${stampHtml}
            </div>
          </div>

          ${renderOrderStepTracker(order, "buyer")}

          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
            <div>
              <p class="tabular" style="margin:0;font-size:36px;font-weight:600;line-height:1.05;letter-spacing:-0.035em;">${amtLabel}</p>
              <span class="muted tabular" style="font-size:12.5px;">
                ${isDispatched ? "Seller dispatched parcel · payment still locked until handover" : depLabel ? `Dispatch deposit ${depLabel} (refundable until dispatch)` : "Locked until parcel arrives"}
              </span>
            </div>
            <img src="/art/carly-locked.png" alt="" class="spot-art-sm" style="width:64px;height:50px;" />
          </div>

          <div class="perforation" style="margin:4px 0 14px;">
            <span class="perforation-tag" style="background:var(--paper);">${perfTag}</span>
          </div>

          ${
            secretMatchesOrder
              ? `<div class="qr-wrap" style="margin:0 0 12px;">
                   <img src="${qrDataUrl}" alt="Delivery QR code" style="width:156px;height:156px;" />
                   <span class="muted" style="font-size:12px;">Give the delivery code only after you've checked the parcel</span>
                 </div>

                 <div class="code-box" style="margin-bottom:12px;">${secret.deliveryCode}</div>

                 <button class="btn btn-primary btn-full" id="copy-code" type="button">Copy delivery code</button>`
              : `<div class="banner banner-warn" style="margin-bottom:12px;">
                   <strong>Opened on a different device or cleared browser:</strong> Your delivery code is saved only on the device that locked this order. Restore it from your encrypted backup.
                 </div>
                 <button class="btn btn-primary btn-full" id="btn-open-recover" type="button">Restore your delivery code</button>`
          }
          <div id="buyer-action-fb"></div>

          <div class="inline-actions" style="margin-top:8px;">
            <a href="${waShareUrl(waLockedMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share on WhatsApp</a>
            ${secretMatchesOrder ? `<button id="btn-open-recover" type="button">Back up / recover code</button>` : ""}
            ${
              !isDispatched && getBuyerToken(order.id)
                ? `<button id="btn-pre-cancel" class="danger-link" type="button">Cancel before dispatch</button>`
                : ""
            }
            <a href="#/seller/${order.id}">Seller view →</a>
          </div>

          <div class="prelock-warn" role="note" style="margin:10px 0 6px;">
            <span>↩</span>
            <span><strong>Wrong or damaged item?</strong> Keep your delivery code private and let the rider return the parcel — your goods payment refunds automatically.</span>
          </div>

          ${renderFiberProofDrawer(order, latestAnchorCache)}

          <details class="settings-drawer">
            <summary>Neutral party statements (${(order.statements || []).length})</summary>
            <div class="settings-body">
              <p class="muted" style="margin:0 0 8px;font-size:12px;">Both buyer and seller can attach timestamped statements anchored to the public verification log. Carly does not arbitrate disputes.</p>
              ${
                (order.statements || []).length
                  ? order.statements.map((s) => `<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${escapeHtml(s.text)}</span></div>`).join("")
                  : `<p class="muted" style="margin:0 0 10px;font-size:0.86rem;">No statements attached yet.</p>`
              }
              ${
                getBuyerToken(order.id)
                  ? `<div class="field" style="margin-top:10px;">
                       <label>Attach Buyer Statement (max 280 chars)</label>
                       <input id="buyer-stmt-input" maxlength="280" placeholder="e.g., Received wrong size at doorstep; parcel returned to rider" />
                     </div>
                     <div class="btn-row"><button class="btn" id="btn-buyer-stmt" type="button">Attach Neutral Statement</button></div>
                     <div id="buyer-stmt-fb"></div>`
                  : ""
              }
            </div>
          </details>

          <p class="muted" style="margin:10px 0 0;font-size:12px;text-align:center;">
            ${walletFootLine}
          </p>
        </div>
      `
line 2251
`<div class="banner banner-warn" style="margin-bottom:12px;">
                   <strong>Opened on a different device or cleared browser:</strong> Your delivery code is saved only on the device that locked this order. Restore it from your encrypted backup.
                 </div>
                 <button class="btn btn-primary btn-full" id="btn-open-recover" type="button">Restore your delivery code</button>`
line 2282
`<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${escapeHtml(s.text)}</span></div>`
line 2310
`
        <div class="phone-pad" style="padding-top:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <span class="muted" style="font-size:13px;">${escapeHtml(order.sellerHandle)} · ${escapeHtml(order.itemName)}</span>
            <span class="test-mode-stamp">TEST MODE</span>
          </div>

          ${renderOrderStepTracker(order, "buyer")}

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;">
            <p class="tabular" style="margin:0;font-size:38px;font-weight:600;line-height:1.05;letter-spacing:-0.035em;">${amtLabel}</p>
            ${stampHtml}
          </div>

          <p class="muted" style="margin:0 0 16px;font-size:15px;">${outcomeLine}</p>

          <div class="perforation" style="margin:0 0 14px;">
            <span class="perforation-tag" style="background:var(--paper);">${perfTag}</span>
          </div>

          ${secretMatchesOrder ? `<div class="code-box" style="opacity:0.55;margin-bottom:14px;">${secret.deliveryCode}</div>` : ""}

          ${
            isReleased
              ? `<a class="btn btn-primary btn-full" href="${waShareUrl(waReleasedMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share receipt on WhatsApp</a>
                 <a class="btn btn-full" href="#/" style="margin-top:8px;">Start another test order</a>`
              : `<a class="btn btn-primary btn-full" href="#/">Start another test order</a>`
          }
          ${
            getTesterConsent() === "allow"
              ? `<div style="display:flex;gap:6px;margin-top:10px;">
                   <input id="tester-fb-input" maxlength="160" placeholder="Optional 1-line feedback..." style="flex:1;min-height:40px;padding:6px 10px;border:1px solid var(--line-strong);border-radius:8px;font-size:13px;" />
                   <button id="btn-tester-fb" class="btn" type="button" style="min-height:40px;padding:6px 12px;">Send</button>
                 </div>`
              : ""
          }
          <div class="inline-actions" style="margin-top:8px;">
            <button id="btn-open-recover" type="button">Show delivery code</button>
            <a href="#/seller/${order.id}">View seller receipt</a>
            <a href="#/how-it-works">How it works</a>
          </div>

          ${renderFiberProofDrawer(order, latestAnchorCache)}

          <details class="settings-drawer">
            <summary>Neutral party statements (${(order.statements || []).length})</summary>
            <div class="settings-body">
              <p class="muted" style="margin:0 0 8px;font-size:12px;">Both buyer and seller can attach timestamped statements anchored to the public verification log. Carly does not arbitrate disputes.</p>
              ${
                (order.statements || []).length
                  ? order.statements.map((s) => `<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${escapeHtml(s.text)}</span></div>`).join("")
                  : `<p class="muted" style="margin:0 0 10px;font-size:0.86rem;">No statements attached yet.</p>`
              }
              ${
                getBuyerToken(order.id)
                  ? `<div class="field" style="margin-top:10px;">
                       <label>Attach Buyer Statement (max 280 chars)</label>
                       <input id="buyer-stmt-input" maxlength="280" placeholder="e.g., Parcel inspected and confirmed / item returned" />
                     </div>
                     <div class="btn-row"><button class="btn" id="btn-buyer-stmt" type="button">Attach Neutral Statement</button></div>
                     <div id="buyer-stmt-fb"></div>`
                  : ""
              }
            </div>
          </details>
        </div>
      `
line 2360
`<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${escapeHtml(s.text)}</span></div>`
line 2415
"setup-error"
line 2437
"setup-error"
line 2470
`<div class="banner banner-danger">${escapeHtml(err.message)}</div>`
line 2495
`<div class="banner banner-danger">${escapeHtml(err.message)}</div>`
line 2558
`<div class="banner banner-danger">${escapeHtml(err.message)}</div>`
line 2580
`<div class="banner banner-danger">${escapeHtml(err.message)}</div>`
```

## renderSellerListView

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 2276
`
      <div class="kv">
        <span>
          <strong>${order?.itemName || item.itemName}</strong>
          <br/><span class="muted" style="font-size:12px;">${order ? formatAssetAmount(order) : `${item.amountCkb} test CKB`} · ${st}</span>
        </span>
        <span style="white-space:nowrap;font-size:13px;">
          <a href="#/seller/${item.id}${item.sellerToken ? `#st=${item.sellerToken}` : ""}"><strong>Seller</strong></a> · <a href="#/pay/${item.id}">Buyer</a>
        </span>
      </div>`
```

### After

```text
line 2634
`
      <div class="kv">
        <span>
          <strong>${escapeHtml(order?.itemName || item.itemName)}</strong>
          <br/><span class="muted" style="font-size:12px;">${order ? formatAssetAmount(order) : `${item.amountCkb} test CKB`} · ${st}</span>
        </span>
        <span style="white-space:nowrap;font-size:13px;">
          <a href="#/seller/${item.id}${item.sellerToken ? `#st=${item.sellerToken}` : ""}"><strong>Seller</strong></a> · <a href="#/pay/${item.id}">Buyer</a>
        </span>
      </div>`
```

## renderSellerView

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 2355
`
      ${renderOrderStepTracker(order, "seller", payout)}
      <article class="waybill" aria-label="Seller dispatch slip for ${order.itemName}">
        ${isLocked ? `<div class="waybill-staple" aria-hidden="true"></div>` : ""}
        <div class="waybill-body">
          <div class="waybill-top">
            <div class="waybill-meta">
              <strong>CARLY DISPATCH SLIP · SELLER COPY</strong>
              SLIP #${order.id.slice(-8).toUpperCase()} · ${windowHours}H WINDOW
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:5px;">
              <span class="test-mode-stamp">TEST MODE</span>
              ${stampHtml}
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div>
              <p class="waybill-item">${order.itemName}</p>
              <p class="waybill-seller">
                Seller: <strong>${order.sellerHandle}</strong> ·
                ${sellerAuthorized ? "Verified seller link" : "Settle-by-code"}
              </p>
            </div>
            <img src="/art/carly-locked.png" alt="" class="spot-art-sm" width="52" height="52" />
          </div>

          <div class="waybill-amount-row">
            <span class="waybill-amount-label">${amountLabel}</span>
            <span class="waybill-amount-val tabular">${amtLabel}</span>
          </div>

          ${
            depLabel
              ? `<div class="dispatch-box">
                  <span class="dispatch-box-label">Seller's dispatch deposit (${order.depositStatus})</span>
                  <span class="dispatch-box-amount tabular">${depLabel}</span>
                </div>
                ${
                  order.depositStatus === "LOCKED" && sellerAuthorized
                    ? `<div class="inline-actions" style="justify-content:flex-start;margin-top:2px;">
                         <button id="btn-dispatch" type="button" style="color:var(--ink);font-weight:600;">Mark dispatched &amp; claim deposit (${depLabel}) →</button>
                       </div>
                       <div id="dispatch-feedback"></div>`
                    : isDispatched
                      ? `<div class="inline-actions" style="justify-content:flex-start;margin-top:2px;">
                           <a href="${waShareUrl(waDispatchedMsg)}" target="_blank" rel="noopener" style="color:var(--ink);font-weight:600;">${WA_ICON_SVG}Share on WhatsApp (Dispatched) →</a>
                         </div>`
                      : ""
                }`
              : ""
          }
        </div>

        <div class="perforation">
          <span class="perforation-tag">${perfTag}</span>
        </div>

        <div class="waybill-stub ${isVoid ? "stub-detached" : ""}">
          ${
            isLocked
              ? `
            <div class="stub-header">
              <span>Check buyer's delivery code locally</span>
              <span>Awaiting handover</span>
            </div>
            <div class="field" style="margin-bottom:8px;">
              <input id="code-input" class="mono" value="${scannedCode ? scannedCode.replace(/"/g, "&quot;") : ""}" placeholder="CARLY-XXXX-XXXX-XXXX-XXXX" aria-label="Buyer's delivery code" />
            </div>
            <div id="local-code-check"></div>
            <button class="btn btn-primary btn-full" id="btn-settle" type="button">Confirm payment &amp; authorize handover</button>
            <div class="inline-actions">
              <button id="btn-wrong" type="button">Judge proof: send wrong code to Fiber</button>
              <button id="btn-cancel" class="danger-link" type="button">Void slip &amp; refund</button>
            </div>
            <div id="seller-feedback"></div>
          `
              : isReleased
                ? `
            <div class="stub-header">
              <span>Handover authorized</span>
              <span>Payment confirmed in ${order.metrics.settleMs ?? "—"} ms</span>
            </div>
            <div class="banner banner-ok" id="handover-authorized-banner">
              <strong>Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL.</strong>
              <br/><span>Funds released to your balance.</span>
              ${
                order.platformFeeDisplay > 0
                  ? `<br/><span>Carly fee (0.5% on goods): <strong>${order.platformFeeDisplay} ${order.asset === "TUSD" ? "test TUSD" : "test CKB"}</strong> · 0% on dispatch deposit.</span>`
                  : ""
              }
            </div>
            ${
              payout && (payout.status === "SENT" || payout.status === "CONFIRMED")
                ? `<div class="banner banner-ok" id="payout-result-box">
                     <strong>${payout.autoForwarded ? "Auto-forwarded at settlement" : "Withdrawal"} (${payout.status}):</strong> ${payout.netAmountDisplay ?? payout.netAmountCkb} ${payout.assetUnit || (order.asset === "TUSD" ? "test TUSD" : "test CKB")} sent to your wallet${payout.isDemoAddress ? " <code>[DEMO ADDRESS]</code>" : ""}.<br/>
                     Tx: <a href="${payout.explorerUrl}" target="_blank" rel="noopener" class="mono">${payout.txHash}</a>
                   </div>`
                : `<div style="background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-card);padding:12px 14px;margin:10px 0;" id="withdraw-box">
                     <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                       <strong style="font-size:13.5px;">Withdraw ${order.asset === "TUSD" ? "test TUSD" : "test CKB"} to my wallet</strong>
                       <span class="pill pill-neutral">${order.asset === "TUSD" ? "xUDT L1" : "MIN 61 CKB"}</span>
                     </div>
                     <p class="muted" style="margin:0 0 8px;font-size:12px;">
                       Settled funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong> from a testnet float <code>[DISCLOSED]</code>.
                     </p>
                     ${
                       order.autoForwardStatus === "FAILED_FALLBACK"
                         ? `<div class="banner banner-warn" style="margin:0 0 8px;"><strong>Auto-forward fallback:</strong> ${order.autoForwardError || "Auto-forward did not complete."} Your settled balance is held safely below until withdrawn.</div>`
                         : ""
                     }
                     ${payout?.status === "FAILED" && payout?.error && order.autoForwardStatus !== "FAILED_FALLBACK" ? `<div class="banner banner-danger" style="margin:0 0 8px;">${payout.error}</div>` : ""}
                     <div class="field" style="margin-bottom:8px;">
                       <input id="withdraw-addr-input" class="mono" value="${order.payoutAddress ? order.payoutAddress.replace(/"/g, "&quot;") : ""}" ${order.payoutAddress ? "readonly" : ""} placeholder="ckt1... (CKB testnet address)" aria-label="CKB testnet payout address" />
                     </div>
                     <div class="btn-row" style="margin-top:0;">
                       <button class="btn btn-primary" id="btn-withdraw-ckb" type="button">Withdraw to my wallet</button>
                       ${order.payoutAddress ? "" : `<button class="btn" id="btn-use-demo-addr" type="button">Use demo address [DEMO ADDRESS]</button>`}
                     </div>
                     <div id="withdraw-feedback"></div>
                   </div>`
            }
            <div class="btn-row">
              <a class="btn" href="${waShareUrl(waReleasedMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share on WhatsApp</a>
              <a class="btn" href="#/seller">My seller slips</a>
              <a class="btn" href="#/verify">Public /verify</a>
            </div>
          `
                : `
            <div class="stub-header">
              <span>${isVoid ? "RETURN PARCEL — Do NOT hand over" : "Delivery code"}</span>
              <span>${isVoid ? statusBadge : "Not yet locked"}</span>
            </div>
            ${
              isVoid
                ? `<div class="banner banner-danger" style="margin:0 0 12px;"><strong>Return parcel to seller.</strong> Slip ${statusBadge.toLowerCase()} — locked goods funds (${formatAssetAmount(order, "goods")}) were returned to the buyer.</div>`
                : `<p class="muted" style="margin:0 0 12px;font-size:0.88rem;">Share the buyer slip link so the buyer can lock funds before you dispatch.</p>`
            }
            <div class="btn-row">
              <a class="btn btn-primary" href="#/pay/${order.id}">Open buyer slip</a>
              <a class="btn" href="#/seller">My seller slips</a>
              <button class="btn" id="btn-refresh" type="button">Refresh live status</button>
            </div>
          `
          }
        </div>

        <div class="waybill-foot">
          <a href="#/seller">My seller slips</a>
          <a href="#/how-it-works">How it works</a>
        </div>
      </article>

      ${renderFiberProofDrawer(order, latestAnchorCache)}

      <details class="settings-drawer">
        <summary>Neutral party statements &amp; custody note</summary>
        <div class="settings-body">
          <div class="kv"><span>Order ID</span><span class="mono">${order.id}</span></div>
          <div class="banner banner-warn">
            <strong>Custody Disclosure [DISCLOSED]:</strong> Buyer locked funds are held by Fiber's hashlock (neither Carly nor the seller can claim without <code>S₂</code>). Settled seller funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong> from a testnet float. No arbitration by design — expiry, neutral record, and statements only.
          </div>
          <h3 style="margin-top:14px;">Neutral Party Statements</h3>
          ${
            (order.statements || []).length
              ? order.statements.map((s) => `<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${s.text}</span></div>`).join("")
              : `<p class="muted" style="margin:0 0 10px;font-size:0.86rem;">No statements attached yet.</p>`
          }
          ${
            sellerAuthorized
              ? `<div class="field" style="margin-top:10px;">
                   <label>Attach Seller Statement (max 280 chars)</label>
                   <input id="stmt-input" maxlength="280" placeholder="e.g., Dispatched via rider #442 at 14:15" />
                 </div>
                 <div class="btn-row"><button class="btn" id="btn-seller-stmt" type="button">Attach Neutral Statement</button></div>
                 <div id="stmt-fb"></div>`
              : ""
          }
        </div>
      </details>
    `
line 2416
`
            <div class="stub-header">
              <span>Check buyer's delivery code locally</span>
              <span>Awaiting handover</span>
            </div>
            <div class="field" style="margin-bottom:8px;">
              <input id="code-input" class="mono" value="${scannedCode ? scannedCode.replace(/"/g, "&quot;") : ""}" placeholder="CARLY-XXXX-XXXX-XXXX-XXXX" aria-label="Buyer's delivery code" />
            </div>
            <div id="local-code-check"></div>
            <button class="btn btn-primary btn-full" id="btn-settle" type="button">Confirm payment &amp; authorize handover</button>
            <div class="inline-actions">
              <button id="btn-wrong" type="button">Judge proof: send wrong code to Fiber</button>
              <button id="btn-cancel" class="danger-link" type="button">Void slip &amp; refund</button>
            </div>
            <div id="seller-feedback"></div>
          `
line 2433
`
            <div class="stub-header">
              <span>Handover authorized</span>
              <span>Payment confirmed in ${order.metrics.settleMs ?? "—"} ms</span>
            </div>
            <div class="banner banner-ok" id="handover-authorized-banner">
              <strong>Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL.</strong>
              <br/><span>Funds released to your balance.</span>
              ${
                order.platformFeeDisplay > 0
                  ? `<br/><span>Carly fee (0.5% on goods): <strong>${order.platformFeeDisplay} ${order.asset === "TUSD" ? "test TUSD" : "test CKB"}</strong> · 0% on dispatch deposit.</span>`
                  : ""
              }
            </div>
            ${
              payout && (payout.status === "SENT" || payout.status === "CONFIRMED")
                ? `<div class="banner banner-ok" id="payout-result-box">
                     <strong>${payout.autoForwarded ? "Auto-forwarded at settlement" : "Withdrawal"} (${payout.status}):</strong> ${payout.netAmountDisplay ?? payout.netAmountCkb} ${payout.assetUnit || (order.asset === "TUSD" ? "test TUSD" : "test CKB")} sent to your wallet${payout.isDemoAddress ? " <code>[DEMO ADDRESS]</code>" : ""}.<br/>
                     Tx: <a href="${payout.explorerUrl}" target="_blank" rel="noopener" class="mono">${payout.txHash}</a>
                   </div>`
                : `<div style="background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-card);padding:12px 14px;margin:10px 0;" id="withdraw-box">
                     <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                       <strong style="font-size:13.5px;">Withdraw ${order.asset === "TUSD" ? "test TUSD" : "test CKB"} to my wallet</strong>
                       <span class="pill pill-neutral">${order.asset === "TUSD" ? "xUDT L1" : "MIN 61 CKB"}</span>
                     </div>
                     <p class="muted" style="margin:0 0 8px;font-size:12px;">
                       Settled funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong> from a testnet float <code>[DISCLOSED]</code>.
                     </p>
                     ${
                       order.autoForwardStatus === "FAILED_FALLBACK"
                         ? `<div class="banner banner-warn" style="margin:0 0 8px;"><strong>Auto-forward fallback:</strong> ${order.autoForwardError || "Auto-forward did not complete."} Your settled balance is held safely below until withdrawn.</div>`
                         : ""
                     }
                     ${payout?.status === "FAILED" && payout?.error && order.autoForwardStatus !== "FAILED_FALLBACK" ? `<div class="banner banner-danger" style="margin:0 0 8px;">${payout.error}</div>` : ""}
                     <div class="field" style="margin-bottom:8px;">
                       <input id="withdraw-addr-input" class="mono" value="${order.payoutAddress ? order.payoutAddress.replace(/"/g, "&quot;") : ""}" ${order.payoutAddress ? "readonly" : ""} placeholder="ckt1... (CKB testnet address)" aria-label="CKB testnet payout address" />
                     </div>
                     <div class="btn-row" style="margin-top:0;">
                       <button class="btn btn-primary" id="btn-withdraw-ckb" type="button">Withdraw to my wallet</button>
                       ${order.payoutAddress ? "" : `<button class="btn" id="btn-use-demo-addr" type="button">Use demo address [DEMO ADDRESS]</button>`}
                     </div>
                     <div id="withdraw-feedback"></div>
                   </div>`
            }
            <div class="btn-row">
              <a class="btn" href="${waShareUrl(waReleasedMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share on WhatsApp</a>
              <a class="btn" href="#/seller">My seller slips</a>
              <a class="btn" href="#/verify">Public /verify</a>
            </div>
          `
line 2453
`<div style="background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-card);padding:12px 14px;margin:10px 0;" id="withdraw-box">
                     <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                       <strong style="font-size:13.5px;">Withdraw ${order.asset === "TUSD" ? "test TUSD" : "test CKB"} to my wallet</strong>
                       <span class="pill pill-neutral">${order.asset === "TUSD" ? "xUDT L1" : "MIN 61 CKB"}</span>
                     </div>
                     <p class="muted" style="margin:0 0 8px;font-size:12px;">
                       Settled funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong> from a testnet float <code>[DISCLOSED]</code>.
                     </p>
                     ${
                       order.autoForwardStatus === "FAILED_FALLBACK"
                         ? `<div class="banner banner-warn" style="margin:0 0 8px;"><strong>Auto-forward fallback:</strong> ${order.autoForwardError || "Auto-forward did not complete."} Your settled balance is held safely below until withdrawn.</div>`
                         : ""
                     }
                     ${payout?.status === "FAILED" && payout?.error && order.autoForwardStatus !== "FAILED_FALLBACK" ? `<div class="banner banner-danger" style="margin:0 0 8px;">${payout.error}</div>` : ""}
                     <div class="field" style="margin-bottom:8px;">
                       <input id="withdraw-addr-input" class="mono" value="${order.payoutAddress ? order.payoutAddress.replace(/"/g, "&quot;") : ""}" ${order.payoutAddress ? "readonly" : ""} placeholder="ckt1... (CKB testnet address)" aria-label="CKB testnet payout address" />
                     </div>
                     <div class="btn-row" style="margin-top:0;">
                       <button class="btn btn-primary" id="btn-withdraw-ckb" type="button">Withdraw to my wallet</button>
                       ${order.payoutAddress ? "" : `<button class="btn" id="btn-use-demo-addr" type="button">Use demo address [DEMO ADDRESS]</button>`}
                     </div>
                     <div id="withdraw-feedback"></div>
                   </div>`
line 2456
"xUDT L1"
line 2466
`<div class="banner banner-danger" style="margin:0 0 8px;">${payout.error}</div>`
line 2520
`<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${s.text}</span></div>`
line 2543
`<div class="banner banner-danger">Seller secret S₁ is stored only in the browser that created this order (server never received S₁ before dispatch).</div>`
line 2557
`<div class="banner banner-danger">${err.message}</div>`
line 2579
`<div class="banner banner-danger">${err.message}</div>`
line 2652
`<div class="banner banner-danger" id="payment-unavailable-banner" style="margin:0 0 10px;"><strong>Payment verification unavailable — DO NOT HAND OVER PARCEL.</strong> ${err.message}</div>`
line 2678
"<strong>Rejected locally (Fiber not called):</strong> Code does not match <code>H₂</code>. Do NOT hand over the parcel."
line 2712
`<strong>Settlement rejected — DO NOT hand over parcel:</strong> ${err.message}`
line 2724
`<strong>Invariant Held!</strong> Fiber rejected wrong code with <code>${err.payload?.fiberCode ?? "error"}: ${err.message}</code>. Funds remain <strong>LOCKED</strong>.`
line 2779
`<div class="banner banner-danger">${err.message}</div>`
```

### After

```text
line 2713
`
      ${renderOrderStepTracker(order, "seller", payout)}
      <article class="waybill" aria-label="Seller dispatch slip for ${escapeHtml(order.itemName)}">
        ${isLocked ? `<div class="waybill-staple" aria-hidden="true"></div>` : ""}
        <div class="waybill-body">
          <div class="waybill-top">
            <div class="waybill-meta">
              <strong>CARLY DISPATCH SLIP · SELLER COPY</strong>
              SLIP #${order.id.slice(-8).toUpperCase()} · ${windowHours}H WINDOW
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:5px;">
              <span class="test-mode-stamp">TEST MODE</span>
              ${stampHtml}
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div>
              <p class="waybill-item">${escapeHtml(order.itemName)}</p>
              <p class="waybill-seller">
                Seller: <strong>${escapeHtml(order.sellerHandle)}</strong> ·
                ${sellerAuthorized ? "Verified seller link" : "Settle-by-code"}
              </p>
            </div>
            <img src="/art/carly-locked.png" alt="" class="spot-art-sm" width="52" height="52" />
          </div>

          <div class="waybill-amount-row">
            <span class="waybill-amount-label">${amountLabel}</span>
            <span class="waybill-amount-val tabular">${amtLabel}</span>
          </div>

          ${
            depLabel
              ? `<div class="dispatch-box">
                  <span class="dispatch-box-label">Seller's dispatch deposit (${order.depositStatus})</span>
                  <span class="dispatch-box-amount tabular">${depLabel}</span>
                </div>
                ${
                  order.depositStatus === "LOCKED" && sellerAuthorized
                    ? `<div class="inline-actions" style="justify-content:flex-start;margin-top:2px;">
                         <button id="btn-dispatch" type="button" style="color:var(--ink);font-weight:600;">Mark dispatched &amp; claim deposit (${depLabel}) →</button>
                       </div>
                       <div id="dispatch-feedback"></div>`
                    : isDispatched
                      ? `<div class="inline-actions" style="justify-content:flex-start;margin-top:2px;">
                           <a href="${waShareUrl(waDispatchedMsg)}" target="_blank" rel="noopener" style="color:var(--ink);font-weight:600;">${WA_ICON_SVG}Share on WhatsApp (Dispatched) →</a>
                         </div>`
                      : ""
                }`
              : ""
          }
        </div>

        <div class="perforation">
          <span class="perforation-tag">${perfTag}</span>
        </div>

        <div class="waybill-stub ${isVoid ? "stub-detached" : ""}">
          ${
            isLocked
              ? `
            <div class="stub-header">
              <span>Check buyer's delivery code locally</span>
              <span>Awaiting handover</span>
            </div>
            <div class="field" style="margin-bottom:8px;">
              <input id="code-input" class="mono" value="${scannedCode ? scannedCode.replace(/"/g, "&quot;") : ""}" placeholder="CARLY-XXXX-XXXX-XXXX-XXXX" aria-label="Buyer's delivery code" />
            </div>
            <div id="local-code-check"></div>
            <button class="btn btn-primary btn-full" id="btn-settle" type="button">Confirm payment &amp; authorize handover</button>
            <div class="inline-actions">
              ${sellerAuthorized ? `<button id="btn-rider-link" type="button">Create rider link (handover only)</button>` : ""}
              <button id="btn-wrong" type="button">Judge proof: send wrong code to Fiber</button>
              <button id="btn-cancel" class="danger-link" type="button">Void slip &amp; refund</button>
            </div>
            <div id="rider-link-box"></div>
            <div id="seller-feedback"></div>
          `
              : isReleased
                ? `
            <div class="stub-header">
              <span>Handover authorized</span>
              <span>Payment confirmed in ${order.metrics.settleMs ?? "—"} ms</span>
            </div>
            <div class="banner banner-ok" id="handover-authorized-banner">
              <strong>Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL.</strong>
              <br/><span>Funds released to your balance.</span>
              ${
                order.platformFeeDisplay > 0
                  ? `<br/><span>Carly fee (0.5% on goods): <strong>${order.platformFeeDisplay} ${order.asset === "TUSD" ? "test TUSD" : "test CKB"}</strong> · 0% on dispatch deposit.</span>`
                  : ""
              }
            </div>
            ${
              payout && (payout.status === "SENT" || payout.status === "CONFIRMED")
                ? `<div class="banner banner-ok" id="payout-result-box">
                     <strong>${payout.autoForwarded ? "Auto-forwarded at settlement" : "Withdrawal"} (${payout.status}):</strong> ${payout.netAmountDisplay ?? payout.netAmountCkb} ${payout.assetUnit || (order.asset === "TUSD" ? "test TUSD" : "test CKB")} sent to your wallet${payout.isDemoAddress ? " <code>[DEMO ADDRESS]</code>" : ""}.<br/>
                     Tx: <a href="${payout.explorerUrl}" target="_blank" rel="noopener" class="mono">${payout.txHash}</a>
                   </div>`
                : `<div style="background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-card);padding:12px 14px;margin:10px 0;" id="withdraw-box">
                     <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                       <strong style="font-size:13.5px;">Withdraw ${order.asset === "TUSD" ? "test TUSD" : "test CKB"} to my wallet</strong>
                       <span class="pill pill-neutral">${order.asset === "TUSD" ? "TEST DOLLAR PAYOUT" : "MIN 61 CKB"}</span>
                     </div>
                     <p class="muted" style="margin:0 0 8px;font-size:12px;">
                       Settled funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong> from a testnet float <code>[DISCLOSED]</code>.
                     </p>
                     ${
                       order.autoForwardStatus === "FAILED_FALLBACK"
                         ? `<div class="banner banner-warn" style="margin:0 0 8px;"><strong>Auto-forward fallback:</strong> ${order.autoForwardError || "Auto-forward did not complete."} Your settled balance is held safely below until withdrawn.</div>`
                         : ""
                     }
                     ${payout?.status === "FAILED" && payout?.error && order.autoForwardStatus !== "FAILED_FALLBACK" ? `<div class="banner banner-danger" style="margin:0 0 8px;">${escapeHtml(payout.error)}</div>` : ""}
                     <div class="field" style="margin-bottom:8px;">
                       <input id="withdraw-addr-input" class="mono" value="${order.payoutAddress ? order.payoutAddress.replace(/"/g, "&quot;") : ""}" ${order.payoutAddress ? "readonly" : ""} placeholder="ckt1... (CKB testnet address)" aria-label="CKB testnet payout address" />
                     </div>
                     <div class="btn-row" style="margin-top:0;">
                       <button class="btn btn-primary" id="btn-withdraw-ckb" type="button">Withdraw to my wallet</button>
                       ${order.payoutAddress ? "" : `<button class="btn" id="btn-use-demo-addr" type="button">Use demo address [DEMO ADDRESS]</button>`}
                     </div>
                     <div id="withdraw-feedback"></div>
                   </div>`
            }
            <div class="btn-row">
              <a class="btn" href="${waShareUrl(waReleasedMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share on WhatsApp</a>
              <a class="btn" href="#/seller">My seller slips</a>
              <a class="btn" href="#/verify">Public /verify</a>
            </div>
          `
                : `
            <div class="stub-header">
              <span>${isVoid ? "RETURN PARCEL — Do NOT hand over" : "Delivery code"}</span>
              <span>${isVoid ? statusBadge : "Not yet locked"}</span>
            </div>
            ${
              isVoid
                ? `<div class="banner banner-danger" style="margin:0 0 12px;"><strong>Return parcel to seller.</strong> Slip ${statusBadge.toLowerCase()} — locked goods funds (${formatAssetAmount(order, "goods")}) were returned to the buyer.</div>`
                : `<p class="muted" style="margin:0 0 12px;font-size:0.88rem;">Share the buyer slip link so the buyer can lock funds before you dispatch.</p>`
            }
            <div class="btn-row">
              <a class="btn btn-primary" href="#/pay/${order.id}">Open buyer slip</a>
              <a class="btn" href="#/seller">My seller slips</a>
              <button class="btn" id="btn-refresh" type="button">Refresh live status</button>
            </div>
          `
          }
        </div>

        <div class="waybill-foot">
          <a href="#/seller">My seller slips</a>
          <a href="#/how-it-works">How it works</a>
        </div>
      </article>

      ${renderFiberProofDrawer(order, latestAnchorCache)}

      <details class="settings-drawer">
        <summary>Neutral party statements &amp; custody note</summary>
        <div class="settings-body">
          <div class="kv"><span>Order ID</span><span class="mono">${order.id}</span></div>
          <div class="banner banner-warn">
            <strong>Custody Disclosure [DISCLOSED]:</strong> The buyer’s goods payment stays locked until the buyer shares their delivery code. Settled seller funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong> from a testnet float. No arbitration by design — expiry, neutral record, and statements only.
          </div>
          <h3 style="margin-top:14px;">Neutral Party Statements</h3>
          ${
            (order.statements || []).length
              ? order.statements.map((s) => `<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${escapeHtml(s.text)}</span></div>`).join("")
              : `<p class="muted" style="margin:0 0 10px;font-size:0.86rem;">No statements attached yet.</p>`
          }
          ${
            sellerAuthorized
              ? `<div class="field" style="margin-top:10px;">
                   <label>Attach Seller Statement (max 280 chars)</label>
                   <input id="stmt-input" maxlength="280" placeholder="e.g., Dispatched via rider #442 at 14:15" />
                 </div>
                 <div class="btn-row"><button class="btn" id="btn-seller-stmt" type="button">Attach Neutral Statement</button></div>
                 <div id="stmt-fb"></div>`
              : ""
          }
        </div>
      </details>
    `
line 2774
`
            <div class="stub-header">
              <span>Check buyer's delivery code locally</span>
              <span>Awaiting handover</span>
            </div>
            <div class="field" style="margin-bottom:8px;">
              <input id="code-input" class="mono" value="${scannedCode ? scannedCode.replace(/"/g, "&quot;") : ""}" placeholder="CARLY-XXXX-XXXX-XXXX-XXXX" aria-label="Buyer's delivery code" />
            </div>
            <div id="local-code-check"></div>
            <button class="btn btn-primary btn-full" id="btn-settle" type="button">Confirm payment &amp; authorize handover</button>
            <div class="inline-actions">
              ${sellerAuthorized ? `<button id="btn-rider-link" type="button">Create rider link (handover only)</button>` : ""}
              <button id="btn-wrong" type="button">Judge proof: send wrong code to Fiber</button>
              <button id="btn-cancel" class="danger-link" type="button">Void slip &amp; refund</button>
            </div>
            <div id="rider-link-box"></div>
            <div id="seller-feedback"></div>
          `
line 2785
`<button id="btn-rider-link" type="button">Create rider link (handover only)</button>`
line 2793
`
            <div class="stub-header">
              <span>Handover authorized</span>
              <span>Payment confirmed in ${order.metrics.settleMs ?? "—"} ms</span>
            </div>
            <div class="banner banner-ok" id="handover-authorized-banner">
              <strong>Payment confirmed on Fiber — SAFE TO HAND OVER PARCEL.</strong>
              <br/><span>Funds released to your balance.</span>
              ${
                order.platformFeeDisplay > 0
                  ? `<br/><span>Carly fee (0.5% on goods): <strong>${order.platformFeeDisplay} ${order.asset === "TUSD" ? "test TUSD" : "test CKB"}</strong> · 0% on dispatch deposit.</span>`
                  : ""
              }
            </div>
            ${
              payout && (payout.status === "SENT" || payout.status === "CONFIRMED")
                ? `<div class="banner banner-ok" id="payout-result-box">
                     <strong>${payout.autoForwarded ? "Auto-forwarded at settlement" : "Withdrawal"} (${payout.status}):</strong> ${payout.netAmountDisplay ?? payout.netAmountCkb} ${payout.assetUnit || (order.asset === "TUSD" ? "test TUSD" : "test CKB")} sent to your wallet${payout.isDemoAddress ? " <code>[DEMO ADDRESS]</code>" : ""}.<br/>
                     Tx: <a href="${payout.explorerUrl}" target="_blank" rel="noopener" class="mono">${payout.txHash}</a>
                   </div>`
                : `<div style="background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-card);padding:12px 14px;margin:10px 0;" id="withdraw-box">
                     <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                       <strong style="font-size:13.5px;">Withdraw ${order.asset === "TUSD" ? "test TUSD" : "test CKB"} to my wallet</strong>
                       <span class="pill pill-neutral">${order.asset === "TUSD" ? "TEST DOLLAR PAYOUT" : "MIN 61 CKB"}</span>
                     </div>
                     <p class="muted" style="margin:0 0 8px;font-size:12px;">
                       Settled funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong> from a testnet float <code>[DISCLOSED]</code>.
                     </p>
                     ${
                       order.autoForwardStatus === "FAILED_FALLBACK"
                         ? `<div class="banner banner-warn" style="margin:0 0 8px;"><strong>Auto-forward fallback:</strong> ${order.autoForwardError || "Auto-forward did not complete."} Your settled balance is held safely below until withdrawn.</div>`
                         : ""
                     }
                     ${payout?.status === "FAILED" && payout?.error && order.autoForwardStatus !== "FAILED_FALLBACK" ? `<div class="banner banner-danger" style="margin:0 0 8px;">${escapeHtml(payout.error)}</div>` : ""}
                     <div class="field" style="margin-bottom:8px;">
                       <input id="withdraw-addr-input" class="mono" value="${order.payoutAddress ? order.payoutAddress.replace(/"/g, "&quot;") : ""}" ${order.payoutAddress ? "readonly" : ""} placeholder="ckt1... (CKB testnet address)" aria-label="CKB testnet payout address" />
                     </div>
                     <div class="btn-row" style="margin-top:0;">
                       <button class="btn btn-primary" id="btn-withdraw-ckb" type="button">Withdraw to my wallet</button>
                       ${order.payoutAddress ? "" : `<button class="btn" id="btn-use-demo-addr" type="button">Use demo address [DEMO ADDRESS]</button>`}
                     </div>
                     <div id="withdraw-feedback"></div>
                   </div>`
            }
            <div class="btn-row">
              <a class="btn" href="${waShareUrl(waReleasedMsg)}" target="_blank" rel="noopener">${WA_ICON_SVG}Share on WhatsApp</a>
              <a class="btn" href="#/seller">My seller slips</a>
              <a class="btn" href="#/verify">Public /verify</a>
            </div>
          `
line 2813
`<div style="background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-card);padding:12px 14px;margin:10px 0;" id="withdraw-box">
                     <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                       <strong style="font-size:13.5px;">Withdraw ${order.asset === "TUSD" ? "test TUSD" : "test CKB"} to my wallet</strong>
                       <span class="pill pill-neutral">${order.asset === "TUSD" ? "TEST DOLLAR PAYOUT" : "MIN 61 CKB"}</span>
                     </div>
                     <p class="muted" style="margin:0 0 8px;font-size:12px;">
                       Settled funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong> from a testnet float <code>[DISCLOSED]</code>.
                     </p>
                     ${
                       order.autoForwardStatus === "FAILED_FALLBACK"
                         ? `<div class="banner banner-warn" style="margin:0 0 8px;"><strong>Auto-forward fallback:</strong> ${order.autoForwardError || "Auto-forward did not complete."} Your settled balance is held safely below until withdrawn.</div>`
                         : ""
                     }
                     ${payout?.status === "FAILED" && payout?.error && order.autoForwardStatus !== "FAILED_FALLBACK" ? `<div class="banner banner-danger" style="margin:0 0 8px;">${escapeHtml(payout.error)}</div>` : ""}
                     <div class="field" style="margin-bottom:8px;">
                       <input id="withdraw-addr-input" class="mono" value="${order.payoutAddress ? order.payoutAddress.replace(/"/g, "&quot;") : ""}" ${order.payoutAddress ? "readonly" : ""} placeholder="ckt1... (CKB testnet address)" aria-label="CKB testnet payout address" />
                     </div>
                     <div class="btn-row" style="margin-top:0;">
                       <button class="btn btn-primary" id="btn-withdraw-ckb" type="button">Withdraw to my wallet</button>
                       ${order.payoutAddress ? "" : `<button class="btn" id="btn-use-demo-addr" type="button">Use demo address [DEMO ADDRESS]</button>`}
                     </div>
                     <div id="withdraw-feedback"></div>
                   </div>`
line 2816
"TEST DOLLAR PAYOUT"
line 2826
`<div class="banner banner-danger" style="margin:0 0 8px;">${escapeHtml(payout.error)}</div>`
line 2880
`<div class="kv"><span><strong>${s.role.toUpperCase()}</strong> (${s.timestamp.slice(0, 19)}Z)</span><span>${escapeHtml(s.text)}</span></div>`
line 2897
"btn-rider-link"
line 2900
"rider-link-box"
line 2903
`/api/orders/${order.id}/rider-link`
line 2904
`${location.origin}${location.pathname}#/rider/${order.id}#rt=${riderToken}`
line 2905
`Carly delivery handover link for "${order.itemName}" (${formatAssetAmount(order)}). Wait for SAFE TO HAND OVER before leaving the parcel: ${riderUrl}`
line 2907
`<div class="banner banner-info" style="margin-top:8px;font-size:12.5px;">
              <strong>Rider handover link (cannot cancel or withdraw):</strong>
              <div class="mono" style="word-break:break-all;margin:4px 0;">${riderUrl}</div>
              <a class="btn btn-full" href="${waShareUrl(waRiderMsg)}" target="_blank" rel="noopener" style="margin-top:6px;">${WA_ICON_SVG}Send rider link on WhatsApp</a>
            </div>`
line 2914
`<div class="banner banner-danger" style="margin-top:8px;">${escapeHtml(err.message)}</div>`
line 2927
`<div class="banner banner-danger">Use the browser that created this order to confirm dispatch. Its private dispatch key stays on that device until you send the parcel.</div>`
line 2941
`<div class="banner banner-danger">${escapeHtml(err.message)}</div>`
line 2963
`<div class="banner banner-danger">${escapeHtml(err.message)}</div>`
line 3041
`<div class="banner banner-danger" id="payment-unavailable-banner" style="margin:0 0 10px;"><strong>Payment verification unavailable — DO NOT HAND OVER PARCEL.</strong> ${escapeHtml(err.message)}</div>`
line 3072
"<strong>Invalid code:</strong> That code does not match this order. Do NOT hand over the parcel."
line 3111
`<strong>Settlement rejected — DO NOT hand over parcel:</strong> ${escapeHtml(err.message)}`
line 3123
`<strong>Invariant Held!</strong> Fiber rejected wrong code with <code>${err.payload?.fiberCode ?? "error"}: ${escapeHtml(err.message)}</code>. Funds remain <strong>LOCKED</strong>.`
line 3178
`<div class="banner banner-danger">${escapeHtml(err.message)}</div>`
```

## renderReplayView

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## verifyEventsInBrowser

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## verifyAnchorOnCkb

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## verifyPayoutsOnCkb

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
```

## computeSellerAggregatesBrowser

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 2979
"ORDER_CREATED"
line 2985
"GOODS_HOLD_SETTLED"
line 2986
"GOODS_HOLD_CANCELLED"
line 2986
"ORDER_CANCELLED"
line 2987
"GOODS_HOLD_EXPIRED_UNREVEALED"
line 2988
"HANDOVER_ATTEMPT"
```

### After

```text
```

## renderSellerAggregatesCard

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 3010
`
    <div class="card" id="seller-aggregates-card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <h2 style="margin:0;">Per-Seller Public Record</h2>
        <span class="pill pill-neutral">NO BUYER IDENTITY SHOWN</span>
      </div>
      <p class="muted" style="margin-top:0;font-size:13px;">
        Aggregated directly in your browser from the hash-chained log. Counts neutral outcomes only (no fault labels, no buyer identity).
      </p>
      ${
        rows.length === 0
          ? `<p class="muted">No completed or closed seller orders logged yet.</p>`
          : `<div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr><th>Seller</th><th>Settled</th><th>Cancelled / Expired</th><th>Expired after handover attempt</th></tr>
                </thead>
                <tbody>
                  ${rows.map((r) => `
                    <tr>
                      <td><strong>${r.sellerHandle}</strong></td>
                      <td class="mono">${r.settled}</td>
                      <td class="mono">${r.cancelledOrExpired}</td>
                      <td class="mono">${r.expiredAfterHandoverAttempt}</td>
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>`
      }
    </div>
  `
line 3022
`<div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr><th>Seller</th><th>Settled</th><th>Cancelled / Expired</th><th>Expired after handover attempt</th></tr>
                </thead>
                <tbody>
                  ${rows.map((r) => `
                    <tr>
                      <td><strong>${r.sellerHandle}</strong></td>
                      <td class="mono">${r.settled}</td>
                      <td class="mono">${r.cancelledOrExpired}</td>
                      <td class="mono">${r.expiredAfterHandoverAttempt}</td>
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>`
line 3028
`
                    <tr>
                      <td><strong>${r.sellerHandle}</strong></td>
                      <td class="mono">${r.settled}</td>
                      <td class="mono">${r.cancelledOrExpired}</td>
                      <td class="mono">${r.expiredAfterHandoverAttempt}</td>
                    </tr>`
```

### After

```text
line 3375
`
    <div class="card" id="seller-aggregates-card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <h2 style="margin:0;">Per-Seller Public Record</h2>
        <span class="pill pill-neutral">PROTOCOL-PROVABLE OUTCOMES ONLY</span>
      </div>
      <p class="muted" style="margin-top:0;font-size:13px;">
        Computed directly in your browser using the shared <code>computeSellerAggregates()</code> logic. Excludes benchmark and hosted demo-buyer orders from settled counts (shown separately). No buyer identity is shown.
      </p>
      ${
        rows.length === 0
          ? `<p class="muted">No completed or closed seller orders logged yet.</p>`
          : `<div class="table-wrap" tabindex="0" role="region" aria-label="Order records">
              <table class="data-table">
                <thead>
                  <tr><th>Seller</th><th>Settled (own wallet)</th><th>Refunded (pre-dispatch)</th><th>Refunded (post-dispatch)</th><th>Demo orders</th></tr>
                </thead>
                <tbody>
                  ${rows.map((r) => `
                    <tr>
                      <td>
                        ${
                          r.sellerId
                            ? `<a href="#/s/${r.sellerId}" class="mono" style="text-decoration:underline;">${r.sellerId.slice(0, 12)}…</a> <span class="muted">(${escapeHtml(r.sellerHandle || "unnamed")} · self-declared)</span>`
                            : `<strong>${escapeHtml(r.sellerHandle || "unknown")}</strong> <span class="pill pill-neutral" style="font-size:10px;">legacy, unverified</span>`
                        }
                      </td>
                      <td class="mono">${r.settled}</td>
                      <td class="mono">${r.refundedBeforeDispatch}</td>
                      <td class="mono">${r.refundedAfterDispatch}</td>
                      <td class="mono">${r.demoOrders}</td>
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>`
      }
    </div>
  `
line 3387
`<div class="table-wrap" tabindex="0" role="region" aria-label="Order records">
              <table class="data-table">
                <thead>
                  <tr><th>Seller</th><th>Settled (own wallet)</th><th>Refunded (pre-dispatch)</th><th>Refunded (post-dispatch)</th><th>Demo orders</th></tr>
                </thead>
                <tbody>
                  ${rows.map((r) => `
                    <tr>
                      <td>
                        ${
                          r.sellerId
                            ? `<a href="#/s/${r.sellerId}" class="mono" style="text-decoration:underline;">${r.sellerId.slice(0, 12)}…</a> <span class="muted">(${escapeHtml(r.sellerHandle || "unnamed")} · self-declared)</span>`
                            : `<strong>${escapeHtml(r.sellerHandle || "unknown")}</strong> <span class="pill pill-neutral" style="font-size:10px;">legacy, unverified</span>`
                        }
                      </td>
                      <td class="mono">${r.settled}</td>
                      <td class="mono">${r.refundedBeforeDispatch}</td>
                      <td class="mono">${r.refundedAfterDispatch}</td>
                      <td class="mono">${r.demoOrders}</td>
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>`
line 3393
`
                    <tr>
                      <td>
                        ${
                          r.sellerId
                            ? `<a href="#/s/${r.sellerId}" class="mono" style="text-decoration:underline;">${r.sellerId.slice(0, 12)}…</a> <span class="muted">(${escapeHtml(r.sellerHandle || "unnamed")} · self-declared)</span>`
                            : `<strong>${escapeHtml(r.sellerHandle || "unknown")}</strong> <span class="pill pill-neutral" style="font-size:10px;">legacy, unverified</span>`
                        }
                      </td>
                      <td class="mono">${r.settled}</td>
                      <td class="mono">${r.refundedBeforeDispatch}</td>
                      <td class="mono">${r.refundedAfterDispatch}</td>
                      <td class="mono">${r.demoOrders}</td>
                    </tr>`
line 3398
`<a href="#/s/${r.sellerId}" class="mono" style="text-decoration:underline;">${r.sellerId.slice(0, 12)}…</a> <span class="muted">(${escapeHtml(r.sellerHandle || "unnamed")} · self-declared)</span>`
line 3398
"unnamed"
line 3399
`<strong>${escapeHtml(r.sellerHandle || "unknown")}</strong> <span class="pill pill-neutral" style="font-size:10px;">legacy, unverified</span>`
line 3399
"unknown"
```

## renderVerifyView

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 3058
`<div class="shell-wide">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h1>Public Tamper-Evident Verification Log</h1>
          <span class="pill ${overallOk ? "pill-ok" : "pill-danger"}" id="verify-badge">
            ${overallOk ? `VERIFIED (${check.eventCount}/${check.eventCount} events, ${check.preimageChecks}/${check.preimageChecks} preimages)` : "TAMPER DETECTED"}
          </span>
        </div>
        <p class="muted">
          <strong>Invariant 6 Scope:</strong> This log provides <strong>tamper-evidence of published records</strong> (and on-chain CKB testnet anchor commitment) — it is not standalone proof of an off-chain Fiber payment.
          Your browser independently recomputes every <code>entryHash = sha256(prevHash | payload)</code>, checks <code>sha256(S) == paymentHash</code>, and verifies the latest CKB Testnet anchor tx via <code>get_transaction</code>.
        </p>
        ${
          check.ok
            ? `<div class="banner banner-ok" id="verify-result"><strong>CHAIN MATCH:</strong> All ${check.eventCount} hash-chained protocol events and ${check.preimageChecks} revealed preimages verified in this browser.</div>`
            : `<div class="banner banner-danger" id="verify-result"><strong>TAMPER DETECTED:</strong> ${check.failures.join(" · ")}</div>`
        }
        ${
          anchorCheck.present
            ? `<div class="banner ${anchorCheck.ok ? "banner-ok" : "banner-danger"}" id="anchor-result">
                 <strong>${anchorCheck.detail}</strong><br/>
                 CKB Testnet Tx: <a href="${anchor.explorerUrl}" target="_blank" rel="noopener" class="mono">${anchor.txHash}</a>
               </div>`
            : `<div class="banner banner-warn" id="anchor-result">No CKB testnet anchor tx recorded yet.</div>`
        }
        <div class="btn-row">
          <button class="btn btn-warn" id="btn-tamper-test" type="button">${tampered ? "Restore Real Log" : "Tamper Test (Mutate Record & Break Anchor)"}</button>
          <a class="btn" href="#/benchmarks">View Harness Benchmarks</a>
          <a class="btn" href="#/how-it-works">How It Works</a>
          <a class="btn" href="#/">Back to Dispatch Slip</a>
        </div>
      </div>

      <div class="stat-strip">
        <div class="metric-box">
          <div class="metric-val">${stats.productOrders?.totalOrders ?? stats.totalOrders}</div>
          <div class="metric-label">product orders · ${stats.productOrders?.settled ?? 0} settled, ${stats.productOrders?.cancelled ?? 0} cancelled</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">${stats.productOrders?.medianLockMs ?? "—"} ms</div>
          <div class="metric-label">median lock · ${stats.productOrders?.medianSettleMs ?? "—"} ms settle · ${stats.productOrders?.medianCancelMs ?? "—"} ms cancel</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">${stats.benchmarkOrders?.totalOrders ?? 0}</div>
          <div class="metric-label">separated benchmark runs (${stats.benchmarkOrders?.settled ?? 0} settled)</div>
        </div>
      </div>
      ${stats.hubVolumeUsage ? `<div class="card"><div class="kv"><span>Hub Volume (/data) — Alert Threshold 70%</span><span><code>${stats.hubVolumeUsage.usedMB} MB / ${stats.hubVolumeUsage.totalMB} MB</code> (${stats.hubVolumeUsage.usedPct ?? "—"}%) ${stats.hubVolumeAlert?.triggered ? '<span class="pill pill-danger">VOLUME ALERT >=70%</span>' : '<span class="pill pill-ok">OK</span>'}</span></div></div>` : ""}

      ${renderSellerAggregatesCard(events)}

      <div class="card">
        <h2>Hash-Chained Protocol Event Log (${events.length} total)</h2>
        ${
          events.length === 0
            ? `<p class="muted">No protocol events recorded yet.</p>`
            : `<div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Seq</th>
                      <th>Event</th>
                      <th>Timestamp (UTC)</th>
                      <th>Prev Hash</th>
                      <th>Entry Hash</th>
                      <th>Preimage Proof</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${events
                      .slice(-25)
                      .reverse()
                      .map(
                        (e) => `
                      <tr>
                        <td class="mono"><strong>#${e.seq}</strong></td>
                        <td><span class="pill pill-neutral">${e.type}</span></td>
                        <td class="mono">${e.timestamp.slice(0, 19)}Z</td>
                        <td class="mono">${String(e.prevHash || "").slice(0, 14)}…</td>
                        <td class="mono">${String(e.entryHash || "").slice(0, 16)}…</td>
                        <td>${
                          e.preimage
                            ? `<span class="pill pill-ok">sha256(S) == H</span>`
                            : e.txHash && payoutChecks.has(e.txHash)
                              ? `<a href="${payoutChecks.get(e.txHash).explorerUrl || "#"}" target="_blank" rel="noopener"><span class="pill ${payoutChecks.get(e.txHash).ok ? "pill-ok" : "pill-danger"}">${payoutChecks.get(e.txHash).badge}</span></a>`
                              : `<span class="muted">—</span>`
                        }</td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    </div>`
line 3077
`<div class="banner ${anchorCheck.ok ? "banner-ok" : "banner-danger"}" id="anchor-result">
                 <strong>${anchorCheck.detail}</strong><br/>
                 CKB Testnet Tx: <a href="${anchor.explorerUrl}" target="_blank" rel="noopener" class="mono">${anchor.txHash}</a>
               </div>`
line 3114
`<div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Seq</th>
                      <th>Event</th>
                      <th>Timestamp (UTC)</th>
                      <th>Prev Hash</th>
                      <th>Entry Hash</th>
                      <th>Preimage Proof</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${events
                      .slice(-25)
                      .reverse()
                      .map(
                        (e) => `
                      <tr>
                        <td class="mono"><strong>#${e.seq}</strong></td>
                        <td><span class="pill pill-neutral">${e.type}</span></td>
                        <td class="mono">${e.timestamp.slice(0, 19)}Z</td>
                        <td class="mono">${String(e.prevHash || "").slice(0, 14)}…</td>
                        <td class="mono">${String(e.entryHash || "").slice(0, 16)}…</td>
                        <td>${
                          e.preimage
                            ? `<span class="pill pill-ok">sha256(S) == H</span>`
                            : e.txHash && payoutChecks.has(e.txHash)
                              ? `<a href="${payoutChecks.get(e.txHash).explorerUrl || "#"}" target="_blank" rel="noopener"><span class="pill ${payoutChecks.get(e.txHash).ok ? "pill-ok" : "pill-danger"}">${payoutChecks.get(e.txHash).badge}</span></a>`
                              : `<span class="muted">—</span>`
                        }</td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
```

### After

```text
line 3581
`<div class="shell-wide">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h1>Public Tamper-Evident Verification Log</h1>
          <span class="pill ${overallOk ? "pill-ok" : "pill-danger"}" id="verify-badge">
            ${overallOk ? `VERIFIED (${check.eventCount}/${check.eventCount} events, ${check.preimageChecks}/${check.preimageChecks} preimages)` : "TAMPER DETECTED"}
          </span>
        </div>
        <p class="muted">
          <strong>Invariant 6 Scope:</strong> This log provides <strong>tamper-evidence of published records</strong> (and on-chain CKB testnet anchor commitment) — it is not standalone proof of an off-chain Fiber payment.
          Your browser independently recomputes every <code>entryHash = sha256(prevHash | payload)</code>, checks <code>sha256(S) == paymentHash</code>, and verifies the latest CKB Testnet anchor tx via <code>get_transaction</code>.
        </p>
        ${
          check.ok
            ? `<div class="banner banner-ok" id="verify-result"><strong>CHAIN MATCH:</strong> All ${check.eventCount} hash-chained protocol events and ${check.preimageChecks} revealed preimages verified in this browser.</div>`
            : `<div class="banner banner-danger" id="verify-result"><strong>TAMPER DETECTED:</strong> ${check.failures.join(" · ")}</div>`
        }
        ${
          anchorCheck.present
            ? `<div class="banner ${anchorCheck.ok ? "banner-ok" : "banner-danger"}" id="anchor-result">
                 <strong>${escapeHtml(anchorCheck.detail)}</strong><br/>
                 CKB Testnet Tx: <a href="${anchor.explorerUrl}" target="_blank" rel="noopener" class="mono">${anchor.txHash}</a>
               </div>`
            : `<div class="banner banner-warn" id="anchor-result">No CKB testnet anchor tx recorded yet.</div>`
        }
        <div class="btn-row">
          <button class="btn btn-warn" id="btn-tamper-test" type="button">${tampered ? "Restore Real Log" : "Tamper Test (Mutate Record & Break Anchor)"}</button>
          <a class="btn" href="#/benchmarks">View Harness Benchmarks</a>
          <a class="btn" href="#/how-it-works">How It Works</a>
          <a class="btn" href="#/">Back to Dispatch Slip</a>
        </div>
      </div>

      <div class="stat-strip">
        <div class="metric-box">
          <div class="metric-val">${stats.productOrders?.totalOrders ?? stats.totalOrders}</div>
          <div class="metric-label">product orders · ${stats.productOrders?.settled ?? 0} settled, ${stats.productOrders?.cancelled ?? 0} cancelled</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">${stats.productOrders?.medianLockMs ?? "—"} ms</div>
          <div class="metric-label">median lock · ${stats.productOrders?.medianSettleMs ?? "—"} ms settle · ${stats.productOrders?.medianCancelMs ?? "—"} ms cancel</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">${stats.benchmarkOrders?.totalOrders ?? 0}</div>
          <div class="metric-label">separated benchmark runs (${stats.benchmarkOrders?.settled ?? 0} settled)</div>
        </div>
      </div>
      ${stats.hubVolumeUsage ? `<div class="card"><div class="kv"><span>Hub Volume (/data) — Alert Threshold 70%</span><span><code>${stats.hubVolumeUsage.usedMB} MB / ${stats.hubVolumeUsage.totalMB} MB</code> (${stats.hubVolumeUsage.usedPct ?? "—"}%) ${stats.hubVolumeAlert?.triggered ? '<span class="pill pill-danger">VOLUME ALERT >=70%</span>' : '<span class="pill pill-ok">OK</span>'}</span></div></div>` : ""}

      ${renderSellerAggregatesCard(events)}

      <div class="card">
        <h2>Hash-Chained Protocol Event Log (${events.length} total)</h2>
        ${
          events.length === 0
            ? `<p class="muted">No protocol events recorded yet.</p>`
            : `<div class="table-wrap" tabindex="0" role="region" aria-label="Order records">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Seq</th>
                      <th>Event</th>
                      <th>Timestamp (UTC)</th>
                      <th>Prev Hash</th>
                      <th>Entry Hash</th>
                      <th>Preimage Proof</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${events
                      .slice(-25)
                      .reverse()
                      .map(
                        (e) => `
                      <tr>
                        <td class="mono"><strong>#${e.seq}</strong></td>
                        <td><span class="pill pill-neutral">${e.type}</span></td>
                        <td class="mono">${e.timestamp.slice(0, 19)}Z</td>
                        <td class="mono">${String(e.prevHash || "").slice(0, 14)}…</td>
                        <td class="mono">${String(e.entryHash || "").slice(0, 16)}…</td>
                        <td>${
                          e.preimage
                            ? `<span class="pill pill-ok">sha256(S) == H</span>`
                            : e.txHash && payoutChecks.has(e.txHash)
                              ? `<a href="${payoutChecks.get(e.txHash).explorerUrl || "#"}" target="_blank" rel="noopener"><span class="pill ${payoutChecks.get(e.txHash).ok ? "pill-ok" : "pill-danger"}">${payoutChecks.get(e.txHash).badge}</span></a>`
                              : `<span class="muted">—</span>`
                        }</td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    </div>`
line 3600
`<div class="banner ${anchorCheck.ok ? "banner-ok" : "banner-danger"}" id="anchor-result">
                 <strong>${escapeHtml(anchorCheck.detail)}</strong><br/>
                 CKB Testnet Tx: <a href="${anchor.explorerUrl}" target="_blank" rel="noopener" class="mono">${anchor.txHash}</a>
               </div>`
line 3637
`<div class="table-wrap" tabindex="0" role="region" aria-label="Order records">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Seq</th>
                      <th>Event</th>
                      <th>Timestamp (UTC)</th>
                      <th>Prev Hash</th>
                      <th>Entry Hash</th>
                      <th>Preimage Proof</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${events
                      .slice(-25)
                      .reverse()
                      .map(
                        (e) => `
                      <tr>
                        <td class="mono"><strong>#${e.seq}</strong></td>
                        <td><span class="pill pill-neutral">${e.type}</span></td>
                        <td class="mono">${e.timestamp.slice(0, 19)}Z</td>
                        <td class="mono">${String(e.prevHash || "").slice(0, 14)}…</td>
                        <td class="mono">${String(e.entryHash || "").slice(0, 16)}…</td>
                        <td>${
                          e.preimage
                            ? `<span class="pill pill-ok">sha256(S) == H</span>`
                            : e.txHash && payoutChecks.has(e.txHash)
                              ? `<a href="${payoutChecks.get(e.txHash).explorerUrl || "#"}" target="_blank" rel="noopener"><span class="pill ${payoutChecks.get(e.txHash).ok ? "pill-ok" : "pill-danger"}">${payoutChecks.get(e.txHash).badge}</span></a>`
                              : `<span class="muted">—</span>`
                        }</td>
                      </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
```

## renderBenchmarksView

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 3180
`<div class="shell-wide">
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <h1>Testnet Harness Benchmarks</h1>
        <span class="pill pill-warn">[BENCHMARK / TESTNET HARNESS DATA]</span>
      </div>
      <p class="muted">${b.label} All figures below are from automated CKB Testnet (<code>fnn v0.10.1</code>) benchmark runs, separated from live product orders.</p>

      <div class="table-wrap" style="margin:14px 0;">
        <table class="data-table">
          <thead>
            <tr>
              <th>Benchmark Path</th>
              <th>Sample (n)</th>
              <th>Successes</th>
              <th>Wilson 95% CI</th>
              <th>Measured Timings</th>
            </tr>
          </thead>
          <tbody>
            ${
              r300
                ? `<tr>
                     <td><span class="pill pill-neutral">[LOCAL]</span> <strong>1-Hop Hold → Settle with S</strong></td>
                     <td>100</td>
                     <td><strong>${r300.settle?.successes ?? 100}/100 (100%)</strong></td>
                     <td class="mono">[96.30%, 100.00%]</td>
                     <td>p50 lock <code>${r300.settle?.lockMs?.p50 ?? 33} ms</code> / settle <code>${r300.settle?.settleMs?.p50 ?? 27} ms</code></td>
                   </tr>
                   <tr>
                     <td><span class="pill pill-neutral">[LOCAL]</span> <strong>1-Hop Hold → Cancel &amp; Refund</strong></td>
                     <td>100</td>
                     <td><strong>${r300.cancel?.successes ?? 100}/100 (100%)</strong></td>
                     <td class="mono">[96.30%, 100.00%]</td>
                     <td>p50 cancel <code>${r300.cancel?.cancelMs?.p50 ?? 28} ms</code></td>
                   </tr>
                   <tr>
                     <td><span class="pill pill-neutral">[LOCAL]</span> <strong>Unpaid Invoice Expiry (2s)</strong></td>
                     <td>100</td>
                     <td><strong>100/100 (100%)</strong></td>
                     <td class="mono">[96.30%, 100.00%]</td>
                     <td>Deterministic expiry</td>
                   </tr>`
                : ""
            }
            ${
              cold10
                ? `<tr>
                     <td><span class="pill pill-ok">[PUBLIC]</span> <strong>Own-Wallet Cold Start (Public Railway)</strong></td>
                     <td>${cold10.target}</td>
                     <td><strong>${cold10.successes}/${cold10.target} (${cold10.wilson95?.p}%)</strong></td>
                     <td class="mono">[${cold10.wilson95?.low}%, ${cold10.wilson95?.high}%]</td>
                     <td>min <code>${Math.round(cold10.totalColdStartMs?.min/1000)}s</code> / p50 <code>${Math.round(cold10.totalColdStartMs?.p50/1000)}s</code> / max <code>${Math.round(cold10.totalColdStartMs?.max/1000)}s</code></td>
                   </tr>`
                : ""
            }
            ${
              cap
                ? `<tr>
                     <td><span class="pill pill-neutral">[LOCAL]</span> <strong>1-Hop Capped TLC Auto-Expiry</strong></td>
                     <td>30</td>
                     <td><strong>30/30 (100%)</strong></td>
                     <td class="mono">[88.65%, 100.00%]</td>
                     <td>Capped at exact <code>${cap.maxCappedDeltaMin} min</code>; refunded &le;262.7 min (vs up to <code>${Math.max(...cap.defaultBatch.map((x)=>x.actualExpiryDeltaMin))} min</code> default)</td>
                   </tr>`
                : ""
            }
          </tbody>
        </table>
      </div>

      <h3>Attack Passes</h3>
      <div class="kv"><span>M1 Core / M2 Local Chrome / Auth / M4 Deposit / M7 Verify</span><span><code>9/9</code> · <code>7/7</code> · <code>8/8</code> · <code>10/10</code> · <code>4/4</code> PASS</span></div>
      <div class="btn-row">
        <a class="btn btn-primary" href="#/selftest">Run Live [SELF-TEST] (10 Cycles)</a>
        <a class="btn" href="#/verify">Open Public Verify</a>
        <a class="btn" href="#/how-it-works">How It Works</a>
        <a class="btn" href="#/">Back to Dispatch Slip</a>
      </div>
    </div>
    ${renderOutsideTestersCard(b.outsideTesters)}
  </div>`
```

### After

```text
line 3703
`<div class="shell-wide">
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <h1>Testnet Harness Benchmarks</h1>
        <span class="pill pill-warn">[BENCHMARK / TESTNET HARNESS DATA]</span>
      </div>
      <p class="muted">${b.label} All figures below are from automated CKB Testnet (<code>fnn v0.10.1</code>) benchmark runs, separated from live product orders.</p>

      <div class="table-wrap" tabindex="0" role="region" aria-label="Order records" style="margin:14px 0;">
        <table class="data-table">
          <thead>
            <tr>
              <th>Benchmark Path</th>
              <th>Sample (n)</th>
              <th>Successes</th>
              <th>Wilson 95% CI</th>
              <th>Measured Timings</th>
            </tr>
          </thead>
          <tbody>
            ${
              r300
                ? `<tr>
                     <td><span class="pill pill-neutral">[LOCAL]</span> <strong>1-Hop Hold → Settle with S</strong></td>
                     <td>100</td>
                     <td><strong>${r300.settle?.successes ?? 100}/100 (100%)</strong></td>
                     <td class="mono">[96.30%, 100.00%]</td>
                     <td>p50 lock <code>${r300.settle?.lockMs?.p50 ?? 33} ms</code> / settle <code>${r300.settle?.settleMs?.p50 ?? 27} ms</code></td>
                   </tr>
                   <tr>
                     <td><span class="pill pill-neutral">[LOCAL]</span> <strong>1-Hop Hold → Cancel &amp; Refund</strong></td>
                     <td>100</td>
                     <td><strong>${r300.cancel?.successes ?? 100}/100 (100%)</strong></td>
                     <td class="mono">[96.30%, 100.00%]</td>
                     <td>p50 cancel <code>${r300.cancel?.cancelMs?.p50 ?? 28} ms</code></td>
                   </tr>
                   <tr>
                     <td><span class="pill pill-neutral">[LOCAL]</span> <strong>Unpaid Invoice Expiry (2s)</strong></td>
                     <td>100</td>
                     <td><strong>100/100 (100%)</strong></td>
                     <td class="mono">[96.30%, 100.00%]</td>
                     <td>Deterministic expiry</td>
                   </tr>`
                : ""
            }
            ${
              cold10
                ? `<tr>
                     <td><span class="pill pill-ok">[PUBLIC]</span> <strong>Own-Wallet Cold Start (Public Railway)</strong></td>
                     <td>${cold10.target}</td>
                     <td><strong>${cold10.successes}/${cold10.target} (${cold10.wilson95?.p}%)</strong></td>
                     <td class="mono">[${cold10.wilson95?.low}%, ${cold10.wilson95?.high}%]</td>
                     <td>min <code>${Math.round(cold10.totalColdStartMs?.min/1000)}s</code> / p50 <code>${Math.round(cold10.totalColdStartMs?.p50/1000)}s</code> / max <code>${Math.round(cold10.totalColdStartMs?.max/1000)}s</code></td>
                   </tr>`
                : ""
            }
            ${
              cap
                ? `<tr>
                     <td><span class="pill pill-neutral">[LOCAL]</span> <strong>1-Hop Capped TLC Auto-Expiry</strong></td>
                     <td>30</td>
                     <td><strong>30/30 (100%)</strong></td>
                     <td class="mono">[88.65%, 100.00%]</td>
                     <td>Capped at exact <code>${cap.maxCappedDeltaMin} min</code>; refunded &le;262.7 min (vs up to <code>${Math.max(...cap.defaultBatch.map((x)=>x.actualExpiryDeltaMin))} min</code> default)</td>
                   </tr>`
                : ""
            }
          </tbody>
        </table>
      </div>

      <h3>Attack Passes</h3>
      <div class="kv"><span>M1 Core / M2 Local Chrome / Auth / M4 Deposit / M7 Verify</span><span><code>9/9</code> · <code>7/7</code> · <code>8/8</code> · <code>10/10</code> · <code>4/4</code> PASS</span></div>
      <div class="btn-row">
        <a class="btn btn-primary" href="#/selftest">Run Live [SELF-TEST] (10 Cycles)</a>
        <a class="btn" href="#/verify">Open Public Verify</a>
        <a class="btn" href="#/how-it-works">How It Works</a>
        <a class="btn" href="#/">Back to Dispatch Slip</a>
      </div>
    </div>
    ${renderOutsideTestersCard(b.outsideTesters)}
  </div>`
```

## renderHowItWorksView

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 3357
`
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <h2 style="margin:0;">In-Browser Hash-Chain &amp; CKB Anchor Verifier</h2>
            <span class="pill ${overallOk ? "pill-ok" : "pill-danger"}" id="verify-badge">
              ${overallOk ? `VERIFIED (${check.eventCount}/${check.eventCount} events, ${check.preimageChecks}/${check.preimageChecks} preimages)` : "TAMPER DETECTED"}
            </span>
          </div>
          <p class="muted" style="margin-top:0;">
            Recomputes every <code>entryHash = sha256(prevHash | payload)</code>, checks <code>sha256(S) == paymentHash</code>, and verifies the latest CKB Testnet anchor tx via <code>get_transaction</code>.
          </p>
          ${
            check.ok
              ? `<div class="banner banner-ok" id="verify-result"><strong>CHAIN MATCH:</strong> All ${check.eventCount} hash-chained protocol events and ${check.preimageChecks} revealed preimages verified in this browser.</div>`
              : `<div class="banner banner-danger" id="verify-result"><strong>TAMPER DETECTED:</strong> ${check.failures.join(" · ")}</div>`
          }
          ${
            anchorCheck.present
              ? `<div class="banner ${anchorCheck.ok ? "banner-ok" : "banner-danger"}" id="anchor-result">
                   <strong>${anchorCheck.detail}</strong><br/>
                   CKB Testnet Tx: <a href="${anchor.explorerUrl}" target="_blank" rel="noopener" class="mono">${anchor.txHash}</a>
                 </div>`
              : `<div class="banner banner-warn" id="anchor-result">No CKB testnet anchor tx recorded yet.</div>`
          }
          <div class="btn-row">
            <button class="btn btn-warn" id="btn-tamper-test" type="button">${tampered ? "Restore Real Log" : "Tamper Test (Mutate Record & Break Anchor)"}</button>
            <a class="btn" href="#/verify">Open standalone /verify</a>
            <a class="btn" href="/api/reconciliation" target="_blank" rel="noopener">Inspect live /api/reconciliation ↗</a>
          </div>
        </div>

        <div class="card">
          <h2>Recent Hash-Chained Events (${events.length} total)</h2>
          ${
            events.length === 0
              ? `<p class="muted">No protocol events recorded yet.</p>`
              : `<div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr><th>Seq</th><th>Event</th><th>Timestamp (UTC)</th><th>Prev Hash</th><th>Entry Hash</th><th>Preimage Proof</th></tr>
                    </thead>
                    <tbody>
                      ${events.slice(-20).reverse().map((e) => `
                        <tr>
                          <td class="mono"><strong>#${e.seq}</strong></td>
                          <td><span class="pill pill-neutral">${e.type}</span></td>
                          <td class="mono">${e.timestamp.slice(0, 19)}Z</td>
                          <td class="mono">${String(e.prevHash || "").slice(0, 14)}…</td>
                          <td class="mono">${String(e.entryHash || "").slice(0, 16)}…</td>
                          <td>${
                          e.preimage
                            ? `<span class="pill pill-ok">sha256(S) == H</span>`
                            : e.txHash && payoutChecks.has(e.txHash)
                              ? `<a href="${payoutChecks.get(e.txHash).explorerUrl || "#"}" target="_blank" rel="noopener"><span class="pill ${payoutChecks.get(e.txHash).ok ? "pill-ok" : "pill-danger"}">${payoutChecks.get(e.txHash).badge}</span></a>`
                              : `<span class="muted">—</span>`
                        }</td>
                        </tr>`).join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </div>
      `
line 3375
`<div class="banner ${anchorCheck.ok ? "banner-ok" : "banner-danger"}" id="anchor-result">
                   <strong>${anchorCheck.detail}</strong><br/>
                   CKB Testnet Tx: <a href="${anchor.explorerUrl}" target="_blank" rel="noopener" class="mono">${anchor.txHash}</a>
                 </div>`
line 3393
`<div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr><th>Seq</th><th>Event</th><th>Timestamp (UTC)</th><th>Prev Hash</th><th>Entry Hash</th><th>Preimage Proof</th></tr>
                    </thead>
                    <tbody>
                      ${events.slice(-20).reverse().map((e) => `
                        <tr>
                          <td class="mono"><strong>#${e.seq}</strong></td>
                          <td><span class="pill pill-neutral">${e.type}</span></td>
                          <td class="mono">${e.timestamp.slice(0, 19)}Z</td>
                          <td class="mono">${String(e.prevHash || "").slice(0, 14)}…</td>
                          <td class="mono">${String(e.entryHash || "").slice(0, 16)}…</td>
                          <td>${
                          e.preimage
                            ? `<span class="pill pill-ok">sha256(S) == H</span>`
                            : e.txHash && payoutChecks.has(e.txHash)
                              ? `<a href="${payoutChecks.get(e.txHash).explorerUrl || "#"}" target="_blank" rel="noopener"><span class="pill ${payoutChecks.get(e.txHash).ok ? "pill-ok" : "pill-danger"}">${payoutChecks.get(e.txHash).badge}</span></a>`
                              : `<span class="muted">—</span>`
                        }</td>
                        </tr>`).join("")}
                    </tbody>
                  </table>
                </div>`
line 3421
`
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <h2 style="margin:0;">Measured CKB Testnet Reliability Harness</h2>
            <span class="pill pill-warn">[BENCHMARK / HARNESS DATA]</span>
          </div>
          <p class="muted" style="margin-top:0;">All benchmark runs are separated from live product orders and backed by raw fixtures in <code>fixtures/</code>.</p>
          <div class="table-wrap" style="margin:12px 0;">
            <table class="data-table">
              <thead>
                <tr><th>Benchmark Path</th><th>n</th><th>Successes</th><th>Wilson 95% CI</th><th>Measured Timings</th></tr>
              </thead>
              <tbody>
                ${r300 ? `
                  <tr><td><strong>1-Hop Hold → Settle with S</strong></td><td>100</td><td><strong>${r300.settle?.successes ?? 100}/100 (100%)</strong></td><td class="mono">[96.30%, 100.00%]</td><td>p50 lock <code>${r300.settle?.lockMs?.p50 ?? 33} ms</code> / settle <code>${r300.settle?.settleMs?.p50 ?? 27} ms</code></td></tr>
                  <tr><td><strong>1-Hop Hold → Cancel &amp; Refund</strong></td><td>100</td><td><strong>${r300.cancel?.successes ?? 100}/100 (100%)</strong></td><td class="mono">[96.30%, 100.00%]</td><td>p50 cancel <code>${r300.cancel?.cancelMs?.p50 ?? 28} ms</code></td></tr>
                  <tr><td><strong>Unpaid Invoice Expiry (2s)</strong></td><td>100</td><td><strong>100/100 (100%)</strong></td><td class="mono">[96.30%, 100.00%]</td><td>Deterministic expiry</td></tr>
                ` : ""}
                ${cold10 ? `
                  <tr><td><strong>Own-Wallet Cold Start (Public Railway)</strong></td><td>${cold10.target}</td><td><strong>${cold10.successes}/${cold10.target} (${cold10.wilson95?.p}%)</strong></td><td class="mono">[${cold10.wilson95?.low}%, ${cold10.wilson95?.high}%]</td><td>min <code>${Math.round(cold10.totalColdStartMs?.min/1000)}s</code> / p50 <code>${Math.round(cold10.totalColdStartMs?.p50/1000)}s</code> / max <code>${Math.round(cold10.totalColdStartMs?.max/1000)}s</code></td></tr>
                ` : ""}
                ${cap ? `
                  <tr><td><strong>1-Hop Capped TLC Auto-Expiry</strong></td><td>30</td><td><strong>30/30 (100%)</strong></td><td class="mono">[88.65%, 100.00%]</td><td>Capped at exact <code>${cap.maxCappedDeltaMin} min</code>; refunded &le;262.7 min</td></tr>
                ` : ""}
              </tbody>
            </table>
          </div>
          <div class="kv"><span>Security Attack Passes (M1 / M2 / Auth / M4 / M6 / M7)</span><span><code>9/9</code> · <code>7/7</code> · <code>8/8</code> · <code>10/10</code> · <code>5/5</code> · <code>4/4</code> PASS</span></div>
        </div>
        ${renderOutsideTestersCard(stats?.outsideTesters || bench?.outsideTesters)}
        ${renderCountersCard()}
      `
line 3457
`
        <div class="card" id="wallet-settings">
          <h2>Own Browser Fiber Node (WASM + Passkey)</h2>
          <p class="muted">
            Run a real <code>@nervosnetwork/fiber-js@0.10.1</code> light node inside this tab with IndexedDB persistence (COOP/COEP isolated).
            First-time setup claims testnet CKB from the faucet and opens a 500 CKB 1-hop channel to Carly Hub (~1–2 min L1 confirm; return visits recover from IndexedDB in ~2.5s).
          </p>
          <div class="kv">
            <span>Active Buyer Wallet Mode</span>
            <strong>${walletMode === "browser" && wasmReadyChannel ? "OWN BROWSER NODE (ChannelReady)" : "[DEMO HOSTED BUYER NODE] (Instant fallback)"}</strong>
          </div>
          <div class="kv">
            <span>Browser Channel Balance</span>
            <span>${chBal !== null ? `<strong>${chBal} CKB</strong>` : "Not opened yet"}</span>
          </div>
          ${
            hiwProgress
              ? `<div class="wallet-progress-wrap" style="margin-top:12px;" role="status" aria-live="polite">
                   <div class="wallet-progress-meta">
                     <span class="wallet-progress-status">
                       <span class="live-dot ${wasmReadyChannel || !hiwActiveDot ? "is-ready" : ""}"></span>
                       <span id="wallet-substatus" data-mode="tech">${coldStartState.techSubStatus || coldStartState.message || "Booting Fiber WASM..."}</span>
                     </span>
                     <strong class="tabular" id="wallet-progress-pct">${coldStartState.progressPct}%</strong>
                   </div>
                   <div class="wallet-progress-track">
                     <div class="wallet-progress-fill ${wasmReadyChannel ? "is-ready" : ""}" id="wallet-progress-fill" style="width:${coldStartState.progressPct}%;"></div>
                   </div>
                   <div class="wallet-progress-sub">
                     <span id="wallet-elapsed" class="tabular">${coldStartState.startedAt ? `${coldStartState.elapsedSec}s elapsed` : ""}</span>
                     <span>${wasmReadyChannel ? "IndexedDB persisted" : "Live fnn WASM state"}</span>
                   </div>
                 </div>`
              : ""
          }
          ${coldStartState.error ? `<div class="banner banner-danger">${coldStartState.error}</div>` : ""}
          <div class="btn-row">
            <button class="btn btn-primary" id="btn-hiw-setup" type="button" ${hiwBusy ? "disabled" : ""}>
              ${wasmReadyChannel ? "Own Browser Channel Ready" : hiwBusy ? "Setting up browser node..." : "Create Passkey & Open Browser Channel"}
            </button>
            <a class="btn" href="#/replay">View Offline Replay Fixtures</a>
          </div>
        </div>
      `
line 3474
`<div class="wallet-progress-wrap" style="margin-top:12px;" role="status" aria-live="polite">
                   <div class="wallet-progress-meta">
                     <span class="wallet-progress-status">
                       <span class="live-dot ${wasmReadyChannel || !hiwActiveDot ? "is-ready" : ""}"></span>
                       <span id="wallet-substatus" data-mode="tech">${coldStartState.techSubStatus || coldStartState.message || "Booting Fiber WASM..."}</span>
                     </span>
                     <strong class="tabular" id="wallet-progress-pct">${coldStartState.progressPct}%</strong>
                   </div>
                   <div class="wallet-progress-track">
                     <div class="wallet-progress-fill ${wasmReadyChannel ? "is-ready" : ""}" id="wallet-progress-fill" style="width:${coldStartState.progressPct}%;"></div>
                   </div>
                   <div class="wallet-progress-sub">
                     <span id="wallet-elapsed" class="tabular">${coldStartState.startedAt ? `${coldStartState.elapsedSec}s elapsed` : ""}</span>
                     <span>${wasmReadyChannel ? "IndexedDB persisted" : "Live fnn WASM state"}</span>
                   </div>
                 </div>`
line 3572
`<div class="banner banner-danger">${err.message}</div>`
```

### After

```text
line 3880
`
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <h2 style="margin:0;">In-Browser Hash-Chain &amp; CKB Anchor Verifier</h2>
            <span class="pill ${overallOk ? "pill-ok" : "pill-danger"}" id="verify-badge">
              ${overallOk ? `VERIFIED (${check.eventCount}/${check.eventCount} events, ${check.preimageChecks}/${check.preimageChecks} preimages)` : "TAMPER DETECTED"}
            </span>
          </div>
          <p class="muted" style="margin-top:0;">
            Recomputes every <code>entryHash = sha256(prevHash | payload)</code>, checks <code>sha256(S) == paymentHash</code>, and verifies the latest CKB Testnet anchor tx via <code>get_transaction</code>.
          </p>
          ${
            check.ok
              ? `<div class="banner banner-ok" id="verify-result"><strong>CHAIN MATCH:</strong> All ${check.eventCount} hash-chained protocol events and ${check.preimageChecks} revealed preimages verified in this browser.</div>`
              : `<div class="banner banner-danger" id="verify-result"><strong>TAMPER DETECTED:</strong> ${check.failures.join(" · ")}</div>`
          }
          ${
            anchorCheck.present
              ? `<div class="banner ${anchorCheck.ok ? "banner-ok" : "banner-danger"}" id="anchor-result">
                   <strong>${escapeHtml(anchorCheck.detail)}</strong><br/>
                   CKB Testnet Tx: <a href="${anchor.explorerUrl}" target="_blank" rel="noopener" class="mono">${anchor.txHash}</a>
                 </div>`
              : `<div class="banner banner-warn" id="anchor-result">No CKB testnet anchor tx recorded yet.</div>`
          }
          <div class="btn-row">
            <button class="btn btn-warn" id="btn-tamper-test" type="button">${tampered ? "Restore Real Log" : "Tamper Test (Mutate Record & Break Anchor)"}</button>
            <a class="btn" href="#/verify">Open standalone /verify</a>
            <a class="btn" href="/api/reconciliation" target="_blank" rel="noopener">Inspect live /api/reconciliation ↗</a>
          </div>
        </div>

        <div class="card">
          <h2>Recent Hash-Chained Events (${events.length} total)</h2>
          ${
            events.length === 0
              ? `<p class="muted">No protocol events recorded yet.</p>`
              : `<div class="table-wrap" tabindex="0" role="region" aria-label="Order records">
                  <table class="data-table">
                    <thead>
                      <tr><th>Seq</th><th>Event</th><th>Timestamp (UTC)</th><th>Prev Hash</th><th>Entry Hash</th><th>Preimage Proof</th></tr>
                    </thead>
                    <tbody>
                      ${events.slice(-20).reverse().map((e) => `
                        <tr>
                          <td class="mono"><strong>#${e.seq}</strong></td>
                          <td><span class="pill pill-neutral">${e.type}</span></td>
                          <td class="mono">${e.timestamp.slice(0, 19)}Z</td>
                          <td class="mono">${String(e.prevHash || "").slice(0, 14)}…</td>
                          <td class="mono">${String(e.entryHash || "").slice(0, 16)}…</td>
                          <td>${
                          e.preimage
                            ? `<span class="pill pill-ok">sha256(S) == H</span>`
                            : e.txHash && payoutChecks.has(e.txHash)
                              ? `<a href="${payoutChecks.get(e.txHash).explorerUrl || "#"}" target="_blank" rel="noopener"><span class="pill ${payoutChecks.get(e.txHash).ok ? "pill-ok" : "pill-danger"}">${payoutChecks.get(e.txHash).badge}</span></a>`
                              : `<span class="muted">—</span>`
                        }</td>
                        </tr>`).join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </div>
      `
line 3898
`<div class="banner ${anchorCheck.ok ? "banner-ok" : "banner-danger"}" id="anchor-result">
                   <strong>${escapeHtml(anchorCheck.detail)}</strong><br/>
                   CKB Testnet Tx: <a href="${anchor.explorerUrl}" target="_blank" rel="noopener" class="mono">${anchor.txHash}</a>
                 </div>`
line 3916
`<div class="table-wrap" tabindex="0" role="region" aria-label="Order records">
                  <table class="data-table">
                    <thead>
                      <tr><th>Seq</th><th>Event</th><th>Timestamp (UTC)</th><th>Prev Hash</th><th>Entry Hash</th><th>Preimage Proof</th></tr>
                    </thead>
                    <tbody>
                      ${events.slice(-20).reverse().map((e) => `
                        <tr>
                          <td class="mono"><strong>#${e.seq}</strong></td>
                          <td><span class="pill pill-neutral">${e.type}</span></td>
                          <td class="mono">${e.timestamp.slice(0, 19)}Z</td>
                          <td class="mono">${String(e.prevHash || "").slice(0, 14)}…</td>
                          <td class="mono">${String(e.entryHash || "").slice(0, 16)}…</td>
                          <td>${
                          e.preimage
                            ? `<span class="pill pill-ok">sha256(S) == H</span>`
                            : e.txHash && payoutChecks.has(e.txHash)
                              ? `<a href="${payoutChecks.get(e.txHash).explorerUrl || "#"}" target="_blank" rel="noopener"><span class="pill ${payoutChecks.get(e.txHash).ok ? "pill-ok" : "pill-danger"}">${payoutChecks.get(e.txHash).badge}</span></a>`
                              : `<span class="muted">—</span>`
                        }</td>
                        </tr>`).join("")}
                    </tbody>
                  </table>
                </div>`
line 3944
`
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <h2 style="margin:0;">Measured CKB Testnet Reliability Harness</h2>
            <span class="pill pill-warn">[BENCHMARK / HARNESS DATA]</span>
          </div>
          <p class="muted" style="margin-top:0;">All benchmark runs are separated from live product orders and backed by raw fixtures in <code>fixtures/</code>.</p>
          <div class="table-wrap" tabindex="0" role="region" aria-label="Order records" style="margin:12px 0;">
            <table class="data-table">
              <thead>
                <tr><th>Benchmark Path</th><th>n</th><th>Successes</th><th>Wilson 95% CI</th><th>Measured Timings</th></tr>
              </thead>
              <tbody>
                ${r300 ? `
                  <tr><td><strong>1-Hop Hold → Settle with S</strong></td><td>100</td><td><strong>${r300.settle?.successes ?? 100}/100 (100%)</strong></td><td class="mono">[96.30%, 100.00%]</td><td>p50 lock <code>${r300.settle?.lockMs?.p50 ?? 33} ms</code> / settle <code>${r300.settle?.settleMs?.p50 ?? 27} ms</code></td></tr>
                  <tr><td><strong>1-Hop Hold → Cancel &amp; Refund</strong></td><td>100</td><td><strong>${r300.cancel?.successes ?? 100}/100 (100%)</strong></td><td class="mono">[96.30%, 100.00%]</td><td>p50 cancel <code>${r300.cancel?.cancelMs?.p50 ?? 28} ms</code></td></tr>
                  <tr><td><strong>Unpaid Invoice Expiry (2s)</strong></td><td>100</td><td><strong>100/100 (100%)</strong></td><td class="mono">[96.30%, 100.00%]</td><td>Deterministic expiry</td></tr>
                ` : ""}
                ${cold10 ? `
                  <tr><td><strong>Own-Wallet Cold Start (Public Railway)</strong></td><td>${cold10.target}</td><td><strong>${cold10.successes}/${cold10.target} (${cold10.wilson95?.p}%)</strong></td><td class="mono">[${cold10.wilson95?.low}%, ${cold10.wilson95?.high}%]</td><td>min <code>${Math.round(cold10.totalColdStartMs?.min/1000)}s</code> / p50 <code>${Math.round(cold10.totalColdStartMs?.p50/1000)}s</code> / max <code>${Math.round(cold10.totalColdStartMs?.max/1000)}s</code></td></tr>
                ` : ""}
                ${cap ? `
                  <tr><td><strong>1-Hop Capped TLC Auto-Expiry</strong></td><td>30</td><td><strong>30/30 (100%)</strong></td><td class="mono">[88.65%, 100.00%]</td><td>Capped at exact <code>${cap.maxCappedDeltaMin} min</code>; refunded &le;262.7 min</td></tr>
                ` : ""}
              </tbody>
            </table>
          </div>
          <div class="kv"><span>Security Attack Passes (M1 / M2 / Auth / M4 / M6 / M7)</span><span><code>9/9</code> · <code>7/7</code> · <code>8/8</code> · <code>10/10</code> · <code>5/5</code> · <code>4/4</code> PASS</span></div>
        </div>
        ${renderOutsideTestersCard(stats?.outsideTesters || bench?.outsideTesters)}
        ${renderCountersCard()}
      `
line 3980
`
        <div class="card" id="wallet-settings">
          <h2>Own Browser Fiber Node (WASM + Passkey)</h2>
          <p class="muted">
            Run a real <code>@nervosnetwork/fiber-js@0.10.1</code> light node inside this tab with IndexedDB persistence (COOP/COEP isolated).
            First-time setup claims testnet CKB from the faucet and opens a 500 CKB 1-hop channel to Carly Hub (waits for network confirmation; return visits reuse the saved channel).
          </p>
          <div class="kv">
            <span>Active Buyer Wallet Mode</span>
            <strong>${walletMode === "browser" && wasmReadyChannel ? "OWN BROWSER NODE (ChannelReady)" : "[DEMO HOSTED BUYER NODE] (Instant fallback)"}</strong>
          </div>
          <div class="kv">
            <span>Browser Channel Balance</span>
            <span>${chBal !== null ? `<strong>${chBal} CKB</strong>` : "Not opened yet"}</span>
          </div>
          ${
            hiwProgress
              ? `<div class="wallet-progress-wrap" style="margin-top:12px;" role="status" aria-live="polite">
                   <div class="wallet-progress-meta">
                     <span class="wallet-progress-status">
                       <span class="live-dot ${wasmReadyChannel || !hiwActiveDot ? "is-ready" : ""}"></span>
                       <span id="wallet-substatus" data-mode="tech">${escapeHtml(coldStartState.techSubStatus || coldStartState.message || "Booting Fiber WASM...")}</span>
                     </span>
                     <strong class="tabular" id="wallet-progress-pct">${coldStartState.progressPct}%</strong>
                   </div>
                   <div class="wallet-progress-track">
                     <div class="wallet-progress-fill ${wasmReadyChannel ? "is-ready" : ""}" id="wallet-progress-fill" style="width:${coldStartState.progressPct}%;"></div>
                   </div>
                   <div class="wallet-progress-sub">
                     <span id="wallet-elapsed" class="tabular">${coldStartState.startedAt ? `${coldStartState.elapsedSec}s elapsed` : ""}</span>
                     <span>${wasmReadyChannel ? "IndexedDB persisted" : "Live fnn WASM state"}</span>
                   </div>
                 </div>`
              : ""
          }
          ${coldStartState.error ? `<div class="banner banner-danger">${coldStartState.error}</div>` : ""}
          <div class="btn-row">
            <button class="btn btn-primary" id="btn-hiw-setup" type="button" ${hiwBusy ? "disabled" : ""}>
              ${wasmReadyChannel ? "Own Browser Channel Ready" : hiwBusy ? "Setting up browser node..." : "Create Passkey & Open Browser Channel"}
            </button>
            <a class="btn" href="#/replay">View Offline Replay Fixtures</a>
          </div>
        </div>
      `
line 3997
`<div class="wallet-progress-wrap" style="margin-top:12px;" role="status" aria-live="polite">
                   <div class="wallet-progress-meta">
                     <span class="wallet-progress-status">
                       <span class="live-dot ${wasmReadyChannel || !hiwActiveDot ? "is-ready" : ""}"></span>
                       <span id="wallet-substatus" data-mode="tech">${escapeHtml(coldStartState.techSubStatus || coldStartState.message || "Booting Fiber WASM...")}</span>
                     </span>
                     <strong class="tabular" id="wallet-progress-pct">${coldStartState.progressPct}%</strong>
                   </div>
                   <div class="wallet-progress-track">
                     <div class="wallet-progress-fill ${wasmReadyChannel ? "is-ready" : ""}" id="wallet-progress-fill" style="width:${coldStartState.progressPct}%;"></div>
                   </div>
                   <div class="wallet-progress-sub">
                     <span id="wallet-elapsed" class="tabular">${coldStartState.startedAt ? `${coldStartState.elapsedSec}s elapsed` : ""}</span>
                     <span>${wasmReadyChannel ? "IndexedDB persisted" : "Live fnn WASM state"}</span>
                   </div>
                 </div>`
line 4095
`<div class="banner banner-danger">${escapeHtml(err.message)}</div>`
```

## renderSelfTestView

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
line 3642
`<div class="shell-wide">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h1>Live Public Hub Self-Test</h1>
          <span class="pill pill-warn">[SELF-TEST] · BENCHMARK ONLY</span>
        </div>
        <p class="muted">
          Runs <strong>10 end-to-end escrow cycles</strong> (5 settle + 5 cancel) live on the <strong>[PUBLIC]</strong> Railway Hub
          using the hosted demo buyer node. Every cycle is tagged <code>kind: "benchmark"</code> so it is
          <strong>excluded from product stats</strong> on <code>/api/stats</code>.
        </p>

        <div class="card" style="background:var(--surface);margin:14px 0;padding:14px 16px;">
          <h3 style="margin:0 0 8px;">Rate Limit &amp; Cap State</h3>
          <div class="kv">
            <span>Per-IP Cooldown (1 run / 10 min)</span>
            <strong>${
              capState
                ? capState.ipAllowed
                  ? "READY (0s cooldown)"
                  : `COOLDOWN ACTIVE (${capState.ipCooldownRemainingSec}s remaining)`
                : "Unavailable"
            }</strong>
          </div>
          <div class="kv">
            <span>Global Daily Cap (${capState?.dateUtc || "today"})</span>
            <strong>${capState ? `${capState.globalUsedToday} / ${capState.globalMaxPerDay} runs used (${capState.globalRemainingToday} remaining)` : "Unavailable"}</strong>
          </div>
          <div class="kv">
            <span>Hosted Demo Buyer Node</span>
            <strong>${capState?.demoHostedBuyerAvailable ? "ONLINE" : "OFFLINE"}</strong>
          </div>
        </div>

        ${runError ? `<div class="banner banner-danger" id="selftest-error">${runError}</div>` : ""}

        <div class="btn-row">
          <button class="btn btn-primary" id="btn-run-selftest" type="button" ${canRun ? "" : "disabled"}>
            ${running ? "Running 10 live Fiber cycles (settle + cancel)..." : "Run [SELF-TEST] (10 Cycles)"}
          </button>
          <button class="btn" id="btn-refresh-selftest" type="button">Refresh Cap State</button>
          <a class="btn" href="#/benchmarks">Benchmarks</a>
          <a class="btn" href="#/verify">Public Verify</a>
        </div>

        ${
          lastRun
            ? `
          <div class="banner ${lastRun.passed === lastRun.total ? "banner-ok" : "banner-warn"}" id="selftest-summary" style="margin-top:16px;">
            <strong>${lastRun.label} Completed: ${lastRun.passed} / ${lastRun.total} PASS</strong>
            &nbsp;·&nbsp; Settle: <strong>${lastRun.summary.settlePassed}/${lastRun.summary.settleTotal}</strong>
            &nbsp;·&nbsp; Cancel: <strong>${lastRun.summary.cancelPassed}/${lastRun.summary.cancelTotal}</strong>
            <br/>
            Median timings: Lock <code>${lastRun.summary.medianLockMs ?? "—"} ms</code> · Settle <code>${lastRun.summary.medianSettleMs ?? "—"} ms</code> · Cancel <code>${lastRun.summary.medianCancelMs ?? "—"} ms</code>
            · Excluded from product stats: <code>${lastRun.excludedFromProductStats}</code>
          </div>
          <div class="table-wrap" style="margin-top:12px;">
            <table class="data-table" id="selftest-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Mode</th>
                  <th>Order ID (benchmark)</th>
                  <th>Lock</th>
                  <th>Settle / Cancel</th>
                  <th>Total</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                ${lastRun.cycles
                  .map(
                    (c) => `<tr>
                      <td>${c.idx}</td>
                      <td><code>${c.mode.toUpperCase()}</code></td>
                      <td class="mono">${c.orderId ? c.orderId.slice(0, 18) + "…" : "—"}</td>
                      <td class="mono">${c.lockMs != null ? c.lockMs + " ms" : "—"}</td>
                      <td class="mono">${c.actionMs != null ? c.actionMs + " ms" : "—"}</td>
                      <td class="mono">${c.totalMs != null ? c.totalMs + " ms" : "—"}</td>
                      <td>${c.ok ? `<span class="pill pill-ok">PASS</span>` : `<span class="pill pill-danger">FAIL: ${c.error || "error"}</span>`}</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `
            : ""
        }
      </div>
    </div>`
line 3689
`
          <div class="banner ${lastRun.passed === lastRun.total ? "banner-ok" : "banner-warn"}" id="selftest-summary" style="margin-top:16px;">
            <strong>${lastRun.label} Completed: ${lastRun.passed} / ${lastRun.total} PASS</strong>
            &nbsp;·&nbsp; Settle: <strong>${lastRun.summary.settlePassed}/${lastRun.summary.settleTotal}</strong>
            &nbsp;·&nbsp; Cancel: <strong>${lastRun.summary.cancelPassed}/${lastRun.summary.cancelTotal}</strong>
            <br/>
            Median timings: Lock <code>${lastRun.summary.medianLockMs ?? "—"} ms</code> · Settle <code>${lastRun.summary.medianSettleMs ?? "—"} ms</code> · Cancel <code>${lastRun.summary.medianCancelMs ?? "—"} ms</code>
            · Excluded from product stats: <code>${lastRun.excludedFromProductStats}</code>
          </div>
          <div class="table-wrap" style="margin-top:12px;">
            <table class="data-table" id="selftest-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Mode</th>
                  <th>Order ID (benchmark)</th>
                  <th>Lock</th>
                  <th>Settle / Cancel</th>
                  <th>Total</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                ${lastRun.cycles
                  .map(
                    (c) => `<tr>
                      <td>${c.idx}</td>
                      <td><code>${c.mode.toUpperCase()}</code></td>
                      <td class="mono">${c.orderId ? c.orderId.slice(0, 18) + "…" : "—"}</td>
                      <td class="mono">${c.lockMs != null ? c.lockMs + " ms" : "—"}</td>
                      <td class="mono">${c.actionMs != null ? c.actionMs + " ms" : "—"}</td>
                      <td class="mono">${c.totalMs != null ? c.totalMs + " ms" : "—"}</td>
                      <td>${c.ok ? `<span class="pill pill-ok">PASS</span>` : `<span class="pill pill-danger">FAIL: ${c.error || "error"}</span>`}</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `
line 3714
`<tr>
                      <td>${c.idx}</td>
                      <td><code>${c.mode.toUpperCase()}</code></td>
                      <td class="mono">${c.orderId ? c.orderId.slice(0, 18) + "…" : "—"}</td>
                      <td class="mono">${c.lockMs != null ? c.lockMs + " ms" : "—"}</td>
                      <td class="mono">${c.actionMs != null ? c.actionMs + " ms" : "—"}</td>
                      <td class="mono">${c.totalMs != null ? c.totalMs + " ms" : "—"}</td>
                      <td>${c.ok ? `<span class="pill pill-ok">PASS</span>` : `<span class="pill pill-danger">FAIL: ${c.error || "error"}</span>`}</td>
                    </tr>`
line 3721
`<span class="pill pill-danger">FAIL: ${c.error || "error"}</span>`
```

### After

```text
line 4165
`<div class="shell-wide">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h1>Live Public Hub Self-Test</h1>
          <span class="pill pill-warn">[SELF-TEST] · BENCHMARK ONLY</span>
        </div>
        <p class="muted">
          Runs <strong>10 end-to-end escrow cycles</strong> (5 settle + 5 cancel) live on the <strong>[PUBLIC]</strong> Railway Hub
          using the hosted demo buyer node. Every cycle is tagged <code>kind: "benchmark"</code> so it is
          <strong>excluded from product stats</strong> on <code>/api/stats</code>.
        </p>

        <div class="card" style="background:var(--surface);margin:14px 0;padding:14px 16px;">
          <h3 style="margin:0 0 8px;">Rate Limit &amp; Cap State</h3>
          <div class="kv">
            <span>Per-IP Cooldown (1 run / 10 min)</span>
            <strong>${
              capState
                ? capState.ipAllowed
                  ? "READY (0s cooldown)"
                  : `COOLDOWN ACTIVE (${capState.ipCooldownRemainingSec}s remaining)`
                : "Unavailable"
            }</strong>
          </div>
          <div class="kv">
            <span>Global Daily Cap (${capState?.dateUtc || "today"})</span>
            <strong>${capState ? `${capState.globalUsedToday} / ${capState.globalMaxPerDay} runs used (${capState.globalRemainingToday} remaining)` : "Unavailable"}</strong>
          </div>
          <div class="kv">
            <span>Hosted Demo Buyer Node</span>
            <strong>${capState?.demoHostedBuyerAvailable ? "ONLINE" : "OFFLINE"}</strong>
          </div>
        </div>

        ${runError ? `<div class="banner banner-danger" id="selftest-error">${runError}</div>` : ""}

        <div class="btn-row">
          <button class="btn btn-primary" id="btn-run-selftest" type="button" ${canRun ? "" : "disabled"}>
            ${running ? "Running 10 live Fiber cycles (settle + cancel)..." : "Run [SELF-TEST] (10 Cycles)"}
          </button>
          <button class="btn" id="btn-refresh-selftest" type="button">Refresh Cap State</button>
          <a class="btn" href="#/benchmarks">Benchmarks</a>
          <a class="btn" href="#/verify">Public Verify</a>
        </div>

        ${
          lastRun
            ? `
          <div class="banner ${lastRun.passed === lastRun.total ? "banner-ok" : "banner-warn"}" id="selftest-summary" style="margin-top:16px;">
            <strong>${lastRun.label} Completed: ${lastRun.passed} / ${lastRun.total} PASS</strong>
            &nbsp;·&nbsp; Settle: <strong>${lastRun.summary.settlePassed}/${lastRun.summary.settleTotal}</strong>
            &nbsp;·&nbsp; Cancel: <strong>${lastRun.summary.cancelPassed}/${lastRun.summary.cancelTotal}</strong>
            <br/>
            Median timings: Lock <code>${lastRun.summary.medianLockMs ?? "—"} ms</code> · Settle <code>${lastRun.summary.medianSettleMs ?? "—"} ms</code> · Cancel <code>${lastRun.summary.medianCancelMs ?? "—"} ms</code>
            · Excluded from product stats: <code>${lastRun.excludedFromProductStats}</code>
          </div>
          <div class="table-wrap" tabindex="0" role="region" aria-label="Order records" style="margin-top:12px;">
            <table class="data-table" id="selftest-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Mode</th>
                  <th>Order ID (benchmark)</th>
                  <th>Lock</th>
                  <th>Settle / Cancel</th>
                  <th>Total</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                ${lastRun.cycles
                  .map(
                    (c) => `<tr>
                      <td>${c.idx}</td>
                      <td><code>${c.mode.toUpperCase()}</code></td>
                      <td class="mono">${c.orderId ? c.orderId.slice(0, 18) + "…" : "—"}</td>
                      <td class="mono">${c.lockMs != null ? c.lockMs + " ms" : "—"}</td>
                      <td class="mono">${c.actionMs != null ? c.actionMs + " ms" : "—"}</td>
                      <td class="mono">${c.totalMs != null ? c.totalMs + " ms" : "—"}</td>
                      <td>${c.ok ? `<span class="pill pill-ok">PASS</span>` : `<span class="pill pill-danger">FAIL: ${escapeHtml(c.error || "error")}</span>`}</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `
            : ""
        }
      </div>
    </div>`
line 4212
`
          <div class="banner ${lastRun.passed === lastRun.total ? "banner-ok" : "banner-warn"}" id="selftest-summary" style="margin-top:16px;">
            <strong>${lastRun.label} Completed: ${lastRun.passed} / ${lastRun.total} PASS</strong>
            &nbsp;·&nbsp; Settle: <strong>${lastRun.summary.settlePassed}/${lastRun.summary.settleTotal}</strong>
            &nbsp;·&nbsp; Cancel: <strong>${lastRun.summary.cancelPassed}/${lastRun.summary.cancelTotal}</strong>
            <br/>
            Median timings: Lock <code>${lastRun.summary.medianLockMs ?? "—"} ms</code> · Settle <code>${lastRun.summary.medianSettleMs ?? "—"} ms</code> · Cancel <code>${lastRun.summary.medianCancelMs ?? "—"} ms</code>
            · Excluded from product stats: <code>${lastRun.excludedFromProductStats}</code>
          </div>
          <div class="table-wrap" tabindex="0" role="region" aria-label="Order records" style="margin-top:12px;">
            <table class="data-table" id="selftest-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Mode</th>
                  <th>Order ID (benchmark)</th>
                  <th>Lock</th>
                  <th>Settle / Cancel</th>
                  <th>Total</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                ${lastRun.cycles
                  .map(
                    (c) => `<tr>
                      <td>${c.idx}</td>
                      <td><code>${c.mode.toUpperCase()}</code></td>
                      <td class="mono">${c.orderId ? c.orderId.slice(0, 18) + "…" : "—"}</td>
                      <td class="mono">${c.lockMs != null ? c.lockMs + " ms" : "—"}</td>
                      <td class="mono">${c.actionMs != null ? c.actionMs + " ms" : "—"}</td>
                      <td class="mono">${c.totalMs != null ? c.totalMs + " ms" : "—"}</td>
                      <td>${c.ok ? `<span class="pill pill-ok">PASS</span>` : `<span class="pill pill-danger">FAIL: ${escapeHtml(c.error || "error")}</span>`}</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `
line 4237
`<tr>
                      <td>${c.idx}</td>
                      <td><code>${c.mode.toUpperCase()}</code></td>
                      <td class="mono">${c.orderId ? c.orderId.slice(0, 18) + "…" : "—"}</td>
                      <td class="mono">${c.lockMs != null ? c.lockMs + " ms" : "—"}</td>
                      <td class="mono">${c.actionMs != null ? c.actionMs + " ms" : "—"}</td>
                      <td class="mono">${c.totalMs != null ? c.totalMs + " ms" : "—"}</td>
                      <td>${c.ok ? `<span class="pill pill-ok">PASS</span>` : `<span class="pill pill-danger">FAIL: ${escapeHtml(c.error || "error")}</span>`}</td>
                    </tr>`
line 4244
`<span class="pill pill-danger">FAIL: ${escapeHtml(c.error || "error")}</span>`
```

## route

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 4477
"rt"
```

## getFxRate

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 9
"GET"
line 9
"/api/fx-rate"
```

## loadFiberJs

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 19
"@nervosnetwork/fiber-js"
```

## loadYaml

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 24
"yaml"
```

## loadCcc

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 29
"@ckb-ccc/core"
```

## measureWalletStage

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 140
`carly-wallet:${stage}`
```

## bytesToBase64

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 319
""
```

## enrollSellerIdentity

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 340
"undefined"
line 343
"readonly"
line 349
"Choose a seller backup passphrase of at least 12 characters. Keep it somewhere safe. You need it to move your seller identity to another device."
line 350
"Seller backup setup was cancelled."
line 355
"readwrite"
```

## signSellerCreateOrderPayload

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 364
"Secure seller identity is required."
line 368
"ECDSA"
line 368
"SHA-256"
```

## exportEncryptedSellerKey

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 382
"Seller key unavailable in this browser."
line 385
"application/json"
line 387
"a"
line 389
`carly-seller-key-${identity.sellerId.slice(0, 8)}.enc.json`
```

## importEncryptedSellerKey

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 398
"carly-seller-key-v1"
line 399
"raw"
line 399
"PBKDF2"
line 399
"deriveKey"
line 400
"PBKDF2"
line 400
"SHA-256"
line 400
"AES-GCM"
line 400
"decrypt"
line 401
"AES-GCM"
line 403
"pkcs8"
line 403
"ECDSA"
line 403
"P-256"
line 403
"sign"
line 404
"spki"
line 404
"ECDSA"
line 404
"P-256"
line 404
"verify"
line 405
"Choose a new backup passphrase of at least 12 characters to upgrade this older backup."
line 414
"readwrite"
```

## _statusPill

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 1009
"SETTLED"
line 1010
"pill-ok"
line 1011
"LOCKED"
line 1012
"pill-info"
line 1013
"CANCELLED"
line 1013
"EXPIRED"
line 1014
"pill-danger"
line 1015
"pill-warn"
line 1016
`<span class="pill ${cls}">${status}</span>`
```

## renderSellerPublicProfileView

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 3418
"GET"
line 3418
`/api/sellers/${sellerId}/orders`
line 3420
`<div class="shell-wide"><div class="card"><div class="banner banner-danger">${escapeHtml(err.message)}</div><a href="#/verify" class="btn">Back to /verify</a></div></div>`
line 3425
"ALL"
line 3429
"ALL"
line 3432
"SETTLED"
line 3433
"TUSD"
line 3439
`<div class="shell-wide">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h1 style="margin:0;">Seller Order Book &amp; Public Record</h1>
          <span class="pill pill-ok">CRYPTOGRAPHIC SELLER ID</span>
        </div>
        <p class="mono" style="margin:8px 0 4px;font-size:14px;">Seller ID: <strong>${data.sellerId}</strong></p>
        <p class="muted" style="margin:0 0 12px;font-size:13px;">
          Handle: <strong>${escapeHtml(data.sellerHandle || "none")}</strong> <span class="pill pill-neutral" style="font-size:10.5px;">self-declared</span> ·
          Check this Seller ID matches the Carly link in the seller's Instagram or WhatsApp bio. Carly does not verify Instagram ownership.
        </p>
        <div class="stat-strip" style="margin-bottom:14px;">
          <div class="metric-box"><div class="metric-val">${agg.settled || 0}</div><div class="metric-label">Settled (own wallet)</div></div>
          <div class="metric-box"><div class="metric-val">${agg.refundedBeforeDispatch || 0}</div><div class="metric-label">Refunded pre-dispatch</div></div>
          <div class="metric-box"><div class="metric-val">${agg.refundedAfterDispatch || 0}</div><div class="metric-label">Refunded post-dispatch</div></div>
          <div class="metric-box"><div class="metric-val">${totals.TUSD.toFixed(2)} TUSD / ${totals.CKB.toFixed(2)} CKB</div><div class="metric-label">Settled totals (filtered)</div></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${["ALL", "LOCKED", "SETTLED", "CANCELLED", "EXPIRED"]
              .map(
                (st) =>
                  `<button type="button" class="btn ${statusFilter === st ? "btn-primary" : ""}" data-filter-st="${st}" style="padding:5px 10px;font-size:12px;">${st}</button>`
              )
              .join("")}
          </div>
          <button type="button" class="btn" id="btn-export-csv" style="padding:6px 12px;font-size:12.5px;">Export CSV</button>
        </div>
        ${
          receiptOrder
            ? `<div class="card" id="printable-receipt" style="background:var(--surface);margin-bottom:14px;">
                 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                   <h3 style="margin:0;">Order Receipt · ${receiptOrder.id}</h3>
                   <span>
                     <button type="button" class="btn btn-primary" id="btn-print-receipt" style="padding:4px 10px;font-size:12px;">Print receipt</button>
                     <button type="button" class="btn" id="btn-close-receipt" style="padding:4px 10px;font-size:12px;">Close</button>
                   </span>
                 </div>
                 <div class="kv"><span>Item</span><strong>${escapeHtml(receiptOrder.itemName)}</strong></div>
                 <div class="kv"><span>Amount / Fee</span><span class="mono">${formatAssetAmount(receiptOrder)} (fee: ${receiptOrder.platformFeeDisplay || 0})</span></div>
                 <div class="kv"><span>Status</span><strong>${receiptOrder.status}</strong></div>
                 <div class="kv"><span>Fiber payment hash</span><code style="word-break:break-all;">${receiptOrder.paymentHash || "—"}</code></div>
                 <div class="kv"><span>Payout status / L1 tx</span><code style="word-break:break-all;">${receiptOrder.payout?.status || receiptOrder.autoForwardStatus || "NONE"}${receiptOrder.payout?.txHash ? ` (${receiptOrder.payout.txHash})` : ""}</code></div>
                 <div class="kv"><span>Event sequence</span><code>${receiptOrder.receiptEventSeq || "Not recorded"}</code></div>
                 <div class="kv"><span>Event hash</span><code style="word-break:break-all;">${receiptOrder.receiptEventHash || "Not recorded"}</code></div>
                 <div class="kv"><span>L1 anchor covering this event</span><code style="word-break:break-all;">${receiptOrder.receiptAnchor?.txHash || "Not anchored yet"}</code></div>
               </div>`
            : ""
        }
        <div class="table-wrap" tabindex="0" role="region" aria-label="Order records">
          <table class="data-table">
            <thead><tr><th>Order</th><th>Item</th><th>Amount</th><th>Status</th><th>Payout</th><th>Created</th><th>Receipt</th></tr></thead>
            <tbody>
              ${
                filtered.length
                  ? filtered
                      .map(
                        (o) => `<tr>
                    <td class="mono">${o.id}</td>
                    <td>${escapeHtml(o.itemName)}</td>
                    <td class="mono">${formatAssetAmount(o)}</td>
                    <td><span class="pill pill-neutral">${o.status}</span></td>
                    <td class="mono">${o.payout?.status || o.autoForwardStatus || "—"}</td>
                    <td class="mono">${(o.createdAt || "").slice(0, 16).replace("T", " ")}</td>
                    <td><button type="button" class="btn" data-receipt-id="${o.id}" style="padding:3px 8px;font-size:11.5px;">Receipt</button></td>
                  </tr>`
                      )
                      .join("")
                  : `<tr><td colspan="7" class="muted">No orders matching filter "${statusFilter}".</td></tr>`
              }
            </tbody>
          </table>
        </div>
        <div style="margin-top:14px;"><a href="#/verify" class="btn">← Back to /verify</a></div>
      </div>
    </div>`
line 3447
"none"
line 3458
"ALL"
line 3458
"LOCKED"
line 3458
"SETTLED"
line 3458
"CANCELLED"
line 3458
"EXPIRED"
line 3461
`<button type="button" class="btn ${statusFilter === st ? "btn-primary" : ""}" data-filter-st="${st}" style="padding:5px 10px;font-size:12px;">${st}</button>`
line 3461
"btn-primary"
line 3461
""
line 3463
""
line 3469
`<div class="card" id="printable-receipt" style="background:var(--surface);margin-bottom:14px;">
                 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                   <h3 style="margin:0;">Order Receipt · ${receiptOrder.id}</h3>
                   <span>
                     <button type="button" class="btn btn-primary" id="btn-print-receipt" style="padding:4px 10px;font-size:12px;">Print receipt</button>
                     <button type="button" class="btn" id="btn-close-receipt" style="padding:4px 10px;font-size:12px;">Close</button>
                   </span>
                 </div>
                 <div class="kv"><span>Item</span><strong>${escapeHtml(receiptOrder.itemName)}</strong></div>
                 <div class="kv"><span>Amount / Fee</span><span class="mono">${formatAssetAmount(receiptOrder)} (fee: ${receiptOrder.platformFeeDisplay || 0})</span></div>
                 <div class="kv"><span>Status</span><strong>${receiptOrder.status}</strong></div>
                 <div class="kv"><span>Fiber payment hash</span><code style="word-break:break-all;">${receiptOrder.paymentHash || "—"}</code></div>
                 <div class="kv"><span>Payout status / L1 tx</span><code style="word-break:break-all;">${receiptOrder.payout?.status || receiptOrder.autoForwardStatus || "NONE"}${receiptOrder.payout?.txHash ? ` (${receiptOrder.payout.txHash})` : ""}</code></div>
                 <div class="kv"><span>Event sequence</span><code>${receiptOrder.receiptEventSeq || "Not recorded"}</code></div>
                 <div class="kv"><span>Event hash</span><code style="word-break:break-all;">${receiptOrder.receiptEventHash || "Not recorded"}</code></div>
                 <div class="kv"><span>L1 anchor covering this event</span><code style="word-break:break-all;">${receiptOrder.receiptAnchor?.txHash || "Not anchored yet"}</code></div>
               </div>`
line 3480
"—"
line 3481
"NONE"
line 3481
` (${receiptOrder.payout.txHash})`
line 3481
""
line 3482
"Not recorded"
line 3483
"Not recorded"
line 3484
"Not anchored yet"
line 3486
""
line 3496
`<tr>
                    <td class="mono">${o.id}</td>
                    <td>${escapeHtml(o.itemName)}</td>
                    <td class="mono">${formatAssetAmount(o)}</td>
                    <td><span class="pill pill-neutral">${o.status}</span></td>
                    <td class="mono">${o.payout?.status || o.autoForwardStatus || "—"}</td>
                    <td class="mono">${(o.createdAt || "").slice(0, 16).replace("T", " ")}</td>
                    <td><button type="button" class="btn" data-receipt-id="${o.id}" style="padding:3px 8px;font-size:11.5px;">Receipt</button></td>
                  </tr>`
line 3501
"—"
line 3502
""
line 3502
"T"
line 3502
" "
line 3506
""
line 3507
`<tr><td colspan="7" class="muted">No orders matching filter "${statusFilter}".</td></tr>`
line 3516
"[data-filter-st]"
line 3518
"data-filter-st"
line 3522
"[data-receipt-id]"
line 3524
"data-receipt-id"
line 3528
"btn-print-receipt"
line 3530
"btn-close-receipt"
line 3532
"btn-export-csv"
line 3535
"order_id,created_at,item,asset,amount,deposit,fee,status,payout_status,payout_tx,payment_hash\n"
line 3540
""
line 3542
"CKB"
line 3543
"TUSD"
line 3544
"TUSD"
line 3547
"NONE"
line 3548
""
line 3549
""
line 3550
","
line 3552
"\n"
line 3553
"text/csv;charset=utf-8;"
line 3555
"a"
line 3557
`carly-orders-${sellerId.slice(0, 8)}.csv`
```

## renderRiderView

The linked machine-readable catalog retains unchanged entries too.

### Before

```text
```

### After

```text
line 4291
`carly_rider_token_${orderId}`
line 4294
""
line 4294
`#/rider/${orderId}`
line 4296
""
line 4302
"GET"
line 4303
`/api/orders/${orderId}`
line 4305
"X-Carly-Rider-Token"
line 4313
`<div class="phone-pad"><div class="banner banner-danger">${escapeHtml(err.message)}</div></div>`
line 4317
""
line 4318
""
line 4322
"SETTLED"
line 4323
"CANCELLED"
line 4323
"EXPIRED"
line 4324
"LOCKED"
line 4326
"SAFE TO HAND OVER"
line 4328
"DO NOT HAND OVER — RETURN PARCEL"
line 4330
"WAIT FOR BUYER CODE"
line 4331
"NOT LOCKED — DO NOT HAND OVER"
line 4332
"banner-ok"
line 4332
"banner-danger"
line 4332
"banner-warn"
line 4334
`
      <div class="phone-pad" style="padding-top:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span class="muted" style="font-size:12.5px;">RIDER HANDOVER VIEW</span>
          <span class="pill ${riderAuthorized ? "pill-ok" : "pill-warn"}">${riderAuthorized ? "RIDER LINK ACTIVE" : "READ-ONLY"}</span>
        </div>

        <div class="banner ${statusCls}" id="rider-big-status" style="font-size:16px;text-align:center;padding:14px 12px;margin-bottom:14px;">
          <strong>${bigStatus}</strong>
        </div>

        <div style="background:var(--surface);border-radius:var(--radius-card);padding:8px 14px;margin-bottom:14px;font-size:13.5px;">
          <div class="kv"><span>Item</span><strong>${escapeHtml(order.itemName)}</strong></div>
          <div class="kv"><span>Seller</span><span>${escapeHtml(order.sellerHandle)}</span></div>
          <div class="kv"><span>Total locked</span><strong class="tabular">${formatAssetAmount(order)}</strong></div>
        </div>

        ${
          isLocked
            ? `
          <div class="field" style="margin-bottom:10px;">
            <label for="rider-code-input">Enter buyer's delivery code after inspection</label>
            <input id="rider-code-input" class="mono" value="${lastCode.replace(/"/g, "&quot;")}" placeholder="CARLY-XXXX-XXXX-XXXX-XXXX" autocomplete="off" />
          </div>
          <button class="btn btn-primary btn-full" id="btn-rider-confirm" type="button" ${busy ? "disabled" : ""} style="padding:14px;font-size:15px;">
            ${busy ? "Confirming payment..." : "Confirm payment & authorize handover"}
          </button>
          <div id="rider-status-box" style="margin-top:10px;">${statusBanner}</div>
        `
            : `<button class="btn btn-full" id="btn-rider-refresh" type="button">Refresh status</button>`
        }
        <p class="muted" style="margin:12px 0 0;font-size:12px;text-align:center;">
          Rider link can only confirm delivery. It cannot cancel, refund, or withdraw funds.
        </p>
      </div>
    `
line 4338
"pill-ok"
line 4338
"pill-warn"
line 4338
"RIDER LINK ACTIVE"
line 4338
"READ-ONLY"
line 4353
`
          <div class="field" style="margin-bottom:10px;">
            <label for="rider-code-input">Enter buyer's delivery code after inspection</label>
            <input id="rider-code-input" class="mono" value="${lastCode.replace(/"/g, "&quot;")}" placeholder="CARLY-XXXX-XXXX-XXXX-XXXX" autocomplete="off" />
          </div>
          <button class="btn btn-primary btn-full" id="btn-rider-confirm" type="button" ${busy ? "disabled" : ""} style="padding:14px;font-size:15px;">
            ${busy ? "Confirming payment..." : "Confirm payment & authorize handover"}
          </button>
          <div id="rider-status-box" style="margin-top:10px;">${statusBanner}</div>
        `
line 4356
"&quot;"
line 4358
"disabled"
line 4358
""
line 4359
"Confirming payment..."
line 4359
"Confirm payment & authorize handover"
line 4363
`<button class="btn btn-full" id="btn-rider-refresh" type="button">Refresh status</button>`
line 4371
"btn-rider-refresh"
line 4379
"btn-rider-confirm"
line 4380
"rider-code-input"
line 4386
`<div class="banner banner-danger">Ask the buyer for their delivery code first.</div>`
line 4394
""
line 4397
"POST"
line 4397
`/api/orders/${order.id}/verify-handover`
line 4397
"X-Carly-Rider-Token"
line 4399
`<div class="banner banner-danger"><strong>Invalid code.</strong> Do NOT hand over the parcel.</div>`
line 4404
`<div class="banner banner-info">Checking the locked payment... Do NOT hand over yet.</div>`
line 4407
"X-Carly-Rider-Token"
line 4408
"POST"
line 4408
`/api/orders/${order.id}/verify-handover`
line 4412
`<div class="banner banner-danger"><strong>Payment unavailable (${live.fiberStatus || live.orderStatus}) — DO NOT HAND OVER.</strong></div>`
line 4416
"POST"
line 4416
`/api/orders/${order.id}/settle`
line 4419
""
line 4423
`<div class="banner banner-danger"><strong>Network or hub error — DO NOT HAND OVER yet.</strong> ${escapeHtml(err.message)}<br/>Tap Confirm again once signal returns.</div>`
```

