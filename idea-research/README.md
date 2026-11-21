# UPOL hackathon: ranked open-data ideas

**41 candidates survived public-presence and open-data triage.**
This is a shortlist of defensible public gaps, not proof that no internal or unindexed implementation exists.

## Workflow

1. Fifty `openai/gpt-6-luna` agents generated eight ideas each from separate domain briefs. Follow-up Luna passes replaced the 25 functional duplicates identified in the first Sol review, including rewriting two replacements that still overlapped. The revised pool retains all 400 slots.
2. Two `openai/gpt-6.2-sol` reviewers checked functional overlap and public evidence, including Olomouc-specific queries, then reviewed the replacements. A similar dataset, or a workflow deployed elsewhere but not covering Olomouc, does not by itself disqualify an idea. Inconclusive evidence and blocked data were excluded.
3. Two `openai/gpt-6.2-astra` agents rated the shortlist independently: local impact (30), data readiness (25), hackathon MVP feasibility (25), differentiation (10), and adoption path (10). The score is the average of the two totals. Ties use mean data-readiness score, then ID.

| Outcome | Ideas |
| --- | ---: |
| gap | 41 |
| exists | 111 |
| uncertain | 220 |
| data-blocked | 28 |
| duplicate | 0 |

## Ranked shortlist

| Rank | Idea | Score / 100 | Astra scores | UPOL catalogue entries |
| ---: | --- | ---: | --- | --- |
| 1 | [Microzone Version Migration QA Report](#45-07) | 89.0 | 88 / 90 | [03](../hackathon-upol-data-index.md#entry-03), [07](../hackathon-upol-data-index.md#entry-07) |
| 2 | [Parking Capacity Audit Queue](#26-01) | 87.0 | 86 / 88 | [05](../hackathon-upol-data-index.md#entry-05) |
| 3 | [Directional count quality watch](#25-05) | 85.5 | 85 / 86 | [06](../hackathon-upol-data-index.md#entry-06), [08](../hackathon-upol-data-index.md#entry-08) |
| 4 | [Microzone Census Crosswalk for City Reporting](#45-01) | 83.5 | 82 / 85 | [03](../hackathon-upol-data-index.md#entry-03), [07](../hackathon-upol-data-index.md#entry-07) |
| 5 | [Research release gate for hospital arrival counts](#18-06) | 82.5 | 82 / 83 | [26](../hackathon-upol-data-index.md#entry-26) |
| 6 | [Schema Drift Sentinel](#49-03) | 82.5 | 83 / 82 | [17](../hackathon-upol-data-index.md#entry-17), [18](../hackathon-upol-data-index.md#entry-18), [19](../hackathon-upol-data-index.md#entry-19), [20](../hackathon-upol-data-index.md#entry-20), [22](../hackathon-upol-data-index.md#entry-22) |
| 7 | [Seasonal OD Data Quality Audit](#31-07) | 82.0 | 81 / 83 | [31](../hackathon-upol-data-index.md#entry-31) |
| 8 | [Publishing-plan coverage audit](#43-03) | 81.5 | 79 / 84 | [22](../hackathon-upol-data-index.md#entry-22) |
| 9 | [Pedestrian Route Change-Impact Note](#28-05) | 80.0 | 78 / 82 | [09](../hackathon-upol-data-index.md#entry-09), [14](../hackathon-upol-data-index.md#entry-14) |
| 10 | [Co-Located Suggestions Reconciliation Agenda](#29-04) | 77.0 | 78 / 76 | [27](../hackathon-upol-data-index.md#entry-27), [28](../hackathon-upol-data-index.md#entry-28) |
| 11 | [Weekday–overnight field-survey sampling frame](#32-05) | 77.0 | 77 / 77 | [03](../hackathon-upol-data-index.md#entry-03) |
| 12 | [University Walk-Link Catchment Brief](#28-03) | 75.5 | 73 / 78 | [09](../hackathon-upol-data-index.md#entry-09), [14](../hackathon-upol-data-index.md#entry-14) |
| 13 | [A Street Count Is Not a Citywide Trend](#50-02) | 75.0 | 75 / 75 | [06](../hackathon-upol-data-index.md#entry-06), [08](../hackathon-upol-data-index.md#entry-08) |
| 14 | [Parking Capacity Arithmetic Challenge](#50-05) | 74.0 | 74 / 74 | [05](../hackathon-upol-data-index.md#entry-05), [08](../hackathon-upol-data-index.md#entry-08) |
| 15 | [Interchange heat-stress intervention shortlist](#23-03) | 73.5 | 74 / 73 | [03](../hackathon-upol-data-index.md#entry-03), [04](../hackathon-upol-data-index.md#entry-04), [22](../hackathon-upol-data-index.md#entry-22) |
| 16 | [Preschool outdoor heat exposure action list](#12-06) | 73.0 | 74 / 72 | [03](../hackathon-upol-data-index.md#entry-03), [04](../hackathon-upol-data-index.md#entry-04), [22](../hackathon-upol-data-index.md#entry-22) |
| 17 | [Heritage Reachability Gap Finder](#36-02) | 71.0 | 71 / 71 | [22](../hackathon-upol-data-index.md#entry-22) |
| 18 | [Preschool access via public transport](#12-07) | 70.5 | 71 / 70 | [22](../hackathon-upol-data-index.md#entry-22) |
| 19 | [Station-to-campus walkability audit](#24-01) | 70.0 | 68 / 72 | [09](../hackathon-upol-data-index.md#entry-09), [14](../hackathon-upol-data-index.md#entry-14) |
| 20 | [Winter Parking Capacity Readiness Checklist](#26-08) | 70.0 | 71 / 69 | [05](../hackathon-upol-data-index.md#entry-05), [04](../hackathon-upol-data-index.md#entry-04) |
| 21 | [Sound-window comparability gate](#47-05) | 69.5 | 69 / 70 | [06](../hackathon-upol-data-index.md#entry-06) |
| 22 | [Library catchment gap finder](#16-01) | 68.5 | 70 / 67 | [03](../hackathon-upol-data-index.md#entry-03), [07](../hackathon-upol-data-index.md#entry-07), [09](../hackathon-upol-data-index.md#entry-09) |
| 23 | [Protected-park pressure change ledger](#42-08) | 68.0 | 67 / 69 | [09](../hackathon-upol-data-index.md#entry-09), [22](../hackathon-upol-data-index.md#entry-22) |
| 24 | [Cool-route wayfinding for a hot-afternoon walk](#02-01) | 67.5 | 67 / 68 | [09](../hackathon-upol-data-index.md#entry-09), [27](../hackathon-upol-data-index.md#entry-27), [28](../hackathon-upol-data-index.md#entry-28) |
| 25 | [Sports Ground Heat-Exposure Survey Queue](#38-07) | 67.5 | 70 / 65 | [03](../hackathon-upol-data-index.md#entry-03), [09](../hackathon-upol-data-index.md#entry-09) |
| 26 | [Amenity Category Removal Scenario Test](#35-02) | 65.5 | 65 / 66 | [03](../hackathon-upol-data-index.md#entry-03), [07](../hackathon-upol-data-index.md#entry-07) |
| 27 | [Regional Producer Directory Claim Reconciliation](#39-02) | 65.5 | 65 / 66 | [22](../hackathon-upol-data-index.md#entry-22) |
| 28 | [Regional transit service reachability checklist](#05-04) | 65.0 | 65 / 65 | [22](../hackathon-upol-data-index.md#entry-22) |
| 29 | [Weather-aware detector validity report](#46-05) | 62.5 | 62 / 63 | [04](../hackathon-upol-data-index.md#entry-04), [06](../hackathon-upol-data-index.md#entry-06), [08](../hackathon-upol-data-index.md#entry-08), [23](../hackathon-upol-data-index.md#entry-23) |
| 30 | [School-route exposure-aware routing](#48-02) | 60.0 | 57 / 63 | [06](../hackathon-upol-data-index.md#entry-06), [09](../hackathon-upol-data-index.md#entry-09), [22](../hackathon-upol-data-index.md#entry-22) |
| 31 | [Open Indicator Portability Benchmark](#45-08) | 58.0 | 58 / 58 | [03](../hackathon-upol-data-index.md#entry-03), [07](../hackathon-upol-data-index.md#entry-07), [08](../hackathon-upol-data-index.md#entry-08) |
| 32 | [Garden Watering Shift Planner](#07-01) | 57.0 | 58 / 56 | [04](../hackathon-upol-data-index.md#entry-04), [08](../hackathon-upol-data-index.md#entry-08) |
| 33 | [Heat-safe doorstep check rota](#19-05) | 56.5 | 56 / 57 | [03](../hackathon-upol-data-index.md#entry-03), [04](../hackathon-upol-data-index.md#entry-04), [07](../hackathon-upol-data-index.md#entry-07), [08](../hackathon-upol-data-index.md#entry-08) |
| 34 | [Night pharmacy coverage audit](#32-04) | 56.5 | 56 / 57 | [03](../hackathon-upol-data-index.md#entry-03), [22](../hackathon-upol-data-index.md#entry-22) |
| 35 | [Parking-related idling pressure check](#48-06) | 55.5 | 56 / 55 | [05](../hackathon-upol-data-index.md#entry-05), [06](../hackathon-upol-data-index.md#entry-06) |
| 36 | [Consultation hours that reach working residents](#44-04) | 55.5 | 56 / 55 | [31](../hackathon-upol-data-index.md#entry-31) |
| 37 | [Outdoor Facility Coexistence Trial Allocator](#38-08) | 54.5 | 53 / 56 | [09](../hackathon-upol-data-index.md#entry-09) |
| 38 | [Quiet-route request evidence pack](#47-02) | 54.0 | 55 / 53 | [06](../hackathon-upol-data-index.md#entry-06), [09](../hackathon-upol-data-index.md#entry-09) |
| 39 | [Nighttime public-service continuity checklist](#32-08) | 52.0 | 53 / 51 | [03](../hackathon-upol-data-index.md#entry-03), [22](../hackathon-upol-data-index.md#entry-22) |
| 40 | [Flood notice reference-time and stage consistency check](#05-06) | 51.5 | 53 / 50 | [27](../hackathon-upol-data-index.md#entry-27), [28](../hackathon-upol-data-index.md#entry-28) |
| 41 | [Randomized household sleep diary for shade and ventilation](#01-06) | 46.5 | 48 / 45 | [04](../hackathon-upol-data-index.md#entry-04), [08](../hackathon-upol-data-index.md#entry-08) |

<a id="45-07"></a>

### 1. Microzone Version Migration QA Report · 89.0/100

- **For:** City GIS data steward accepting a refreshed microzone dataset into a reporting pipeline
- **Decision:** Approve, reject or flag a new boundary release before analysts compare its statistics with prior editions.
- **MVP:** Run topology and correspondence checks across the three listed versions: geometry validity, splits/merges, sliver overlaps, unmatched zones, area changes and indicator-field coverage; emit a concise machine-readable QA report.
- **Public gap:** All three public polygon layers are confirmed. The EnCLOD plan explains the zoning rationale but the targeted version searches found no acceptance report that checks splits, merges, slivers and cross-version indicator-field coverage. Unlike trend rebasing, this output is a release QA decision.
- **Data limitation:** The index does not provide actual layer IDs, schemas or version dates; QA can validate supplied files but cannot infer why a boundary changed or certify official status.
- **Astra 1:** The three confirmed layers let a GIS steward test a release against real boundary and field changes without assuming population is uniformly distributed. **Key risk:** The steward must set sliver tolerances and distinguish intended splits from defects before rejecting a release.
- **Astra 2:** Three confirmed polygon versions let a city steward test actual splits, coverage and field loss before accepting a release. **Key risk:** The steward must distinguish intended boundary changes from defects and set meaningful sliver tolerances.
- **Nearest public sources:** [Agregace_hotovo_v2_gdb – v1, v1_2 and v2 layer metadata](<https://services1.arcgis.com/AGrMjSBR7fxJYLfU/arcgis/rest/services/Agregace_hotovo_v2_gdb/FeatureServer?f=pjson>) · [Projekt EnCLOD přináší první výstupy z chytré senzorové sítě v Olomouci](<https://www.geoinformatics.upol.cz/projekt-enclod-prinasi-prvni-vystupy-z-chytre-senzorove-site-v-olomouci/>) · [EnCLOD D1.4.1 – Local Action Plans](<https://enclod.uniza.sk/wp-content/uploads/2025/09/D1.4.1.pdf>)

<a id="26-01"></a>

### 2. Parking Capacity Audit Queue · 87.0/100

- **For:** Olomouc city parking asset manager
- **Decision:** Which parking areas should receive a capacity-count verification before investment or rule changes?
- **MVP:** Compare occupancy-series peak counts against published capacity by area; flag persistent over-capacity, implausibly low use, and missing months. Export a ranked field-audit list with evidence dates.
- **Public gap:** EnCLOD already identifies over-capacity readings at Hájek (e.g. 124% on weekend nights in its pre/post comparison); the city surveys parking and hackathon demos find vacancies. The specific gap in the material reviewed is treating discrepancies and missing months as validation exceptions and producing a capacity-recount queue.
- **Data limitation:** Catalogue says eight car parks while CITIQ describes nine; definitions and coverage need reconciliation. Published aggregates do not reveal uncounted curbside parking or cause of discrepancies.
- **Astra 1:** Monthly capacity and occupancy files plus the documented Hájek exceedance give a parking manager a concrete case for a recount queue. **Key risk:** Reconcile the eight versus nine area definitions and check counter drift before attributing an exception to capacity.
- **Astra 2:** Monthly capacity and occupancy files turn the documented Hájek overcount into a repeatable recount decision across sites. **Key risk:** Reconcile the eight versus nine areas and the capacity in effect on each flagged date.
- **Nearest public sources:** [Hackathon Olomouckého kraje – results](<https://hackathon.upol.cz/>) · [Jak se mění dopravní chování Olomoučanů? Nová data ukazují trendy](<https://www.olomouc.eu/aktualni-informace/aktuality/30732>) · [Data – Hackathon Olomouckého kraje](<https://hackathon.upol.cz/en/data/>) · [CITIQ Data Portal Hub](<https://iot.citiq.cloud/portal/docs/>) · [EnCLOD Olomouc workshop, June 2025](<https://olomouc.digital/wp-content/uploads/2025/06/EnCLOD.Olomouc.workshop.June2025.pdf>)

<a id="25-05"></a>

### 3. Directional count quality watch · 85.5/100

- **For:** EnCLOD sensor network operator
- **Decision:** Which directional counters need a data-quality check before planners use their counts?
- **MVP:** Check open count samples for missing time bins, implausible negative values, repeated flatlines, abrupt discontinuities, and mismatched direction/lane series; create an operator review queue.
- **Public gap:** UP’s published research compares EnCLOD and Telraam at Envelopa and validates selected observations against manual counts. CITIQ exposes direction-tagged series, but targeted local workflow and data-quality searches found no public per-direction missing-bin, flatline and inconsistency queue for the network operator. This is evidence about the public footprint, not internal QA.
- **Data limitation:** The catalogue exposes sample files and portal views, not guaranteed complete histories or sensor-health/status fields. Statistical flags are review prompts and cannot distinguish a fault from real traffic change.
- **Astra 1:** Published directional samples support an operator queue whose detection of missing intervals and flatlines can be tested with known omissions. **Key risk:** Review flags against operator records so quiet directions and real traffic shifts do not swamp sensor faults.
- **Astra 2:** Direction-tagged samples support a repeatable operator queue whose missing-bin and flatline checks can be tested with known gaps. **Key risk:** Use the expected reporting cadence and operator logs to distinguish sensor faults from quiet periods.
- **Nearest public sources:** [Geovisualization of Mobility Patterns Using Multisource Data: A Case Study at Envelopa Campus, Olomouc, Czechia](<https://theses.cz/id/wbg9rx/>) · [Komínek – práce UP o měření dopravy pomocí Telraamu](<https://www.geoinformatics.upol.cz/dprace/rigo/Kominek25/text/Kominek_RNDr_25.pdf>) · [Data Portal Hub](<https://iot.citiq.cloud/portal/docs/>)

<a id="45-01"></a>

### 4. Microzone Census Crosswalk for City Reporting · 83.5/100

- **For:** Olomouc municipal analyst preparing an annual neighborhood indicator report
- **Decision:** Choose whether to report a trend on the published microzone boundaries or recompute it on one stable reference geography.
- **MVP:** Compare v1, v1_2 and v2 microzone polygons, compute area-overlap weights, and export a documented crosswalk and recalculated totals for indicators available in both vintages.
- **Public gap:** Direct ArcGIS service metadata confirms all three polygon layers (v1, v1_2 and v2). EnCLOD's public dashboard and action plan describe comparisons, but the version-specific searches did not show weights for recomputing a neighbourhood trend on one stable geography.
- **Data limitation:** Catalogue confirms versions and formats but does not expose layer IDs, schema or vintage dates; usable fields and matching versions must be verified from downloads. Area weighting is not population weighting.
- **Astra 1:** Three confirmed polygon vintages support reusable overlap weights for analysts who otherwise compare totals across shifting boundaries. **Key risk:** An area-weighted split may preserve city totals while moving residents into uninhabited parts of a zone.
- **Astra 2:** Three confirmed boundary vintages make reusable overlap weights valuable for reporting trends on a common geography. **Key risk:** Even weights that sum to one can badly misallocate population in a split zone with concentrated housing.
- **Nearest public sources:** [Agregace_hotovo_v2_gdb – v1, v1_2 and v2 layer metadata](<https://services1.arcgis.com/AGrMjSBR7fxJYLfU/arcgis/rest/services/Agregace_hotovo_v2_gdb/FeatureServer?f=pjson>) · [Projekt EnCLOD přináší první výstupy z chytré senzorové sítě v Olomouci](<https://www.geoinformatics.upol.cz/projekt-enclod-prinasi-prvni-vystupy-z-chytre-senzorove-site-v-olomouci/>) · [EnCLOD D1.4.1 – Local Action Plans](<https://enclod.uniza.sk/wp-content/uploads/2025/09/D1.4.1.pdf>)

<a id="18-06"></a>

### 5. Research release gate for hospital arrival counts · 82.5/100

- **For:** FN Olomouc data steward preparing an arrival-statistics release for researchers
- **Decision:** Which grouping and suppression rules make hospital vehicle-arrival statistics useful for research without exposing small or distinctive gate-time counts?
- **MVP:** Prototype a release table from anonymised gate records aggregated by gate, broad date/time period and vehicle type; apply minimum-cell suppression and complementary suppression where totals would reveal suppressed cells, then compare released summaries with unsuppressed aggregates to document utility loss. The workflow is a disclosure/utility review, not an infrastructure or service audit.
- **Public gap:** FNOL/UP publicly document gate-data analysis and an already anonymized hackathon extract with day, place and vehicle-type context. The targeted release searches did not find a local table-release review that compares grouping and complementary suppression with the unsuppressed aggregate to quantify utility loss. ČSÚ's confidentiality practice is a methodological precedent, not a release review for these hospital counts. The demo can start with documented day-level fields and does not certify publication safety.
- **Data limitation:** The catalogue does not establish exact timestamp granularity, stable gate categories, or a formal privacy guarantee; rare vehicle types and distinctive locations may remain identifying. Validate source fields and suppression thresholds with a disclosure review before any publication.
- **Astra 1:** The documented gate workbook supports a steward comparing disclosure controls by how many useful counts each preserves. **Key risk:** A suppressed cell may still be deducible across released totals or tables; a demo is not release approval.
- **Astra 2:** FNOL's gate workbook supports a day-level release trial with measurable suppression loss rather than another traffic analysis. **Key risk:** Totals across overlapping tables may reveal rare cells even after a single table passes its checks.
- **Nearest public sources:** [Data | Hackathon Olomouckého kraje](<https://hackathon.upol.cz/en/data/>) · [Analysis and visualization of data from the entrance system of Olomouc University Hospital](<https://www.geoinformatics.upol.cz/projekty/analyza-a-vizualizace-dat-z-vjezdoveho-systemu-fnol/?lang=en>) · [Veřejná databáze na internetu ČSÚ](<https://csu.gov.cz/verejna_databaze_na_internetu_csu>)

<a id="49-03"></a>

### 6. Schema Drift Sentinel · 82.5/100

- **For:** A data engineer consuming municipal or regional ArcGIS open datasets
- **Decision:** Did a published layer's structure change in a way that will break my ingestion pipeline?
- **MVP:** Given a public service URL and layer, periodically fetches metadata and a small public sample, snapshots field names/types, geometry type, and spatial reference, then produces a diff and CI-friendly alert.
- **Public gap:** UP has an ArcGIS publication manual and NKOD runs metadata/link checks. Targeted EnCLOD and ArcGIS searches did not show a local consumer-side monitor diffing ArcGIS field types, geometry and CRS over time with a pipeline alert.
- **Data limitation:** The index notes some service responses were unavailable and does not establish stable layer IDs or uptime; service access and metadata must be checked before relying on monitoring.
- **Astra 1:** A field-type or CRS diff gives local data consumers a testable pipeline warning that catalogue link checks would miss. **Key risk:** A timeout or republished layer ID must be distinguished from a genuine schema change.
- **Astra 2:** ArcGIS layer metadata gives consumers testable field, geometry and CRS alerts beyond existing link checks. **Key risk:** An unavailable endpoint or reassigned layer ID must not be reported as deletion of every field.
- **Nearest public sources:** [Manuál pro publikaci otevřených dat na Katedře geoinformatiky UP](<https://dprace.geoinf.upol.cz/dprace/magisterske/kocvarova20/prace_ke_stazeni/priloha_7_manual_publikace_dat.pdf>) · [Projekt EnCLOD přináší první výstupy z chytré senzorové sítě v Olomouci](<https://www.geoinformatics.upol.cz/projekt-enclod-prinasi-prvni-vystupy-z-chytre-senzorove-site-v-olomouci/>) · [Datová kvalita – Vývojový Portál o datech České republiky](<https://pod-develop.dia.gov.cz/datov%C3%A1-kvalita/>)

<a id="31-07"></a>

### 7. Seasonal OD Data Quality Audit · 82.0/100

- **For:** Public-sector data steward maintaining a regional mobility evidence pack
- **Decision:** Decide which seasonal municipality pairs are safe to compare and which should be marked incomparable or incomplete.
- **MVP:** Validate the four public OD extracts for municipality coverage, duplicate pairs, missing values, category consistency, and count availability; export an issue log and comparison-ready subset.
- **Public gap:** The national portal describes its periods and outputs, and census methodology offers another flow series. Neither nearest public workflow provides an extract-by-extract queue for duplicated or absent OD pairs, inconsistent categories and comparability before publication.
- **Data limitation:** The catalogue describes available databases but does not guarantee identical schemas or suppression conventions across periods; users must retain the audit caveats.
- **Astra 1:** Four named seasonal OD extracts and period methods give a steward real comparisons for a repeatable pre-analysis audit. **Key risk:** Without period-specific suppression rules, absent pairs cannot be classified as erroneous or zero.
- **Astra 2:** Four public OD extracts support a reproducible audit that identifies which flows can be compared before analysis. **Key risk:** An absent OD pair may be suppressed rather than missing; resolve that convention before rejecting rows.
- **Nearest public sources:** [Portál geolokačních dat – Kam dojíždíme?](<https://www.kamdojizdime.cz/portal-geolokacnich-dat>) · [O datech – Kam dojíždíme?](<https://www.kamdojizdime.cz/o-datech>) · [Dojížďka: jak údaje vznikají](<https://statnifinance.cz/dojizdka/metodika>)

<a id="43-03"></a>

### 8. Publishing-plan coverage audit · 81.5/100

- **For:** Olomouc-region open-data coordinator
- **Decision:** Which items in the regional publishing plan appear to have a corresponding public dataset record, and which require a human coverage check?
- **MVP:** Load the public plan layer and compare its published item labels against the regional open-data catalogue, producing a review table with exact/possible/no match and source links.
- **Public gap:** DATAOK publishes a plan as well as a searchable catalogue. The ArcGIS table has a title and published flag, but the targeted search did not find an independent exact/ambiguous/missing reconciliation against live catalogue records, as opposed to showing the plan's declared status.
- **Data limitation:** Plan schema, intended publication dates and a stable cross-catalogue identifier are not specified in the index; matches are candidates, not proof of delivery or compliance.
- **Astra 1:** A coordinator can check the plan's declared publication status against actual catalogue entries and review ambiguous title matches. **Key risk:** Renamed datasets and an incomplete catalogue pull can make delivered items appear absent.
- **Astra 2:** The regional coordinator can compare the plan's published flag with linked catalogue evidence and adjudicate ambiguous matches. **Key risk:** One plan item may map to several renamed datasets, so title matching alone can falsely flag nonpublication.
- **Nearest public sources:** [DATAOK.CZ: Otevřená data Olomouckého kraje přehledně a srozumitelně](<https://www.olkraj.cz/aktuality-clanku/dataok-cz-otevrena-data-olomouckeho-kraje-prehledne-a-srozumitelne>) · [ArcGIS REST – publikační plán, tabulka 0](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/publika%C4%8Dn%C3%AD_pl%C3%A1n_Olomouck%C3%A9ho_kraje/FeatureServer/0?f=pjson>)

<a id="28-05"></a>

### 9. Pedestrian Route Change-Impact Note · 80.0/100

- **For:** City street-works coordinator communicating a temporary pedestrian-network disruption
- **Decision:** For a planned blocked street segment, which routine walking origin-destination pairs acquire the largest detours and what alternate route should be communicated?
- **MVP:** Allow a coordinator to mark a blocked OSM link and enter a small set of public destinations and representative origins; recalculate routes with that link removed; create a printable detour-impact note with affected pairs and alternate paths.
- **Public gap:** City and police closure maps publish actual notices or primarily vehicle detours, and the barrier map inventories selected walking routes. The searched public products did not recalculate representative pedestrian trips under a proposed single-link removal and rank their added distance.
- **Data limitation:** No verified city construction-closure feed is listed; closures and dates must be entered manually, and routing reflects mapped rather than confirmed temporary conditions.
- **Astra 1:** A coordinator can quantify added walking distance for a proposed closure before issuing a notice, without needing a live closure feed. **Key risk:** Walk the proposed alternate path; a mapped crossing may also be inaccessible during the works.
- **Astra 2:** Removing one mapped link produces a measurable change in walking distance for trips omitted from vehicle detour notices. **Key risk:** Walk the proposed alternative during the closure to confirm crossings and temporary access.
- **Nearest public sources:** [Dopravní aktuality – město Olomouc](<https://www.olomouc.eu/portal/dopravni-aktuality>) · [Dopravní Informace – Policie ČR](<https://cdi.policie.gov.cz/doprava-web-iframe/mapa>) · [Bezbariérová mapa online](<https://www.olomouc.eu/obcan/socialni-sluzby/projekt-bezbarierova-olomouc/13542>)

<a id="29-04"></a>

### 10. Co-Located Suggestions Reconciliation Agenda · 77.0/100

- **For:** Olomouc public-consultation moderator preparing a facilitated discussion of conflicting place-based suggestions
- **Decision:** Where do open perception GeoJSON layers place different resident concerns together, and what concrete questions should a moderator ask to reconcile them without deciding which infrastructure should win?
- **MVP:** Overlay available open fear and cycling-perception GeoJSON features, identify locations where distinct suggestion themes overlap or fall within a stated proximity, and prepare a moderator's case sheet for each co-location. Each sheet records the source themes and geometry and offers neutral, specific prompts about the situations, users, times, and trade-offs participants mean; it produces discussion questions, not a ranking, recommendation, or new public map.
- **Public gap:** Olomouc publishes separate fear and cycling perception layers. Live GeoJSON samples returned point geometry plus a reported fear reason (duvod) and a cycling prompt category (typ_nazev), respectively. The closest local precedent, the UPOL two-wheeled mobility study, combines cycling geometries and uses follow-up interviews to interpret findings and recommend improvements. I found no public Olomouc workflow that pairs fear and cycling reports by proximity and turns those pairs into neutral, site-specific moderator questions. The closest revised idea, 29-05, also produces consultation prompts, but it selects broad-area themes to include and validates priorities; this one asks how to reconcile different accounts at the same site. Co-location alone is not evidence of conflict.
- **Data limitation:** Layer schemas and category fields must be verified before use; co-location indicates spatial coincidence, not that the same people submitted both suggestions or that either claim is representative or objectively true. Proximity is a discussion aid, not a conflict score. Use only open layers, retain source references for moderator review, and do not rank infrastructure, assess survey coverage, suppress data, or publish new maps.
- **Astra 1:** Confirmed reason and category fields support traceable pairs of reports that a moderator can discuss rather than merely overlay. **Key risk:** Check pairs with a moderator: proximity across a road or junction need not mean the reports describe the same situation.
- **Astra 2:** Verified fear reasons and cycling categories let a moderator trace a site question back to two actual reports. **Key risk:** A proximity threshold can pair reports on opposite sides of a barrier about unrelated situations.
- **Nearest public sources:** [Nový web ukáže, jak lidé vnímají Olomouc. Pocitové mapy pomohou s plánováním města](<https://www.olomouc.eu/aktualni-informace/aktuality/31044>) · [Sustainable two-wheeled mobility in Olomouc: a participatory mapping approach](<https://www.tandfonline.com/doi/full/10.1080/17445647.2026.2644002>) · [Pocit nebezpečí v Olomouci – point layer schema](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/pocit_nebezpe%C4%8D%C3%AD_v_Olomouci/FeatureServer/0?f=pjson>) · [Cyklistika v Olomouci – point layer schema](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/cyklistika_v_Olomouci_%E2%80%93_body/FeatureServer/0?f=pjson>)

<a id="32-05"></a>

### 11. Weekday–overnight field-survey sampling frame · 77.0/100

- **For:** Olomouc municipal field-research coordinator designing a resident and visitor survey
- **Decision:** Which microzones should receive field-survey sampling effort to represent both weekday daytime presence and overnight population, rather than simply where services or amenities are located?
- **MVP:** Create a microzone sampling table that contrasts weekday daytime and overnight population denominators, groups zones into low/medium/high strata for each, and recommends a balanced zone sample spanning daytime-heavy, overnight-heavy, and similar-population zones. Include population denominators and stratum labels in a fieldwork export; do not rank sites for service placement.
- **Public gap:** EnCLOD publishes microzone indicators and UPOL documents day/night population estimates. The closest public work describes or compares where people are estimated to be; it does not turn those estimates into a stratified zone sample and fieldwork table. This is a sampling frame, not a guarantee of representativeness or the volunteer shift assignment in 44-07.
- **Data limitation:** The catalogue does not specify the population indicator definitions, reference dates, or exact schema, and zone-level totals are not individual survey sampling frames. Validate denominators and weekday/time-period meaning with the data steward; the output selects zones for representative fieldwork, not service or amenity locations.
- **Astra 1:** Turning day and night population estimates into explicit fieldwork strata gives researchers a checkable zone selection. **Key risk:** Confirm that daytime estimates describe weekdays; balanced zones alone do not produce a representative sample of people.
- **Astra 2:** Day and night counts for 61 zones can produce a fieldwork sample with inspectable coverage of contrasting zone types. **Key risk:** Confirm that the daytime denominator actually refers to weekdays; zone balance does not ensure respondent balance.
- **Nearest public sources:** [EnCLOD local action plans](<https://www.interreg-central.eu/wp-content/uploads/2025/05/EnCLOD_D1.4.1.pdf>) · [Projekt EnCLOD přináší první výstupy z chytré senzorové sítě v Olomouci](<https://www.geoinformatics.upol.cz/projekt-enclod-prinasi-prvni-vystupy-z-chytre-senzorove-site-v-olomouci/>) · [UPOL day and night population grid outputs](<https://dprace.geoinf.upol.cz/dprace/bakalarske/koutnik25/vystupy.html>)

<a id="28-03"></a>

### 12. University Walk-Link Catchment Brief · 75.5/100

- **For:** UP facilities planner coordinating pedestrian links between university buildings
- **Decision:** Which pairs of UP buildings have unexpectedly long walking routes relative to straight-line distance and merit a campus-link review?
- **MVP:** Join workplace coordinates to an OSM walking graph; calculate pairwise route distance and detour ratio for selected buildings; produce a table of high-detour pairs and their route traces for facilities discussion.
- **Public gap:** The city's barrier map surveys selected routes; the published Olomouc pedestrian-accessibility study is city-scale and UP lists services by site. None of those found compares network versus straight-line distances for pairs of UP workplaces to flag specific missing campus links.
- **Data limitation:** The workplace sheet provides locations, not entrances; OSM may omit campus shortcuts or building access paths, so computed routes are screening results only.
- **Astra 1:** Pairwise detour ratios turn the UP workplace list into specific traces facilities staff can walk and verify. **Key risk:** Missing campus shortcuts or outdated workplace coordinates can dominate the largest ratios.
- **Astra 2:** Building codes and coordinates make a pairwise detour table practical for UP facilities to verify on campus. **Key risk:** Short straight-line separations amplify entrance-position errors and can dominate the ranking.
- **Nearest public sources:** [Bezbariérová mapa online](<https://www.olomouc.eu/obcan/socialni-sluzby/projekt-bezbarierova-olomouc/13542>) · [Územní plán Olomouc – odůvodnění](<https://www.olomouc.eu/administrace/repository/gallery/articles/87_/8741/V2_II_oduvodneni.cs.pdf>) · [A generalized framework for measuring pedestrian accessibility](<https://acuresearchbank.acu.edu.au/download/8397b8c89cafaf79a4cd34e465849a3db75d960ba660b4103718afc215f931bd/4116360/AM_Liu_2021_A_generalized_framework_for_measuring_pedestrian.pdf>) · [Stravování – Koleje a menzy UP](<https://skm.upol.cz/studenti/stravovani/>)

<a id="50-02"></a>

### 13. A Street Count Is Not a Citywide Trend · 75.0/100

- **For:** Civics or geography teacher leading a short lesson on interpreting traffic counts.
- **Decision:** What can a pupil responsibly conclude from a selected traffic profile and time window, and what cannot be generalized?
- **MVP:** Students choose a profile, date range, interval, and vehicle category; make a small-multiple count chart and write a claim with a built-in coverage caveat showing that the sensor samples a location rather than all city travel.
- **Public gap:** EnCLOD and the Envelopa app support selected profile/time views for analysis. The targeted classroom search did not locate a published school exercise in which pupils must separate what the selected detector measured from a general claim about citywide traffic.
- **Data limitation:** Catalogue identifies sample CSVs and public views but not a guaranteed complete historical extract or common field schema; profile coverage is only roughly 30 locations and cannot represent all streets.
- **Astra 1:** A teacher can grade whether pupils limit a claim to the sampled profile, a learning outcome beyond reproducing an existing traffic chart. **Key risk:** Check transfer to a second unseen profile so a copied caveat does not count as understanding sampling bias.
- **Astra 2:** A teacher can grade whether a pupil's claim respects detector coverage using actual local samples rather than another dashboard. **Key risk:** Check whether pupils transfer the caveat to an unseen profile instead of copying the supplied wording.
- **Nearest public sources:** [Další vzdělávání pedagogických pracovníků – UPOL](<https://www.geoinformatics.upol.cz/verejnost/dalsi-vzdelavani-pedagogickych-pracovniku/>) · [Data a aplikace – Olomouc Digital](<https://olomouc.digital/data-aplikace/>) · [Envelopa Mobility – Time Comparison](<https://mariaannaa.github.io/envelopa_dashboard/time_comparison.html>)

<a id="50-05"></a>

### 14. Parking Capacity Arithmetic Challenge · 74.0/100

- **For:** Olomouc classroom teacher running a lesson on capacity, occupancy, and the difference between counts and percentages.
- **Decision:** Which public car-park time slots are near capacity, and how sensitive is that judgment to the chosen threshold?
- **MVP:** Students select one monthly CSV, identify capacity and occupancy fields from its description, compute occupancy share, test two thresholds, and produce a short evidence table with missing-data flags.
- **Public gap:** CITIQ supplies the monthly occupancy and capacity files, and local parking reports already compare counts and capacity. Targeted classroom searching found no published Olomouc worksheet asking pupils to recalculate occupancy and test how two near-full thresholds affect the claim while preserving missing records.
- **Data limitation:** Catalogue descriptions differ between eight city car parks and nine CITIQ areas; verify each file's field meaning and completeness. Occupancy does not establish why drivers chose a location.
- **Astra 1:** Documented monthly files make a threshold exercise easy to grade, though the arithmetic differs little from existing occupancy comparisons. **Key risk:** Check whether pupils distinguish missing occupancy from zero when counting near-full hours.
- **Astra 2:** Documented monthly files make threshold arithmetic easy to verify in class, though the calculation itself is already familiar. **Key risk:** An absent observation counted as zero would teach a false conclusion about how often a lot was near full.
- **Nearest public sources:** [Další vzdělávání pedagogických pracovníků – UPOL](<https://www.geoinformatics.upol.cz/verejnost/dalsi-vzdelavani-pedagogickych-pracovniku/>) · [CITIQ Data Portal Hub](<https://iot.citiq.cloud/portal/docs/>) · [Data – Hackathon Olomouckého kraje](<https://hackathon.upol.cz/en/data/>) · [Jak se mění dopravní chování Olomoučanů? Nová data ukazují trendy](<https://www.olomouc.eu/aktualni-informace/aktuality/30732>)

<a id="23-03"></a>

### 15. Interchange heat-stress intervention shortlist · 73.5/100

- **For:** Municipal public-space designer choosing bus-tram transfer stops for shade or cooling treatment.
- **Decision:** Select candidate interchange areas where transfer waiting coincides with high heat exposure and nearby population/service demand.
- **MVP:** Join transit stops and routes to microzone population/temperature indicators and available sensor temperatures; produce a shortlist with evidence and a field-validation task for each location.
- **Public gap:** The city’s MHD shelter concept specifies design, responsibilities and an action plan, while EnCLOD maps urban heat and DPMO maps interchanges. The targeted search did not establish that the city orders interchange cooling inspections by combined heat and nearby population/service context; the shortlist is for field checks, not measured transfer demand.
- **Data limitation:** No measured passenger waiting or transfer volumes, shade inventory, or stop-level heat readings are assured; microzone data is aggregated and sensor coverage sparse.
- **Astra 1:** Combining interchange locations and heat context can target field visits within the city's existing shelter planning work. **Key risk:** Nearby residents are not transfer passengers; validate waiting volumes and afternoon shade at sampled stops.
- **Astra 2:** Transit and heat layers can help the city choose which interchanges to inspect under its shelter plan. **Key risk:** Nearby residents and route counts may rank a lightly used stop above an exposed, busy transfer point.
- **Nearest public sources:** [Data a aplikace - Olomouc Digital](<https://olomouc.digital/data-aplikace/>) · [Plán sítě – DPMO](<https://www.dpmo.cz/informace-pro-cestujici/plan-site/>) · [Koncepce správy a obnovy přístřešků MHD](<https://kam.olomouc.eu/wp-content/uploads/2026/05/Kon_pristresky_fin.pdf>)

<a id="12-06"></a>

### 16. Preschool outdoor heat exposure action list · 73.0/100

- **For:** Kindergarten facilities manager deciding where to assess shade and outdoor-space adaptations
- **Decision:** Which preschool sites should be checked first for heat mitigation on hot days?
- **MVP:** Rank kindergarten locations by nearby microzone surface-temperature/greenery indicators and nearby public sensor observations; export a shortlist for on-site shade audits.
- **Public gap:** The targeted search found actual thermal measurements at selected local playgrounds and adaptation projects at named preschools. Neither establishes a public cross-preschool shade-inspection shortlist using local heat/greenery context; the proposal screens for inspections rather than claiming yard-level measurements.
- **Data limitation:** No kindergarten-yard boundaries, shade measurements or indoor temperatures; sensors may be distant and the listed heat-island control view has no files. Results are screening only.
- **Astra 1:** Preschool points and zone heat indicators let facilities staff choose yards to inspect rather than extrapolate from a few surveyed playgrounds. **Key risk:** Compare shortlisted yards with lower-ranked yards on site; shade can differ markedly within one microzone.
- **Astra 2:** Regional kindergarten points and zone heat indicators can direct limited yard inspections beyond already studied playgrounds. **Key risk:** Compare the shortlist with shaded and exposed yards in the same zone before trusting its ordering.
- **Nearest public sources:** [Adaptační a mitigační strategie města Olomouce](<https://www.olomouc.eu/administrace/repository/gallery/articles/24_/24763/adaptacni-a-mitigacni-strategie.cs.pdf?srsltid=AfmBOooeRF3CwCyii9eijOxD_uz0QNs9oPH14H1CZqrf5QafFGUtJJyU>) · [Tepelný komfort na dětských hřištích: případová studie pro město Olomouc](<https://theses.cz/id/m38lnd/>) · [Data a aplikace - Olomouc Digital](<https://olomouc.digital/data-aplikace/>) · [Dostupnost mateřských škol v Olomouckém kraji](<https://data.gov.cz/datov%C3%A1-sada?iri=https://data.gov.cz/zdroj/datov%C3%A9-sady/60609460/08202a3cd0bf36518ed7bd6f36620ffc>)

<a id="36-02"></a>

### 17. Heritage Reachability Gap Finder · 71.0/100

- **For:** Regional destination-management planner
- **Decision:** Which counted attractions are relatively difficult to reach by public transport, meriting access improvements or better visitor information?
- **MVP:** Join destination points to regional transit stops and routes, calculate nearest-stop distance, then deliver a ranked access-gap worksheet.
- **Public gap:** The tourism programme already discusses poor access at area scale and the rail study maps station accessibility. Neither identified source ranks the individual counted attractions by stop-distance deficits for a targeted access intervention.
- **Data limitation:** The catalogue lists transit layers but does not verify schedules, walk-network routing, service frequency, or attraction-layer fields; proximity is not a service-quality measure.
- **Astra 1:** Ranking individually counted attractions by stop distance gives destination managers inspection targets beyond the existing area-level study. **Key risk:** Nearest-stop distance can miss an impassable approach or a bus that does not run during visiting hours.
- **Astra 2:** Counted attraction and transit layers support a site-specific worksheet beyond the regional tourism access summary. **Key risk:** Distance to the nearest stop misses visitor entrances and whether service runs during opening hours.
- **Nearest public sources:** [Databáze turistických cílů a statistiky návštěvnosti](<https://www.olkraj.cz/cestovni-ruch/databaze-turistickych-cilu-a-statistiky-navstevnosti>) · [Program rozvoje cestovního ruchu Olomouckého kraje 2021–2027](<https://www.olkraj.cz/uploads/news/10230/doc/program-rozvoje-cestovniho-ruchu-ok-na-obdobi-2021-2027.pdf>) · [Dostupnost železničních stanic a zastávek v Olomouckém kraji](<https://data.gov.cz/dataset?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F6ec86124435784f0b310e18599832e6d>)

<a id="12-07"></a>

### 18. Preschool access via public transport · 70.5/100

- **For:** Regional transport planner assessing access to early-childhood services
- **Decision:** Which kindergarten sites have weak nearby public-transport coverage and warrant a timetable or stop-access review?
- **MVP:** Measure distance from kindergarten locations to regional public-transport stops and lines, then create a service-review queue by municipality.
- **Public gap:** The targeted school-to-stop search returned nursery and stop locations; the UP access study shows walking access to kindergartens and evaluates public transport for other standards. Those do not yield a preschool-to-stop service-review shortlist. The gap is a proximity screening workflow, not evidence of suitable schedules.
- **Data limitation:** Catalogue confirms relevant regional datasets but not their timetable, frequency, operating hours or detailed field schema; proximity alone is not usable service accessibility.
- **Astra 1:** Published preschool and stop layers make a reproducible distance check, though the gain over existing access studies is narrow. **Key risk:** A nearby stop may have no service at drop-off time or no direct pedestrian approach.
- **Astra 2:** Published preschool and stop layers support a reproducible proximity screen, a modest extension of existing access studies. **Key risk:** A nearby stop across a barrier or without arrival-time service may conceal an access gap.
- **Nearest public sources:** [Dostupnost mateřských škol v Olomouckém kraji](<https://data.gov.cz/datov%C3%A1-sada?iri=https://data.gov.cz/zdroj/datov%C3%A9-sady/60609460/08202a3cd0bf36518ed7bd6f36620ffc>) · [Jízdní řády ve formátu GTFS – DPMO](<https://www.dpmo.cz/informace-pro-cestujici/jizdni-rady/jizdni-rady-gtfs/>) · [Analýza dostupnosti veřejné infrastruktury – Oldřich Bittner](<https://dprace.geoinf.upol.cz/dprace/bakalarske/bittner20/>)

<a id="24-01"></a>

### 19. Station-to-campus walkability audit · 70.0/100

- **For:** UP facilities planner choosing which walking approaches from Olomouc hlavní nádraží to improve first
- **Decision:** Select a short list of station-to-campus pedestrian corridors for a field audit and maintenance request.
- **MVP:** Let the planner choose a UP building and a rail station; generate candidate walking routes on OSM, then score distance and nearby mapped footways/cycleways and show missing or indirect links for on-site verification.
- **Public gap:** The city has audited principal accessible paths and published site-specific projects at the riverfront and třída Kosmonautů. The focused station–Envelopa search did not find a public comparison of station-to-UP building routes that nominates walking links for inspection; existing site works and station access audits do not compare those origins and destinations.
- **Data limitation:** OSM completeness and pedestrian access restrictions are not verified; route output is a screening aid, not a surveyed accessible route.
- **Astra 1:** Station-to-building comparisons narrow a walking audit to particular links, but add only modestly to mapped paths and local audits. **Key risk:** A route snapped to the wrong building entrance can manufacture the apparent missing link.
- **Astra 2:** Named UP destinations and the mapped walking network give facilities staff station approaches they can inspect on foot. **Key risk:** Building coordinates may snap to the wrong side of a block and create a spurious missing link.
- **Nearest public sources:** [Olomouc hlavní nádraží – hodnocení nádraží](<https://www.vlakemjednoduse.cz/hodnoceni-nadrazi/olomouc-hlavni-nadrazi/>) · [Bezbariérová mapa online](<https://www.olomouc.eu/obcan/socialni-sluzby/projekt-bezbarierova-olomouc/13542>) · [Plán udržitelné městské mobility – Kancelář architekta města Olomouce](<https://kam.olomouc.eu/s/pummo/>) · [Rekonstrukce části třídy Kosmonautů začne v červenci. Vznikne i napojení k úřadu práce](<https://www.olomouc.eu/aktualni-informace/aktuality/30171>)

<a id="26-08"></a>

### 20. Winter Parking Capacity Readiness Checklist · 70.0/100

- **For:** Municipal winter-maintenance coordinator
- **Decision:** Which monitored parking facilities should be checked for winter readiness based on likely pressure and operating constraints?
- **MVP:** Combine observed winter-month occupancy peaks with a staff-entered closure or snow-clearance capacity reduction, then produce a ranked readiness checklist showing remaining capacity under each explicit scenario.
- **Public gap:** Public operations notices give temporary restrictions for road cleaning, and the city surveys parking pressure. Neither that workflow nor the CITIQ parking material evaluates a staff-entered snow-clearance loss of stalls against winter peaks to rank readiness checks.
- **Data limitation:** Catalogue lists weather measurements but does not verify precipitation or snow fields, and parking files do not record closures or winter operations. Weather linkage and operational assumptions must be validated; no street traffic signal planning is involved.
- **Astra 1:** Winter occupancy files make lost-stall scenarios easy to compare, although the closure sizes come from staff rather than observed operations. **Key risk:** An assumed stall loss applied to a historical peak may not resemble demand on a clearance day.
- **Astra 2:** Winter parking files allow a manager to test a stated loss of stalls, not predict clearance needs from weather. **Key risk:** Staff must validate that a proposed closure could coincide with the historic peak used in the checklist.
- **Nearest public sources:** [Jak se mění dopravní chování Olomoučanů? Nová data ukazují trendy](<https://www.olomouc.eu/aktualni-informace/aktuality/30732>) · [Očista komunikací stále pokračuje – Městská policie Olomouc](<https://mp-olomouc.cz/o-nas/tiskove-zpravy/31533>) · [CITIQ Data Portal Hub](<https://iot.citiq.cloud/portal/docs/>)

<a id="47-05"></a>

### 21. Sound-window comparability gate · 69.5/100

- **For:** Olomouc field-research lead deciding whether two candidate nuisance-observation windows can be pooled for descriptive sound measurement
- **Decision:** Decide whether two observed nuisance windows are sufficiently comparable in their contextual traffic coverage to pool measurements, or should remain separate and be reported as uncertain.
- **MVP:** For two user-selected windows, retrieve the available traffic-profile observations in entry 06 and show interval coverage, time-of-day/day-type alignment and vehicle-class availability side by side. Apply explicit user-set minimum coverage and alignment rules to return comparable, not comparable or insufficient evidence, with reasons; do not rank corridors or infer sound levels.
- **Public gap:** The Olomouc Pražská protocol reports sound and classified traffic in aligned intervals, and the national methodology already requires synchronized intervals and checking traffic representativeness. Neither is a traffic-data-only check that returns a pooling verdict for two selected local windows from profile coverage, class availability and explicit alignment rules. 47-07 designs a before/after evaluation; this gates whether existing windows should be pooled, without inferring sound levels.
- **Data limitation:** Traffic observations provide contextual comparability checks only: they neither measure sound nor guarantee equivalent acoustic conditions, and the roughly 30 profiles do not cover every site. Class, direction and interval completeness must be checked in the selected files; missing or mismatched context yields an insufficient/not-comparable result, not an adjustment or corridor ranking. This avoids freight-corridor selection and prior-intervention evaluation.
- **Astra 1:** Explicit coverage and alignment rules make a repeatable traffic-context check, though synchronized traffic observations are already standard in sound studies. **Key risk:** Passing the traffic rules must not be taken as sufficient grounds to pool sound measurements.
- **Astra 2:** Traffic samples can support explicit window-rejection tests, automating part of an existing sound-survey protocol. **Key risk:** Matching class coverage and day type is insufficient to conclude that sound observations can be pooled.
- **Nearest public sources:** [Olomouc Pražská traffic noise measurement protocol](<https://www.olomouc.eu/administrace/repository/gallery/articles/16_/16683/176_cele.cs.pdf>) · [Věstník MZ ČR 14/2023 – noise measurement methodology](<https://hluk.nrl.cz/Content/files/Metodicke-navody/vestnik-mz-14-2023.pdf>) · [Hackathon Olomouckého kraje – data catalogue](<https://hackathon.upol.cz/en/data/>)

<a id="16-01"></a>

### 22. Library catchment gap finder · 68.5/100

- **For:** Olomouc public-library planner deciding where a small branch or mobile-library stop would improve access.
- **Decision:** Which residential microzones appear least served by existing libraries, meriting a site survey?
- **MVP:** Map known library locations and calculate walking-distance catchments against population by microzone; rank areas outside catchments for follow-up, not as a definitive service measure.
- **Public gap:** The official branch list and past cultural infrastructure map distinguish existing branches and loans, but do not calculate resident walking catchments. The targeted search found no public microzone gap-ranking for branch or mobile-stop investigation.
- **Data limitation:** No library inventory or official service-area layer is verified in the catalogue. OSM completeness and opening/current status are uncertain; catchments are straight-line or network estimates, not proof of unmet demand.
- **Astra 1:** Population outside branch walking catchments is useful for investigating mobile stops, especially if staff reconcile the branch list first. **Key risk:** A missing branch or an assumption about where residents live inside a zone can create a false gap.
- **Astra 2:** Walking catchments add a concrete mobile-stop planning use to the branch list and zone population totals. **Key risk:** Check active branches and where residents live within partly covered zones before estimating missed population.
- **Nearest public sources:** [O Knihovně města Olomouce](<https://kmol.cz/knihovna/>) · [Analýza kulturního prostředí – stálá kulturní zařízení](<https://kko.olomouc.eu/wp-content/uploads/2024/04/Analyza-kulturniho-prostredi-2022.cs_.pdf>)

<a id="42-08"></a>

### 23. Protected-park pressure change ledger · 68.0/100

- **For:** Regional protected-landscape monitoring officer
- **Decision:** Which nature parks have the largest increase in mapped road or built-up footprint between dated open-map snapshots and should be checked on site?
- **MVP:** Compare two archived regional OSM extracts, calculate changes in mapped road/built-up lengths or area within each nature-park polygon, and export a change ledger for monitoring visits.
- **Public gap:** Park designations identify sensitive landscapes and regional studies inventory environmental pressures. The targeted park searches did not find a cross-park ledger comparing dated open-map road and built-footprint increases to direct site checks; an OSM change would still need field verification.
- **Data limitation:** OSM snapshots reflect mapping edits as well as real-world change, and the index does not guarantee archival dates or consistent tagging; results are change-screening signals, not verified construction or ecological pressure.
- **Astra 1:** Dated OSM extracts and published park boundaries support a reproducible ledger of mapped changes for inspectors. **Key risk:** Check sampled increases against dated imagery or site evidence; newly mapped old roads are not new ecological pressure.
- **Astra 2:** Dated OSM extracts and park boundaries support a traceable list of footprint changes for monitoring visits. **Key risk:** Check edits against independent dated observations before treating newly mapped roads as new construction.
- **Nearest public sources:** [Nařízení o zřízení přírodního parku Březná](<https://www.ok-tourism.cz/data/documents/93/1582885161-06alndkfcj-narizeni-ou-sumperk-o-zrizeni-prirodniho-parku-brezna.pdf>) · [Krajská zpráva o inventarizaci kontaminovaných míst – Olomoucký kraj](<https://cenia.gov.cz/wp-content/uploads/2022/03/Krajska-zprava-o-inventarizaci-kontaminovanych-mist-Olomoucky-kraj.pdf>) · [Územně analytické podklady Olomouckého kraje](<https://www.olkraj.cz/uzemni-planovani/uzemne-analyticke-podklady-olomouckeho-kraje>)

<a id="02-01"></a>

### 24. Cool-route wayfinding for a hot-afternoon walk · 67.5/100

- **For:** Olomouc visitor information centre staff preparing a walking route for a visitor who wants to avoid heat
- **Decision:** Choose a route between two landmarks that minimizes exposure to places reported as hot, while staying on mapped streets and paths.
- **MVP:** A route planner overlays summer perceived-temperature points and polygons on the pedestrian-accessible OpenStreetMap network; users enter origin, destination and heat-avoidance preference, and receive a route plus explicit caveat that it is perception-based, not live shade prediction.
- **Public gap:** Olomouc's heat/perception material maps exposed or reported places; UP's Trasy Přírody offers fixed circuits, and the city accessibility map rates barriers. The targeted routing search found no public origin-to-destination pedestrian route choice weighted by perceived heat in Olomouc.
- **Data limitation:** The catalogue confirms open OSM extracts and summer heat-perception GeoJSON/services, but not exact heat attribute names or walking-network completeness; reported perceptions are not time-of-day shade measurements.
- **Astra 1:** A visitor can compare actual walking alternatives rather than read a heat map, provided the costs are labeled as reported discomfort. **Key risk:** A route can win because nobody reported on its streets, not because walkers find it cooler.
- **Astra 2:** Weighting actual visitor trips adds a choice absent from fixed walks, using downloadable summer perceptions and paths. **Key risk:** An unreported street may score cooler than a reported street simply because nobody rated it.
- **Nearest public sources:** [Adaptační a mitigační strategie města Olomouce](<https://www.olomouc.eu/administrace/repository/gallery/articles/24_/24763/adaptacni-a-mitigacni-strategie.cs.pdf?srsltid=AfmBOooeRF3CwCyii9eijOxD_uz0QNs9oPH14H1CZqrf5QafFGUtJJyU>) · [Data a aplikace - Olomouc Digital](<https://olomouc.digital/data-aplikace/>) · [Trasy Přírody](<https://www.mapujme.cz/prfupol/>) · [Bezbariérová mapa online](<https://www.olomouc.eu/obcan/socialni-sluzby/projekt-bezbarierova-olomouc/13542>)

<a id="38-07"></a>

### 25. Sports Ground Heat-Exposure Survey Queue · 67.5/100

- **For:** City public-health or recreation officer scheduling shade and surface-temperature inspections at outdoor sports grounds
- **Decision:** Which sports grounds should be inspected first during hot weather?
- **MVP:** Intersect OSM-mapped sports pitches with available microzone surface-temperature and greenery indicators, rank candidate sites for a manual shade inspection, and export coordinates and rationale.
- **Public gap:** The Olomouc heat work maps temperatures and park cooling; the sports plan inventories accessibility and provision. The targeted search did not find those mapped temperatures and greenery used to prioritize specific outdoor playing surfaces for on-site shade inspections.
- **Data limitation:** Microzone averages do not measure conditions on a specific playing surface or provide real-time heat; mapped grounds and available indicator fields require validation.
- **Astra 1:** Pitch locations and zone temperatures are sufficient to organize shade inspections, not to assign exposure to athletes. **Key risk:** Field-check pitches within the same zone: actual surface and tree cover may reverse the inspection order.
- **Astra 2:** Pitch locations and zone temperatures can narrow a recreation officer's shade survey to identifiable sites. **Key risk:** Neighbouring pitches with different surfaces and shade inherit the same zone temperature.
- **Nearest public sources:** [Adaptační a mitigační strategie města Olomouce](<https://www.olomouc.eu/administrace/repository/gallery/articles/24_/24763/adaptacni-a-mitigacni-strategie.cs.pdf>) · [Časoprostorová variabilita povrchové teploty v městě Olomouc](<https://starfos.tacr.cz/vysledky-vyzkumu/RIV%2F61989592%3A15310%2F24%3A73627107>) · [Koncepce podpory sportu a pohybu – komunikační verze](<https://www.olomouc.eu/administrace/repository/gallery/articles/24_/24763/Koncepce-podpory-sportu-a-pohybu-komunikacni-verze.cs.pdf>)

<a id="35-02"></a>

### 26. Amenity Category Removal Scenario Test · 65.5/100

- **For:** Olomouc municipal neighborhood-planning officer
- **Decision:** Choose which microzones merit a closer service-planning review after testing whether their amenity mix depends disproportionately on one business category under explicit removal scenarios.
- **MVP:** For each microzone, use the published counts by service/business category to recalculate the remaining category coverage after removing a selected category (for example, remove all businesses in that category, then remove the two largest categories). Report category counts before and after, identify zones whose remaining mix falls below a user-set minimum number of represented categories, and provide the scenario assumptions alongside the results. This is a robustness test of category mix, not general service coverage per resident.
- **Public gap:** The EnCLOD dashboard and dataset report existing provision; the schema supports counts for selected categories such as pharmacies, post offices and schools. The unfilled workflow in the local material is testing whether the mix fails a minimum after hypothetical category removal and exporting the before/after assumptions. 35-01 flags existing sparsity, not sensitivity to loss. The prototype should cover only categories the data actually enumerate.
- **Data limitation:** Entry 03 describes aggregate services and businesses across 61 microzones, and entry 07 describes amenity indicators, but neither documents exact category columns or taxonomy; verify schema and category comparability before running scenarios. Aggregate counts cannot establish capacity, quality, hours, affordability, or whether a business is currently operating. The removal scenarios are hypothetical stress tests, not predictions of closures.
- **Astra 1:** Published category counts support exact what-if arithmetic, but removing a whole category mostly restates which categories were present. **Key risk:** A user-set minimum mix has no demonstrated relationship to a planning intervention or a realistic pattern of closures.
- **Astra 2:** Published category counts support a transparent removal exercise, though losing a category mechanically reduces the diversity score. **Key risk:** Test whether the chosen minimum corresponds to any planning action rather than an arbitrary category count.
- **Nearest public sources:** [Hackathon Olomouckého kraje – data catalogue](<https://hackathon.upol.cz/en/data/>) · [Mikrozóny v Olomouci](<https://kgi-upol.maps.arcgis.com/apps/dashboards/54f9fe79fe6c480fa85afbcfc61e4e54>)

<a id="39-02"></a>

### 27. Regional Producer Directory Claim Reconciliation · 65.5/100

- **For:** The Olomoucký kraj regional producer directory maintainer reviewing product records before a directory refresh
- **Decision:** Which producer or product listings have an award-year inconsistency or apparent brand/rebrand mismatch that should be verified before publication?
- **MVP:** Compare producer/product names and award-year values across the two open regional award layers and the regional-brand certified-products record where available; flag exact or near-name matches with conflicting years or differing brand labels in a review queue. Include source record references and let the maintainer resolve each case manually. Explicitly avoid retailer or shop sourcing: the output is a directory-record verification queue, not a buyer shortlist, sales lead list, supplier recommendation, or retail availability search.
- **Public gap:** The region publishes winner brochures, two award layers with producer/product names and award years, and a separate list of currently valid regional-brand certifications. These provide evidence for manual matching but do not present a cross-list claim verification queue. Different labels, years or missing certification are not inherently errors: separate schemes can validly recognize the same product. Unlike 39-03, the output is a maintainer's exception list, not shelf-label wording.
- **Data limitation:** The index verifies the dataset records and award-layer services, but not the certified-products schema, downloadable fields, completeness, or update cadence. A name or year mismatch is only a verification lead, not proof of an error or rebrand; do not infer current certification, production, ownership, retailer stock, or commercial availability.
- **Astra 1:** Two award layers support a source-linked matching queue for directory staff, while the certification record is less well documented. **Key risk:** The same product can legitimately carry different awards in different years, leaving few true discrepancies to resolve.
- **Astra 2:** Named award records allow a maintainer to inspect possible product matches, though the certification schema is unverified. **Key risk:** Different years in independent award schemes can both be correct and swamp genuine discrepancies.
- **Nearest public sources:** [Regionální soutěže Olomouckého kraje](<https://www.olkraj.cz/regionalni-rozvoj-rozvoj-venkova/regionalni-souteze-olomouckeho-kraje>) · [Regionální potravina Olomouckého kraje – award layer schema](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/ocen%C4%9Bn%C3%A9_produkty_sout%C4%9B%C5%BEe_Region%C3%A1ln%C3%AD_potravina_Olomouck%C3%A9ho_kraje/FeatureServer/2?f=pjson>) · [Výrobek Olomouckého kraje – award table schema](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/ocen%C4%9Bn%C3%A9_produkty_sout%C4%9B%C5%BEe_V%C3%BDrobek_Olomouck%C3%A9ho_kraje/FeatureServer/2?f=pjson>) · [Certifikované produkty pod regionálními značkami Olomouckého kraje](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fe8f0d77654e4889a7672f3e1f784b86c>)

<a id="05-04"></a>

### 28. Regional transit service reachability checklist · 65.0/100

- **For:** Olomouc regional transit service planner
- **Decision:** Which public-service sites lose transit connectivity if selected stops or line segments are unavailable during flooding?
- **MVP:** Render the region's published transit lines and stops, let the planner mark unavailable elements, and export impacted service sites and the required manual replacement-service checks.
- **Public gap:** The municipal flood tool schedules road closures and the UP study evaluates baseline access to public infrastructure; IDSOK publishes individual disruptions. The focused flood-network search did not find a public planner reporting which service destinations lose transit access when specific network elements are removed.
- **Data limitation:** Schedules, real-time operation and transfer timing are not established by the listed geometry records; site coordinates and service impacts require validation.
- **Astra 1:** Removing a line or stop gives a transit planner specific destinations to check beyond an ordinary disruption notice. **Key risk:** Line geometry alone cannot establish that a usable timed transfer or replacement trip survives.
- **Astra 2:** Removing stops or lines gives a transit planner a useful list to check beyond individual disruption notices. **Key risk:** Line intersections need not permit transfers, so a surviving path may not serve the destination.
- **Nearest public sources:** [Olomouc má nový nástroj, který pomůže plánovat opatření proti povodním](<https://www.olomouc.eu/aktualni-informace/aktuality/31654>) · [Analýza dostupnosti veřejné infrastruktury – Oldřich Bittner](<https://dprace.geoinf.upol.cz/dprace/bakalarske/bittner20/>) · [KIDSOK – výluky a informace](<https://www.idsok.cz/kidsok/>) · [Jízdní řády ve formátu GTFS – DPMO](<https://www.dpmo.cz/informace-pro-cestujici/jizdni-rady/jizdni-rady-gtfs/>)

<a id="46-05"></a>

### 29. Weather-aware detector validity report · 62.5/100

- **For:** EnCLOD sensor maintenance technician
- **Decision:** Select traffic-sensor periods that merit inspection because recorded mobility counts coincide with environmental conditions that could affect detection reliability.
- **MVP:** Join open EnCLOD traffic intervals to nearby open station meteorology by time; report count discontinuities and missingness alongside temperature, humidity, wind and pressure, with uncertainty and no causal claim.
- **Public gap:** The Envelopa project compares counts and the Telraam study validates against manual observations. The targeted quality/weather search did not find an Olomouc incident worksheet that joins EnCLOD discontinuities or missing intervals with concurrent station conditions for technician review without implying causal failure.
- **Data limitation:** The catalogue lists these environmental fields but does not establish detector susceptibility, station-to-detector representativeness, or a verified sensor-to-station mapping; correlation is not a validity test.
- **Astra 1:** Weather alongside a detector gap may help technician triage, but adds less diagnostic value than a verified reference count. **Key risk:** Station distance and mismatched intervals can create apparent weather associations even with healthy detectors.
- **Astra 2:** A weather join can annotate detector incidents, but adds little evidence of validity beyond the count checks themselves. **Key risk:** A nearby station's conditions during a count discontinuity cannot distinguish equipment failure from changed traffic.
- **Nearest public sources:** [Geovisualization of Mobility Patterns Using Multisource Data: A Case Study at Envelopa Campus, Olomouc, Czechia](<https://theses.cz/id/wbg9rx/>) · [CITIQ Data Portal Hub](<https://iot.citiq.cloud/portal/docs/>) · [UPOL – Komínek, Telraam validation and mobility analysis](<https://www.geoinformatics.upol.cz/dprace/rigo/Kominek25/text/Kominek_RNDr_25.pdf>)

<a id="48-02"></a>

### 30. School-route exposure-aware routing · 60.0/100

- **For:** Olomouc parent or school travel coordinator
- **Decision:** Select a walking route that trades off distance against traffic-related exposure proxy.
- **MVP:** Route between user-selected origin and school using the OSM road network, penalizing road segments near high-count traffic profiles; show the chosen route and a lower-exposure alternative.
- **Public gap:** Olomouc’s Safe Route to School map locates pupil-reported danger and the municipal air map shows measured or modelled conditions. The targeted routing search did not find either product accepting home and school locations and computing competing routes that trade off distance against an observed traffic-count proxy.
- **Data limitation:** Counts are point observations and do not establish concentrations along every segment; school point layer availability and profile-to-road matching need verification. Clearly label output as relative proxy, not health advice.
- **Astra 1:** A route trade-off is new relative to static school danger maps, but sparse count profiles do not support a lower-exposure claim over a whole trip. **Key risk:** An unmeasured busy street can be favored over a measured one without being cleaner or safer for children.
- **Astra 2:** Competing school routes offer a real distance trade-off, but only a small share of links have observed traffic. **Key risk:** The optimizer may divert a child onto an unmeasured busy road because that link receives no penalty.
- **Nearest public sources:** [Děti se do školy dopravují udržitelně, město se zaměří na bezpečnost v okolí škol](<https://www.olomouc.eu/aktualni-informace/aktuality/30962>) · [Plán udržitelné městské mobility – KAM Olomouc](<https://kam.olomouc.eu/s/pummo/>) · [Oddělení ochrany ovzduší – Olomouc](<https://www.olomouc.eu/obcan/bezpecnost/monitoring-ovzdusi/oddeleni-ochrany-ovzdusi>) · [Interaktivní mapa kvality ovzduší města Olomouce](<https://www.olomouc.eu/obcan/bezpecnost/monitoring-ovzdusi/mapa-kvality-ovzdusi>)

<a id="45-08"></a>

### 31. Open Indicator Portability Benchmark · 58.0/100

- **For:** UPOL urban geographer comparing Olomouc with another city using microzone-style statistics
- **Decision:** Decide which indicator comparisons are valid across cities and which must be excluded or normalized for differing zone design and definitions.
- **MVP:** Create a metadata-first comparison matrix for available Olomouc indicators and a second city's openly published microzones, matching units/categories, documenting geographic support, and computing only explicitly comparable measures.
- **Public gap:** EnCLOD already links separate dashboards for Olomouc, Debrecen, Nova Gorica and Žilina, with different pilot focuses. The cross-city query did not show a published comparison matrix aligning indicator definitions and formally excluding measures that lack equivalent support.
- **Data limitation:** Entry 8 lists a public Žilina microzone file but its indicator schema and comparability to Olomouc are unverified; cross-city conclusions require manual definition checks and may be limited to geometry/method metadata.
- **Astra 1:** Documenting why indicators cannot be compared adds value beyond separate dashboards, but the Žilina file confirms geography rather than equivalent measures. **Key risk:** No indicators may share definitions, units and reference periods, leaving only a metadata comparison.
- **Astra 2:** The Žilina file permits a comparison attempt, but separate dashboards do not establish even one shared indicator definition. **Key risk:** If units, dates or zone definitions differ, the benchmark may deliver only a list of exclusions.
- **Nearest public sources:** [Data a aplikace – Olomouc Digital](<https://olomouc.digital/data-aplikace/>) · [Helping public authorities to make better use of data – EnCLOD](<https://www.interreg-central.eu/projects/enclod/>) · [Data – Hackathon Olomouckého kraje](<https://hackathon.upol.cz/en/data/>)

<a id="07-01"></a>

### 32. Garden Watering Shift Planner · 57.0/100

- **For:** Coordinator of a community garden in Olomouc
- **Decision:** Which beds need a volunteer watering visit first, and who can cover it?
- **MVP:** Garden manager enters bed-level crop, last watering date, observed soil dryness, and available volunteer slots; use public weather observations to flag heat/dry conditions and produce an editable ranked task roster.
- **Public gap:** Za()hrada documents rainwater-fed individual beds and ZahradniČtení documents local volunteer activity. Zalejme addresses municipal trees, not beds. The focused local search found no public bed-priority and volunteer-shift roster; new first-party observations and availability are explicit inputs.
- **Data limitation:** Catalogued weather fields include temperature/humidity and soil temperatures at sensor depths, not plot-level moisture or assured rainfall; recommendations rely on garden observations and must not present proxies as soil measurements.
- **Astra 1:** An editable bed-by-bed roster gives volunteers a concrete assignment, driven mainly by observations the garden must collect. **Key risk:** Missed dryness checks or outdated volunteer slots can invalidate a roster despite accurate station readings.
- **Astra 2:** A coordinator can assign a watering shift, but bed observations and volunteer availability do most of the work. **Key risk:** Without fresh plot observations a warm station reading can prioritize an already watered bed.
- **Nearest public sources:** [Za()hrada Olomouc – Ukázková přírodní zahrada](<https://www.prirodnizahrada.eu/za-hrada-olomouc/>) · [Komunitní zahrada ZahradniČtení](<https://www.nadacevia.cz/project/komunitni-zahrada-zahradnicteni/>) · [Municipality – zalejme.cz](<https://zalejme.cz/municipality/>)

<a id="19-05"></a>

### 33. Heat-safe doorstep check rota · 56.5/100

- **For:** A neighborhood volunteer lead deciding which blocks to prioritize for voluntary welfare-check calls during hot spells.
- **Decision:** Which microzones merit an earlier check-in based on older-population counts and measured heat exposure?
- **MVP:** Combine age-group microzone indicators with available sensor temperature readings or heat-island observations, rank zones transparently, and produce a call-list template without importing personal records.
- **Public gap:** City heat advice identifies vulnerability, the social plan identifies providers, and EnCLOD maps local heat. The targeted Olomouc search did not find a public zone-priority tool for voluntary heat check-ins combining age bands and heat; the proposal must not infer individual isolation or identify residents.
- **Data limitation:** Aggregate population and sensor observations cannot identify who is isolated or at risk; control-measurement view in entry 08 lists zero files, and sensor coverage may be sparse.
- **Astra 1:** Age bands and heat observations can guide outreach by zone but cannot populate a voluntary check-in rota. **Key risk:** Without an opt-in contact pool and local provider coverage, a high-ranked zone may yield no actionable checks.
- **Astra 2:** Age and temperature can guide outreach staffing by zone, but they cannot populate a doorstep rota. **Key risk:** A provider needs a separate consent-based contact process to reach anyone in a flagged zone.
- **Nearest public sources:** [Jak zvládnout vysoké teploty a na co si dát pozor](<https://proseniory.olomouc.eu/aktuality/31178>) · [Adaptační a mitigační strategie města Olomouce](<https://www.olomouc.eu/administrace/repository/gallery/articles/24_/24763/adaptacni-a-mitigacni-strategie.cs.pdf?srsltid=AfmBOooeRF3CwCyii9eijOxD_uz0QNs9oPH14H1CZqrf5QafFGUtJJyU>) · [Ke stažení – Sociální služby – Pro rodinu](<https://prorodinu.olomouc.eu/socialni-sluzby/ke-stazeni>) · [Data a aplikace - Olomouc Digital](<https://olomouc.digital/data-aplikace/>)

<a id="32-04"></a>

### 34. Night pharmacy coverage audit · 56.5/100

- **For:** Olomouc regional health-access planner reviewing out-of-hours pharmacy provision
- **Decision:** Where is a sizable nighttime population far from an available pharmacy, meriting service-hours or location review?
- **MVP:** Combine microzone night population with pharmacy points and compute straight-line distance bands; produce ranked underserved zones for human validation.
- **Public gap:** The regional service identifies where to get out-of-hours medicine, including FN Olomouc; the EnCLOD dashboard gives zone context. Neither found product ranks overnight population versus distance to verified open pharmacies for a service-hours review.
- **Data limitation:** The regional pharmacy record's downloadable contents and opening hours are unverified; distances are not route-based, and population cells do not establish actual nighttime need.
- **Astra 1:** Night population is relevant to pharmacy planning, but a pharmacy catalogue record is not an inventory of sites open overnight. **Key risk:** Verify dated duty hours before ranking zones; one wrongly included daytime pharmacy can hide a large gap.
- **Astra 2:** Overnight population could guide pharmacy review, but the catalogue listing does not establish a usable night-hours inventory. **Key risk:** Verify staffed hours at each counted pharmacy or closed sites will falsely shrink the gaps.
- **Nearest public sources:** [Lékárenská pohotovostní služba v Olomouckém kraji](<https://www.olkraj.cz/zdravotnictvi/lekarenska-pohotovostni-sluzba-v-olomouckem-kraji>) · [Projekt EnCLOD přináší první výstupy z chytré senzorové sítě v Olomouci](<https://www.geoinformatics.upol.cz/projekt-enclod-prinasi-prvni-vystupy-z-chytre-senzorove-site-v-olomouci/>)

<a id="48-06"></a>

### 35. Parking-related idling pressure check · 55.5/100

- **For:** Olomouc parking operations manager
- **Decision:** Select parking areas and operating periods for an on-site check of queues and potential vehicle idling.
- **MVP:** Compare monthly/hourly parking occupancy with nearby traffic counts to flag locations and periods where high occupancy and traffic activity overlap; produce inspection tasks, not pollution alerts.
- **Public gap:** CITIQ shows parking movement and traffic observations, and the city surveys parking use and monitors roadside air. The specific idling search did not find the proposed co-peak screening brief to assign on-site queue observations; none of the cited counts measures idling itself.
- **Data limitation:** Parking occupancy does not measure idling, queues, fuel use or pollutant concentrations; matching periods/locations may be incomplete and the indicator is only a screening proxy.
- **Astra 1:** Occupancy and traffic co-peaks offer places to inspect, but neither source records stopped vehicles with engines running. **Key risk:** Compare field observations at flagged and unflagged times; full lots beside busy through roads may produce no idling queue.
- **Astra 2:** Matching parking and traffic peaks can suggest observation times but does not locate idling with much confidence. **Key risk:** Busy through traffic beside a full lot can generate a strong flag without any queue or idling.
- **Nearest public sources:** [CITIQ Data Portal Hub](<https://iot.citiq.cloud/portal/docs/>) · [Jak se mění dopravní chování Olomoučanů? Nová data ukazují trendy](<https://www.olomouc.eu/aktualni-informace/aktuality/30732>) · [Město Olomouc obnovilo provoz stanice měřicí kvalitu ovzduší na ul. Velkomoravská](<https://www.olomouc.eu/obcan/bezpecnost/monitoring-ovzdusi/14826>)

<a id="44-04"></a>

### 36. Consultation hours that reach working residents · 55.5/100

- **For:** City district consultation organizer
- **Decision:** Schedule the next public meeting at hours that do not systematically exclude people whose daily presence differs from residents at home.
- **MVP:** A meeting-schedule brief that contrasts municipal resident counts with published hourly-presence patterns from open mobile-data portal views and lets organizers record actual event attendance by time slot for future planning.
- **Public gap:** Olomouc publishes meeting dates and the national portal provides hourly municipal profiles. The targeted search found neither a public scheduling comparison against working-day presence nor a feedback loop comparing aggregate attendance by slot to adjust the next meeting.
- **Data limitation:** Portal figures are modeled aggregates from four 28-day periods in 2021–23, not current attendance or individual behavior; data are municipality-level and cannot establish why anyone is absent.
- **Astra 1:** Recording attendance adds a feedback loop, but historical municipal presence is a weak basis for choosing a district meeting hour. **Key risk:** Presence is not availability, and different meeting topics can confound attendance comparisons across slots.
- **Astra 2:** Attendance feedback improves on posting meeting dates, but old municipal presence profiles weakly inform slot choice. **Key risk:** People present may not be working residents available to attend, and meeting topics confound attendance comparisons.
- **Nearest public sources:** [Projednávaná ÚPD](<https://www.olomouc.eu/o-meste/uzemni-planovani/orp-olomouc/projednavani-upd>) · [Portál geolokačních dat – Kam dojíždíme?](<https://www.kamdojizdime.cz/portal-geolokacnich-dat>) · [O datech – Kam dojíždíme?](<https://www.kamdojizdime.cz/o-datech>)

<a id="38-08"></a>

### 37. Outdoor Facility Coexistence Trial Allocator · 54.5/100

- **For:** Olomouc municipal recreation coordinator assigning pilot sessions across existing outdoor facilities
- **Decision:** Which existing outdoor facility and space can accommodate a proposed mix of overlapping activities for a limited trial?
- **MVP:** Display mapped outdoor recreation facility geometries and let a coordinator enter candidate activities, session times, and required space dimensions. Flag spatially overlapping proposed sessions at the same facility and allow the coordinator to test alternate allocations of sessions to mapped facility spaces; export the conflict list and proposed trial schedule for confirmation with facility operators.
- **Public gap:** UPOL mapped Olomouc recreation facilities as points and polygons, and TJ Sokol Olomouc–Nemilany publishes reservations for named sports spaces. Neither reviewed workflow lets a coordinator test whether simultaneous activities fit in distinct parts of one mapped facility and export a trial layout for operator confirmation. 14-07 covers exclusive room/time bookings, not spatial coexistence within a single facility. The trial layout does not establish permission or certified usable dimensions.
- **Data limitation:** Mapped facility geometry and tags do not establish actual usable capacity, boundaries of bookable spaces, operating rules, surface conditions, or existing bookings. Session dimensions and schedules are user-supplied; results only identify geometric and time overlaps for a manually verified coexistence trial, not facility siting or a confirmed reservation.
- **Astra 1:** Testing simultaneous sessions is distinct from booking a whole venue, but mapped footprints omit the usable subspaces the allocation needs. **Key risk:** The operator must confirm dimensions, safety clearances and existing bookings before even a trial layout is usable.
- **Astra 2:** Testing simultaneous layouts adds something to a booking calendar, but the usable spaces and sessions need operator input. **Key risk:** A mapped pitch outline may include safety margins that cannot be allocated to either session.
- **Nearest public sources:** [Rozcestník otevřených dat a mapových aplikací Olomouce](<https://gis.upol.cz/>) · [Aktualizace dat dětských hřišť a sportovišť v Olomouci](<https://dprace.geoinf.upol.cz/dprace/bakalarske/urbancik20/zaver.html>) · [Rozpis a Rezervace – TJ Sokol Olomouc Nemilany](<https://www.sokolnemilany.cz/rozpis-a-rezervace>)

<a id="47-02"></a>

### 38. Quiet-route request evidence pack · 54.0/100

- **For:** Olomouc resident preparing a request for a lower-traffic walking route
- **Decision:** Choose between candidate streets for a route proposal based on traffic proxy rather than asserted sound levels.
- **MVP:** User draws a route or selects streets; tool compares available traffic counts on nearby profiles and generates a short evidence sheet distinguishing measured counts from unobserved links.
- **Public gap:** Public Olomouc noise mapping identifies burden along major roads and EnCLOD provides counts. The route-specific search found no public tool that compares user-chosen walking streets using observed traffic proxies, marks unobserved links and outputs evidence for a request rather than estimating sound.
- **Data limitation:** Sparse profiles do not characterize every street, and vehicle counts do not establish noise at a listener's location. No acoustic exposure or subjective complaint inference.
- **Astra 1:** Marking observed and unobserved streets makes a resident's traffic evidence auditable, but cannot establish a quieter route. **Key risk:** Two proposed walks may share no comparable observed profiles, and vehicle counts are not acoustic measurements.
- **Astra 2:** Marking unobserved links is honest, but sparse profile counts offer weak evidence for a resident's quiet-route request. **Key risk:** A counter near the drawn walk may measure another road and says nothing about sound at the listener.
- **Nearest public sources:** [Akční plán ke snížení hluku z dopravy, 4. kolo – Olomoucký kraj / ŘSD](<https://md.gov.cz/getattachment/Dokumenty/Strategie/Hluk/Akcni-plany-ke-snizeni-hluku-z-dopravy/4-Kolo-Akcnich-planu-rok-2024/AP_RSD_OLM_FINAL.pdf.aspx?lang=cs-CZ>) · [Hlukové mapy – Olomoucký kraj](<https://www.olkraj.cz/doprava-oddeleni-silnicniho-hospodarstvi/hlukove-mapy>) · [Data a aplikace – Olomouc Digital](<https://olomouc.digital/data-aplikace/>)

<a id="32-08"></a>

### 39. Nighttime public-service continuity checklist · 52.0/100

- **For:** Olomouc emergency-planning coordinator prioritizing overnight service-point readiness
- **Decision:** Which areas with high nighttime population have weak proximity to mapped public-service facilities for continuity planning?
- **MVP:** Rank microzones by night population and proximity to a chosen open service catalogue category, then produce a checklist for operational validation.
- **Public gap:** Municipal flood documentation identifies evacuation sites and operational functions; EnCLOD displays zone population. The targeted search did not find an overnight proximity-based readiness shortlist for selectable public-service categories using nighttime presence rather than residential population alone.
- **Data limitation:** The catalogue does not verify facility operating hours, emergency capability, or detailed contents for several records; this is a screening aid, not a response-time or coverage guarantee.
- **Astra 1:** Night population helps choose where to ask about readiness, but proximity to a selectable service category says little about continuity. **Key risk:** A nearby facility may have neither overnight staffing nor the operational role assumed in the checklist.
- **Astra 2:** The checklist locates services near nighttime populations but lacks a specific continuity decision for the chosen service. **Key risk:** A nearby facility may be closed overnight or unable to perform the emergency function being checked.
- **Nearest public sources:** [Organizační opatření – protipovodňová opatření Olomouc](<https://protipovodnovaopatreni.olomouc.eu/organizacni-opatreni>) · [Projekt EnCLOD přináší první výstupy z chytré senzorové sítě v Olomouci](<https://www.geoinformatics.upol.cz/projekt-enclod-prinasi-prvni-vystupy-z-chytre-senzorove-site-v-olomouci/>)

<a id="05-06"></a>

### 40. Flood notice reference-time and stage consistency check · 51.5/100

- **For:** Olomouc city communications editor
- **Decision:** Do public flood-service notices use consistent reference times and event stages before the city republishes or summarizes them?
- **MVP:** An editor pastes or records public flood-service notices, then checks their stated issue/reference times, valid-until times, and named event stages side by side; the tool flags mismatches or missing values for human clarification before a city summary is drafted.
- **Public gap:** Olomouc's AHČPK schedules flood measures and public communications from modeled flood stages. ČHMÚ publishes warning issuance and validity separately from local flood-stage decisions. The targeted local and CAP searches identified these inputs but not a public pre-publication check that flags conflicting or missing time and stage fields across separately issued notices. The check would use the notices themselves, not perception-map features as operational evidence.
- **Data limitation:** The cited perception data records residents' reported perceptions, not flood alerts, water levels, official event stages, or notice timestamps. This is an editorial consistency aid for supplied public notices only; it cannot establish which notice is authoritative or infer actual flood conditions.
- **Astra 1:** Cross-checking notice times before publication is useful editorial work, but neither cited layer contains a notice. **Key risk:** Editors need paired source notices and must distinguish a legitimate stage update from a contradiction.
- **Astra 2:** A prepublication time check is useful, but the cited flood perception layers contain none of the notices to compare. **Key risk:** Different issuers can legitimately report different stages for different places or reference times.
- **Nearest public sources:** [Olomouc má nový nástroj, který pomůže plánovat opatření proti povodním](<https://www.olomouc.eu/aktualni-informace/aktuality/31654>) · [Systém integrované výstražné služby](<https://www.chmi.cz/predpoved-pocasi/system-integrovane-vystrazne-sluzby>) · [Nápověda k výstražné stránce](<https://www.chmi.cz/predpoved-pocasi/napoveda-k-vystrazne-strance>)

<a id="01-06"></a>

### 41. Randomized household sleep diary for shade and ventilation · 46.5/100

- **For:** Olomouc resident comparing practical bedroom cooling interventions across hot nights
- **Decision:** Estimate whether a household-selected shade or ventilation intervention is associated with a change in that resident's reported sleep, without recommending a bedtime or ventilation schedule.
- **MVP:** A local diary lets one participant record nightly sleep quality and duration, bedroom temperature, intervention choice (usual practice, shade adjustment, or participant-chosen ventilation), and relevant notes. Randomize the order of eligible intervention nights within participant-selected blocks, summarize paired outcomes and show uncertainty and missing-night counts. Public station temperature/humidity observations provide outdoor context only; the participant supplies indoor observations.
- **Public gap:** Olomouc's EnCLOD work provides outdoor heat observations, not a household experiment; Sleep as Android provides sleep tracking, not randomized assignment of shade or ventilation nights with paired summaries. The targeted local and Czech searches did not identify that combined workflow. Unlike 01-04, the decision is based on assigned intervention nights rather than retrospective patterns in self-selected actions; indoor and sleep observations are collected by the participant, not assumed to be in public data.
- **Data limitation:** The catalogue provides outdoor station measurements, not bedroom conditions or sleep outcomes. Results are a small, self-reported n-of-1 comparison vulnerable to carryover, weather and adherence effects; it cannot establish general efficacy, diagnose sleep problems, or recommend when to go to bed or ventilate. This differs from the existing bedtime-window and security-routine workflows: it evaluates randomized intervention outcomes and offers no schedule recommendation.
- **Astra 1:** Random assignment adds more than sleep tracking, but the station supplies neither the intervention record nor the outcome. **Key risk:** A household needs enough comparable hot nights with adherence to estimate even its own effect.
- **Astra 2:** Random assignment improves on sleep tracking, but the open station series supplies neither the intervention nor its outcome. **Key risk:** Enough comparable hot nights with recorded adherence cannot be observed during the hackathon.
- **Nearest public sources:** [The EnCLOD project delivers the first outputs from the smart sensor network in Olomouc!](<https://www.geoinformatics.upol.cz/the-enclod-project-delivers-the-first-outputs-from-the-smart-sensor-network-in-olomouc/>) · [Automatic sleep tracking • Sleep as Android Docs](<https://sleep.urbandroid.org/docs/sleep/automatic_sleep_tracking.html>)

## Audit files

- [Revised 400-idea pool](ideas-revised.jsonl) · [Original 400 submissions](ideas.jsonl) · [50 domain briefs](domains.md)
- [Combined Sol decisions and search evidence](review/combined.jsonl)
- [Ranked shortlist, machine-readable](ranked-shortlist.json) · [Astra 1](ratings/astra-1.json) · [Astra 2](ratings/astra-2.json)
