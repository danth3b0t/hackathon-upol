# Demo draft-closure candidates

## Final seeds for engine CACHE_VERSION 6 (night signals off 23–05), 22 Nov 2026 04:20

Engine frozen at `4989406`. With signals off at night, seeded **Palackého** (both edges, 8–16) **gridlocks** weekdays
(4,285 teleports, about 5 min per run), so it is shortened too. All three approved background closures:

| Closure | Edges | Hours | Weekday day state: teleports | Own assessment (weekday) |
|---|---|---|---|---|
| Oprava povrchu vozovky – Holická | `["10795084", "243042028"]` | (7, 18) | 4 | +16.4 veh·h, 30 lost, D-16 |
| Výměna kabelového vedení – Velkomoravská | `["4258713#2"]` | (7, 18) | 2 | −1.3 veh·h, 9 lost, D-16 |
| Oprava chodníku a obrubníků – Palackého | `["1417870030", "1417870032"]` (unchanged) | **(9, 15)** | 3 | +35.2 veh·h, 12 lost, D-16 (3.8 h vs 3.5 h) |

The three closures barely change traffic on their own. Their D-16 warning comes from 9–30 trips that start on the
closed edge, against a tiny Δ.
Palackého variants tested (weekday day state, v6): `1417870030` 8–16: 0 teleports, Δ −4; `1417870032` 8–16:
1 teleport, Δ −17; both edges 9–15: 3 teleports, Δ +14 veh·h (chosen).

**Draft Hodolanská (7–18) on v6**, all without a warning:

| Day type | Background | Δ veh·h | Lost trips | Extra teleports | Runtime |
|---|---|---|---|---|---|
| Weekday (3.–7. 5.) | Holická | +427.8 | 14 | 18 | 66 s |
| Weekday (10.–28. 5.) | Velkomoravská | +173.1 | 14 | 11 | 66 s |
| Saturday | Velkomoravská | +55.3 | 8 | 3 | 42 s |
| Sunday | Velkomoravská | +54.4 | 11 | 0 | 34 s |
| Sunday / holiday 8. 5. | – | +43.0 | 10 | 0 | 34 s |

Every group of the six seeded closures (with the seeds above) and every day state of their terms is pre-warmed in the
engine cache: 25 specs, 494 s with three workers, then Palackého again. The tables further down are history (v4/v5).

## Approved background closures that do not gridlock the calibrated weekday base (22 Nov 2026 03:45)

Weekday base `3f4694fdfde4`, engine CACHE_VERSION 5. Each variant was run as a weekday day state (background only);
runs over 240 s were stopped as gridlock. The no-closure weekday day state has 1 teleport and 36,359.0 veh·h.

| Variant | Edges | Daily window | Runtime | Teleports | Trips not run | Δ veh·h vs no closure (all vehicles) |
|---|---|---|---|---|---|---|
| Holická, seeded (4 edges, both directions) | `-1344839149 10795084 243042027 243042028` | 0–24 | 141 s | 3,893 | – | +23,608 |
| Holická, one direction through the junction | `10795084 243042028` | 9–15 | 66 s | 0 | 43 | +10.0 |
| Holická, one edge | `10795084` | 9–15 | 66 s | 0 | 43 | +10.0 |
| **Holická, one direction through the junction (chosen)** | `10795084 243042028` | **7–18** | 70 s | 2 | 30 | +20.0 |
| Velkomoravská, seeded (3 edges) | `4258713#2 4261242#1 4261242#2` | 0–24 | 513 s | 6,636 | – | +42,598 |
| Velkomoravská `4261242#1 4261242#2` | | 9–15 | > 240 s | gridlock | | |
| Velkomoravská `4261242#1` | | 9–15 | 61 s | 7 | 7 | +70.4 |
| Velkomoravská `4261242#1` | | 7–18 | > 240 s | gridlock | | |
| Velkomoravská `4258713#2` | | 9–15 | 60 s | 0 | 14 | +15.9 |
| **Velkomoravská `4258713#2` (chosen)** | `4258713#2` | **7–18** | 56 s | 2 | 9 | +12.5 |
| **Palackého, as seeded (kept)** | `1417870030 1417870032` | 8–16, Mon–Fri | 61 s | 2 (control 1) | 4 | +1.6 (closure run) |

