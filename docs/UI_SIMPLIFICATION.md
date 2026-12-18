> SHIPPED UPDATE: Commit c26e178 is now pushed and deployed to https://carly-five.vercel.app. Vercel deployment dpl_HfNU338Y35CMKbB3YHovXqUeQ2Gf is Ready. The public JS bundle matches the verified local build. Live 375px UI create, demo lock, rider settlement, cancel/refund and axe checks pass. Live measurements confirm 69 buyer words before Lock and 55 create words excluding labels. See fixtures/ui_production_release.json. Earlier rollback decisions below remain historical, and the independent-wallet readiness timeout remains unresolved.

> CURRENT UPDATE: The user subsequently explicitly requested this simplified UI be used in production. The saved candidate has been reapplied without payment-code changes. Fresh local Chrome checks pass UI creation, demo lock, rider settlement, cancellation/refund, NGN fallback and axe. The earlier wallet-readiness timeout remains a known limitation; it is not claimed fixed. Current release status is recorded in fixtures/ui_production_release.json. The previous rollback decision below is retained as history.

> RELEASE DECISION: NOT DEPLOYED. The independent real browser-WASM suite timed out waiting for #btn-pay-wasm after four minutes. In accordance with the user's fail/revert rule, web/main.js and touched existing verification scripts were restored to their pre-pass versions. Screenshots/counts below describe the proposed candidate, not the current working UI or public deployment. The exact candidate is retained in UI_SIMPLIFICATION_CANDIDATE.patch. No cause beyond the observed timeout is asserted. No local node store was reset to force a pass.

# UI simplification — candidate reverted, not deployed

## Scope and unchanged authority

I changed markup, visual hierarchy, copy and accessibility roles. The before source snapshot and AST audit show all 51 API/Fiber/cryptographic calls identical, all element IDs retained and all data attributes identical (`fixtures/ui_safety_audit.json`). No payment payload, handler, signing, deposit math, API route or event name was changed in this pass. The calculation note reuses the existing computed amounts; only its displayed string changed.

## Measurement

Before: deployed site. After: built local UI preview, forwarding to the unchanged real deployed testnet API. Chrome, fresh contexts per route, 375×667 and 1440×667. Screenshots: `docs/ui_before/` and `docs/ui_after/`. Raw counts: `fixtures/ui_before.json`, `fixtures/ui_after.json`.

Visible words mean all text rendered by default outside closed Details content, not just words in the viewport. Create excludes labels. Buyer-before-Lock includes seller/item names, progress and summary, but excludes closed panels. The representative item is “Test parcel”; unusually long merchant/item names can raise the count. These are single-screen measurements, not population metrics.

| Default screen | Before words (375px) | After words (375px) |
| --- | ---: | ---: |
| create | 123 | 55 |
| buyer | 176 | 111 |
| seller | 108 | 94 |
| rider | 38 | 42 |
| orders | 32 | 30 |
| how | 278 | 105 |

Buyer words before Lock: **157 → 69**, target ≤70. Lock bottom: **1157px → 632px**, entirely inside the 667px viewport. Create default words excluding labels: **123 → 55**, target ≤80. Values may vary with live order/count data. The rider gained a visible TEST MODE label and permission summary, intentionally prioritizing required disclosure over a lower count. The seller list has one primary create action and keeps its device-local explanation under About this list.

## What moved

- Buyer: anonymous-timing consent is at the bottom. Seller identity is an Unverified seller disclosure. Refund timing, wallet/custody information and longer deposit wording are in native Details. Wallet choices remain secondary below the primary lock action, preserving existing test selectors. The exact rejection amounts and check-before-code instruction remain visible.
- Create: handle, item, amount and dispatch cost remain outside Details. Asset, NGN reference, delivery window, payout address, cap and fee explanation are inside More options. Seller identity/backup/restore are inside Seller account. A compact live summary shows total, refundable rider deposit and net after goods-only fee, before withdrawal costs.
- Seller handover: extra tools are under More actions; order metadata is collapsed. Authorization banners and the primary confirmation action remain unchanged in authority.
- Rider: one confirmation action and the large status remain. Permissions are in native Details; TEST MODE is explicit.
- Seller list: device-local scope is under About this list; one create-link action remains.
- How it works: short human instructions first. Network/protocol measurements and custody details are collapsed. Existing technical tabs and all handler attributes remain. Create a link is the primary action.

