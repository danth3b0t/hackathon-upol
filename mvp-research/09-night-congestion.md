# 09 · Night "kolona": cause and fix

Investigated 22 Nov 2026, 04:00–04:50 CET. Data: `apps/web/public/data/traffic/base-wd.json` (run `3f4694fdfde4`, net `577170e6…`), its DUA output `apps/sim/data/work/sim/base-wd/dua/019/hourly.xml` and re-simulations of the final base-wd routes in `/tmp/night-investigation/runs/`. Nothing in the repo was modified apart from this file.

## TL;DR

1. **Almost all night "kolona" sits on signal approaches.** At 00–05, 97.8 % of the kolona edge-hours are approaches to a modelled signal (569 of 582). 62.9 % of active signal approaches are kolona, against 0.0 % of major and 0.6 % of minor approaches at priority junctions. 54–60 of the ~72 active signalised junctions have at least one kolona approach every night hour, which is why "most intersections" look jammed.
2. **These are not queues.** A kolona signal approach at night carries a median of 8–14 veh/h. Its SUMO lane is short (median 23–27 m, 1.8–2.0 s at free speed), and the median vehicle loses 11–13 s there (p90 ≈ 30 s), which is just the red wait. The map ratio is free speed / mean speed = (free time + wait) / free time ≈ 6. With an 11 s wait, any signal approach shorter than about 170 m at 50 km/h becomes kolona (ratio ≥ 1.9 means wait ≥ 0.9 × free time). The kolona rate on signal approaches is the same at night (63 %) as at the 08:00 peak (67 %), so it does not depend on demand.
3. **The model keeps every signal running all night, and the actuated programs cycle with no demand.** Signal switch output for 00–05 shows a median cycle of 24 s and a median green of 5 s (the minimum green). A lone vehicle therefore meets red about 79 % of the time. In Olomouc, signals are actually switched off in the evening (18–24 h) and on in the morning (4–8 h), depending on the junction (source below).
4. **Test with the signals off at night (WAUT to programme `off`):** kolona at 00–04 falls from 113–129 edges to 1–7. Signal junctions with kolona fall from 54–59 to 0–2. Mean trip time loss falls from 24–30 s to 5–12 s. There are no teleports, and the daytime results are unchanged.
5. **Recommended fix:**
   - **(A, model)** Switch signals to `off` from 23:00 (or 22:00) to 05:00 with a WAUT additional file, in the base re-simulation and in the day-runs.
   - **(B, UI)** Do not show pomalý/kolona below about 60 veh/h. The planned "< 20 m or < 5 veh/h → grey" rule alone removes only about 35 % of the night kolona.

## 1 · Congestion classes per hour (base-wd.json)

Active = flow > 0 and speed ≠ null. Classes use the map thresholds on freeSpeed / speed.