Chosen seeds:
- **Holická:** `["10795084", "243042028"]`, hours (7, 18). One direction through the junction, 165 m.
- **Velkomoravská:** `["4258713#2"]`, hours (7, 18). One direction, 147 m, two lanes. The other carriageway (`4261242#1`) gridlocks at 7–18.
- **Palackého:** unchanged, `["1417870030", "1417870032"]`, hours (8, 16).

Dates and day masks stay as they are. Check with the draft (Hodolanská 7–18, weekday): with the new Holická in the
background Δ +447.0 veh·h (14 lost trips, +24 teleports, no warning), key `2f30f9f762df4c87`; with the new
Velkomoravská +179.8 veh·h (14 lost, +8 teleports, no warning), key `c3bc519cd32c459e`. About 60 s per run.

## Re-check on the calibrated weekday base `3f4694fdfde4` (22 Nov 2026 02:20)

Calibrated weekday base `base-wd/` (internal trips ×2, 245,758 trips, 0 teleports). Weekday, 7:00–18:00, no
background closures, paired control `15aee8d014fdc3f9`. Modelový odhad. Same sections as below.

| Street | Exposure (old base) | Δ veh·h (old base) | Lost (h) | +Teleports | Flags | Top 3 affected streets | Result key |
|---|---|---|---|---|---|---|---|
| Wolkerova (jeden blok) | 11352 (9059) | +946.0 (+278.5) | 74 (15.6) | 36 | – | Albertova +301; Štítného +245; Hněvotínská +207 | `bacd238c0a74fe89` |
| Holická | 36327 (29502) | +469.7 (+234.5) | 44 (9.5) | 32 | – | Tovární −367; Přerovská +340; Sladkovského −299 | `5718ce4ccf6353ce` |
| Hodolanská | 16053 (14126) | +349.8 (+65.2) | 14 (2.9) | 16 | – | Lipenská −267; Tovární +234; Dr. Milady Horákové −222 | `d399dca32edf797f` |
| Jeremenkova | 4433 (3227) | +75.8 (+37.8) | 189 (28.6) | 1 | D-16 | tř. Kosmonautů −87; Smetanova −61; Husova +58 | `38a7bd8fa1e95b21` |
| Tylova | 0 (–) | +0.0 (–) | 0 (0.0) | 0 | D-16b | – | `cf8990461aaebaaf` |

- **Hodolanská is still the recommended demo draft and still clean**: +349.8 veh·h, 14 lost trips (2.9 h, under
  1 % of |Δ|), 16 extra teleports (0.1 % of exposure). The calibrated demand gives about 5× the delay of the old base.
- Wolkerova (one block) gives +946 veh·h without a warning. Holická +470. Jeremenkova now trips D-16 (189 lost trips).
- **Tylova still has zero traffic** on the calibrated base, so the D-16b "no exposure" output stays correct.
- **Weekday background closures gridlock on the calibrated base.** Seeded Holická (4 edges, 0–24 h) alone: 3,893
  teleports, Δ +36,836 veh·h. Seeded Velkomoravská (0–24 h) alone: 6,636 teleports, +67,316 veh·h, and 8–15 min per run.
  So Hodolanská's weekday groups (with Holická 3.–7. 5. or Velkomoravská 10.–28. 5. in the background) read Δ −36,329 /
  −9,505 veh·h. Since engine CACHE_VERSION 5 they show the D-16 warning (|extra teleports| ≥ 1 % of exposure) instead
  of the KPI. Weekend groups are clean: Sat +54.4, Sun +49.8, holiday 8. 5. +47.8 veh·h. The result keys in this table
  are from CACHE_VERSION 4; the numbers are unchanged.
