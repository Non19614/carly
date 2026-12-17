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

const TEST_TUSD_UDT_SCRIPT = {
  code_hash: "0x25c29dc317811a6f6f3985a7a9ebc4838bd388d19d0feeecf0bcd60f6c0975bb",
  hash_type: "type",
  args: "0xb1b9b4085cbef020aac987f34165e7c5bfa6377a00588e227f12655f6797b26f00000000",
};

async function main() {
  const hubInfo = await waitNode(HUB_RPC, "hub");
  const buyerInfo = await waitNode(BUYER_RPC, "demo-buyer");

  const chs = (await rpc(BUYER_RPC, "list_channels", [{}])).channels || [];
  const totalCkbCap = chs
    .filter((c) => c.state?.state_name === "ChannelReady" && !c.funding_udt_type_script)
    .reduce((s, c) => s + BigInt(c.local_balance || 0) + BigInt(c.remote_balance || 0), 0n);
  const hasBigCkbChannel = totalCkbCap >= 2000_0000_0000n; // >= 2,000 CKB total capacity
  const hasTusdChannel = chs.some((c) => c.state?.state_name === "ChannelReady" && Boolean(c.funding_udt_type_script));
  if (hasBigCkbChannel && hasTusdChannel) {
    console.log("[bootstrap] Existing ChannelReady CKB (>=2000 CKB) + TUSD demo-buyer channels found on /data volume. Done.");
    return;
  }

  // Connect demo-buyer -> hub over loopback TCP (wait up to 20s for hub p2p address)
  let hubAddr = (hubInfo.addresses || []).find((a) => a.includes("/p2p/"));
  for (let i = 0; i < 10 && !hubAddr; i++) {
    await sleep(2000);
    const refreshed = await rpc(HUB_RPC, "node_info").catch(() => null);
    hubAddr = (refreshed?.addresses || []).find((a) => a.includes("/p2p/"));
  }
  if (hubAddr) {
    const peerId = hubAddr.split("/p2p/")[1];
    const localHubMultiaddr = `/ip4/127.0.0.1/tcp/8238/p2p/${peerId}`;
    await rpc(BUYER_RPC, "connect_peer", [{ address: localHubMultiaddr, save: true }]).catch(() => {});
    console.log("[bootstrap] Connected demo-buyer -> hub:", localHubMultiaddr);
  } else {
    console.log("[bootstrap] Hub addresses not yet reported; continuing with saved peer connection...");
  }

  if (!hasBigCkbChannel) {
    for (let attempt = 1; attempt <= 20; attempt++) {
      try {
        const openRes = await rpc(BUYER_RPC, "open_channel", [
          { pubkey: hubInfo.pubkey, funding_amount: "0x5d21dba000", public: false }, // 4,000 CKB
        ]);
        console.log("[bootstrap] Opened 4,000 CKB demo-buyer -> hub channel:", openRes.temporary_channel_id);
        break;
      } catch (err) {
        if (attempt === 1) {
          console.log("[bootstrap] demo-buyer needs L1 CKB for 4,000 CKB channel:", err.message);
        }
        await sleep(15_000);
      }
    }
  }

  if (!hasTusdChannel) {
    console.log("[bootstrap] Checking for L1 test TUSD to open 5,000 test TUSD channel (funding lock args:", buyerInfo.default_funding_lock_script?.args, ")");
    for (let attempt = 1; attempt <= 40; attempt++) {
      try {
        const openRes = await rpc(BUYER_RPC, "open_channel", [
          {
            pubkey: hubInfo.pubkey,
            funding_amount: "0x12a05f200", // 5,000.000000 test TUSD
            funding_udt_type_script: TEST_TUSD_UDT_SCRIPT,
            public: false,
          },
        ]);
        console.log("[bootstrap] Opened 5,000 test TUSD demo-buyer -> hub channel:", openRes.temporary_channel_id);
        return;
      } catch (err) {
        if (attempt === 1) {
          console.log("[bootstrap] Waiting for L1 test TUSD cells on demo-buyer:", err.message);
        }
        await sleep(15_000);
      }
    }
  }
}

main().catch((err) => console.error("[bootstrap] notice:", err.message));
