# 04 · Evaluation metric and validation protocol for the citywide Olomouc closure model

Research note, 21 Nov 2026. **[V]** = I opened the source or ran the computation. **[U]** = not opened or not confirmed. Local numbers come from the cached EnCLOD extract (`route-optimizer/scripts/.cache/enclod_autumn2025.json`, read-only) and public GET statistics queries on the regional ArcGIS layer. *Proposal* marks my own threshold, not a standard.

## Bottom line

1. Standards judge **base-year levels**: GEH, flow bands, screenlines and journey times. None tests whether a model predicts the **change** a closure causes. Score Δ-response on held-out events as primary. Base fit is a gate.
2. **Measurement noise sets the bar.** With 21 baseline vs 14 event weekdays, the minimum detectable change on 17. listopadu is **≈4–5%** for daily totals and **9–12%** at 07–08. Minor streets reach **≈25%** at peak hours. A single event day can show only changes of **12–35%** or more. Hourly profiles vary **9–17%** from day to day; quarter-hours vary **20–32%**. Score hourly or coarser.
3. The public EnCLOD layer covers **2 Oct 2025 – 18 May 2026**, not from May 2025. In that window the **Hodolany works (Mar–May 2026)** moved the Fugnerova sensor in phases: **≈+30%, then ≈+60%, then ≈+10%**. It is the best held-out closure available and a natural test of works overlap: A, then A+B, then A.
4. The Velkomoravská baseline is confounded. Four other works ran in the city in early November 2025. 17. listopadu also ran **7–16% above October** from February to May 2026 with no Velkomoravská works. Use short, local, control-adjusted baselines.
5. No local source measures travel time or queues. The EnCLOD <30 km/h share on 17. listopadu moved only +0–2 pp during the works. Queue and journey-time criteria remain unscorable.

## 1. Standards (base fit)

