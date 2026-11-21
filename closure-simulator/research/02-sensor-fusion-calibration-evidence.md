# Calibrating and validating a citywide dynamic model from Olomouc's sensors: the evidence

Research note, 21 Nov 2026. Scope: methods and evidence for fitting the planned SUMO 1.28 meso-LTM + Gawron model of Olomouc to the city's observations and for testing whether it predicts closure responses. **[V]** means I opened the source and checked the claim. **[U]** means the claim comes from a search summary or secondary text that I did not open. Repository facts cite local files.

## 1. Main findings

1. **The data cannot identify cell-wise OD demand.** The current Olomouc build has 7,622 zone-pair cells and 122 fitted count profiles for one peak hour (`route-optimizer/docs/closure-planning-analysis.md`). Every recent benchmark shows that count fit and OD recovery come apart in this regime:
   - In a SUMO-meso calibration of Munich, W-SPSA cut count WAPE from 0.42 to 0.14 while OD WAPE got worse, from 0.45 to 0.72 [V] ([Mahajan et al. 2023](https://mediatum.ub.tum.de/doc/1701188/o6wl24dt4jm8erz53tllvu6nf.mahajan_2023.pdf)).
   - In synthetic tests, cell-wise adjustment gave the best calibration fit in 65 of 66 conditions but the worst OD recovery in 45 of them. A five-coefficient gravity model recovered OD demand better when its structure held [V] ([arXiv 2611.09678](https://arxiv.org/abs/2611.09678), Nov 2026).
   - In a SUMO benchmark, Bayesian optimisation (BO) improved count fit by 54–70% at 44–151 OD dimensions. No method improved on the initial solutions at 10,100 dimensions [V] ([BO4Mob](https://arxiv.org/html/2510.18824v1)).
2. **Most published accuracy figures are synthetic.** They use a known "true" OD matrix and noise-free counts. Results on real data are much weaker. In Munich with real counts, WAPE was 0.32–0.37 overall and 0.40–0.48 on non-motorway links after demand and supply calibration, with no hold-out validation [V] ([Mahajan](https://mediatum.ub.tum.de/doc/1701188/o6wl24dt4jm8erz53tllvu6nf.mahajan_2023.pdf)). A whole-city SUMO model of Ingolstadt reached median GEH 2.4–4 in-sample only [V] ([Harth et al. 2021](https://www.tib-op.org/ojs/index.php/scp/article/download/120/279/2613)).
3. **The work-zone parameters matter most, and normal days do not reveal them.** The York study showed this most clearly:
   - A model calibrated before the lane closure broadly reproduced route choice. That worked only because the time/distance cost ratio had been fitted to pre-closure data; the economic default values performed poorly [V] ([Watling et al. 2012](https://eprints.whiterose.ac.uk/84533/3/Watling%20et%20al%20Part%20A%202012.pdf)).
   - Matching the closure needed the work-zone saturation flow tuned to 40% of base.
   - North Carolina's I-40 model predicted diversion of 17–33% against 19% observed. It badly under-predicted work-zone travel times: 26.9 min predicted vs 54.7–66.0 min observed [V] ([FHWA](https://ops.fhwa.dot.gov/publications/fhwahop16062/chap4.htm)).
4. **Fixed-route, count-matched demand fails for closures.**
   - Berlin: routes sampled with `routeSampler` produced only local shortest detours. Origin–destination trips restored realistic diversion but lost the route calibration [V] ([Hilbrich et al. 2025](https://elib.dlr.de/215933/1/2647_Hilbrich_et_al.pdf)).
   - Hammersmith: SUMO built with `routeSampler` from uniform OD reached R² 0.24–0.39 on post-closure flows [V] ([Cheng et al. 2025](https://discovery.ucl.ac.uk/id/eprint/10213910/1/What_If_London_Bridge_Is_Closed_Feature-Aware_Subgraph_Augmentation_for_Modeling_Road_Network_Structure_Changes.pdf)).
5. **Olomouc's own sensors have documented biases:**
   - **EnCLOD speed bands:** unreliable. In Žilina, CITIQ magnetometers undercounted by 5–8% and missed 11–20% in the 30–60 km/h band. They also logged 430–491 vehicles above 60 km/h that the radar did not record, 30 m before a crossing [V] ([Sensors 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10303498/)). Olomouc's CITIQ sensor view uses the same field schema: cars/vans/trucks and speed bands <30, 30–60 and >60 [V] ([CITIQ](https://iot.citiq.cloud/portal/docs/dopravni-senzory-olomouc/)). That the devices are the same product is my inference [U].
   - **Telraam:** loses counts in queues and on busy multi-lane roads [V] ([Telraam V1](https://telraam.net/c/blog/precision-accuracy-and-validations-of-the-original-telraam-sensor)). This is consistent with its reading 35–45% low on 17. listopadu (`route-optimizer/docs/truth-data-audit.md`).

## 2. Calibration algorithms: what they achieved

| Method | Case | Dimension | Data | Reported result | Notes |
|---|---|---|---|---|---|
| SPSA (baseline) | Munich SUMO | 5,329 OD | 507 detectors, synthetic | RMSNE 0.19–0.56 | Often no better than the prior [V] ([ASNPE, NeurIPS 2024](https://papers.nips.cc/paper_files/paper/2024/file/e6da278cdd692077b7e4a99d55573d9c-Paper-Conference.pdf)) |
| W-SPSA | Singapore DynaMIT | 147,816 OD + supply | 216 cameras + GPS speeds, real | Count RMSN 0.426→0.216; speed 0.321→0.164 | Weight matrix from assignment [V] ([Antoniou et al. 2015](https://web.mit.edu/cami/Public/CLA_WSPSAinPractice_ISTTT_2015_preprint.pdf)) |
| PC-SPSA | Vitoria (~250k inhabitants [U]), Aimsun meso | 3,249 OD → 55 PCs | Counts, synthetic | Count RMSN 0.15→0.06, OD 0.42→0.12, <10 iterations | Needs ≥25 historical OD matrices, synthetic in the paper [V] ([Qurashi et al. 2020](https://discovery.ucl.ac.uk/id/eprint/10093641/1/PC_SPSA__IEEE_Transactions_ITS__NEW_finalsubmission.pdf)) |
| c-SPSA | Stockholm-type network | Clustered OD | Counts | "Improved stability, convergence" | [U] ([TR-C 2015](https://www.sciencedirect.com/science/article/pii/S0968090X15000248)) |
| Analytical metamodel | Singapore DynaMIT | 16,200 | 172 count links, synthetic | RMSN ~11–17% vs ~55–62% for SPSA/GPS, 50 runs | 4 h per simulation [V] ([Osorio 2019](https://web.mit.edu/osorioc/www/papers/osoDynamicOD.pdf)) |
| BO (TuRBO, SAASBO) | San Jose SUMO meso | 3–10,100 | PeMS counts | NRMSE −54 to −70% up to 151 dimensions; nil at 10,100 | Speeds alone gave unrealistic OD [V] ([BO4Mob](https://arxiv.org/html/2510.18824v1)) |
| Neural posterior (ASNPE) | Munich SUMO | 5,329 | 507 detectors, synthetic | RMSNE 0.13–0.17 in 128 runs; PC-SPSA 0.16–0.19 | Returns a posterior, not a point [V] ([NeurIPS 2024](https://papers.nips.cc/paper_files/paper/2024/file/e6da278cdd692077b7e4a99d55573d9c-Paper-Conference.pdf)) |
| Path travel times + metamodel | 6 US highway networks | High-dimensional | Path travel times | 43.5% better than SPSA on average | [V] ([arXiv 2501.04783](https://arxiv.org/abs/2501.04783)) |
| Computational-graph DODE | Large real networks | Multi-class OD | Counts + speeds | "Satisfactory"; multi-day probabilistic version reduces overfitting | No SUMO coupling [V] ([Ma et al.](https://arxiv.org/abs/1903.04681), [PDODE](https://arxiv.org/abs/2204.09229)) |
| UNsim (JAX LTM + DUO) | Chicago Sketch | 15,000 toll variables | — | 3,000 iterations in ~40 min | No OD calibration shown yet [V] ([arXiv 2604.11380](https://arxiv.org/abs/2604.11380)) |
| Cadyts | SUMO tool | Route-choice probabilities | Counts with standard deviations | — | Fixed OD and departure times. Clones demand with `-S` (default 2) [V] ([SUMO docs](https://sumo.dlr.de/docs/Contributed/Cadyts.html)) |

What this means for Olomouc:

- **PC-SPSA:** not applicable. It needs historical OD matrices, which Olomouc lacks.
- **W-SPSA and SPSA:** only pay off in thousands of dimensions, which we should not attempt.
- **BO or plain derivative-free search:** works well below roughly 150 parameters.
- **Differentiable DTA (UNsim):** promising for the future. It has no closure or OD calibration track record yet.

**Runtime reference points:**
- One Munich SUMO-meso assignment took ~31 min, and a calibration needed ≥400 evaluations (5–6 days) [V] ([Mahajan](https://mediatum.ub.tum.de/doc/1701188/o6wl24dt4jm8erz53tllvu6nf.mahajan_2023.pdf)).
- The 270-link San Jose meso region ran in 83 s [V] ([BO4Mob](https://arxiv.org/html/2510.18824v1)).
- Olomouc at ~8,400 directed links (`closure-planning-analysis.md`) can afford roughly 10²–10³ runs, but not 10⁴.

## 3. Value of each data type

| Data | Evidence | Olomouc implication |
|---|---|---|
| **Link counts** | Necessary but ambiguous. The same flow occurs in free-flow and congested regimes [V] ([FHWA DTA guide](https://ops.fhwa.dot.gov/publications/fhwahop13015/sec8.htm)); [U] ([Frederix et al. 2013](https://www.tandfonline.com/doi/abs/10.1080/18128602.2011.619587)). Fewer independent equations than OD unknowns [U] ([Marzano et al. 2009](https://www.iris.unina.it/handle/11588/318538)). | Fit a few aggregate factors only (§5). |
| **Turning counts** (signal detectors) | Adding turn counts at 4 junctions raised the share of OD cells within 5% from 28% to 48% [U] ([ASCE](https://ascelibrary.org/doi/10.1061/JTEPBS.0000135)). `routeSampler` accepts turn counts [V] ([SUMO](https://sumo.dlr.de/docs/Tools/Turns.html)). | Invipo approach and turn volumes are the strongest local constraint. Use the group/cross-section fixes from the audit. |
| **Signal timings** | Ingolstadt: logged timings from 75 controllers turned into hourly fixed-time plans with 1.6–1.9% median green-ratio error [V] ([Harth et al.](https://www.tib-op.org/ojs/index.php/scp/article/download/120/279/2613)). | If Invipo exposes signal states or plans, use them. Otherwise use `--meso-tls-flow-penalty` as a fitted global factor [V] ([SUMO Meso](https://sumo.dlr.de/docs/Simulation/Meso.html)). |
| **Speeds / travel times** | Help when the model can reproduce them. Benchmark: OD R² 0.91 → 0.95 with travel times [V] ([Antoniou et al. 2016](https://toledo.net.technion.ac.il/files/2016/05/TR-C_ODBenchmark_16.pdf)). Singapore: counts and probe speeds both improved ~49% [V]. They can hurt: adding speeds worsened Munich results [V] (Mahajan), and speed-only BO gave nonsense OD [V] (BO4Mob). | No usable speed source today (EnCLOD bands unreliable, see below). NDIC FCD exists but needs registration [U] ([MD ČR](https://md.gov.cz/Media/Media-a-tiskove-zpravy/Vyvojari-dopravnich-aplikaci-ziskaji-kvalitni-data)). Out of scope under the no-sign-up rule; flag it for the city. |
| **Magnetometer counts (EnCLOD)** | Žilina CITIQ test, 12 h of video: −8.3% and −5.0% (always under). Quarter-hour errors of 30–42% from unsynchronised transmission. Speed bands "not accurate"; vehicle class very poor (1,673 cars reported vs 3,996 counted) [V] ([Sensors 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10303498/)). Elsewhere: 4–7% count error [U] ([eurekamag](https://app-test-eu-west-2.eurekamag.com/research/109/279/109279222.php)). | Use daily and hourly totals with σ ≈ 8–10% plus a possible −5% bias. Do not fit to quarter-hour values or speed bands; use bands at most as a qualitative congestion flag. |
| **Telraam** | V1 accuracy 85–90%. Queues and long red phases drop stationary vehicles into the background. Use uptime ≥ 50% [V] ([Telraam](https://telraam.net/c/blog/precision-accuracy-and-validations-of-the-original-telraam-sensor)). S2 vendor test: cars 93–96% on 12 short videos [V] ([GitHub](https://github.com/Telraam/Telraam-S2/blob/main/count-performance-validation.md)). | Validation only, and only off-peak or outside signal queues. Not for 17. listopadu peaks. |
| **ŘSD census** | Annual average. Needs day-type factors (already done in the audit). | Cordon and gateway totals, weighted low within the day. |
| **Mobile-phone OD** | Correlates at coarse scale; unreliable for short trips between neighbouring areas [V] ([Landmark et al. 2021](https://ideas.repec.org/a/kap/transp/v48y2021i5d10.1007_s11116-020-10151-7.html)). Liège 2025: trip rates and trip-length distributions align, but some survey flows are missed [V] ([Gong et al.](https://orbi.uliege.be/handle/2268/338483)). Lyon: comparable to the survey after scaling [V] ([Fekih et al. 2021](https://ideas.repec.org/a/kap/transp/v48y2021i4d10.1007_s11116-020-10108-w.html)). CZ: SIMs ping at least every 30 min; market share is ~40/40/20 (Vodafone 20%) and varies locally [V] ([data.gov.cz](https://data.gov.cz/%C4%8Dl%C3%A1nky/geoloka%C4%8Dn%C3%AD-data-mobiln%C3%ADch-oper%C3%A1tor%C5%AF-principy-p%C5%99%C3%ADklady-ot%C3%A1zky)). | **Kam dojíždíme** is inter-municipal only, built from recurring-stay categories (commuting = ≥13 visits and ≥50 h), with values <7 suppressed [V] ([kamdojizdime.cz](https://www.kamdojizdime.cz/o-datech)). Use it for gateway shares and the external OD prior, not for intra-city structure. |
| **GTFS** | Scheduled service only. | Exogenous bus and tram vehicles. Not a calibration target. |

**Observability.** Sensor-location theory (review: [Owais 2022](https://www.sciencedirect.com/science/article/pii/S0957417422013173) [U]) and BO4Mob's appendix are consistent: OD pairs whose paths cross no sensor cannot be estimated. Removing them improved BO [V]. Before fitting, compute for each zone pair and gateway whether any calibration sensor sees its routes. Leave unseen cells at the prior.

## 4. Do normal-day calibrations predict closures?

| Event | Observed | Model performance |
|---|---|---|
| York, Fishergate one-lane closure (2001) | Diversion EA→EK; EA travel time 7.6→10.3 min; no evaporation | Static SATURN model fitted pre-closure (α/β = 0.2) broadly right on direction. Needed work-zone saturation flow tuned to 40%. Absolute flows too low [V] ([Watling et al.](https://eprints.whiterose.ac.uk/84533/3/Watling%20et%20al%20Part%20A%202012.pdf)) |
| I-40/I-440, North Carolina work zone (2015) | Diversion 16–19%; peak times up to 89.6 min | Diversion 17–33% (good). Travel times grossly under-predicted. Departure-time shift suspected [V] ([FHWA](https://ops.fhwa.dot.gov/publications/fhwahop16062/chap4.htm)) |
| I-35W collapse (2007) | Drivers avoided the area near the site, then returned over weeks | Meso simulator matched week by week only after adding a decaying "perceived cost" [V] ([Danczyk et al. 2017](https://experts.umn.edu/en/publications/unexpected-versus-expected-network-disruption-effects-on-travel-b/)). Authors say this avoidance was not seen in planned closures |
| Seattle viaduct (2019) | Travel-time changes concentrated at the viaduct ends; INRIX speeds −13 to −20% on some corridors | No forecast comparison [V] ([ISTDM 2021](https://limos.engin.umich.edu/istdm2021/wp-content/uploads/sites/2/2021/05/ISTDM-2021-Extended-Abstract-0050.pdf)); speeds [U] ([seattlepi](https://www.seattlepi.com/viaducttotunnel/article/1st-week-of-Seattle-s-Alaskan-Way-Viaduct-13552888.php)) |
| Atlanta I-85 (2017) | Transit ridership +25% in week 1, settling at +11.5% | Mode shift matters [U] ([BTS](https://www.bts.gov/sites/bts.dot.gov/files/docs/browse-statistical-products-and-data/bts-publications/transportation-statistics-annual-reports/215376/2017-tsar-ch4.pdf)) |
| Hammersmith Bridge (London) | Mobile-GPS flows | SUMO (`routeSampler`, uniform OD) R² 0.24–0.39; GNN 0.82 [V] ([Cheng et al.](https://discovery.ucl.ac.uk/id/eprint/10213910/1/What_If_London_Bridge_Is_Closed_Feature-Aware_Subgraph_Augmentation_for_Modeling_Road_Network_Structure_Changes.pdf)) |
| Capacity reductions, >70 cases in 11 countries | Some traffic "disappears" | [V] ([FHWA summary of Cairns et al. 2002](https://www.fhwa.dot.gov/planning/css/resources/distraffic)); median ≈11% [U] |
| **Olomouc, Velkomoravská 1+1 (Nov 2025)** | 17. listopadu daily +15–16%; 07–08 flat (capacity-bound); 09–12 +23–25% | Shipped static replay +4–5% daily (`closure-planning-analysis.md`) |

**Synthesis.**
- A model calibrated on normal days gets the **direction** and rough **share** of diversion right when its route-cost weights were fitted locally.
- It gets **work-zone capacity**, **departure-time shifts** (peak spreading) and **travel-time magnitudes** wrong unless these are represented explicitly.
- The Olomouc signature is the same: a flat peak with a large shoulder increase is peak spreading against a capacity-bound corridor.
- Treat work-zone discharge, departure-time flexibility and compliance as **scenario parameters**, bracketed by event evidence. Do not infer them from normal-day fits.

## 5. Recommended fusion and calibration approach for Olomouc

### Principles

- **Few parameters, and supply before demand.** This follows FHWA TAT III and the DTA guide [V] ([TAT III](https://ops.fhwa.dot.gov/trafficanalysistools/tat_vol3/sect5.htm), [DTA guide](https://ops.fhwa.dot.gov/publications/fhwahop13015/sec8.htm)).
- **Regularise toward a structured prior.** TAG M3.1 (May 2026) caps how far matrix estimation may move the prior: zonal-cell slope 0.98–1.02 and R² > 0.95; trip-length means within 5%. It also says not to use individual count sites as hard constraints [V] ([TAG M3.1](https://assets.publishing.service.gov.uk/media/6a033d074fb0713aa63ea802/tag-m3-1-highway-assignment-modelling.pdf)).
- **Keep an ensemble.** Do not settle on a single best fit.

### Step 0 — Observation model (no fitting)

- Give each source a likelihood with source-specific σ:
  - Invipo approaches after the audit fixes: ~10%.
  - EnCLOD hourly or daily totals: ~10%, with −5% bias allowed.
  - ŘSD cordon totals: ~15%.
  - Telraam: excluded from fitting.
- Use these σ values as GEH-like weights.
- Mark saturated Invipo intervals: high occupancy and flow near the stop-line maximum. In those intervals counts measure **discharge, not demand**, and must not drive OD factors.

### Step 1 — Supply: global, by road and junction class (≈3–5 parameters)

- **Parameters:**
  - `meso-tls-flow-penalty`, or junction control with real plans where Invipo provides them.
  - `meso-taujf`, the discharge headway, per class (signalised arterial, priority, roundabout).
  - `meso-minor-penalty` [V] ([SUMO Meso](https://sumo.dlr.de/docs/Simulation/Meso.html)).
- **Targets:** Invipo maximum discharge per lane during saturated intervals, compared with simulated discharge. Use Czech saturation-flow norms (~2,000 pcu/h/lane base, per the external report [U]) as a fallback prior.
- **Method:** grid search or 1-D sweeps, cheap enough at this dimension.
- **Then:** fix short-edge TLS artefacts (`netcheck.py --short-tls-edges`) [V].
- **Do not** tune per-link capacities to match counts.

### Step 2 — Demand: a structured prior plus ≈8–15 regularised factors

- **Prior:**
  - Doubly-constrained gravity model on the 61 microzones from population, jobs and day population (microzone indicators).
  - External OD from Kam dojíždíme commuting, plus regional through-traffic.
  - Gateway totals from the ŘSD census.
  - Time-of-day profile from the EnCLOD and Invipo 15-minute shapes.
- **Fitted factors (Gaussian prior around 1):**
  - internal level (1)
  - gravity deterrence (1)
  - gateway-group factors (4–6)
  - through-traffic factor (1)
  - two or three time-profile shape parameters for peak width and shoulder
- **Method:** with this many dimensions, TuRBO or GP-BO with common random seeds, or Nelder–Mead on a few seeds. About 100–300 SUMO-meso + Gawron runs. Evidence: BO works up to ~150 dimensions, and five-coefficient models beat cell-wise adjustment out of sample (§1).
- **Gawron convergence:** use a fixed iteration cap and report the travel-time deviation. SUMO's documented check is the relative standard deviation of mean trip time, not a relative gap, and "results may continue to vary even after 1000 iterations" [V] ([SUMO DUA](https://sumo.dlr.de/docs/Demand/Dynamic_User_Assignment.html)).

### Step 3 — Route choice (1–2 parameters)

- **Parameters:** the generalised-cost time/distance weight (decisive in York) and the Gawron β (SUMO default 0.3 [V]).
- **Target:** observed splits between parallel corridors, such as I/35 Velkomoravská (Invipo junction 120) against 17. listopadu (EnCLOD and Invipo). Do not use `routeSampler` or fixed routes for scenario runs. Keep demand as OD trips routed by DUA (§1, Berlin and Hammersmith).

### Step 4 — Ensemble of plausible demand patterns

- Keep the 10–30 parameter sets whose weighted misfit lies within the noise band of the best fit. This is an approximate posterior, the practical equivalent of [ASNPE](https://papers.nips.cc/paper_files/paper/2024/file/e6da278cdd692077b7e4a99d55573d9c-Paper-Conference.pdf) or of the [PDODE](https://arxiv.org/abs/2204.09229) idea.
- Run every closure calendar on each set and report paired differences and ranking reversals. This implements PROMPT.md's "retain multiple plausible demand patterns".

### Step 5 — Validation and evaluation metric

1. **Base fit on held-out data:**
   - Whole Invipo junctions and one corridor held out before fitting, as in the audit roles.
   - Share with GEH < 5 for hourly flows (TAG guideline > 85%).
   - 15-minute profile NRMSE on EnCLOD and Invipo.
   - Report calibration and hold-out separately.
2. **Event response (the decision-relevant score):** predicted − observed **change** on open approaches for the Nov 2025 1+1 event.
   - Use daily, 07–08 and 09–12 windows, in absolute vehicles and sign agreement.
   - Work-zone discharge is a bracketed scenario input (e.g. 40–70% of normal lane capacity, after York and I-40), not a fitted value.
   - If Invipo per-day history for Nov 2025 at junction 120 (on Velkomoravská) is retrievable, use it once to bracket discharge. Then freeze the model and blind-test on a second event (e.g. July 2026 náměstí Národních hrdinů).
3. **Decision stability:** the share of ensemble members and scenario settings for which the preferred calendar is unchanged.

### What not to attempt

- **Cell-wise or time-sliced OD estimation** (7,622 cells × intervals from ~120 profiles): fits counts, wrecks OD (Mahajan; arXiv 2611.09678).
- **SPSA, W-SPSA or PC-SPSA:** no historical ODs, and unnecessary at ≤15 parameters.
- **EnCLOD speed bands or vehicle classes as targets.** Telraam as a calibration target.
- **Mobile-phone data for intra-city or short-trip structure,** or extrapolation from Vodafone's ~20% share. (The Vodafone files were not opened for this note.)
- **Per-link capacity tweaks, citywide car-following calibration,** and treating saturated detector counts as demand.
- **Differentiable DTA (UNsim) or a GNN surrogate now.** They are legitimate later challengers once several local events exist (out of scope for this step).
- **Probe/FCD speeds:** not available without registration. Raise this with the city (out of scope).

## 6. Biggest open uncertainty

Work-zone discharge and travellers' time-shift response in Olomouc. Normal-day data cannot identify either. Only one partially instrumented event exists (Nov 2025), and on its key link we lack per-day Velkomoravská throughput unless Invipo per-day history can be retrieved. Every calendar comparison should therefore be reported across a bracketed discharge and time-shift range.
