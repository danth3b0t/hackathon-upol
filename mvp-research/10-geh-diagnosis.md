# 10 · Why the base model fails GEH, and what would fix it

Investigated 22 Nov 2026, about 45 min. Read-only. Data:
- `apps/web/public/data/geh.json` (run `3f4694fdfde4`, weekday, internal ×2) and `traffic/base-wd.json`;
- `sensors.json`, `network.geojson`, `apps/sim/data/work/sim/base-wd/{net.net.xml,routes/}`;
- `apps/sim/data/work/demand/{summary,zones,trips}`;
- the archive parquet files (Invipo detectors and layout, ŘSD 2025).

Scripts are in `/tmp/geh-diagnosis/a1…a12.py`. SUMO was not run.

Tags:
- **[V]** verified in a file or source I opened.
- **[M]** measured by my scripts on repo data.
- **[U]** inference, estimate or unverified.

Unless stated otherwise, GEH figures are cars-adjusted (counts × 0.85), weekday 06–20 h, on the 33 development counters (462 counter-hours).

## Executive summary

1. **The failure is mostly spatial under-loading of urban roads, not a global level error.** [M]
   - The best uniform scaling of all model flows reaches only **28.4 %** GEH < 5 (at ×1.5).
   - Scaling each counter to its own volume (an oracle) would reach **67 %**.
   - 85 % of ΣGEH² is between-counter level error. The spread of log(M/C) across counters has sd 0.99, i.e. about a factor of 2.7.
2. **The counter set is a sample of one corridor.** [M]
   - 25 of the 33 counters are approaches at only 6 Invipo junctions.
   - **210 of the 462 counter-hours (45 %) come from three junctions on or next to the I/35 urban arterial**: 133 Schweitzerova × Zikova, 137 Foerstrova × Na Vozovce and 138 Albertova × Štítného.
   - There the model carries **0.22** of the counts and only **4.8 %** of hours pass. All other counters: ratio 0.73, **39.7 %** pass.
3. **The I/35 arterial chain (Velkomoravská – Foerstrova – Tovární) carries only about a quarter of its counted traffic.** [M]
   - On 8 ŘSD sections the model carries 52k veh-km/day against 203k counted, a ratio of **0.26**. Section 7-5382 has 10.5k cars/day modelled vs 35k counted.
   - The city's own 2025 model shows 16 sections above 30k cars/day [V]. Our model has no non-motorway section near that; its busiest named urban edges carry about 10–12k/day per direction [M].
4. **Cause A, supply: guessed signal programmes throttle the chain's key junctions.** [M]
   - netconvert's `--tls.join` produced **five "joinedS" programmes** that serve one movement at a time, with 8–16 phases and **272–343 s cycles**: 135 Pražská × tř. Míru, 138 Albertova, 122 Velkomoravská × Schweitzerova, 114 Tovární × Rolsberská and 101 Palackého.
   - At 08 h their approaches run at a median **4–9 % of free speed**, against a median 45 % at the other signals.
   - Example: Foerstrova into 138 runs at **3–5 km/h from 05 to 22 h even at 15–50 veh/h**. At 23–04, when the signals are switched off, it runs at 47–52 km/h. The queues come from the programme, not from demand.
   - DUA then routes around these junctions.
5. **Cause B, demand: too little urban vehicle-km.** [M]
   - Interior non-motorway ŘSD sections carry **0.68** of counted veh-km in the model, and still 0.77 with the I/35 chain excluded.
   - The deficit on under-loaded sections is 448k veh-km/day. The surplus on over-loaded ones is only 48k. Diversion therefore explains a small part; most of the traffic is simply missing.
   - **Internal car trips average 2.1 km on the network**, against the 4.0 km survey target that the gravity β was fitted to (on skim distance).
   - Internal trips make up only **7 % of modelled veh-km** (≈ 0.19 of 2.63 M).
6. **The "motorway ring = 45–49 % of veh-km" figure is a symptom, not an over-assignment.** Interior D35/D46/D55 sections are at **0.92** of counts and the gateways at 1.03 [M]. The ring looks dominant because urban veh-km is missing.
7. **The counters are not the problem.** [M/V]
   - Invipo levels agree with ŘSD: Foerstrova is about 15.4–15.8k per direction in 06–20 h, against ŘSD 7-5381 at about 15.7k per direction per day.
   - The aggregation code is conservative: it takes the maximum over positions on a lane and counts missing 10-minute records as 0. Counts are therefore slightly low, not inflated.
   - Car share: 0.85 is a little low for the city. Urban ŘSD sections are at 0.86–0.92, and the city model's OA share has a median of 0.90. Switching to 0.90 would make the fit slightly worse, not better.
