# Closure simulator

**Plánovač uzavírek** opens on Olomouc's modelled weekday traffic. Pick an hour, click a road segment
(or find a street and confirm the highlighted segment), then **Spočítat dopad**. The result fits the map to
the closure and affected roads. Orange means more traffic and blue means less than the paired run without the
closure. That paired run differs only by the closure, so a closure no modelled vehicle meets changes nothing.
Trips that start on a closed road or find no detour are not simulated and drop out of the vehicle-hours total;
when that happens, or the closure adds teleports, the result shows a warning with the counts instead of the total,
and a "Kvalita výpočtu" line always lists them. Outside that run’s hours the map shows the base again. Optional moving dots illustrate direction and
average speed, not individual vehicle trajectories. This open-data demand prior is not calibrated.

For local recomputation run `npm run serve` alongside `npm run dev` (`npm run demand` and
`npm run sim:base` first if you do not already have a base run). The Vite proxy and Playwright use the runner on
port `CS_API_PORT` (default 8765; Playwright reuses a runner already listening there). To test changed runner code
without touching a running one, serve a copy of the base on another port:

```sh
# from pipeline/; copy routes/, weights.xml.gz, net.net.xml, edges.json, run.json of data/work/sim/base to /tmp/base
.venv/bin/python -m simulate serve --base-dir /tmp/base --cache-dir /tmp/cache --port 8791
CS_API_PORT=8791 npx playwright test e2e/traffic.spec.ts   # from closure-simulator/
```

Inspect the evidence screens under
**Podklady**. The working plan and status live in `PLAN.md`.

- **Model vs. měření** (`#porovnani`): compare model entries on each pair of matched edges with median and range
  of observed EnCLOD hourly totals (working days, 12–30 January 2026, Europe/Prague). At least 10 days with four
  valid quarters are required. The error summary includes only covered profiles in that hour. This uses development
  sensors, not the frozen holdout or independent travel-time evidence. Rebuild with `npm run compare` after changing
  the weekday base or sensor matches.
- **Měření 2025** (milestone 1, `#mereni`): observed EnCLOD counts on 17. listopadu (JIH, Sever) before and during the ŘSD 1+1
  works on I/35 Velkomoravská from 3 Nov 2025. Nothing simulated.
- **Test zúžení** (milestone 2, `#test-zuzeni`): SUMO 1.28 mesoscopic LTM played back on the map: road colour =
  occupancy per 50 m, dots = vehicles at SUMO's own interpolated positions, clock = seconds since run start. Checked
  against the closed-form point queue (10 arrivals/min for 60 min, service 8/min: peak 120, clear at 75 min, 75 veh·h),
  plus a separate spillback test with a finite 196 m link before a 6/min exit. The test network is synthetic and
  straight; the map lays it along Velkomoravská with the bottleneck at bridge 35-147..1 for placement only.
- **Síť a senzory** (milestone 3, `#sit`): inputs for the citywide model. A pinned OSM extract built into a SUMO
  network with an audit (byte-identical rebuild, connectivity, smoke run, problem list on the map), every EnCLOD,
  Invipo, Telraam and ŘSD sensor matched to a road segment or rejected with a reason, signal controllers matched to
  SUMO signals, and the closure registry with roles and the frozen holdout lock (`pipeline/inputs/holdout.lock.json`).

```sh
npm install
npm run data        # raw cache -> public/data/replay.json (DuckDB; refuses changed input rows)
npm run sim         # SUMO runs -> public/data/bottleneck{,-trips}.json (fails if a check is outside its tolerance)
npm run dev         # open the printed URL
npm run archive     # M3: archive the public feeds into data/raw/archive (resumable; --offline rebuilds the manifest)
npm run net         # M3: pinned OSM -> SUMO network + audit -> public/data/network{.geojson,-audit.json}
npm run sensors     # M3: sensors -> road segments, controllers -> signals -> public/data/sensors.json
npm run registry    # M3: closure registry + holdout lock -> public/data/events.json (--refreeze to change it)
npm test            # pipeline tests (incl. SUMO runs) + build + browser tests
```

No shared cache (`../route-optimizer/scripts/.cache/enclod_autumn2025.json`)? `npm run data:fetch` pulls only the two
profiles from the regional ArcGIS service into `data/raw/` (ignored); the pinned row hash is identical.

- `pipeline/replay.py`: raw rows -> Parquet -> Europe/Prague quarter-hour grid -> legacy and complete-window results.
- `pipeline/bottleneck.py`: writes the networks, runs `sumo --mesosim --meso-ltm` (pinned `eclipse-sumo==1.28.0`),
  derives queues from per-vehicle exit times and checks them against the references with stated tolerances.
- `pipeline/fetch_route.py`: refreshes `pipeline/inputs/velkomoravska_route.json` (OSRM over OpenStreetMap, ODbL).
- `src/`: React + MapLibre + deck.gl (`MapLibreOverlay`) + Observable Plot; it displays the JSON files.
- The EnCLOD timestamp is read as the start of the quarter (provider undocumented; same as the legacy code).

## Map modules

All screens share one MapLibre map (`src/map/stage.tsx`): basemap with Czech labels (plain background until the
style arrives), controls, per-screen camera memory, `data-ready`/`data-idle`, and one pointer manager that picks the
nearest feature across all modules' hit layers (priority, then screen distance, then stable ids; hover and click
agree). `network.geojson` is fetched once (`src/map/network.ts`) and drawn from one shared `roads` source.
To add an overlay (e.g. road owners, registered closures, detours, GEH counters):

1. Write one file exporting a `MapModule<State>` (`src/map/module.ts`): `sources`, `layers` (`metadata.slot:
   'below-labels'` to sit under street names), `hitLayers` with a priority, `describe` (tooltip and text alternative,
   read by `useMapReadout`), `click`, `legend`, and `apply(map, state, prev)`, which updates through feature-state,
   filters or small sources, never by re-sending a large source per hour. Reuse `networkSource(net)` for road styling.
2. Register it on the screen: `<MapStage view={…} modules={[entry(traffic, s), entry(owners, o)]} />`.

`e2e/perf.spec.ts` holds the load and hour-switch budgets on a throttled phone (10 Mbit/s, 90 ms, 4× CPU). The build
writes brotli and gzip copies that `vite preview` serves (`vite.config.ts`).
