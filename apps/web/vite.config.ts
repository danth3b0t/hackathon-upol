import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig, lazyPlugins } from "vite-plus";

// Ports come from the environment so parallel worktrees don't collide; the prototype keeps 5173/4173/8765.
const webPort = Number(process.env.WEB_PORT ?? 5180);
const previewPort = Number(process.env.PREVIEW_PORT ?? 4180);
const apiPort = Number(process.env.API_PORT ?? 8780);
const proxy = { "/api": { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false } };

export default defineConfig({
  plugins: lazyPlugins(() => [react({ compiler: true }), tailwindcss()]),
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  worker: { format: "es" },
  server: { port: webPort, strictPort: true, proxy },
  preview: { port: previewPort, strictPort: true, proxy },
  test: { include: ["src/**/*.test.{ts,tsx}"] },
});
