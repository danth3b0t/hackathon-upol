# Closure simulator · working plan

Durable plan for humans and agents. Update the **Status** and **Log** sections whenever work lands; keep the rest stable.
Source brief: `PROMPT.md`. Evidence: `research/01–04` (21 Nov 2026). Repo rules: `~/.pi/agent/AGENTS.md`.

## Goal

A Czech-language planner tool for Olomouc that answers: should two necessary works run together or on different
dates? It must show where traffic moves, when a queue blocks another movement, and which buses/trams still get
through. Every milestone ends with a map screen the planner can inspect and a scripted pass/fail check.

## Decisions (do not relitigate without new evidence)

1. **Engine:** SUMO 1.28.0 (pinned `eclipse-sumo` wheel), meso `--meso-ltm` + `duaIterate.py` (Gawron) citywide,
   buffered micro windows at critical junctions, rerouters for closure phases, one continuous run per calendar
   (1.28.0 cannot restore meso-ltm state). Research 03.
2. **Calibration:** capacity first (3–5 global parameters, fitted to discharge at Invipo detectors), then demand
   (gravity prior on microzones + gateways, 8–15 regularised factors, Optuna). Never fit individual OD cells or
   routes (no routeSampler/cadyts/calibrators in scenarios: they suppress detours). Keep 10–30 plausible parameter
   sets. Work-zone capacity, departure-time shift and detour compliance are bracketed scenario inputs. Research 02.
3. **Evaluation:** primary score is the predicted *change* on held-out closures (sign, |Δ| error normalised by the
   counter's minimum detectable effect, skill vs "no change" and vs an AequilibraE static baseline, interval
   coverage). Base-day GEH/TAG is an entry gate only. Hourly or coarser. Preregister (hash) before scoring.
   Show a calendar preference only if it wins in ≥ 80 % of plausible scenarios. Research 04.
4. **Events:** E1 Velkomoravská 1+1 (3 Nov – 7 Dec 2025) = development (confounded baseline: Pasteurova detour
   on 17. listopadu 1–28 Oct 2025 and other works). E2 Hodolany (Mar–May 2026) = held-out #1. E6 nám. Národních
   hrdinů (Jul 2026) and E7 (Nov–Dec 2026) stay sealed until the forecast is frozen. Research 04 §4–5.
5. **Data:** only EnCLOD totals and directions are usable (class/speed columns do not reconcile). Invipo detector
   history starts 2026-04-01. No open travel-time/queue/signal-plan data exists. Research 01.
6. **Stack:** React + TypeScript + Vite, MapLibre GL 6, deck.gl 9.4 `MapLibreOverlay` for dense/vehicle layers,
   Observable Plot only where a chart is unavoidable (user prefers the map), Python via uv + DuckDB/Parquet.
   UI: route-optimizer look (full-screen map, 400 px floating panel), minimal text, Czech.
7. **Out of scope:** accident risk, cycling, heat, LPR OD matching, paid probe data, MATSim/DTALite/CityFlow, GNN
   surrogates. `route-optimizer/` stays frozen (read-only input at most).

## Milestones

| # | Milestone | Status |
|---|---|---|
| M1 | Observed replay of 17. listopadu counters (EnCLOD) around the Velkomoravská works | done (880306b) |
| M2 | SUMO meso-LTM bottleneck + spillback test, vehicle playback on the map | done (a90542e) |
| M3 | Archive public feeds; reproducible citywide network + sensor audit; frozen holdouts; "Síť a senzory" map | **in progress** |
| M4 | Evaluation harness + demand prior + AequilibraE static baseline; counters coloured by GEH | next (F) |
| M5 | Citywide meso-LTM DUA weekday, capacity then demand fit, parameter ensemble; congestion playback | started (H) |
| M5i | **Product screen "Doprava"**: citywide projection by hour + click-to-close roads + recompute (route-optimizer UX) | started (I) |
| M6 | Frozen-forecast backtest: E1 for tuning, E2 held-out; Δ map model vs observed | |
| M7 | Transit layer (gtfs2pt; needs archived GTFS for the event dates) | |
| M8 | Buffered micro window at one critical junction | |
| M9 | Calendar comparison A vs B with ensemble and reversal flag | |

### M3 workstreams

