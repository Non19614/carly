# Capacity & Scaling Note (`docs/CAPACITY.md`)

The TLC limit is measured. Daily throughput and liquidity tables are scenario calculations with explicit assumptions. They are not observed production throughput.

## 1. Measured Protocol Constants (`fnn v0.10.1`)

| Metric | Measured Value | Source Fixture |
| :--- | :---: | :--- |
| Max concurrent in-flight TLCs per channel direction | **90** | `fixtures/pillar3/run100_summary.json` (100 concurrent locks -> 90 accepted, 10 rejected `MaxTlcNumberInFlight`) |
| Hold lock + settle/cancel reliability (public Railway Hub) | **300 / 300 (100%)** | `fixtures/railway_public_hub_300.json` |
| Median browser WASM 1-hop lock latency (warm) | **190 ms p50, 207 ms p95 (30 trials, local)** | `fixtures/pillar4/one_hop_hold_30.json` |
| Median Fiber settle latency (`settle_invoice`) | **See per-trial actionMs; includes API/network overhead** | `fixtures/railway_public_hub_300.json` |
| Capped TLC expiry window | `deliveryWindowMs + 4h` | `fixtures/pillar3/one_hop_capped_expire_30.json` |

## 2. Derived Orders / Hub / Day (Current Hub-Hosted v0.10.1 Architecture)

Because a physical Lagos delivery holds a TLC open for **`H` hours** (not milliseconds), throughput is bounded by **concurrent open TLCs**, not RPC speed:

$$\text{Orders / channel / day} = \frac{90}{T} \times \frac{24}{H}$$

Here `T` is simultaneous TLCs per order. A funded dispatch deposit and goods hold use two TLCs until dispatch, then one after the deposit settles. The examples below use `T = 1` after dispatch. Conservative pre-dispatch planning halves those order counts.

- At **`H = 12h`** (same-day Lagos delivery, `[ASSUMPTION]`): **180 orders / channel / day** (`~5,400 orders / channel / month`).
- At **`H = 4h`** (express intra-city delivery, `[ASSUMPTION]`): **540 orders / channel / day** (`~16,200 orders / channel / month`).
- A single Hub node with **`C = 10`** funded buyer-facing liquidity channels supports **`900` concurrent goods-only holds, or `450` orders while both holds remain open** (`~1,800` same-day deliveries/day).

## 3. Liquidity Required per `N` Active Sellers

Assuming `40` orders/seller/month (`1.33` orders/seller/day), `12h` average hold, and `\$35` (`~₦50,000`) AOV (`[ASSUMPTION]`):
- **Concurrent open orders per seller:** `1.33 × (12 / 24) ≈ 0.67` orders.
- **20 active sellers:** `~13.3` concurrent holds -> **1 channel**, `~\$700` locked liquidity (at 1.5× peak buffer).
- **100 active sellers:** `~66.7` concurrent holds -> **1 goods-only channel, or 2 pre-dispatch channels**, `~\$3,500` locked liquidity.
- **500 active sellers:** `~333` concurrent holds -> **≥ 4 goods-only channels, or 8 channels before dispatch**, `~\$17,500` locked liquidity.
- **1,000 active sellers:** `~667` concurrent holds -> **≥ 8 goods-only channels, or 15 channels before dispatch**, `~\$35,000` locked liquidity.

## 4. What Changes with `fnn v0.11+` LSP & Trampoline Routing

In the current `v0.10.1` Hub-hosted model, Carly's Hub is the payment recipient and forwards/withdraws settled balances from a prefunded L1 float. With `fnn v0.11+` trampoline routing and LSP inbound liquidity:
1. **Non-custodial seller settlement:** Payments route `Buyer -> Carly (trampoline hop) -> Seller node`, so settled funds land directly in the seller's own channel rather than a Carly-hosted balance.
2. **Liquidity shifts from L1 float to routing channels:** Carly no longer needs a prefunded L1 payout float, but still requires outbound channel liquidity toward active sellers proportional to concurrent in-flight deliveries.
3. **Atomic forwarding fee:** If `tlc_fee_proportional_millionths=5000` (0.5%) is enforced on the trampoline hop, Carly collects its fee automatically only when `S₂` settles (0% on cancel/expiry). See `fixtures/spike_v011_funded.json` and `docs/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md` for verified `v0.11.0-rc2` spike results.

These liquidity amounts describe buyer funds locked in payment channels. They are not automatically Carly capital requirements. The current hub-hosted architecture separately requires an L1 payout float for settled withdrawals; its required buffer depends on payout timing and channel rebalancing. A production float-sizing measurement has not been made. The v0.11 spike proves a native-node route, not a deployed LSP tenant service.
