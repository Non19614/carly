import { defineConfig } from "vite";

function harnessPlugin() {
  return {
    name: "carly-feasibility-harness",
    configureServer(server) {
      // Required for SharedArrayBuffer / Fiber WASM
      server.middlewares.use((req, res, next) => {
        res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
        res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
        next();
      });

      // Local RPC proxy for hub (8237) and seller (8247) so browser test page can drive invoices
      server.middlewares.use(async (req, res, next) => {
        if (req.url === "/api/hub-rpc" || req.url === "/api/seller-rpc" || req.url === "/api/ckb-rpc") {
          const target =
            req.url === "/api/hub-rpc"
              ? "http://127.0.0.1:8237"
              : req.url === "/api/seller-rpc"
                ? "http://127.0.0.1:8247"
                : "https://testnet.ckbapp.dev/";
          const chunks = [];
          for await (const c of req) chunks.push(c);
          const body = Buffer.concat(chunks).toString("utf8");
          try {
            const upstream = await fetch(target, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body,
            });
            const text = await upstream.text();
            res.setHeader("Content-Type", "application/json");
            res.end(text);
          } catch (e) {
            res.statusCode = 502;
            res.end(JSON.stringify({ error: String(e) }));
          }
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  root: "feasibility-browser",
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
  optimizeDeps: {
    exclude: ["@nervosnetwork/fiber-js"],
  },
  plugins: [harnessPlugin()],
});
