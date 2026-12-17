# Reported GitHub Issues — CKB Fiber & fiber-js (v0.10.1)

Status: **Reported on `nervosnetwork/fiber` (2026-12-17)** — each issue below was re-verified against live `fnn v0.10.1 (d9b6bbd 2026-11-14)` and `@nervosnetwork/fiber-js@0.10.1` (monorepo `nervosnetwork/fiber`) on CKB Testnet.

| # | Summary | Issue |
| --- | --- | --- |
| 1 | Default `send_payment` `tlc_expiry_limit` pads short hold invoices out to 11.4 days | [nervosnetwork/fiber#1872](https://github.com/nervosnetwork/fiber/issues/1872) |
| 2 | `--help` reports `--fiber-tlc-expiry-delta` default as 1 day vs. runtime 4 hours | [nervosnetwork/fiber#1873](https://github.com/nervosnetwork/fiber/issues/1873) |
| 3 | `fiber-js` README `parseDocument(..., { schema: "failsafe" })` + boolean `false` throws | [nervosnetwork/fiber#1874](https://github.com/nervosnetwork/fiber/issues/1874) |
| 4 | Live concurrent in-flight TLC cap hits 90 while `MAX_TLC_NUMBER_IN_FLIGHT` is 125 | [nervosnetwork/fiber#1875](https://github.com/nervosnetwork/fiber/issues/1875) |
| 5 | `fiber-js` browser WASM light node 2-hop payment fails with `PathFind error: no path found` | [nervosnetwork/fiber#1876](https://github.com/nervosnetwork/fiber/issues/1876) |

---

## Issue 1 — `nervosnetwork/fiber`: Default `send_payment` `tlc_expiry_limit` (14 days) pads short hold invoices out to 11.4 days

- **Target repo:** `nervosnetwork/fiber`
- **Filed issue:** https://github.com/nervosnetwork/fiber/issues/1872
- **Version:** `fnn Fiber v0.10.1 (d9b6bbd 2026-11-14)` on CKB Testnet (`Pudge`)
- **Reproduction:**
  1. On payee (`hub`), call `new_invoice` with `payment_hash` (hold invoice, `hash_algorithm: "sha256"`) and `final_expiry_delta: "0x927c00"` (`9,600,000 ms` = 160 min).
  2. On payer (`buyer`), call `send_payment` with `{ invoice }` and **omit** `tlc_expiry_limit`.
  3. Inspect `list_channels` → `pending_tlcs[0].expiry` vs `Date.now()`.
  4. Reproducible via [`scripts/test-tlc-expiry-cap.mjs`](../scripts/test-tlc-expiry-cap.mjs) (evidence: [`fixtures/pillar3/tlc_expiry_cap_test.json`](../fixtures/pillar3/tlc_expiry_cap_test.json), [`fixtures/pillar3/path3B_tlc_expire_30.json`](../fixtures/pillar3/path3B_tlc_expire_30.json)).
- **Observed behaviour:** `send_payment` defaults `tlc_expiry_limit` to 14 days and applies random privacy padding across the full 14-day budget. Observed TLC expiries on a 160-minute invoice were **400 min, 2,080 min (34.7 h), and 16,480 min (11.4 days)** on 1-hop, and **38.0 h–138.7 h** on 2-hop (0/30 refunded by +210 min). Passing `tlc_expiry_limit: 9660000` fails with `tlc_expiry_limit 9660000 is too small for random expiry reserve 14400000`.
- **Expected behaviour:** Either bound default random expiry padding relative to `final_expiry_delta` (e.g., `final_expiry_delta + 4h` reserve) or document prominently in `send_payment` RPC docs that hold-invoice callers MUST pass `tlc_expiry_limit >= final_expiry_delta + 14_400_000` to avoid multi-day locks.

---

## Issue 2 — `nervosnetwork/fiber`: `--help` reports `--fiber-tlc-expiry-delta` default as `86400000` (1 day), but runtime `node_info` returns `14400000` (4 hours)

- **Target repo:** `nervosnetwork/fiber`
- **Filed issue:** https://github.com/nervosnetwork/fiber/issues/1873
- **Version:** `fnn Fiber v0.10.1 (d9b6bbd 2026-11-14)`
- **Reproduction:**
  1. Run `./fnn --help | grep -A 2 fiber-tlc-expiry-delta`.
  2. Start `fnn` without overriding `--fiber-tlc-expiry-delta` and call RPC `node_info`.
- **Observed behaviour:**
  - `--help` prints: `[default: 86400000 (1 day)]`.
  - Live `node_info` returns: `"tlc_expiry_delta": "0xdbba00"` (`14,400,000 ms` = **4 hours**).
- **Expected behaviour:** CLI help text and runtime default should match (`14400000` / 4 hours in `--help`, or runtime matching `86400000`), so integrators calculating multi-hop `tlc_expiry_limit` budgets don't miscompute by 20 hours per hop.

---

## Issue 3 — `nervosnetwork/fiber-js`: README `parseDocument(..., { schema: "failsafe" })` + boolean `false` throws `Error: Tag not resolved for Boolean value`

- **Target repo:** `nervosnetwork/fiber` (`@nervosnetwork/fiber-js`)
- **Filed issue:** https://github.com/nervosnetwork/fiber/issues/1874
- **Version:** `@nervosnetwork/fiber-js@0.10.1` (npm) with `yaml@2.x`
- **Reproduction:**
  1. Follow lines 72–83 of `node_modules/@nervosnetwork/fiber-js/README.md` verbatim:
     ```js
     const config = parseDocument(
       fiber.getDefaultConfig("testnet", "https://testnet.ckbapp.dev/"),
       { schema: "failsafe" },
     );
     config.setIn(["fiber", "announce_listening_addr"], false);
     config.toString();
     ```
- **Observed behaviour:** Throws `Error: Tag not resolved for Boolean value` because YAML's `failsafe` schema only recognizes string, sequence, and mapping tags (not native JS booleans).
- **Expected behaviour:** Update the README example to pass `"false"` as a string (`config.setIn(["fiber", "announce_listening_addr"], "false")`) or omit `{ schema: "failsafe" }` so copy-pasting the quickstart works out of the box.

---

## Issue 4 — `nervosnetwork/fiber`: Live concurrent in-flight TLC cap hits 90 while `MAX_TLC_NUMBER_IN_FLIGHT` is 125

- **Target repo:** `nervosnetwork/fiber`
- **Filed issue:** https://github.com/nervosnetwork/fiber/issues/1875
- **Version:** `fnn Fiber v0.10.1 (d9b6bbd 2026-11-14)`
- **Reproduction:**
  1. Open a single 9,900 CKB channel `buyer -> hub` with default parameters.
  2. Mint 125 1-CKB hold invoices on `hub` and call `send_payment` sequentially without settling (`fixtures/pillar2/2b_in_flight_tlc_cap.json`, [`scripts/pillar2-limits.mjs`](../scripts/pillar2-limits.mjs)).
- **Observed behaviour:** Holds #1–#90 lock cleanly; hold #91 fails with `PathFind error: no path found` (despite ~9,800 CKB outbound liquidity remaining and `MAX_TLC_NUMBER_IN_FLIGHT = 125` in `channel.rs`).
- **Expected behaviour:** Either allow up to the documented/negotiated `125` in-flight TLCs per direction, or return a specific error (`MaxTlcInFlightReached`) rather than a generic `PathFind error: no path found` and document the effective 90-TLC default cap.

---

## Issue 5 — `nervosnetwork/fiber-js`: Browser WASM light node 2-hop payment fails with `PathFind error: no path found`

- **Target repo:** `nervosnetwork/fiber` (`@nervosnetwork/fiber-js`)
- **Filed issue:** https://github.com/nervosnetwork/fiber/issues/1876
- **Version:** `@nervosnetwork/fiber-js@0.10.1` connected to `fnn v0.10.1` hub over WSS
- **Reproduction:**
  1. Boot `@nervosnetwork/fiber-js@0.10.1` in Chrome (Desktop or Android) with a private channel (`public: false`) to `hub`, while `hub` has a public/ready channel to `seller`.
  2. Send 1-hop payments `browser -> hub`: succeeds **50/50** on Desktop Chrome and **50/50** on Android Chrome ([`fixtures/pillar4/desktop_chrome.json`](../fixtures/pillar4/desktop_chrome.json), [`fixtures/pillar4/android_chrome.json`](../fixtures/pillar4/android_chrome.json)).
  3. Send a 2-hop hold payment `browser -> hub -> seller` using a `seller` invoice.
- **Observed behaviour:** Fails immediately with `PathFind error: no path found` because the browser light node does not hold the downstream gossip graph for `hub -> seller`.
- **Expected behaviour:** Document clearly in `fiber-js` quickstart/routing docs that browser light nodes require `trampoline_hops` (or explicit `hop_hints`) for multi-hop payments, and provide a minimal working 2-hop `trampoline_hops` example in `fiber-js`.
