# apps/api · Plánovač uzavírek API

One FastAPI service (Python 3.12, uv project, package `planner_api`). It owns the domain: closures, lifecycle,
provenance, conflicts and demo sessions. It runs simulations as child processes (`apps/sim`, see
`apps/sim/CONTRACT.md`), includes the detours router (`src/planner_api/detours/`, see its README), and in production
serves the built SPA. JSON is snake_case. Every error is `{detail, code}`, with `detail` in Czech.
Simulation results are a **modelový odhad**: the model is uncalibrated and covers cars only.

## Run modes

| Command (repo root) | What |
|---|---|
| `vp run dev` | web on 5180 and API on 8780 with reload. Demo login is on. |
| `vp run @uzavirky/api#dev` | the API alone (`API_PORT`, default 8780) |
| `vp run start` | production: builds `apps/web`, then the API serves `apps/web/dist` and `/api` on one port, with `PLANNER_ENV=demo` and demo login on |
| `vp run @uzavirky/api#test` / `#check` | pytest / ruff + ruff format --check + ty |
| `vp run @uzavirky/api#openapi && vp run @uzavirky/api-client#generate` | export `packages/api-client/openapi.json` (deterministic) and regenerate the client |
| `vp run demo:prewarm` | computes the demo closures' impact runs through the running API |

Before the first run, link the simulation artefacts:
`ln -sfn /Users/danth3b0t/projects/hackathon-upol/apps/sim/data apps/sim/data`.

The SPA is served with an `index.html` fallback for deep links. `/assets/*` gets `immutable` cache headers, HTML gets
`no-cache` and `.geojson` is sent as `application/geo+json`. Unknown `/api/*` paths return a JSON 404.

## Environment (`PLANNER_*`, also read from `apps/api/.env`)