| Source | Flows | Screenlines / journey time | Queues and dynamics | |
|---|---|---|---|---|
| UK TAG M3.1, May 2026 | Either the flow band (±100 veh/h below 700; ±15% for 700–2,700; ±400 above 2,700) **or** GEH < 5, on >85% of cases. Turns too | Screenlines within 5% on 95%, ≥5 links each. Journey time within 15% or 1 min on >85% of routes; micro needs 15% **and** 60 s | Queues are a “visual calibration aid, rather than any sort of strict validation criteria”. Calibration and validation data must be independent. Matrix estimation must not change the prior significantly | [V] [TAG](https://assets.publishing.service.gov.uk/media/6a033d074fb0713aa63ea802/tag-m3-1-highway-assignment-modelling.pdf) |
| FHWA Toolbox III, 2019 | No fixed GEH. Variability bands from a representative day: ≥95% of intervals within ±1.96σ(t); ≥2/3 within ±1σ; MAE ≤ BDAE (mean deviation of other days); bias ≤ ⅓ BDAE | ≥2 key measures: one system-level, one bottleneck | Bottleneck onset and duration inside the observed envelope | [V] [FHWA](https://ops.fhwa.dot.gov/publications/fhwahop18036/chapter5.htm) |
| TfNSW, Oct 2025 | Corridor models: R² > 0.95, slope 0.9–1.1, RMSE < 20%. Links: GEH < 5 >85%, < 10 >95%, < 12 100% | 15% or 1 min >85%; 25% or 1.5 min >90% | Queue criteria “do not apply to mesoscopic validation”. Dynamic gap 3–5%. Seed CV of VHT/VKT < 5% network, < 3% corridor. “Prefer local evidence … before and after observations” | [V] [TfNSW](https://standards.transport.nsw.gov.au/_entity/annotation/fc870946-89af-f011-bbd2-000d3ad25307) |
| ATAP / Austroads | Meso %RMSE < 25%; micro < 20% | Meso screenline GEH < 4 | – | [U] [ATAP](https://www.atap.gov.au/tools-techniques/travel-demand-modelling/5-model-development) |
| Czech practice | ŘSD Chrudim brief: MD-certified *Metodika pro tvorbu a hodnocení makroskopických dopravních modelů* (2017) and **≥85% of profiles at GEH < 5**. Uherské Hradiště: >85% (24 h). Břeclav SUMP: ≥70%. Olomouc's 2025 model contract has no GEH clause | – | – | [V] [Chrudim](https://smlouvy.gov.cz/smlouva/soubor/42501249/I.17%20Chrudim%20sev.%20obchvat%20-%20TS_ANONYM.pdf), [UH](https://smlouvy.gov.cz/smlouva/soubor/9538943/udimo.pdf), [Břeclav](https://smlouvy.gov.cz/smlouva/soubor/28725521/DS-1673-2022-OKT.pdf), [Olomouc](https://smlouvy.gov.cz/smlouva/soubor/41535777/14_SOD_Aktualizace_dopravniho_modelu_2025.pdf). Methodology PDF unreachable [U] |

**Time-dependent fit.** RMSN = √(N·Σ(ŷ−y)²)/Σy. In one DynaMIT application, flow RMSN was **19%** calibrated and **22–38%** on later days. The same paper also uses a per-observation variant, so always state the formula [V] [Zhang et al. 2019](https://doi.org/10.1177/0361198119850135). Theil's U and its bias and variance shares (U_M, U_S) are diagnostics only. I found no sourced pass value [U] [Hourdakis 2003](https://doi.org/10.3141/1852-17).

**Evidence on changes.** An equilibrium model “broadly predicted” the route-choice impact of a real capacity reduction only when its time–distance cost parameter had been fitted to no-closure data [V] [Watling et al. 2012](https://eprints.whiterose.ac.uk/id/eprint/84533/). On Hammersmith Bridge, a graph model reached R² 0.82 vs 0.24–0.39 for SUMO. The score was on post-closure **levels** for one closure day, not on Δ [V] [Cheng et al. 2025](https://discovery.ucl.ac.uk/id/eprint/10213910/1/What_If_London_Bridge_Is_Closed_Feature-Aware_Subgraph_Augmentation_for_Modeling_Road_Network_Structure_Changes.pdf). Traffic re-equilibrates over days after a disruption [U] [He & Liu 2012](https://doi.org/10.1016/j.trb.2011.07.012).

## 2. Local noise floor [V, computed]

Baseline: weekdays 2–31 Oct 2025 excluding 28 Oct, with the legacy 60% day filter. Sub-day windows use complete days only. MDE = 2.80·CV·√(1/n_b + 1/n_e), two-sided α = 0.05, 80% power.

| Profile, window | Mean veh | CV | MDE 21v14 | 21v5 | 21v1 | Nov 2025 observed |
|---|---:|---:|---:|---:|---:|---:|
| 17.listopadu JIH, day | 12,644 | 4.8% | 4.6% | 6.6% | 13.7% | +15.3% |
| JIH, 07–08 | 898 | 9.5% | 9.3% | 13.3% | 27.3% | +13.1% |
| JIH, 09–12 | 2,428 | 5.4% | 5.3% | 7.5% | 15.4% | +13.5% |
| 17.listopadu Sever, day | 11,824 | 4.0% | 3.9% | 5.6% | 11.4% | +15.9% |
| Sever, 07–08 | 806 | 12.4% | 12.1% | 17.3% | 35.5% | +8.1% (n.s.) |
| Fugnerova, day | 999 | 10.8% | 10.5% | 15.1% | 31.1% | +3.6% |
| Median of 13 profiles, 07–08 / 09–12 / 15–17 | – | 13.7 / 11.5 / 11.1% | – | – | – | – |

- **Control ratio.** Dividing by same-day totals at unaffected sensors lowers the CV at Fugnerova from **11.0% to 6.7%**. At 17. listopadu 07–08 it falls from **9.5–12.4% to 7.9–10.7%**. It does not help at 09–12.
- **Time-dependent floor.** The hourly RMSN of a single day's 06–20 h profile against the mean is **8.6% (JIH), 9.3% (Sever), 11–13% (Kafkova, Trnkova, Fisherova) and 17% (Fugnerova)**. At 15 min it is **20–32%**, far above counting noise. FHWA-style BDAE thresholds are **8.6–17%** of the mean.
- **Drift.** Weekly weekday totals at 17. listopadu, as a share of October: **113–119%** during the works, 102–106% in January, then **107–116%** from February to May. Fisherova and Peškova stayed at 97–107% over the same months (UTC-day screening). A baseline taken months earlier can mis-state an effect by about 10%.

## 3. Scorecard

**Tier 0 — engine gate (every run).** Each run must meet all of these:
- Gawron relative gap ≤ 3–5%, stable over the last 3 iterations.
- Seed CV of VHT and VKT below 5% (network) and 3% (corridor) over ≥5 seeds.
- Exact vehicle conservation: inserted = arrived + still on the network + waiting to enter, with a drain after the last departure.
- Unserved trips reported separately, never priced as a penalty.
- Base and closure runs paired on demand, seeds and horizon.

**Tier 1 — base fit, ordinary weekdays (prerequisite)**

| Metric | Calibration sites | Held-out sites |
|---|---|---|
| Hourly directional GEH = √(2(M−C)²/(M+C)) | ≥85% < 5, all < 10 (TAG; Czech contracts) | ≥70% < 5 (*proposal*; Břeclav floor) |
| TAG flow bands | ≥85% | Reported |
| Screenlines of ≥5 links (Morava bridges, rail line) | Within 5% | Within 5% where independent |
| Hourly profile RMSN, 06–20 h, vs mean observed day | ≤ site day-to-day RMSN = good; ≤ 2× = acceptable (*proposal*) | Same |
| Journey time, bottleneck onset | **Not scorable** (no data) | – |

**Tier 2 — closure response (primary).** Evaluate per event e, sensor s and window w (07–08, 09–12, 15–17, day).
- **Observed Δ**: Δ_obs = mean_E log(y_sd/C_d) − mean_B log(y_sd/C_d).
  - C_d sums control sensors fixed **before** opening the event: >1.5 km from the works and off the signed detour.
  - B covers ≤6 matched pre-event weeks in the same school term.
  - SE² = s_E²/n_E + s_B²/n_B. The logic is a simple synthetic control [V] [Brodersen et al. 2015](https://doi.org/10.1214/14-AOAS788).
- **Predicted Δ**: Δ_mod = log(m_closure/m_base) from paired runs, with SE_mod from the seeds.
- Report every Δ in % and in veh/h.

| Metric | Definition | Pass (*proposal*) |
|---|---|---|
| Sign hit rate | sign(Δ_mod) = sign(Δ_obs) on detected sensors D (\|Δ_obs\| > 1.96·SE) | ≥80% |
| False alarms | \|Δ_mod\| > site MDE on sensors outside D | ≤20% |
| Standardised error | z = (Δ_mod−Δ_obs)/√(SE²+SE_mod²) | \|z\| < 2 for ≥2/3; < 3 for ≥95% (FHWA bands applied to Δ) |
| Response slope | b = Σw·Δ_mod·Δ_obs / Σw·Δ_obs², w = 1/SE² | 0.7–1.4 |
| Skill vs “no change” | SS₀ = 1 − Σw(Δ_mod−Δ_obs)² / Σw·Δ_obs² | > 0 on **every** held-out event |
| Skill vs static assignment | Same formula, static Δ as reference | > 0.1 pooled, to justify DTA |
| Ranking | Spearman ρ; recall of the observed top 3 within the predicted top 3 | ρ > 0.5; ≥ 2/3 |
| Time-of-day shape | Velkomoravská JIH/Sever 09–12 vs 07–08. Legacy rule: +23.2/+24.5% vs +3.7/−0.8%. Complete-window: +13.5/+14.3% vs +13.1/+8.1% | Δ(09–12) ≥ Δ(07–08) at both sites |
| Phase additivity | Fugnerova Δ for A, A+B and A again | Ordering and ratio inside the observed CI |
| Adaptation | Event week 1 vs weeks 2+ | Scored against the “first-day” and “familiar” scenarios |

Each event touches only 1–4 sensors, so publish the per-sensor rows. Pooled scores need ≥3 events.

**Tier 3 — uncertainty.** Build an ensemble over demand pattern × compliance × work-zone capacity × seed. Add observation noise N(0, SE²) to each member before scoring.
- Score 80% and 95% interval coverage. Pass: 70–90% and ≥85%.
- Report CRPS = (1/M)Σ|x_m−y| − 1/(2M²)·ΣΣ|x_m−x_k|. Report the interval score = (u−l) + (2/α)[(l−y)·1{y<l} + (y−u)·1{y>u}] [V] [Gneiting & Raftery 2007](https://doi.org/10.1198/016214506000001437).
- The reference forecast is Δ = 0 ± day-to-day spread.

**Tier 4 — decision.**
- **Calendar comparison.** For calendars A and B, compute paired differences D_m = J_A,m − J_B,m with common seeds. J is vehicle-hours including waiting outside the network, plus bus delay; unserved trips are reported separately.
- **Robust preference.** The preference is robust when P(D<0) ≥ 0.8 and the 90% interval of D excludes 0. Otherwise show a **tie** and the assumption that flips it.
- **Regret** = J_k,m − min_j J_j,m. Report the expected and maximum regret. Use minimax regret when P < 0.8 (*proposal*).
- **Seed flips.** The ranking flips in <5% of seed pairs.
- **Backtest limits.** A backtest cannot observe the cost of an unbuilt calendar. Score instead the decisions a planner actually takes: top-k detour streets and the sign of phase interactions (Fugnerova A vs A+B).

## 4. Closures inside sensor coverage

**EnCLOD.** 18 of 19 profiles have data for 2 Oct 2025 – 18 May 2026. Voskovcova has none, and Aksamitova/Vídeňská ends on 6 May 2026 [V].

**Telraam.** Data start 31 Oct 2025 [U], on 17. listopadu. There is therefore no pre-works baseline for Velkomoravská.

**Dates** come from the city's monthly closure lists [V: [10/25](https://olomouc.eu/administrace/repository/radnicni-listy/202510.cs.pdf), [11/25](https://olomouc.eu/administrace/repository/radnicni-listy/202511.cs.pdf), [12/25](https://olomouc.eu/administrace/repository/radnicni-listy/202512.cs.pdf), [1](https://olomouc.eu/administrace/repository/radnicni-listy/202601.cs.pdf)–[3](https://olomouc.eu/administrace/repository/radnicni-listy/202603.cs.pdf)–[5/26](https://olomouc.eu/administrace/repository/radnicni-listy/202605.cs.pdf), [11/26](https://olomouc.eu/administrace/repository/radnicni-listy/202611.cs.pdf)]. Distances are approximate (one Nominatim point per street).

| # | Event | Sensors | Screening signal (weekday weekly vs Oct 2025) | Role |
|---|---|---|---|---|
| E1 | I/35 Velkomoravská 1+1, Zora ramps closed, 3 Nov 2025 → “do Vánoc” (city listed 7 Dec) [V] [Drbna](https://hanacka.drbna.cz/zpravy/doprava/36160-uzavirka-na-prutahu-olomouci-se-prodlouzi-oprava-mostu-se-ma-stihnout-do-vanoc.html) | 17. listopadu JIH/Sever, Šmeralova IN | +14 to +19%; controls 0 to +7% | **Development** (already inspected). Behaviour parameters may be tuned here |
| E1c | Confounders in the E1 window: Jeremenkova partial to 7 Nov (served by the closed exit), Bryksova to 5 Nov, Rooseveltova partial to 21 Nov, Přerovská/Hamerská signal replacement to 14 Nov, Polská/Rooseveltova junction rework to 21 Oct 2025 | Trnkova/Rooseveltova; Tržnice/Polská (excluded) | Tržnice/Polská at 27–55% in early Oct. 17. listopadu ≈5% lower on 6–17 Oct than on 20–31 Oct | Sensitivity run: E1 against a 22–31 Oct baseline |
| E2 | **Hodolany works:** Purkyňova/Šmerdova/Fügnerova (to 31 Aug 2026); Purkyňova/Jiráskova/Geislerova 7 Apr – 10 May [V] [report.cz](https://www.report.cz/dalsi-uzavirky-v-olomouci-neprojedete-v-ostruznicke-ani-na-dalsich-mistech); Šafaříkova/Řezníčkova/Fügnerova to 22 Jun | Fugnerova (0.1–0.3 km) | Control ratio vs Jan–Feb: ≈0 to 6 Mar; **+29 to +35% from 17 Mar; +57 to +60% on 8–17 Apr; +40 to +46% in late Apr; +7 to +11% in May** | **Held-out #1.** Phases taken from permits ([edeska](https://edeska.olomouc.eu/)) |
| E3 | Holická full closure 13–17 Apr 2026 | 17. listopadu JIH ≈1.1 km | 108% vs 113–114% in adjacent weeks, inside the 5-day MDE | Small-effect check (overlaps E2) |
| E4 | Polská/Tolstého sewer 13 Jan – 31 Mar 2026; Švermova from 20 Feb | ≥0.65 km | None visible | Null check |
| E5 | Aksamitova bus-station works from 27 Apr 2026 | Aksamitova/Vídeňská | Feed ends 6 May | Exclude |
| E6 | nám. Národních hrdinů closed to cars from 7 Jul 2026, buses and trams admitted [V] [city](https://www.olomouc.eu/aktualni-informace/aktuality/31095); tř. Svobody sewer to 8 Aug; Luční/Chválkovická to 16 Jul | Invipo only | **Not inspected** | **Blind #2**, if Invipo history covers it |
| E7 | Dobrovského/Hanáckého pluku to 22 Dec 2026; Chelčického/Fügnerova to 18 Dec; D35 exit 267, 16–27 Nov [V] [Invipo portal](https://chytra.olomouc.eu/traffic?do=data) | Invipo; CitiQ? | Future | **Prospective.** Freeze the forecast now |

## 5. Splits and leakage rules

1. **Split by event and corridor, never by random days.** Hold out the Hodolany corridor (Fugnerova plus Invipo approaches within 1 km) and one more Invipo corridor away from E1/E2.
2. **Preregister before scoring.** Commit the model hash, parameters, closure geometry, phase dates and control list before scoring. Take geometry and dates from notices and permits, never from the sensor being scored.
3. **Keep event-period counts out of fitting.** They must not feed demand, capacity or OD factors. The 60% outage filter must not drop event days, because real closures can fall below 60%. Use record-count and zero-run health checks instead.
4. **Use local, matched baselines.** Take ≤6 pre-event weeks with the same term and no works within 1 km. Exclude holiday weeks: in the 2 Feb 2026 week, 17. listopadu fell to 86–88% of October.
5. **Tune only on development events.** E2 decides promotion once. A failed model is reported, not re-tuned on E2.
6. **Disclose contamination.** This study has already seen weekly totals at every EnCLOD sensor, including E2. E2 is therefore blind to the model but not to the analysts. Keep E6 and E7 unopened until the forecasts are frozen.
7. **Do not reuse route-optimizer splits or calibration.**

## 6. Planner display

- **Credibility strip.** One traffic light per tier (engine, base fit, held-out response, uncertainty), each linked to its failing rows.
- **Δ map.** Show the observed Δ with its 95% CI against the predicted median and 80% band. Grey out sensors below their MDE as “pod rozlišovací schopností měření”. Label every value “pozorováno” or “simulováno” and give n days per side.
- **Δ scatter** with error bars, the 1:1 line, the null band and the slope b.
- **Calendar panel.** Show the paired-difference strip, P(better) and regret, and flag the deciding assumption as “remíza – závisí na …” when no preference is robust.

## 7. Gaps and out-of-scope items

- **Travel time and queues.** I found no public DPMO real-time or AVL feed; only static GTFS is published [U, search only]. Ask DPMO for archived vehicle positions. Use Invipo occupancy as a queue proxy. Buying probe data or running floating cars is outside this scope; flagged.
- **Invipo history depth** is unchecked, because its API needs POST queries. It decides whether E6 and E7 can be scored.
- **CitiQ “Dopravní senzory Olomouc”** lists 8 newer 15-min locations, including Krapkova and Na Vozovce [V]. Their date range is unknown because the API throttled my requests.
- **The spring rise on 17. listopadu** is unexplained (other works, university term or season).