| h | active | plynulý | zhuštěný | pomalý | kolona | kolona n | kolona n (len>=20 m & flow>=5) |
|--|--|--|--|--|--|--|--|
| 00 | 3018 | 92.4 % | 3.0 % | 0.7 % | 3.8 % | 116 | 74 |
| 01 | 2890 | 91.2 % | 4.0 % | 0.9 % | 3.9 % | 113 | 72 |
| 02 | 2877 | 91.6 % | 3.6 % | 0.8 % | 4.1 % | 117 | 79 |
| 03 | 2902 | 93.5 % | 1.9 % | 0.6 % | 4.0 % | 117 | 70 |
| 04 | 3263 | 93.4 % | 2.3 % | 0.7 % | 3.6 % | 119 | 91 |
| 05 | 3948 | 91.0 % | 3.7 % | 1.0 % | 4.2 % | 166 | 120 |
| 06 | 4213 | 90.4 % | 3.4 % | 1.4 % | 4.8 % | 203 | 134 |
| 07 | 4354 | 86.7 % | 5.7 % | 1.7 % | 5.9 % | 255 | 166 |
| 08 | 4411 | 87.8 % | 4.9 % | 1.6 % | 5.7 % | 250 | 161 |
| 09 | 4390 | 88.4 % | 4.3 % | 1.8 % | 5.6 % | 245 | 162 |
| 10 | 4438 | 88.2 % | 4.6 % | 1.6 % | 5.7 % | 251 | 159 |
| 11 | 4494 | 87.8 % | 4.9 % | 1.8 % | 5.5 % | 248 | 162 |
| 12 | 4463 | 86.4 % | 6.1 % | 1.7 % | 5.8 % | 258 | 165 |
| 13 | 4487 | 88.0 % | 4.9 % | 1.4 % | 5.7 % | 254 | 168 |
| 14 | 4594 | 86.5 % | 5.6 % | 1.7 % | 6.1 % | 279 | 183 |
| 15 | 4772 | 84.7 % | 6.8 % | 1.9 % | 6.5 % | 312 | 205 |
| 16 | 5063 | 86.4 % | 5.7 % | 1.9 % | 6.0 % | 305 | 193 |
| 17 | 5239 | 87.8 % | 4.7 % | 1.8 % | 5.7 % | 297 | 182 |
| 18 | 5256 | 88.8 % | 4.7 % | 1.4 % | 5.0 % | 265 | 165 |
| 19 | 5182 | 90.7 % | 3.3 % | 1.4 % | 4.5 % | 235 | 150 |
| 20 | 5118 | 92.5 % | 2.4 % | 1.2 % | 3.8 % | 197 | 135 |
| 21 | 4933 | 92.6 % | 2.9 % | 0.8 % | 3.7 % | 182 | 127 |
| 22 | 4739 | 93.9 % | 1.9 % | 0.8 % | 3.4 % | 160 | 116 |
| 23 | 4440 | 93.3 % | 2.9 % | 0.6 % | 3.2 % | 144 | 108 |


Saturday and Sunday look the same: 111–131 kolona edges per night hour (3.7–4.3 %). Note that kolona is only about 4 % of active edges at night. It looks like "everything" because these edges cluster at the ~72 signalised junctions.

### Breakdown of night kolona (00–04, edge-hours; 08:00 for comparison)

- Length is the geometry length from network.geojson (haversine).
- "Junction" is the end node in `base-wd/net.net.xml`. An approach counts as TLS when the node type is `traffic_light` or a connection carries a tls. Priority approaches are split by link state (`M` present = major, otherwise minor).

### Length (geometry) (hours 0-4, edge-hours)
| bin | active | kolona | kolona rate | share of all kolona |
|--|--|--|--|--|
| <5 m | 260 | 4 | 1.5 % | 0.7 % |
| 5-20 m | 1664 | 60 | 3.6 % | 10.3 % |
| 20-50 m | 3025 | 256 | 8.5 % | 44.0 % |
| 50-100 m | 3493 | 180 | 5.2 % | 30.9 % |
| 100-200 m | 3340 | 78 | 2.3 % | 13.4 % |
| >=200 m | 3168 | 4 | 0.1 % | 0.7 % |
| all | 14950 | 582 | 3.9 % | 100 % |

### Flow veh/h (hours 0-4, edge-hours)
| bin | active | kolona | kolona rate | share of all kolona |
|--|--|--|--|--|
| 1-4 | 5316 | 137 | 2.6 % | 23.5 % |
| 5-19 | 5871 | 331 | 5.6 % | 56.9 % |
| 20-49 | 3139 | 109 | 3.5 % | 18.7 % |
| 50-199 | 624 | 5 | 0.8 % | 0.9 % |
| all | 14950 | 582 | 3.9 % | 100 % |

### Junction at edge end (hours 0-4, edge-hours)
| bin | active | kolona | kolona rate | share of all kolona |
|--|--|--|--|--|
| priority-major | 12315 | 4 | 0.0 % | 0.7 % |
| priority-minor | 1410 | 9 | 0.6 % | 1.5 % |
| TLS | 905 | 569 | 62.9 % | 97.8 % |
| right_before_left | 300 | 0 | 0.0 % | 0.0 % |
| dead_end | 20 | 0 | 0.0 % | 0.0 % |
| all | 14950 | 582 | 3.9 % | 100 % |

