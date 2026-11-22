import { defineConfig } from "vite-plus";

// Task shim: the simulation pipeline is its own uv project in ./pipeline; the API runs it as a subprocess CLI.
export default defineConfig({
  run: {
    tasks: {
      // Includes small SUMO runs on test fixtures (~50 s); no artefacts from apps/sim/data are needed.
      test: { command: "sh -c 'cd pipeline && exec uv run pytest -q'", cache: false },
      // Base GEH vs development counters -> public/data/geh.json + apps/web/public/data/geh.json. Needs apps/sim/data
      // (symlink to the main checkout's artefacts).
      evaluate: { command: "sh -c 'cd pipeline && exec uv run python -m evaluate geh'", cache: false },
      // Everything except the SUMO fixture runs (~15 s).
      "test:fast": { command: "sh -c 'cd pipeline && exec uv run pytest -q -m \"not sumo\"'", cache: false },
    },
  },
});
