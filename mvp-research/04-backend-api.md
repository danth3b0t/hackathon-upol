# 04 · Backend/API architecture and domain service

Research date 2026-11-21/22 (§7 and the coordinator alignment were added 22 Nov). Tags: **V** = verified from a primary source I opened (linked) ·
**M** = measured or tried locally (scratch: `/tmp/mvp-research-scratch/backend-api/`) · **U** = unverified or second-hand.
Inputs: design.pen frames 02/03/04/05 + "99 Poznámky pro vývoj" (parsed with python), PROMPT.md, closure-simulator
README/PLAN/research 05, `pipeline/simulate/{serve,scenario,__init__}.py`, `pipeline/network/{build,export}.py`,
`mvp-research/00-coordinator-notes.md`, `mvp-research/01-monorepo-tooling.md` (layout names), `detour-requirements.md`.

## 1. Recommendation

1. **One Python service** (`services/sim`, package `uzavirky_sim`, the layout from 01-monorepo-tooling, port 8780). It owns the domain (closures,
   statuses, provenance, conflicts, auth) **and** orchestrates SUMO runs and the detour recommender (§7). There is no TS backend.
   It is the only process and serves the built React app and static data on one port. React gets typed hooks from its OpenAPI 3.1 schema via orval.
2. **Pins:**
   - Python and framework: Python **3.12** (coordinator choice, see the alignment notes below) · `fastapi[standard-no-fastapi-cloud-cli]==0.165.0` (Starlette 1.10.0, uvicorn 0.54.0) · `pydantic==2.14.4` · `pydantic-settings==2.16.3`.
   - Data: `sqlalchemy==2.1.9` · `alembic==1.20.1` · `itsdangerous==2.2.0` · `shapely==2.2.0`.
   - Engines: `httpx==0.28.1` (Valhalla over HTTP) · `pyvalhalla==3.9.3` (local router, §7) · `eclipse-sumo==1.28.0` · `duckdb==2.0.1`.
   - Dev: `ruff==0.17.6`, `ty==0.0.107`, `pytest==9.2.0`, `httpx2==2.16.2`.
   - TS: `orval@8.48.0` + `@tanstack/react-query@5.108.2`.

   Versions **V** from PyPI/npm JSON, 2026-11-21.
