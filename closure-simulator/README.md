# Closure simulator

Two screens in one app, switched in the panel:

- **Měření 2025** (milestone 1): observed EnCLOD counts on 17. listopadu (JIH, Sever) before and during the ŘSD 1+1
  works on I/35 Velkomoravská from 3 Nov 2025. Nothing simulated.
- **Test zúžení** (milestone 2, `#test-zuzeni`): SUMO 1.28 mesoscopic LTM played back on the map: road colour =
  occupancy per 50 m, dots = vehicles at SUMO's own interpolated positions, clock = seconds since run start. Checked
  against the closed-form point queue (10 arrivals/min for 60 min, service 8/min: peak 120, clear at 75 min, 75 veh·h),
  plus a separate spillback test with a finite 196 m link before a 6/min exit. The test network is synthetic and
  straight; the map lays it along Velkomoravská with the bottleneck at bridge 35-147..1 for placement only.

```sh
npm install
npm run data        # raw cache -> public/data/replay.json (DuckDB; refuses changed input rows)
npm run sim         # SUMO runs -> public/data/bottleneck{,-trips}.json (fails if a check is outside its tolerance)
npm run dev         # open the printed URL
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