## Verification and limitations

Lint, 40 tests, build and claims are required before release. Chrome product, NGN rounding/fallback and seller-account backup checks use the same IDs, expanding More options/Seller account when needed. Real testnet demo lock, lost-response settlement recovery, rider settlement and separate cancel/refund have evidence in `fixtures/ui_buyer_rider.json`, `fixtures/ui_acceptance.json`. Axe runs cover the changed routes and the active rider/seller states; current route results are in `fixtures/ui_after.json`. All final pass/fail results, including environment blockers, must be read alongside the release decision below.

A local preview rebuild interrupted early browser runs; the harness now handles that error. A test attempted same-route creation without resetting the created view; the test now navigates away first. The hidden seller ID is read through textContent rather than rendered innerText. These are retained here as verification corrections, not product payment fixes.

The separate independent native-node suite depends on its configured local RPCs and funded channels. Node stores are locked by existing processes; no store was reset, no node key changed and no production protocol was upgraded.

The existing how-it-works test-order tool omits dispatchCost in its payload. I did not fix it because this request explicitly forbids order-payload changes. It remains available as a secondary test tool; Create a link is the working primary route. This known pre-existing issue must be considered in the release decision.

## Exact source copy/layout changes

This appendix records every changed template/message, including dynamic amount expressions, without maintaining an invented duplicate copy list. Context lines are unchanged. Handler expressions shown in context are not edits.