8. **The time of day is a secondary error.** [M]
   - Model shares are too low in the morning (07 h: 6.0 % vs 8.6 %) and too high in the evening (18 h: 9.6 % vs 6.0 %).
   - Even with perfect per-counter levels, a third of the hours would still fail.
9. **Ranked fixes (gain per effort):**
   - (1) Replace the five joinedS programmes and review the other badly throttled junctions [S–M].
   - (2) Fit β on routed internal distance [S].
   - (3) Add the missing urban demand segments [M].
   - (4) Use the city's Dopravní model 2025 section loads as extra daily targets [S–M].
   - (5) Regularised Optuna factor fit [M].
   - (6) Fit the profile shape [S].

   Realistic in-sample range after 1–6: **≈ 40–60 %** [U]. Reaching 85 % needs real signal plans plus matrix estimation on much denser counts. That is not hackathon scope.
10. **What we can say at the demo:**
    - "Traffic entering and leaving the city and on the motorway ring is close to the counts."
    - "Volumes on the main urban arterial are about ¼ of the counts, so closure impacts there are understated."
    - "GEH < 5 in 24 % of hours against the 85 % target. The one calibration factor is in-sample; on held-out halves of mixed sites it gives 19–29 %."

## 1 · Error decomposition

### 1.1 By source, location, road class and corridor [M] (`a12.py`, `a5.py`)

| Group | Counter-hours | Model ÷ counts (cars) | GEH < 5 | Median GEH |
|---|---|---|---|---|
| **All** | 462 | 0.436 | **23.8 %** | 10.7 |
| EnCLOD (8 cross-sections) | 112 | 0.93 | 60.7 % | 2.9 |
| Invipo (25 approaches, 6 junctions) | 350 | 0.33 | 12.0 % | 13.0 |
| **I/35-corridor junctions 133/137/138** | **210** | **0.22** | **4.8 %** | 17.1 |
| All other counters | 252 | 0.73 | 39.7 % | 7.3 |
| Edge class secondary | 126 | 0.24 | 8.7 % | 16.1 |
| primary | 28 | 0.61 | 0 % | 11.7 |
| tertiary | 154 | 0.57 | 27.3 % | 10.8 |
| residential | 154 | 0.52 | 37.0 % | 7.8 |
| Centre (< 1.2 km from Horní nám.) | 182 | 0.39 | 24.2 % | 11.5 |
| Inner (1.2–2.5 km) | 182 | 0.46 | 29.7 % | 9.9 |
| Outer (> 2.5 km) | 98 | 0.53 | 12.2 % | 11.6 |
| Observed < 100 veh/h | 107 | 1.07 | 57.9 % | – |
| 100–300 veh/h | 168 | 0.44 | 10.7 % | – |
| 300–600 veh/h | 85 | 0.40 | 11.8 % | – |
| ≥ 600 veh/h | 102 | 0.40 | 19.6 % | – |

**Per junction:**

| Invipo junction | Counter-hours | Ratio | GEH < 5 |
|---|---|---|---|
| 129 Železniční × Chválkovická + 137 Foerstrova | 98 | 0.32 | 5.1 % |
| 138 Albertova | 98 | 0.27 | 5.1 % |
| 133 Schweitzerova × Zikova | 56 | 0.22 | 0 % |
| 211 Jižní | 28 | 0.66 | 28.6 % |
| C113 Hraniční | 56 | 1.22 | 39.3 % |
| 119 Kosmonautů | 14 | 0.34 | 14.3 % |

Location (centre, inner, outer) does not separate the error. The corridor and the junction do [M].

### 1.2 Bias vs scatter [M] (`a5.py`)

| Test | GEH < 5 |
|---|---|
| As published | 23.8 % |
| Global factor ×1.5 / ×2 / ×3 | 28.4 / 24.0 / 18.6 % |
| Per-junction or EnCLOD-site level oracle | 41.8 % |
| **Per-counter level oracle** (the ceiling for any pure level fix) | **67.1 %** |

- Per counter, log(M/C) has mean −0.94 (ratio 0.39) and sd 0.99. Hourly residual after the level fix: sd 0.75 in log.
- Of ΣGEH², 12 % is removed by the best global factor and 85 % by per-counter levels.
- **Reading:** the bias is large but not uniform. It is a mis-distribution between corridors plus a missing level, so a global factor cannot fix it (as the split-sample check also shows).

