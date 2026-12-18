> Historical document. Use the active document and dated fixtures for current status.

# Phase 3 — Direct Seller Settlement & Fiber `v0.11.0-rc2` Feasibility Analysis

> **Status:** Feasibility investigation complete (2026-12-17).
> **Recommendation:** **Preserve the verified `fnn v0.10.1` deployment for the December 18, 2026 hackathon submission**, retain the working CKB & `test TUSD` L1 seller withdrawal flow, and treat `v0.11.0-rc2` hosted LSP + trampoline routing as a post-hackathon architectural milestone once `v0.11.0` stabilizes out of RC.

---

## 1. Official Fiber `v0.11.0-rc2` & `fiber-js` Verification

Verified directly against:
- Official GitHub Release `nervosnetwork/fiber` [`v0.11.0-rc2`](https://github.com/nervosnetwork/fiber/releases/tag/v0.11.0-rc2) (published `2026-12-02T05:23:42Z`, marked `prerelease: true`, *"Not for mainnet"*).
- Official `crates/fiber-lsp-sdk/README.md` at tag `v0.11.0-rc2`.
- npm registry `@nervosnetwork/fiber-js`: `latest` = `0.10.1`, `next` = `0.11.0-rc2`.

### Verified capabilities in `v0.11.0-rc2`
1. **V2-only channel protocol & database epoch `20261113000001`:**
   - V1 channels and V1 P2P are completely removed. `CHANNEL_V2` is required in the `Init` handshake.
   - Database migration is **irreversible**; old `v0.10.1` binaries cannot open a migrated database.
   - Official warning: *"Restoring stale signer state can reuse a V2 MuSig2 nonce and leak the channel funding private key."*
   - Official warning: *"V2 recovery, nonce rotation and cooperative-close replay are young and still stabilizing. RPC types and LSP APIs may change between RCs."*
2. **First cut of Hosted LSP (`fiber-lsp-sdk` + LSP runtime):**
   - Runs one public **trampoline node** alongside isolated **tenant runtimes** (`$BASE_DIR/lsp/tenants/<tenant-id>`).
   - Tenants receive payments while **offline** via durable buffered delivery.
   - **Remote signer boundary:** LSP holds the tenant's protocol identity key; client retains `RootSigner` external channel-signing keys via `open_channel_with_external_funding`, `lsp_register_tenant`, and WebSocket subscriptions (`channel_signing`, `watchtower_signing`).
   - **Important limitation (quoted from release notes):** *"External signing alone does not make the service trustless: the LSP still controls availability, constructs tenant invoices and holds upstream TLCs during buffered delivery."*
3. **Browser wallet compatibility:**
   - `fiber-lsp-sdk` is a **Rust crate** (`wasm32-unknown-unknown` compatible) requiring custom `SignerStore` (IndexedDB), `TenantOpeningRpc`, `FundingVerifier`, and `OpeningPersistence` adapters — it is **not** a drop-in JavaScript API inside `@nervosnetwork/fiber-js@0.10.1`.
   - Browser-to-browser 2-hop routing on `v0.10.1` currently fails with `PathFind error: no path found` without `trampoline_hops` (documented in [nervosnetwork/fiber#1876](https://github.com/nervosnetwork/fiber/issues/1876)).

---

## 2. Does LSP Actually Solve Carly's Routing, Custody & Liquidity Limits?

| Problem | Solved by `v0.11.0-rc2` LSP? | Honest explanation |
| :--- | :---: | :--- |
| **Offline seller receiving** | **Yes (partially)** | Durable buffered delivery lets a seller tenant receive while offline, though the LSP still holds upstream TLCs until the seller reconnects. |
| **2-hop browser buyer → seller routing** | **Yes (via trampoline node)** | The LSP's public trampoline node routes payments from a browser buyer to a private seller tenant without requiring the browser to sync the full gossip graph. |
| **Zero hub custody of settled seller funds** | **Partially** | Seller holds `RootSigner` channel-signing keys so the hub cannot unilaterally steal channel funds, **but** the LSP still constructs invoices and controls liveness/availability. |
| **Inbound liquidity for new sellers** | **No (still requires capital)** | A new Lagos vendor has zero inbound channel capacity; the LSP (or seller) must still lock CKB/xUDT liquidity into a channel before the seller can receive. |
| **Atomic 0.5% platform fee** | **Yes (via routing fee)** | Setting Carly's trampoline hop `tlc_fee_proportional_millionths = 5000` (0.5%) collects the fee **atomically** inside the Fiber TLC only if the goods hold settles (`0` fee on cancel/expiry). Dispatch deposits (`H₁`) would need a `0`-fee route or separate channel policy. |
| **Hold invoice compatibility** | **Needs verification on RC2** | Standard `new_invoice(payment_hash)` + `settle_invoice(S₂)` works on `fnn` nodes, but LSP-buffered hold-invoice settlement across an offline tenant + external signer has not yet been stabilized in RC2. |

---

## 3. Proposed Future Architecture (Post-RC Stabilization)

```
Buyer Browser (fiber-js WASM, holds S₂)
   │  2-hop trampoline hold invoice (H₂ = sha256(S₂))
   ▼
Carly Trampoline / LSP Node (v0.11.0+ stable)
   │  Atomic 0.5% forwarding fee (5,000 ppm) on goods hop only
   ▼
Seller Independent Node / LSP Tenant (holds RootSigner key)
   └─ Settles H₂ with buyer's S₂ directly into seller's own channel balance
```

- **Verified supported APIs (`v0.11.0-rc2`):** `lsp_register_tenant`, `open_channel_with_external_funding`, `channel_signing` / `watchtower_signing` WS subscriptions, `send_payment` with `trampoline_hops`, `new_invoice` (`payment_hash` only), `settle_invoice`.
- **Required dependencies:** Upgrading Railway Hub `fnn` from `v0.10.1` → `v0.11.0-rc2+`, upgrading `@nervosnetwork/fiber-js` to `0.11.0-rc2+`, compiling a custom Rust→WASM wrapper around `fiber-lsp-sdk` with IndexedDB `SignerStore` (with strict anti-rollback protection to prevent MuSig2 nonce reuse).
- **Expected implementation effort:** 4–7 engineering days (Rust/WASM signer integration + external funding flow + trampoline hold-invoice testing + migration testing).
- **Migration risks:** Irreversible DB epoch `20261113000001` on Railway `/data` volume; risk of breaking existing 20 `ChannelReady` channels (including the 4,000 CKB and 5,000 `test TUSD` channels); RC2 known V2 nonce counter mismatch issues.
- **Security implications:** Stale IndexedDB/browser backup restore on a V2 external signer can reuse a MuSig2 nonce and leak the seller's channel funding private key.
- **Rollback strategy:** Would require provisioning a completely separate isolated Railway service + fresh volume (never upgrading the live `v0.10.1` volume in place) so the live `v0.10.1` deployment can remain untouched.

---

## 4. Integration Decision (Recommendation for Checkpoint)

Per **Rule 7 (Deadline awareness)** and **Phase 3.3**:
- **Submission deadline:** December 18, 2026, 23:59 UTC (~38 hours remaining).
- **Recommendation (Option B):** **Do NOT migrate the live `v0.10.1` hub or build a fragile RC2 LSP integration before submission.** Preserve the verified `fnn v0.10.1` architecture and working external CKB + `test TUSD` L1 seller withdrawal flow, and present this verified `v0.11.0-rc2` technical analysis + atomic trampoline-fee path as Carly's concrete post-hackathon architecture.

---

## Verified `fnn v0.11.0-rc2` Isolated Spike Addendum (`2026-12-18`)

Executed via `node scripts/spike-v011.mjs` against an isolated `fnn Fiber v0.11.0-rc2 (b6f722f 2026-12-02)` node in `/tmp` (production `v0.10.1` Railway Hub untouched). Raw RPC evidence committed in [`fixtures/spike_v011.json`](../../fixtures/spike_v011.json).

- **Verified directly on `fnn v0.11.0-rc2`:**
  - `node_info` boots cleanly on CKB Testnet (`v0.11.0-rc2`).
  - Hold invoice creation (`new_invoice` with `payment_hash` only, no `payment_preimage`) succeeds.
  - `settle_invoice` with wrong preimage is rejected inside `fnn`.
  - `cancel_invoice` transitions hold invoice to `Cancelled`.
  - `send_payment` recognizes `trampoline_hops` RPC field.
  - `open_channel` recognizes `tlc_fee_proportional_millionths: "0x1388"` (`5000` ppm = `0.5%` forwarding fee).
- **Not yet verified / blocking production migration today:**
  - Full 3-node funded L1 channel trampoline settle (`Buyer -> Carly(5000ppm) -> Seller`) was not funded/run in this spike.
  - `@nervosnetwork/fiber-js` browser WASM on npm is still `0.10.1`; migrating the Railway Hub to `v0.11.0-rc2` before a matching browser WASM release risks breaking browser-to-Hub channel compatibility. Production remains on `v0.10.1`.
