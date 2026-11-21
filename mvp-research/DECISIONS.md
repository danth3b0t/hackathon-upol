# MVP decisions (source of truth for all agents)

Plánovač uzavírek · Olomouc. Updated by the coordinator. Details and evidence: `01`–`05` research briefs in this folder and
`00-coordinator-notes.md` (detours, GEH). If a brief disagrees with this file, this file wins.

## Product inputs
- **Design:** `design.pen` is the only design source (parse the JSON; frames 00–05 + "99 Poznámky pro vývoj"; page 06 is
  out of scope). `PROMPT.md` is supporting context only, and design.pen wins where they disagree. Ignore `DESIGN.md`.
  `route-optimizer*/` is deprecated, so do not read it.
- **Detours:** `detour-requirements.md` is the contract. It is implemented from scratch in Python; there is no
  reference implementation.

## Stack (agreed with the user, 22 Nov 2026)
| Area | Decision |
|---|---|
| Monorepo | Repo root, bun workspaces `apps/*`, `packages/*`. `closure-simulator/` stays untouched and excluded from fmt/lint/hooks/workspaces. |
| Toolchain | vite-plus 1.7.0 (`vp`), bun 1.4.4, Node 26.13.1, a single TypeScript 7.0.2. `vp check` is the only TS gate (no `tsc` in tasks). Hooks via `vp staged`. |
| Packages | `apps/web` (React), `apps/api` (FastAPI, uv project), `apps/sim` (copied simulation pipeline in `apps/sim/pipeline`, its own uv project; the API runs it as a **subprocess CLI**, no imports), `packages/map` (MapLibre stage), `packages/api-client` (openapi.json + orval output). No `packages/ui`. |
| Python | uv, Python 3.12, ruff, ty (pinned beta; pyright fallback), pytest. The simulation pipeline was copied from `closure-simulator/pipeline` to `apps/sim/pipeline` (commit 14f7d88). |
| Backend | One FastAPI 0.165 service: domain + SUMO jobs + detours, and it serves the built SPA. SQLite (WAL) + SQLAlchemy 2.1 + Alembic. SSE progress with a polling fallback. Jobs run as child processes with killpg cancel. Server sessions with seeded demo accounts. |
| Contract | FastAPI `openapi.json` (deterministic export, SSE `itemSchema` normalised) → **orval** 8.48 react-query client. Both committed; CI drift check. snake_case JSON. |
| Frontend | React 19.3, shadcn 4.23 on **Base UI**, Tailwind 4.3, TanStack Router (typed search params, Zod 4), TanStack Query, react-hook-form + Zod, React Compiler on, lucide, Arimo self-hosted fallback font, `Intl` + date-fns (no Temporal). |
| Map | Port the prototype's MapStage/MapModule into `packages/map`. MapLibre 6.19 native layers; no deck.gl on the main screens. Offline Protomaps PMTiles basemap (fetched by script, not committed), MapLibre local font. |
| Simulation | SUMO 1.28.0 meso-LTM. Day types weekday / Saturday / Sunday (holidays = Sunday). One full-day run per (day type, set of active closures). All closings go in one rerouter. KPI over matched vehicles. |
| Detours | Valhalla. The **public server is the default** (configurable URL). One global gate ≥ 1.1 s for every caller. Eager background fetching with a priority queue. Committed cache as offline fallback. Self-hosted Docker only if the public server becomes a real bottleneck. |
| GEH | Base hourly GEH per development counter, shown in "Podklady". Fix the counter matching first. No closure backtest in the MVP. |
| Tests | Vitest (unit), Playwright 1.65 (1440×1000, 390×844, perf budgets from the prototype), axe. pytest. |
| CI | GitHub Actions: check job + e2e job with the API mocked; `--no-cache`. |
| Demo | Live on an M-series laptop with pre-warmed simulation and detour caches; Docker image on a VM as the spare. |

## Product decisions
- A closure spanning several road owners is blocked at submit ("Úseky patří více vlastníkům – rozdělte uzavírku").
- The decision PDF upload (D-11) is only built if time allows.
- Volume width classes per direction: < 200 · 200–799 · 800–1599 · ≥ 1600 voz/h. Residential/service streets are hidden
  below z13.5 (still searchable). Calendar day cells are 44 px.
- D-16: the warning replaces the KPI when lost trips' hours are ≥ 10 % of |Δ| (or extra teleports ≥ 1 % of exposed vehicles).
- Implementation agents run on pi's default model. Adversarial UI reviewers run on gpt-6.2-astra and gpt-6.2-sol.

## Decided 22 Nov 2026 (user: "present in ~10 hours", deadline ≈ 10:30 CET 22 Nov)
- "In force" closures in a day's simulation = **approved (Schváleno) only**. Pending ones show as conflicts (D-13) and are not simulated.
- GEH: fix the counter matching. Calibration is allowed only if hard-capped at **2–3 h** of implementation in total, including
  any speed-up that makes calibration trials cheaper. Headline = cars-adjusted figure (counts × 0.85, assumption stated) next to
  the raw figure. Sample stays at the deduplicated development counters (no widening to 66 approaches).
- Design PNG exports are not available (pen.dev plan limit). Work from the design.pen JSON.

## Ports (the prototype keeps 5173/4173/8765)
Web dev 5180, preview 4180, API 8780, all overridable by env so parallel worktrees can run at the same time.