### 1.3 By hour [M]

| h | 06 | 07 | 08 | 09–14 | 15 | 16 | 17 | 18 | 19 |
|---|---|---|---|---|---|---|---|---|---|
| Ratio, all | 0.33 | 0.36 | 0.40 | 0.43–0.46 | 0.45 | 0.47 | 0.44 | 0.49 | 0.50 |
| Ratio, EnCLOD | 0.91 | 0.85 | 0.77 | 0.92–1.01 | 0.92 | 0.95 | 0.85 | 1.11 | 0.97 |
| Ratio, Invipo | 0.24 | 0.26 | 0.31 | 0.33–0.35 | 0.35 | 0.36 | 0.35 | 0.35 | 0.39 |
| Model share of the 06–19 total (mean over counters) | 4.4 | 6.0 | 6.1 | 5.9–7.4 | 9.5 | 9.1 | 9.2 | **9.6** | 7.3 |
| Observed share | 6.0 | **8.6** | 7.6 | 6.6–8.2 | 9.3 | 8.5 | 7.1 | **6.0** | 4.4 |

The morning peak is under-represented and the evening is too heavy. The profile is in-sample from these sensors, so the distortion probably comes from the return-home split (Brno shares) and from vehicles held in the throttled junctions [U].

### 1.4 Direction [M]

Both directions are under-loaded. There is no consistent directional bias:
- Foerstrova at 137, SZ approach: 34 vs 1,025 veh/h. JV approach: 197 vs 1,052.
- At C113 the side arms are over-loaded (Hraniční V 2.9×) while Čajkovského JZ is at 0.18.

EnCLOD sites are two-way, so they cannot test direction.

### 1.5 Is it under-assignment, parallel routes or counters?

| Hypothesis | Evidence | Verdict |
|---|---|---|
| Global under-assignment | Cordon 1.03 (in-sample) and ring 0.92, but urban ŘSD veh-km 0.68 and Invipo 0.33 | **Partly.** It is urban under-assignment, not global [M] |
| Diversion to the motorway ring | Interior motorway sections at 0.92. Surplus on parallel radials 48k veh-km against a 448k deficit | **Minor** for the ring. Local diversion around the throttled I/35 junctions is real (7-4770 ×2.46, 7-1923 ×1.52, 7-1932 ×1.39) [M] |
| Counter or matching problems | Invipo matches ŘSD. The aggregation is conservative | **Minor** (§2) [M] |

## 2 · Counter checks

| Check | Finding | Tag |
|---|---|---|
| Plausibility vs ŘSD | Foerstrova arms at 137/138 carry 15.4–15.8k in 06–20 h. Section 7-5381 has 25.4k cars AADT, i.e. 28.6k vehicles; ×1.1 ÷ 2 ≈ 15.7k per direction per day. Consistent | M |
| Several positions on one lane | `lane_key` treats D V A ⟨position⟩⟨lane⟩ as one lane and takes the hourly max over positions. The layout geometry confirms this naming: DVA11 and DVA12 sit side by side, about 21 px apart, while DVA11→DVA21 runs 130 px along the arm. 59 positions are collapsed. A max cannot double-count; at worst it misses lane changes | V/M |
| Groups summed onto one edge (e.g. VA+VE, VB+VF+VJ) | The extra groups are small (600–900/day per detector) next to the main groups (5–8k). Summing them risks about +5–10 % if a group really sits on an adjacent edge. Not enough to explain a ratio of 0.2–0.3 | M/U |
| Turn vs approach | Approach semantics: all lanes of an arm are summed, and the model uses the same approach edge. No turn counts are used | V |
| 10-min ×6 and `vehicles_per_hour/6` | `vehicles` is null only at C113 (15–18 % of records, filled with veh/h ÷ 6). One detector there shows a 10-min maximum of 150 (≈ 900/h), a possible spike | M |
| Zero-dropping | A detector-day counts as live at ≥ 60/84 daytime records, and a missing record counts as 0. Some detectors miss 5–12 % of records, which biases counts **down** by up to about 10 % on those lanes | M |
| Matching | Invipo snaps lie within 6 m with ≤ 30° heading error. Controllers 126, 128 and 136 are rejected for rotated layouts | V |
| Matching limits at EnCLOD | Peškova (0.31) and Fischerova (0.20) are minor streets that get almost no trips from the 61 microzones. Zone granularity, not a matching error | M |
| Car share 0.85 | Median O/SV over the 99 ŘSD sections. Urban interior sections: 0.86–0.92. City model 2025 OA/(OA+LNV+TNV): median **0.90** (p10 0.88, p90 0.91, 228 sections). A 0.90 adjustment raises C by 6 % and changes GEH by less than 1 pp, for the worse | M/V |
| Sample design | 25 of 33 counters sit at 6 junctions, and 196 counter-hours at just two (137, 138). Neighbouring approaches share traffic, so the effective sample is small | M |

