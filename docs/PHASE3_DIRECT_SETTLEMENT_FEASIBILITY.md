# Direct seller settlement experiment

I ran three isolated fnn v0.11.0-rc2 nodes on CKB Testnet. The public faucet funded all three. I used separate directories, keys and RPC ports. Production remains on v0.10.1.

The [funded fixture](../fixtures/spike_v011_funded.json) records the raw RPC responses and channel balances. Run `node scripts/spike-v011-funded.mjs` with `CARLY_FNN_V011_BIN` and `CARLY_FNN_V011_CONFIG` pointing to the matching binary and testnet configuration. The default persistent experiment directory is `/tmp/carly-v011-funded`. Preserve it between reruns to reuse funded channels.

| Experiment | Result |
| --- | --- |
| Payment-hash-only hold invoice across buyer → Carly → seller | REAL testnet, Received before settlement |
| Correct preimage settlement | REAL testnet, buyer payment Success |
| Wrong preimage | REAL testnet, fnn -32000 Hash mismatch |
| Carly forwarding fee at 5000 ppm | REAL testnet, 5000000 shannons earned on 1000000000 shannons delivered |
| Cancel funded hold | REAL testnet, buyer payment Failed and Carly balance delta zero |

The fixture redacts returned preimages. Settlement and cancellation are separate probes with fresh payment hashes. Fees are checked using the sum of Carly's local balances across both channels before and after each probe.

This proves direct settlement and an atomic fee between native nodes. Browser compatibility, external tenant signing, offline LSP tenants, production deployment and mainnet behavior remain unverified. No claim about those features follows from this experiment.

The [earlier feasibility analysis](archive/PHASE3_DIRECT_SETTLEMENT_FEASIBILITY.md) is historical and includes superseded assumptions. It is retained for provenance.