### Road class (hours 0-4, edge-hours)
| bin | active | kolona | kolona rate | share of all kolona |
|--|--|--|--|--|
| tertiary | 5671 | 216 | 3.8 % | 37.1 % |
| secondary | 4359 | 178 | 4.1 % | 30.6 % |
| residential | 2146 | 56 | 2.6 % | 9.6 % |
| primary | 930 | 46 | 4.9 % | 7.9 % |
| motorway_link | 648 | 0 | 0.0 % | 0.0 % |
| motorway | 586 | 0 | 0.0 % | 0.0 % |
| secondary_link | 315 | 56 | 17.8 % | 9.6 % |
| unclassified | 191 | 3 | 1.6 % | 0.5 % |
| tertiary_link | 55 | 25 | 45.5 % | 4.3 % |
| primary_link | 23 | 2 | 8.7 % | 0.3 % |
| trunk | 20 | 0 | 0.0 % | 0.0 % |
| living_street | 6 | 0 | 0.0 % | 0.0 % |
| all | 14950 | 582 | 3.9 % | 100 % |

### Lanes (hours 0-4, edge-hours)
| bin | active | kolona | kolona rate | share of all kolona |
|--|--|--|--|--|
| 1 | 12006 | 234 | 1.9 % | 40.2 % |
| 2 | 2299 | 259 | 11.3 % | 44.5 % |
| 3 | 605 | 84 | 13.9 % | 14.4 % |
| 4 | 40 | 5 | 12.5 % | 0.9 % |
| all | 14950 | 582 | 3.9 % | 100 % |


**At 08:00, for contrast:** 53.6 % of kolona is on TLS approaches (67.3 % rate), 27.2 % on minor priority approaches (13.4 % rate) and 28 % on short (< 20 m) non-TLS edges. Kolona in the day has a second, demand-driven component. Kolona at night has only the signal component. The full 08:00 tables are in `/tmp/night-investigation/step1.md`.

**Reading the tables:**
- Night kolona is **not** concentrated on very short edges: < 20 m is only 11 %, and 20–100 m is 75 %. The old `aaf7bb610496` example (a 0.20 m Komenského edge, see research/06) is not the typical case any more.
- It is **not** on minor approaches to priority junctions (1.5 %) or right-before-left junctions (0).
- It is **not** an internal-edge effect: internal edges are not in the browser data. `*_link` classes have high rates but make up 14 % of kolona, and they are signal approaches too.
- It **is** on TLS approaches: 2–3-lane arterials (11–14 % rate) because those are the signalised ones.
- 81 % of night kolona edges carry < 20 veh/h.

## 2 · Is the metric measuring queues? Implied delay per vehicle

Delay = edgeData `traveltime` − lane length / free speed, from DUA `019/hourly.xml`. Values are medians over active edge-hours.

| h | junction | active | kolona | median delay s | p90 delay s | kolona: median delay s | kolona: median free time s | kolona: median net length m | kolona: median flow veh/h |
|--|--|--|--|--|--|--|--|--|--|
| 00 | TLS | 179 | 111 | 5.6 | 27.1 | 11.0 | 1.8 | 23 | 9 |
| 01 | TLS | 177 | 113 | 6.5 | 29.6 | 11.0 | 2.0 | 27 | 9 |
| 02 | TLS | 182 | 114 | 6.0 | 26.3 | 13.0 | 2.0 | 26 | 8 |
| 03 | TLS | 178 | 114 | 6.9 | 30.0 | 10.8 | 2.0 | 25 | 8 |
| 04 | TLS | 189 | 116 | 5.6 | 27.9 | 12.1 | 1.8 | 23 | 14 |
| 00–04 | priority-major | ~2,460 | 0–1 | 0.0 | 0.5–0.8 | – | – | – | – |
| 00–04 | priority-minor | ~280 | 0–3 | 0.0 | 0.6–0.8 | – | – | – | – |
| 00–04 | right_before_left | ~60 | 0 | 0.0 | 1.3–1.8 | – | – | – | – |
| 08 | TLS | 199 | 133 | 7.6 | 32.8 | 10.3 | 2.0 | 27 | 125 |
| 08 | priority-minor | 508 | 68 | 0.2 | 4.1 | 2.8 | 0.6 | 8 | 62 |