```diff
--- before/web/main.js
+++ after/web/main.js
@@ -591,5 +591,5 @@
       turnTag = "Your turn";
       turnClass = "is-your-turn";
-      turnText = "Lock payment on this slip to confirm your order.";
+      turnText = "Lock payment to order.";
     }
   } else {
@@ -620,5 +620,5 @@
       turnTag = "Waiting";
       turnClass = "is-waiting";
-      turnText = "Waiting for buyer to lock payment on the link.";
+      turnText = "Waiting for buyer payment.";
     }
   }
@@ -1508,17 +1508,22 @@
 
         <form id="create-form">
-          <div style="background:var(--surface);border-radius:var(--radius-card);padding:14px 16px 8px;margin-bottom:14px;">
-            <div class="grid-2" style="gap:10px;">
-              <div class="field" style="margin-bottom:10px;">
+          <div class="grid-2" style="gap:10px;"><div class="field" style="margin-bottom:10px;">
                 <label for="create-seller-handle">Seller handle</label>
                 <input id="create-seller-handle" name="sellerHandle" value="@lagos_kicks" required />
-              </div>
-              <div class="field" style="margin-bottom:10px;">
+              </div><div class="field" style="margin-bottom:10px;">
                 <label for="create-item-name">Item</label>
                 <input id="create-item-name" name="itemName" value="Air Max 90 — Size 43" required />
-              </div>
-            </div>
-            <div class="grid-2" style="gap:10px;">
-              <div class="field" style="margin-bottom:10px;">
+              </div></div>
+          <div class="grid-2" style="gap:10px;"><div class="field" style="margin-bottom:10px;">
+                <label for="create-amount">Order amount</label>
+                <input name="amountCkb" id="create-amount" type="number" step="0.1" min="1" max="400" value="100" required />
+              </div><div class="field" style="margin-bottom:6px;">
+                <label for="create-dispatch-cost">Dispatch cost</label>
+                <input name="dispatchCost" id="create-dispatch-cost" type="number" step="0.1" min="0" max="400" value="10" required />
+              </div></div>
+          <p class="muted" id="deposit-calc-note" style="background:var(--surface);padding:10px;border-radius:var(--radius-control);font-size:13px;"></p>
+          <button type="submit" class="btn btn-primary btn-full">Create Pay-Safely link</button>
+          <details class="settings-drawer"><summary>More options</summary><div class="settings-body">
+<div class="field" style="margin-bottom:10px;">
                 <label for="create-asset">Testnet asset</label>
                 <select name="asset" id="create-asset">
@@ -1526,29 +1531,9 @@
                   <option value="TUSD">test TUSD (test dollars)</option>
                 </select>
-              </div>
-              <div class="field" style="margin-bottom:10px;">
-                <label for="create-amount">Order amount</label>
-                <input name="amountCkb" id="create-amount" type="number" step="0.1" min="1" max="400" value="100" required />
-              </div>
-            </div>
-            <div class="field" style="margin-bottom:10px;" id="ngn-helper-wrap">
+              </div><div class="field" style="margin-bottom:10px;" id="ngn-helper-wrap">
               <label for="create-ngn-ref">Optional: enter price in NGN (fills test TUSD automatically)</label>
               <input id="create-ngn-ref" type="number" min="0" step="100" placeholder="e.g., 50000" />
               <p class="muted" id="ngn-ref-note" style="margin:4px 0 0;font-size:11.5px;">Loading illustrative NGN/USD rate...</p>
-            </div>
-            <div class="grid-2" style="gap:10px;">
-              <div class="field" style="margin-bottom:6px;">
-                <label for="create-dispatch-cost">Your dispatch cost (required when deposit &gt; 0)</label>
-                <input name="dispatchCost" id="create-dispatch-cost" type="number" step="0.1" min="0" max="400" value="10" required />
-              </div>
-              <div class="field" style="margin-bottom:6px;">
-                <label for="create-deposit-rate">Max deposit cap</label>
-                <select name="depositRatePct" id="create-deposit-rate">
-                  <option value="20" selected>Default: min(dispatch cost, 20%)</option>
-                  <option value="10">Lower cap: min(dispatch cost, 10%)</option>
-                </select>
-              </div>
-            </div>
-            <div class="field" style="margin-bottom:6px;">
+            </div><div class="field" style="margin-bottom:6px;">
               <label for="create-delivery-window">Delivery window</label>
               <select id="create-delivery-window" name="deliveryWindowMs">
@@ -1559,9 +1544,5 @@
                 <option value="${168 * 3600 * 1000}">7 days</option>
               </select>
-            </div>
-            <p class="muted" id="deposit-calc-note" style="margin:2px 0 10px;font-size:12px;">
-              Dispatch deposit: <strong>2 test CKB</strong> — defaults to min(dispatch cost, 20% of order), refundable until dispatch.
-            </p>
-            <div class="field" style="margin-bottom:4px;">
+            </div><div class="field" style="margin-bottom:4px;">
               <label for="create-payout-addr">Optional payout address (CKB testnet <code>ckt1...</code>)</label>
               <input name="payoutAddress" id="create-payout-addr" class="mono" placeholder="Leave blank to withdraw later, or paste ckt1... to auto-forward" />
@@ -1569,8 +1550,13 @@
                 Settled funds are <strong>forwarded at settlement if you set an address, otherwise held until withdrawn</strong>.
               </p>
-            </div>
-          </div>
-
-          <button type="submit" class="btn btn-primary btn-full">Create Pay-Safely link</button>
+            </div><div class="field" style="margin-bottom:6px;">
+                <label for="create-deposit-rate">Max deposit cap</label>
+                <select name="depositRatePct" id="create-deposit-rate">
+                  <option value="20" selected>Standard (up to 20%)</option>
+                  <option value="10">Lower (10%)</option>
+                </select>
+              </div>
+          <p class="muted">Carly takes a fee only from successfully paid goods. No fee on rider deposits, cancellations or expired payments. A payout uses a separate testnet wallet.</p>
+          </div></details>
         </form>
         <div id="create-result"></div>
@@ -1580,5 +1566,5 @@
           <a href="#/how-it-works">How it works</a>
         </div>
-        <div id="seller-id-box" style="margin-top:12px;padding:10px 12px;background:var(--surface);border-radius:var(--radius-control);font-size:12px;">
+        <details class="settings-drawer"><summary>Seller account</summary><div id="seller-id-box" style="margin-top:12px;padding:10px 12px;background:var(--surface);border-radius:var(--radius-control);font-size:12px;">
           <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
             <span>Seller ID: <code id="seller-id-label">loading...</code></span>
@@ -1590,6 +1576,6 @@
           </div>
           <input type="file" id="import-seller-key-input" accept=".json,.enc.json,application/json" style="display:none;" />
-          <div id="seller-key-msg" class="muted" style="margin-top:4px;">Put your public record link in your Instagram/WhatsApp bio so buyers can verify your Seller ID.</div>
-        </div>
+          <div id="seller-key-msg" class="muted" style="margin-top:4px;">Put your public record link in your Instagram bio so buyers can check you.</div>
+        </div></details>
       </div>
     `);