| WS | Owner | Owns (only these paths) | Output | Done when |
|---|---|---|---|---|
| A · archive | subagent | `pipeline/archive/`, `pipeline/tests/test_archive.py`, `pipeline/inputs/archive-manifest.json`, `data/raw/archive/`, `data/work/archive/` | Parquet per feed, hash manifest | `uv run --project pipeline python -m archive --offline` reproduces the manifest; Invipo 2026-04-01…2026-11-20 complete or remainder listed |
| B · network | subagent | `pipeline/network/`, `pipeline/tests/test_network.py`, `pipeline/inputs/{osm,net-patches,network.lock.json}`, `data/work/net/`, `public/data/network{.geojson,-audit.json}` | SUMO net + audit | byte-identical rebuild; main component ≥ 99 %; smoke run 0 teleports |
| C · sensors | subagent | `pipeline/sensors/`, `pipeline/tests/test_sensors.py`, `public/data/sensors.json` | sensor→edge and controller→TLS matching | every sensor matched (heading error < 30°) or rejected with reason; 52/52 controllers within 30 m of a TLS or reason |
| D · registry | subagent | `pipeline/registry/`, `pipeline/tests/test_registry.py`, `pipeline/inputs/events-registry.json`, `pipeline/inputs/holdout.lock.json`, `public/data/events.json` | closure registry with roles, frozen holdout list | lock hash committed before any fitting; registry rebuilt from archived NDIC events + permits |
| E · screen | lead | `src/`, `e2e/`, `package.json`, `README.md`, `PLAN.md` | "Síť a senzory" view (`#sit`) | browser test checks displayed counts/checks against the JSON; screenshot in `docs/` |

### Product direction (user, 21 Nov 2026)

The end product is a clean, minimalist full-screen map of Olomouc showing projected traffic at a chosen time, where
clicking a road closes it and the impact is recomputed (route-optimizer UX: hour slider, closed-road list, impact
KPIs, most-affected streets, projection/change toggle). Milestone screens 1–3 move under a small "Podklady" menu.
Projections stay labelled "nekalibrováno" until M5 fitting and the M6 held-out backtest pass.

### M5/M5i workstreams

| WS | Owner | Owns (only these paths) | Output | Done when |
|---|---|---|---|---|
| F · demand | subagent | `pipeline/demand/`, `pipeline/tests/test_demand.py`, `pipeline/inputs/demand/`, `data/work/demand/` | zones, gateways, time-dependent OD prior, SUMO trips | prior reproducible from pinned open inputs; trip totals and departure profile reported with sources; no Vodafone, no route-optimizer model |
| H · simulation | subagent | `pipeline/simulate/`, `pipeline/tests/test_simulate.py`, `data/work/sim/`, `public/data/traffic/` | base weekday DUA meso-LTM, hourly per-edge results, closure runner + local API | base run converges and drains; closure run for a known edge returns within the target time; API contract below |
| I · screen | lead | `src/`, `e2e/`, `package.json`, `vite.config.ts`, `README.md`, `PLAN.md` | "Doprava" view (default) | e2e: hour switch, close a road, result shown matches API output |

Demand → simulation (F → H): `data/work/demand/zones.json` (zone id → name, kind internal|gateway, lon/lat,
source/sink edges with weights), `data/work/demand/taz.xml` (SUMO TAZ), `data/work/demand/trips.xml` (SUMO trips with
`fromTaz`/`toTaz`, depart times, deterministic seed), `data/work/demand/summary.json` (totals by hour and kind,
sources). Until F delivers, H may use a clearly flagged placeholder.

Simulation → browser (H → I):
```
public/data/traffic/base.json
{ "meta": { "sumo", "model": "meso-ltm DUA", "demand": "prior|placeholder", "calibrated": false, "hours": [0..23],
            "runId", "netSha256" },
  "edges": [edge ids, same ids as network.geojson],
  "flow":  [[veh/h per hour] per edge],          // integers, 0 when no traffic
  "speed": [[mean speed km/h per hour or null] per edge],
  "freeSpeed": [km/h per edge],
  "kpi": { "vehHours": [per hour], "trips": n, "unfinished": n } }
```
Local API (`npm run serve`, Python stdlib server on 127.0.0.1:8765, proxied by Vite as `/api`):
`POST /api/scenario {"closed": [edge ids], "window": [fromHour, toHour]}` → `{"id", "status": "queued|running|done|error",
"cached": bool}`; `GET /api/scenario/<id>` → status, `progress` 0–1, and when done the same shape as base.json for the
window, flat beside the status fields, plus `"delta": {"vehHours", "unfinished", "affected": [{edge, name, dFlow, dDelayS}]
(top 20), "flow": [[veh/h per hour] per edge]}` (`flow` = closure minus the paired no-closure run of the same window, same
edge order, so the browser can map per-edge change), and `report` (timings, `departOnClosed`, `noDetour`, teleports per
run, `exposure` = control veh/h on each closed edge per window hour). The paired control uses the same per-hour route
files, weights and rerouting device as the closure run (CACHE_VERSION 3): a closure nobody uses gives an exact zero delta. Results cached
by a hash of (sorted closed edges, window, base runId). Closures are timed rerouters (`closingReroute`, compliance 1)
on base DUA routes ("first day"); a "familiar drivers" re-equilibration comes later.

