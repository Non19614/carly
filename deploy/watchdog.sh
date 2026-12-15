#!/usr/bin/env bash
# Carly VPS Watchdog — runs every 60s via systemd timer; restarts API or fnn if unhealthy
set -euo pipefail

HEALTH_URL="http://127.0.0.1:4000/api/health"
LOG_FILE="/opt/carly/data/watchdog.log"
mkdir -p "$(dirname "$LOG_FILE")"

TS=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
if curl -sf --max-time 5 "$HEALTH_URL" | grep -q '"ok": true'; then
  echo "[$TS] OK" >> "$LOG_FILE"
  exit 0
fi

echo "[$TS] UNHEALTHY — checking fnn and API..." >> "$LOG_FILE"
if ! curl -sf --max-time 5 -X POST http://127.0.0.1:8237 -H "Content-Type: application/json" \
     -d '{"id":1,"jsonrpc":"2.0","method":"node_info","params":[]}' | grep -q '"version"'; then
  echo "[$TS] Restarting carly-fnn-hub.service" >> "$LOG_FILE"
  systemctl restart carly-fnn-hub.service
  sleep 3
fi
echo "[$TS] Restarting carly-api.service" >> "$LOG_FILE"
systemctl restart carly-api.service