SUMO `timeLoss` per vehicle agrees with the computed delay (TLS median 5.5–6.8 s at night). The SUMO lane length of TLS approaches (median 32 m) is shorter than the drawn geometry (median 51 m) because netconvert cuts the joined junction shapes out. 97 of 293 TLS approaches are < 15 m; the SUMO meso docs warn about these when TLS penalties are used.

**Conclusion:** at night a kolona edge is a 25 m stub in front of a signal, used by about 10 veh/h, each waiting about 11 s for green. At 10 veh/h and a 24 s cycle, about 0.07 vehicles arrive per cycle, so no queue can form. The class reflects a constant intersection delay divided by a tiny free travel time. In this model the delay comes from the signal, since priority junctions show 0 s. It is not congestion.

**Signal behaviour at night (variant a, `SaveTLSSwitchTimes` for all 53 programmes, 00–05):**
- 679 signal links; green median 5 s (p10 5, p90 13 s); cycle median 24 s (p10 16, p90 48 s); red share per link ≈ 0.79.
- Per-programme median cycles range from 13 to 79 s.
- The guessed programmes are `actuated` with minDur 5 / maxDur 50 and no phase skipping or rest-in-green. They gap out quickly but still serve every phase, including phases nobody is waiting for.
- Six programmes also log "no controlling detector" for some links.
- The expected random-arrival wait r²/(2C) ≈ 19²/48 ≈ 7.5 s, which matches the measured ~10 s with the meso junction headway added.

## 3 · Experiment: night slice and full day re-simulated

Setup:
- Final base-wd routes `routes/hHH.rou.xml` with the engine options of `simulate.MESO`: `--mesosim --meso-ltm true --meso-junction-control --seed 42 --time-to-teleport 300`.
- Same `net.net.xml`, hourly edgeData (period 3600, excludeEmpty).
- Night slice: h00–h05, end 06:30. Each run takes about 3 s. A full day takes about 35–40 s.

Variants:
- **a**: as built.
- **b**: `--tls.all-off true`.
- **b2**: WAUT switching all 53 programmes to `off` at 0 s and back to `0` at 18,000 s (05:00).
- **c**: `--meso-tls-penalty 1`.
- **c2**: c plus `--meso-minor-penalty 1`.

| variant | h | active | plynulý | kolona | kolona n | kolona on TLS approach | TLS junctions w/ kolona | mean delay on TLS approach s | trip timeLoss s (by departure h) |
|--|--|--|--|--|--|--|--|--|--|
| DUA 019 (published) | 00 / 02 / 04 | 3018 / 2877 / 3263 | 92.4 / 91.6 / 93.4 % | 3.8 / 4.1 / 3.6 % | 115 / 117 / 119 | 111 / 114 / 116 | 56 / 56 / 54 | 9.7 / 10.2 / 9.9 | 24.9 / 24.5 / 29.9 |
| a as built | 00 / 02 / 04 | 3017 / 2876 / 3265 | 94.4 / 92.3 / 91.0 % | 3.8 / 4.0 / 4.0 % | 116 / 116 / 129 | 113 / 113 / 124 | 56 / 56 / 59 | 9.5 / 10.3 / 9.8 | 24.0 / 25.7 / 27.9 |
| b `--tls.all-off` | 00 / 02 / 04 | same | 99.0 / 97.5 / 95.9 % | 0.1 / 0.1 / 0.2 % | 4 / 4 / 7 | 0 / 0 / 3 | 0 / 0 / 2 | 0.0 / 0.1 / 0.5 | 6.2 / 7.3 / 9.1 |
| b2 WAUT off 00–05 | 00 / 02 / 04 | same | 99.0 / 97.5 / 95.9 % | 0.1 / 0.1 / 0.2 % | 4 / 4 / 7 | 0 / 0 / 3 | 0 / 0 / 2 | 0.0 / 0.1 / 0.5 | 6.2 / 7.3 / 10.7 |
| c tls-penalty 1 | 00 / 02 / 04 | same | 93.5 / 91.9 / 90.3 % | 5.3 / 5.6 / 5.2 % | 159 / 160 / 168 | 155 / 159 / 163 | 62 / 62 / 63 | 36.3 / 36.4 / 34.3 | 78.5 / 80.5 / 109.6 |
| c2 + minor-penalty 1 | 00 / 02 / 04 | same | 86.4 / 84.5 / 82.6 % | 8.2 / 8.9 / 8.8 % | 248 / 256 / 287 | 155 / 159 / 163 | 62 / 62 / 63 | 36.3 / 36.4 / 34.3 | 81.2 / 83.3 / 112.5 |