### Shared browser formats (contract between C, D and E)

`public/data/network.geojson` (B): LineString per SUMO edge, WGS84, properties `id, name, class, lanes, speed, priority,
tls, in_main_component, problems[]`. `public/data/network-audit.json` (B): `checks[{id,label,value,target,pass}]`,
`problems[{id,type,lon,lat,message}]`, counts.

`public/data/sensors.json` (C):
```
{ "archive": [{ "feed", "rows", "from", "to", "sha256", "licence" }],
  "checks":  [{ "id", "label", "value", "target", "pass" }],
  "sensors": [{ "id", "source": "enclod|invipo|telraam|rsd", "kind": "profile|approach|segment|section",
                "name", "lon", "lat", "controller": null|id, "status": "matched|rejected", "reason": null|text,
                "edges": [sumo edge ids], "snap": null|{ "lon", "lat", "distanceM", "headingErrorDeg" },
                "coverage": null|{ "from", "to" } }],
  "controllers": [{ "id", "name", "lon", "lat", "tls": null|id, "distanceM": null|m, "status": "matched|rejected", "reason" }] }
```
`public/data/events.json` (D):
```
{ "lock": { "sha256", "frozenAt", "file": "pipeline/inputs/holdout.lock.json" },
  "events": [{ "id": "E1", "title", "from", "to",
               "role": "development|heldout|sealed|prospective|confounder|null-check|excluded",
               "lon", "lat", "streets": [], "ndic": [record ids], "sources": [urls], "sensors": [sensor ids], "note" }],
  "heldOutSensors": [sensor ids] }
```
Sensor ids: `enclod:<PROFIL_ID>`, `telraam:<segmentId>`, `rsd:<section id>`. Invipo: the frozen holdout list uses
detector ids `invipo:<itemId>:<detectorId>` (vehicle detectors only); `sensors.json` publishes one sensor per approach
`invipo:<itemId>:<signal group>` with `members: [detector ids]`. An approach is held out iff its members are; a
partially held-out approach is an error.

## Data requests only the team/city can make

1. NDIC FCD v2 contract (mobilitydata.rsd.cz) for speeds/travel times/queues; ask ŘSD for archived FCD Nov–Dec 2025.
2. City: CROSS signal plans for the 52 controllers, detector→lane maps, approved temporary traffic plans (DIO).
3. DPMO: archived vehicle positions; archived GTFS for Nov 2025 and spring/summer 2026.
4. City Traffic 2025 model files (SHP, matrices) as an independent prior (never validation truth).

## Commands

```sh
npm run data | sim | test                       # M1 replay, M2 SUMO test, all tests
uv run --directory pipeline python -m archive [--offline]   # M3 A (packages need --directory, not --project)
uv run --directory pipeline python -m network [--offline]   # M3 B
uv run --directory pipeline python -m sensors               # M3 C
uv run --directory pipeline python -m registry [--refreeze] # M3 D
npm run archive | net | sensors | registry                   # same four, from closure-simulator/
```

## Resume notes

- Subagent jobs do not survive a restart; their work is on disk. Re-run a workstream's command with `--offline`
  to check its state, then continue from its "Done when".
- Before committing, run `npm test`; commit per milestone; never commit `data/`.

## Status