## 3 · Demand

| Item | Value | Comment | Tag |
|---|---|---|---|
| Residents | 105,832 | – | V |
| Resident car-driver trips | 50,114 (= 2.37 × 0.27 × 0.74) → **0.47 per resident per day** | Driver share is transferred from Brno. Typical Czech cities of 100k: about 0.5–0.8 per resident [U] | V / U |
| Internal trips (prior → shipped) | 44,346 → **88,692** (×2) | – | V |
| Intrazonal internal trips | 5,379 (12 % of internal) | **Routed on the network**, not dropped | M |
| Gravity β | 0.213/min, fitted so that the skim mean = 4.0 km | The skim includes access and egress (DETOUR 1.3, 30 km/h) | V |
| **Routed internal trip length** (h07, h08, h16 routes) | **2.11 km**; 1 % on motorway | About half the target. Likely cause: the skim's access and egress terms plus intrazonal and neighbouring-zone trips. Fit β on routed distance instead | M / U for the cause |
| Inbound / outbound | 66.8k each; routed 13.6 km; 61 % touch the motorway | Cordon calibrated to ŘSD (19 gateway sections: median 1.03, 84 % within ±15 %, in-sample) | V/M |
| Through | 23.4k; 26.5 km; 100 % motorway | Only motorway gateways at 50 %, trunk/primary at 15 %. No through-city trips via I/35 | V/M |
| Veh-km by kind | Internal ≈ 0.19 M (7 %), inbound + outbound ≈ 1.82 M, through ≈ 0.62 M; total 2.63 M | Internal traffic is almost absent from the network | M |
| Not modelled | Visitors' and in-commuters' trips inside the city, business and service car trips, vans (LNV ≈ 7 % in the city model; removed from counts by the car adjustment) | Listed in summary.json assumptions | V |
| Departure profile | Sensor mean shape × Brno return-home shares | Model too low at 07 h, too high at 17–19 h (§1.3) | M |

**Missing vehicle-km (estimate):**
- On interior ŘSD non-motorway sections: **0.36 M veh-km/day** (model 0.77 M vs counted 1.13 M) [M]. 42 % of that sits on the 8 I/35-chain sections (150k).
- On municipal roads that ŘSD does not count: Invipo shows 0.33 of counts and the city model's 228 sections show arterials of 20–40k. That suggests another 0.2–0.8 M [U].
- **Total ≈ 0.6–1.2 M veh-km/day**, i.e. urban non-motorway veh-km would rise by about 45–90 % [U].
- Even doubling internal trip length at the current trip count adds only about 0.17 M [M/U]. Demand **segments** are missing, not just length.

## 4 · Assignment and network

**Signal programmes.** All 53 programmes are actuated, guessed by netconvert (`--tls.guess-signals --tls.join --tls.default-type actuated`, `network/build.py`) [V]. The table lists the junctions with the slowest approaches at 08 h [M] (`a9.py`, `a10.py`):

| Junction | Programme | Cycle (nominal) | Links | Approach speed ÷ free (median) | Approach flow, veh/h |
|---|---|---|---|---|---|
| 135 Pražská × tř. Míru (Foerstrova) | joinedS, 10 green phases | 343 s | 22 | **0.04** | 2,005 |
| 101 Palackého × Legionářská | GS, 16 phases | 309 s | 26 | 0.09 | 360 |
| 138 Albertova × Štítného (Foerstrova) | joinedS, 8 single-movement greens of 31 s | 272 s | 26 | **0.07** | 1,089 |
| 122 Velkomoravská × Schweitzerova | joinedS | 272 s | 24 | **0.07** | 2,009 |
| 114 Tovární × Rolsberská | joinedS | 272 s | 20 | **0.05** | 2,177 |
| 104 Polská × 17. listopadu | GS | 90 s | 7 | 0.05 | 1,082 |
| 111 Velkomoravská × Rooseveltova | joinedS | 90 s | 30 | 0.11 | 2,630 |
| 133 Schweitzerova × Zikova | GS | 90 s | 12 | 0.13 | 313 |
| 130 Komenského × Husova | GS | 90 s | 12 | 0.16 | 1,601 |
| 105 Kosmonautů × Wittgensteinova | GS | 90 s | 16 | 0.17 | 1,390 |
| *Median of all other signals* | – | 90 s | – | *0.45* | – |