| Variable | Default | Meaning |
|---|---|---|
| `PLANNER_ENV` | `dev` | `dev`, `test`, `demo` or `prod`. `prod` sets secure cookies and forbids demo login. |
| `PLANNER_DEMO_LOGIN` | `0` (`1` in `dev`/`start` tasks) | enables `GET /api/demo-users` and `POST /api/session` |
| `PLANNER_SESSION_SECRET` | dev value | signs the session cookie. **Set it** anywhere outside a laptop demo. |
| `PLANNER_DEMO_TODAY` | `2027-04-12` | the app's "today" (time labels, decisions). Set it empty to use the real date (Europe/Prague). |
| `PLANNER_DB_PATH` | `apps/api/var/app.db` | SQLite (WAL), migrated with Alembic on startup. Seeds go only into an empty DB: `vp run @uzavirky/api#reset-db` (API stopped) to re-seed. |
| `PLANNER_SEED_DEMO` | `1` | seed the demo organisations, users and closures into an empty DB |
| `PLANNER_CACHE_DIR` | `apps/api/var/cache` | per-process copies of run results (cleared on start; the engine's own cache makes repeats about 1 s) |
| `PLANNER_SIM_RUNNER` | `subprocess` | `subprocess` = real SUMO via `uv run python -m simulate run`; `fake` = synthetic results for UI work |
| `PLANNER_SIM_DIR` | `apps/sim/pipeline` | working directory of the simulation CLI |
| `PLANNER_IMPACT_SLOTS` | `3` | parallel day runs (one run peaks at about 1.5 GB RSS) |
| `PLANNER_CONFLICT_DISTANCE_M` | `500` | D-13 distance limit |
| `PLANNER_REF_PREFIX` | `VZOR` | reference number prefix: `VZOR-2027/0142` |
| `PLANNER_WEB_DIST` | `apps/web/dist` | built SPA, served at `/` when the directory exists |
| `PLANNER_NETWORK_PATH`, `PLANNER_OWNERS_CSV` | `apps/sim/public/data/network.geojson`, `data/closure-authority-olomouc.csv` | network and road owners |
| `PLANNER_VALHALLA_URL`, `PLANNER_VALHALLA_GAP_S` | public server, `1.1` | detours (see `src/planner_api/detours/`) |
| `API_PORT`, `API_HOST` | `8780`, `127.0.0.1` | used by the vp tasks |

## Demo accounts (`POST /api/session {"user_id": …}`; switching users = log out, then log in)

| user_id | Person · organisation | Role |
|---|---|---|
| `jana-dvorakova` | Jana Dvořáková · Stavby Haná s.r.o. | applicant (owns the demo draft) |
| `petr-novak` | Petr Novák · Statutární město Olomouc | reviewer |
| `lucie-horakova` | Lucie Horáková · Správa silnic Olomouckého kraje (SSOK) | reviewer |
| `tomas-kriz` | Tomáš Kříž · Ředitelství silnic a dálnic (ŘSD) | reviewer |
| (no session) | anonymous | sees pending and approved closures; contacts and names are hidden |

All names, companies and contacts are fictional. Reference numbers use the `VZOR` prefix.

## Seeded closures (2027; DB created on first start)

| id | Title · applicant | Status | Dates · days · window | Reviewer |
|---|---|---|---|---|
| 1 | Oprava povrchu vozovky – Holická · Cesty Bystřice | approved (reviewer) · VZOR-2027/0121 | 19. 4. – 7. 5. · Po–Ne · 7–18 | SSOK |
| 2 | Výměna kabelového vedení – Velkomoravská · Kabelové sítě Morava | approved (reviewer) · VZOR-2027/0188 | 10. 5. – 2. 6. · Po–Ne · 7–18 | ŘSD |
| 3 | Oprava chodníku a obrubníků – Palackého · Městská údržba Olomouc | approved (applicant, MMOL/OD/0790/2027) · VZOR-2027/0156 | 14. 6. – 30. 6. · Po–Pá · 9–15 | Město |
| 4 | Rekonstrukce plynovodu – Jeremenkova · Plyn Hanácko | pending · VZOR-2027/0161 | 1. 7. – 15. 8. · Po–Pá · 7–17 | Město |
| 5 | Oprava kanalizace – Jeremenkova · Kanalizace Hodolany | pending · VZOR-2027/0139 (D-13 conflict, about 327 m) | 10. 5. – 21. 5. · Po–Pá · 7–18 | Město |
| 6 | Oprava vodovodu – Hodolanská · Stavby Haná | **draft**. Its first submit gets VZOR-2027/0142. | 3. 5. – 28. 5. · Po–Ne · 7–18 | ŘSD on submit (class I road) |

SUMO edges are in `src/planner_api/seed.py`. The demo draft is row 3 of `apps/sim/DEMO-CANDIDATES.md`.

## Rules (enforced on the server)

- **Lifecycle.** `draft` (visible to its organisation only) → `pending` (submit assigns the reference number and the reviewer) →
  `approved` or `rejected`. Withdrawing moves a pending or approved closure to `withdrawn`.
  - Every step appends a history event.
  - Who recorded a decision comes from the session, never from the request body.
  - The first decision wins; a second one gets 409.
  - An applicant recording a decision needs a č. j. and a date that isn't in the future.
- **Edits.** `PATCH` needs `revision` in the body or `If-Match`; a stale revision gets 409.
- **Road owners → reviewer** (`rules.reviewer_category()`). If the segments have one known owner, its reviewer gets the
  closure: Město → Statutární město Olomouc, Kraj → SSOK, Stát → ŘSD.
  - Segments without a reviewing owner (Vlastník nezjištěn, Účelová · jiný vlastník) are ignored.
  - If no segment has a known owner, the closure goes to the city.
  - Several known owners: on **hold**. The closure goes to the city and `multi_owner: true` is set, so the UI can show
    "Úseky patří více vlastníkům". Submit is not blocked.
- **Time labels.** Approved closures get `planned`, `active` or `ended` against the app's "today".
- **Impact.** The dates of a closure (its range and days of the week) are grouped by day type (weekday, Saturday, or Sunday,
  with Czech public holidays counted as Sunday) and by the set of **approved** closures in force on that date. Pending
  closures are not simulated. Identical groups share one run, and the focus date runs first.
  - When a base model is missing, the group is `unavailable` (shown in Czech, retried later). That is not an error.
  - Errors are never cached.
- **Conflicts.** A pending or approved closure conflicts when its dates, days and daily window overlap and it lies within
  `PLANNER_CONFLICT_DISTANCE_M`.

## Main endpoints

Session: `GET/POST/DELETE /api/session`, `GET /api/demo-users`.

Closures: `GET /api/closures?from&to&status=pending,approved&mine&reviewer=me`, `POST /api/closures`,
`GET|PATCH|DELETE /api/closures/{id}`, `POST /api/closures/{id}/submit|decision|withdraw`, `POST /api/conflicts`.

Segments: `POST /api/segments/describe`, `GET /api/segments/owners`.

Impact:
- `POST /api/closures/{id}/impact` starts a job.
- `GET /api/impact-jobs/{id}` is the polling fallback; `/events` streams progress over SSE; `DELETE` cancels.
- `GET /api/closures/{id}/impact/days` returns the day strip.
- `GET /api/impact-runs/{key}` returns the full result (immutable).
- `POST /api/impact-runs/{key}/detour-load` returns the busiest street on a detour.

Map: `GET /api/day-state?date&hour`, `POST /api/day-runs`.

Detours: `/api/detours…`.

The full schema is in `packages/api-client/openapi.json`.
