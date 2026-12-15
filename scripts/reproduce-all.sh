#!/usr/bin/env bash
# One-command reproduction for Carly GO/NO-GO Feasibility Suite (CKB Testnet only)
# Assumes fnn v0.10.1 nodes (buyer:8227, hub:8237, seller:8247) are running with ready channels
# and Vite harness (localhost:5173) is running for Pillar 4.
set -euo pipefail

echo "=== 1. Pillar 1: Fiber Capability (CKB hold/settle/cancel/expiry/multi-hop) ==="
node scripts/pillar1-capability.mjs

echo "=== 2. Pillar 2: Protocol Limits (expiry delta, in-flight TLC cap, min/max amounts) ==="
node scripts/pillar2-limits.mjs

echo "=== 3. Pillar 3: Core Loop Trials (30x settle, 30x cancel, 30x unpaid expiry) ==="
node scripts/pillar3-core-loop.mjs

echo "=== 4. Pillar 4A: Desktop Chrome Fiber WASM Light Node ==="
node scripts/pillar4-desktop-chrome.mjs

echo "=== 5. Pillar 4B: Android Emulator Chrome Fiber WASM Light Node (requires AVD booted) ==="
if [ -x "$HOME/Library/Android/sdk/platform-tools/adb" ] && "$HOME/Library/Android/sdk/platform-tools/adb" devices | grep -q "emulator-"; then
  node scripts/pillar4-android-chrome.mjs
else
  echo "Skipping Pillar 4B (no Android emulator detected). Boot AVD and run: node scripts/pillar4-android-chrome.mjs"
fi

echo "=== Done! Fixtures saved under fixtures/pillar{1,2,3,4}/ ==="
echo "Note: For Pillar 3B (true 160-minute held TLC expiry), run: node scripts/pillar3-tlc-expire-160m.mjs"
