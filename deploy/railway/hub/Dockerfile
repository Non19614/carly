FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl openssl tar gzip \
    && rm -rf /var/lib/apt/lists/*

ARG FNN_VERSION=v0.10.1
WORKDIR /opt/carly-hub

RUN curl -fsSL "https://github.com/nervosnetwork/fiber/releases/download/${FNN_VERSION}/fnn_${FNN_VERSION}-x86_64-linux-portable.tar.gz" \
    -o /tmp/fnn.tar.gz \
    && tar -xzf /tmp/fnn.tar.gz -C /opt/carly-hub \
    && rm -f /tmp/fnn.tar.gz \
    && chmod +x /opt/carly-hub/fnn

COPY deploy/railway/hub/rpc-proxy.mjs /opt/carly-hub/rpc-proxy.mjs
COPY deploy/railway/hub/bootstrap-demo-channel.mjs /opt/carly-hub/bootstrap-demo-channel.mjs
COPY deploy/railway/hub/entrypoint.sh /opt/carly-hub/entrypoint.sh
RUN chmod +x /opt/carly-hub/entrypoint.sh

# 8238 = Public WebSocket P2P port (exposed via Railway public domain wss://)
# 8239 = Private-only authenticated JSON-RPC proxy (bound to ::, never exposed publicly)
EXPOSE 8238 8239

ENTRYPOINT ["/opt/carly-hub/entrypoint.sh"]