**Current:** Local prior-demand base `aaf7bb610496` uses the final network `577170e6…`; the live scenario API and the map-first planner work together. The model is still uncalibrated. Direct map picks (no ambiguity chooser), navigable search sections, draft/result persistence across Podklady, semantic cache versioning and paired-control reuse implemented. See [planner UX and runtime findings](research/05-planner-ux-and-runtime.md). Integrated acceptance: fresh production build, 99 pipeline and 9 browser tests passed; lead exercised both sides of Velkomoravská/Rooseveltova fork, same-spot reopening and a computed result → Podklady → Back using a real browser and isolated updated runner. User’s API and base unchanged. Faster computation does not validate congestion: see [night diagnostic](research/06-night-sanity-check.md); hourly development count comparison is live under Podklady → Model vs. měření. Next: diagnose flow residuals before calibration; independent travel-time/queue evaluation and closure backtests are still outstanding. Planned: [GEH backtest of the Aug 2024 Velkomoravská full closure](research/08-velkomoravska-2024-geh-plan.md), blocked on a city/ŘSD count request (no open 2024 counts; Invipo open history starts Apr 2026). UI/UX adversarial review done ([summary and fix order](research/07-ui-ux-review.md)): result KPI can show false savings when trips are dropped; paired control lacks the closure run's weights/rerouting (null closures give citywide deltas); no A/B/A+B comparison. Slices 1 (trustworthy result) and 2 (map platform) done (job 633336a2); slices 3–5 next. The user's runner on 8765 still runs pre-slice-1 code and must be restarted to use it. Product feature map from the user (2026-11-21): impact of a closure; interaction with already planned closures; detour proposals; hand-over to Policie ČR (DI); applicant info on hover; road owner in 3 categories (stát/ŘSD, kraj/SSOK, město) coloured and shown on hover. Earlier entries below are chronological.

- 2026-11-21: M3 A archiving Invipo detector history (weekly per controller, resumable); other feeds archived,
  36 tests passing (job c5b13059, with B). B network built, audit 4/4 pass, finishing. C and D running in
  parallel (job 19eafc7e) → both done. C: 13/19 EnCLOD, 122/175 Invipo approaches, 99/112 ŘSD, 2/3 Telraam
  matched; 34/52 controllers on a TLS (13 of the misses have OSM signals that netconvert dropped → B follow-up).
  D: 26 events (C1–C7 2026 confounders, E7d Rooseveltova/Alšova prospective added); corridor rule now skips
  controllers within 1 km of works active > 30 days of the Invipo window → seed C115 Hraniční – I. P. Pavlova;
  DS* detectors now held out too → lock 448b054b (supersedes 3505362a, 8e3aba73), 108 held-out detector ids.
  C rerun: checks 6/7, only invipo_archive_complete fails (28/34 weeks, A still downloading).
  E: `#sit` view + e2e/network.spec.ts pass; screenshot docs/milestone3-network.png. 55 pipeline tests pass.
  A done: all 6 feeds pinned in archive-manifest.json (Invipo 1,821 requests, 19.7 M rows, 2026-04-01…11-20;
  offline rebuild byte-identical). Sensors rerun: 6/6 checks pass incl. invipo_archive_complete 34/34.
  B done (4/4); follow-up running (job 219def58): keep TLS at OSM signals of Invipo controllers (mostly
  pedestrian crossings dropped by tls.discard-simple), classify 8 off-network groups, new audit check.
  README M3 section written. Remaining: B follow-up → rerun sensors → npm test → screenshot → commit.
