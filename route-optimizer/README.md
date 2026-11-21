# Olomouc traffic – road closure simulator

Interactive browser simulation of weekday car traffic in Olomouc. Pick an hour, click a road to close it and
watch drivers re-route; compare **selfish** routing (user equilibrium) with **coordinated** routing (system
optimum) to see why more roads do not always mean faster trips (Braess's paradox). The closure optimiser
(find helpful closures, plan road works) runs for the selected hour.

```sh
npm install
npm run dev          # app at http://localhost:5173
npm test             # assignment + optimiser tests
npm run data         # rebuild public/data/olomouc.json (needs uv + the Vodafone FileGDB; downloads are cached in scripts/.cache)
npm run calibrate    # fit demand to the counts (~20 s)
```

## Model

- **Network** – OpenStreetMap drive roads (OSMnx): all streets of the Olomouc microzones + ~1.5 km, and motorways,
  I and II class roads within 25 km, so traffic from outside enters the city on the road it would really use.
  Traffic-signal approaches get capacity lanes × 1,800 veh/h × 0.45 green share (engineering default), measured
  Invipo approaches at least detector lanes × that and 1.1 × their highest measured hour.
- **Junctions** (`src/data.ts` `buildTurns`) – link-to-link turn table: U-turns banned (except dead ends), 136 movements from OSM turn
  restrictions banned, fixed movement delays by control and direction (signal 12/12/18 s straight/right/left,
  give-way 8/5/10 s, left off a main road 3 s, priority to the right 3 s, roundabout entry 6 s; × 2 as selected by
  cross-validation). Signal approaches use the Akçelik (1991) time-dependent delay function (J = 0.5) instead of BPR,
  other links BPR (α 0.15, β 4).
- **Assignment** – static user equilibrium / system optimum, Frank–Wolfe with link-based Dijkstra over the turn table
  (`src/assignment.ts`), in a Web Worker; ~4 s for the base case, ~8 s for a corridor closure.
- **Demand 07–08** (`scripts/build_data.py`)
  - internal departures = night population × 0.28 trips / resident (Česko v pohybu), arrivals by day population
    (PopGrid); doubly constrained gravity (λ 0.2 / min) incl. intrazonal trips;
  - external and through traffic from **Vodafone** movement data (set C, working days, arriving 06–12; 10 Oct – 6 Nov
    2022), expanded with census 2021, clustered into 30 external zones loaded on ordinary roads (never on a motorway);
    persons → car drivers 0.25 inside the city (PUMMO 2021), 0.47 across the boundary (SLDB 2021);
  - **loading points** where the activity is: OSM buildings (floor area = footprint × levels) clustered per zone,
    departures weighted by residential floor, arrivals by non-residential floor and car-park spaces; car parks with
    ≥ 200 spaces load at their own entrance; never between a count site and its junction or within 50 m of a signal
    (TAG M3.1 §2.4.15).
- **Calibration** (`scripts/calibrate.ts`, ~15 min)
  0. two level factors (min Σ GEH²): internal × 2.6, crossing the boundary × 2.3;
  1. Spiess (1990) gradient matrix estimation per zone pair (route shares from the equilibrium, `Tracker`), factors
     within ⅓–3×, **number of iterations chosen by 5-fold cross-validation over whole junctions** (parsimony rule);
  2. every hour: demand(h) = a(h) · OD + b(h) · ODᵀ, a, b ≥ 0 fitted to that hour's counts;
  3. TAG M3.1 matrix-change check (`meta.calibration.matrixChange`): cells slope 0.84, R² 0.92; trip ends slope 0.82,
     R² 0.96; trip length mean +2 % – much closer to TAG's limits (slope 0.98–1.02, R² > 0.95 / 0.98) than the
     Vodafone-only prior (R² 0.61), but still outside them.
- **Model selection** (`scripts/benchmark.sh`, record in [docs/calibration-benchmark.json](docs/calibration-benchmark.json)) –
  each candidate (junction model, estimator, city-model weight, trip-end prior) runs the full pipeline dry; the one with
  the lowest cross-validated Σ GEH² is used. Tried and not selected: zone-factor estimator with ridge (Cascetta GLS),
  city-model link volumes as soft targets (weight 0.1), Vodafone net trip ends, BPR-only.

## Counts (`scripts/sources_counts.py`)

| Source | Stations | Use |
|---|---|---|
| Invipo traffic-signal detectors (data-ol.invipo.partners, ODbL), weekday 10-min profiles 1 Oct – 20 Nov 2026 | 74 calibration, 21 held out (6 whole junctions), 9 excluded | calibration / validation |
| EnCLOD profiles (Olomoucký kraj ArcGIS), weekdays 1 Oct – 2 Nov 2025 | 13 (+5 on car parks / service roads excluded) | calibration |
| ŘSD national traffic census 2025, RPDI × 1.12 × TP 189 07–08 share: city sections and the cordon (≤ 3 km outside, motorways / I / II class) | 35 calibration, 13 held out (4 city + every 5th cordon section) | calibration / validation |
| Telraam camera (daylight hours; reads 35–45 % below other sources) | 1 | validation |
| City transport model 2025 (kam.olomouc.eu, City Traffic / PTV Visum): 458 labelled links read from the published PDFs and georeferenced (`scripts/citymodel.py`) | – | cross-check only (agrees with two-way counts at 6 / 8 shared sites); as targets it did not improve cross-validation |

Census sections are matched to the road that follows them over ± 40 m (not just at the midpoint), so a street under
the Velkomoravská flyover or parallel to it is not taken for the census road. All checks: [docs/truth-data-audit.md](docs/truth-data-audit.md).

**Fit 07–08** (GEH < 5; 95 % Wilson interval):

| | Previous model (21 Nov, morning) | Current |
|---|---|---|
| fitted stations | 40 / 97 | 53 / 122 (35–52 %), median 6.0 |
| **cross-validated** (each station predicted without its own junction) | 23 / 95 (round-1 benchmark) | **45 / 122 (29–46 %), median 7.3**; on the same 95 stations 35 / 95, Σ GEH² −29 % |
| held out, original 26 | 13 / 26, median 5.2 | 11 / 26, median 7.3 (within the ±18-point interval) |
| held out, all 35 (+ 9 cordon sections) | – | 16 / 35 (30–62 %), median 7.3 |

The 26-station holdout is small (6 junctions): it did not confirm the cross-validated gain. Its residuals were also
inspected while hunting data errors (connectors between a detector and its stop line, motorway loading, census
sections snapped to parallel streets) – every fix is a global rule, but the holdout is no longer fully blind.

**Closure backtest** (`node scripts/backtest.ts`): the Velkomoravská 1+1 regime (Nov 2025) with mainline capacity
halved, all 24 hours. Measured on 17. listopadu: +15–16 % per day, 07–08 flat. Model: +4.5 % per day (right direction,
≈ 3.5 × too small) and +8 % at 07–08 (a static model has no capacity ceiling or peak spreading).

## Public transport

The **Veřejná doprava** section lists the platforms within 100 m of any selected closure, with scheduled calls by bus/tram line in the selected hour. Its bundled snapshot uses the civil date 18 November 2026 in Olomouc, including after-midnight calls from earlier service days. The road assignment still uses its representative weekday. Proximity is a screening clue and cannot establish whether a line is blocked or delayed.

The [interactive line X case](public/mhd.html) works offline. It uses the operator's replacement timetable for 10 June 2026 and compares bus passage and capacity under hypothetical second works. The source feed and passenger-level records are not distributed. To refresh the processed timetable summary, download the operator's ZIP and run:

```sh
python3 scripts/build_transit.py /path/to/dpmo-olomouc-cz.zip 2026-11-18 src/transit/weekday.json
```

Use a civil date covered by the chosen feed. The builder records the date, feed version and archive hash. [DPMO timetable](https://www.dpmo.cz/informace-pro-cestujici/jizdni-rady/jizdni-rady-gtfs/) · [DPMO usage terms](https://dpmo.cz/doc/en/dpmo-timetable-data-terms-en.pdf)

## Limitations

- Where people drive inside the city is still a gravity-model estimate constrained by counts, not observed OD.
- Data periods differ (Vodafone 2022, counts 2025–26, census/surveys 2021); counts include trucks and buses.
- No queues or signal timing: junction delays are fixed per movement, congestion delay only on links (Akçelik on
  signal approaches). Mid-block capacities are class defaults, so v/c > 1 on a link is not a reliable queue signal.
- The closure backtest shows the model under-states diversion to the main alternative route and has no peak spreading.
- Invipo detector-to-road matching is automatic; misassigned approaches show up as large GEH in station popups.
- `public/data/olomouc.json` contains aggregates derived from the password-protected Vodafone data; check the
  hackathon data terms before publishing the app.