Every hour of every variant is in `/tmp/night-investigation/step3.md`.

**Observations:**
- **a reproduces the published DUA iteration**, to within seed and insertion noise.
- **b and b2 are identical for 00–04.** The `off` programme works in meso 1.28 through a WAUT: no switch events are logged before 05:00, and links behave as `O`/`o` priority links.
- **`--tls.all-off` cannot be limited in time.** Once 05:00 demand arrives (6,174 trips/h), b gets 33 jam teleports (17 in hour 5, 16 in hour 6), on internal lanes of joined clusters such as `:cluster_25756522_26291120_2` and `:25756525_3`. b2, which switches back at 05:00, has 0 teleports. Use WAUT, not the global option.
- **`--meso-tls-penalty 1` makes things worse:**
  - About 36 s of delay per TLS approach, about 90 jam teleports, and +55 s of trip time loss.
  - The formula p·(r²+r)/(2C) works on the programmes' nominal red times. The nominal cycle is 90 s (median of `duration`), not the ~24 s the actuated logic runs at night. This is an inference from the formula and the programme data.
  - It also takes precedence over junction control, and the docs warn about TLS edges < 15 m (97 here).
  - `--meso-minor-penalty` adds kolona on minor links. Neither option is a fix.

### Full day with the recommended WAUT (off 22–05 and off 23–05; signals as built otherwise)

| h | kolona n: on / off22 / off23 | kolona on TLS approach: on / off22 | TLS junctions w/ kolona: on / off22 | trip timeLoss s: on / off22 / off23 |
|--|--|--|--|--|
| 00 | 116 / 4 / 4 | 112 / 1 | 56 / 1 | 24.5 / 5.9 / 5.9 |
| 02 | 121 / 2 / 2 | 118 / 0 | 60 / 0 | 24.0 / 4.8 / 4.8 |
| 04 | 122 / 7 / 7 | 114 / 1 | 54 / 1 | 29.8 / 11.7 / 11.7 |
| 05 | 163 / 166 / 166 | 128 / 128 | 61 / 61 | 48.3 / 47.7 / 47.7 |
| 08 | 250 / 251 / 251 | 137 / 138 | 62 / 62 | 74.8 / 73.9 / 73.9 |
| 17 | 296 / 305 / 305 | 147 / 146 | 63 / 65 | 77.0 / 77.7 / 77.7 |
| 22 | 163 / 40 / 155 | 130 / 11 | 58 / 6 | 40.9 / 20.5 / 37.9 |
| 23 | 139 / 21 / 22 | 129 / 5 | 58 / 4 | 33.5 / 12.7 / 12.6 |

Teleports: as built 1 (at 15 h), off22 0, off23 0. Every vehicle arrives in both WAUT runs. Daytime hours stay within ±5 % noise (all 24 h are in `/tmp/night-investigation/step3day.md`).

