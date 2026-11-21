# Agent brief: shared rules for every MVP agent

You are one of several expert agents building the MVP of **Plánovač uzavírek · Olomouc**, a Czech road-closure planner:
a full-screen map of modelled traffic, a closure wizard, impact simulation (SUMO), detours (Valhalla) and the
applicant/reviewer status flow. Each agent works in its own git worktree and branch. A coordinator (not you) merges
branches into the integration branch **`dan/core`** (not `main`) and relays messages between agents.

**Deadline.** The live presentation is at about **10:30 CET on 22 Nov 2026**. At **06:00 CET** there is a feature freeze
and adversarial UI reviews start. After that only fixes go in. Work in small vertical slices that are demoable early.
Prefer a working, honest, simple result over a complete one. Never block on perfection.

## Read first (relative to your worktree root)
1. `mvp-research/DECISIONS.md`: the agreed stack and product decisions. It wins over everything else.
2. Your role's research brief in `mvp-research/0X-*.md`, especially its **Expert context pack** section.
3. `design.pen` is the **only** design source. It is 2.5 MB of JSON, so never read it whole. Parse it with python. Helper
   scripts: `python3 /tmp/pentexts.py design.pen '<frame name>'` prints all texts of a top-level frame, and
   `python3 /tmp/penreuse.py design.pen` lists reusable components. Write your own json walkers for node details
   (fills, sizes, layout, `variables` = tokens). Top-level frames: `00 Tokens`, `01 Komponenty`,
   `02 Desktop – hlavní scénář` (1440×1000, D-01…D-17), `03 Telefon – hlavní scénář` (390×844), `04 Desktop – další stavy`,
   `05 Desktop – systémové stavy`, `99 Poznámky pro vývoj` (dev notes, binding). `06 Budoucí rozšíření` is out of scope.
   `PROMPT.md` is background only. **Ignore `DESIGN.md`. Never read `route-optimizer*/`.** `closure-simulator/` is the
   optimized prototype: read it for reference, but never modify it.
4. `detour-requirements.md`: the detour contract (Detours, Backend and Web agents).

## Ownership (edit only your paths; ask the coordinator for anything else)
| Agent (handle) | Owns |
|---|---|
| platform | repo-root config (`package.json` workspaces, root `vite.config.ts` fmt/lint/run, `.node-version`, `.python-version`, `bun.lock`, hooks, `.github/`), `apps/web` scaffold until handed to web, `packages/api-client`, `apps/web/e2e` infrastructure, demo pre-warm scripts |
| web | `apps/web/src/**` after the scaffold lands (screens, panels, shadcn components, state, Czech copy) |
| map | `packages/map/**` (MapStage port, every map layer module, basemap/PMTiles, map perf) |
| api | `apps/api/**` except `apps/api/src/planner_api/detours/**` (FastAPI app, DB, auth, closures, conflicts, jobs, SSE, OpenAPI export) |
| detours | `apps/api/src/planner_api/detours/**` + its tests + `apps/api/detour-cache/**` (committed cache) |
| sim-engine | `apps/sim/pipeline/simulate/**`, `apps/sim/CONTRACT.md`, sim tests for it |
| sim-calib | `apps/sim/pipeline/{demand,sensors,evaluate,network}/**`, `compare_counts.py`, GEH outputs, day-type base runs |

Shared files (`apps/sim/pipeline/pyproject.toml`, `uv.lock`, root `package.json`, `bun.lock`): make minimal additive edits
and expect to resolve conflicts on rebase.

## Contracts (the coordinator keeps them consistent; changes go through the coordinator)
- **Simulation CLI** (sim-engine → api): `cd apps/sim/pipeline && uv run python -m simulate run --spec <file.json> --progress jsonl`.
  JSONL on stdout (`progress` events, then a `done` event with the result path/key, or `error`). The exact spec lives in
  `apps/sim/CONTRACT.md`, written by sim-engine first.
- **HTTP API** (api → web): FastAPI → `packages/api-client/openapi.json` → orval-generated React Query client. snake_case JSON.
- **Map package** (map → web): documented in `packages/map/README.md`.
- **Detours** (detours → api/web): `detour-requirements.md` output shape, served under `/api/detours`.

## Environment
- Simulation artefacts (1.2 GB, gitignored) live in the main checkout at
  `/Users/danth3b0t/projects/hackathon-upol/apps/sim/data`. In your worktree, symlink it:
  `ln -sfn /Users/danth3b0t/projects/hackathon-upol/apps/sim/data apps/sim/data`. It is shared with other agents, so never delete
  or rewrite other agents' outputs. New base runs and caches are content-addressed.
- Tooling: `vp` (Vite+), bun 1.4.4, Node 26, uv 0.13.6, Python 3.12. Use `vp check` for TS (no `tsc` in tasks), ruff/ty/pytest for Python.
- Ports: each agent uses its own block (given in your task) so parallel dev servers don't collide. Never use 5173/4173/8765 (prototype).
- Rules from ``/.pi/agent/AGENTS.md`: change only what your task asks; no abstraction before a second caller; never simplify away
  validation, error handling, security or accessibility; tests at the highest meaningful level, including failure/boundary cases.
- All UI copy is Czech with correct diacritics and Czech number/date formats (non-breaking space before units, true minus sign).
  Model results are labelled "modelový odhad". The model is uncalibrated; never present it as live or as certain.

## Merge protocol
- Commit early and often on your branch, with lowercase imperative messages.
- When a milestone is done and checks pass: `git rebase dan/core` (resolve conflicts, keeping both sides' intent), rerun checks,
  then end your turn with one line: `READY TO MERGE: <milestone> — <what to verify>`. **Do not merge into dan/core or main yourself**;
  the coordinator merges sequentially and then tells you to continue.
- When the coordinator says dan/core moved and is relevant to you: `git rebase dan/core`.
- If you are blocked on another agent, say `BLOCKED: <what you need from whom>` and continue with anything not blocked.
- Use subagents freely for research or parallel sub-tasks inside your own scope.
