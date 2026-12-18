# Capacity & Scaling Note (`docs/CAPACITY.md`)

All capacity numbers below are derived strictly from **measured `fnn v0.10.1` testnet benchmarks** (no unmeasured throughput claims).

## 1. Measured Protocol Constants (`fnn v0.10.1`)

| Metric | Measured Value | Source Fixture |
| :--- | :---: | :--- |
| Max concurrent in-flight TLCs per channel direction | **90** | `fixtures/pillar3/run100_summary.json` (100 concurrent locks -> 90 accepted, 10 rejected `MaxTlcNumberInFlight`) |
| Hold lock + settle/cancel reliability (public Railway Hub) | **300 / 300 (100%)** | `fixtures/railway_public_hub_300.json` |
| Median browser WASM 1-hop lock latency (warm) | **~1.2 s – 2.5 s** | `fixtures/pillar4/one_hop_hold_30.json` |
| Median Fiber settle latency (`settle_invoice`) | **< 1.0 s** | `fixtures/railway_public_hub_300.json` |
| Capped TLC expiry window | `deliveryWindowMs + 4h` | `fixtures/pillar3/one_hop_capped_expire_30.json` |

## 2. Derived Orders / Hub / Day (Current Hub-Hosted v0.10.1 Architecture)

Because a physical Lagos delivery holds a TLC open for **`H` hours** (not milliseconds), throughput is bounded by **concurrent open TLCs**, not RPC speed:

$$\text{Orders / channel / day} = 90 \times \frac{24}{H}$$

- At **`H = 12h`** (same-day Lagos delivery, `[ASSUMPTION]`): **180 orders / channel / day** (`~5,400 orders / channel / month`).
- At **`H = 4h`** (express intra-city delivery, `[ASSUMPTION]`): **540 orders / channel / day** (`~16,200 orders / channel / month`).
- A single Hub node with **`C = 10`** funded buyer-facing liquidity channels supports **`900` concurrent open orders** (`~1,800` same-day deliveries/day).

## 3. Liquidity Required per `N` Active Sellers

Assuming `40` orders/seller/month (`1.33` orders/seller/day), `12h` average hold, and `\$35` (`~₦50,000`) AOV (`[ASSUMPTION]`):
- **Concurrent open orders per seller:** `1.33 × (12 / 24) ≈ 0.67` orders.
- **20 active sellers:** `~13.3` concurrent holds -> **1 channel**, `~\$700` locked liquidity (at 1.5× peak buffer).
- **100 active sellers:** `~66.7` concurrent holds -> **1 channel** (approaching 90-TLC cap -> operate **2 channels**), `~\$3,500` locked liquidity.
- **500 active sellers:** `~333` concurrent holds -> **≥ 4 channels**, `~\$17,500` locked liquidity.
- **1,000 active sellers:** `~667` concurrent holds -> **≥ 8 channels**, `~\$35,000` locked liquidity.

## 4. What Changes with `fnn v0.11+` LSP & Trampoline Routing

In the current `v0.10.1` Hub-hosted model, Carly's Hub is the payment recipient and forwards/withdraws settled balances from a prefunded L1 float. With `fnn v0.11+` trampoline routing and LSP inbound liquidity:
1. **Non-custodial seller settlement:** Payments route `Buyer -> Carly (trampoline hop) -> Seller node`, so settled funds land directly in the seller's own channel rather than a Carly-hosted balance.
2. **Liquidity shifts from L1 float to routing channels:** Carly no longer needs a prefunded L1 payout float, but still requires outbound channel liquidity toward active sellers proportional to concurrent in-flight deliveries.
3. **Atomic forwarding fee:** If `tlc_fee_proportional_millionths=5000` (0.5%) is enforced on the trampoline hop, Carly collects its fee automatically only when `S₂` settles (0% on cancel/expiry). See `fixtures/spike_v011.json` and `docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md` for verified `v0.11.0-rc2` spike results.
