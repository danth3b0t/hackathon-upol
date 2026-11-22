import { defineConfig } from "vite-plus";

// Task shim: puts the FastAPI uv project into the vp task graph. Commands run with cwd = apps/api.
const guard = (cmd: string) => `sh -c '${cmd}'`;
const input = ["src/**/*.py", "tests/**/*.py", "pyproject.toml", "uv.lock"];
const env = { untrackedEnv: ["UV_*", "SUMO_HOME", "VIRTUAL_ENV"], env: ["PLANNER_*"] };

export default defineConfig({
  run: {
    tasks: {
      dev: {
        command: guard(
          'PLANNER_DEMO_LOGIN="${PLANNER_DEMO_LOGIN:-1}" exec uv run uvicorn --factory planner_api.main:app --host 127.0.0.1 --port "${API_PORT:-8780}" --reload --reload-dir src',
        ),
        cache: false,
      },
      // Production mode: the API serves the built SPA (apps/web/dist) on API_PORT, no reload.
      serve: {
        command: guard(
          'PLANNER_ENV="${PLANNER_ENV:-demo}" PLANNER_DEMO_LOGIN="${PLANNER_DEMO_LOGIN:-1}" PLANNER_WEB_DIST="$(cd ../web/dist && pwd)" exec uv run uvicorn --factory planner_api.main:app --host "${API_HOST:-127.0.0.1}" --port "${API_PORT:-8780}"',
        ),
        dependsOn: ["@uzavirky/web#build"],
        cache: false,
      },
      check: {
        command: guard("uv run ruff check && uv run ruff format --check && uv run ty check"),
        cache: { input, ...env },
      },
      test: { command: guard("exec uv run pytest -q"), cache: false },
      // Drops the local demo DB (stop the API first); the next start migrates and seeds it again.
      "reset-db": { command: guard('rm -f "${PLANNER_DB_PATH:-var/app.db}" "${PLANNER_DB_PATH:-var/app.db}-wal" "${PLANNER_DB_PATH:-var/app.db}-shm"'), cache: false },
      // Deterministic schema export consumed by packages/api-client (then: vp run @uzavirky/api-client#generate).
      openapi: {
        command: guard("uv run python -m planner_api.openapi > ../../packages/api-client/openapi.json"),
        cache: false,
      },
    },
  },
});
