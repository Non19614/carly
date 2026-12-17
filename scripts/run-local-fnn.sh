#!/usr/bin/env bash
# One-command local CKB Testnet fnn v0.10.1 + Carly run script.
# Usage:
#   bash scripts/run-local-fnn.sh          # downloads fnn v0.10.1, starts hub + Carly on http://localhost:4000
#   bash scripts/run-local-fnn.sh --check  # verifies local fnn + Carly /api/health (hubOnline: true) and exits 0
set -euo pipefail

FNN_VER="v0.10.1"
WORK_DIR=".local-fnn"
BIN="$WORK_DIR/fnn"
DATA_DIR="$WORK_DIR/hub"
HUB_RPC="http://127.0.0.1:8337"
APP_PORT="${PORT:-4100}"
CHECK_ONLY="${1:-}"

OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
ARCH="$(uname -m)"
case "$ARCH" in
  arm64|aarch64) ARCH="aarch64" ;;
  x86_64|amd64) ARCH="x86_64" ;;
  *) echo "Unsupported arch: $ARCH" >&2; exit 1 ;;
esac

ASSET="fnn_${FNN_VER}-${ARCH}-${OS}-portable.tar.gz"
URL="https://github.com/nervosnetwork/fiber/releases/download/${FNN_VER}/${ASSET}"

mkdir -p "$DATA_DIR/ckb"

if [ ! -x "$BIN" ]; then
  echo "[carly-local] Downloading ${ASSET}..."
  curl -fsSL "$URL" -o "$WORK_DIR/$ASSET"
  tar -xzf "$WORK_DIR/$ASSET" -C "$WORK_DIR"
  chmod +x "$BIN"
fi

if [ ! -f "$DATA_DIR/ckb/key" ]; then
  # Generate a local testnet-only 32-byte key (never printed or committed)
  node -e 'import("node:crypto").then(c=>process.stdout.write(c.randomBytes(32).toString("hex")))' > "$DATA_DIR/ckb/key"
  chmod 600 "$DATA_DIR/ckb/key"
fi

PAYOUT_KEY_FILE="$WORK_DIR/payout-float.key"
if [ ! -f "$PAYOUT_KEY_FILE" ]; then
  # Separate throwaway testnet payout float key (never Fiber keys, never printed or committed)
  node -e 'import("node:crypto").then(c=>process.stdout.write(c.randomBytes(32).toString("hex")))' > "$PAYOUT_KEY_FILE"
  chmod 600 "$PAYOUT_KEY_FILE"
fi

FNN_PID=""
API_PID=""
cleanup() {
  [ -n "$API_PID" ] && kill "$API_PID" 2>/dev/null || true
  [ -n "$FNN_PID" ] && kill "$FNN_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "[carly-local] Starting fnn ${FNN_VER} on ${HUB_RPC}..."
RUST_LOG=info FIBER_SECRET_KEY_PASSWORD="" "$BIN" -c deploy/local-hub.config.yml -d "$DATA_DIR" > "$WORK_DIR/fnn.log" 2>&1 &
FNN_PID=$!

for i in $(seq 1 30); do
  if curl -sf -X POST "$HUB_RPC" -H "Content-Type: application/json" \
    -d '{"id":1,"jsonrpc":"2.0","method":"node_info","params":[]}' | grep -q '"version"'; then
    echo "[carly-local] Local fnn ready!"
    break
  fi
  sleep 1
done

# Auto-claim testnet CKB from public faucet for local hub + separate payout float
node - <<'EOF' || true
import fs from "node:fs";
import { ccc } from "@ckb-ccc/core";
async function claimIfLow(client, lock, label) {
  const bal = await client.getBalanceSingle(lock);
  if (bal < 200_0000_0000n) {
    const addr = ccc.Address.from({ script: lock, prefix: "ckt" }).toString();
    console.log(`[carly-local] Funding ${label} from CKB Testnet faucet:`, addr);
    await fetch("https://faucet-api.nervos.org/claim_events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ claim_event: { address_hash: addr, amount: "10000" } }),
      signal: AbortSignal.timeout(8000),
    }).catch(() => {});
  }
}
try {
  const r = await fetch("http://127.0.0.1:8337", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: 1, jsonrpc: "2.0", method: "node_info", params: [] }),
    signal: AbortSignal.timeout(5000),
  });
  const info = (await r.json()).result;
  const client = new ccc.ClientPublicTestnet();
  const hubLock = ccc.Script.from({
    codeHash: info.default_funding_lock_script.code_hash,
    hashType: info.default_funding_lock_script.hash_type,
    args: info.default_funding_lock_script.args,
  });
  await claimIfLow(client, hubLock, "local hub");
  const payoutKey = "0x" + fs.readFileSync(".local-fnn/payout-float.key", "utf8").trim();
  const payoutSigner = new ccc.SignerCkbPrivateKey(client, payoutKey);
  const payoutAddrObj = await payoutSigner.getRecommendedAddressObj();
  await claimIfLow(client, payoutAddrObj.script, "local payout float");
} catch {}
process.exit(0);
EOF

if [ ! -f "web/dist/index.html" ]; then
  npm run build
fi

if [ "$CHECK_ONLY" = "--check" ]; then
  PORT="$APP_PORT" CARLY_LOCAL_WS_PORT=8338 CARLY_SELLER_FIBER_RPC="$HUB_RPC" CARLY_DEMO_BUYER_FIBER_RPC="" CARLY_PAYOUT_KEY_PATH="$PAYOUT_KEY_FILE" node server/index.mjs > "$WORK_DIR/api.log" 2>&1 &
  API_PID=$!
  for i in $(seq 1 15); do
    HEALTH=$(curl -sf "http://127.0.0.1:${APP_PORT}/api/health" || true)
    if echo "$HEALTH" | grep -q '"hubOnline": true'; then
      echo "[carly-local] PASS: Carly connected to real local fnn (${HUB_RPC})"
      echo "$HEALTH" | node -e 'const h=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log({ok:h.ok, hubOnline:h.hubOnline, fiberVersion:h.fiberVersion, network:h.network, hubWsMultiaddr:h.hubWsMultiaddr, demoHostedBuyerAvailable:h.demoHostedBuyerAvailable});'
      exit 0
    fi
    sleep 1
  done
  echo "[carly-local] FAIL: /api/health did not report hubOnline: true" >&2
  cat "$WORK_DIR/fnn.log" "$WORK_DIR/api.log" >&2 || true
  exit 1
fi

echo "[carly-local] Starting Carly on http://localhost:${APP_PORT} (Ctrl+C to stop)..."
PORT="$APP_PORT" CARLY_LOCAL_WS_PORT=8338 CARLY_SELLER_FIBER_RPC="$HUB_RPC" CARLY_DEMO_BUYER_FIBER_RPC="" CARLY_PAYOUT_KEY_PATH="$PAYOUT_KEY_FILE" node server/index.mjs
