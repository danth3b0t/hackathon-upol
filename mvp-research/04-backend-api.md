# 04 · Backend/API architecture and domain service

Research date 2026-11-21/22. Tags: **V** = verified from a primary source I opened (linked) · **M** = measured or tried locally
(scratch in `/tmp/mvp-research-scratch/backend-api/`) · **U** = unverified or second-hand.
Inputs: design.pen frames 02/03/04/05 + "99 Poznámky pro vývoj" (parsed with python), PROMPT.md, closure-simulator
README/PLAN/research 05, `pipeline/simulate/{serve,scenario,__init__}.py`, `mvp-research/00-coordinator-notes.md`, `detour-requirements.md`.

## 1. Recommendation

1. **One Python service** (`apps/api`, FastAPI) owns the domain (closures, statuses, provenance, conflicts, auth) **and**
   orchestrates SUMO runs and detour lookups. No TS backend. It is the only process; it also serves the built React app
   and static data on one port. React gets types from its OpenAPI 3.1 schema.
2. **Pins:** Python **3.14** (3.14.10 installed) · `fastapi[standard-no-fastapi-cloud-cli]==0.165.0` (Starlette 1.10.0,
   uvicorn 0.54.0) · `pydantic==2.14.4` · `sqlalchemy==2.1.9` · `alembic==1.20.1` · `pydantic-settings==2.16.3` ·
   `itsdangerous==2.2.0` · `shapely==2.2.0` · `httpx==0.28.1` (Valhalla) · `eclipse-sumo==1.28.0` (unchanged) · dev: `ruff==0.17.6`,
   `ty==0.0.107`, `pytest==9.2.0`. TS side: `openapi-typescript@7.13.0` (run with `typescript@5.9.3`) + `openapi-fetch@0.17.0`. **V** (PyPI/npm JSON, 2026-11-21)