At 138 the approaches run at 1–5 km/h all day, at 15–250 veh/h. At 23–04, when the signals are off, the same approaches run at 46–52 km/h at 5–20 veh/h [M]. Real throughput on Foerstrova at 138 is about 800–1,000 veh/h per direction, against a model approach throughput of 30–50 veh/h. This is a **supply artefact on the main arterial chain**. DUA reacts rationally: it routes through traffic around these junctions.

**Other checks:**
- **Speeds and limits:** urban arterials run at 45–48 km/h on 50 km/h limits, and Velkomoravská at 65–68 km/h on 70 km/h [M]. These are plausible OSM limits. There is no evidence that free speeds pull traffic to the ring: the ring is at 0.92 of counts, not above.
- **45 edges** of 40 m or more run below 25 % of free speed at 08 h; 41 of them are signal approaches [M].
- **Route-choice convergence:** not examined in depth. It is secondary: with 270–340 s cycles, any converged DUA avoids these junctions.

## 5 · Practice and literature

| Reference | What it says | Tag |
|---|---|---|
| TAG M3.1, TfNSW | ≥ 85 % of links GEH < 5 (TAG accepts either GEH < 5 or its flow band, e.g. ±15 % for 700–2,700 veh/h). Validation on independent data | V (research 04) |
| Czech contracts | ≥ 85 % of profiles GEH < 5 (MD methodology 2017, Chrudim, Uherské Hradiště). Břeclav SUMP ≥ 70 %. Olomouc's 2025 model contract has no GEH clause | V (research 04) |
| Ingolstadt whole-city SUMO | Median GEH 2.4–4, in-sample only | V (research 02) |
| Munich SUMO meso, real counts | WAPE 0.32–0.37 overall, 0.40–0.48 non-motorway, after demand and supply calibration | V (research 02) |
| Caltrans SUMO study | 50 % of locations GEH < 5 before calibration → about 91 % after | U (search summary only) |
| routeSampler | Fits counts quickly (in-sample probably 70–85 %) but fixes routes: Berlin saw "very localized rerouting", Hammersmith R² 0.24–0.39. Diagnostic only, not for closure runs | V (research 02/03) |
| cadyts | Changes route-choice probabilities to fit counts, which corrupts the diversion we want to predict. Skipped | V (research 03) |
| AequilibraE | IPF and gravity, **no ODME module** (as checked in research 03) | V (research 03) |
| Optuna / BO | Works with ≤ 150 dimensions; 5-coefficient structured models beat cell-wise OD out of sample | V (research 02) |

My reading: 85 % in Czech practice is reached by macroscopic models (Visum/Omnitrans-type) with matrix correction on many profiles and real signal data. Uncalibrated open-data SUMO city models usually land in the 10–40 % range [U]. **24 % is typical for the build stage, not a sign of a broken pipeline.** The one structural defect found here (§4) is the exception.

## 6 · Ranked causes

1. **Junction throttling on the I/35 chain** from guessed and joined signal programmes (§4). It dominates the headline because 45 % of counter-hours sit at those junctions [M].
2. **Missing urban demand:** internal trips are too short on the network (2.1 vs 4.0 km), there are few resident car-driver trips, and visitor, business and service segments are absent. The result is 0.68 of urban ŘSD veh-km [M/U].
3. **Time-of-day shape:** AM too low, PM too high. This caps the result even with perfect levels (67 %) [M].
4. **Zone granularity:** 61 microzones leave minor streets such as Peškova and Fischerova almost empty [M].
5. **Counter set and metric:** clustered sites and strict GEH at 800–1,000 veh/h. The car share is slightly low. This is not a model error, but it shapes the score [M].

## 7 · Improvement options (expected GEH < 5 gain, cars, 06–20, development counters)

