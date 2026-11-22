# Plánovač uzavírek · Olomouc

Road-closure planner MVP: bun workspaces + Vite+ (`vp`) for TypeScript, uv for Python.
`closure-simulator/` is the legacy prototype (own npm/uv setup, ports 5173/4173/8765) and is outside the workspace.

## Layout

| Path | What |
|---|---|
| `apps/web` | React SPA (`@uzavirky/web`): shadcn on Base UI, Tailwind 4, TanStack Router + Query |
| `apps/api` | FastAPI service (uv project), `@uzavirky/api` is only a vp task shim |
| `apps/sim` | Simulation pipeline (uv project in `pipeline/`), `@uzavirky/sim` task shim |
| `packages/map` | MapLibre stage |
| `packages/api-client` | `openapi.json` + orval-generated React Query client (both committed) |

## Setup

```sh
vp install                      # also installs the pre-commit hook (vp staged)
ln -sfn /Users/danth3b0t/projects/hackathon-upol/apps/sim/data apps/sim/data   # simulation artefacts (gitignored)
vp -C apps/web exec playwright install chromium
```

Toolchain: Node 26.13.1 (`.node-version`), bun 1.4.4, Python 3.12 (`.python-version`), uv 0.13.6.

## Commands

| Command | Does |
|---|---|
| `vp run dev` | web (http://127.0.0.1:5180) + API (8780) together; `/api` is proxied |
| `vp run check` | `vp check` (oxfmt, oxlint, types) + ruff/ty per Python package |
| `vp run test` | Vitest + pytest (sim tests take ~20–50 s, incl. small SUMO runs) |
| `vp run build` | production build of the web app (`apps/web/dist`) |
| `vp run e2e` | Playwright (desktop 1440×1000, phone 390×844, axe) against `vp preview` on 4180, `/api` mocked |
| `vp run start` | production mode: builds the web app, then the API serves `apps/web/dist` and `/api` on `API_PORT` |
| `vp run demo:prewarm [--closures 1,2 --dates 2027-05-03..2027-05-28]` | starts impact jobs for the demo closures through the API and waits (API needs `PLANNER_DEMO_LOGIN=1`) |
| `E2E_PERF=1 vp run e2e` | also runs the perf budgets (`e2e/perf.spec.ts`, fixme until the map lands) |
| `E2E_FLOWS=1 vp run e2e` | also runs the main flow specs (`e2e/flow.spec.ts`, test ids in `e2e/TESTIDS.md`) |
| `sh scripts/review-server.sh [stop]` | build `dan/core` (or `REF=…`) in its own worktree, serve on 8790 with a fresh DB and the real runner |
| `vp check --fix` | format + autofix |
| `vp run @uzavirky/api#openapi && vp run @uzavirky/api-client#generate` | refresh the API contract and client |
| `vp run @uzavirky/api-client#check-drift` | fail if the committed client differs from `openapi.json` |

Ports are env-overridable: `WEB_PORT` (5180), `PREVIEW_PORT` (4180), `API_PORT` (8780).
E2E against a real API: `E2E_LIVE_API=1 vp run e2e` with the API running on `API_PORT`.

`vp check` is the only TypeScript gate (no `tsc` in tasks). CI runs every `vp run` with `--no-cache`.
Escape hatch for the hook: `VP_GIT_HOOKS=0 git commit …`.
