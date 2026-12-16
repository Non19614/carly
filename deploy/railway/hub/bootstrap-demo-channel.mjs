#!/usr/bin/env node
/**
 * One-time persistent channel bootstrapper for [DEMO HOSTED BUYER NODE] -> Hub.
 * Runs in the background after both fnn nodes start.
 * If a ChannelReady channel already exists on the /data volume, exits immediately.
 */

const HUB_RPC = "http://127.0.0.1:8237";
const BUYER_RPC = "http://127.0.0.1:8227";

async function rpc(url, method, params = []) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
    signal: AbortSignal.timeout(10_000),
  });
  const json = await res.json();
  if (json.error) throw new Error(`${method}: ${json.error.message}`);
  return json.result;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitNode(url, label) {
  for (let i = 0; i < 60; i++) {
    try {
      const info = await rpc(url, "node_info");
      console.log(`[bootstrap] ${label} ready: v${info.version}`);
      return info;
    } catch {
      await sleep(2000);
    }
  }
  throw new Error(`${label} failed to start`);
}

async function main() {
  const hubInfo = await waitNode(HUB_RPC, "hub");
  const buyerInfo = await waitNode(BUYER_RPC, "demo-buyer");

  const chs = (await rpc(BUYER_RPC, "list_channels", [{}])).channels || [];
  if (chs.some((c) => c.state?.state_name === "ChannelReady" && BigInt(c.local_balance || 0) > 0n)) {
    console.log("[bootstrap] Existing ChannelReady demo-buyer channel found on /data volume. Done.");
    return;
  }

  // Connect demo-buyer -> hub over loopback TCP
  const hubAddr = (hubInfo.addresses || []).find((a) => a.includes("/p2p/"));
  if (!hubAddr) {
    console.log("[bootstrap] Hub has no p2p address yet; skipping demo channel.");
    return;
  }
  const peerId = hubAddr.split("/p2p/")[1];
  const localHubMultiaddr = `/ip4/127.0.0.1/tcp/8238/p2p/${peerId}`;
  await rpc(BUYER_RPC, "connect_peer", [{ address: localHubMultiaddr, save: true }]);
  console.log("[bootstrap] Connected demo-buyer -> hub:", localHubMultiaddr);

  // Try opening channel directly; if insufficient L1 balance, wait for faucet funding (or external funding)
  for (let attempt = 1; attempt <= 40; attempt++) {
    try {
      const openRes = await rpc(BUYER_RPC, "open_channel", [
        { pubkey: hubInfo.pubkey, funding_amount: "0xba43b7400", public: false },
      ]);
      console.log("[bootstrap] Opened 500 CKB demo-buyer -> hub channel:", openRes.temporary_channel_id);
      return;
    } catch (err) {
      if (attempt === 1) {
        console.log("[bootstrap] demo-buyer needs L1 CKB; funding lock args:", buyerInfo.default_funding_lock_script?.args);
      }
      await sleep(15_000);
    }
  }
}

main().catch((err) => console.error("[bootstrap] notice:", err.message));
