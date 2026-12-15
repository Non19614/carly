import { defineConfig } from "vite";

function carlyHeadersPlugin() {
  return {
    name: "carly-coop-coep",
    configureServer(server) {
      server.middlewares.use((_req, res, next) => {
        res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
        res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
        next();
      });
    },
  };
}

export default defineConfig({
  root: "web",
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:4000",
        changeOrigin: true,
      },
    },
  },
  optimizeDeps: {
    exclude: ["@nervosnetwork/fiber-js"],
  },
  plugins: [carlyHeadersPlugin()],
});
