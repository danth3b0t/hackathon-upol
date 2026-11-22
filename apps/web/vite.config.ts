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
        // MapLibre, pmtiles and the basemap style are dynamic imports in @uzavirky/map, and rolldown's default
        // splitting keeps them out of the initial load. Do NOT add a group that matches them, or a catch-all
        // node_modules "vendor" group: a group chunk that also holds a statically imported module (maplibre-gl.css,
        // any shared dep) is modulepreloaded at startup again. Only React (static anyway) gets a long-lived chunk.
        codeSplitting: {
          groups: [
            {
              name: "react",
              test: /node_modules[\\/](?:\.bun[\\/][^\\/]+[\\/]node_modules[\\/])?(react|react-dom|scheduler)[\\/].*\.m?js$/,
            },
          ],
        },
      },
    },
  },
  server: { port: webPort, strictPort: true, proxy },
  preview: { port: previewPort, strictPort: true, proxy },
  test: { include: ["src/**/*.test.{ts,tsx}"] },
});
