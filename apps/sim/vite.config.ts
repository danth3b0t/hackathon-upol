import { defineConfig } from "vite-plus";

// Task shim: the simulation pipeline is its own uv project in ./pipeline; the API runs it as a subprocess CLI.
export default defineConfig({
  run: {
    tasks: {
      // Includes small SUMO runs on test fixtures (~50 s); no artefacts from apps/sim/data are needed.
      test: { command: "sh -c 'cd pipeline && exec uv run pytest -q'", cache: false },
    },
  },
});
