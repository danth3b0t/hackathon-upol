# 03 · Tooling for a citywide Olomouc closure model

21 November 2026 · Scope: which tools to add, from milestone 2 (SUMO 1.28 meso-LTM bottleneck test) to the closure-calendar comparison. Research only; nothing in the app was changed.

**Tags.** **V**: I opened the source. **U**: unverified (search snippet or second-hand). **M**: I measured it locally on 21 Nov 2026 (Apple M5 Pro, the repo's pinned `eclipse-sumo==1.28.0` wheel, scratch files in `/tmp`, since deleted).

## 1. Bottom line

1. **Keep SUMO as the single engine family.** For 24-hour citywide assignment, use meso with `--meso-ltm` plus `duaIterate.py` (Gawron). For buffered junction windows, use micro, fed by `cutRoutes.py`. Each closure phase is a time-bounded `closingReroute`/`closingLaneReroute` inside one continuous run. Everything ships in the wheel that is already pinned.
2. **The engine is not the binding constraint; the inputs are.** The weak points are junction capacity (guessed signal programs, OSM turn lanes, unmapped restrictions) and keeping demand free to divert. Spend the next milestones on the network audit, signal data and the evaluation harness before any new solver.
3. **Speed is not a problem at Olomouc scale (M):** about 20 s per 24-hour meso-LTM run and about 1 min per DUA iteration for 150k trips (§2).
4. **`--meso-ltm` is brand new.** It shipped in SUMO 1.28.0 on 8 Oct 2026. It has been validated only on toy corridors, and SUMO's own changelog says its state is not restored from saved state in 1.28.0. Treat it as a hypothesis to test against the Eissfeldt meso default and micro, not as settled.
5. Add only **AequilibraE** (independent static baseline and demand prior), **Optuna** (low-dimensional calibration), DuckDB/Parquet run manifests, and later **UNsim** as a challenger. Skip MATSim, DTALite, CityFlow/LibSignal, cadyts, DVC, MLflow and Ray.

## 2. Local evidence (M)

| Check | Result |
|---|---|
| OSM tag coverage, Olomouc admin area (Overpass, data at 2026-11-21T12:46Z) | 4,162 drivable ways. `lanes` on 2,608 (63%), and on 1,561 of 1,662 tertiary-or-higher ways (94%). `turn:lanes*` on ≤ 333 ways. 177 `highway=traffic_signals` nodes, 261 turn-restriction relations, 203 tram ways, 3 `lanes:bus`, 0 `busway`. |
| `netconvert` with the [recommended OSM options](https://sumo.dlr.de/docs/Networks/Import/OpenStreetMap.html) (V), plus `--osm.turn-lanes`, drivable classes and tram | 1.1 s. **6,797 edges, 3,283 junctions, 54 signalised junctions in 38 programs** (compare: 52 active Invipo/CROSS controllers). Warnings: 50 junction clusters not joined; 134 edges whose turn signs could not be applied; 21 intersecting left turns; 93 restriction relations ignored (partly caused by my area clipping); 7 guessed signals with excessive cycle times. |
| Synthetic 45×45 grid (7,920 edges, 1 lane), 45k random trips over 3 h | duarouter 6.3 s with 8 threads. meso-LTM 3.7 s with `--meso-junction-control`. Micro 89.6 s (about 24× slower). No teleports reported in either. |
| Same grid, 150k trips over 24 h, `duaIterate.py -l 10 --mesosim sumo--meso-ltm true` | 10 min 25 s in total. Per iteration, duarouter took 20–49 s and meso about 20 s. The output used **1.5 GB** of disk. The demand was uniform and only lightly congested, so real peaks will run slower. |
| DPMO GTFS ([download page](https://www.dpmo.cz/informace-pro-cestujici/jizdni-rady/jizdni-rady-gtfs/), V) | 41 routes (13 tram, 28 bus), `shapes.txt` present, 8,119 trips. Valid **15 Oct – 12 Dec 2026 only**, so a Nov 2025 backtest needs an archived feed. |
| Invipo cache from `route-optimizer` (read-only) | 52 active CROSS controllers. Intersection layouts in pixel coordinates (signal groups including tram heads, named detectors). 10-minute detector loads. **No signal timing plans** in any response. |

## 3. Tool verdicts

| Tool (version, licence) | Verdict | Evidence and caveats |
|---|---|---|
| **SUMO meso + `--meso-ltm`** (1.28.0, EPL-2.0/GPL-2.0+) | **Core** | Upstream-travelling gaps; `--meso-junction-control`, `--meso-tls-flow-penalty` (guessed splits), `--meso-lane-queue`. **No lane output, no E2/E3 in meso**, so compare Invipo lanes at edge or turn level. [Meso docs](https://sumo.dlr.de/docs/Simulation/Meso.html) (V). Ni et al.: the Eissfeldt default "generally underestimated" congestion; tests on a 6-link corridor and a lane drop only. [arXiv 2606.09282](https://arxiv.org/abs/2606.09282) (V). 1.28.0 does not restore meso-ltm saved state (fixed in Git Main). [ChangeLog](https://sumo.dlr.de/docs/ChangeLog.html) (V). |
| **SUMO micro** (Krauss/LC2013) | **Core, local windows only** | Fed by `cutRoutes.py` (sub-network routes incl. through trips, timed by `--vehroute-output.exit-times`). [Routes tools](https://sumo.dlr.de/docs/Tools/Routes.html) (V). No per-area meso/micro hybrid in one run found (U). |
| **duaIterate.py + Gawron** | **Core** | Gawron default (β 0.3, ≤5 alternatives, 50 iterations); may "vary even after 1000 iterations"; no parallelisation. Use `--max-convergence-deviation`, `--convergence-steps`, `--skip-first-routing`, `--inc-*`. Link costs underestimate single-movement congestion (#2566). [DUA docs](https://sumo.dlr.de/docs/Demand/Dynamic_User_Assignment.html) (V). Hence micro windows at turn pockets. |
| **marouter** | Warm start only | `UE` is "Not yet implemented". It offers SUE/incremental with a hard-coded volume–delay function. [Docs](https://sumo.dlr.de/docs/marouter.html) (V). It is not a fair static baseline. |
| **routeSampler.py** | Diagnostics only | LP route-set fit to counts with GEH report; "generally underdetermined". [Turns docs](https://sumo.dlr.de/docs/Tools/Turns.html) (V). Berlin works pilot (micro; 2,890 edges, 225 signals, 36k trips, 208 s): fixed routes gave "very localized rerouting"; OD trips restored detours "at the cost of losing the detailed route calibration". [Hilbrich et al. 2025](https://elib.dlr.de/215933/1/2647_Hilbrich_et_al.pdf) (V). Calibrate OD and capacity, not routes. |
| flowrouter / dfrouter | Skip | Same fixed-route problem. `tools/detector/flowConservation.py`, `validate.py` and `mapDetectors.py` are shipped and useful for count QA (M: present in the wheel). |
| cadyts (`cadytsIterate.py`) | Skip | Separate Java jar, integration "work in progress"; fits route choice to counts, corrupting the behaviour to be predicted. [Assign tools](https://sumo.dlr.de/docs/Tools/Assign.html) (V). |
| Calibrators | Boundary feeds only | Insert/remove vehicles and clear "invalid jams" (meso `jamThreshold` 0.8). [Docs](https://sumo.dlr.de/docs/Simulation/Calibrator.html) (V). In scenarios they erase the spillback. |
| Rerouters | **Core** for closure phases | Timed `closingReroute`/`closingLaneReroute`; `probability` = compliance; `until` = wait instead of detour. [Rerouter docs](https://sumo.dlr.de/docs/Simulation/Rerouter.html) (V). One continuous run per calendar also avoids the state bug. |
| **netconvert + netedit + `netdiff.py`/`diffMerge.py`** | **Core** | `netdiff.py -i` keeps netedit fixes as patches re-applied on each OSM import; `diffMerge.py` (new in 1.28) catches ID clashes. [Net tools](https://sumo.dlr.de/docs/Tools/Net.html) (V). OSM caveat: "unmarked lanes are interpreted as through-lanes", and unjoined clusters risk "low throughput, jams and even deadlocks". [OSM import](https://sumo.dlr.de/docs/Networks/Import/OpenStreetMap.html) (V). |
| TLS tools | **Core** | `tls_csvSignalGroups.py` imports per-signal-group plans (matches CROSS/Invipo groups); `tlsCycleAdaptation.py` (Webster) is the fallback. [TLS tools](https://sumo.dlr.de/docs/Tools/tls.html) (V). |
| **gtfs2pt.py** | **Core** (from M7) | Quality depends on OSM candidate stops/lines (`--ptstop-output`, `--ptline-output`). [GTFS docs](https://sumo.dlr.de/docs/Tools/Import/GTFS.html) (V). 1.28 changed the default `--distance-penalty` to 1.2 "to avoid unrealistic detours". [ChangeLog](https://sumo.dlr.de/docs/ChangeLog.html) (V). |
| **AequilibraE** (1.7.2, MIT + attribution clause) | **Add**: static baseline and prior | Static assignment (MSA/FW/BFW), IPF, gravity models, `sub_area`, PT optimal strategies; **no ODME module** in the `develop` branch. [Package tree](https://github.com/AequilibraE/aequilibrae/tree/develop/aequilibrae) (V). [Licence](https://github.com/AequilibraE/aequilibrae/blob/develop/LICENSE.TXT) (V). It is the Brno precedent (below). |
| **UNsim** (0.16.0, Apache-2.0) | Later challenger | Differentiable LTM + incremental node model + DUO route choice; Chicago-Sketch (~2,500 links, 1M veh, 3 h) 0.3 s forward on GPU; "Early development stage"; no signal model. [arXiv 2604.11380](https://arxiv.org/abs/2604.11380), [repo](https://github.com/toruseo/UNsim) (V). DUO ≠ equilibrium: a different behavioural assumption. |
| MATSim (2026.0, GPL) | Skip | Needs activity-based demand and Java. [Release](https://github.com/matsim-org/matsim-libs) (V for the release; licence U). |
| DTALite / Path4GMNS (GPL-3.0 / Apache-2.0) | Skip | ODME + queues, but DTALite last pushed Oct 2024 (V, GitHub API). [Path4GMNS docs](https://path4gmns.readthedocs.io/en/stable/usecases.html) (U). |
| CityFlow / LibSignal | Skip; out of scope | Signal-control RL test beds. No CityFlow release; last pushed Aug 2025 (V, GitHub API). |
| **Optuna** (5.1.0) | **Add** | GPSampler for ≤500 trials; constraints and multi-objective supported; BoTorchSampler via optuna-integration. [Samplers](https://optuna.readthedocs.io/en/stable/reference/samplers/index.html) (V). |
| Ax 1.3.1 / BoTorch 0.18.1 / Ray 2.60 | Skip for now | High-dimensional OD BO is still a benchmark problem (BO4Mob, up to 10,100 dims). [arXiv 2510.18824](https://arxiv.org/abs/2510.18824) (V). |
| uv + DuckDB/Parquet | Keep | DuckDB **2.0.1 was released 20 Nov 2026** ([PyPI](https://pypi.org/project/duckdb/), V). The pipeline pins `duckdb>=1.4`, so pin `<2` until it is tested. |
| DVC (3.67.1, now at `treeverse/dvc`) · MLflow 3.18 | Skip | Hash manifests already exist; a remote store means posting data; Optuna SQLite + Parquet run table suffice. |
| PTV Visum/Vissim, Aimsun Next, TransModeler | Benchmark only | Visum's DUE reportedly "cannot be combined with ICA" (junction capacity). [PTV help](https://cgi.ptvgroup.com/vision-help/VISUM_2026_EN-DE/en-us/Content/1_Benutzermodell%20IV/1_5_Dynamische%20Gleichgewichtsumlegung%20%28DUE%29.htm) (U). Aimsun offers DUE with meso/micro/hybrid loading. [Aimsun manual](https://docs.aimsun.io/next/26.0.2/UsersManual/DynamicUserEquilibrium.html) (U). Same meso + micro-window design. |

## 4. Czech and European precedents

| Project | Stack | Lesson for Olomouc |
|---|---|---|
| Plzeň, Traffic Modeller 2.0 (RoadTwin; DUET; live since Apr 2022) | Web app: historic/live detector intensity plus modelled future state under scheduled closures by day and hour; experts edit capacity, turns, generators. [Plzeň GIS](https://mapy.plzen.eu/uzavirky-a-dopravni-modelovani-v-nove-verzi-traffic-modeller-2-0/), [Smart City Plzeň](https://smartcity.plzen.eu/?p=17219) (V). About 1,000 signal detectors on 307 sections (V). Reportedly static UE with Dial's Algorithm B. [Traffic Modeller](https://trafficmodeller.com/used-algorithms/) (U). | Closure calendar over a model, with observed and modelled layers, is proven Czech practice; static, so no queues. |
| Brno, Kaňkovský (Excel@FIT 2026) | AequilibraE, OSM, gateways, national OSM "supernetwork" for through traffic, SLDB 2021 commuting, delta maps; no accuracy figures. [Poster](https://excel.fit.vutbr.cz/submissions/2026/072/72.pdf) (V) | A ready template for M4's static baseline and gateway demand. |
| Prague, Digital Twin Evropská (ČVUT FD) | SUMO micro; TraCI detector inflow, state-space path-flow estimation, continuous route adaptation. [D3E brief](https://d3e.fd.cvut.cz/about) (V) | Online, corridor-scale; reuse detector matching, not the online loop. |
| Berlin Baustellenatlas (DLR, SESAM) | SUMO micro through a REST API, with a ≤4-minute interactive target. [Hilbrich et al.](https://elib.dlr.de/215933/1/2647_Hilbrich_et_al.pdf) (V) | Route calibration suppresses diversion; users wanted compliance and lane-connection controls. |

## 5. Evaluation metric

Report each metric separately for calibration and for held-out data. Freeze the held-out list (a hash in git) before fitting. Per [TAG M3.1, May 2026](https://assets.publishing.service.gov.uk/media/6a033d074fb0713aa63ea802/tag-m3-1-highway-assignment-modelling.pdf) (V), validation must use data independent of calibration. Its link criteria are GEH < 5 or flow-band limits (±100 veh/h below 700; ±15% for 700–2,700; ±400 above 2,700) on more than 85% of counts, and journey times within 15%.

1. **Ordinary day:** share of held-out Invipo approaches, EnCLOD profiles and ŘSD sections that meet TAG, per hour; plus correlation of the 24-hour profile shape.
2. **Closure response (the decision metric):** for each event and each held-out counter, the absolute error in Δvehicles per window (07–08, 09–12, day), plus sign agreement. Compare against two baselines: zero change and AequilibraE static.
3. **Congestion proxy:** the modelled share of quarter-hours with edge speed below 30 km/h, compared with EnCLOD's below-30 km/h speed band, where a station is valid. This is the only citywide speed signal; the PUMMO analysis says Olomouc has no congestion detectors (U, from `research-report-velkomoravska.md`).
4. **Transit:** modelled vs scheduled run times per GTFS timing segment.
5. **Decision stability:** the share of ensemble members (demand × capacity × compliance × seed) that rank the calendars the same way.

## 6. Recommended architecture and next milestones

```
pinned OSM + netdiff patches ─► netconvert ─► net.xml ─┬─► AequilibraE static baseline (same zones/OD)
Invipo layouts/plans, EnCLOD/ŘSD/Invipo counts ─► detector→edge map │
Kam dojíždíme gateways + microzones ─► OD prior ─► Optuna (≤20 factors) ─► duaIterate meso-LTM 24 h
works calendar ─► rerouter intervals ─► one continuous meso run per calendar ─► cutRoutes ─► micro windows
GTFS ─► gtfs2pt buses (meso) / tram conflicts (micro)       all runs ─► Parquet manifest ─► JSON/GeoJSON ─► MapLibre+deck.gl
```

Every milestone ends with a Czech-language map screen and a scripted check that can fail.

| # | Milestone | Map the planner inspects | Pass/fail test |
|---|---|---|---|
| **M3** | Citywide network and audit: pinned OSM extract hash, netconvert options and netdiff patch files in git, Invipo controllers matched to TLS junctions, every counter snapped to one directed edge. | Network coloured by lanes and control type. A problem layer for unjoined clusters, failed turn signs, controller/TLS mismatches and ignored restrictions. Counters with snapping lines. | Re-import from the pinned inputs gives a byte-identical net. `netcheck.py` finds one passenger component holding ≥ 99% of in-city edges. 52/52 controllers lie within 30 m of a SUMO TLS, or each exception has a reason. Every count station maps to exactly one edge with heading error < 30°. A 1-hour low-demand micro smoke run has 0 teleports. |
| **M4** | Evaluation harness, demand prior and static baseline (AequilibraE): microzones plus gateways, prior from Kam dojíždíme and the census, held-out set frozen. | Observed vs modelled at each counter, coloured by GEH. Held-out counters hatched. | The harness reproduces identical metrics twice. The holdout hash precedes any fitted parameter. Trips in = trips assigned. The baseline scores are stored as the bar to beat. |
| **M5** | Ordinary weekday in meso-LTM DUA (24 h). Optuna fits ≤ 20 regularised factors: demand per time slice and gateway group; `meso-tls-flow-penalty` and `tauff` per road class. Eissfeldt meso and LTM run side by side. | Animated 15-minute flow and occupancy; a counter panel. | Over the last 10 iterations, the relative standard deviation of mean travel time is < 1%. Teleports are < 0.1% of trips. The network drains fully. Held-out TAG pass share is ≥ the static baseline at 07–08 and better on profile shape. A full DUA takes < 60 min. |
| **M6** | Frozen-forecast backtest of the Nov 2025 Velkomoravská 1+1 works, using the corrected geometry (bridge 35-147..1, Zora exit closed, signed detour; [ŘSD notice](https://kraje.rsd.cz/olomoucky/do-prosince-vymenime-poruseny-mostni-zaver-na-silnici-vedouci-pres-olomouc/), U, via `closure-planning-analysis.md`). Scenarios: day one (base routes plus `closingReroute` at probability p) and familiar drivers (DUA warm-started from base). | Δflow map, model vs observed counters side by side, queue extent through time. | The forecast hash is committed before scoring. Pass if the dynamic model's absolute Δ error at held-out counters is lower than **both** baselines; otherwise publish the failure and keep the static model for screening. |
| **M7** | Transit layer: `gtfs2pt` buses as meso vehicles with stops; trams kept off mixed lanes except at mapped shared sections; tram-priority junctions flagged for micro. Requires an archived Nov 2025 GTFS for the backtest. | Lines coloured by added delay; affected stops; which buses and trams still get through. | At least 98% of the date's GTFS trips map without an implausible-detour flag. Base-day modelled run times are within ±15% of scheduled times on at least 85% of segments. |
| **M8** | One buffered micro window at a critical junction (first candidate: the Velkomoravská merge or the 17. listopadu approach). Boundary demand comes from `cutRoutes.py`. Real signal plans via `tls_csvSignalGroups.py` if the city supplies them; otherwise Webster, labelled as guessed. | Micro vehicle playback with the queue tail and the window boundary drawn. | In every seed the queue tail stays ≥ 50 m inside the boundary; otherwise the window is enlarged automatically. If micro and meso through-flow differ by > 5%, micro costs feed back into the DUA and the run is rechecked. |
| **M9** | Calendar comparison of works A and B, together vs apart, on matched demand, horizon and seeds. One continuous run per calendar, drained to empty. Ensemble: ≥ 3 demand variants × 2 compliance levels × 2 capacity levels × 5 seeds, using common random numbers. | Calendar timeline with linked maps. A paired-difference chart with intervals. A reversal flag. | Vehicle conservation: every trip is either completed or counted as unserved. Results are reproducible from the manifest. If the winner flips across assumptions, the screen shows "závisí na předpokladu". |
| M10 (optional) | UNsim challenger on the same network and holdouts. | Same screens. | Adopt it only if it beats meso-LTM on M6 held-out Δ error at equal or lower runtime. |

**Data requests that change outcomes (city/DPMO):** CROSS signal plans for the 52 controllers, the 2025 city-model network and matrices (City Traffic s.r.o.), and DPMO AVL delays. These are U as to availability.

## 7. Not worth adding

See the Skip rows in §3. In short: they need inputs Olomouc lacks (MATSim), duplicate SUMO with less maintenance (DTALite), are out of scope (CityFlow/LibSignal), or suppress or erase the diversion and spillback that closures cause (cadyts, routeSampler and calibrators in scenario runs). Laptop-scale runs need no Ray, DVC or MLflow. GNN surrogates are excluded because one observed closure is too few to train or test them.

## 8. Open uncertainties

- **Biggest:** junction capacity. There are no public signal plans, OSM turn-lane coverage is thin (≤ 333 ways), and there is no queue or travel-time ground truth. With only one partially observed closure (Nov 2025), the data may not distinguish a capacity error from a demand error. M6 is where that becomes visible.
- meso-LTM at city scale is unproven: its papers report toy networks only, and state save/restore is buggy in 1.28.0.
- My runtimes come from a synthetic, lightly congested grid. Real peaks with guessed signals may gridlock and run slower.
