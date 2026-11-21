# Critique loop 1: batch B6, PROSECUTOR

**21 Nov 2026. Concepts:** T6-1 Frost Queue · T6-2 Bench, Bolt or Bus? · T6-3 School Street on Trial · T7-1 Signal Black Box.
**Role:** argue the case against each concept. I give the honest pros I could not refute, then a verdict and the conditions that would change it.
**Labels:** **[verified]** means I checked it live or in a primary source today; **[judgment]** is my opinion; **[unverified]** means a secondary summary that I could not confirm.
**Raw evidence:** saved in `modernization-research/downloads/B6-prosecutor/`. These are JSON/GeoJSON downloads only; nothing was executed.

---

## 0. Evidence I collected myself (affects several concepts)

### 0.1 Live CITIQ snapshot, fetched 21 Nov 2026 ≈ 02:57 CET [verified]

Files: `verejny-prehled-teploty.json`, `meteorological-data-olomouc.json`, `olomouc-traffic.json`, `olomouc-traffic-gates.json`, `olomouc-traffic-history.json`.

| Finding | Evidence | Concepts affected |
|---|---|---|
| **Air-temperature sensors return a fault value.** The 200 cm temperature (`hih_temp`) reads **125.01 °C** at 6 of 10 "meteostanice" in the latest view: Fischerova, Tržnice, Nádraží, Nám. Republiky, Fugnerova and Trnkova (one hourly mean was 85.78). In the 24 h hourly series, 3 of 9 devices sat at 125.01 for all 25 hours, 3 more hit it intermittently, and Flora peaked at 46.11 °C on a November night. Only Smetanovy sady, U Letadla and UPOL look plausible, and UPOL reads 13–15 °C at night while the others read ≈7 °C [judgment: possibly sited near a heated building]. | `200cm_temp` series | T6-1, T7-1 |
| **Relative humidity is unusable.** Most stations report 100.00–100.01 %, Trnkova reports 7.11 %, and the published unit is "°" instead of %. | latest + series | T6-1 (a freeze-risk band needs humidity/dew point), T7-1 |
| **The provider's own quality badge says everything is fine.** The time-series view is badged **🥇 GOLD "Guaranteed by Provider", Validity_Percent 100.0, Availability 99.9 %**. The latest-value view is SILVER with Validity 100.0. Both were last assessed 30 Apr 2026. The published value range for `hih_temp` is min −50 / max **100** °C, so 125.01 °C falls outside the provider's own range and yet counts as "valid". | [docs page](https://iot.citiq.cloud/portal/docs/meteorological-data-olomouc/), [verejny-prehled-teploty](https://iot.citiq.cloud/portal/docs/verejny-prehled-teploty/), [DQ guide](https://iot.citiq.cloud/portal/docs/data-quality-guide/) | T7-1 (prior art **and** the best demo material) |
| **The same sensor has different labels in different views.** On the `*.chodník` pavement probes, `ds18b20_temp1` is labelled **"−6cm"** in the latest view but **"80cm_temp"** in the time-series view and metadata. The values match (Trnkova.chodník 7.37 vs 7.39 °C). | both views | T6-1, T7-1 |
| **Pavement surface probes exist, but only a few are live.** There are 10 `*.chodník` devices with 0 cm / −6 cm / −30 cm temperatures. Fischerova.chodník was last seen **30 Aug 2026** and Tržnice.chodník **4 Jun 2026**, yet both are still listed. UPOL.chodník reads ≈15.8 °C at night. So **about 7 credible surface points** cover the whole city. None of them measures moisture, ice or salt. | latest view | T6-1 |
| **The traffic feed has gaps.** `olomouc-traffic-gates` (the "Dopravní profily Olomouc" view named in T6-3's Boost) returned **`results: []`** for the default last 24 h. In `olomouc-traffic` (37 devices), Aksamitova.Videňská IN/OUT were last seen 6 May 2026 and Voskovcova IN/OUT have no `last_seen` at all. | traffic JSON | T6-3, T7-1 |

### 0.2 City winter-maintenance layer that the triage missed [verified]

The city's ArcGIS org publishes `Zimní_údržba_komunikací_view` ([service](https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/Zimn%C3%AD_%C3%BAdr%C5%BEba_komunikac%C3%AD_view/FeatureServer)). The sidewalk layer `Chodníky` has **5,889 segments, about 392 km**, each tagged with a `SEQUENCE` value describing how it is maintained. Data last edited 3 Nov 2025; layer edited 27 Nov 2025. Saved as `zimni_udrzba_chodniky.geojson`.

| Maintenance class | km |
|---|---|
| TSmO egholm | 232.3 |
| TSmO multicara | 78.6 |
| neudržováno | 20.6 |
| dodavatel ručně | 15.9 |
| cyklostezky | 14.0 |
| neudržované přístupové a málo významné | 11.5 |
| dodavatel strojně | 10.8 |
| horní obvody strojně | 7.7 |

The roads layer has 2,625 segments in I–IV pořadí, sypač routes 1–3 and similar classes. The layer records **who and what machine** maintains each segment. It does **not** record a priority order within the 48 h window.

### 0.3 TSMO plan and contract [verified]

- **The operating plan already ranks the destinations Frost Queue cares about.** [Operační plán 2023/24](https://www.tsmo.cz/data/filemanager/source/Zimn%C3%AD%20%C3%BAdr%C5%BEba/Opera%C4%8Dn%C3%AD%20pl%C3%A1n%202023-2024.pdf):
  - Sidewalks are "III. pořadí", treated within 48 h (72 h in heavy snow, except "páteřní komunikace a chodníky pro přístup k MHD, případně důležitým institucím").
  - "Přednostně budou ošetřeny autobusové zastávky MHD a dále chodníky u MŠ a ZŠ … chodníky kolem veřejných institucí a domů zaměřených na zdravotně postižené občany a seniory."
  - Unmaintained sections are shown in appendix 7 maps.
- **The contract is a subcontract that already gives the dispatcher control of sequencing.** [SoD 133/2025](https://smlouvy.gov.cz/smlouva/soubor/43257177/SoD%20133_2025%20ZV.pdf?backlink=lq73e) is between **TSMO a.s. (client) and Výstaviště Flora Olomouc a.s. (contractor)**:
  - It covers 272 stops (8,403 m²), ramps, steps, bridge walkways, and school and senior sidewalks.
  - Crews respond within 2 h of the dispatcher's call; "prioritní trasy" must be done within 6 h, the rest within 48 h.
  - "Časovou posloupnost určí vedoucí zimní údržby nebo dispečer."
  - Payment is **per complete intervention ("kompletní zásah")**.

### 0.4 Other checks [verified unless marked]

- **Hackathon 2025 results** ([olkraj.cz](https://www.olkraj.cz/aktuality-clanku/kdyz-data-promluvi-hackathon-2025-prinesl-revolucni-napad-na-udrzbu-silnic-i-chytre-vyuziti-ai)):
  - 1st: *Asphalt Sense*, which predicts road damage from the city sensor network.
  - 2nd: *Amortizace vozovek*.
  - 3rd + ICOK prize + EnCLOD prize: *TVARGL*, "AI sumarizace počasí … dotazování nad živými daty".
  - Two of the three podium projects used the same sensor network for maintenance.
- **EnCLOD has ended.** It ran 05/2024–**10/2026** and shows "progress 100 %" ([Interreg](https://www.interreg-central.eu/projects/enclod/)). The sensor network is now post-project.
- **Air-quality stations in Olomouc** ([MOLS profile](https://ovzdusi.chmi.cz/lokalita.php?ID=MOLS), [MOLO profile](https://ovzdusi.chmi.cz/lokalita.php?ID=MOLO)):
  - Šmeralova (MOLS, the traffic-oriented station): **NO₂ ended 16 Feb 2010**; PM10/PM2.5 records end 3 Oct 2025.
  - MOLO: NO₂ ended 2007.
  - Hejčín (MOLJ, background) has hourly NO₂ since 2011 [secondary summary of the profile].
  - The ČHMÚ 2025 yearbook text says population-weighted NO₂ stayed below the limit in all regions. It lists Olomoucký kraj among the most benzo[a]pyrene-burdened regions, which is linked to domestic heating ([yearbook](https://opendata.chmi.cz/air_quality/products/yearbooks/CHMU_grafroc2025.pdf)).
- **NO₂ near Czech schools has already been measured** by Senzorvzduchu z.s. and ČHMÚ in 2024 (Prague and Ostrava). They used Passam passive samplers validated against reference stations (deviation 1.2–9.1 %) ([ČHMÚ](https://www.chmi.cz/o-chmu/aktuality/2025/mereni-znecisteni-ovzdusi-z-dopravy-v-blizkosti-skol/-/asset_publisher/fsws/?category=62085), [Senzorvzduchu](https://senzorvzduchu.cz/kontrola-mereni-kvality-ovzdusi-2024/)).
- **School coverage by traffic sensors.** I took the regional ZŠ layer (54 records with OBEC = Olomouc) and measured distance to the 37 CITIQ traffic devices (`zakladni_skoly.geojson`). **Only 2 school records are within 150 m and 9 within 300 m.** **ZŠ Svatoplukova 11, the triage's preferred demo school, is about 1.46 km from the nearest device.** Its nearest device is "Billa.OUT", which by name looks like a car-park counter [judgment]. The best-covered school is FZŠ Holečkova (Rooseveltova 165), ~79 m from Trnkova.Rooseveltova.
- **Svatoplukova trial outcome.** A one-week 7:30–8:00 closure ran in June 2023; parents complied ([rozhlas](https://olomouc.rozhlas.cz/konec-tzv-mamataxi-zastupci-zs-svatoplukova-v-olomouci-testuji-zakaz-parkovani-9013143)). Per an iDNES article of 28 May 2026 (paywalled; I only saw a search summary) **[unverified]**, the school did not return to it because parents grew more worried about safety and drove more.
- **The national accessibility programme already funds complete routes, not single fixes.** The Národní rozvojový program mobility pro všechny funds "ucelené bezbariérové trasy" and does not fund "jednotlivé, na bezbariérovou trasu nenapojené projekty" ([vlada.gov.cz](https://vlada.gov.cz/cz/ppov/vvzpo/narodni-rozvojovy-program-mobility-pro-vsechny-6484/)). Its successor, the **Národní program přístupnosti pro všechny 2026–2035**, moved to MPSV on 1 Jul 2026. The round-I call for 2028 is open with a **deadline of 16 Apr 2027**, and consultation days fall on 25 Feb, 18 Mar and 23 Mar 2027 ([MPSV](https://mpsv.gov.cz/narodni-program-pristupnosti-pro-vsechny)).
- **Other facts used below:**
  - DPMO GTFS is published (package valid from 17 Oct 2026) ([DPMO](https://www.dpmo.cz/informace-pro-cestujici/jizdni-rady/jizdni-rady-gtfs/)).
  - Czech signal practice uses ~1.4 m/s as the pedestrian clearance speed (TP 81, via a [thesis](https://digilib.k.utb.cz/bitstream/handle/10563/52797/ji%C5%99%C3%AD%C4%8Dek_2023_dp.pdf?isAllowed=y&sequence=1)) **[secondary]**.
  - Singapore's [Green Man+](https://www.mot.gov.sg/what-we-do/motoring-road-network-and-infrastructure/inclusive-transport-infrastructure/) gives seniors up to 12 s extra crossing time with a card tap.

---

## 1. T6-1 Frost Queue: restore the whole journey

### Charge sheet (strongest arguments against)

1. **The priority logic is already the operator's written rule.**
   - The TSMO plan already puts MHD stops, ZŠ/MŠ sidewalks, public institutions and homes for seniors/disabled people first. The contract adds a 6 h tier for "prioritní trasy" and leaves sequencing to the dispatcher.
   - So the "complete journey to a stop or clinic" objective is not new. What remains is how to order work *inside* a 6 h or 48 h window, for a small subcontract (272 stops plus selected footways).
   - [judgment] For a lowland city, the marginal minutes are probably small next to the existing 6 h SLA. Nobody has shown that the dispatcher's current sequencing breaks complete journeys.
2. **The live-sensor part is not supportable today.**
   - About 7 credible pavement surface points cover ~392 km of maintained sidewalk. They measure no moisture or ice, and two listed probes have been dead since June and August.
   - Air temperature is a 125.01 °C fault value at most stations, and humidity is a flat 100 % or 7 % (§0.1). A "freeze-risk band" built from this would be uncertainty dressed up as precision.
   - The triage's Boost (assistant over CITIQ weather) therefore adds risk, not value. The honest band for most links is "unknown".
3. **The jury has seen this before.** Two of the three 2025 podium projects (Asphalt Sense, Amortizace vozovek) used the same sensor network for maintenance planning. The frost/thaw app already exists on olomouc.digital. A third "sensors → maintenance" pitch has to clear a higher bar.
4. **The buyer is a chain of subcontracts, and the core input is withheld.**
   - The chain runs: city (owner, liable under § 27 zákona 13/1997) → TSMO a.s. (operator and dispatcher) → Výstaviště Flora (contractor, paid per intervention).
   - The optimiser's main input is crew completion confirmations. Under a per-intervention price, the contractor gains nothing from finer-grained confirmations. Collecting them means **employee location and time monitoring**, which brings in GDPR and Czech labour-code limits on employee monitoring [judgment: needs a DPIA and a works agreement, at the contractor not the city].
5. **The ranking creates liability evidence.**
   - § 27 makes the owner liable for "závady ve schůdnosti" unless it shows it could not remove them within its means (Supreme Court line, e.g. [31 Cdo 1621/2020](https://sbirka.nsoud.cz/sbirka/20154/)).
   - [judgment] A logged ranking that shows "link X was known to be critical and deferred" could be used in an injury claim. An optimiser that *departs* from the published operating plan weakens the city's "according to plan" defence. Legal review would likely restrict it to advisory use inside the plan.
6. **Prior art the triage missed.**
   - [Karlskoga's gender-equal snow clearing](https://www.svt.se/nyheter/lokalt/varmland/losningen-i-karlskoga-jamstalld-snorojning) is a well-known case of moving pedestrian/cycle paths, bus stops and preschool routes to the top.
   - Destination- and connectivity-based pedestrian priority networks already exist in [Syracuse SMTC](https://smtcmpo.org/wp-content/uploads/2019/12/2018-09-18-Sidewalk-Snow-Prioritization-Memo_final-for-web.pdf) and [Minneapolis](https://lims.minneapolismn.gov/Download/File/1110/Winter%20Maintenance%20Study_Final.pdf).
   - Commercial METIS/ISUDaS are already listed in T7.
   - The specific twist (credit only fully connected journeys, with the last unconfirmed link withholding credit) is still undocumented. But it is a scoring rule, not a new capability.
7. **AI Act framing risk.** [judgment] Do not call this "AI dispatching crews". AI used as a safety component in road-traffic management is an Annex III high-risk category, applicable from 2 Dec 2027 per the trends brief. A deterministic optimiser with the LLM only explaining, and the dispatcher deciding, stays clear, but the pitch wording must match that.

### Honest pros I can't refute

- **The base data exists and is better than the triage claimed.** The city's sidewalk maintenance layer (5,889 segments, with **32 km "neudržováno"** in two classes) can be intersected with DPMO GTFS stops, FNOL entrances and the pedestrian graph. No sensor is needed for that. A plan-level finding like "this stop is reachable step-free only through an unmaintained or hand-cleared segment" is checkable, local and new to the jury.
- Ramps, steps and bridge walkways are explicitly in contract scope. That is exactly the "last link" the concept cares about, so the domain logic holds.
- The dispatcher legally owns sequencing (contract § 2.8), which answers the triage's open question: TSMO can reprioritise within the plan.

### Verdict: **KEEP-WITH-FIXES** (narrow)

**Required fixes:**
- Move the centre of gravity from live dispatch to **auditing the annual operating plan**: which essential round trips (stop ↔ clinic/school/senior home) cross `neudržováno`, hand-only, late-tier or unconfirmed segments.
- Offer the within-shift bundle ranking only as a secondary mode.
- Show the sensor layer as a receipt with "unknown" for broken probes, not as a freeze model.

**I'd change my mind if:**
1. TSMO confirms that the 6 h "prioritní trasy" list is not already journey-complete, for example by naming one ramp or stair that sits off the priority tier while its stop is on it. If the plan audit finds no broken essential journey, DROP.
2. Someone produces a completion-log format that needs no new per-worker tracking (e.g. existing vehicle GPS from METIS-like systems).

**Convincing demo slice:**
- One FNOL approach and one tram stop on the real `Zimní_údržba` layer plus GTFS.
- Show the published plan leaving a step-free round trip broken or late. Then show the minimal re-tiering that fixes it, with cost in metres moved between tiers.
- Overlay only the live, plausible probes and show the 125.01 °C stations as "excluded: fault".

---

## 2. T6-2 Bench, Bolt or Bus?: buy back a complete trip

### Charge sheet

1. **"Buy complete routes, not isolated fixes" is already national policy.** The Czech accessibility programme has funded only "ucelené bezbariérové trasy" for years, and its 2026–2035 successor keeps the route-based *záměr* (§0.4). The concept's headline framing is the funder's existing eligibility rule. What is left is the optimiser.
2. **The optimiser is a textbook problem.** Budgeted network design (a knapsack over link upgrades with an accessibility objective) is established operations research. The triage itself cites [ASCE research](https://ascelibrary.org/doi/10.1061/%28ASCE%29CO.1943-7862.0001730). The round-trip constraint is two time-dependent routing queries, which [OTP](https://docs.opentripplanner.org/en/latest/RouteRequest/) already supports with wheelchair options. [judgment] The UPOL geoinformatics jurors will recognise this immediately.
3. **Signal timing is not a budget item, and is not the city's to trade.**
   - Changing a phase means signal-plan engineering under TP 81 (≈1.4 m/s clearance speed [secondary]), approval by the road authority and police, and trade-offs with tram priority. It is an approval process, not a CZK line next to a bench.
   - Off-the-shelf products already exist: Singapore Green Man+ (≈12 s on demand) and pedestrian-detecting crossings.
   - The local signal project the triage cites already includes acoustic accessibility.
4. **The data is missing in exactly the places that matter.**
   - There is no open, audited kerb, ramp or resting-point dataset. The Bezbariérová Olomouc map is a web map; I found no open service for it in the city's ArcGIS directory of 170 services, which has no "bezbar…" or "přístup…" layer.
   - OSM access tags are sparse, so the concept's own correct rule (unknown ≠ passable) means most edges stay unknown.
   - Signal phase plans are not public, and unit prices for fixes are not public.
   - So the demo would run on labelled illustrative timings and prices, as the triage admits. The decisive numbers would be invented.
5. **Three budgets, no common owner.** The city (social affairs/Bezbariérová Olomouc), DPMO (timetable) and FNOL (campus) each own one lever. A "single accessibility budget" across them does not exist. [judgment] Nobody can spend it, so the ranking has no client.
6. **Health data.** Per-person mobility profiles are GDPR Art. 9 data if they are tied to individuals. Profiles must stay aggregate personas co-defined with disability organisations, and that also caps how "personalised" the round-trip result can be.
7. **"So what".** [judgment] A city official already knows that a bench plus a ramp beats either alone on a known corridor. Without real audit data, the tool restates expert intuition with a solver.

### Honest pros I can't refute

- **There is a real, dated buyer moment.** The 2028 call (deadline 16 Apr 2027) requires a route-level *záměr* with sub-projects, and MPSV runs consultation days. A tool that assembles a **costed, round-trip-checked route záměr** with explicit "unverified link" flags directly supports a funding application. That is a better business story than the triage found.
- Olomouc has run Bezbariérová Olomouc since 2001 with a dedicated manager. The competence and the contact exist.
- GTFS is open and current, and the "unknown edge withholds credit" rule is the same engine as T6-1.

### Verdict: **DROP as a standalone concept → MERGE into T6-1**

Build one **"complete-journey engine"**: a pedestrian/GTFS graph with a round-trip check and unknown-edge-withholds-credit. It serves two buyers:
- TSMO's winter plan (T6-1);
- the Bezbariérová Olomouc route *záměr* for the NPPV 2028 call (this concept).

Remove the signal-timing lever from the costed comparison. Keep it only as a flagged "needs approval" option.

**I'd change my mind if:**
1. The Bezbariérová Olomouc barrier and route data can be obtained in machine-readable form for at least one corridor.
2. The city confirms it intends to submit a záměr in the 2028 round.
3. One real signal plan (phase times) for one stop-to-clinic crossing is released.

With 1 and 2 in hand, a standalone KEEP-WITH-FIXES framed as a "NPPV záměr builder" is defensible.

---

## 3. T6-3 School Street on Trial: measure the next block

### Charge sheet

1. **The core variable has no data source.**
   - There is no NO₂ sensor in the EnCLOD network or anywhere in the hackathon catalogue.
   - The only traffic-oriented ČHMÚ-network station (Šmeralova) **stopped measuring NO₂ in 2010** (§0.4), and Hejčín is a background site.
   - The demo plan is "three clearly synthetic NO₂ series". The decision-relevant quantity would therefore be fabricated, and only the scaffolding would be real. [judgment] The UPOL jurors, who work on uncertainty, will spot this.
2. **The demo school has no traffic coverage.** ZŠ Svatoplukova is about 1.46 km from the nearest CITIQ traffic device. Only 9 of 54 ZŠ records are within 300 m of any device, and some of those devices look like car-park counters [judgment]. The `olomouc-traffic-gates` view returned an empty result today. The "replay a real local count and wind window" step is not available at the flagship site.
3. **The local problem is safety and parent behaviour, not air.**
   - The Svatoplukova trial worked on compliance and was not continued. The reported reason was parents' safety worries and more driving [unverified secondary].
   - KAM's 345 problem spots are about crossings, speed and visibility.
   - [judgment] Olomouc's NO₂ sits under the limit region-wide (ČHMÚ yearbook), and the region's air headline is heating-related benzo[a]pyrene. A school-street NO₂ trial answers a question no Olomouc buyer is asking.
4. **The evidence already exists, and statistical power is poor.**
   - UK evidence (GLA, Oxfordshire, Jersey) already shows morning school-street NO₂ falls, and [Sustrans](https://www.roadsafetytrust.org.uk/s/SUSTRANS-RST-School-Streets-and-Traffic-Displacement-Technical-Report-v50-July-2022.pdf) already studied traffic displacement.
   - The Czech method for school-adjacent NO₂ (Passam samplers co-located at reference stations) was validated by ČHMÚ and Senzorvzduchu in 2024. The triage missed both.
   - Distinguishing a 30-minute boundary effect from weather at low background levels needs time-resolved, reference-checked instruments over many matched days. [judgment] The honest output would almost always be "inconclusive", which makes it a poor product.
5. **Seven merged ideas make it unfocused.** It combines pupil juries, budgets, a modelled exposure cap, sensor placement, pre-registration and spillover rules. The real technical core, decision-specific sensor placement, is the same value-of-information engine as **T7-2 Missing Map Bounty**. Pre-registration with keep/revise/reverse rules is standard trial practice in UK DfT guidance, not an invention.
6. **Buyer and budget.** Instruments, calibration, matched days and a school willing to repeat a trial all cost money. The city's air-protection office administers permits and exemptions, not monitoring campaigns. No purchaser is in sight [judgment].

### Honest pros I can't refute

- The concept is methodologically sound: pre-commitment, boundary harm and "inconclusive" as a legitimate verdict are exactly what decision-support jurors value.
- One school, FZŠ Holečkova (Rooseveltova), *does* sit next to live traffic gates, about 79 m from Trnkova.Rooseveltova. A **traffic-displacement** version (cars moved to the next block, measured by existing gates) is feasible there without NO₂.

### Verdict: **DROP**

- Fold the sensor-placement and value-of-information core into T7-2 if anyone wants it.
- Only revive it as a *traffic-displacement* trial at a gate-covered school, with air quality as an explicitly unfunded extension.

**I'd change my mind if:**
1. The city, ZÚ or Senzorvzduchu commits real NO₂ instruments (passive samplers at minimum, time-resolved monitors for the drop-off window) at a named school with a trial date.
2. A school with gate coverage (e.g. Holečkova) agrees to a repeat timed closure.
3. The city names air quality, not safety, as its school-street decision criterion.

---

## 4. T7-1 Signal Black Box: a warranty for live sensor answers

### Charge sheet

1. **The provider already sells the "warranty" badge, and the triage missed it.**
   - CITIQ's portal runs a **Data Quality Assessment**: BRONZE/SILVER/GOLD scores ("GOLD = Guaranteed by Provider"), automated Validity, Latency and Availability, a steward review page and an audit log of verifications.
   - CITIQ's platform marketing also mentions threshold alarms and offline alerts ([listing](https://www.environmental-expert.com/software/citiq-software-for-monitoring-system-719757)) [secondary], and device JSON carries an `ignoreAlarms` flag.
   - The concept's "procurement acceptance test" is a feature the incumbent can add by fixing its own validity metric. [judgment] The natural fix sits upstream at the vendor, who is also the EnCLOD partner.
2. **The checks are trivial.**
   - Range, freshness, unit and schema checks are commodity: [OpenMetadata](https://github.com/open-metadata/OpenMetadataStandards/blob/main/docs/schemas/data-quality.md), the [datacontract spec](https://github.com/datacontract/datacontract-specification/blob/main/README.md), Grafana missing-data alerting (already in T7), and the [ITU-T Y.4909](https://www.itu.int/epublications/publication/itu-t-y-4909-2023-03-assessment-framework-of-internet-of-things-sensing-quality) IoT sensing-quality framework.
   - Catching 125.01 °C needs a single `if`.
   - "Same rule set for acceptance and for the assistant" is good architecture, but it is **procurement wording on top of a validator** unless the claim-level part is shown.
3. **The jury has already rewarded this lane.** TVARGL won 3rd place plus the ICOK and EnCLOD prizes in 2025 for AI over the same live weather feed. MCP servers over sensor APIs are off the shelf: an [OpenAQ MCP](https://github.com/cyanheads/openaq-mcp-server) and a SensorThings MCP mentioned in an IETF draft [secondary]. If the visible output is chat, it is a rerun.
4. **The buyer may have evaporated.** EnCLOD ended in October 2026. Who now pays for the city sensor network's operation, and who would sign an acceptance test? The city's informatics department? CITIQ under a follow-on contract? Nobody is named [judgment]. An acceptance test without a contract to accept against is a report.
5. **Answers degrade to "unknown" most of the time.** With 6 of 10 air-temperature channels faulted and humidity broken, a correct gated assistant answers "cannot support" for most weather questions today. That is honest, but a jury may read it as "the product mostly refuses" [judgment].

### Honest pros I can't refute

- **Today's live data proves the problem better than any synthetic fixture.**
  - A view badged **GOLD, Validity 100 %** returns 125.01 °C, above its own published 100 °C maximum, at several stations all day.
  - Humidity has the unit "°".
  - The same probe is labelled "−6 cm" in one view and "80 cm" in another.
  - Probes dead since June and August are still listed.
  - An ungated assistant (TVARGL-style) would report "125 °C in Olomouc at 3 am". This is the strongest demo material in the whole batch, and it is real, not staged.
- **It fits the OLC special prize** ("AI querying of live sensor data") with a differentiator the 2025 winner lacked: claim-level abstention with a replayable receipt.
- **It is a good handover tool for a city taking over a post-project network.** It gives the city an independent check of the vendor's own quality badge. It reads public endpoints only, so there is no GDPR issue, and AI Act exposure is limited to Art. 50 transparency.

### Verdict: **KEEP-WITH-FIXES**

**Required fixes:**
1. Reposition as an **independent audit of the provider's quality badge**, claim by claim. Headline: "GOLD/100 % valid vs. what we can actually support right now." Do not pitch it as a generic acceptance-test product.
2. Make the visible output the **receipt and status diff**, not chat. Include the label-mismatch case (−6 cm vs 80 cm) as the "semantically wrong sensor" example the triage hypothesised; it is real.
3. Name the post-EnCLOD owner, or pitch the city's informatics department as buyer of an independent verifier at handover.

**I'd change my mind (toward DROP) if:**
1. CITIQ fixes its validity metric and labels before the demo, which removes the gap. Then it becomes a commodity monitor.
2. No one at the city or region will own the acceptance decision.

**I'd move it to plain KEEP if** the city's IT or Smart City juror confirms they lack an independent check on vendor-reported quality.

**Convincing demo slice:**
- Pinned snapshot of 21 Nov 2026 plus a live call.
- Ask the same question ("Is it freezing at Nádraží now?") twice: an ungated LLM says 125 °C or nonsense; the gated version says "unsupported: out-of-range sentinel at 200 cm; pavement 0 cm probe 7.05 °C supported, observed 02:55".
- Click the receipt to rerun the check.
- Show the GOLD badge beside it.

---

## 5. Merges and overlaps

| Merge | Why |
|---|---|
| **T6-2 → into T6-1** ("complete-journey engine") | Same pedestrian+GTFS graph, round-trip check and unknown-edge-withholds-credit rule. Two buyers with real calendars: the TSMO winter plan (season from 1 Nov) and the NPPV 2028 záměr (deadline 16 Apr 2027). Building both separately wastes the shared core. |
| **T6-3 core → into T7-2** | "Place the next observation where it can change the decision" is T7-2's value-of-information engine. T6-3 adds only an air-quality use case that lacks instruments. |
| **T7-1 ↔ T7-4 (pattern), T7-1 → T6-1 (layer)** | T7-1 and T7-4 share the claim-level receipt pattern with an explicit "not verifiable" result; keep one implementation. T7-1's gate should be the sensor layer under T6-1, so frost evidence is shown with receipts instead of a freeze model. Keep T7-1 as its own pitch for the OLC prize. |

## 6. Summary of verdicts

| ID | Verdict | Fatal or near-fatal issue | Best surviving asset |
|---|---|---|---|
| T6-1 | KEEP-WITH-FIXES | Destination priority is already in the TSMO plan; live frost data is broken or sparse; jury has seen sensor-based maintenance twice | City `Zimní_údržba` layer (392 km, 32 km unmaintained) × GTFS: an audit of the plan for broken essential journeys |
| T6-2 | DROP → merge into T6-1 | "Complete route" is already the national funding rule; no open audit, signal or price data; no shared budget | NPPV 2028 záměr builder (deadline 16 Apr 2027) |
| T6-3 | DROP | No NO₂ data (Šmeralova NO₂ ended 2010); demo school ~1.46 km from any traffic gate; local issue is safety | Traffic-displacement version at FZŠ Holečkova (~79 m from a gate) |
| T7-1 | KEEP-WITH-FIXES | Vendor already offers quality badges and alarms; TVARGL lane; checks trivial; buyer unclear after EnCLOD | Live proof: a GOLD/100 %-valid view serving 125.01 °C and mislabelled sensor heights |
