# Count data ("truth") audit – 21 Nov 2026

What the measured counts are, what was wrong with them, and what the model is fitted to. Code: `scripts/sources_counts.py`.

## Fixes

| Source | Problem found | Evidence | Fix |
|---|---|---|---|
| Invipo detectors | Detectors named like `DVA21_va1` were parsed as their own signal group, so the upstream, middle and stop-line detectors of one lane were **added up** (same cars counted 2–3×) | 120 Velkomoravská × Jižní spojka W: 3,806 veh/h → 2,213 after the fix (two-lane cross-section 1,958 + left-turn bay 255) | Group = letters after DV (CROSS naming DV‹group›‹position›‹lane›); a group's volume is its largest cross-section |
| Invipo detectors | Single-day spikes (e.g. 1,554 veh/h on a lane averaging 13) | max vs avg in the 10-min summaries | Drop the highest day per slot: (sum − max)/(n − 1); single detectors > 1,900 veh/h dropped |
| Invipo junctions 136, 128 | Detector layout rotated ~90°: main-road volumes land on side streets (≈ 1,000 veh/h on tř. Svornosti, ≈ 200 on Foerstrova / I/35) | Layout tested at 0/90/180/270° against OSM road classes; 90° and 270° cannot be told apart | Excluded (role excluded, reason in the note) |
| Invipo junction 126 | One controller drives two junctions; groups of several arms were summed onto Přemysla Oráče / Hamerská (3,131–3,133 veh/h on a residential street) | Group bearings spread > 35° on one road | Approaches mixing arms dropped; junction excluded |
| EnCLOD | 5 magnetometers sit on car parks / service roads / driveways, not the street they snap to (Tržnice/Polská, U Letadla, Billa Hynaisova, Šmeralova OUT/17. listopadu, Parkoviště Flora) | OSM Overpass check: service road / parking at 0–10 m, named street ≥ 25 m | Excluded |
| EnCLOD | Partial / outage days (1 Oct, 11 Nov, 24 Nov, 1 Dec 2025 …) counted as full days, deflating means by up to 20 % | Station daily totals far below the station median | Days < 60 % of the station's median weekday total dropped |
| EnCLOD | Period overlapped the Velkomoravská 1+1 lane regime (3 Nov – 19 Dec 2025) and the 28 Oct holiday | ŘSD / city notices | Baseline = weekdays 1 Oct – 2 Nov 2025 without holidays |
| ŘSD census | Annual average (RPDI) was multiplied by an hourly share of a **working day's** traffic | TP 189 (2018) definitions | × 1.12 autumn working day (TP 189 annex 2: autumn Tue–Thu 111–114 % of the weekly average; annex 3.1: Oct–Nov 95–103 % of RPDI) |
| Invipo (not fixed) | Workday summaries include 28 Oct and 17 Nov 2026 holidays (≈ −3 % bias at 07–08) | 37 days per slot = all weekdays incl. holidays | Documented only; needs per-day download |

## Cross-checks between sources (07–08, both directions)

| Road | ŘSD (×1.12) | Invipo (two opposite approaches) | Other |
|---|---|---|---|
| Jižní | 880 | 914 (+4 %) | – |
| Chválkovická | 1,450 | 1,478 (+2 %) | – |
| 17. listopadu | – | 1,146 | EnCLOD 910 / 816; **Telraam 618** |
| Zikova / Aksamitova | – | 347 / 176 | EnCLOD 49 / 36 |

Invipo and ŘSD agree within a few percent. The Telraam camera reads ≈ 35–45 % below the other sources on 17. listopadu, and EnCLOD magnetometers on minor streets read far below nearby Invipo detectors; treat both as low-confidence.

## Natural experiment (EnCLOD, clean days)

During the Velkomoravská 1+1 regime (Nov 2025) daily traffic on **17. listopadu rose ≈ +16 %** (JIH 12,558 → 14,574; Sever 11,782 → 13,705 veh/day) while other EnCLOD stations changed by 0–5 %. 07–08 volumes stayed flat (the peak was already near capacity).

## Fixes found while benchmarking (21 Nov 2026, afternoon)

| Problem | Evidence | Fix (global rule) |
|---|---|---|
| Loading points between a detector and its stop line (e.g. Pavelkova at Olma: the loading node was the end node of the counted approach, so loaded trips skipped the detector) | approach modelled ≈ 0 next to an activity zone | no loading point at the downstream end of any counted edge or within 50 m of a signal (TAG M3.1 §2.4.15) |
| External zones loaded directly onto motorway nodes (Horka n. M., Tršice, Brodek u P.) | external traffic entered on D35 instead of the local roads | external zones load on the nearest node of an ordinary road (no motorway / ramp) |
| ŘSD census sections snapped to a parallel street (road 35 → Rooseveltova, Tovární under the Velkomoravská flyover) | calibration misfit GEH ≈ 32 on a fitted station | edges ranked by mean distance to the section over ± 40 m with the local direction; none within 12 m → no match; OSM refs are not used (road 35 in the city is OSM 635/646 after renumbering) |
| Census sections inside the city were dropped (midpoint in a sliver between zone polygons) | Velkomoravská, Rooseveltova, Foerstrova, Pražská sections missing | sections within 3 km of the city (cordon) kept, inside and out |
| Regional through traffic missing (D35 sections under-fitted 25–45 %) | Vodafone set C movements between other places whose line passes ≤ 8 km from the city were not in the demand | added; far pairs (Brno–Ostrava on the D1) stay out |
| Internal trip ends from Vodafone *net* presence change (departures and arrivals cancel in mixed areas; level factor ≈ 7) | internal level factor | gross trip ends (residents × 0.28, arrivals by day population), selected by cross-validation; level factor 2.6 |

Outer-validation residuals were looked at while finding these; the fixes are rules applied to every station.

## Roles

Calibration: Invipo approaches (except held-out junctions), EnCLOD baseline, ŘSD sections. Held-out validation (never fitted, never used to select a model variant): whole Invipo junctions 105, 125, 130, 135, 211, C107, ŘSD sections 7-1930, 7-4876, 7-4865, 7-1921, every 5th cordon section (by section number) and Telraam.