- The rows below are from the uncalibrated base `aaf7bb610496`; keep them only as history.

---
## Original scan on the uncalibrated base (weekday, 7:00–18:00, no background closures)

Generated 22 Nov 2026 01:20 by sim-engine on weekday base `aaf7bb610496` (engine CACHE_VERSION 4, paired control
`faddda23ed9e4e51` = weekday day state with no closures). Modelový odhad, uncalibrated, cars only. Each section is
both directions of 100–400 m around the street's busiest edge (7–18 h).
Ranking: results without a D-16/D-16b warning first, then by Δ veh·h.

- **Exposure** = control veh/h summed over the closed edges and window hours (CONTRACT §4 `exposure.vehicles`).
- **Lost** = trips that could not run (start on the closure or have no way round), with their hours in the control.
- **D-16** fires when lost hours ≥ 10 % of |Δ| or extra teleports ≥ 1 % of exposure.

| # | Street | Section (cross streets at the ends) | Length | SUMO edges | Exposure | Δ veh·h | Lost (h) | +Teleports | Flags | Top 3 affected streets (Δ veh/h, window mean) | Result key |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Wolkerova (jeden blok) | blok u křižovatky Havlíčkova / Marie Pospíšilové | 80 m | `1418051981#0 1418072716` | 9059 | +278.5 | 58 (10.9) | 0 | – | Albertova +269; Štítného +239; Hněvotínská +186 | `0016803cfc10dff4` |
| 2 | Holická | Přichystalova → – | 157 m | `-1470123652#0 -1530810897 -243043808 243043810 1470123652#0 1378725603 243043808` | 29502 | +234.5 | 55 (11.4) | 9 | – | Tovární +299; Přerovská +295; Sladkovského −277 | `1123e0896a7bcf39` |
| 3 | Hodolanská | Divišova, Dr. Milady Horákové → Farského, Rejskova | 382 m | `1036680350 1036680351 1036596968#0 1036596968#1` | 14126 | +65.2 | 12 (2.4) | 4 | – | Lipenská −259; Dr. Milady Horákové −200; Tovární +196 | `252a4502e4316e1e` |
| 4 | Jeremenkova | Pasteurova, Černá cesta → Dr. Milady Horákové | 313 m | `-1328221160 -1581273136#1 1328221160 1581273136#1` | 3227 | +37.8 | 16 (3.4) | 3 | – | tř. Kosmonautů −68; Smetanova −53; Pasteurova +43 | `dcc020fbab734594` |
| 5 | Wolkerova | Eduarda Hamburgera → Havlíčkova, Marie Pospíšilové | 266 m | `1418051982#2 1418072716 1418051981#0` | 13023 | +829.8 | 1184 (167.1) | 66 | D-16 | Albertova +270; Štítného +238; Hněvotínská +182 | `77de1bac4dc3fbde` |
| 6 | Havlíčkova | Vídeňská, tř. Spojenců → Marie Pospíšilové, Wolkerova | 283 m | `1418051979#1 1418051983 1418051980 1441982931` | 16746 | +463.0 | 3397 (445.7) | 89 | D-16 | Wolkerova −252; Brněnská −154; 17. listopadu −151 | `83d54200db2d1013` |
| 7 | Velkomoravská | – → – | 222 m | `4258713#0 4258713#2 4261242#1` | 11643 | +124.0 | 63 (13.5) | 5 | D-16 | Wolkerova +274; tř. Svobody +241; Brněnská −214 | `3e6b269be4c7954f` |
| 8 | Palackého | – → Hynaisova | 253 m | `1417870032 1417870034 1431125355 1431125354 1430970425 1417870038` | 13006 | +89.8 | 2198 (278.6) | 36 | D-16 | Litovelská −350; tř. Míru −243; Hynaisova −236 | `5bf8b0dd57da75f4` |
| 9 | Dobrovského | Jiřího z Poděbrad, Komenského → Dlouhá | 369 m | `-284271078 22818862#1` | 9258 | +81.1 | 73 (17.6) | 6 | D-16 | Hanáckého pluku +297; Koželužská +297; Pekární +297 | `87d01c9d4336aec6` |
| 10 | 17. listopadu | – → Šmeralova | 234 m | `1422016591 -4480582#1 4480582#1` | 10086 | +68.1 | 63 (16.9) | 4 | D-16 | Husova −214; tř. Kosmonautů +155; Polská −133 | `ab4648ccd6659d7e` |
| 11 | Polská | tř. Svobody → Rooseveltova | 213 m | `328368280#0 1546216664 1546216663 1546216662 1358398110#0 -1546216665 -1546216663 -1546216662 -1358398110#0` | 35556 | +48.8 | 1490 (196.0) | 4 | D-16 | tř. Svobody −206; Rooseveltova −204; Schweitzerova −163 | `e7a76073d88a6783` |
| 12 | Masarykova třída | Blahoslavova → Dr. Milady Horákové | 198 m | `1418063837 1418063819#1 1418063819#4 1418063824#3 1418063877#1` | 4278 | +11.9 | 267 (4.2) | 3 | D-16 | Dr. Milady Horákové −94; Komenského +88; Pasteurova +88 | `41881cff065b9e2c` |
| 13 | tř. Svobody | Barvířská, Bezručova → Havlíčkova, Pavelčákova | 173 m | `167475599#1 167475599#2 1420831456 255426877#0 1354184851#0` | 10585 | +7.5 | 22 (5.7) | 2 | D-16 | nám. Národních hrdinů −145; Krapkova +143; Havlíčkova −107 | `e9ca92081895f350` |
| 14 | tř. Kosmonautů | – → 17. listopadu, Wittgensteinova | 220 m | `8073607 1422016600 1422016582 1434615390` | 3929 | −17.1 | 279 (47.0) | 4 | D-16 | Tovární +88; Vejdovského +86; Wittgensteinova +81 | `3443b5fc69727255` |

