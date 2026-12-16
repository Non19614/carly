#!/usr/bin/env bash
set -euo pipefail

DATA_ROOT="${CARLY_VOLUME_DIR:-/data}"
HUB_DIR="${DATA_ROOT}/hub"
BUYER_DIR="${DATA_ROOT}/demo-buyer"

mkdir -p "${HUB_DIR}/ckb" "${BUYER_DIR}/ckb"

# One-time cleanup of stale public-bootnode gossip cache (keeps persistent keys intact)
if [ ! -f "${HUB_DIR}/.gossip_cleaned_v1" ]; then
  rm -rf "${HUB_DIR}/fiber/store" "${BUYER_DIR}/fiber/store"
  touch "${HUB_DIR}/.gossip_cleaned_v1"
  echo "[entrypoint] Cleared stale public-bootnode gossip cache (keys preserved)."
fi

# Generate persistent CKB private keys on the mounted Railway volume (once)
if [ ! -f "${HUB_DIR}/ckb/key" ]; then
  openssl rand -hex 32 > "${HUB_DIR}/ckb/key"
  chmod 600 "${HUB_DIR}/ckb/key"
  echo "[entrypoint] Generated persistent Hub key on ${HUB_DIR}/ckb/key"
fi

if [ ! -f "${BUYER_DIR}/ckb/key" ]; then
  openssl rand -hex 32 > "${BUYER_DIR}/ckb/key"
  chmod 600 "${BUYER_DIR}/ckb/key"
  echo "[entrypoint] Generated persistent Demo-Buyer key on ${BUYER_DIR}/ckb/key"
fi

write_config() {
  local target="$1"
  local node_name="$2"
  local listen_addr="$3"
  local announce_addr="$4"
  local rpc_addr="$5"
  cat > "${target}" <<EOF
fiber:
  listening_addr: "${listen_addr}"
  announced_node_name: "${node_name}"
  store_sync_writes: true
  bootnode_addrs: []
  announce_listening_addr: true
  announced_addrs:
    - "${announce_addr}"
  chain: testnet
  scripts:
    - name: FundingLock
      script:
        code_hash: 0x6c67887fe201ee0c7853f1682c0b77c0e6214044c156c7558269390a8afa6d7c
        hash_type: type
        args: 0x
      cell_deps:
        - type_id:
            code_hash: 0x00000000000000000000000000000000000000000000000000545950455f4944
            hash_type: type
            args: 0x3cb7c0304fe53f75bb5727e2484d0beae4bd99d979813c6fc97c3cca569f10f6
        - cell_dep:
            out_point:
              tx_hash: 0x12c569a258dd9c5bd99f632bb8314b1263b90921ba31496467580d6b79dd14a7
              index: 0x0
            dep_type: code
    - name: CommitmentLock
      script:
        code_hash: 0x740dee83f87c6f309824d8fd3fbdd3c8380ee6fc9acc90b1a748438afcdf81d8
        hash_type: type
        args: 0x
      cell_deps:
        - type_id:
            code_hash: 0x00000000000000000000000000000000000000000000000000545950455f4944
            hash_type: type
            args: 0xf7e458887495cf70dd30d1543cad47dc1dfe9d874177bf19291e4db478d5751b
        - cell_dep:
            out_point:
              tx_hash: 0x12c569a258dd9c5bd99f632bb8314b1263b90921ba31496467580d6b79dd14a7
              index: 0x0
            dep_type: code

rpc:
  listening_addr: "${rpc_addr}"

ckb:
  rpc_url: "https://testnet.ckbapp.dev/"
  udt_whitelist:
    - name: TUSD
      script:
        code_hash: 0x25c29dc317811a6f6f3985a7a9ebc4838bd388d19d0feeecf0bcd60f6c0975bb
        hash_type: type
        args: 0xb1b9b4085cbef020aac987f34165e7c5bfa6377a00588e227f12655f6797b26f00000000
      cell_deps:
        - cell_dep:
            out_point:
              tx_hash: 0xbf6fb538763efec2a70a6a3dcb7242787087e1030c4e7d86585bc63a9d337f5f
              index: 0x0
            dep_type: code
      auto_accept_amount: 0

services:
  - fiber
  - rpc
  - ckb
EOF
}

write_config "${HUB_DIR}/config.yml" "carly-railway-hub" "/ip4/0.0.0.0/tcp/8238" "/ip4/127.0.0.1/tcp/8238" "127.0.0.1:8237"
write_config "${BUYER_DIR}/config.yml" "carly-railway-demo-buyer" "/ip4/127.0.0.1/tcp/8228" "/ip4/127.0.0.1/tcp/8228" "127.0.0.1:8227"

export FIBER_SECRET_KEY_PASSWORD="${FIBER_SECRET_KEY_PASSWORD:-carly-testnet-volume-pass}"

echo "[entrypoint] Starting Hub fnn (P2P/WS 0.0.0.0:8238, RPC 127.0.0.1:8237)..."
/opt/carly-hub/fnn -c "${HUB_DIR}/config.yml" -d "${HUB_DIR}" &
HUB_PID=$!

echo "[entrypoint] Starting Demo-Buyer fnn (P2P 127.0.0.1:8228, RPC 127.0.0.1:8227)..."
/opt/carly-hub/fnn -c "${BUYER_DIR}/config.yml" -d "${BUYER_DIR}" &
BUYER_PID=$!

node /opt/carly-hub/bootstrap-demo-channel.mjs &

echo "[entrypoint] Starting authenticated private RPC proxy on [::]:8239..."
exec node /opt/carly-hub/rpc-proxy.mjs
