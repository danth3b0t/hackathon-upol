# Simulation engine contract (sim-engine → api)

Status: **M0 contract**, 22 Nov 2026. Owner: sim-engine. Changes go through the coordinator.
The API runs the engine as a **subprocess**; it never imports pipeline code. All paths below are relative to
`apps/sim` unless absolute.

Model honesty (every consumer): results are a **modelový odhad** from an **uncalibrated** car-only model
(`meta.calibrated: false`, no trucks or buses). Never present them as measured or live.

## 1. Commands

```sh
cd apps/sim/pipeline
uv run python -m simulate run  --spec <spec.json> --progress jsonl [--cache-dir DIR] [--base-root DIR]
uv run python -m simulate snap --coords <snap.json>               [--cache-dir DIR] [--base-root DIR]
uv run python -m simulate namespace                               [--base-root DIR]
```

`namespace` prints one line, `{"cacheVersion": 6, "wd": "<ns>", "sat": "<ns>", "sun": "<ns>" | null}`, in about 0.5 s. A
namespace changes whenever a base snapshot or the engine semantics change. **Any cache outside the engine (the API's
result copies) must include it in its key**, or it will serve results of an old base.

- `--spec` / `--coords`: path to a JSON file (`-` = stdin).
- `--cache-dir`: results and paired controls; default `data/work/sim/cache`. Results live in
  `<cache-dir>/<namespace>/<key>.json`, `namespace` = hash of the base snapshot + engine settings + `CACHE_VERSION`.
- `--base-root`: where the day-type base snapshots live; default `data/work/sim` (see §6).
- stdout carries **only** JSON lines (one object per line, flushed). Human-readable logs go to stderr.
- Exit codes: `0` done (incl. cache hit) · `2` invalid spec (an `error` event was printed) · `1` engine failure
  (an `error` event was printed) · `143`/`130` cancelled by SIGTERM/SIGINT (no event).

### Cancel
Start the CLI with `Popen(..., start_new_session=True)` and cancel with `os.killpg(pid, SIGTERM)`. `sumo` and
`duarouter` run in the same process group. On SIGTERM/SIGINT the CLI also terminates its own children, deletes its
scratch directory and exits with 143/130. Nothing partial is ever published: a result or control file appears
atomically or not at all. Scratch left behind by a SIGKILL is swept (older than 2 h) at the next start.

Concurrency: several CLI processes may run at once (recommended 3 workers on the demo laptop). Two processes that
need the same paired control serialise on a file lock, so it is computed once.

## 2. Spec (`run --spec`, snake_case)

```json
{
  "day_type": "wd",
  "subject":    { "id": "c-42", "edges": ["-4649950#2", "4571361"], "window": [25200, 64800] },
  "background": [
    { "id": "c-17", "edges": ["1222254204"], "window": [0, 86400] }
  ]
}
```

| Field | Meaning |
|---|---|
| `day_type` | `"wd"` ordinary Mon–Fri · `"sat"` Saturday · `"sun"` Sunday **and Czech public holidays**. The backend maps the date. |
| `subject` | The closure being assessed, or `null`/absent for the **day state** (§4). |
| `background` | Approved (Schváleno) closures active that day, possibly `[]`. Pending ones are not simulated. |
| `id` | Opaque label echoed in the result; **not** part of the cache key. Optional. |
| `edges` | SUMO edge ids (directed; both directions = both ids). Non-empty, known, open to passenger cars. |
| `window` | Daily activity `[from_s, to_s]`, integer **seconds of day**, `0 ≤ from_s < to_s ≤ 86400`. Non-stop = `[0, 86400]`. Overnight windows are not supported (split them in the backend). |

Every run simulates the **whole day** (0–24 h plus a drain hour) on the day type's base snapshot. Validation errors
produce `{"event":"error","code":"invalid_spec","message":"<Czech>"}` and exit 2, e.g.
"Neznámý úsek: 123#0.", "Úsek není určen pro auta: …", "Neplatné časové okno: …", "Neznámý typ dne: …".

**Key.** `key` = sha256(namespace, normalised closures)[:16]. Closures are normalised to (sorted unique edges,
window), sorted; ids are ignored, so the same physical day shares one result. The paired control of a run is the
day state of its `background` (`control_key`).

## 3. Events (stdout, `--progress jsonl`)

```jsonl
{"event":"progress","stage":"prepare","progress":0.04}
{"event":"progress","stage":"control","progress":0.31}
{"event":"progress","stage":"subject","progress":0.62}
{"event":"progress","stage":"reduce","progress":0.97}
{"event":"done","key":"9f3c1a0b5e2d4c11","control_key":"0b1e…","path":"/abs/…/9f3c1a0b5e2d4c11.json","cached":false}
```