## Recommendation

Lengths are measured in one direction; both directions are closed unless the edge list shows otherwise.

1. **Hodolanská** (row 3), 382 m from Divišova/Dr. Milady Horákové to Farského/Rejskova: +65.2 veh·h, no warning,
   12 lost trips. It meets the 100–400 m brief and overlaps no seeded closure. **Recommended demo draft.**
2. **Wolkerova, one block** (row 1), about 80 m by direction at the Havlíčkova/Marie Pospíšilové junction: +278.5
   veh·h, no warning, and a vivid shift to Albertova, Štítného and Hněvotínská. Shorter than 100 m, so the closure
   reads as a junction block. Pick it if a stronger number matters more.
3. Holická (row 2) is already the approved background closure of the D-07 story, and Jeremenkova (row 4) is the
   pending seed. A longer Wolkerova section (row 5, 266 m) trips D-16 (1,184 lost trips).

Runtime: 70–95 s per day-run with three in parallel (control cached).

The cached results above apply only to a spec with **no background closures**. If the demo dates have approved
closures active (Holická 19. 4.–7. 5., Velkomoravská 10. 5.–2. 6., Palackého 14.–30. 6. 2027), the key changes, so
warm those runs through the API pre-warm.

## Why Tylova shows nothing

Not a matching or network fault. The seeded edges `1354186687` (41 m) and `23344208` (69 m), plus the 1 m
`1418919602#3`, form a one-way residential link from tř. Svobody to tř. Spojenců. All three are in the main
component and open to cars. The base assigns **0 vehicles in every hour**: the demand loads 61 zones onto arterials,
and the DUA routes never choose a short residential cut-through. So the paired control has zero exposure, and D-16b
("V tomto okně model neukazuje žádný provoz na uzavřených úsecích.") is the correct, honest output. Note also that
the seed's `edges` miss `1418919602#3`.