## 4 · Sources

**Olomouc, real night signal operation:**
- Parkovací politika města Olomouce – Analytická část (HaskoningDHV for ÚHA Olomouc, June 2020), §12.1 "Světelně signalizační zařízení":
  - "Město vlastní 42 řadičů SSZ … v provozu 37 řadičů a 5 je záměrně vypnuto nebo nejsou funkční."
  - "SSZ jsou provozována přes většinu dne, zapnutí probíhá mezi 4–8 hodinou ranní a vypnutí mezi 18–24 hodinou večerní dle místně obvyklých intenzit."
  - Also: "Některé SSZ … dynamické řízení … část pořízená před rokem 2007 má pouze pevný signální plán", and the traffic control centre coordinates 42 signalised junctions.
  - https://www.olomouc.eu/administrace/repository/gallery/articles/26_/26272/parkovaci_politika_olomouc-analyza4prilohy.cs.pdf
- City press release "Silniční piráty zastaví noční celočervená": at least one junction (by the Hodolany theatre) runs a night all-red, demand-actuated plan instead of switching off. So not every signal goes to flashing amber. https://www.olomouc.eu/media/tiskove-zpravy/17136

**Not found:** a per-junction night schedule from TSMO, Invipo or DPMO (chytra.olomouc.eu has no public schedule). A web-search summary claimed that some Jeremenkova junctions are permanently on flashing amber (olomouc.eu "Vyžádané informace 2023"), but I could not confirm this in the page text. It would be worth asking TSMO or the Magistrát odbor dopravy for the controller list with operating hours.

**SUMO:**
- Meso junction model, `--meso-junction-control`, TLS penalty formula and the < 15 m warning, `meso.tls.control` exemption, `--meso-minor-penalty`: https://sumo.dlr.de/docs/Simulation/Meso.html#junction_model
- Traffic lights: "Switching TLS 'off'" (programme `off`, `--tls.all-off`, link states `O`/`o`, which then behave like a priority junction) and WAUT definitions: https://sumo.dlr.de/docs/Simulation/Traffic_Lights.html#switching_tls_off and #defining_program_switch_times_and_procedure

## 5 · Causes, ranked

1. **The per-edge speed ratio turns a normal intersection delay into "kolona" (metric artefact).** About 11 s of red wait on a 25 m signal stub gives a ratio of about 6 at any demand, and the share on TLS approaches is the same at 02:00 and 08:00 (63 % vs 67 %). This is the dominant cause, and it also inflates daytime kolona on TLS approaches.
2. **The model runs every signal 24 h, and the actuated programmes cycle with no demand** (24 s cycle, 79 % red per link). Olomouc signals are off from 18–24 h until 4–8 h at most junctions. With signals off, the remaining night kolona is 1–7 edges.
3. **Ruled out as night causes:** minor approaches to priority junctions (1.5 % of night kolona), very short (< 20 m) edges (11 %), right-before-left junctions (0), teleports (0 at night) and demand (8–14 veh/h on kolona edges). The daytime minor-approach component (27 % of kolona at 08:00) is a separate topic.

## 6 · Recommended fixes

**B. UI threshold** (UI only, no rerun; about 30 min including the legend text).
- Show kolona/pomalý only when flow ≥ 60 veh/h, and cap lower-flow edges at zhuštěný. Keep the planned grey for < 20 m or < 5 veh/h.
- Kolona edges per rule, computed on base-wd.json:

| rule | 00 h | 02 h | 04 h | 08 h | 17 h |
|--|--|--|--|--|--|
| current | 116 | 117 | 119 | 250 | 297 |
| U1 grey < 20 m or < 5 veh/h (planned) | 74 | 79 | 91 | 161 | 182 |
| U2 ratio over max(L, 150 m) | 77 | 89 | 86 | 130 | 144 |
| U2 ratio over max(L, 300 m) | 52 | 54 | 57 | 71 | 87 |
| U3 pomalý/kolona only if ≥ 60 veh/h | 0 | 0 | 2 | 177 | 208 |
| **U1 + U3** | **0** | **0** | **1** | 115 | 132 |

