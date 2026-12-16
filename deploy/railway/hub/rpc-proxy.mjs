#!/usr/bin/env node
/**
 * Authenticated Private-Network JSON-RPC Proxy for Carly Railway Hub.
 * - Listens on [::]:8239 (dual-stack IPv6/IPv4 for Railway *.railway.internal).
 * - Requires Authorization: Bearer <CARLY_HUB_RPC_TOKEN> (constant-time compare).
 * - Never exposes RPC on the public WebSocket port (8238).
 * - Routes:
 *     POST /            -> Hub fnn RPC (127.0.0.1:8237)
 *     POST /demo-buyer  -> Demo Buyer fnn RPC (127.0.0.1:8227)
 */

import http from "node:http";
import crypto from "node:crypto";
import { execSync } from "node:child_process";

const PORT = Number(process.env.RPC_PROXY_PORT || 8239);
const TOKEN = process.env.CARLY_HUB_RPC_TOKEN || "";
const DATA_ROOT = process.env.CARLY_VOLUME_DIR || "/data";

if (!TOKEN || TOKEN.length < 16) {
  console.error("FATAL: CARLY_HUB_RPC_TOKEN (>=16 chars) must be set for Hub RPC auth.");
  process.exit(1);
}

const tokenBuf = Buffer.from(TOKEN, "utf8");

function isAuthorized(req) {
  const auth = req.headers["authorization"] || "";
  if (!auth.startsWith("Bearer ")) return false;
  const given = Buffer.from(auth.slice(7), "utf8");
  if (given.length !== tokenBuf.length) return false;
  return crypto.timingSafeEqual(given, tokenBuf);
}

const server = http.createServer(async (req, res) => {
  if (req.url === "/healthz" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: true, service: "carly-hub-rpc-proxy" }));
  }

  if (!isAuthorized(req)) {
    res.writeHead(401, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "Unauthorized: valid Bearer token required" }));
  }

  if (req.url === "/volume-usage" && req.method === "GET") {
    try {
      const duRaw = execSync(`du -sk "${DATA_ROOT}" 2>/dev/null | awk '{print $1}'`, { encoding: "utf8" }).trim();
      const dfRaw = execSync(`df -k "${DATA_ROOT}" 2>/dev/null | tail -n 1`, { encoding: "utf8" }).trim().split(/\s+/);
      const usedKb = Number(duRaw) || 0;
      const totalKb = Number(dfRaw[1]) || 0;
      const availKb = Number(dfRaw[3]) || 0;
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({
        mountPath: DATA_ROOT,
        usedMB: +(usedKb / 1024).toFixed(2),
        totalMB: +(totalKb / 1024).toFixed(2),
        availMB: +(availKb / 1024).toFixed(2),
        usedPct: totalKb ? +((usedKb / totalKb) * 100).toFixed(2) : null,
      }));
    } catch (err) {
      res.writeHead(500, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: err.message }));
    }
  }

  const targetPort = req.url === "/demo-buyer" ? 8227 : 8237;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);

  try {
    const upstream = await fetch(`http://127.0.0.1:${targetPort}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(15_000),
    });
    const text = await upstream.text();
    res.writeHead(upstream.status, { "Content-Type": "application/json" });
    res.end(text);
  } catch (err) {
    res.writeHead(502, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: `Upstream fnn RPC unreachable: ${err.message}` }));
  }
});

server.listen(PORT, "::", () => {
  console.log(`Carly Hub RPC Auth Proxy listening on [::]:${PORT} (auth=ON, private network only)`);
});