- `progress`: `stage` ∈ `prepare | control | subject | reduce`, overall `progress` 0–1, monotonic. Emitted at most
  ~4× per second. When the control and subject legs run concurrently the stage is the slower leg's.
- `done`: `path` is absolute and the file is complete. `cached: true` = served from the cache without simulating
  (then it is the only line). `control_key` is `null` for a day state.
- `error`: `{"event":"error","code":"invalid_spec|missing_base|engine","message":"<Czech, user-presentable>"}`.
  `missing_base` e.g. "Základní model pro sobotu zatím není k dispozici." `engine` = "Simulace selhala …"; details
  are on stderr.

## 4. Result JSON (`<key>.json`, camelCase like `public/data/traffic/base.json`)

The result keeps the `base.json` shape for **all 24 hours**, so the map can show either file. Edge arrays follow
`edges` (= `network.geojson` feature order).

```jsonc
{
  "key": "9f3c1a0b5e2d4c11",
  "kind": "closure",                    // "closure" (subject given) | "day" (day state, background only)
  "meta": { "sumo": "1.28.0", "model": "meso-ltm DUA", "demand": "prior", "calibrated": false,
            "hours": [0, …, 23], "runId": "aaf7bb610496", "netSha256": "…",
            "dayType": "wd", "namespace": "…", "cacheVersion": 6, "nightSignalsOff": [23, 5], "controlKey": "0b1e…" },
  "closures": { "subject": { "id": "c-42", "edges": […], "window": [25200, 64800], "hours": [7, …, 17] },
                "background": [ { "id": "c-17", "edges": […], "window": [0, 86400], "hours": [0, …, 23] } ] },
  "edges": ["…"],                       // edge ids
  "flow": [[int × 24], …],              // veh/h entering or departing on the edge, this run
  "speed": [[km/h | null × 24], …],     // mean speed; null = no traffic
  "freeSpeed": [km/h, …],
  "kpi": { "vehHours": [24 numbers], "trips": 201412, "unfinished": 312 },

  // kind = "closure" only:
  "delta": {
    "vehHours": 184.2,                  // HEADLINE "Zdržení navíc": Σ(duration+departDelay) over vehicles inserted in
                                        // BOTH runs (joined by vehicle id), run − control, in hours
    "flow": [[int × 24], …],            // run − control per edge × hour (null closure ⇒ all exactly 0)
    "affected": [ { "edge": "…", "name": "Wolkerova", "dFlow": 140, "dDelayS": 12.5 } ],  // top 20 edges by |mean Δ
                                        // veh/h| over the subject window hours; dDelayS = Δ flow-weighted travel time
    "streets":  [ { "name": "Wolkerova", "edge": "…", "dFlow": 140 } ]                   // top 10 distinct named streets
  },
  "report": {
    "vehicles": 201412,                 // departures in the day's demand
    "inserted": 201100,                 // inserted in this run
    "departOnClosed": 12, "noDetour": 300,   // this run, all active closures (not inserted)
    "lost": 278,                        // inserted in the control but not in this run (= attributable to the subject)
    "lostVehH": 41.3,                   // those vehicles' hours in the control run
    "teleports": { "run": 3, "control": 1, "extra": 2 },
    "exposure": { "hours": [7, …, 17], "byEdge": { "<edge>": [veh/h per window hour] }, "vehicles": 5280 },
                                        // control flow on the subject's edges during its window hours
    "closedEdgeFlow": { "<edge>": [veh/h per window hour] },                           // same, this run
    "flags": { "lostTrips": false, "noExposure": false },
    "thresholds": { "lostVehHShare": 0.10, "extraTeleportShare": 0.01 },
    "runtimeS": 41.2, "timings": { … }  // diagnostics
  }
}
```

- **Window hours** of a closure: every hour its window touches, `floor(from_s/3600) … ceil(to_s/3600) − 1`.
- **D-16 `flags.lostTrips`** (warning replaces the KPI): `lostVehH ≥ 0.10 · |delta.vehHours|` (with `lost > 0`)
  **or** `|teleports.extra| ≥ 0.01 · exposure.vehicles` (with `teleports.extra ≠ 0`; fewer teleports than the control
  means the subject broke up a jam of the control, which is just as much noise). The counts are always present.
- **D-16b `flags.noExposure`**: `exposure.vehicles == 0` — "V tomto okně model neukazuje žádný provoz na uzavřených
  úsecích."
- `exposure.vehicles` sums veh/h over edges and hours, so a vehicle crossing two closed edges counts twice.
- **Day state** (`kind: "day"`): no `delta`; `report` has `vehicles, inserted, departOnClosed, noDetour,
  teleports: { "run": n }, runtimeS`. This is what the map shows for a date (approved closures active that day).
  With `background: []` it is the plain day-type base under the run settings.