- The trade-off: U3 is a heuristic. Its rationale is that below about 1 vehicle per minute there are less than ~0.5 arrivals per red, so no queue can exist. The proper long-term metric is delay per vehicle or per street segment, possibly aggregated over approach + junction, not a ratio over a stub edge.

**A. Night signals off with a WAUT, 23→05** (22→05 is an option; per-junction times once TSMO data exists).
- Effort is about 1–2 h of code: generate `tls-night.add.xml` from the net's tlLogic IDs (as in `/tmp/night-investigation/run.py`) and pass it with `-a`. It is needed in three places:
  1. The base re-simulation that writes `base-*.json`.
  2. Every day-run and control in `dayrun.py` (otherwise the closure deltas compare different signal regimes).
  3. Ideally `duaIterate` too (`--additional`).
- **Rebuild needed:**
  - Cheapest consistent path, about 10 min of compute: re-simulate the existing final routes per day type with the WAUT (≈ 40 s each, measured), rewrite the 3 base-*.json, bump `dayrun.CACHE_VERSION` and re-warm the closure caches.
  - Routes stay those of the signals-on equilibrium. That is acceptable because the night network is uncongested and daytime hours are unchanged (table above).
  - Full DUA re-assignment with the WAUT: base-wd took 2,826 s (≈ 47 min, `run.json runtimeS`) per day type, × 3 day types, with at most 2 concurrent SUMO processes. **Not before 10:30.**
- Caveat: switching all 53 programmes off is a simplification. Some junctions run night all-red or demand plans (Hodolany), and tram priority signals may stay on.

**C. Not recommended:** `--meso-tls-penalty` or `--meso-minor-penalty` (worse, see §3). Better actuated programmes (rest-in-green on the main road, phase skipping; `--tls.actuated.*` / netconvert `--tls.default-type` options) would reduce daytime TLS delay too, but they need a network rebuild plus a full DUA for all day types. That is post-hackathon.

**For 10:30:** apply B (UI only) now. Do A as the cheap re-simulation if there is a free 30 min slot for the code change and the cache re-warm. Otherwise present A's numbers from this report as the confirmed explanation.

## Reproduce

Scripts are in `/tmp/night-investigation/` (scratch). Run them from `apps/sim/pipeline` with `uv run python …`.

```sh
cd apps/sim/pipeline
uv run python /tmp/night-investigation/prep.py        # edge table: geometry length, net length, end-junction type, link states, TLS programmes
uv run python /tmp/night-investigation/analyse.py     # §1 tables (optionally pass base-sat.json / base-sun.json)
uv run python /tmp/night-investigation/waits.py ../data/work/sim/base-wd/dua/019/hourly.xml 0,1,2,3,4,8,17   # §2
uv run python /tmp/night-investigation/run.py a b b2 c c2          # §3 night slice, ~3 s each
uv run python /tmp/night-investigation/run.py 24 day day-off22 day-off23   # full day, ~40 s each
uv run python /tmp/night-investigation/compare.py; uv run python /tmp/night-investigation/compare_day.py; uv run python /tmp/night-investigation/ui_rules.py
```

Core sumo call (variant b2):

```sh
sumo -n ../data/work/sim/base-wd/net.net.xml -r routes/h00.rou.xml,…,h05.rou.xml -a add.xml \
  --mesosim --meso-ltm true --meso-junction-control --seed 42 --time-to-teleport 300 --begin 0 --end 23400
```

`add.xml` contains the hourly `edgeData` plus:

```xml
<WAUT id="night" refTime="0" startProg="0">
  <wautSwitch time="0" to="off"/><wautSwitch time="18000" to="0"/><wautSwitch time="82800" to="off"/>
</WAUT>
<wautJunction wautID="night" junctionID="<each tlLogic id>"/>
```