| # | Option | Effort | Expected gain | Confidence and risk |
|---|---|---|---|---|
| 1 | **Fix the throttled signals.** Rebuild with `--tls.join-exclude` for the 5 joinedS clusters, or hand-write 2–4 phase programmes (90 s, opposite approaches together) for 135, 138, 122, 114 and 111. Check 104, 130 and 105 the same way. One netconvert run + 1 DUA (~13 min) + GEH | S–M | **+3–10 pp** alone. Unlocks the rest, because the chain counters stay low until demand rises | M on the mechanism, U on the size. A network change invalidates cached bases and the night-signal WAUT |
| 2 | **Fit β on routed internal distance** (or drop the access term from the distance skim), then re-fit the internal factor. It should fall below ×2 | S | +2–6 pp | U. Sensitive to zone loading |
| 3 | **Add missing demand segments**: visitors' and in-commuters' intra-city trips, business and service cars, a non-commute external share attracted by jobs and retail. Check against the city model's trip totals if it can be obtained | M | +5–15 pp with #1–2 | U |
| 4 | **New targets:** digitise ~40 key sections from the city's Dopravní model 2025 maps (OA per section, public PDF) as daily screenline targets beside interior ŘSD. Report screenlines (geh.json currently says "insufficient") | S (40 sections) – M (all 228) | 0 pp directly. Makes #5 identifiable and gives an independent check | V that the data exists; it is model output, not counts |
| 5 | **Regularised factor fit** (Optuna, 8–15 factors: internal level, β, gateway groups, through, 2–3 profile parameters). DUA in the loop, Invipo junctions held out, as in research 02 step 2 | M (100–300 meso runs; CPU-heavy) | +10–20 pp over #1–3. Realistic ceiling **≈ 40–60 % in-sample** | U. Must be reported in and out of sample |
| 6 | **Profile shape:** re-derive the return-home split or fit the shoulder parameters | S | +2–5 pp | U |
| 7 | **Matrix estimation on counts** (routeSampler-style LP, or a Visum TFlowFuzzy-type correction of the 125-zone OD under a prior) | L | Could reach 70–85 % in-sample | High risk of over-fitting and of breaking diversion behaviour (research 02). Diagnostic only |
| 8 | **Reporting only:** site-weighted score (per junction), TAG flow-band criterion, car share 0.90 per city model, held-out score | S | 0 pp model; honest framing | – |

Do #1 first. It is the only defect that is clearly a bug and not an approximation. Then #2 and #4. #5 only after #1–4.

## 8 · What to say at the demo

- The model reproduces traffic **at the city boundary**: ŘSD gateways median 1.03, but these are in-sample. On the **D35/D46 motorway ring** it is within 10 % (interior sections 0.92).
- On local streets with EnCLOD counters, 61 % of hours are within GEH 5.
- **The main urban arterial (Velkomoravská – Foerstrova) carries about a quarter of the counted traffic.** Two causes:
  - automatically generated signal plans at five large junctions;
  - missing intra-city demand.
- So impacts of closures on or next to that corridor are **understated**.
- Headline: **GEH < 5 in 24 % of counter-hours** against the 85 % guideline. The single calibration factor (internal ×2) was chosen on these same counters. On held-out halves of mixed sites it gives **18.8–28.6 %** (uncalibrated: 13.8–14.7 %). Fitted on EnCLOD and scored on Invipo, it gives 12.0 % (`meta.validation`).
- Suggested Czech line: *„Model zatím sedí na vjezdech do města a na dálničním obchvatu, ale na Velkomoravské a Foerstrově ukazuje zhruba čtvrtinu skutečného provozu. Výsledky uzavírek tam berte jako dolní odhad.“*

## 9 · What to request from the city

1. **Signal plans** for the ~53 controllers (phase sequence, cycle, green splits, coordination), above all 135, 138, 122, 114, 111, 104 and 101. If the city has nothing else, Invipo or ELTODO programme exports.
2. **Dopravní model 2025** as GIS: section loads OA/LNV/TNV with IDs, the zone system, the OD matrices (IAD, by period if any), trip-generation parameters, and the calibration report (which counts were used, the GEH reached).
3. **Invipo detector-to-lane mapping** (stop-line vs strategic positions, lane per detector), turning counts where they exist, and corrected layouts for 126, 128 and 136.
4. **Directional junction counts** from city surveys (směrové průzkumy) on the I/35 chain, to serve as an independent held-out set.
5. **Kam dojíždíme / mobile-operator OD** at city-district or ZSJ level, with hourly presence, for external and visitor demand. Municipality level is already public.
6. **PUMMO 2025 survey microdata** (trip length by mode, driver/passenger split, purpose by hour) to replace the transferred Brno shares.
