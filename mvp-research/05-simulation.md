# 05 · Simulation engine readiness — domain brief and gap analysis

Researcher brief, 22 Nov 2026 (Europe/Prague). Scope: the SUMO engine in `closure-simulator/pipeline/` against the MVP design (`design.pen`, frames 99, 02, 04). Research only. The repo was not modified; scratch work is in `/tmp/mvp-research-scratch/simulation/`.
Tags: **V** = verified from a primary source I opened (link given) · **M** = measured or tried locally on an Apple M5 Pro (18 cores, 48 GB), on a copy of base `aaf7bb610496` · **U** = unverified or second-hand. Repo facts cite `file:line` or file names.

---

## 1. Recommendation

1. **Keep the engine. Pin `eclipse-sumo==1.28.0`** (Python 3.12, uv 0.13.6, `duckdb==2.0.1`, all from `pipeline/uv.lock`). 1.28.0 (8 Oct 2026) is still the latest release. 1.29.0 is an open milestone due 3 Dec 2026 with 208 open issues. Do not upgrade before the demo. **V** [PyPI JSON](https://pypi.org/pypi/eclipse-sumo/json), [GitHub milestones](https://github.com/eclipse-sumo/sumo/milestones)
2. **Simulate three day types**, each with its own immutable base: `wd` (ordinary Mon–Fri), `sat`, and `sun` (Sunday and Czech public holidays, reusing `demand/profile.py:ordinary_weekday/easter`). For the demo, build sat/sun demand from the weekday trips with per-hour thin/clone factors measured from the archive (§1B row 1). Then run `simulate base` once per type, about 10 min each, offline.
3. **The unit of computation is a day-run:** `(dayType, background closures active that day with their daily windows, the subject closure)`. Calendar expansion (term, Po–Ne mask, holidays) belongs to the backend. The simulation API takes only day-runs. Days with an identical key share one result, as the design note "Výsledek po dnech" requires.
4. **Always simulate the full day, 0–24 h plus drain**, not `[from−1, to+1]`. Cost is about the same (M: 40 s for 0–24 vs 45 s for 7–18), the hour slider gets every hour, and the cache keys lose the window dimension.
5. **The paired control is the same day type with the background closures only**, not the bare base. Cache it per `(dayType, background set)` and precompute it when a closure is approved. Δ = (background + subject) − background.
6. **Put all closings in one `<rerouter>`, one `<interval>` per activity period, and list every closing active in that interval.** Under `--device.rerouting.mode 8` (already used), SUMO ignores closings from other rerouters, so vehicles can loop. **V** [Rerouter docs](https://sumo.dlr.de/docs/Simulation/Rerouter.html). Pre-routing in `prepare()` must use time-dependent closed weights (one `<interval>` per active period).
7. **Headline KPI "Zdržení navíc" = Δ vehicle-hours over the matched vehicle set**, i.e. vehicles inserted in both legs, joined by tripinfo id. Lost trips (`departOnClosed + noDetour`) and excess teleports are reported separately. D-16 replaces the KPI only when the lost trips' control-run hours are ≥ 10 % of |Δ| ("tolik, že by součet zkreslil"). D-16b uses `exposure` from the control, which already exists.
8. **Congestion classes:** use step breaks at 1.15 / 1.45 / 1.9 on (travel time ÷ free-flow time). For the MVP compute them in the browser from `speed`/`freeSpeed`; the prototype interpolates today (`src/traffic/TrafficMap.tsx:23`). Guard edges shorter than 20 m and cells with fewer than 5 vehicles (show them as "nespolehlivé"). Research 06 shows a 0.20 m edge reading 0.2 km/h. **Change classes:** ±30 / ±350 veh/h on `delta.flow`, computed in the browser.
9. **Detours: the cards come from the Valhalla detour workstream** (`detour-requirements.md`, coordinator notes). The simulation contributes "nejvíce zatížená ulice +N voz/h": snap each Valhalla `detour.coords` polyline to directed SUMO edges (reuse `pipeline/sensors/net.py` snapping with a 30° heading gate) and take the largest positive `delta.flow`. Expose the simulated car detour clusters (route diff, M: 2.4 s) only as a diagnostic, not as cards.
10. **Jobs:** use a worker pool. Demo default: **3 workers**, `ROUTING_THREADS = 4`. Each day-run gets its own progress; the job progress is their mean. **Cancel** (DELETE) kills the process group, so start `sumo` and `duarouter` with `Popen(start_new_session=True)`. The selected day runs first and the other days stream in.
11. **Runtime budget:** ≤ 60 s to the first day's result and ≤ 4 min for a whole term. The Berlin precedent is the same: DLR set a ≤ 4 min interactive SUMO target **V** ([Hilbrich et al. 2025](https://elib.dlr.de/215933/1/2647_Hilbrich_et_al.pdf)). M: one 7–18 day-run takes 31–45 s; with 4 in parallel, 67 s each.
12. **Package content-addressed snapshots** `base-{wd,sat,sun}/`: net, edges.json, gzipped hourly routes, weights, run.json; about 50 MB each with gzipped routes. Add `public/data/{network.geojson, traffic/base-*.json}`. The cache namespace is `artifactsId` (already implemented in `simulate/base.py:load`). Rebuild commands are in §5.
13. **Honesty stays in the engine contract:** `calibrated:false`, cars only (no trucks or buses in the demand), and "modelový odhad" on every result. At 07:00 the model is below the observed range on 10 of 11 counters (research 07), so impacts are likely understated.
14. **Do not build for the demo:** per-scenario re-equilibration (DUA ≈ 13 min), warm-start from saved state (meso-LTM state restore is fixed only in Git main, **V** [#18364](https://github.com/eclipse-sumo/sumo/issues/18364)), simulation of signed detours, or trucks and buses in SUMO.
15. **GEH in Podklady, measured and failing; no calibration sprint.** Add `python -m evaluate geh`, which writes `public/data/geh.json` (§1D). It scores hourly GEH on development counters only: EnCLOD cross-sections, 12–30 Jan 2026, and Invipo approaches, 7–25 Sep 2026, with positions on one lane collapsed. ŘSD sections get a separate daily check. **Measured on `aaf7bb610496`, 06–20 h:** **8.5 % of counter-hours have GEH < 5** (13.1 % after the car-share adjustment) against the 85 % guideline; median GEH 15.3; the model carries 0.27× the counted volume. In the hackathon, fix counter eligibility only (S). A demand-level fit cannot reach the guideline (linear upper bound ≈ 30 %).

---

## 1A. Engine summary (current state, precise)

**Network** (`pipeline/network/`): pinned Overpass OSM extract (`inputs/osm`, hashes in `inputs/network.lock.json`) → `netconvert` 1.28 with the recommended OSM options plus `--osm.turn-lanes`, `--osm.lane-access`, tram joining, TLS guessing (`--tls.guess-signals.slack 1`, `actuated`). Additional inputs:
- forced TLS at Invipo controllers (`controller-signals.nod.xml`);
- OSM access tags turned into SUMO permissions (`access.osm.xml`/`access.typ.xml`, 94/94 barred ways);
- `netdiff` patches, each with a one-line reason.

The digest (`network/build.py:digest`) excludes the netconvert header, and the rebuild is byte-identical. Audit: main component 99.05 %, controllers on a TLS 49/52, micro smoke run with 0 teleports. Outputs: `net.net.xml` (35 MB, **13,177 non-internal edges**) and `network.geojson` (4.15 MB, Douglas–Peucker at 2 m; 228 KB brotli per PLAN). Final net `577170e6…`.

**Demand prior** (`pipeline/demand/`): 24 h average weekday, **car drivers only**.
- Zones: 61 microzones, road gateways (ŘSD 2025 census), village zones.
- Generation: PUMMO 2.37 trips/person × 0.27 car × 0.74 driver (Brno share); SLDB 2021 commuting; gateway cordon = ŘSD AADT × 1.1 (TP 189 weekday factor); through share by road class.
- Distribution: gravity `exp(−β·min)`, β fitted to the PUMMO mean car trip length (≤ 10 km).
- Departure profile: unweighted mean of **41 non-held-out sensors** (EnCLOD + Invipo, ordinary weekdays only, `demand/profile.py`) × return-home share.
- Integer OD by largest remainder; trips carry `fromTaz/toTaz`; seed 42.
- Result: **201,412 trips** (internal 44,346 · inbound 66,812 · outbound 66,828 · through 23,426). Not fitted to counts.

**Base run** (`simulate/base.py`): network snapshot → `duaIterate.py` with Gawron route choice. Settings:
- engine `sumo --mesosim --meso-ltm --meso-junction-control`, seed 42, teleport 300 s;
- 900 s cost aggregation, duarouter `CH` routing (deterministic), maximum 50 iterations;
- stop when the relative standard deviation of mean trip time over 10 iterations is < 1 %.

Run `aaf7bb610496`: 11 iterations, **785.7 s** (step 0 43 s, then ~72 s each), rel. std 0.00081, 201,412 loaded = arrived, **0 teleports**, drained at 24.45 h. Only the last iteration is kept. Outputs:
- `routes/hHH.rou.xml`: final routes split by departure hour, 120 MB;
- `weights.xml.gz`: 15-min edge travel-time dump, 14 MB;
- `edges.json`, `run.json`, and `dua/010/` (172 MB, of which tripinfo is 81 MB);
- `public/data/traffic/base.json`: 2.6 MB; flow veh/h (integer), mean speed km/h or null, freeSpeed and hourly KPIs per edge × 24 h.

**Closure runner** (`simulate/scenario.py`, CACHE_VERSION 3):
- **Request** `{closed:[edge ids], window:[from,to]}`, whole hours. `validate()` refuses unknown or non-passenger edges with Czech messages.
- **Span** `[from−1 h, to+1 h]`, using route files of departure hours `from−1 … to−1`.
- **`prepare()`** sorts every vehicle whose route uses a closed edge:
  - departed before the window opens → its upstream edges become rerouter trigger edges (`closingReroute allow="authority"`, interval = window, compliance 1);
  - departs on a closed edge → dropped (`departOnClosed`);
  - otherwise → detour precomputed by **one multi-threaded `duarouter` call** (base 15-min weights, closed edges at 10⁶ s from the window start). If no detour exists, the vehicle is stranded and not inserted (`noDetour`).

  Only the hour files that changed are rewritten.
- **Paired control:** identical route files, `--weight-files`, `--device.rerouting.mode 8` and seed, with no rerouter. A null closure gives Δ ≡ 0 (`tests/test_simulate.py::test_closing_an_edge_nobody_uses_changes_nothing`). On a miss the control runs concurrently with preparation. It is cached per window as `control-AA-BB.json` (flow, tt, totalH, unfinished, teleports).
- **Progress:** SUMO's step log is read through a **pty**, since a pipe buffers it. Mapped to `0.05 + 0.9 × simulated-time fraction`.
- **Reduce:** hourly `edgeData` gives entered+departed, speed and traveltime; tripinfo gives duration + departDelay, with unfinished trips written.
- **Result** = the base.json shape for the window hours, plus:
  - `delta.vehHours`, `delta.unfinished`;
  - `delta.affected`: top 20 by |mean Δveh/h|, with Δ flow-weighted travel time;
  - `delta.flow`: per edge × hour;
  - `report`: `vehicles, departOnClosed, noDetour, closedEdgeFlow, exposure, teleports{closure,base}, simulationS, runtimeS, timings`.
- **Cache:** namespace = sha256(CACHE_VERSION, `artifactsId` = hashes of net, edges, weights, routes and the sumo/duarouter binaries, MESO args, seed, aggregation, routing threads, warm-up/drain, impassable cost, TOP). Key = sha256(sorted closed edges, window, namespace)[:16]. Results are published atomically; failures are never cached.

**Service** (`simulate/serve.py`): stdlib `ThreadingHTTPServer` on 127.0.0.1:8765 with **one worker thread** and an in-memory job table.
- Identical submissions coalesce.
- `GET` splices status fields into the stored bytes, so it does not re-encode the result.
- There is no cancel, no health endpoint, and no job persistence across restarts (the cache persists).

**Runtime per run:**
- Stored reports, 06–09 window: 7.9–10.8 s for one edge; 27–29 s for 68-edge closures with about 1,200 lost trips.
- Review: a first 17:00 window took 56 s.
- M (this study, idle M5 Pro):
  - 7–18, one edge, control miss: 33.8 s; control hit: 31.0 s (closure leg 26 s);
  - 7–18, Havlíčkova both directions: 45 s (closure leg 39 s, 86 teleports);
  - 0–24: 40.3 s;
  - peak RSS 0.8 GB per sumo process.
- Result JSON: 0.69 MB (3 h), 1.7 MB (11 h), 3.3 MB (24 h).

**Artefacts on disk:** `data/` is 1.2 GB, gitignored.
- `data/work` (1.0 GB): sim 585 M (base 365 M, cache 52 M, runs 168 M), bottleneck 168 M, archive 160 M (Parquet), net 101 M, demand 21 M.
- `data/raw`: 197 M.
- `data/work/sim/base/weights/` (13 M) duplicates the per-namespace split and looks stale.

**What the browser consumes:**
- `network.geojson`, fetched once, shared `roads` source with feature-state;
- `traffic/base.json`; the browser computes ratio = freeSpeed / speed per hour;
- `POST /api/scenario` + polling `GET /api/scenario/<id>` through the Vite proxy;
- the result's `delta.flow` for the change map, `delta` and `report` for KPIs, warnings (lost trips, teleports) and the zero-exposure note.

The UI window is fixed at `[h−1, h+2]` (`src/traffic/TrafficView.tsx:13`).

---

## 1B. Gap analysis against the MVP design

Effort: **S** ≤ ½ day · **M** ½–2 days · **L** > 2 days (one engineer who knows the code).

| # | Design need (frame) | Today | Effort | Minimal approach for the demo | Right approach later |
|---|---|---|---|---|---|
| 1 | Any calendar date, incl. Sat/Sun (99 "Den a hodina") | Weekday only. Profile drops weekends (`profile.py:ordinary_weekday`) | **M** | Day types wd/sat/sun (holiday → sun). **M:** the archive already holds 1,193 Sat and 1,177 Sun sensor-days on the same 41 sensors. Median daily volume vs weekday: **Sat 0.69 (0.39–1.03), Sun 0.63 (0.30–1.53)**. Peaks: Sat 10:00, Sun 16:00, weekday 15:00. Scale weekday trips per departure hour by f(h) = ratio × share_dt(h)/share_wd(h): Sat 0.30 at 06:00 … 1.84 at 00:00 (≈ 139.8k trips), Sun 0.19 … 1.79 (≈ 126.6k). Thin with a seeded RNG, clone (new id, jittered depart) when f > 1. Then `simulate base` per type. Cross-check: TP 189 urban ("M") passenger-car factors give Sat 0.62 and Sun 0.55 of Mon–Fri (**V** via [VŠB copy of the TP 189 tables](https://homel.vsb.cz/~dor028/Vyhodnoceni_pruzkumu_TP189.pdf); TP 189 itself **U**). | Day-type segments in `demand`: fewer commute and school trips at weekends, more shopping and leisure, gateway factors per day type. Add school-holiday and summer variants. Calibrate per day type. |
| 2 | Day mask Po–Ne + daily window, e.g. 7:00–18:00 (D-05) | One window per request, whole hours, same for all closed edges | **S** | Backend expands term × mask × holidays into dates. Each closure in a day-run carries `[from,to]` seconds: same-day window or nonstop 0–24. Reject overnight windows for now. | Minute precision (SUMO uses seconds anyway). Overnight windows split across two days. |
| 3 | Several closures active on one date (99, D-07b "platí i: Velkomoravská", D-13) | Single set, control = plain base | **M** | Day-run = subject + background. One rerouter, intervals = union of activity periods, each interval listing all active closings (mode-8 rule). `prepare()` writes `closed.weights.xml` per interval. Control = background-only run with its own prepare (it can drop or strand trips too). Cache the control by `(dayType, background key)`. | Partial closures (`closingLaneReroute`, reduced speed/capacity), work-zone capacity as a bracketed input (PLAN decision 2). |
| 4 | Results per day; days with an identical active set share them (99) | n/a | **M** | Key = sha256(dayType base `artifactsId`, sorted [(edges, window)] of subject and background). Job = list of distinct day-runs. Selected day first, others stream in. Example D-07: Tylova 3.–28. 5. 2027 with Holická (to 7. 5.) and Velkomoravská (from 10. 5.) gives 5 distinct subject runs + 4 controls. That is about 9 legs × 30–40 s: about 5 min on one worker, about 1.5 min with 4 workers, about 70 s if the controls were precomputed at approval. | Persist jobs (SQLite). Background precompute of approved-calendar day states. Invalidate on approval or withdrawal. |
| 5 | Congestion classes <1.15 · 1.15–1.45 · 1.45–1.9 · ≥1.9 (99 "Implementace mapy", D-02 card "640 voz/h · 31 km/h · zhuštěný") | Interpolated colour on freeSpeed/speed in the browser | **S** | Switch to `step` with the traffic-1…4 tokens. Ship edge `length` in edges.json so the browser can mark edges < 20 m or with < 5 veh/h as unreliable. Show the class per direction in the card from `flow`/`speed`. | Server-side class arrays (uint8) for the base and each day-run. Validate classes against probe travel times once FCD exists (research 01). |
| 6 | Change classes ±30 / ±350 veh/h (99) | `delta.flow` exists; interpolated ramp | **S** | Browser step at ±30/±350 on `delta.flow[i][h]`. Null closures are exactly 0 since CACHE_VERSION 3. | Seed ensemble (5 seeds) for a per-edge noise band. Grey out \|Δ\| within the band. |
| 7 | Numbered detours "Trasa 1 · Osobní vozidla · +0,8 km · +3 min", hover highlight (D-07, D-07c, D-15, P-15 "nejvíce zatížená ulice Švermova +140 voz/h") | Not drawn. Only `noDetour` counted | **M** (sim side) | **Cards and geometry: Valhalla workstream** (`detour-requirements.md`). Sim side: snap each `detour.coords` to directed edges (sample every 10 m, ≤ 10 m, heading ≤ 30°; reuse `sensors/net.py` snap/bearing), then `max(delta.flow)` on those edges for the selected day: hour or window mean, labelled. Trucks/MHD get no simulated flow: hide the row or label it "osobní auta". **Optional diagnostic (M, prototype):** diff of base vs prepared routes, longest common prefix/suffix → detour segment, greedy clustering by length-weighted Jaccard ≥ 0.5. Havlíčkova, 7–18: 5,280 rerouted vehicles → 251 distinct segments → 74 clusters; top 3 carry 1,092 / 767 / 398 vehicles (via Polská–Wolkerova, Krapkova–Hynaisova, Polská–Velkomoravská). 2.4 s on top of a 5 s prepare. Vehicles rerouted inside SUMO (en route when the window opens) need `--vehroute-output` with `replacedOnEdge` (**V** [VehRoutes docs](https://sumo.dlr.de/docs/Simulation/Output/VehRoutes.html)). Restrict the vehroute device to affected vehicles to keep the file small. | Close the loop: simulate the *signed* detour with `routeProbReroute`, or `viaProbReroute` (new in 1.28) with compliance p as a bracketed input (**V** [Rerouter docs](https://sumo.dlr.de/docs/Simulation/Rerouter.html), [ChangeLog 1.28](https://sumo.dlr.de/docs/ChangeLog.html)). Truck demand (ŘSD class TV/NA) and GTFS buses (PLAN M7). D-15 drag editing then re-simulates. |
| 8 | Warning: trips that could not run (D-16 "278 cest nezačalo – součet času nelze vykládat jako úsporu") | Prototype warns whenever lost > 0 or extra teleports (`TrafficView.tsx:20–31`); KPI is the all-vehicle sum and biased negative | **S** | Δ over the matched set (tripinfo ids in both legs). `lostVehH` = control-run hours of dropped and stranded vehicles. Replace the KPI with D-16 when `lostVehH ≥ 0.1·\|Δ\|` or excess teleports ≥ 1 % of exposed vehicles. Always return the counts. | Keep the vehicles in the simulation: allow access traffic on the closed section ("dopravní obsluha") for trips that start or end there, and let no-detour vehicles wait (`until`) instead of being deleted. Counted, never silently lost. |
| 9 | Zero exposure (D-16b "V tomto okně model neukazuje žádný provoz na uzavřených úsecích.") | `report.exposure` from the paired control; UI flag exists | **S** | Keep. Compute exposure from the background control, restricted to the subject's window hours. | The same, per day. |
| 10 | Progress with elapsed time + "Zrušit" always reachable (99 step 5, D-06 "0:24") | Progress 0–1 per job; no cancel; one worker | **S–M** | `DELETE /jobs/{id}` → `os.killpg`; `duarouter` via `Popen` too. Remove scratch. Job progress = mean over day-runs. Elapsed time on the client. Pool of 3–4 workers. | Persisted job table, queue position/ETA, per-user caps. |
| 11 | Hour slider over the result day (D-07, D-07b) | Result covers window hours only; outside, the base is shown | **S** | Comes free with full-day day-runs (rec. 4). Outside the subject's window the map shows the day state, including background closures. | — |
| 12 | Default map for a chosen date shows the day state with approved closures (99: "Datum určuje, které ostatní uzavírky jsou aktivní, a tedy výsledek dne") | Always the weekday base | **M** | Day state = the control day-run for `(dayType, approved set active that date)`. If none is active, use the static `base-<dayType>.json`. Precompute when a closure is approved. | — |
| 13 | GEH evaluation of the base in Podklady (coordinator request; design 99 "Stav modelu … jen v záložce Podklady") | `compare_counts.py` → `count-comparison.json`: 11 EnCLOD sites, median/range, no GEH | **M** | §1D: `python -m evaluate geh` → `geh.json`, development counters only, 06–20 headline, raw + car-adjusted, map bands. Fix the Kafkova and Aksamitova eligibility first (**S**). Measured: 8.5 % / 13.1 % GEH < 5 | Held-out score once, after freezing; screenlines when counters allow; per day type; E1/2024 Δ backtests (research 04/08) |

---

## 1C. What to package for a runtime service

**Per day type: an immutable snapshot `base-<dt>/`.** These are exactly the files `simulate/base.py:load` hashes:
- `net.net.xml` (35 MB, gz 5.3 MB);
- `edges.json` (436 KB);
- `routes/vtypes.xml` + `routes/hHH.rou.xml` (120 MB, gz ≈ 15 MB; M 8:1). `prepare()` must then open them with `gzip.open` (an S change);
- `weights.xml.gz` (14 MB);
- `run.json`.

That is about 170 MB raw, or about 35–50 MB with routes gzipped. The browser needs `public/data/network.geojson` (+ `.br/.gz`) and `traffic/base-<dt>.json`.

**Engine:** the `eclipse-sumo==1.28.0` wheel (176 MB installed). It bundles its dylibs, so no Homebrew is needed (M: `otool -L`). The macOS wheel is `macosx_15_0_arm64` and Linux has manylinux x86_64/aarch64 wheels (**V** PyPI). The pty progress reader needs macOS/Linux; Windows is unsupported.

**Rebuild chain**, offline from pinned inputs plus the archive Parquet (the archive itself is gitignored):
`network --offline` → `sensors` → `registry` → `demand --offline` → `[daytype scaling]` → `simulate base` per day type (about 13 min weekday, less for weekends). Fresh machine without `data/`: `archive` re-downloads (Invipo 1,821 requests). Distribute a **snapshot tarball instead** (≈ 150 MB for three day types). Name it by `artifactsId` and check it on load.

**Cache layout:** `cache/<namespace>/`, where namespace = sha256(CACHE_VERSION, artifactsId, engine settings), already implemented.
- Under it: `weights/hHH.xml` (split once), `control-<bgkey>.json`, `<runkey>.json`.
- Publish atomically and never cache failures (already so).
- Add LRU by size: about 3.3 MB per full-day result JSON, about 140 KB with gzip (research 05 ratio).
- Changing the network, demand, SUMO binary or CACHE_VERSION invalidates everything automatically. Bump CACHE_VERSION when the day-run semantics land (full-day spans, background controls and the matched-set KPI all change results).

**Storing closures:** keep SUMO edge ids **plus** `netSha256` and the OSM way ids (`origId` / id prefix). A network rebuild can split edges (`#0/#1`), and stored closures must be remappable.

---

## 1D. GEH evaluation

**Purpose.** This is base-fit evidence for the "Podklady" screen. It gates the model and does not validate closure effects; research 04 makes the held-out Δ-response the primary score. Show it only in Podklady (design 99: "Stav modelu … jen v záložce Podklady"). Main screens keep "modelový odhad".

### Which counters and hours are usable

| Source | Matched | Unit and direction | Reference period (observed) | Use in MVP |
|---|---|---|---|---|
| EnCLOD profiles (`sensors.json` source `enclod`) | 13 (12 two-edge, 1 one-edge); 1 held out (Fugnerova) | **Cross-section**: VJEZD + \|VYJEZD\| summed over both matched edges. Direction is not mapped (`headingErrorDeg null`). Only totals reconcile (research 01). | Ordinary weekdays 12–30 Jan 2026 (feed frozen since 18 May 2026). Complete hours only (4 quarters). ≥ 10 days per hour. Exactly `compare_counts.py` | 11 two-edge sites (as in `count-comparison.json`). The one-edge site is excluded (direction unknown). |
| Invipo approaches (`invipo:<item>:<group>`) | 120 of 172 | **Directional**: one approach edge into the junction. Sum over lanes. **Collapse positions along one lane** (CROSS names `D<V\|S><group><position><lane>`; positions count the same vehicles, `sensors/invipo.py:4–6`) by taking the per-hour max over the lane's live positions. Missing 10-min records count as zero only on a live detector-day (≥ 60 of 84 records 06–20). | Ordinary weekdays **7–25 Sep 2026** (school term, before E7a/b/d, after E6 and C4/C5). ≥ 10 days | 25 approaches under the strict rule (below). 66 if pre-event data of sensors attached to prospective/sealed events are allowed (open question 7). |
| ŘSD 2025 census sections | 99 (2 edges each) | Annual average daily, both directions, cars (O) × 1.1 weekday factor | 2025 count season | **Daily check only**, no hourly GEH. 19 sections feed the gateway demand, so they are in-sample; report them separately. |
| Telraam | 2 | Cross-section | from 22/30 Oct 2025 | Exclude: undercounts 35–45 % (research 01), CC BY-NC |

**Exclusion rules,** applied before reading any value:
- every id in `events.json:heldOutSensors` (108 ids: 107 Invipo detectors and 1 EnCLOD). These are reserved for one frozen held-out score; computing them now spends the holdout;
- under the strict rule, every sensor attached to a `sealed`, `prospective` or `heldout` event;
- every sensor attached to any non-excluded event active in the reference window (here C1 Pražská, 17 May – 30 Nov 2026).
- An approach is dropped if any member detector is excluded.
- Verify the holdout digest first, as `compare_counts.build` does.

**Hours:** all 24, but the headline is **06–20 h**. At night most counter-hours are under 100 veh/h, and GEH is lenient there (night all-hours < 5: 53 % vs 3.5 % daytime high-flow).

**Independence caveat.** The demand departure profile was built from the same non-held-out EnCLOD and Invipo sensors, as shape only; the ŘSD gateway sections set the cordon levels. So this is **development fit**: in-sample for the hourly shape and at the gateways, out-of-sample for the levels at interior counters.

### Observed reference vs base model
- Observed value = **median over complete ordinary weekdays** in the window. Keep min–max and n days.
- Model value = base `flow[edge][h]` (entered + departed), summed over the counter's edges.
- The base is a car-driver weekday prior (no vans or HGV), while the counters count all vehicles. Report **raw** and **car-adjusted** results: observed × 0.85 = median O/SV over the 99 matched ŘSD sections (M).
- Headline: car-adjusted, with raw always shown beside it.
- **Weekend day types**, once `base-sat/sun` exist: same counters; observed median of Saturdays (or Sundays and holidays). Widen the windows to get ≥ 6 days: EnCLOD 10 Jan – 28 Feb 2026; Invipo 5 Sep – 4 Oct 2026, minus the sensors of E7b from 29 Sep. Note these are in-sample for shape too (§1B row 1).

### Computation
- GEH = √(2(M−C)²/(M+C)), with GEH = 0 when M = C = 0. Compute per counter × hour.
- Report per scope (EnCLOD / Invipo / all) × hour set (06–20, all 24, 07–08, 16–17) × (raw / car-adjusted):
  - n, number of counters;
  - **share < 5** vs the 85 % guideline (TAG M3.1, Czech contract practice, research 04);
  - share < 10;
  - median GEH;
  - **split C ≥ 100 vs C < 100 veh/h**;
  - volume ratio ΣM/ΣC.
- Per counter: daytime median GEH → band `lt5` / `5to10` / `ge10` for the map.
- **ŘSD daily:** model/observed ratio and the share within ±15 %, split gateway (in-sample) vs interior.
- **Screenlines** (Morava bridges, rail line; ≥ 5 links each, within 5 %): only if ≥ 5 directional counters cross a line. Today they don't (Invipo approaches are junction arms). Report "nelze – málo sčítačů" rather than inventing one.

### Measured now (M, `aaf7bb610496`, scripts `/tmp/mvp-research-scratch/simulation/scripts/geh*.py`)

| Scope (strict rule) | Counters / counter-hours | GEH < 5 raw · car-adj | < 10 raw | Median raw · car-adj | ≥ 100 veh/h: < 5 raw | ΣM/ΣC raw |
|---|---|---|---|---|---|---|
| **All, 06–20 h** | 36 / 503 | **8.5 % · 13.1 %** | 27.0 % | 15.3 · 13.3 | 3.5 % (n 399) | **0.27** |
| All, 24 h | 36 / 808 | 25.7 % · 30.4 % | 47.2 % | 10.8 · 9.2 | 5.2 % (n 464); < 100: 53.5 % | 0.27 |
| All, 07–08 | 36 | 5.6 % · 5.6 % | 22.2 % | 18.2 · 15.5 | 3.4 % | 0.24 |
| All, 16–17 | 36 | 5.6 % · 13.9 % | 25.0 % | 16.0 · 14.5 | 3.2 % | 0.27 |
| EnCLOD, 06–20 | 11 / 153 | 14.4 % · 26.1 % | 54.2 % | 9.5 · 7.5 | 14.1 % | 0.39 |
| Invipo, 06–20 | 25 / 350 | 6.0 % · 7.4 % | 15.1 % | 17.4 · 14.8 | 0.0 % | 0.22 |
| Wide rule (77 counters), 06–20 | 77 / 1,077 | 8.8 % · 16.2 % | 28.4 % | 15.6 · 13.6 | 6.3 % | 0.28 |

- **Per counter:** only 3 of 36 have a daytime median GEH < 5.
- **ŘSD daily, cars, model/observed median:**
  - gateways (in-sample) 1.01–1.09;
  - interior motorways 0.93 (7);
  - class I 0.67 (21);
  - **class II/III 0.52 (52)**.
  - 22.5 % of interior sections are within ±15 %.
- **Fails the 85 % guideline by a wide margin, as expected.** The model loads the cordon correctly but underloads interior arterials. Example: road 635 (Foerstrova area, section 7-5381), model 3,435 vs 27,986 cars/day. Invipo arms there are similar, e.g. Foerstrova SZ 873 vs 16,984 veh/day.
- Motorways (D35/D46/D55) carry **49 %** of modelled vehicle-km (M).
- Observed Invipo levels are plausible after collapsing positions: Foerstrova arms at about 17k/day/direction vs ŘSD road 635 at about 15.7k per direction (M). The gap is in the model, not in double-counting.

**Evaluation-hygiene findings (S, fix before publishing):** 5 of 11 EnCLOD sites have ≈ 0 model flow.
- **Kafkova levá/pravá:** matched to unnamed parallel edges (0 and 30 veh/day). The named Kafkova carriageway 10 m away carries 5.5k and 2.6k: a tie-break bug in `sensors/enclod.py`. Prefer the named, higher-priority edge at equal distance.
- **Aksamitova/Vídeňská:** on an edge outside the main component (`in_main_component=false`); exclude with a reason.
- **Peškova and Fischerova:** minor streets that get no trips from the 61 microzones. Keep them and report honestly; this is a zone-granularity limit.

### What calibration would help within the hackathon
- **Upper bound (M):** decompose counter flows by trip kind from the final DUA routes, then grid-fit linear factors per kind. This ignores congestion feedback, so it is optimistic.
  - Best GEH < 5 (06–20, car-adjusted, 72 counters without the 5 zero sites) rises from 17.7 % to **30.4 %**, at internal ×2, inbound ×1.5, outbound ×1, through ×0.5.
  - A uniform ×1.5 reaches 27.7 %; ×2 falls back to 19.5 %.
- **So no demand-level calibration reaches 85 %.** The error is spatial: interior demand and loading are missing, and route choice favours the motorway ring.
- **Recommendation for the hackathon:**
  1. Do the eligibility fixes above (S).
  2. Optionally run **one regularised internal-demand factor** (trip rate × car-driver share), fitted on the **interior ŘSD daily sections**, never on held-out sensors. That is ≈ 5–6 DUA runs at ~13 min, 4 in parallel: **M**, expected to reach ≤ 30 %.
  3. Publish the failing numbers as they are.
- **Right approach later:** PLAN decision 2. First capacity (meso TLS penalties per road class, fitted to Invipo discharge), then 8–15 regularised demand factors (Optuna), plus van/HGV demand and finer zones. Score the held-out set once, after freezing.

### Output for "Podklady" (`public/data/geh.json`)
```json
{ "meta": { "runId": "aaf7bb610496", "netSha256": "577170e6…", "holdoutSha256": "448b054b…", "dayType": "wd",
            "role": "development", "carShare": { "value": 0.85, "source": "ŘSD 2025 median O/SV, 99 sections" },
            "reference": { "enclod": { "from": "2026-01-12", "to": "2026-01-30", "minDays": 10 },
                           "invipo": { "from": "2026-09-07", "to": "2026-09-25", "minDays": 10 } },
            "guideline": { "lt5Pct": 85 }, "command": "uv run --directory pipeline python -m evaluate geh" },
  "summary": [ { "scope": "all|enclod|invipo", "hours": "06-20|0-24|07|16", "adjust": "raw|car",
                 "n": 503, "counters": 36, "lt5Pct": 8.5, "lt10Pct": 27.0, "medianGeh": 15.3,
                 "highFlow": { "n": 399, "lt5Pct": 3.5 }, "lowFlow": { "n": 104, "lt5Pct": 27.9 },
                 "volumeRatio": 0.27, "pass": false } ],
  "rsdDaily": { "gateway": { "n": 19, "medianRatio": 1.03 }, "interior": { "n": 80, "medianRatio": 0.6, "within15Pct": 22.5 } },
  "screenlines": { "status": "insufficient", "reason": "méně než 5 směrových sčítačů na linii" },
  "counters": [ { "id": "invipo:…:VA", "source": "invipo", "kind": "approach|cross-section|section", "name": "…",
                  "lon": 17.2, "lat": 49.6, "edges": ["…"], "status": "scored|excluded", "reason": null,
                  "band": "lt5|5to10|ge10", "daytimeMedianGeh": 14.8,
                  "hours": [ { "h": 7, "model": 83, "observed": { "median": 295, "min": 240, "max": 330, "days": 14 },
                               "geh": 15.4, "gehCar": 12.9 } ] } ] }
```
- **Map:** counters as markers coloured by `band`, with a colour-blind-safe 3-class scale (e.g. Okabe–Ito blue / orange / vermillion, never the brand red) and the number on the marker. Excluded counters are grey with their reason.
- **Panel:** one summary line, e.g. "GEH < 5: 13 % hodin (cíl 85 %) · vývojové sčítače · nekalibrováno", plus a per-counter hourly table as the text alternative.

### Command, tests, effort
- **Command:**
  - `uv run --directory pipeline python -m evaluate geh [--day-type wd]` writes `public/data/geh.json`.
  - Root alias: `vp run sim:evaluate`.
  - Refuse to run when `base.json.meta.netSha256` differs from the audit's, or the holdout digest differs (reuse `compare_counts` checks).
  - Reuse `compare_counts.build` for EnCLOD.
- **Tests** (pytest, small fixtures):
  - GEH hand cases: (0,0)→0, (100,100)→0, (150,100)→4.472, (0,50)→10;
  - held-out and excluded-event ids are never read (mirror `test_held_out_sensors_never_reach_the_profile`);
  - DVE21/DVE31/DVE41 collapse to one lane, while DVB 1/DVB 2 stay two lanes;
  - a dead detector-day is dropped and not counted as zero; a missing hour on a live day is zero;
  - a counter on an edge outside the main component is excluded with a reason;
  - output contract and a byte-identical rerun.
- **Effort:**
  - evaluation module + JSON + tests: **M** (≈ 1 day);
  - Podklady map/panel: **M** (UI owner);
  - day-type GEH once the bases exist: **S**;
  - eligibility fixes: **S**;
  - one-factor demand experiment: **M**.

### Optional closure backtest
- **E1 Velkomoravská 1+1, 3 Nov – 7 Dec 2025 (development event):**
  - Data: EnCLOD 17. listopadu JIH/Sever, Šmeralova IN and other inner sites (11 sensors attached); Telraam 17. listopadu from 22/30 Oct 2025 (short baseline); **no Invipo** (open history starts 1 Apr 2026).
  - Baseline is confounded: Pasteurova detour in October and four other works (research 04 §4). Observed Δ at 17. listopadu ≈ +13–15 %, against an MDE of ≈ 9–12 % at 07–08.
  - Engine gap: 1+1 contraflow and closed Zora ramps are **partial closures**. The runner only closes whole edges, so it needs `closingLaneReroute` or capacity/speed reduction (§1B row 3, "later").
  - Score per research 04 Tier 2: Δ vs the no-change baseline, sign, and z.
  - **Effort L** (≈ 2–3 days). Low evidential value, because tuning is allowed on E1.
- **Aug 2024 full closure (research 08):** the best test, but **blocked**. No open counts exist for Aug 2024 (EnCLOD from Oct 2025, Invipo from Apr 2026), so it needs the city/ŘSD data request G0 (weeks).
- **Recommendation:** no backtest in the MVP. Show the E1 observed replay ("Měření 2025") as it is.

---

## 2. Alternatives considered

| Option | Verdict | Why | Evidence |
|---|---|---|---|
| SUMO 1.29.0 / nightly for state save/restore (warm start at the window) | **Later** | Milestone due 3 Dec 2026, 208 open. meso-LTM state restore (#18364) and the meso `loadState` crash (#18389) are fixed only in main. A 1 h meso warm-up is cheap anyway. | **V** [ChangeLog Git Main](https://github.com/eclipse-sumo/sumo/blob/main/docs/web/docs/ChangeLog.md), [#18364](https://github.com/eclipse-sumo/sumo/issues/18364) closed 21 Oct 2026 |
| Window-only spans `[from−1,to+1]` (today) | Replace with full day | Same wall time (M 45 s vs 40 s); the slider needs all hours; window keys multiply the cache | **M** |
| Re-run DUA per scenario ("familiar drivers") | Later, overnight only | ≈ 13 min per run (785.7 s base) | **M**/run.json |
| Static assignment (AequilibraE) for multi-day | No (MVP) | No queues or spillback; a second model to explain | research 03 |
| SUMO micro for the closure leg | No | ≈ 24× slower than meso on a comparable grid | research 03 (M) |
| UNsim (differentiable LTM) | Later challenger | "Early development stage", no signals | research 03 (V) |
| Weekend demand from TP 189 day factors | Cross-check only | Generic national factors; local archive gives Sat 0.69 / Sun 0.63 vs TP 189 "M" 0.62 / 0.55 | **M**, **V** (VŠB copy) |
| Weekend demand from a separate weekend survey model | Later | No open weekend OD data for Olomouc (PUMMO survey is working days) | research 01 |
| Detour cards from SUMO route clustering | No (diagnostic only) | User decided Valhalla per category (car/truck/bus); SUMO has cars only | `detour-requirements.md`, **M** prototype |
| Detours from edgeData Δ (connected components of +Δ edges) | No | Mixes detours with secondary rerouting and noise; no vehicle-path continuity | **M** (2,500–3,700 edges with non-zero Δ per run) |
| `vehroute-output` for all vehicles + `routecompare.py` | No | 158k vehicles per 7–18 run → large files; routecompare does matching, not clustering | **V** [VehRoutes](https://sumo.dlr.de/docs/Simulation/Output/VehRoutes.html), wheel tools (M) |
| Celery/Redis/Ray job system | No | 3–4 local workers; a stdlib queue + thread pool suffices | research 03 |
| `--output.format parquet` for edgeData/tripinfo | Optional | Available in the 1.28 wheel (M: `sumo --help`). Reduction is only 0.2–2 s of a 30–45 s run | **M** |

---

## 3. Open questions for the user

1. **Day types:** only wd / sat / sun (holidays = sun)? Fridays and school holidays differ (TP 189 Friday ≈ 1.0–1.2× weekday average). *Default:* 3 day types.
2. **Which other closures are "active" in a day-run:** only **Schváleno**, or also **Čeká na posouzení**? *Default:* approved only; pending ones show as conflicts (D-13) but are not simulated.
3. **Access traffic on a closed section** ("mimo dopravní obsluhu"): should trips that start or end on it still run? *Default for the demo:* no, keep today's semantics and report them in D-16. *Later:* yes.
4. **D-16 threshold:** replace the KPI when lost trips' hours are ≥ 10 % of |Δ| (or extra teleports ≥ 1 % of exposed vehicles)? *Default:* yes.
5. **Overnight daily windows** (e.g. 22:00–5:00): allowed? *Default:* not in the MVP (same-day windows or "nepřetržitě").
6. **Demo hardware:** which laptop? *Default:* an M-series with ≥ 10 cores and ≥ 16 GB → 3 workers × 4 routing threads. On this M5 Pro, 4 workers.
7. **Base-GEH sample:** may the pre-event September data of sensors attached to *prospective/sealed* events count, giving 66 Invipo approaches instead of 25? It reads no event-period data, but widens what analysts see. *Default:* strict (25). Results barely differ: 8.5 % vs 8.8 % raw.
8. **GEH headline:** car-adjusted (observed × 0.85) or raw all-vehicle? *Default:* car-adjusted, with raw always beside it.
9. **Calibration in the hackathon:** spend about half a day on one internal-demand factor (expected ≤ 30 % GEH < 5), or publish as-is? *Default:* publish as-is after the S eligibility fixes.

---

## 4. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Uncalibrated demand: AM peak about ⅓ below counts (17. listopadu JIH 551 vs 901.5 veh/h); impacts understated | "modelový odhad" label; model status in Podklady; GEH work (coordinator notes) before any claim |
| Weekend scaling is crude (uniform OD scaling per hour; commute/leisure mix and through traffic wrong) | State it in Podklady; keep the per-day-type factor table in `run.json`; replace with segment-based day types later |
| meso-LTM unvalidated at city scale; new in 1.28.0 | Keep the paired-difference design (errors partly cancel); planned GEH/backtest |
| Multi-day terms explode the run count (terms × background changes) | Dedupe by key; precompute controls at approval; selected day first; cap distinct day-runs per job (e.g. 12) and show "počítá se" for the rest |
| Many closures → gridlock/teleports, D-16 everywhere | Report teleports per leg; matched-set KPI; time-to-teleport 300 s unchanged; inspect cases with `--queue-output` (1.28) |
| 1.28 edgeData counts vehicles that **teleport across** an edge as entered/left (#18524, fixed in main) | Small with few teleports; show the teleport count; re-check on 1.29 |
| CPU/RAM contention with parallel jobs (0.8 GB per sumo, 2 per job) | Pool of 3–4; `ROUTING_THREADS = cpu // workers`; M: N=8 → 86 s each, still 4× sequential throughput |
| Teleports at window opening (vehicles already committed to the closed edge) | M: 86 teleports for 7–18 vs 0 for 0–24 on the same closure; report separately; later pre-route vehicles departing ≤ 1 h before the window if they reach the closure after it opens |
| Edge ids change on a network rebuild | Store `netSha256` + OSM way ids with each closure; refuse mismatched results (UI already checks `runId`) |
| Mismatch between Valhalla detour geometry and SUMO edges | Directed snapping with a heading gate; report unmatched length; "+N voz/h" only when ≥ 80 % of the detour length matched |
| GEH read as "model validated" or "model useless for closures" | Podklady only; label "vývojové sčítače, nekalibrováno"; state that GEH tests base levels, not closure Δ (research 04) |
| Holdout spent by accident (computing GEH on `heldOutSensors`) | Exclusion applied before the query; test that held-out ids are never read; digest check |

---

## 5. Expert context pack — Simulation engineer

```text
ROLE: own closure-simulator/pipeline/simulate (+ demand day types). Python via uv. No repo-wide refactors.
PINS: eclipse-sumo==1.28.0 (latest; 1.29 due 2026-12-03 — do not upgrade before demo), Python 3.12,
      uv 0.13.6, duckdb 2.0.1, pytest 9.2.0 (all in pipeline/uv.lock). Tests: 102 pytest must stay green.

COMMANDS (from closure-simulator/; packages need --directory, not --project)
  uv run --directory pipeline python -m network --offline        # net 577170e6…, audit
  uv run --directory pipeline python -m demand --offline         # data/work/demand/{trips,taz}.xml (weekday)
  uv run --directory pipeline python -m simulate base            # DUA ≈ 13 min -> data/work/sim/base/, public/data/traffic/base.json
  uv run --directory pipeline python -m simulate run --closed E1,E2 --window 7 18
  uv run --directory pipeline python -m simulate serve --base-dir /tmp/base --cache-dir /tmp/cache --port 8791
  uv run --directory pipeline pytest -q tests/test_simulate.py
  npm run serve / npm run dev (Vite proxies /api -> 127.0.0.1:${CS_API_PORT:-8765})
  Benchmark gate: pipeline/simulate/benchmark.py on COPIES (never touch the user's runner on 8765).
  Isolated experiments: copy base/{routes/,net.net.xml,edges.json,weights.xml.gz,run.json} to /tmp;
  PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=pipeline pipeline/.venv/bin/python script.py;
  call scenario.run(base_mod.load(copy), closed, window, cache=/tmp/c, work=/tmp/w).
  Import simulate BEFORE sumolib (simulate/__init__ puts SUMO tools on sys.path).

ENGINE FACTS (current)
  MESO = --mesosim --meso-ltm true --meso-junction-control --seed 42 --time-to-teleport 300
  Base: duaIterate.py Gawron, -a 900, CH routing, ≤50 it, stop rel.std<1% over 10 it. aaf7bb610496:
        201,412 trips, 11 it, 785.7 s, 0 teleports, drained 24.45 h. 13,177 edges.
  Base files: routes/hHH.rou.xml (by departure hour; SUMO insertion differs merged vs split -> always keep the
        split), weights.xml.gz (15-min traveltime dump), edges.json (ids in network.geojson order), run.json.
  Runner: prepare() pre-routes window departures with ONE duarouter (closed edges traveltime 1e6 from window
        start); en-route vehicles hit closingReroute allow="authority" on trigger edges; departOnClosed/noDetour
        are NOT inserted. Control = same files + --weight-files + --device.rerouting.mode 8, no rerouter
        => null closure gives exactly 0. Progress from step log via pty (pipe buffers it).
  Cache: namespace sha256(CACHE_VERSION=3, artifactsId, MESO, seed, …); key sha256(sorted edges, window, ns)[:16];
        control-AA-BB.json per window. Atomic publish; failures never cached. BUMP CACHE_VERSION on semantic change.
  Timings (M5 Pro, M): 06–09 ≈ 8–11 s; 7–18 ≈ 31–45 s; 0–24 ≈ 40 s; 4 parallel jobs ≈ 67 s each, 8 ≈ 86 s.
        ~0.8 GB RSS per sumo. Result JSON 0.7 MB (3 h) / 1.7 MB (11 h) / 3.3 MB (24 h).

TARGET MODEL (MVP)
  day types: wd (ordinary Mon–Fri), sat, sun (+ Czech public holidays; reuse demand/profile.py easter/holidays).
  base-<dt>/ snapshot each; namespace per snapshot. Weekend demand (demo): scale weekday trips per departure hour
    f(h) = R_dt * share_dt(h) / share_wd(h), R_sat=0.69, R_sun=0.63 (archive median, 41 non-held-out sensors);
    thin with seeded RNG, clone (new id "<id>c<k>", depart jitter within the hour) when f>1; then simulate base.
    Measured shares (%/h, 0..23):
     wd : .47 .36 .34 .38 .73 2.57 4.62 6.50 6.46 6.29 6.17 6.29 6.36 6.55 7.28 8.04 7.52 6.56 5.53 4.06 2.84 1.91 1.35 .82
     sat: 1.25 .94 .79 .70 .80 1.38 1.98 3.14 5.09 6.63 7.25 7.17 6.83 6.76 6.95 6.54 6.48 6.95 6.32 5.19 4.01 2.97 2.28 1.61
     sun: 1.34 .92 .77 .59 .56 .97 1.37 2.27 3.90 5.40 6.39 7.02 7.34 7.23 7.57 7.62 8.07 7.91 7.46 5.84 4.26 2.69 1.54 .97
    Recompute with profile.archive_rows() + day-type filter; never include events.json heldOutSensors.
  day-run = (dayType, background=[(edges, [fromS,toS])…], subject=(edges,[fromS,toS])). Simulate 0–24 h + drain.
    Control = background only (cache by dayType+background key; precompute on approval).
    Δ = run(background+subject) − run(background). Backend expands calendar (term × Po–Ne mask × holidays).
  ONE <rerouter> holding all closings; one <interval> per distinct activity period listing ALL closings active
    then (mode 8 ignores other rerouters' closings -> endless loops). closed.weights.xml with matching intervals.
  KPI "Zdržení navíc" = Σ(duration+departDelay) over vehicles inserted in BOTH legs (join tripinfo by id).
    report: lost = departOnClosed+noDetour, lostVehH (control hours of lost vehicles), teleports per leg,
    exposure (control veh/h on subject edges, subject window hours). D-16 if lostVehH ≥ 0.1·|Δ| or extra
    teleports ≥ 1% of exposed vehicles. D-16b if exposure all zero.
  Congestion class (design 99): tt/free_tt step 1.15/1.45/1.9 (4 classes). Guard: edge length < 20 m or
    < 5 veh in the hour -> "nespolehlivé". Change classes ±30/±350 veh/h on delta.flow.
  Detours: cards = Valhalla service (detour-requirements.md). Sim adds "+N voz/h": snap detour.coords to directed
    edges (10 m, heading ≤30°, reuse sensors/net.py), max positive delta.flow; label as cars.
    Diagnostic clusters: route diff (common prefix/suffix) of base vs prepared routes, Jaccard≥0.5 by length.
  Jobs: pool 3–4 workers, ROUTING_THREADS = cpu//workers; Popen(start_new_session=True) for sumo+duarouter;
    DELETE -> os.killpg + rm scratch; progress = mean over day-runs; selected day first.

PITFALLS / RECENT CHANGES
  - 1.28.0 cannot restore meso-ltm state (#18364, fixed only in Git main/1.29) -> no save/load-state warm starts.
  - 1.28.0 meso loadState crash via TraCI (#18389) -> do not use TraCI loadState.
  - 1.28.0 edgeData counts vehicles teleporting across an edge as entered/left (#18524, fixed in main).
  - Rerouter with allow/disallow needs --device.rerouting.mode 8 (or --ignore-route-errors; mode 8 preferred).
    With mode 8 only the current rerouter's closings count -> single rerouter for all closings.
  - closingReroute 'until' was broken 1.26–1.27, fixed in 1.28 (#18322). viaProbReroute is new in 1.28 (#18316).
  - meso uses internal links by default since 1.28 (#18131): slightly slower, better lengths.
  - duarouter threads are non-deterministic for A*; base uses CH (deterministic). Keep --seed 42 everywhere.
  - Short edges (0.20 m Komenského 1041226999) give absurd speeds; never colour them as congestion evidence.
  - Window opening with en-route vehicles produces teleports (M: 86 for 7–18 vs 0 for 0–24 on Havlíčkova).
  - Closing a 0.2 m junction edge stranded 895 trips (M): check closures snap to real sections (UI segments).
  - Trips with fromTaz/toTaz: duaIterate gets --districts taz.xml; keep it, or TAZ routing is lost.
  - The demand has NO trucks/buses; never show simulated flows for truck/bus detours.
  - ET.parse loads whole route files; for gzipped snapshots use gzip.open. Keep per-hour files.
  - Never write into the user's data/work/sim/cache or restart their runner; use --base-dir/--cache-dir copies.
  - eclipse-sumo macOS wheel = macosx_15_0_arm64, self-contained dylibs; pty progress needs macOS/Linux.

GEH (Podklady; development counters only)
  GEH=sqrt(2(M-C)^2/(M+C)), 0 if M=C=0. Headline 06–20 h; report <5 vs 85 %, <10, median, C>=100 vs <100, ΣM/ΣC,
    raw and car-adjusted (observed × 0.85 = ŘSD median O/SV). Never score heldOutSensors (108 ids) or sealed/
    prospective/heldout-event sensors; drop sensors of events active in the window; check the holdout digest.
  EnCLOD: 11 two-edge cross-sections, weekdays 12–30 Jan 2026, complete hours, >=10 days (compare_counts.build).
  Invipo: approaches, weekdays 7–25 Sep 2026; collapse lane positions (D<V|S><grp><pos><lane>: max over pos),
    live detector-day = >=60 of 84 records 06–20, missing record on a live day = 0; >=10 days.
  ŘSD: daily cars O×1.1 vs model both edges; gateways in-sample. Telraam excluded.
  Measured aaf7bb610496 (06–20): 8.5 % <5 raw / 13.1 % car-adj, median 15.3, ΣM/ΣC 0.27; interior ŘSD II/III 0.52.
  Eligibility bugs: Kafkova L/R matched to unnamed parallel edges; Aksamitova edge outside main component.
  Linear per-kind level fit tops out ≈30 % <5 -> do not chase 85 % in the hackathon.
  Output public/data/geh.json {meta, summary[], rsdDaily, screenlines, counters[{band, hours[]}]}; cmd
    uv run --directory pipeline python -m evaluate geh [--day-type wd]  (vp run sim:evaluate).

DOCS
  Meso / LTM: https://sumo.dlr.de/docs/Simulation/Meso.html
  Rerouter: https://sumo.dlr.de/docs/Simulation/Rerouter.html
  Routing modes (mode 8): https://sumo.dlr.de/docs/Simulation/Routing.html#handling_of_temporary_obstructions
  Rerouting device: https://sumo.dlr.de/docs/Demand/Automatic_Routing.html
  DUA: https://sumo.dlr.de/docs/Demand/Dynamic_User_Assignment.html   duarouter: https://sumo.dlr.de/docs/duarouter.html
  edgeData: https://sumo.dlr.de/docs/Simulation/Output/Lane-_or_Edge-based_Traffic_Measures.html
  VehRoutes (replacedOnEdge): https://sumo.dlr.de/docs/Simulation/Output/VehRoutes.html
  Tripinfo: https://sumo.dlr.de/docs/Simulation/Output/TripInfo.html
  Parallelism FAQ: https://sumo.dlr.de/docs/FAQ.html#can_sumo_be_run_in_parallel_on_multiple_cores_or_computers
  ChangeLog (Git Main section = unreleased fixes): https://sumo.dlr.de/docs/ChangeLog.html
  Repo context: closure-simulator/PLAN.md (decisions, API contract), research/03 (tooling), 05 (runtime gate),
    06 (night/short-edge artefacts), 07 (review: false savings, null residual), detour-requirements.md (Valhalla).
```

---

### Sources and local evidence

- **V** PyPI `eclipse-sumo`: latest 1.28.0, uploaded 2026-10-08; wheels for macOS 15 arm64, manylinux and Windows. https://pypi.org/pypi/eclipse-sumo/json
- **V** GitHub milestones: 1.29.0 due 2026-12-03 (208 open, 39 closed); 1.30.0 due 2027-01-28. https://github.com/eclipse-sumo/sumo/milestones
- **V** Repository health (gh API, 22 Nov 2026): EPL-2.0, last push 2026-11-21, 4,289 stars, 3,047 open issues and PRs.
- **V** Fix status (gh API): #18364 (meso-LTM state), #18389 (meso loadState crash) and #18524 (edgeData teleports) are all closed with no milestone. Listed under Git Main in the ChangeLog.
- **V** DLR Berlin Baustellenatlas + SESAM: REST API; "maximum simulation runtime of four minutes"; Tempelhofer Damm 1 h, 36,007 trips, 208 s. https://elib.dlr.de/215933/1/2647_Hilbrich_et_al.pdf
- **V** SUMO FAQ: "The simulation itself runs on a single core"; routing can be threaded.
- **V** PyPI `duckdb` 2.0.1, uploaded 2026-11-20.
- **M** GEH scripts: `geh.py` (WIDE=1 for the wide rule), `geh_subsets.py`, `kind_fit.py` (per-kind linear bound), `rsd_ratio.py`, `vkm_class.py`. Outputs: `geh-summary*.json`, `geh-rows*.json`.
- **M** Scripts in `/tmp/mvp-research-scratch/simulation/scripts/`:
  - `exp_window.py`: timings;
  - `exp_detours.py`: route-diff clusters;
  - `weekend.py`: day-type ratios and shares.

  Raw outputs are in `conc-*.json`. Load average was 1.4 when the first sequential run started; the shared-cache runs followed directly after the parallel batch (load ≈ 16), so they are slightly pessimistic.
