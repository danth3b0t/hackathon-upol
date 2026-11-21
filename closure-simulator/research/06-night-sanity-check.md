# Night slowdown is not a queue measurement

Exploratory diagnostic on the current model, not a fitted or held-out score. Run `aaf7bb610496`, network `577170e6…`. No model settings, thresholds or holdouts changed.

## What the map is colouring

Join `public/data/traffic/base.json` to `public/data/network.geojson` by directed edge ID. For 02:00–03:00 count passenger edges with flow > 0 and non-null speed. Of 2,856 such edges, 105 had mean speed ≤ half the model free speed. Of those, 104 end at a modelled signal, 42 had ≤5 vehicle entries, none had ≥50. At 07:00–08:00 the corresponding counts are 211 slow edges of 4,311 active; 139 of the slow edges had ≥50 entries. These are link counts, not counts of congested streets.

Example: in `data/work/sim/base/net.net.xml` the lanes on Komenského edge `1041226999` are **0.20 m** long. In final DUA `010/hourly.xml`, interval beginning 7200 s, it recorded 35 entered, 35 left, 3.80 s mean traversal and 132.68 s total waiting time. The published mean speed rounds to 0.2 km/h against 50 km/h free speed. A few seconds of signal delay on such a short edge make the ratio extreme; these figures do not establish sustained queuing, either simulated or real.

## Counter spot check

Compare weekday medians for **12–30 January 2026, Europe/Prague** to the model weekday. Select matched EnCLOD profiles with two mapped edges, excluding every ID in `events.json:heldOutSensors`. Sum model entries across both edges; observed hourly counts are the sum of `VJEZD + abs(VYJEZD)` over four distinct, non-null quarter-hours. Do not fill missing quarters with zero. Of 11 eligible profiles, only the two below had ≥10 complete 02:00 hours. These development sensors inform the pooled demand time profile; this is not independent validation.

| Profile | 02:00 model / observed median (complete days) | 07:00 model / observed median (complete days) |
|---|---:|---:|
| 17. listopadu JIH | 28 / 27.5 (14) | 551 / 901.5 (14) |
| 17. listopadu Sever | 28 / 26 (13) | 526 / 771 (14) |

Other morning discrepancies are large (Peškova: model 0 vs observed median 104 over 14 complete hours). Check the count definition, vehicle classes, edge matching, access rules and OD placement before attributing the error to citywide demand. Good counts at night on one corridor do not validate night speed elsewhere. Incomplete nights can bias complete-hour estimates.

## Evaluation gate

Score non-held-out profiles by hour/road type with coverage and weekday variability, keeping night counts separate from peaks. Test sustained queues using approach travel times and queue persistence over several signal cycles; run a same-signal low-demand control to separate red-light delay from excess demand. This control tests model mechanics, not real traffic. Obtain independent travel times/queue observations and signal operating schedules before claiming speed/queue validity. Freeze model and metrics before scoring held-out ordinary-day flows and historical closure-induced changes against no-change/static baselines (see research/04). No held-out outcome was used for this check.
