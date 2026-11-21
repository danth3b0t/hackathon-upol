import { defineConfig } from "vite-plus";

// Task shim: puts the FastAPI uv project into the vp task graph. Commands run with cwd = apps/api.
// Until the api agent's pyproject.toml lands, every task prints a notice and succeeds.
const guard = (cmd: string) =>
  `sh -c 'if [ ! -f pyproject.toml ]; then echo "apps/api: no pyproject.toml yet, skipping"; exit 0; fi; ${cmd}'`;
const input = ["src/**/*.py", "tests/**/*.py", "pyproject.toml", "uv.lock"];
const env = { untrackedEnv: ["UV_*", "SUMO_HOME", "VIRTUAL_ENV"], env: ["UZAVIRKY_*"] };

export default defineConfig({
  run: {
    tasks: {
      dev: {
        command: guard(
          'exec uv run uvicorn planner_api.main:app --host 127.0.0.1 --port "${API_PORT:-8780}" --reload',
        ),
        cache: false,
      },
      check: {
        command: guard("uv run ruff check && uv run ruff format --check && uv run ty check"),
        cache: { input, ...env },
      },
      test: { command: guard("exec uv run pytest -q"), cache: false },
      // Deterministic schema export consumed by packages/api-client (then: vp run @uzavirky/api-client#generate).
      openapi: {
        command: guard("uv run python -m planner_api.openapi > ../../packages/api-client/openapi.json"),
        cache: false,
      },
    },
  },
});