3. **Framework: FastAPI 0.165.** It has had native SSE since 0.135.0 (`fastapi.sse.EventSourceResponse`, 15 s keep-alive, `Last-Event-ID`) **V**
   [docs](https://fastapi.tiangolo.com/tutorial/server-sent-events/). Per-route `max_body_size` arrived in 0.164 **V** [docs](https://fastapi.tiangolo.com/advanced/request-body-limits/).
   `app.frontend()` serves the SPA **V** [docs](https://fastapi.tiangolo.com/tutorial/frontend/). The schema is OpenAPI 3.1.0 and openapi-typescript turns it into types that typecheck under TS 7.0.2 **M**.
4. **Jobs run in-process. No queue library.** A run is one child process, `python -m simulate run --spec - --progress jsonl`,
   started with `asyncio.create_subprocess_exec(start_new_session=True)`. To cancel, call `os.killpg(SIGTERM)` and follow with
   SIGKILL after 5 s. This killed a shell and both grandchildren **M**. `asyncio.Semaphore(IMPACT_SLOTS=2)` limits concurrency. Valhalla calls go
   through one detour gate (serialised, ≥ 1.1 s gap). Job rows live in SQLite and results are content-addressed JSON on disk. Errors are never cached.
5. **Progress: SSE** (`GET …/events`) streams job snapshots. `GET` on the same job is the polling fallback. No WebSocket: the
   channel only goes server → client, and cancel is a plain `DELETE`.
6. **Persistence:** **SQLite in WAL mode** (`data/app.db`) through **SQLAlchemy 2.1 typed ORM (sync engine)** with **Alembic**
   (`render_as_batch=True`). Pydantic API models stay separate from the ORM models. No SQLModel, no Postgres/PostGIS for the MVP.
   SQLAlchemy keeps a later Postgres move cheap.
7. **Geometry:** closures store **SUMO edge ids** plus the `netSha256` of the network they were drawn on. The server loads
   `network.geojson` (plus an owner per edge) once at startup. Conflict distance uses shapely 2.2 STRtree on a local
   equirectangular metre projection (the same constants as the prototype, 72 200 / 111 200 m per degree). Street search stays **client-side** (the prototype's `indexSegments`).
8. **Auth (demo):** real server-side sessions with seeded demo accounts. `POST /api/session {userId}` is enabled only when
   `DEMO_LOGIN=1` and sets a signed `HttpOnly; SameSite=Lax` cookie (Starlette `SessionMiddleware`). Every rule (draft
   visibility, contact redaction for anonymous users, who may decide) is enforced **on the server** through one `current_user` dependency.
   The design has no role switcher ("Profil … bez přepínání rolí"), so switching user means logout → login. Later, OIDC (Authlib 1.9.10) replaces only the login route.
9. **Lifecycle on the server:** `draft → pending → approved | rejected`, plus `withdrawn` from pending or approved. Every transition
   appends a `closure_event` (actor user, org, role, time, note). The decision **provenance** comes from the session and is never
   taken from the request body. `timeLabel` (Plánovaná/Probíhá/Ukončená) is derived in Europe/Prague time against a configurable `DEMO_TODAY`.
10. **Impact = per-day groups.** For a closure C and each date in its range and day mask, the group key is
    `hash(dayType, canonical(C), sorted canonical(active others that day), base namespace)`. Dates with the same key share one
    run. The delta is (C + others) minus (others only). This **extends the existing `/api/scenario` contract** (see §6). The focus date runs first.
11. **Deployment:** the presenter's laptop runs it natively (M5 Pro, 18 cores, 48 GB **M**): `uv run` API plus the built frontend on one port. Before the
    demo, pre-warm every demo run and detour result. A Docker image (python:3.14-slim-trixie + 6 apt libs, SUMO works **M**) is the warm spare on any Linux VM. No PaaS.
12. **Repo layout:** a uv workspace. `apps/api` (src layout, package `planner_api`) depends on `closure-simulator/pipeline`, which becomes the package
    `simulate` through `[tool.uv.build-backend] module-root = ""`. `apps/api/package.json` exposes `dev`/`test`/`check` scripts so `vp run` can orchestrate them.
13. **Quality:** `ruff check` + `ruff format`, `ty check` (pinned, beta; pyright 1.1.414 is the fallback), `pytest` with native `[tool.pytest]`.
    API tests use FastAPI `TestClient` against a temp SQLite file and a fake runner. One real-SUMO smoke test runs behind a marker.
14. **Contract to React:** `uv run python -m planner_api.openapi > openapi.json`, then `openapi-typescript` (in the `tools/codegen`
    package pinned to TS 5.9.3) generates `api.d.ts`, which `openapi-fetch` uses. SSE uses native `EventSource` with `components["schemas"]["ImpactJob"]`. The CI check is that the regenerated files match the committed ones.
15. **Keep `/api/scenario` unchanged** (thin compatibility router) until the new UI replaces the prototype screen.

## 2. Alternatives considered

| Option | Verdict | Why | Evidence |
|---|---|---|---|
| **TS backend on Bun (Hono 4.13.19 / Elysia 1.4.32) + Python sim worker** | Rejected | Two runtimes, an IPC/queue protocol and contracts on both sides (Zod + Pydantic) for no gain. SUMO orchestration, cache keys and reductions already live in Python. TS-native types are matched by OpenAPI codegen (**M**). The detour reference implementation (TS) is not in this checkout (coordinator notes), so there's nothing TS to reuse | npm registry **V**; `00-coordinator-notes.md` |
| **FastAPI 0.165.0** | **Chosen** | 105k★, 49 open issues/PRs, releases weekly. Native SSE, body limits, SPA serving. Adopters quoted on the homepage (Microsoft, Uber, Netflix Dispatch) | [PyPI](https://pypi.org/project/fastapi/) **V**, [release notes](https://fastapi.tiangolo.com/release-notes/) **V**, [home](https://fastapi.tiangolo.com/) **V** |
| Litestar 2.25.0 | Viable, not chosen | Good (msgspec, built-in SSE) but smaller (8.6k★, 354 open). v3 announced and on `main` as 3.0.0b0, not on PyPI: a rewrite of DI and layers is coming | [v3 announcement](https://litestar.dev/blog/v3-announcement/) **V**, [PyPI](https://pypi.org/project/litestar/) **V** |
| Django Ninja 1.8.0 | Not chosen | Brings Django ORM/admin (an admin would be nice), but it's a second framework stack. Async job orchestration inside Django is awkward | [PyPI](https://pypi.org/project/django-ninja/) **V** |
| Stdlib `http.server` (today's `serve.py`) | Replace | No schema, auth, validation or SSE. Keep its logic (dedupe, atomic cache, byte-level envelope) | `pipeline/simulate/serve.py` |
| In-process jobs (asyncio + child process per run) | **Chosen** | One process to deploy. killpg cancels a whole SUMO/duarouter tree (**M**). Per-run cost is about 9–16 s for a cold 3-h window (**M**) | §6 evidence log |
| `ProcessPoolExecutor` | Rejected | A running task can't be cancelled; a pool worker can't be killed cleanly | stdlib semantics **U** |
| arq 0.28.0 | Rejected | README: "in maintenance only mode"; needs Redis | [README](https://github.com/python-arq/arq) **V** |
| Procrastinate 3.12.0 | **Future** (if Postgres) | Postgres-only queue, asyncio, locks, retries. Release 2026-11-19, but "looking for additional maintainers" | [docs](https://procrastinate.readthedocs.io/en/stable/index.html) **V** |
| SAQ 0.26.5 | Future alternative | asyncio, Redis **or Postgres**, 0 open issues, active | [repo](https://github.com/tobymao/saq) **V** |
| Dramatiq 2.2.1 / Celery 5.7.0 / Huey 3.5.4 / Taskiq 0.13 (alpha) | Rejected for the MVP | Broker infrastructure, or no cancellation of running jobs; overkill for one machine | PyPI **V** (cancel semantics **U**) |
| Hatchet (sdk 1.46.0) | Rejected | Self-hosting means an API server, engine, Postgres and optionally RabbitMQ | [self-hosting](https://docs.hatchet.run/self-hosting) **V** |
| SSE | **Chosen** | One-way progress; auto-reconnect; FastAPI sets `Cache-Control: no-cache` and `X-Accel-Buffering: no` (**M**) | [FastAPI SSE](https://fastapi.tiangolo.com/tutorial/server-sent-events/) **V** |
| WebSocket | Rejected | Bidirectional isn't needed; more code and proxy work | — |
| Polling only | Fallback | The prototype polls today; keep `GET /impact-jobs/{id}` for tests and as a fallback | `src/traffic/api.ts` |
| **SQLite WAL + SQLAlchemy 2.1 + Alembic** | **Chosen** | Zero ops, a single file, readers never block. WAL needs one host and no network FS | [sqlite wal](https://www.sqlite.org/wal.html) **V**, [SA 2.1 what's new](https://docs.sqlalchemy.org/en/21/changelog/migration_21.html) **V**, [Alembic batch](https://alembic.sqlalchemy.org/en/latest/batch.html) **V** |
| Postgres + PostGIS | Later | Worth it with multiple instances or city IT hosting. Spatial needs are tiny (13 177 edges, dozens of closures) | network.geojson count **M** |
| SQLModel 0.0.50 | Rejected | Still 0.0.x/Beta. Mixing ORM and API models muddies the camelCase contract | [PyPI](https://pypi.org/project/sqlmodel/) **V** |
| Advanced Alchemy 1.12.0 | Rejected | Litestar-centric, classifier "Alpha" | [PyPI](https://pypi.org/project/advanced-alchemy/) **V** |
| DuckDB (already in the pipeline) as the app DB | Rejected | Analytical engine, not OLTP with concurrent writes | — |
| **openapi-typescript 7.13.0 + openapi-fetch 0.17.0** | **Chosen** | Types only, tiny runtime. Tolerates FastAPI's SSE `itemSchema` (types it `unknown`). Last release 2026-02-11 (slow but stable). Peer `typescript ^5.x` | npm **V**; generation + TS 7 typecheck **M** |
| orval 8.48.0 | Rejected (now) | Crashes on FastAPI's SSE response: "Property itemSchema is not expected to be here" | **M** |
| @hey-api/openapi-ts 0.99.0 | Rejected (now) | Crashes when TypeScript 7.0.2 is the resolved peer (`ts.SyntaxKind` undefined); pre-1.0 | **M** |
| Auth: mock role switcher in the client | Rejected | Hides rules in the UI; anonymous contact redaction would be cosmetic | design "Profil … bez přepínání rolí" |
| Auth: magic links / passwords | Later | Needs e-mail delivery or credential storage; no value in a demo | — |
| Laptop native | **Chosen** | Offline-robust; SUMO macOS wheel `macosx_15_0_arm64` exists | [PyPI files](https://pypi.org/project/eclipse-sumo/1.28.0/#files) **V** |
| Docker compose on a VM | Warm spare | Image builds and SUMO runs once X11/GL libs are added | **M** |
| PaaS (Fly/Render/…) | Rejected | ~1 GB of artefacts, CPU-heavy SUMO, depends on venue network | — |
| Python 3.15.0 (released 2026-10-09) | Not yet | `watchfiles` (dev reload) has no cp315 macOS wheel; everything else does | [blog](https://blog.python.org/2026/10/python-3150-final-is-here/) **V**, PyPI files **V** |
| pyright 1.1.414 vs ty 0.0.107 | ty, pinned | ty passes on FastAPI + SQLAlchemy sample code (**M**). Still beta, 0.0.x, breaking changes between versions | [ty README](https://github.com/astral-sh/ty) **V** |

## 3. Open questions for the user (each has a default)

1. **Which other closures count as "active" for a day's run** (the D-07b strip "Po 10. 5. platí i: Velkomoravská")? *Default:* Schváleno +
   Čeká na posouzení, the same set as the planner list D-04 ("Vše · 5 = 2 + 3"). Drafts and Zamítnuto/Stažena never count.
2. **Weekend days and holidays before a weekend demand profile exists** (dev notes: "víkendový profil doplnit"). *Default:* those groups
   return `unavailable` with "Pro víkend zatím není model poptávky". No silent weekday fallback. Czech public holidays count as Sunday (`holidays` 0.109).
3. **Closure spanning roads of several owners** (multi-reviewer is archived to page 06). *Default:* block submit with "Úseky patří
   více vlastníkům – rozdělte uzavírku". If an edge has an unknown owner, the reviewer is Město (the design's fallback contact is Magistrát).
4. **Decision PDF upload** (D-11 "Přiložit rozhodnutí (PDF) · nepovinné · max. 10 MB") versus "documents go outside the app". *Default:* implement
   one optional PDF per decision on local disk (PDF magic check, 10 MiB route limit). Drop it if time is short.
5. **Conflict rule** (D-13 banner "… · 180 m"). *Default:* the time overlap is date range ∩ day mask ∩ daily window, plus a minimum distance ≤ **500 m** (configurable).
6. **Demo clock.** *Default:* `DEMO_TODAY=2027-04-12`, so "začíná za 3 týdny" and the Plánovaná labels match D-12. In production, use the real date.
7. **Where the demo runs.** *Default:* the presenter laptop with a pre-warmed cache, with the Docker image on a VM as the spare.
8. **When the "trips not started" warning replaces the KPI** (D-16). *Default:* show the warning if `delta.vehHours ≤ 0` or the number of trips not started ≥ 50. The simulation owner may refine the threshold.

## 4. Risks and mitigations

| Risk | Mitigation |
|---|---|
| A full-day window (7–18 h = 11 h) and many day groups multiply runtime. A cold 3-h window took 12.5–16.4 s alone, and 9.2 s and 10.7 s for two concurrent runs (19–22 h). Peak RSS was 1.5 GB for one run and 2.3 GB for two **M** | Run the focus date first; `IMPACT_SLOTS=2` (3 is likely fine at 48 GB; measure before raising); reuse paired controls per window as the prototype does; pre-warm all demo closures with `python -m planner_api.prewarm` |
| The "others active" control needs a **new scenario spec** (several closures with their own windows, a day type, a subject) on the simulation side | Agree the §6 spec with the simulation owner first. Until it lands, run the subject alone against the base and label the result "bez ostatních uzavírek" |
| Weekend demand profile missing | Open question 2: honest `unavailable` status |
| Owner per edge missing (the network.geojson has no `owner`) | Pipeline artefact `edge-owners.json` (OSM `ref`/class → stát/kraj/město/účelová/nezjištěno); the API refuses to start without it |
| Network rebuilt → edge ids in stored closures go stale | Store `netSha256` on every closure; on mismatch return `409 network-changed` and flag the closure in the UI |
| TS 7 breaks codegen tools (openapi-typescript and hey-api read `ts.factory`/`ts.SyntaxKind`) **M** | Separate `tools/codegen` package pinned to `typescript@5.9.3`; generated `.d.ts` typechecks under TS 7 **M** |
| FastAPI 0.x ships breaking changes in minor releases (e.g. Python 3.10 dropped in 0.162.6, `**extra` removed, form-bool semantics) **V** | Exact pin plus `uv.lock`; read the [release notes](https://fastapi.tiangolo.com/release-notes/) before upgrading |
| Starlette 1.0 removed `on_startup`/`on_event` **V** [notes](https://starlette.dev/release-notes/) | Use `lifespan=` only |
| `fastapi[standard]` doesn't include `itsdangerous`, which `SessionMiddleware` needs **V** (PyPI requires_dist) | Add `itsdangerous` explicitly |
| Restart loses in-flight runs | On startup, set `running`/`queued` rows to `error: "Výpočet přerušen restartem"`. Successful results are on disk and survive |
| SQLite write contention | WAL + `busy_timeout=5000` + short transactions; the job runner writes only on state changes (not every progress tick: progress lives in memory) |
| SUMO on Linux needs system libs: `libx11-6 libxext6 libxrender1 libgl1 libatomic1 libexpat1` were missing in python:3.14-slim **M** | Put them in the Dockerfile (tested on arm64; x86_64 wheel exists but untested **U**) |
| Valhalla public server allows 1 req/s | One global gate; cache successful results; commit the demo detour cache; self-hosted Valhalla URL is configurable |
| Demo login left on outside the demo | `DEMO_LOGIN` defaults to off; startup fails if `DEMO_LOGIN=1` and `ENV≠demo` |
| Venue offline: basemap tiles | Serve a local PMTiles extract from the same origin (Starlette `FileResponse` handles Range, fixes in 1.7–1.10 **V**); owned by the map workstream |
| Pipeline moves 3.12 → 3.14 (one workspace interpreter) | duckdb (abi3) and eclipse-sumo (py3-none) have wheels **V**; rerun the 99 pipeline tests under 3.14 before switching |

## 5. Expert context pack

```text
# Backend/API owner · Plánovač uzavírek Olomouc · context pack (2026-11-22)

## Scope you own
apps/api (FastAPI): auth/session, closures + lifecycle + provenance, planner queries, conflicts, impact jobs
(orchestrate closure-simulator `simulate`), detour jobs (Valhalla gate), static serving, OpenAPI → TS types.
Design source: design.pen only (frames 02/03/04/05 + "99 Poznámky pro vývoj"). Ignore DESIGN.md. Do not read route-optimizer*/.

## Pins (exact; all verified on PyPI/npm 2026-11-21)
python 3.14 (.python-version) · fastapi[standard-no-fastapi-cloud-cli]==0.165.0 (starlette 1.10.0, uvicorn 0.54.0)
pydantic==2.14.4 · pydantic-settings==2.16.3 · sqlalchemy==2.1.9 · alembic==1.20.1 · itsdangerous==2.2.0
shapely==2.2.0 · httpx==0.28.1 · holidays==0.109 · eclipse-sumo==1.28.0 (via simulate)
dev: ruff==0.17.6 · ty==0.0.107 · pytest==9.2.0
TS: openapi-typescript@7.13.0 + typescript@5.9.3 (tools/codegen only) · openapi-fetch@0.17.0 (web)
uv 0.13.6 · vp 1.5.0 · bun 1.4.4 · node 26.x

## Layout
pyproject.toml                 # uv workspace root: [tool.uv.workspace] members = ["apps/api", "closure-simulator/pipeline"]
apps/api/pyproject.toml        # name planner-api, build-backend uv_build, deps incl. closure-simulator-pipeline {workspace=true}
apps/api/package.json          # scripts: dev/test/check/openapi → `uv run …` so `vp run -r <task>` covers Python too
apps/api/src/planner_api/
  main.py        # create_app(): lifespan, routers, SessionMiddleware, app.frontend("/", directory=WEB_DIST, fallback="index.html")
  settings.py    # pydantic-settings: DB_PATH, CACHE_DIR, BASE_DIR, SESSION_SECRET, DEMO_LOGIN, DEMO_TODAY, IMPACT_SLOTS, VALHALLA_URL, VALHALLA_GAP_S
  db.py models.py schemas.py auth.py
  closures.py    # lifecycle service + router
  impact.py      # day grouping, run keys, job runner, SSE
  detours.py     # spec key, gate, Valhalla client
  network.py     # edges, owners, STRtree, netSha256
  openapi.py     # `python -m planner_api.openapi` prints the schema
  prewarm.py     # compute every demo closure's groups + detours
apps/api/migrations/           # alembic (render_as_batch=True)
apps/api/tests/
closure-simulator/pipeline/pyproject.toml  # add [build-system] uv_build + [tool.uv.build-backend] module-root="" module-name="simulate"

## Commands
uv sync                                                   # whole workspace
uv run --package planner-api uvicorn planner_api.main:app --reload --port 8765
uv run --package planner-api alembic -c apps/api/alembic.ini upgrade head
uv run --package planner-api alembic -c apps/api/alembic.ini revision --autogenerate -m "…"
uv run ruff check --fix && uv run ruff format && uv run ty check apps/api/src
uv run --package planner-api pytest -q                    # -m sumo for the real-engine smoke test
uv run --package planner-api python -m planner_api.openapi > apps/web/src/api/openapi.json
(cd tools/codegen && bunx openapi-typescript ../../apps/web/src/api/openapi.json -o ../../apps/web/src/api/schema.d.ts)
vp run -r check | test | dev                              # monorepo orchestration (package.json scripts)

## Idioms
- Lifespan only (Starlette 1.0 removed on_startup/on_event). In lifespan: load network + owners, open engine,
  mark stale jobs interrupted, start the runner tasks; on shutdown killpg all children.
- Sync `def` endpoints + sync SQLAlchemy Session (FastAPI runs them in its threadpool). Async only for SSE and the runner.
- SQLite pragmas via `@event.listens_for(engine, "connect")`: journal_mode=WAL, foreign_keys=ON, busy_timeout=5000,
  synchronous=NORMAL. Never put app.db on a network/synced folder (WAL needs shared memory).
- API models: one base `class Api(BaseModel): model_config = ConfigDict(alias_generator=to_camel,
  validate_by_name=True, serialize_by_alias=True)` → camelCase JSON + camelCase OpenAPI (tested).
- Errors: HTTPException(detail=Czech message) + stable `code`; custom RequestValidationError handler → Czech message.
- Authorization in services, not routers: `require(user, "decide", closure)`; anonymous → contact fields None.
- Provenance comes from the session; never accept recordedBy/role from the body.
- Every state change appends closure_event in the same transaction.
- Content-addressed results: GET /api/impact-runs/{key} streams the stored JSON bytes (no re-encode) with
  `Cache-Control: public, max-age=31536000, immutable`; add GZipMiddleware(minimum_size=1024).
- Errors are never cached (impact and detours). Identical requests coalesce on the key.

## Job runner (impact)
spawn:  p = await asyncio.create_subprocess_exec(sys.executable, "-m", "simulate", "run", "--spec", "-",
          "--progress", "jsonl", "--work", str(scratch), stdin=PIPE, stdout=PIPE, start_new_session=True)
progress: read stdout lines {"stage":"preparing|simulating|reducing","progress":0.42}; keep in memory; write DB on transitions.
cancel: os.killpg(p.pid, SIGTERM); wait 5 s; os.killpg(p.pid, SIGKILL); rmtree(scratch) (child can't clean up after SIGKILL).
limits: asyncio.Semaphore(IMPACT_SLOTS=2); priority = focus date first; one SUMO run ≈1.5 GB RSS, 2 runs ≈2.3 GB (measured).
Today's scenario.py uses subprocess.run for duarouter (not cancellable in-thread): that's why a run is a child process.
Detours: one asyncio.Lock + monotonic clock gap ≥ VALHALLA_GAP_S (1.1); backoff on 429/5xx; priority
(1) user waiting, (2) current draft, (3) backfill; drop unstarted jobs of a superseded selection.

## SSE
@router.get("/impact-jobs/{id}/events", response_class=EventSourceResponse)
async def events(id: str) -> AsyncIterable[ServerSentEvent]: yield ServerSentEvent(data=snapshot, id=str(seq)) until terminal.
FastAPI adds 15 s keep-alive pings, Cache-Control no-cache, X-Accel-Buffering no. Client: new EventSource(url) (same origin,
cookie sent). OpenAPI shows the item schema as text/event-stream itemSchema → openapi-typescript types it `unknown`:
import the snapshot type from components["schemas"]["ImpactJob"]. orval 8.48 rejects this schema; hey-api 0.99 crashes under TS 7.

## Domain rules (from design.pen)
statuses: draft(Rozpracováno, owner org only) → pending(Čeká na posouzení) → approved|rejected; withdrawn(Stažena) from pending|approved.
decision: reviewer of closure.reviewerOrg (optional, one click, č. j. optional) OR applicant (č. j. + date required).
  First decision wins; a second → 409 with the existing decision (D-11b read-only).
provenance label: "Zaznamenal posuzovatel · <org> · <date>" | "Zaznamenal žadatel · č. j. … · <date>" (built client-side from data).
timeLabel (approved only): planned/active/ended vs today (Europe/Prague, DEMO_TODAY override).
refNo assigned on submit: f"{REF_PREFIX}-{year}/{seq:04d}" (demo prefix VZOR), per-year sequence in a transaction.
reviewer = owner category of the edges: město→Statutární město Olomouc, kraj→SSOK, stát→ŘSD; mixed → 422 (open question 3).
planner list: statuses pending+approved in [from,to]; drafts only for own org. Anonymous: contact null, contactLocked true.
closure fields: title, edges[] (both directions are separate SUMO ids; twin = toggle leading "-"), dateFrom, dateTo,
  days (ISO weekdays 1–7, default all), window [fromHour,toHour] whole hours (0–24 = nepřetržitě), netSha256, revision.
day grouping: for each date in range∩days: dayType (weekday|saturday|sunday; CZ holiday→sunday), others = active
  pending+approved closures that date; key = sha256(json([CACHE_NS, dayType, canon(C), sorted canon(others)]))[:16];
  dates with the same key share one run; delta = (C+others) − (others).
warnings: tripsNotStarted (departOnClosed+noDetour), zeroExposure (sum exposure on closed edges == 0) → server-derived list.
honesty: no "live", no confidence %, never recommend a date; titles carry "modelový odhad".
UI copy in Czech; IDs and coordinates never shown to users (API may carry edge ids).

## Pitfalls that changed recently
- FastAPI dropped Python 3.10 (0.162.6), removed **extra on Query/Body/… (TypeError), changed form-bool defaults.
- FastAPI ≥0.164: set max_body_size (app 1 MiB; decision upload route 10 MiB) → 413 automatically.
- Starlette 1.x: lifespan only; SessionMiddleware supports partitioned; FileResponse Range fixes (PMTiles OK).
- SQLAlchemy 2.1: Python ≥3.11; greenlet only with [asyncio] extra (we stay sync); filter_by ambiguity raises.
- pytest 9: native `[tool.pytest]` table (don't also keep [tool.pytest.ini_options]).
- ty is 0.0.x beta: pin exactly; diagnostics change between versions.
- uv_build is the default `uv init` backend (requires = ["uv_build>=0.13.6,<0.14.0"]).
- TS 7 has no JS compiler API: any codegen that imports `typescript` must run with typescript@5.9.3.
- eclipse-sumo wheels: macOS = arm64 + macOS 15 only; Linux slim images need libx11-6 libxext6 libxrender1 libgl1 libatomic1 libexpat1.
- simulate/__init__.py sets SUMO_HOME and sys.path at import; the API must not import it in-process except for pure helpers.

## Docker (spare)
FROM python:3.14-slim-trixie; apt-get install the 6 libs; COPY --from=ghcr.io/astral-sh/uv:0.13.6 /uv /uvx /bin/;
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_NO_DEV=1; uv sync --locked; mount data/ (base ~365 MB, caches) as a volume;
CMD uvicorn planner_api.main:app --host 0.0.0.0 --port 8765. One container, no compose dependencies.

## Docs
FastAPI SSE https://fastapi.tiangolo.com/tutorial/server-sent-events/ · body limits https://fastapi.tiangolo.com/advanced/request-body-limits/
FastAPI frontend https://fastapi.tiangolo.com/tutorial/frontend/ · release notes https://fastapi.tiangolo.com/release-notes/
Starlette middleware (sessions) https://starlette.dev/middleware/ · release notes https://starlette.dev/release-notes/
SQLAlchemy 2.1 https://docs.sqlalchemy.org/en/21/changelog/migration_21.html · Alembic batch https://alembic.sqlalchemy.org/en/latest/batch.html
SQLite WAL https://www.sqlite.org/wal.html · uv workspaces https://docs.astral.sh/uv/concepts/projects/workspaces/
uv build backend https://docs.astral.sh/uv/concepts/build-backend/ · uv Docker https://docs.astral.sh/uv/guides/integration/docker/
Vite+ run https://viteplus.dev/guide/run · ty https://github.com/astral-sh/ty · pytest changelog https://docs.pytest.org/en/stable/changelog.html
openapi-fetch https://openapi-ts.dev/openapi-fetch/ · SUMO FAQ parallelism https://sumo.dlr.de/docs/FAQ.html
```

## 6. Resource-level API sketch

All JSON is camelCase, dates are ISO `YYYY-MM-DD`, hours are integers. Errors use `{"detail": "<česky>", "code": "<stable>"}`. Auth: signed session cookie;
**anon** = no session. Screen refs are from design.pen.

### Session and reference data
| Method · path | Who | Body → response | Screens |
|---|---|---|---|
| `GET /api/session` | all | → `{user: {id, name, initials, org: {id, name, kind, ownerCategory?}} or null, today}` | Profil, D-13b |
| `GET /api/demo-users` | `DEMO_LOGIN` only | → `[{id, name, org}]` | login page |
| `POST /api/session` | `DEMO_LOGIN` only | `{userId}` → session | "Přihlásit se" |
| `DELETE /api/session` | user | → 204 | Profil |
| `POST /api/segments/describe` | all | `{edges}` → `{lengthM, reviewer, owners: {mesto, kraj, stat, ucelova, nezjisteno: metres}, mixed, netSha256}` | D-05a "Posuzovatel: …" |
| static `/data/network.geojson` (+ `owner`), `/data/traffic/base-{dayType}.json` | all | existing formats (PLAN.md) | D-01, D-02, D-20d |

### Closures
`Closure = {id, refNo?, title, status: draft|pending|approved|rejected|withdrawn, timeLabel?: planned|active|ended,
dateFrom, dateTo, days: [1..7], window: [fromHour, toHour], edges: [edgeId], lengthM, netSha256, revision,
applicant: {org: {id, name}, contact: {name, email, phone} | null, contactLocked}, reviewer: {id, name, ownerCategory},
decision?: {result: approved|rejected, decidedOn, reference?, comment?, recordedBy: {role: reviewer|applicant, org, user, at}, attachment?: {url, sizeBytes}},
history?: [{at, kind: created|submitted|decided|withdrawn|note, actor: {role, org, name}, note?}]}`

| Method · path | Who | Body → response | Screens |
|---|---|---|---|
| `GET /api/closures?from&to&status=pending,approved` | all | → `{items: [Closure without history], counts: {pending, approved}}` | D-04, D-13b, D-20a/b/e, P-04 |
| `GET /api/closures?mine=1` | applicant | all own statuses | "Moje uzavírky", D-12 |
| `GET /api/closures?reviewer=me&status=pending` | reviewer | → queue | D-09 "K posouzení (2)" |
| `POST /api/closures` | applicant | `{title, edges, dateFrom, dateTo, days?, window}` → 201 draft | D-05, "Uložit rozpracované" |
| `PATCH /api/closures/{id}` | owner, draft | partial + `If-Match: <revision>` → Closure (409 on stale) | D-05/D-06 "Upravit návrh", D-20c |
| `DELETE /api/closures/{id}` | owner, draft | → 204 | — |
| `GET /api/closures/{id}` | by visibility | → Closure with history | D-08, D-10, D-12, P-10 |
| `POST /api/closures/{id}/submit` | owner, draft | `{note?}` → pending + `refNo` + reviewer (422 on mixed owners or a stale network) | "Uložit a sdílet s posuzovatelem", D-08 |
| `POST /api/closures/{id}/decision` | reviewer of the org **or** owner | `{result, decidedOn, reference (required for applicant), comment?}` → Closure; 409 if already decided | D-10, D-11, D-11b |
| `PUT /api/closures/{id}/decision/attachment` | decision recorder | multipart PDF ≤ 10 MiB → `{url, sizeBytes}` | D-11 (open question 4) |
| `POST /api/closures/{id}/withdraw` | owner, pending or approved | `{note?}` → withdrawn | D-08/D-12 "Stáhnout žádost" |
| `POST /api/conflicts` | all | `{edges, dateFrom, dateTo, days, window, excludeId?}` → `[{closure: {id, title, dateFrom, dateTo, window, applicantOrg}, distanceM, overlapDays}]` | D-13, P-13 banner |

### Impact (extends `/api/scenario`)
`ImpactJob = {id, closureId, revision, status: queued|running|done|error|cancelled, stage?: preparing|simulating|reducing,
progress: 0..1, startedAt?, elapsedS, groupsDone, groupsTotal, error?, groups: [{key, dayType, dates, otherClosureIds, status, cached}]}`

| Method · path | Who | Body → response | Screens |
|---|---|---|---|
| `POST /api/closures/{id}/impact` | owner / reviewer | `{focusDate?}` → 202 ImpactJob (200 when every group is cached). The draft is already saved, so cancel loses nothing | D-05 "Spočítat dopad", D-06 |
| `GET /api/impact-jobs/{jobId}` | same | → ImpactJob (polling fallback) | D-06, D-20f |
| `GET /api/impact-jobs/{jobId}/events` | same | SSE stream of ImpactJob, `id` = sequence, ends at a terminal status | D-06 "Počítá se dopad… 0:24" |
| `DELETE /api/impact-jobs/{jobId}` | same | → cancelled (killpg; completed groups stay cached) | D-06 "Zrušit" |
| `GET /api/closures/{id}/impact/days?from&to` | by visibility | → `[{date, dayType, key, status: done\|missing\|unavailable\|error, others: [{id, title, dateTo}], kpi: {vehHours} or null, warnings}]` | D-07b week strip, D-10 |
| `GET /api/impact-runs/{key}` | by visibility | → today's scenario result shape (`meta, edges, flow, speed, kpi, delta{vehHours, unfinished, affected, flow}, report`) + `{dayType, closures: [{id?, edges, window, subject}], warnings: [{code: "tripsNotStarted", count} or {code: "zeroExposure"}]}`; immutable cache headers | D-07, D-07b, D-16, D-16b, D-17 |
| `POST /api/scenario`, `GET /api/scenario/{id}` | (compat) | unchanged prototype contract | closure-simulator UI |

Simulation spec the API sends to `python -m simulate run --spec -` (needs work from the simulation owner):
`{dayType, closures: [{edges, window, subject: bool}], base: runId}` → result as above. The control is the same spec without the
subject. The cache namespace is as today (`CACHE_VERSION`, artefacts, settings). Progress is printed to stdout as JSON lines.

### Detours (contract = `detour-requirements.md` §4)
| Method · path | Who | Body → response | Screens |
|---|---|---|---|
| `POST /api/detours` | user | `{closure: {segments: [{coords, name?, oneway?}]}, priority?: waiting\|draft}` → 200 result (cached) or 202 `{key, status, queuePosition, pendingCalls}` | eager prefetch on D-05a |
| `GET /api/detours/{key}` | user | → `{key, cached, computedAt, profileVersion, legs, attribution}` or the job status | D-07, D-07c |
| `GET /api/closures/{id}/detours` | by visibility | → proposal (by key) + `edited: [{category: car\|truck\|mhd, coords}]` | D-15, P-15 |
| `PUT` / `DELETE /api/closures/{id}/detours` | owner | `{routes: [{category, coords}]}` / restore the proposal | D-15 "Uložit objížďky" / "Obnovit návrh" |

### SQLite schema (Alembic)
`organization(id, name, short, kind, owner_category)` · `user(id, org_id, name, email, phone)` ·
`closure(id, ref_no unique, title, applicant_org_id, contact_user_id, reviewer_org_id, status, date_from, date_to, days_mask, window_from_h, window_to_h, edges json, length_m, net_sha256, revision, created_at, updated_at)` ·
`closure_event(id, closure_id, at, kind, actor_user_id, actor_org_id, actor_role, data json)` (append-only) ·
`decision(closure_id pk, result, decided_on, reference, comment, recorded_by_user_id, recorded_by_org_id, recorded_role, recorded_at, attachment_path)` ·
`impact_run(key pk, day_type, spec json, status, error, started_at, finished_at, result_path)` · `impact_job(id, closure_id, revision, focus_date, status, created_by, created_at)` + `impact_job_run(job_id, key)` ·
`detour_result(key pk, computed_at, profile_version, path)` · `closure_detour(closure_id, category, coords json, updated_at)` · `ref_sequence(year pk, last)`.

### Evidence log (M)
- `/tmp/mvp-research-scratch/backend-api/trial/`: FastAPI 0.165 + SSE + killpg cancel + SQLite WAL via SQLAlchemy 2.1 (`journal_mode` = `wal`). The OpenAPI document is `3.1.0`, and the SSE response carries `itemSchema`. A camelCase model round-trip passed. `ty check` passed; `ruff check` flagged 1 fixable issue and `ruff format --check` 1 file (probe code, not fixed).
- `…/codegen/` and `…/trial/ts/`: openapi-typescript 7.13 works with TS 5.9.3. It crashes when TS 7.0.2 is installed alongside it, and its output typechecks under `tsc` 7.0.2. orval 8.48 rejects `itemSchema`. hey-api 0.99 crashes under TS 7.
- `…/bench.py`: two isolated copies of the existing runner, base `aaf7bb610496`, with caches in /tmp (the repo was not modified). Cold runs: 12.5–16.4 s single and 9.2/10.7 s for two concurrent; RSS peaks 1.5 GB and 2.3 GB.
- `…/docker/`: python:3.14-slim-trixie with eclipse-sumo 1.28.0. 20 shared libraries were missing until 6 apt packages were added; after that, `sumo`/`duarouter` 1.28.0 run (arm64, image 295 MB).