@@ -1678,5 +1664,5 @@
         const net = +(amt - fee).toFixed(6);
         if (calcNote) {
-          calcNote.innerHTML = `Dispatch deposit: <strong>${dep} ${unit}</strong> (min of your dispatch cost &amp; ${maxCapPct}% cap — refundable until dispatch).<br/>Carly fee: <strong>0.5% on settled goods (${fee} ${unit})</strong> · 0% on deposit &amp; cancelled/expired orders · Est. net on delivery: <strong>${net} ${unit}</strong>.`;
+          calcNote.innerHTML = `Buyer pays <strong>${amt} ${unit}</strong>. Rider deposit <strong>${dep} ${unit}</strong> (refundable until dispatch). You receive <strong>${net} ${unit}</strong> after Carly’s 0.5% fee, before any withdrawal costs.`;
         }
         return { dep, cost, maxCapPct };
@@ -2107,10 +2093,9 @@
       appEl.innerHTML = wrapPhoneShell(`
         <div class="phone-pad" style="padding-top:12px;">
-          ${consentBar}
           <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
             <span class="muted" style="font-size:13px;">${escapeHtml(order.sellerHandle)} · ${escapeHtml(order.itemName)}</span>
             <span class="test-mode-stamp">TEST MODE</span>
           </div>
-          <div style="font-size:11.5px;margin-bottom:12px;" class="muted">
+          <details style="font-size:11px;margin:4px 0;"><summary>Unverified seller</summary>          <div style="font-size:11.5px;margin-bottom:12px;" class="muted">
             ${
               order.sellerId
@@ -2120,4 +2105,5 @@
           </div>
 
+</details>
           ${renderOrderStepTracker(order, "buyer")}
 
@@ -2132,15 +2118,10 @@
           }
           <p class="muted" style="margin:6px 0 12px;font-size:14px;">
-            Your money stays locked until your parcel arrives. Only your delivery code can release it to the seller.
+            Your money stays locked. Check your parcel before sharing your delivery code.
           </p>
-
-          <div class="prelock-warn" role="note">
-            <span>⚠</span>
-            <span><strong>Give the delivery code only after you've checked the parcel.</strong> Nobody can release your money without it.</span>
-          </div>
 
           <div style="background:var(--surface);border-radius:var(--radius-card);padding:6px 16px;margin-bottom:12px;">
             <div class="kv">
-              <span>Goods payment (locked until handover)</span>
+              <span>Item payment (locked)</span>
               <strong class="tabular">${formatAssetAmount(order, "goods")}</strong>
             </div>
@@ -2148,12 +2129,20 @@
               depLabel
                 ? `<div class="kv">
-                     <span>Dispatch deposit (refundable until dispatch)</span>
+                     <span>Rider deposit</span>
                      <strong class="tabular">${depLabel}</strong>
                    </div>`
                 : ""
             }
-            <div class="kv">
+          </div>
+          <p id="buyer-deposit-rule" style="font-size:12px;margin:6px 0 12px;">If rejected after dispatch, the seller keeps ${formatAssetAmount(order, "deposit")} for the rider. The other ${formatAssetAmount(order, "goods")} returns to you.</p>
+          ${
+            ownWalletReady
+              ? `<button class="btn btn-primary btn-full" id="btn-pay-wasm" type="button">Lock ${amtLabel} (Own wallet)</button>`
+              : `<button class="btn btn-primary btn-full" id="btn-pay-demo" type="button">Lock ${amtLabel}</button>`
+          }
+          <div id="pay-status"></div>
+          <details class="settings-drawer"><summary>Details · <strong id="active-wallet-badge">${ownWalletReady ? "Own browser wallet (non-custodial)" : "Demo wallet (hosted testnet fallback)"}</strong></summary><div class="settings-body">            <div class="kv">
               <span>Paying with</span>
-              <strong id="active-wallet-badge">${ownWalletReady ? "Own browser wallet (non-custodial)" : "Demo wallet (hosted testnet fallback)"}</strong>
+              <span>Wallet shown above</span>
             </div>
             <div class="kv">
@@ -2161,7 +2150,19 @@
               <span class="tabular">${maxRefundHours} hours</span>
             </div>
+          <div class="prelock-warn" role="note">
+            <span>⚠</span>
+            <span><strong>Give the delivery code only after you've checked the parcel.</strong> Nobody can release your money without it.</span>
           </div>
 
           ${
+            order.depositCkb > 0
+              ? `<div class="banner banner-info"  style="margin:0 0 12px;font-size:12.5px;">
+                   <strong>Exact forfeit if rejected after dispatch: ${depLabel}${order.depositRatePct ? ` (${order.depositRatePct}%)` : ""}</strong> — 100% refundable until seller dispatches; kept by the seller to cover dispatch/commitment if the parcel is rejected after dispatch. Remaining goods (${formatAssetAmount(order, "goods")}) release only when you share your code.
+                 </div>`
+              : ""
+          }
+
+</div></details>
+          <div style="font-size:12px;margin-top:8px;">          ${
             bgRunning
               ? `<div class="wallet-progress-wrap" style="margin-bottom:12px;" role="status" aria-live="polite">
@@ -2187,6 +2188,6 @@
             demoAvailable
               ? `<div class="tabs" role="tablist" aria-label="Choose wallet" style="margin-bottom:14px;">
-                   <button class="tab ${walletMode === "hosted-demo" ? "active" : ""}" id="tab-demo" type="button">Demo wallet</button>
-                   <button class="tab ${walletMode === "browser" ? "active" : ""}" id="tab-browser" type="button">${
+                   <button class="tab ${walletMode === "hosted-demo" ? "active" : ""}" id="tab-demo" role="tab" aria-selected="${walletMode === "hosted-demo"}" type="button">Demo wallet</button>
+                   <button class="tab ${walletMode === "browser" ? "active" : ""}" id="tab-browser" role="tab" aria-selected="${walletMode === "browser"}" type="button">${
                      wasmReadyChannel
                        ? "Own wallet · Ready"
@@ -2199,18 +2200,6 @@
           }
 
-          ${
-            order.depositCkb > 0
-              ? `<div class="banner banner-info" id="buyer-deposit-rule" style="margin:0 0 12px;font-size:12.5px;">
-                   <strong>Exact forfeit if rejected after dispatch: ${depLabel}${order.depositRatePct ? ` (${order.depositRatePct}%)` : ""}</strong> — 100% refundable until seller dispatches; kept by the seller to cover dispatch/commitment if the parcel is rejected after dispatch. Remaining goods (${formatAssetAmount(order, "goods")}) release only when you share your code.
-                 </div>`
-              : ""
-          }
-
-          ${
-            ownWalletReady
-              ? `<button class="btn btn-primary btn-full" id="btn-pay-wasm" type="button">Lock ${amtLabel} (Own wallet)</button>`
-              : `<button class="btn btn-primary btn-full" id="btn-pay-demo" type="button">Lock ${amtLabel}</button>`
-          }
-          <div id="pay-status"></div>
+</details>
+
 
           <div class="inline-actions" style="margin-top:8px;">
@@ -2223,5 +2212,6 @@
 
           <p class="muted" style="margin:14px 0 0;font-size:12px;text-align:center;">
-            ${walletFootLine} <a href="#/how-it-works" style="text-decoration:underline;">How it works</a>
+            <details><summary>Wallet information</summary>${walletFootLine} <a href="#/how-it-works" style="text-decoration:underline;">How it works</a></details>
+            ${consentBar}
           </p>
         </div>
@@ -2611,14 +2601,13 @@
     <div class="phone-pad" style="padding-top:10px;">
       <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
-        <a href="#/create" class="quiet-link">← New link</a>
+        <a href="#/create" class="btn btn-primary">Create a link</a>
         <span class="test-mode-stamp">TEST MODE</span>
       </div>
       <h1 style="margin:0 0 6px;font-size:28px;font-weight:600;letter-spacing:-0.03em;">My seller slips</h1>
-      <p class="muted" style="margin:0 0 16px;font-size:13.5px;">Loaded from seller links saved in this browser.</p>
+      <p class="muted" style="margin:0 0 16px;font-size:13.5px;"><details><summary>About this list</summary>Loaded from seller links saved in this browser.</details></p>
       <div id="seller-list-body" style="background:var(--surface);border-radius:var(--radius-card);padding:6px 16px;">
         <p class="muted" style="padding:12px 0;margin:0;font-size:14px;">${stored.length ? "Loading live order statuses..." : "No seller slips stored in this browser yet."}</p>
       </div>
       <div class="inline-actions" style="margin-top:12px;">
-        <a href="#/create">Create a Pay-Safely link →</a>
         <a href="#/how-it-works">How it works</a>
       </div>
@@ -2734,6 +2723,6 @@
           <div class="waybill-top">
             <div class="waybill-meta">
-              <strong>CARLY DISPATCH SLIP · SELLER COPY</strong>
-              SLIP #${order.id.slice(-8).toUpperCase()} · ${windowHours}H WINDOW
+              <strong>Seller order</strong>
+              <details><summary>Order details</summary>SLIP #${order.id.slice(-8).toUpperCase()} · ${windowHours}H WINDOW</details>
             </div>
             <div style="display:flex;flex-direction:column;align-items:flex-end;gap:5px;">
@@ -2747,6 +2736,6 @@
               <p class="waybill-item">${escapeHtml(order.itemName)}</p>
               <p class="waybill-seller">
-                Seller: <strong>${escapeHtml(order.sellerHandle)}</strong> ·
-                ${sellerAuthorized ? "Verified seller link" : "Settle-by-code"}
+                <details><summary>Seller link</summary>Seller: <strong>${escapeHtml(order.sellerHandle)}</strong> ·
+                ${sellerAuthorized ? "Verified seller link" : "Settle-by-code"}</details>
               </p>
             </div>
@@ -2797,11 +2786,11 @@
             </div>
             <div id="local-code-check"></div>
-            <button class="btn btn-primary btn-full" id="btn-settle" type="button">Confirm payment &amp; authorize handover</button>
-            <div class="inline-actions">
+            <button class="btn btn-primary btn-full" id="btn-settle" type="button">Confirm payment</button>
+            <details class="settings-drawer"><summary>More actions</summary><div class="inline-actions">
               ${sellerAuthorized ? `<button id="btn-rider-link" type="button">Create rider link (handover only)</button>` : ""}
               <button id="btn-wrong" type="button">Judge proof: send wrong code to Fiber</button>
               <button id="btn-cancel" class="danger-link" type="button">Void slip &amp; refund</button>
             </div>
-            <div id="rider-link-box"></div>
+            </details><div id="rider-link-box"></div>
             <div id="seller-feedback"></div>
           `
@@ -2865,5 +2854,5 @@
               isVoid
                 ? `<div class="banner banner-danger" style="margin:0 0 12px;"><strong>Return parcel to seller.</strong> Slip ${statusBadge.toLowerCase()} — locked goods funds (${formatAssetAmount(order, "goods")}) were returned to the buyer.</div>`
-                : `<p class="muted" style="margin:0 0 12px;font-size:0.88rem;">Share the buyer slip link so the buyer can lock funds before you dispatch.</p>`
+                : `<p class="muted" style="margin:0 0 12px;font-size:0.88rem;">Send the buyer link before dispatch.</p>`
             }
             <div class="btn-row">
