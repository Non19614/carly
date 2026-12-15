#!/usr/bin/env bash
# One-Command VPS Deployment for Carly (fnn v0.10.1 Hub + API + Web App + Caddy HTTPS/WSS + Watchdog)
# Usage:
#   VPS_HOST=root@<vps-ip> DOMAIN=carly.yourdomain.com bash deploy/deploy.sh
set -euo pipefail

: "${VPS_HOST:?Set VPS_HOST (e.g. root@1.2.3.4)}"
: "${DOMAIN:?Set DOMAIN (e.g. carly.yourdomain.com)}"

echo "=== 1. Building Carly Web App (Vite production bundle) ==="
npx vite build --config web/vite.config.mjs

echo "=== 2. Syncing app, packages, server, web/dist, and deploy configs to $VPS_HOST:/opt/carly ==="
ssh "$VPS_HOST" "mkdir -p /opt/carly/data /opt/carly/nodes/hub/ckb"
rsync -az --delete \
  --exclude 'node_modules' --exclude 'nodes' --exclude 'tools' --exclude 'data' --exclude '.git' \
  package.json package-lock.json packages/ server/ web/ deploy/ "$VPS_HOST:/opt/carly/"

echo "=== 3. Installing Node deps, fnn v0.10.1 (linux-x86_64), Caddy, and systemd services ==="
ssh "$VPS_HOST" bash -s -- "$DOMAIN" <<'REMOTE'
set -euo pipefail
DOMAIN="$1"
cd /opt/carly
npm ci --omit=dev --no-audit --no-fund

# Install fnn v0.10.1 if not present
if [ ! -x /opt/carly/bin/fnn ]; then
  mkdir -p /opt/carly/bin
  curl -sL "https://github.com/nervosnetwork/fiber/releases/download/v0.10.1/fnn_v0.10.1-x86_64-linux-portable.tar.gz" -o /tmp/fnn.tar.gz
  tar -xzf /tmp/fnn.tar.gz -C /opt/carly/bin
  rm -f /tmp/fnn.tar.gz
fi

# Generate Hub CKB key on first deploy (mode 600, never printed)
if [ ! -f /opt/carly/nodes/hub/ckb/key ]; then
  openssl rand -hex 32 > /opt/carly/nodes/hub/ckb/key
  chmod 600 /opt/carly/nodes/hub/ckb/key
fi

# Write systemd units
cat >/etc/systemd/system/carly-fnn-hub.service <<'EOF'
[Unit]
Description=Carly Fiber Network Hub (fnn v0.10.1 Testnet)
After=network-online.target

[Service]
Type=simple
WorkingDirectory=/opt/carly
Environment=FIBER_SECRET_KEY_PASSWORD=
Environment=RUST_LOG=info
ExecStart=/opt/carly/bin/fnn -c /opt/carly/nodes/hub/config.yml -d /opt/carly/nodes/hub
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

cat >/etc/systemd/system/carly-api.service <<EOF
[Unit]
Description=Carly Escrow API Server
After=carly-fnn-hub.service

[Service]
Type=simple
WorkingDirectory=/opt/carly
Environment=CARLY_API_PORT=4000
Environment=CARLY_SELLER_FIBER_RPC=http://127.0.0.1:8237
Environment=CARLY_HUB_WS_MULTIADDR=/dns4/${DOMAIN}/tcp/443/wss/p2p/REPLACE_WITH_HUB_PEER_ID
ExecStart=/usr/bin/env node /opt/carly/server/index.mjs
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

chmod +x /opt/carly/deploy/watchdog.sh
cat >/etc/systemd/system/carly-watchdog.service <<'EOF'
[Unit]
Description=Carly Health Watchdog
[Service]
Type=oneshot
ExecStart=/opt/carly/deploy/watchdog.sh
EOF

cat >/etc/systemd/system/carly-watchdog.timer <<'EOF'
[Unit]
Description=Run Carly Health Watchdog every 60s
[Timer]
OnBootSec=60s
OnUnitActiveSec=60s
[Install]
WantedBy=timers.target
EOF

# Configure Caddy
sed "s/{\\\$CARLY_DOMAIN}/${DOMAIN}/g" /opt/carly/deploy/Caddyfile > /etc/caddy/Caddyfile
systemctl daemon-reload
systemctl enable --now carly-fnn-hub.service carly-api.service carly-watchdog.timer caddy.service
systemctl reload caddy.service
echo "=== Verifying https://${DOMAIN}/api/health ==="
sleep 3
curl -sf "https://${DOMAIN}/api/health" | head -n 20
REMOTE