- 2026-11-21: M5/M5i started. F (demand) and H (simulation + runner + API) running in parallel (job 5f79902f).
  I: "Doprava" view built (src/traffic/: hour slider, click-to-close incl. reverse edge, recompute via /api with
  polling, delay/change colours, KPIs, affected streets, honesty chips); navigation = Doprava | Podklady (milestone
  screens under #mereni, #test-zuzeni, #sit); Vite proxies /api to 127.0.0.1:8765; npm scripts demand, sim:base,
  serve. Contract amended: scenario results carry `paired` per-edge flows. Waiting for base.json + API to add
  e2e/traffic.spec.ts and a screenshot. Existing 4 e2e tests pass.
- 2026-11-21: B TLS follow-up done: --tls.guess-signals.slack 1 + generated controller-signals.nod.xml (OSM signal
  nodes near archived controllers) → 53 TLS programs on 74 junctions, controllers on a TLS 49/52, net 4ba82f99,
  57 tests. 8 off-network groups classified (no import bug). Now running (job edf8a6a1): apply ~150 ignored OSM
  access restrictions (private/no-motor → no passenger; destination listed). After it: rerun sensors, then H must
  rerun the base on the final net (base.json meta.netSha256 must equal the audit net hash).
- 2026-11-21 (session restart): jobs 5f79902f (F, H) and edf8a6a1 (B) survived and kept running; not restarted.
  If a job is lost, resume its saved thread: F 9ad9e280-1f82-4d8f-98af-011dc1705a65, H b555e242-bb80-483c-8ddc-
  014d70861b30, B ed412902-9dfc-4a38-8c53-e3c8915ba4e9 (session files under ~/.pi/agent/subagent-sessions/).
  e2e/traffic.spec.ts written (click busiest 07:00 edge → recompute → KPIs equal runner result → screenshot);
  playwright.config.ts now also starts the runner (npm run serve, port 8765). Runs once H delivers.
- 2026-11-21: B access follow-up done: generated access.osm.xml + access.typ.xml apply OSM vehicle-access tags at
  import (94/94 barred ways bar cars; 88 destination-only ways listed as "jen dopravní obsluha"). **Final M3 net
  577170e6…**; main component 99.05 % (5 groups legitimately cut off behind barred streets); controllers 49/52;
  72 pipeline tests. H's base must be (re)run on net 577170e6 — check base.json meta.netSha256.
  Playwright starts the runner and runs e2e/traffic.spec.ts only when data/work/sim/base/run.json and
  public/data/traffic/base.json exist (otherwise skipped). Current e2e: 4 passed, 1 skipped.

## Log

- 2026-11-21 · Slice 1 (thread 9464e6e7-7f11-49cd-9d04-5848b268b81b): residual null-closure delta came from merged vs per-hour route files (and weights/rerouting only in the closure run); control now identical, Legionářská null closure exactly 0 (was +0,8 voz·h on 2 488 edges); runtime unchanged within noise. Lost-trip warning replaces the voz·h KPI, "Kvalita výpočtu" line, zero-exposure note; Měření defaults to complete windows; Síť separate network/sensor checks with failure state; synthetic wording. CS_API_PORT for vite/Playwright. Screenshot docs/slice1-trustworthy-result.png.
- 2026-11-21 · Slice 2 (thread acc4572f-110c-49b8-be21-fa429082ea8c): src/map/ MapStage + MapModule + one interaction manager; all 5 maps migrated; shared network source; lazy evidence screens; precompressed .br/.gz. Throttled phone: pick-ready 5.4 → 1.9 s, hour switch 290 → ~50 ms, main JS 646 → 368 KB gzip, network.geojson 4 MB → 228 KB transferred; budgets in e2e/perf.spec.ts. Open: English attribution (set by tile metadata), basemap tile-failure notice. Lead integrated check with isolated runner: 102 pytest, 15/15 e2e.

- Hourly count comparison (M4 first slice) shipped at `#porovnani`: 11 two-edge EnCLOD development profiles,
  24 hours, ≥10 complete weekdays; medians/ranges, coverage and MAE. Frozen registry digest checked before reading
  observations. Rebuild with `npm run compare`. Still not a held-out closure score. Screenshot:
  `docs/milestone4-hourly-counts.png`. 101 pipeline and 10 browser tests passed.
- Fixed 06–09 scenario reduction for a stopped edge with SUMO speed but no traveltime. The retained failed run
  (26 closed edges, 4aed3ed24c4d175b) reproduced the missing attribute; an isolated rerun completed with the fix.

- 2026-11-21 · Accepted UI/compute integration (`438ec889`, `40580c65`); captured updated `docs/milestone5-traffic.png`. In-tab only: result, map layer and 13:00 hour survived visiting the network audit and Back; direct map clicks and reopening verified. 99 pipeline / 9 browser checks, including mobile taps at overlapping hit areas.

- 2026-11-21 · Compute benchmark on isolated copies of `aaf7bb610496`, POST→decoded GET: different closure / same 06–09 control, 8.81→7.79 s wall, 16.06→8.78 CPU-s (three paired trials per version); exact-result hit 16.37→5.81 ms (30); midnight boundary cases not faster. Semantic results matched excluding timing/identity/transport fields. User’s existing API not restarted. Reproduce with `pipeline/simulate/benchmark.py`.

- 2026-11-21 · Six reviews completed (job `cbbc5020`); walkthroughs confirmed a real draft-loss bug. Benchmark gate and observed timings saved in research/05. No engine or service changes.

- 2026-11-21 · Planner UX: keyboard street search/segment confirmation, hover inspection, passenger-only picking, mobile sheet, closure/change map with affected-area fit, optional illustrative motion. GET scenario results expose per-hour differences via `delta.flow`; affected list averages the window. Live API and mobile E2E passed; updated `docs/milestone5-traffic.png`. No base rebuild or commit.

- 2026-11-21 · M1 880306b, M2 a90542e committed. Research 01–04 written. M1 now flags the October confounders.