@@ -3041,5 +3030,5 @@
         if (live.payable) {
           if (localCheckEl) {
-            localCheckEl.innerHTML = `<div class="banner banner-warn" id="code-valid-awaiting-settle-banner" style="margin:0 0 10px;"><strong>Code valid &amp; payment locked on Fiber.</strong> Tap <em>Confirm payment &amp; authorize handover</em> below — <strong>do NOT hand over the parcel until settlement is confirmed.</strong></div>`;
+            localCheckEl.innerHTML = `<div class="banner banner-warn" id="code-valid-awaiting-settle-banner" style="margin:0 0 10px;"><strong>Code valid &amp; payment locked on Fiber.</strong> Tap <em>Confirm payment</em> below — <strong>do NOT hand over the parcel until settlement is confirmed.</strong></div>`;
           }
           if (btnSettle) btnSettle.disabled = false;
@@ -3856,14 +3845,15 @@
       tabBody = `
         <div class="card">
-          <h2>5-Minute Live Judge Walkthrough</h2>
+          <h2>Try a delivery</h2>
+          <p>TEST MODE · No real money.</p>
           <ol class="judge-steps">
-            <li><span class="step-num">01</span><span>Click <strong>Launch live test order</strong> below (or open <a href="#/create">Create a link</a>) to generate a real testnet dispatch slip.</span></li>
-            <li><span class="step-num">02</span><span>Lock funds with <strong>Demo wallet (instant)</strong> or switch directly on the slip to <strong>Own browser wallet</strong> (Passkey + Fiber WASM).</span></li>
-            <li><span class="step-num">03</span><span>Open the <strong>seller handover view</strong> and click <strong>Judge proof: try wrong code</strong> — live <code>fnn</code> rejects with <code>-32000: Hash mismatch</code>.</span></li>
-            <li><span class="step-num">04</span><span>Enter the buyer's real <code>CARLY-XXXX-...</code> stub to settle, then switch to the <strong>2. Public Verify &amp; Chain</strong> tab to verify the hash chain &amp; CKB anchor.</span></li>
+            <li><span class="step-num">01</span><span>Create a test order or <a href="#/create" style="text-decoration:underline;">your own link</a>.</span></li>
+            <li><span class="step-num">02</span><span>Lock payment with the demo wallet. Your own wallet is optional.</span></li>
+            <li><span class="step-num">03</span><span>Check the parcel before sharing the delivery code. A wrong code cannot release payment.</span></li>
+            <li><span class="step-num">04</span><span>The rider enters the code and waits for SAFE TO HAND OVER. The seller gets the goods payment after confirmation.</span></li>
           </ol>
           <div class="btn-row">
-            <button class="btn btn-primary" id="btn-judge-test-order" type="button">Launch live test order →</button>
-            <a class="btn" href="#/create">Create custom seller link</a>
+            <details><summary>Test-order tool</summary><button class="btn" id="btn-judge-test-order" type="button">Launch live test order →</button></details>
+            <a class="btn btn-primary" href="#/create">Create a link</a>
             <a class="btn" href="#/">Back to Homepage</a>
           </div>
@@ -3871,5 +3861,5 @@
         </div>
 
-        <div class="grid-2">
+        <details class="settings-drawer"><summary>Technical details and custody</summary><div class="grid-2">
           <div class="card">
             <h2>Cryptographic Rule (Fiber v${healthCache?.fiberVersion || "0.10.1"})</h2>
@@ -3892,5 +3882,5 @@
           </div>
         </div>
-      `;
+</details>      `;
     } else if (judgeTab === "verify") {
       tabBody = `
@@ -4043,13 +4033,21 @@
       <div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;margin-bottom:20px;">
         <div>
-          <p class="hp-eyebrow" style="margin-bottom:6px;">Judges &amp; Protocol Dashboard</p>
+          <p class="hp-eyebrow" style="margin-bottom:6px;">TEST MODE</p>
           <h1 style="margin:0;font-size:clamp(1.6rem,3.5vw,2.2rem);font-weight:600;letter-spacing:-0.03em;line-height:1.1;">
-            How Carly works <span style="font-weight:400;font-style:italic;color:var(--ink-muted);">verified on live CKB Fiber.</span>
+            How Carly works
           </h1>
         </div>
-        <span class="pill pill-ok">fnn v${healthCache?.fiberVersion || "0.10.1"} · Testnet Live</span>
+        <details><summary>Network</summary><span class="pill pill-ok">fnn v${healthCache?.fiberVersion || "0.10.1"} · Testnet Live</span></details>
       </div>
 
-      <div class="stat-strip">
+      <div class="tabs" role="tablist" aria-label="Judge dashboard sections" style="margin-bottom:20px;">
+        <button class="tab ${judgeTab === "overview" ? "active" : ""}" data-jtab="overview" role="tab" aria-selected="${judgeTab === "overview"}" type="button">1. Start Here &amp; Flow</button>
+        <button class="tab ${judgeTab === "verify" ? "active" : ""}" data-jtab="verify" role="tab" aria-selected="${judgeTab === "verify"}" type="button">2. Public Verify &amp; Chain</button>
+        <button class="tab ${judgeTab === "benchmarks" ? "active" : ""}" data-jtab="benchmarks" role="tab" aria-selected="${judgeTab === "benchmarks"}" type="button">3. Benchmarks &amp; Limits</button>
+        <button class="tab ${judgeTab === "wallet" ? "active" : ""}" data-jtab="wallet" role="tab" aria-selected="${judgeTab === "wallet"}" type="button">4. Own Browser Wallet</button>
+      </div>
+
+      ${tabBody}
+      <details class="settings-drawer"><summary>Technical measurements</summary>      <div class="stat-strip">
         <div class="metric-box">
           <div class="metric-val">100/100</div>
@@ -4066,12 +4064,5 @@
       </div>
 
-      <div class="tabs" role="tablist" aria-label="Judge dashboard sections" style="margin-bottom:20px;">
-        <button class="tab ${judgeTab === "overview" ? "active" : ""}" data-jtab="overview" type="button">1. Start Here &amp; Flow</button>
-        <button class="tab ${judgeTab === "verify" ? "active" : ""}" data-jtab="verify" type="button">2. Public Verify &amp; Chain</button>
-        <button class="tab ${judgeTab === "benchmarks" ? "active" : ""}" data-jtab="benchmarks" type="button">3. Benchmarks &amp; Limits</button>
-        <button class="tab ${judgeTab === "wallet" ? "active" : ""}" data-jtab="wallet" type="button">4. Own Browser Wallet</button>
-      </div>
-
-      ${tabBody}
+</details>
     </div>`;
 
@@ -4351,5 +4342,5 @@
       <div class="phone-pad" style="padding-top:12px;">
         <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
-          <span class="muted" style="font-size:12.5px;">RIDER HANDOVER VIEW</span>
+          <span class="muted" style="font-size:12.5px;">Rider handover · TEST MODE</span>
           <span class="pill ${riderAuthorized ? "pill-ok" : "pill-warn"}">${riderAuthorized ? "RIDER LINK ACTIVE" : "READ-ONLY"}</span>
         </div>
@@ -4373,5 +4364,5 @@
           </div>
           <button class="btn btn-primary btn-full" id="btn-rider-confirm" type="button" ${busy ? "disabled" : ""} style="padding:14px;font-size:15px;">
-            ${busy ? "Confirming payment..." : "Confirm payment & authorize handover"}
+            ${busy ? "Confirming payment..." : "Confirm payment"}
           </button>
           <div id="rider-status-box" style="margin-top:10px;">${statusBanner}</div>
@@ -4380,5 +4371,5 @@
         }
         <p class="muted" style="margin:12px 0 0;font-size:12px;text-align:center;">
-          Rider link can only confirm delivery. It cannot cancel, refund, or withdraw funds.
+          <details><summary>Rider permissions</summary>Rider link can only confirm delivery. It cannot cancel, refund, or withdraw funds.</details>
         </p>
       </div>

```

## Final verification outcome

- Candidate: lint, all 40 tests, build and 87 claims passed; all 51 API/Fiber/crypto call sources, original IDs and data attributes matched the before snapshot.
- Product Chrome checks: ten routes/viewport combinations passed. NGN conversion/fallback and seller backup after expanding account Details passed.
- Candidate axe: zero serious/critical on six changed route types at 375px. Active rider and seller pages also passed axe.
- Real demo path: UI creation, lock, rider settle and separate cancellation/refund passed. Offline and lost-response rider recovery passed.
- Broader self-test script: ten test cycles, payout and disclosure checks passed; aggregate product-count comparison was inconclusive during concurrent order creation. The isolated rerun passed all ten cycles with product orders unchanged at 41 before/after (`fixtures/ui_selftest_isolated.json`); it does not override the independent-wallet failure.
- Independent WASM path: FAILED readiness timeout. See fixtures/ui_independent_run.json. This is the release blocker.
- No Vercel deploy or production rollback was needed because production was never updated by this pass. No candidate UI commit was made after the failed gate.

The next action is to establish the independent wallet setup failure's cause on the existing local testnet configuration, rerun against the unchanged UI for comparison, then reapply the saved copy/layout patch only after that regression gate can pass. Fixing a payment/funding issue or the existing judge-tool payload would require a separately scoped change; neither was made here.

The independent script overwrote its default historical fixture on failure. The failed record is preserved as `fixtures/ui_independent_failure.json`; the original successful dated fixture was restored from the earlier isolated-source snapshot. This preserves historical evidence without hiding the failed current run. The claims gate validates historical pointers; it is not proof that the latest independent run passed.

Reproduce the static candidate safety check with `node scripts/ui-safety-audit.mjs`; it applies the saved patch only in a new temporary directory. The screenshot measurements precede the final seller-list navigation deduplication; buyer/create target measurements are unaffected. No deployment readiness is inferred from those measurements.