3. **Framework: FastAPI 0.165.**
   - It has had native SSE since 0.135.0 (`fastapi.sse.EventSourceResponse`, 15 s keep-alive, `Last-Event-ID`) **V** [docs](https://fastapi.tiangolo.com/tutorial/server-sent-events/).
   - Since 0.164 a request body limit (`max_body_size`) can be set per route **V** [docs](https://fastapi.tiangolo.com/advanced/request-body-limits/).
   - `app.frontend()` serves the SPA **V** [docs](https://fastapi.tiangolo.com/tutorial/frontend/).
4. **One in-process job system for both kinds of long work** (`jobs` table, `kind = impact | detour`). No queue library.
   - An **impact** run is one child process (`python -m uzavirky_sim.simulate run --spec - --progress jsonl`) started with
     `asyncio.create_subprocess_exec(start_new_session=True)`. Cancel sends SIGTERM to the process group via `os.killpg`, then SIGKILL after 5 s; a process-group kill took down a shell and both grandchildren **M**. `asyncio.Semaphore(IMPACT_SLOTS=2)` caps parallel runs.
   - A **detour** job is a priority-queued task that makes its router calls through **one global Valhalla gate**. The gate is a slot reservation row in SQLite and works across processes **M** (§7).
   - Errors are never cached. Identical requests coalesce on their key.
5. **Progress: SSE** (`GET /api/jobs/{id}/events`) streams job snapshots with progress, ETA and queue position. `GET /api/jobs/{id}` is the polling fallback. No WebSocket.
6. **Persistence:** **SQLite in WAL mode** through **SQLAlchemy 2.1 typed ORM (sync engine)** + **Alembic** (`render_as_batch=True`).
   - Pydantic API models stay separate from the ORM. No SQLModel, no Postgres/PostGIS for the MVP.
   - Results are content-addressed JSON files: impact results in the gitignored data dir; detour results committed to git (§7).
7. **Geometry:**
   - Closures store **SUMO edge ids** plus the `netSha256` of the network they were drawn on.
   - A pipeline artefact `edge-osm.json` maps each edge to its **OSM node slice** in travel direction, for detours (§7.2).
   - Conflict distance uses shapely STRtree on a local metre projection.
   - Street search stays client-side.
8. **Auth (demo):** server-side sessions with seeded demo accounts. `POST /api/session {userId}` is enabled only when
   `DEMO_LOGIN=1`; it sets a signed `HttpOnly; SameSite=Lax` cookie (Starlette `SessionMiddleware`).
   - All rules are enforced on the server through one `current_user` dependency.
   - The design has no role switcher ("Profil … bez přepínání rolí"). Later, OIDC (Authlib 1.9.10) replaces only the login route.
9. **Lifecycle:**
   - Statuses: `draft → pending → approved | rejected`; `withdrawn` from pending or approved.
   - Every transition appends a `closure_event`. The decision **provenance** comes from the session, never from the request body.
   - `timeLabel` (Plánovaná/Probíhá/Ukončená) is derived in Europe/Prague against `DEMO_TODAY`.
10. **Impact runs per day group:**
    - Group key = `hash(dayType, canonical(C), sorted canonical(others active that day), base namespace)`.
    - Dates with the same key share one run.
    - Delta = (C + others) − (others only). This extends the `/api/scenario` contract (§6), and the focus date runs first.
11. **Detours (§7):**
    - Port of the spec to Python.
    - **Eager**: jobs start as soon as a selection exists (debounced) or a draft is saved.
    - Priority order: waiting user > current draft > backfill. Superseded queued work is dropped.
    - Each user may have at most 5 pending detour jobs.
    - Router = **local pyvalhalla** (Olomoucký kraj tiles build in 3.3 s, no rate limit **M**) for the demo. The public FOSSGIS server is the zero-setup dev default, behind the gate.
12. **Deployment:**
    - Runs natively on the presenter's laptop (M5 Pro, 18 cores, 48 GB **M**): `uv run` API plus the built frontend plus local Valhalla tiles. All demo runs and detours are pre-warmed.
    - Warm spare: a Docker image (python slim + 6 apt libs for SUMO **M**) on any Linux VM. No PaaS.
13. **Quality:**
    - `ruff check` + `ruff format`.
    - `ty check` on new code (pinned; it's a beta).
    - `pytest` with native `[tool.pytest]`.
    - API tests run FastAPI `TestClient` against a temp SQLite file, a fake engine and a fake router. Real-SUMO and real-Valhalla smoke tests run behind markers.
14. **Contract to React:**
    - `python -m uzavirky_sim.openapi` writes `openapi.json` with `portable()`: it moves the SSE `itemSchema` to `x-itemSchema`, as in 01.
    - **orval 8.48** generates React Query hooks plus a fetch client.
    - `generate_unique_id_function=lambda r: r.name` gives readable hook names.
    - SSE is read with native `EventSource` and typed with the generated `Job` model.
15. **Keep `/api/scenario` unchanged** (compat router) until the new UI replaces the prototype screen.

### Alignment with the coordinator's tentative choices (22 Nov)

| Choice | Position | Evidence |
|---|---|---|
| **Python 3.12** "because duckdb 2.0.1 has no 3.13/3.14 wheels" | **Agree with 3.12, but the stated reason is wrong.** duckdb 2.0.1 ships `cp312-abi3` wheels. I installed them on Python 3.14.10 and ran a query. pyvalhalla 3.9.3 is also `cp312-abi3`. 3.12 is still the better MVP choice: the pipeline and its 99 tests already run on it, and every pin supports it. Pin `requires-python = ">=3.12,<3.13"` (uv 0.13 would otherwise pick 3.15). Gotcha for copied pipeline code: DuckDB 2.0 relations have no `fetchone()` any more; use `fetchall()` **M** | [PyPI files](https://pypi.org/project/duckdb/2.0.1/#files) **V**; install + query on 3.14 **M** |
| **orval instead of openapi-typescript** | **Agree; this replaces my earlier pick.** openapi-typescript has been in maintenance mode since 2026-09-19, with "no updates, including security patches". orval 8.48 generates a React Query + fetch client that typechecks under TS 7.0.2. Condition: FastAPI's SSE `itemSchema` must be hidden from orval (01's `portable()` export step, or `include_in_schema=False`). With the raw schema orval fails validation **M** | [issue #2874](https://github.com/openapi-ts/openapi-typescript/issues/2874) **V**; orval run + `tsc` 7.0.2 **M** |
| **Pipeline code copied into the service** rather than used in place | **Accept, with a condition.** A copy forks `scenario.py` while the simulation owner is changing its contract (multi-closure spec, `CACHE_VERSION`). Make the copy the **single live version**: `closure-simulator/pipeline` is frozen (README note) the day the copy lands, and no fixes are back-ported. Copy only what the service runs (`simulate/`, `network/` export helpers, the `edge-osm` builder) plus its tests. The service reads base artefacts by path and checks `runId`/`netSha256` | `closure-simulator/PLAN.md` (active workstreams) |
| Naming from 01 (`services/sim`, `UZAVIRKY_DATA_DIR`, port 8780, `generate_unique_id_function`) | Adopted throughout | 01-monorepo-tooling |
| 01's "JSON stays snake_case" and the `{error}` error shape | **Keep camelCase JSON.** The existing scenario contract (`vehHours`, `runId`, `netSha256`) and the detour spec (`closedLen`, `deltaKm`, `profileVersion`) are camelCase. A Pydantic `alias_generator=to_camel` base model does this, and the round-trip was tested **M**. Errors: adopt the prototype's `{error, code?}` | `serve.py`, `detour-requirements.md` §4 |

## 2. Alternatives considered

| Option | Verdict | Why | Evidence |
|---|---|---|---|
| **TS backend on Bun (Hono 4.13.19 / Elysia 1.4.32) + Python sim worker** | Rejected | Two runtimes, an IPC/queue protocol, and contracts on both sides. SUMO orchestration and caches already live in Python. The TS detour reference implementation isn't available, so nothing in TS can be reused | npm **V**; `00-coordinator-notes.md` |
| **FastAPI 0.165.0** | **Chosen** | 105k★, 49 open issues/PRs, weekly releases. Native SSE, body limits, SPA serving. Homepage adopters: Microsoft, Uber, Netflix Dispatch | [PyPI](https://pypi.org/project/fastapi/) **V**, [release notes](https://fastapi.tiangolo.com/release-notes/) **V**, [home](https://fastapi.tiangolo.com/) **V** |
| Litestar 2.25.0 | Viable, not chosen | Smaller project (8.6k★, 354 open). v3 (a DI/layers rewrite) is in progress: 3.0.0b0 on `main`, not on PyPI | [v3 announcement](https://litestar.dev/blog/v3-announcement/) **V** |
| Django Ninja 1.8.0 | Not chosen | A second framework stack; async job orchestration doesn't fit it naturally | [PyPI](https://pypi.org/project/django-ninja/) **V** |
| Stdlib `http.server` (today's `serve.py`) | Replace | No schema, auth or SSE. Its logic carries over (dedupe, atomic cache) | `pipeline/simulate/serve.py` |
| In-process jobs (asyncio + child process per impact run) | **Chosen** | One process; killpg cancels a whole SUMO/duarouter tree. A cold 3-h window took 9–16 s | §9 evidence **M** |
| `ProcessPoolExecutor` | Rejected | A running task can't be cancelled | stdlib semantics **U** |
| arq 0.28.0 | Rejected | "In maintenance only mode"; needs Redis | [README](https://github.com/python-arq/arq) **V** |
| Procrastinate 3.12.0 / SAQ 0.26.5 | Future (with Postgres) | Postgres-backed queues with priorities and locks. They would replace the SQLite job table and gate | [Procrastinate](https://procrastinate.readthedocs.io/en/stable/index.html) **V**, [SAQ](https://github.com/tobymao/saq) **V** |
| Dramatiq 2.2.1 / Celery 5.7.0 / Huey 3.5.4 / Taskiq 0.13 / Hatchet | Rejected for the MVP | Broker infrastructure; overkill on one machine | PyPI **V**, [Hatchet self-hosting](https://docs.hatchet.run/self-hosting) **V** |
| SSE / WebSocket / polling only | SSE chosen; polling as fallback | Progress only flows one way. FastAPI sets `no-cache` and `X-Accel-Buffering: no` **M** | [FastAPI SSE](https://fastapi.tiangolo.com/tutorial/server-sent-events/) **V** |
| **SQLite WAL + SQLAlchemy 2.1 + Alembic** | **Chosen** | Zero ops, one file, and the same DB doubles as the cross-process Valhalla gate. WAL needs one host | [sqlite wal](https://www.sqlite.org/wal.html) **V**, [SA 2.1](https://docs.sqlalchemy.org/en/21/changelog/migration_21.html) **V**, [Alembic batch](https://alembic.sqlalchemy.org/en/latest/batch.html) **V** |
| Postgres + PostGIS | Later | Spatial needs are tiny (13 177 edges) | **M** |
| SQLModel 0.0.50 / Advanced Alchemy 1.12.0 | Rejected | Still beta/alpha; mixing ORM and API models | PyPI **V** |
| **orval 8.48.0** | **Chosen** (coordinator) | Active, React Query hooks, works with TS 7. Needs the SSE `itemSchema` normalised | **M**; 01-monorepo-tooling **M** |
| openapi-typescript 7.13.0 + openapi-fetch 0.17.0 | Rejected (was my first pick) | Maintenance mode since 2026-09-19, no security patches. Needs TS 5.9 alongside TS 7 | [#2874](https://github.com/openapi-ts/openapi-typescript/issues/2874) **V**, **M** |
| @hey-api/openapi-ts 0.99.0 | Rejected | Crashes when TS 7.0.2 is the resolved peer | **M** |
| Auth: client-side role switcher / magic links | Rejected / later | A switcher makes rules cosmetic; magic links need mail delivery | design "Profil … bez přepínání rolí" |
| Laptop native / Docker spare / PaaS | Laptop chosen; Docker spare; PaaS rejected | Offline robustness. Artefacts are ~1 GB and SUMO is CPU-heavy | **M** |
| Python 3.14 / 3.15 | Not chosen | 3.14 works (incl. duckdb abi3 **M**), but 3.12 avoids migrating the pipeline. 3.15: `watchfiles` has no cp315 macOS wheel | PyPI **V** |
| ty 0.0.107 vs pyright 1.1.414 | ty, pinned | Passes on FastAPI + SQLAlchemy code **M**; 0.0.x beta | [ty](https://github.com/astral-sh/ty) **V** |
| **Detour router: pyvalhalla 3.9.3 in-process (local tiles)** | **Chosen for the demo** | Native macOS arm64 / manylinux abi3 wheels. Tiles for Olomoucký kraj build in 3.3 s, 48 MB; routes in ~10 ms; no Docker, no rate limit, offline. Returned the same 0.774 km / 209 s as the public server on a probe route | [PyPI](https://pypi.org/project/pyvalhalla/) **V**, **M** |
| Detour router: public `valhalla1.openstreetmap.de` | Dev default (coordinator); demo fallback | Zero setup, but 1 req/s, no uptime guarantee and needs network. A closure costs ~9–18 calls (≈ 10–20 s) | spec §6 |
| Detour router: Docker `ghcr.io/valhalla/valhalla-scripted:latest` (Valhalla 3.9.3, ~162 MB) | Alternative | Ready in 16 s on the kraj extract (6-CPU colima VM), 48 MB tiles, 152 MiB RSS idle. Colima gotcha below | [docker README](https://github.com/valhalla/valhalla/blob/master/docker/README.md) **V**, **M** |
| Detour geometry from `network.geojson` / SUMO shapes | Rejected | DP-simplified geojson leaves squares within 1.79 m of the OSM line at p99 against a 2 m half-side; 0.5 % of edges miss it. A square 3 m off the line leaked **M** | §7.2 |
| Per-stretch detour cache | Rejected as an exact cache | A detour for stretch A may run over stretch B when both are closed, so result({A,B}) ≠ result(A) ∪ result(B) | §7.5 |

## 3. Open questions for the user (each has a default)

1. **Which other closures count as "active" for a day's impact run** (the strip "Po 10. 5. platí i: Velkomoravská")? *Default:* Schváleno + Čeká na posouzení. Drafts, Zamítnuto and Stažena never count.
2. **Weekend days and holidays before a weekend demand profile exists.** *Default:* `unavailable` with "Pro víkend zatím není model poptávky". No silent weekday fallback. Czech holidays count as Sunday (`holidays` 0.109).
3. **A closure spanning several road owners.** *Default:* block submission with "Úseky patří více vlastníkům – rozdělte uzavírku". An unknown owner goes to the Město reviewer.
4. **The decision PDF upload in D-11.** *Default:* one optional PDF per decision, ≤ 10 MiB, kept on local disk.
5. **Conflict rule (D-13).** *Default:* the closures overlap in date range, day mask and daily window, **and** are at most **500 m** apart.
6. **Demo clock.** *Default:* `DEMO_TODAY=2027-04-12`.
7. **Where the demo runs.** *Default:* the laptop with everything pre-warmed and local Valhalla; the Docker spare on a VM.
8. **When the "trips not started" warning replaces the KPI (D-16).** *Default:* when `delta.vehHours ≤ 0` or ≥ 50 trips are not started.
9. **Dev router.** *Default:* the public server as the coordinator proposed (`VALHALLA_MODE=http`). I recommend making local pyvalhalla the default for everyone once `vp run sim:valhalla-tiles` exists: it takes 3 s to build, has no rate limit and gives reproducible tests.
10. **The detour cache key for closures of one direction of a two-way road.** The spec key drops direction, so "Tylova směr centrum" and "Tylova both directions" would share a cache file. *Default:* **profileVersion 2** keys prefix such a piece with `>` in travel direction; everything else stays per spec (§7.5). The TS reference cache isn't available, so cache compatibility is lost anyway.
11. **The per-user cap on pending detour jobs.** *Default:* 5. A sixth request supersedes that user's oldest queued draft job. Anonymous users can read the cache but can't enqueue jobs.

## 4. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Full-day windows and many day groups multiply impact runtime. Measured: 12.5–16.4 s for one cold 3-h run, 9–11 s each for two concurrent; 1.5 / 2.3 GB RSS **M** | Focus date first; `IMPACT_SLOTS=2`; pre-warm all demo closures |
| The "others active" control needs a new scenario spec from the simulation owner | Agree the §6 spec first. Fallback: run the subject alone, labelled "bez ostatních uzavírek" |
| Weekend demand profile missing / road owner per edge missing | Honest `unavailable` status; pipeline artefact `edge-owners.json` (the service refuses to start without it) |
| Network rebuilt → stale edge ids | `netSha256` on every closure and on `edge-osm.json`; mismatch → `409 network-changed` |
| **Public Valhalla: 1 req/s, no uptime guarantee, venue network** | Global gate (§7.3); local pyvalhalla tiles for the demo; committed detour cache as the last fallback |
| **OSM version skew**: SUMO net from Overpass 2026-11-21T13:16Z vs Geofabrik PBF from 2026-11-21 01:58 vs the live public server | Store `router` and `dataVersion` in every result. Pin the PBF by sha256 in a lock file and rebuild tiles from it. Node coordinates are identical unless the node was edited |
| **The spec key drops direction** (collision on two-way roads closed one way) | profileVersion 2 key (open question 10) |
| Valhalla ignores `maxweightrating:hgv` (spec §9): truck results too permissive | Label truck results; optional OSM tag check later |
| SSE `itemSchema` breaks orval **M** | `portable()` export step (01) |
| FastAPI minors break things (Python 3.10 dropped in 0.162.6, `**extra` removed) **V**; Starlette 1.0 removed `on_event` **V** | Exact pins + lock; `lifespan=` only |
| `fastapi[standard]` lacks `itsdangerous` (needed by sessions) **V** | Add it explicitly |
| Restart loses in-flight jobs | Mark them `error: "Přerušeno restartem"` on startup; detour backfill re-enqueues automatically |
| SQLite contention between the API, the CLI filler and the gate | WAL, `busy_timeout=5000`, one-row `BEGIN IMMEDIATE` transactions (µs). Concurrent `PRAGMA journal_mode=WAL` on a fresh DB raised "database is locked" **M** → only migrations set WAL |
| SUMO on Linux needs `libx11-6 libxext6 libxrender1 libgl1 libatomic1 libexpat1` **M** | In the Dockerfile |
| Colima (macOS Docker) mounts only `$HOME`: a `/tmp` bind mount is empty inside the container, and valhalla-scripted then fails with "tile_urls: unbound variable" **M** | Keep Valhalla data under the repo/home or use a named volume (or use pyvalhalla, no Docker) |
| Demo login left on outside the demo | `DEMO_LOGIN` is off by default and refused unless `ENV=demo` |

## 5. Expert context pack

```text
# Backend/API owner · Plánovač uzavírek Olomouc · context pack (2026-11-22)

## Scope you own
services/sim (FastAPI, package uzavirky_sim): auth/session, closures + lifecycle + provenance, planner queries, conflicts,
jobs (impact = SUMO child process; detour = Valhalla via global gate), detour recommender (port of detour-requirements.md),
static serving, OpenAPI export for orval. Design source: design.pen only. Ignore DESIGN.md. Never read route-optimizer*/.

## Pins (exact; verified on PyPI/npm 2026-11-21)
python 3.12 (.python-version; requires-python ">=3.12,<3.13") · fastapi[standard-no-fastapi-cloud-cli]==0.165.0
(starlette 1.10.0, uvicorn 0.54.0) · pydantic==2.14.4 · pydantic-settings==2.16.3 · sqlalchemy==2.1.9 · alembic==1.20.1
itsdangerous==2.2.0 · shapely==2.2.0 · httpx==0.28.1 · pyvalhalla==3.9.3 · holidays==0.109 · eclipse-sumo==1.28.0 · duckdb==2.0.1
dev: ruff==0.17.6 · ty==0.0.107 · pytest==9.2.0 · httpx2==2.16.2 · TS client: orval@8.48.0 + @tanstack/react-query@5.108.2

## Layout (names from 01-monorepo-tooling)
services/sim/src/uzavirky_sim/
  api.py         create_app(): lifespan, routers, SessionMiddleware, app.frontend("/", directory=WEB_DIST, fallback="index.html")
  settings.py    UZAVIRKY_DATA_DIR, DB_PATH, SESSION_SECRET, DEMO_LOGIN, DEMO_TODAY, IMPACT_SLOTS,
                 VALHALLA_MODE=local|http, VALHALLA_URL, VALHALLA_GAP_S=1.2, VALHALLA_TILES, DETOUR_CACHE_DIR, DETOUR_USER_CAP=5
  db.py models.py schemas.py auth.py closures.py conflicts.py network.py openapi.py prewarm.py
  jobs.py        job table + runner (priority queue, dedupe by key, supersede, SSE snapshots)
  impact.py      day grouping, run keys, SUMO child process
  simulate/      copied from closure-simulator/pipeline/simulate (single live copy; original frozen)
  detours/       key.py geometry.py method.py router.py gate.py cache.py cli.py   (port of the spec, §7)
services/sim/migrations/ (alembic, render_as_batch=True) · services/sim/tests/
detours cache: services/sim/detours-cache/v<profileVersion>/<key>.json + index.json (committed)

## Commands (cwd services/sim)
uv sync
uv run uvicorn uzavirky_sim.api:app --host 127.0.0.1 --port 8780 --reload
uv run alembic upgrade head | uv run alembic revision --autogenerate -m "…"
uv run ruff check --fix && uv run ruff format && uv run ty check
uv run pytest -q            # -m sumo / -m valhalla for real-engine smoke tests
uv run python -m uzavirky_sim.openapi ../../packages/api-client/openapi.json   # then vp run @uzavirky/api-client#generate
uv run python -m uzavirky_sim.detours tiles      # build local Valhalla tiles from the pinned kraj PBF (~3 s)
uv run python -m uzavirky_sim.detours fill [--closure ID | --all] [--wait]   # CLI filler: submits jobs to the running service
uv run python -m uzavirky_sim.prewarm            # every demo closure: impact groups + detours

## Idioms
- Lifespan only (Starlette 1.0 removed on_startup/on_event). Lifespan: load network, owners, edge-osm; open the engine;
  mark stale jobs interrupted; start the impact runner and the detour worker; enqueue the detour backfill; killpg children on shutdown.
- Sync def endpoints + sync SQLAlchemy Session; async only for SSE and the runners.
- SQLite pragmas on connect: foreign_keys=ON, busy_timeout=5000, synchronous=NORMAL. journal_mode=WAL is set once by the
  first migration (racing it from several processes → "database is locked").
- API models: base Api(BaseModel) with ConfigDict(alias_generator=to_camel, validate_by_name=True, serialize_by_alias=True).
- FastAPI(generate_unique_id_function=lambda r: r.name); errors {error: Czech message, code}; every route declares response_model.
- Authorization in services (require(user, "decide", closure)); anonymous users get contact None.
- Provenance only from the session. Each state change appends closure_event in the same transaction.
- Content-addressed results are served as stored bytes with Cache-Control immutable; GZipMiddleware(minimum_size=1024).
- Errors are never cached (impact or detour). Identical requests coalesce on the key.

## Impact jobs
spawn: asyncio.create_subprocess_exec(sys.executable, "-m", "uzavirky_sim.simulate", "run", "--spec", "-", "--progress",
       "jsonl", "--work", scratch, stdin=PIPE, stdout=PIPE, start_new_session=True); stdout lines {"stage","progress"}.
cancel: os.killpg(pid, SIGTERM) → 5 s → SIGKILL → rmtree(scratch). Limit: Semaphore(IMPACT_SLOTS=2) (≈1.5 GB RSS per run).

## Detour recommender (detour-requirements.md is the contract)
- Input from closures: edge ids → edge-osm.json pieces {coords: OSM node coords in travel direction, oneway, name}.
  Both directions of a two-way road selected → one undirected piece; one direction → directed piece (key marker ">").
  Never build pieces from network.geojson (2 m DP simplification) or rendered offsets (3 m off-line squares leak, measured).
- Method per spec §5: stretches by shared endpoints (6-dp), 4×4 m exclude_polygons (half-side min(2, len/4), n=max(1,len//50)),
  through-route (300 m out, through at midpoint, heading ±45°, 442 or <70 % overlap → not-allowed), detour ends 80 m along the
  through-route, retries 150/300 m, baseline without exclusions, leak check (>15 m → warning log). 3 calls/direction/category.
- Categories: car=auto; truck=truck {weight 21.77, height 4.11, width 2.6, length 21.64, axle_load 9.07};
  mhd=bus {height 3.2, width 2.55, length 12, weight 18}. Statuses ok|cut-off|not-allowed|error.
- Router protocol: route(request) -> Trip | NoRoute | RouterError.
  HttpRouter (httpx; HTTP 400 + error_code 442 → NoRoute; 429/5xx/timeouts → retry) and
  LocalRouter (valhalla.Actor in one dedicated thread; ValhallaError "No path could be found for input" → NoRoute).
  User-Agent "olomouc-detour-hackathon/0.1", no personal data. Attribution string on every result.
- Global gate (HTTP mode only): SQLite row valhalla_gate(id=1, next_at REAL).
  reserve(): BEGIN IMMEDIATE; slot=max(now,next_at); next_at=slot+GAP; COMMIT; sleep(slot-now).
  Backoff: 429/502/503/504/timeout → penalise(next_at = now + delay) globally; delay = Retry-After or 2,4,8,16 s (+jitter),
  max 4 retries → category status "error" (result not cached). GAP 1.2 s (measured jitter ±5 ms around 1.1 s).
- Jobs: key = spec key (profileVersion 2). Priorities: 0 waiting (D-15/D-07c open), 1 draft (selection or saved draft), 2 backfill.
  Dedupe: an existing queued/running job for the key is returned and its priority raised to the minimum.
  Supersede: a new request with the same selectionId drops that selection's unstarted jobs (status "superseded").
  Cap: DETOUR_USER_CAP=5 queued per user (beyond: the oldest draft job is superseded). Anonymous users can't enqueue.
  ETA = (calls ahead in queue + own planned calls) × GAP (HTTP) or × 0.03 s (local).
- Cache: <dir>/v<profileVersion>/<key>.json written atomically, only when no category has status error.
  Fields add router ("local:pbf-<sha8>" | "http:<host>") and dataVersion. index.json maps closureId → key for offline use.
  "recompute" overwrites only on success. Commit the demo set to git.

## SSE
@router.get("/jobs/{id}/events", response_class=EventSourceResponse) yields ServerSentEvent(data=JobSnapshot, id=str(seq))
until terminal. 15 s keep-alive, no-cache and X-Accel-Buffering are automatic. openapi.py portable() moves itemSchema →
x-itemSchema for orval; the web app types events with the generated Job model.

## Domain rules (from design.pen)
draft (owner org only) → pending → approved|rejected; withdrawn from pending|approved. First decision wins (409 after).
Reviewer decision: optional, one click, č. j. optional. Applicant decision: č. j. + date required.
refNo on submit: "{REF_PREFIX}-{year}/{seq:04d}" (demo VZOR). reviewer = owner category (město/SSOK/ŘSD); mixed → 422.
Planner list = pending+approved; anonymous: contact null, contactLocked true. days ISO 1–7; window [fromHour,toHour] (0–24).
Day groups: dayType weekday|saturday|sunday (CZ holiday→sunday) + active pending/approved others; delta = (C+others) − others.
Honesty: no "live", no confidence %, never recommend a date; "modelový odhad"; detour times are free-flow (label them).

## Pitfalls that changed recently
- openapi-typescript: maintenance mode since 2026-09-19 → orval. orval rejects FastAPI SSE itemSchema → portable().
- FastAPI dropped Py3.10 (0.162.6), removed **extra on params; ≥0.164 max_body_size (app 1 MiB, PDF route 10 MiB).
- Starlette 1.x: lifespan only; TestClient needs httpx2 (01, measured).
- SQLAlchemy 2.1: greenlet only with [asyncio] (we stay sync). pytest 9: [tool.pytest] native table.
- DuckDB 2.0: relation.fetchone() removed → fetchall()/limit(1).
- pyvalhalla 3.9.3: get_config(tile_extract, tile_dir) needs both paths to exist; the bundled CLIs are console scripts
  (.venv/bin/valhalla_build_tiles), and "python -m valhalla --quiet …" failed; default service limit: exclude_polygons
  circumference ≤ 10 km. Actor calls block → run them in the detour worker thread.
- valhalla-scripted on colima: bind mounts outside $HOME are empty → "tile_urls: unbound variable".
- eclipse-sumo Linux slim images need libx11-6 libxext6 libxrender1 libgl1 libatomic1 libexpat1.

## Docs
FastAPI SSE https://fastapi.tiangolo.com/tutorial/server-sent-events/ · body limits https://fastapi.tiangolo.com/advanced/request-body-limits/
FastAPI frontend https://fastapi.tiangolo.com/tutorial/frontend/ · release notes https://fastapi.tiangolo.com/release-notes/
Starlette https://starlette.dev/middleware/ · https://starlette.dev/release-notes/
SQLAlchemy 2.1 https://docs.sqlalchemy.org/en/21/changelog/migration_21.html · Alembic batch https://alembic.sqlalchemy.org/en/latest/batch.html
SQLite WAL https://www.sqlite.org/wal.html · uv Docker https://docs.astral.sh/uv/guides/integration/docker/
orval react-query https://orval.dev/docs/guides/react-query · Vite+ run https://viteplus.dev/guide/run
Valhalla route API https://github.com/valhalla/valhalla/blob/master/docs/docs/api/route/api-reference.md
Valhalla docker https://github.com/valhalla/valhalla/blob/master/docker/README.md · pyvalhalla https://pypi.org/project/pyvalhalla/
Geofabrik Olomoucký kraj https://download.geofabrik.de/europe/czech-republic/olomoucky/ · SUMO OSM import https://sumo.dlr.de/docs/Networks/Import/OpenStreetMap.html
```

## 6. Resource-level API sketch

All JSON is camelCase, dates are ISO `YYYY-MM-DD`, hours are integers. Errors use `{"error": "<česky>", "code": "<stable>"}`. Auth is a signed session cookie;
**anon** = no session. Screen refs are from design.pen.

### Session and reference data
| Method · path | Who | Body → response | Screens |
|---|---|---|---|
| `GET /api/session` | all | → `{user: {id, name, initials, org: {id, name, kind, ownerCategory?}} or null, today}` | Profil, D-13b |
| `GET /api/demo-users` / `POST /api/session {userId}` | `DEMO_LOGIN` only | list / session cookie | login page, "Přihlásit se" |
| `DELETE /api/session` | user | → 204 | Profil |
| `POST /api/segments/describe` | all | `{edges}` → `{lengthM, reviewer, owners: {mesto, kraj, stat, ucelova, nezjisteno: metres}, mixed, netSha256}` | D-05a "Posuzovatel: …" |
| static `/data/network.geojson` (+ `owner`), `/data/traffic/base-{dayType}.json` | all | existing formats | D-01, D-02, D-20d |

### Closures
`Closure = {id, refNo?, title, status: draft|pending|approved|rejected|withdrawn, timeLabel?: planned|active|ended,
dateFrom, dateTo, days: [1..7], window: [fromHour, toHour], edges: [edgeId], lengthM, netSha256, revision,
applicant: {org: {id, name}, contact: {name, email, phone} | null, contactLocked}, reviewer: {id, name, ownerCategory},
decision?: {result, decidedOn, reference?, comment?, recordedBy: {role: reviewer|applicant, org, user, at}, attachment?: {url, sizeBytes}},
history?: [{at, kind: created|submitted|decided|withdrawn|note, actor: {role, org, name}, note?}], detourKey?}`

| Method · path | Who | Body → response | Screens |
|---|---|---|---|
| `GET /api/closures?from&to&status=pending,approved` | all | → `{items: [Closure without history], counts: {pending, approved}}` | D-04, D-13b, D-20a/b/e, P-04 |
| `GET /api/closures?mine=1` / `?reviewer=me&status=pending` | applicant / reviewer | lists | "Moje uzavírky", D-12 / D-09 |
| `POST /api/closures` | applicant | `{title, edges, dateFrom, dateTo, days?, window}` → 201 draft; **enqueues a detour job (priority draft)** | D-05, "Uložit rozpracované" |
| `PATCH /api/closures/{id}` | owner, draft | partial + `If-Match: <revision>` → Closure (409 on stale); if the edges change, the old detour job is superseded and a new one enqueued | D-05/D-06, D-20c |
| `DELETE /api/closures/{id}` | owner, draft | → 204 | — |
| `GET /api/closures/{id}` | by visibility | → Closure with history | D-08, D-10, D-12, P-10 |
| `POST /api/closures/{id}/submit` | owner, draft | `{note?}` → pending + `refNo` + reviewer (422 on mixed owners or a stale network) | D-08 |
| `POST /api/closures/{id}/decision` | reviewer of the org **or** owner | `{result, decidedOn, reference (required for applicant), comment?}` → Closure; 409 if already decided | D-10, D-11, D-11b |
| `PUT /api/closures/{id}/decision/attachment` | recorder | multipart PDF ≤ 10 MiB → `{url, sizeBytes}` | D-11 |
| `POST /api/closures/{id}/withdraw` | owner, pending or approved | `{note?}` → withdrawn | D-08/D-12 "Stáhnout žádost" |
| `POST /api/conflicts` | all | `{edges, dateFrom, dateTo, days, window, excludeId?}` → `[{closure, distanceM, overlapDays}]` | D-13, P-13 |

### Jobs (shared by impact and detours)
`Job = {id, kind: impact|detour, status: queued|running|done|error|cancelled|superseded, priority: waiting|draft|backfill,
stage?: preparing|simulating|reducing|routing, progress: 0..1, queuePosition?, etaS?, startedAt?, elapsedS, error?,
impact?: {closureId, revision, groupsDone, groupsTotal, groups: [{key, dayType, dates, otherClosureIds, status, cached}]},
detour?: {key, callsDone, callsPlanned, router: local|http}}`

| Method · path | Who | Body → response | Screens |
|---|---|---|---|
| `GET /api/jobs/{id}` | job owner / by visibility | → Job (polling fallback) | D-06, D-20f |
| `GET /api/jobs/{id}/events` | same | SSE stream of Job, `id` = sequence, ends at a terminal status | D-06 "Počítá se dopad… 0:24", D-15 loading |
| `DELETE /api/jobs/{id}` | job owner | → cancelled. Impact: killpg, completed groups stay cached. Detour: dequeued if not started, else the result finishes and is cached | D-06 "Zrušit" |
| `POST /api/jobs/{id}/priority` | job owner | `{priority: "waiting"}` → Job (raise only) | opening D-15/D-07c |

### Impact (extends `/api/scenario`)
| Method · path | Who | Body → response | Screens |
|---|---|---|---|
| `POST /api/closures/{id}/impact` | owner / reviewer | `{focusDate?}` → 202 Job (200 when every group is cached) | D-05 "Spočítat dopad", D-06 |
| `GET /api/closures/{id}/impact/days?from&to` | by visibility | → `[{date, dayType, key, status: done\|missing\|unavailable\|error, others: [{id, title, dateTo}], kpi: {vehHours} or null, warnings}]` | D-07b week strip, D-10 |
| `GET /api/impact-runs/{key}` | by visibility | → today's scenario result shape + `{dayType, closures: [{id?, edges, window, subject}], warnings: [{code: "tripsNotStarted", count} or {code: "zeroExposure"}]}`; immutable | D-07, D-07b, D-16, D-16b, D-17 |
| `POST /api/scenario`, `GET /api/scenario/{id}` | (compat) | unchanged prototype contract | closure-simulator UI |

The simulation spec sent to the engine child process is `{dayType, closures: [{edges, window, subject: bool}], base: runId}`. The control is the
same spec without the subject. Progress is reported on stdout as JSON lines.

### Detours (contract = `detour-requirements.md` §4, §7 below)
`DetourResult = {key, cached, computedAt, profileVersion, router, dataVersion, legs: [{road, direction, closedLen, from, to,
results: {car|truck|mhd: {status: ok|cut-off|not-allowed|error, detour?: {km, min, via, coords}, baseline?: {km, min}, deltaKm?, deltaMin?, message?}}}],
attribution}`

| Method · path | Who | Body → response | Screens |
|---|---|---|---|
| `POST /api/detours` | signed-in | `{edges: [edgeId], selectionId?, priority?: draft\|waiting}` → 200 `DetourResult` (cache hit) or 202 `{key, job: Job}`. The server maps edges to OSM pieces (§7.2); 400 on unknown/stale edges | D-05a eager prefetch (client debounce 1.5 s), D-15 |
| `GET /api/detours/{key}` | all | → `DetourResult` or 404 | D-07, D-07c, P-15 |
| `GET /api/closures/{id}/detours` | by visibility | → `{key, result: DetourResult or null, job: Job or null, edited: [{category, coords}]}`. Raises a running job to `waiting` | D-15, D-07c |
| `POST /api/detours/{key}/recompute` | reviewer / demo admin | → 202 Job (priority waiting); overwrites the cache only on success | spec §7 "recompute" |
| `PUT` / `DELETE /api/closures/{id}/detours` | owner | `{routes: [{category, coords}]}` / restore the proposal | D-15 "Uložit objížďky" / "Obnovit návrh" |
| static `/data/detours/v2/index.json` + `<key>.json` | all | the committed cache, served read-only | offline fallback |

### SQLite schema (Alembic)
- `organization(id, name, short, kind, owner_category)`
- `user(id, org_id, name, email, phone)`
- `closure(id, ref_no unique, title, applicant_org_id, contact_user_id, reviewer_org_id, status, date_from, date_to, days_mask, window_from_h, window_to_h, edges json, length_m, net_sha256, revision, detour_key, created_at, updated_at)`
- `closure_event(…)`, append-only
- `decision(…)`
- `job(id, kind, key, status, priority, selection_id, owner_user_id, closure_id, created_at, started_at, finished_at, error)`
- `impact_run(key pk, day_type, spec json, status, result_path)`
- `closure_detour(closure_id, category, coords json, updated_at)`
- `ref_sequence(year pk, last)`
- `valhalla_gate(id = 1, next_at REAL)`

## 7. Detour service

### 7.1 Shape

The spec (`detour-requirements.md`) is ported to `uzavirky_sim/detours/` with no new framework, only shapely for geometry and two router backends:

| Module | Content |
|---|---|
| `key.py` | Spec key: per piece, `lon.toFixed(6),lat.toFixed(6)` joined by `;`, the lexicographically smaller of forward/reversed, dedupe, sort, `\|`, prefix `v<profileVersion>\|`, SHA-256, 16 hex. **v2:** a directed piece of a two-way road keeps its travel order and gets the `>` prefix (open question 10) |
| `geometry.py` | Stretch chaining by shared 6-dp endpoints, 4 × 4 m squares, offsets along a line, longest run within 5 m, leak metres. Local metre plane (the prototype's constants); shapely `LineString.project/interpolate/distance` |
| `method.py` | Spec §5 step by step: through-route → detour ends at 80/150/300 m → detour with exclusions → baseline → leak check → statuses; per-direction drop rule |
| `router.py` | `Router` protocol. `HttpRouter` (httpx, gate, retries; HTTP 400 with `error_code` 442 = no route **V** [API reference](https://github.com/valhalla/valhalla/blob/master/docs/docs/api/route/api-reference.md)). `LocalRouter` (`valhalla.Actor`; `ValhallaError("No path could be found for input")` = no route **M**). Category presets exactly as spec §3 |
| `gate.py` | Cross-process slot reservation (§7.3) |
| `cache.py` | Atomic file writes, index, never errors (§7.5) |
| `cli.py` | `tiles` (build local tiles), `fill` (submit jobs to the running service), `check` (spec §8 acceptance cases) |

The acceptance tests from spec §8 are ported as `-m valhalla` tests (Tylova one-way → 1 leg "západ", all ok via Vančurova; 1. máje → "severozápad";
Dobnerova → 2 legs, truck not-allowed; reversed / both-directed input → same key). The spec's example geometries live in the unavailable
`route-optimizer/`, so the tests build their input from SUMO edge ids through `edge-osm.json`. Results drift as OSM is edited, so the tests assert statuses, the street `via` and a ± tolerance, not exact km.

### 7.2 Geometry source: SUMO edge → OSM node slice

Facts (**M**, `/tmp/mvp-research-scratch/backend-api/geomcheck.py` and `osmslice.py` on the final net `577170e6…` and the pinned extract
`pipeline/inputs/osm/olomouc-roads.osm.xml.gz`, Overpass `osm_base` 2026-11-21T13:16:48Z, 7 592 ways):

- netconvert already runs with `--output.original-names` (`pipeline/network/build.py`). Every lane carries `<param key="origId" value="way …">`.
  2 210 of 13 177 edges merge several ways (`--geometry.remove`). SUMO node ids are OSM node ids, or `cluster_<id>_<id>…` after `--junctions.join`.
- **Exclusion squares on SUMO shapes, measured against the OSM centreline** (34 200 square centres, 12 605 passenger edges):
  - Unsimplified `geo.edg.xml` shapes: median 0.02 m, p99 1.57 m, max 3.47 m. 33 edges (0.3 %) have a square that misses the line (> half-side).
  - `network.geojson` (Douglas-Peucker 2 m): median 0.22 m, p95 1.41 m, p99 1.79 m. 68 edges (0.5 %) miss.
  - The SUMO edge shape is the way centreline (lanes are spread to the right). The per-direction offset the coordinator feared isn't in the data. It appears only in rendering ("každá posunutá doprava"), and the simplification eats most of the 2 m margin.
- **A miss really leaks** (local Valhalla, Tylova):
  - Square on the OSM line + a forced `through` location → 442 (edge excluded).
  - The same square shifted 3 m sideways → the route still drives Tylova.
  - Squares must sit on OSM geometry.
- **Slice algorithm** (0.5 s for the whole network):
  1. Chain the edge's `origId` ways into one node sequence.
  2. Find the edge's from/to OSM nodes, expanding `cluster_…` members.
  3. Among candidate index pairs (loops revisit nodes), take the slice closest to the SUMO shape (Hausdorff); reverse it for travel direction.
  4. Edges whose `#n` split point isn't an OSM node: snap to the nearest OSM node.
- **Results:**
  - 12 509 edges (99.2 %) resolve by node ids, 82 by snapping; 12 unchainable and 2 degenerate (0.1 %).
  - Against the SUMO shape: median 0.0 m, p95 0.1 m, p99 4.8 m; 44 edges > 15 m (on-ramp `-AddedOnRampEdge` splits, loops).
  - Guard: when the slice is > 5 m (Hausdorff) from the SUMO shape, fall back to the unsimplified `geo.edg.xml` shape and flag `source: "sumo-shape"`.
- **Artefact:** `edge-osm.json` `{netSha256, osmSha256, edges: {edgeId: {coords, oneway, name, ways, source}}}`. It is built by the network step (copied
  builder) next to `network.geojson` and checked against the service's `netSha256` at startup.
  - `oneway` = no reverse twin edge for passenger cars, the same rule the simulation uses.
  - The client never sends geometry; it sends edge ids.
- Pieces sent to the method: consecutive selected edges stay separate pieces (the spec chains them). Both directions of a two-way road → one
  undirected piece in way order. One direction only → a directed piece (v2 key marker).

### 7.3 One global Valhalla gate (HTTP mode)

- **Mechanism:** a one-row table in the service's SQLite DB, shared by every process on the host (API, the eager worker, the CLI filler, tests):
  ```python
  def reserve(db, gap=GAP_S):            # returns the wall-clock time this caller may send
      db.execute("BEGIN IMMEDIATE")      # serialises writers across processes (WAL, busy_timeout)
      next_at = db.execute("SELECT next_at FROM valhalla_gate WHERE id = 1").fetchone()[0]
      slot = max(time.time(), next_at)
      db.execute("UPDATE valhalla_gate SET next_at = ? WHERE id = 1", (slot + gap,))
      db.execute("COMMIT")
      return slot                        # caller: sleep(slot - time.time()), then send
  def penalise(db, seconds):             # 429/5xx: every process backs off
      ... UPDATE valhalla_gate SET next_at = max(next_at, now + seconds)
  ```
  - **M**: three processes × 4 calls interleaved (C A C B A C B A C B A B), gaps 1.096–1.105 s with gap = 1.1. Wake-up jitter is ±5 ms, so set **`VALHALLA_GAP_S=1.2`** to stay ≥ 1.1 s at the server.
  - Wall-clock `time.time()`, not `monotonic()`, because slots are compared across processes.
- **Why not a file lock or an in-process lock alone:**
  - An asyncio lock only covers one process, and the CLI must not get its own queue.
  - `fcntl.flock` plus a timestamp file works but adds a second shared-state mechanism.
  - The DB already exists and is the job store.
- **CLI filler:** `python -m uzavirky_sim.detours fill` checks `GET /api/health`; if the service is up, it **submits** `POST /api/detours`
  (priority backfill) and follows the job events. Only when the service is down does it run jobs in-process, still through the same DB gate.
- **Backoff:**
  - Retry: 429, 502, 503, 504, connect/read timeouts (10 s read timeout). Honour `Retry-After`, else 2, 4, 8, 16 s ± 20 % jitter, applied globally via `penalise`.
  - After 4 retries the category status is `error` with a Czech `message` and the result isn't cached.
  - 400 with `error_code` 442 is a domain answer (not-allowed/cut-off logic), not an error. Other 4xx → `error`, no retry, logged with the request.
- **Local mode (pyvalhalla):** no gate (gap 0), but still one worker thread, so the Actor is never called concurrently (thread safety **U**).
  A whole closure takes < 1 s (≈ 18 calls × ~10 ms **M**).

### 7.4 Eager jobs, priorities, dedupe, caps, ETA

| Trigger | Priority | Notes |
|---|---|---|
| D-15 / D-07c open and no result (`GET /api/closures/{id}/detours` or `POST /api/jobs/{id}/priority`) | **0 waiting** | Raises an existing job; never lowers |
| D-05a wizard step 1: selection unchanged for 1.5 s → `POST /api/detours {edges, selectionId}` | **1 draft** | `selectionId` = a UUID per wizard session. A newer key for the same `selectionId` supersedes the queued older one |
| Draft saved / edges changed (`POST`/`PATCH /api/closures`) | **1 draft** | Server-side; no client call needed |
| Startup, submit, approval: every saved/pending/approved closure without a cached result | **2 backfill** | System-owned, exempt from user caps |

- **Queue:**
  - In-process `heapq` of `(priority, enqueuedAt, jobId)`, mirrored in the `job` table so restarts re-enqueue backfill.
  - One detour worker task pops the head and runs the method. Each router call awaits the gate.
  - A job's calls aren't interleaved with other jobs: a waiting user can wait at most one running job (≤ ~20 s in HTTP mode).
- **Dedupe:** the key is computed at enqueue time.
  - Cache hit → 200 with the result, no job.
  - A queued/running job with the key → the same job is returned (priority raised); several selections and closures can share it.
- **Supersede:** only **unstarted** jobs are dropped (status `superseded`). A running job finishes and its result is cached (completed work is kept).
- **Caps:** `DETOUR_USER_CAP=5` queued jobs per user; beyond that, the user's oldest priority-1 job is superseded. Anonymous users can't enqueue (429/401 with a Czech message).
- **Progress/ETA** go through the same Job snapshots and SSE as impact jobs:
  - `stage: routing`, `callsDone/callsPlanned` (planned = 3 × directions × 3 categories, retries extend it).
  - `queuePosition` and `etaS = (calls of jobs ahead + own remaining calls) × GAP` in HTTP mode; in local mode 0.03 s per call.
- **"Most loaded street +N voz/h"** (spec §10.2): when an impact result exists for the focus day, match `detour.coords` to SUMO edges (STRtree, ≤ 5 m,
  heading ±30°) and return the largest `delta.flow` on the route. Computed on read, not cached in the detour file (the impact result changes by day).

### 7.5 Cache

- **Files:** `services/sim/detours-cache/v<profileVersion>/<key>.json`.
  - Written atomically (tmp + rename) only when no category of any leg has status `error`.
  - Fields added beyond the spec: `router` and `dataVersion` (PBF sha256 or the public host).
  - `index.json` (closureId → key) for the demo set. Served read-only at `/data/detours/…`.
  - **Committed to git** as the offline fallback, as the coordinator and spec ask.
- **profileVersion:** bump it (new directory) whenever presets, method constants or the key rule change. Start at **2** because of the directed-piece key.
  A new OSM extract doesn't bump it: results carry `dataVersion`, and `recompute` refreshes them.
- **No per-stretch cache:** a stretch-only detour can run over another closed stretch, so it isn't a valid cache entry for a larger closure.
  An optional speed-up is to reuse a stretch result if its detour geometry stays > 5 m from every other stretch's squares. That is cheap to check, but not needed in local mode.

### 7.6 Self-hosted Valhalla

| Option | Measured / verified |
|---|---|
| **pyvalhalla 3.9.3 (chosen for the demo)** | Wheels `cp312-abi3` for `macosx_15_0_arm64` and `manylinux_2_28` aarch64/x86_64 **V**. Olomoucký kraj PBF (Geofabrik, 55.8 MB, 2026-11-21) → `valhalla_build_tiles` **3.3 s**, tiles 48 MB, peak RSS 0.7 GB; in-process route ≈ 10 ms **M** (native, M5 Pro) |
| Docker `ghcr.io/valhalla/valhalla-scripted:latest` (Valhalla 3.9.3-999bbcc6a, linux/arm64 + amd64, ~162 MB) | Ready **16 s** after start (admin and timezone DBs + tiles) in a 6-CPU/12 GB colima VM. `valhalla_tiles.tar` 48 MB, 152 MiB RSS idle, `/status` OK **M** |
| Public `valhalla1.openstreetmap.de` | Probe route identical to local (0.774 km; 208 vs 209 s) **M**. 1 req/s, no SLA **V** spec |

- **Extract:** Geofabrik **Olomoucký kraj** (`europe/czech-republic/olomoucky/olomoucky-latest.osm.pbf`, 55.8 MB) **V** [index](https://download.geofabrik.de/europe/czech-republic/).
  It covers every detour around the city, including D35/D46/I/35 truck alternatives. All of Czechia is 910 MB and isn't needed.
  - Pin the downloaded file by sha256 in `services/sim/detours/valhalla.lock.json`; tiles (48 MB) are rebuilt, not committed.
- **Modes:** `VALHALLA_MODE=http` with `VALHALLA_URL=https://valhalla1.openstreetmap.de` is the dev default (coordinator).
  `VALHALLA_MODE=local` with `VALHALLA_TILES=$UZAVIRKY_DATA_DIR/valhalla/tiles.tar` is for the demo and CI. A Docker Valhalla is just `http` mode with a local URL and `VALHALLA_GAP_S=0`.

### 7.7 Spec gaps found

1. The key ignores direction. Closing one direction of a two-way road collides with closing both → v2 key (open question 10).
2. pyvalhalla reports "no route" as an exception message, not as code 442. Map it explicitly and test it (**M**).
3. Default Valhalla service limits cap `exclude_polygons` at a total circumference of 10 km **M**. A 4 × 4 m square has a 16 m circumference, so ≈ 600 squares
   (~30 km of closure at one per 50 m) is the ceiling; reject larger selections with a Czech message.
4. The spec's "static files without a backend" clause no longer applies (coordinator). The committed cache stays as the fallback only.

## 8. Evidence log (M)

- `trial/`: FastAPI 0.165 + SSE + killpg cancel + SQLite WAL via SQLAlchemy 2.1. OpenAPI 3.1.0 with SSE `itemSchema`. camelCase round-trip. `ty check` passed.
- `trial/ts/`, `codegen/`: openapi-typescript crashes with TS 7 next to it. hey-api 0.99 crashes under TS 7. orval 8.48 rejects `itemSchema`, but with the SSE route hidden it generates a React Query + fetch client that passes `tsc` 7.0.2.
- `bench.py`: isolated copies of the existing runner (base `aaf7bb610496`, caches in /tmp). Cold 3-h runs 12.5–16.4 s single, 9.2/10.7 s for two concurrent; RSS 1.5 / 2.3 GB.
- `docker/`: python:3.14-slim + eclipse-sumo 1.28.0 needs 6 apt libs, then `sumo`/`duarouter` run (arm64). The same libs apply to 3.12-slim (U).
- duckdb 2.0.1 (`cp312-abi3`) installs and queries on Python 3.14.10.
- `geomcheck.py`, `osmslice.py`: exclusion-square distances and the OSM slice coverage (§7.2).
- `vhprobe.py`, `vhprobe2.py`: public vs local Valhalla parity; square on the line → 442, square 3 m off → leak.
- `valhalla/`: valhalla-scripted ready in 16 s (colima mount gotcha). `pyvh.py`: native tiles in 3.3 s, route 10 ms, `ValhallaError` texts.
- `gate.py`: SQLite slot gate across 3 processes, gaps 1.096–1.105 s at 1.1 s.
