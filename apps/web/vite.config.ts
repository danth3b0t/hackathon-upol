import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig, lazyPlugins } from "vite-plus";
import { precompressed } from "./precompressed.ts";

// Ports come from the environment so parallel worktrees don't collide; the prototype keeps 5173/4173/8765.
const webPort = Number(process.env.WEB_PORT ?? 5180);
const previewPort = Number(process.env.PREVIEW_PORT ?? 4180);
const apiPort = Number(process.env.API_PORT ?? 8780);
const proxy = { "/api": { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false } };

export default defineConfig({
  plugins: lazyPlugins(() => [react({ compiler: true }), tailwindcss(), precompressed()]),
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  worker: { format: "es" },
  build: {
    rolldownOptions: {
      output: {
        // Long-lived vendor chunks: they change far less often than the app and download in parallel with it
        // (the entry modulepreloads them). This does not reduce the bytes needed for first paint; lazy routes do.
        codeSplitting: {
          groups: [
            {
              name: "maplibre",
              test: /node_modules[\\/](?:\.bun[\\/][^\\/]+[\\/]node_modules[\\/])?(maplibre-gl|pmtiles|@protomaps)[\\/]/,
              priority: 20,
            },
            {
              name: "react",
              test: /node_modules[\\/](?:\.bun[\\/][^\\/]+[\\/]node_modules[\\/])?(react|react-dom|scheduler)[\\/]/,
              priority: 15,
            },
            { name: "vendor", test: /node_modules[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
  server: { port: webPort, strictPort: true, proxy },
  preview: { port: previewPort, strictPort: true, proxy },
  test: { include: ["src/**/*.test.{ts,tsx}"] },
});