- Classes are computed by the consumer: congestion = (travel time ÷ free-flow time) steps 1.15 / 1.45 / 1.9 from
  `speed`/`freeSpeed`; change classes ±30 / ±350 veh/h on `delta.flow`. Edges < 20 m or < 5 veh/h are unreliable.
- Size ≈ 3–4 MB uncompressed (gzip well). Serve the file as is; do not re-encode.

## 5. Detour snapping (`snap`)

Input (`--coords`):
```json
{ "day_type": "wd", "coords": [[17.2503, 49.5941], [17.2511, 49.5950]], "result_key": "9f3c1a0b5e2d4c11", "hours": [7, 8] }
```
`coords` = Valhalla `detour.coords` as `[lon, lat]`. `result_key` and `hours` are optional; `hours` defaults to the
subject's window hours.

Output: exactly one JSON line on stdout (exit 0), or an `error` event (exit 2):
```json
{ "edges": [ { "id": "4571361", "name": "Wolkerova", "length_m": 182.4 } ],
  "matched_share": 0.93,
  "max_delta_flow": { "edge": "4571361", "name": "Wolkerova", "hour": 7, "value": 140 } }
```
Directed snapping: samples every 10 m, ≤ 15 m from an edge, heading difference ≤ 30° (at a turn a sample may stay
on the edge just driven); an edge counts only when ≥ min(20 m, half its length) of the polyline matched it, so
parallel ramps and crossings are left out. `edges` lists the matched edges in travel order. A `result_key` of a day
state (no subject) is an `invalid_spec` error. About 0.4 s per call; unmatched geometry never fails the call. `max_delta_flow` is the
largest positive `delta.flow` on the matched edges over `hours`; it is `null` without `result_key`, when nothing
increased, or when `matched_share < 0.8` (then the UI hides "+N voz/h"). The value is **cars only** (label it so).

## 6. Base snapshots per day type

| day_type | Directory (under `--base-root`) | Published by |
|---|---|---|
| `wd` | `base-wd/`, falling back to `base/` (current weekday run `aaf7bb610496`) | sim-calib |
| `sat` | `base-sat/` | sim-calib |
| `sun` | `base-sun/` | sim-calib |

**Map files:** `public/data/traffic/base-<day type>.json` (and the copy in `apps/web/public/data/traffic/`) are written by
`uv run python -m simulate publish [wd sat sun]`: the engine's day state without closures, in the `base.json` shape,
with the snapshot's meta plus `nightSignalsOff` and `engine: {cacheVersion, dayStateKey}`. So the map's base equals
the day state of a date with no approved closures. Rerun it after any new snapshot or `CACHE_VERSION`.

Each snapshot holds `net.net.xml, edges.json, weights.xml.gz, routes/{vtypes.xml,hHH.rou.xml}, run.json` (as
`simulate base` writes them). All day types must use the **same network** (same `edges` order). A missing
snapshot yields `missing_base`. Snapshots are immutable; a rebuilt snapshot gets a new namespace, so old results are
never reused.

## 7. Engine semantics (for reviewers)

- **Traffic lights are off from 23:00 to 05:00** (`meta.nightSignalsOff: [23, 5]`; every TLS runs programme `off` via a
  WAUT, its own programme otherwise), in every run and in the published bases. Otherwise the actuated programmes keep
  cycling with no demand, and every signal approach reads as "kolona" at night (mvp-research/09-night-congestion.md).
- SUMO 1.28.0 meso-LTM, seed 42, teleport 300 s, `--device.rerouting.mode 8`; drivers keep their DUA routes and
  detour around closures ("first day"); no re-equilibration.
- All closings of a run are in **one** `<rerouter>` with one `<interval>` per distinct activity period, listing
  every closing active then (mode 8 ignores other rerouters' closings).
- Vehicles departing while a closure on their route is active get a detour pre-computed by one `duarouter` call
  with time-dependent closed weights; departing on a closed edge → not inserted (`departOnClosed`); no way round →
  not inserted (`noDetour`); already under way when a window opens → rerouted in the simulation.
- The paired control is the background-only day state with the identical vehicles, weights and seed; the subject
  run starts from the control's prepared routes, so a subject nobody uses gives `delta` exactly 0.

## 8. Measured runtime (M5 Pro, weekday base `aaf7bb610496`, one process)

| Run | Wall |
|---|---|
| Day state, no closures | 29 s |
| Havlíčkova (20 edges) 7:00–18:00, control cached | 60 s |
| Same with one background closure, control not cached (both legs in parallel) | 68 s |

Cache hits answer in about 1 s (they hash the base snapshot on load). Results are about 3 MB; a day state's prepared routes
add about 2–25 MB in `day-<key>/`. Pre-warm the approved day states so closure runs hit their control.
