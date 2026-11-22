import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite-plus";

// `vp dev` serves the visual harness (harness/). harness/public links the tiles and the pipeline's data (gitignored).
export default defineConfig({
  root: fileURLToPath(new URL("./harness", import.meta.url)),
  plugins: [react()],
  worker: { format: "es" },
  test: { root: fileURLToPath(new URL(".", import.meta.url)), include: ["src/**/*.test.ts"] },
  server: {
    port: Number(process.env.MAP_HARNESS_PORT ?? 5182),
    strictPort: true,
    host: "127.0.0.1",
  },
});
