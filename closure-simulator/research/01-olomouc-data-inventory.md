# 01 · Olomouc traffic-data inventory and fitness for a closure model

Probed 21 Nov 2026, 12:00–13:30 CET, with read-only public HTTP requests only. No sign-ups, no API keys. The Vodafone files were not opened.
**[V]** means I opened the source or queried the API and saw the result myself. **[U]** means the claim comes from a secondary source, or from the repo without my re-checking it.
Probe scripts and downloads are in `/tmp/olo-probe/` (outside the repo).

## Key findings

1. **The open sensor records barely overlap in time.** EnCLOD regional open data covers 1 Oct 2025 – 18 May 2026 (no updates since). Invipo per-interval history starts **1 Apr 2026** (three controllers checked). [V] So the **Nov 2025 Velkomoravská works have no Invipo coverage**: only EnCLOD (inner city), Telraam (from 22/30 Oct 2025) and NDIC event records observe them. [V]
2. **Invipo now publishes per-day 10-minute counts** (`aggregated-detector-data`), so holidays no longer need averaging in. On 18 Nov 2026, 39 of 52 controllers had data (755 detectors incl. tram and pedestrian). Zero intervals are mostly not stored; `isValid` was always `true`. [V]
3. **A citywide closure register already exists as open data.** The Invipo `traffic-events` API serves 15,709 NDIC records (Closure, Roadworks, Accident) from Nov 2022 to today; 13,970 after removing exact duplicates. Points only; detours in free text; `from`/`to` occasionally inconsistent. [V]
4. **The pre-works EnCLOD baseline is itself disturbed.** Pasteurova (II/448) closures ran 1–28 Oct 2025 with a signed one-way detour *via Velkomoravská, Wittgensteinova and 17. listopadu*; Rooseveltova was one lane 27 Oct – 21 Nov 2025; Polská was closed until 21 Oct 2025 (NDIC). [V]
5. **NDIC gives the 1+1 phase as 3 Nov – 7 Dec 2025**, then a separate phase with one carriageway closed (two lanes in use) on 16–19 Dec 2025; the repo's "3 Nov – 19 Dec" merges them. EnCLOD lost 11–14 and 24 Nov 2025 entirely (0–1 quarter-hours per day at 17. listopadu JIH). [V]
6. **EnCLOD class and speed columns do not add up to the total (`INTENZITA`).** Classes sum to 46–80% (two sites >100%), speed bands to 10–74%, and minor streets put 96–99.8% in "<30 km/h". Only `VJEZD + |VYJEZD|` reconciles exactly. [V] **Use total and direction only.**
7. **No open source measures link travel times, queues, signal timings or turning counts.** The documented Invipo occupancy endpoint returned `{}` for every controller and date tried. [V] The city's transport plan (PUMMO) says congestion detectors are unavailable and uses Waze/Google congestion levels (PUMMO A, pp. 224–226). [V]

## A. Observed traffic sources

| Source | Measures | Coverage | Dates seen | Resolution / latency | Quality issues | Licence / access | Model role |
|---|---|---|---|---|---|---|---|
| **EnCLOD regional ArcGIS** ([counts layer](https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/po%C4%8Dty_pr%C5%AFjezd%C5%AF_automobil%C5%AF_dopravn%C3%ADmi_profily_v_Olomouci/FeatureServer/0), [profiles](https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/dopravn%C3%AD_profily_v_Olomouci/FeatureServer/0)) | Vehicles per quarter-hour, two directions (`VYJEZD` stored negative); classes, 3 speed bands. | 19 profiles, 18 with data; 318,342 rows. Inner city only: none on Velkomoravská, Holická or Wittgensteinova. [V] | 2025-10-01 – 2026-05-18. [V] | 15 min, UTC timestamps. **Frozen**: no rows after 18 May 2026. [V] | Zero quarters not stored (gap = zero).<br>Monthly row completeness 44–100%; Nov 2025 lowest everywhere.<br>Class/speed columns inconsistent (finding 6).<br>5 sensors on car parks (`truth-data-audit.md`). [U]<br>NKOD record shows the *weather* description by mistake. [V] | NKOD: no copyright, no database right, no personal data. No key needed, 2,000 rows per page. ([record](https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fb8e4b0f61b20d6d120a55e77e604630a)) [V] | Calibration counts (daily and hourly totals). **The Nov 2025 works are a holdout event.** |
| **EnCLOD via CITIQ** ([gates](https://iot.citiq.cloud/portal/docs/olomouc-traffic-gates/), [per-device history](https://iot.citiq.cloud/portal/docs/olomouc-traffic-history/), [new sensors](https://iot.citiq.cloud/portal/docs/dopravni-senzory-olomouc/), [new gates](https://iot.citiq.cloud/portal/docs/dopravni-brany-olomouc/)) | Same magnetometers, live; per-lane devices; 8 new sensors (Štítného, tř. Svornosti, Na Vozovce …). | 17 gate sources in the last 30 days; new gate view: 4 sites since 2026-11-04. [V] | Live to 21 Nov 2026. Earliest available date unknown: the API throttled me. [V] | 15 min. Quality page: 15 s average latency, 99.9% availability. [V] | Throttled after ~12 requests for **26,276 s**. [V]<br>Own description: profiles are car-park entries/exits. [V] | Public, no key. No licence stated. [V] | Same as the row above. The only EnCLOD source covering the 2026 closures. |
| **Invipo / CROSS eDaptiva detectors** ([per-interval data](https://data-ol.invipo.partners/dataset/agregovana-data-dopravnich-detektoru), [daily summary](https://data-ol.invipo.partners/dataset/souhrnna-dopravni-zatez-detektoru), [layout](https://data-ol.invipo.partners/dataset/nakres-krizovatky-se-svetelnou-signalizaci)) | Veh/h per lane detector (10-min count × 6); raw and processed values (identical in sample). Layout in pixels, not georeferenced. | 52 controllers (49 active); 39 with data on 18 Nov 2026. 755 detectors (vehicle, tram `DT*`, pedestrian `DP*`). [V] | Per-interval data **from 2026-04-01**. [V] | 10 min, UTC. Previous day complete at probe time. [V] | Several detectors per lane count the same cars; 126/128/136 layouts rotated or merged (`truth-data-audit.md`). [U]<br>Zeros dropped; occupancy empty. [V] | ODbL; credit "statutární město Olomouc". ([terms](https://data-ol.invipo.partners/podminky-pouzivani)) [V] | Approach calibration; rough discharge upper bound; whole-junction holdouts. |
| **ŘSD census 2025** ([layer 16](https://geoportal.rsd.cz/arcgis/rest/services/WMS_objekty/MapServer/16), [ŘSD page](https://rsd.cz/web/guest/silnice-a-dalnice/scitani-dopravy)) | Annual average daily traffic for all vehicles, with classes (O, DOD, LN … TV), BETA (summer-weekday factor) and cyclists. | 77 sections intersect the Olomouc bounding box (classes 1–4). [V] | Counting season 2025. ŘSD labels the results *preliminary*. [V] | 24 h, both directions, once a year. | Annual average, not a specific day; the conversion to a weekday hour is model-dependent. Sections can snap to parallel streets (`truth-data-audit.md`). | Public map service. | Cordon/external calibration and daily-total validation. |
| **Telraam** (segments [9000009871](https://telraam.net/api/segments/id/9000009871), 9000009799, 9000012407) | Camera counts per direction: cars, heavy vehicles, bikes, pedestrians. | 3 sites (faculty front and side on 17. listopadu; Pevnost poznání). [V] | Front/side: **from 22–30 Oct 2025**, still live. Pevnost poznání: from 29 Oct 2026. [V] | Hourly. | Reads 35–45% below other sources on 17. listopadu (`truth-data-audit.md`). [U]<br>Timezone set to Europe/Budapest on one segment (same offset). [V] | CC BY-NC ([FAQ](https://faq.telraam.net/en/category/1/general)). [V] Documented API needs a token. [U] | Validation only, low weight. Independent witness of the Nov 2025 works. |
| **NDIC events via Invipo** ([dataset](https://data-ol.invipo.partners/dataset/dopravni-udalosti)) | Closures, roadworks and accidents, with type, free text, `from`/`to` and the issuing authority. | Olomouc and surroundings; 6,620 closure/roadwork records in the city box. [V] | Nov 2022 – live. 3,242 closures, 4,774 roadworks, 5,954 accidents (unique). [V] | Near real time (latest record 12:07 at probe time). [V] | Point geometry only; about 11% exact duplicates; detours exist only in free text. [V] | ODbL. [V] | Scenario definitions; flags confounded calibration days; picks holdout events. |
| **City cameras** ([chytra.olomouc.eu](https://chytra.olomouc.eu/traffic)) | Snapshots. Includes LPR (licence-plate recognition) cameras at Pražská × tř. Míru and Hraniční. | 42 cameras: Velkomoravská ×4, Velkomoravská × Schweitzerova ×4, Pražská, Albertova, Žižkovo nám. … [V] | Live only. | Snapshot. | Direct snapshot URL returned HTTP 403. [V] | Map only. | Possible manual queue-tail checks; LPR travel times only by agreement with the city (privacy). |

## B. Demand, supply and transit context

| Source | Content | Dates / coverage | Access | Model role |
|---|---|---|---|---|
| **City transport model 2025, CityTraffic s.r.o.** ([KAM page](https://kam.olomouc.eu/s/model-dopravy/), [contract](https://smlouvy.gov.cz/smlouva/soubor/41535777/14_SOD_Aktualizace_dopravniho_modelu_2025.pdf)) | PDF maps of 24 h link volumes split into cars (OA), light goods (LNV) and heavy goods (TNV), current state and 2040. Text is extractable vector labels. [V] Example value: Tovární 45,750 veh/24 h (PUMMO A, Tab. 42). [V] | Contract: CZK 128,000 excl. VAT; update finished by 30 Oct 2025; deliverables **SHP**, PDF, DOCX/XLSX. [V] | PDFs public; SHP and any OD matrix only on request. | Demand-prior benchmark. **Model output, not observation**: never use as validation truth. |
| **PUMMO household travel survey, Oct 2025** ([PUMMO A](https://kam.olomouc.eu/wp-content/uploads/2026/06/A_pummo_akt_II_analyticka_faze_v3.pdf)) | 512 households, 978 persons; 2.37 trips per person on a working day; car is the main mode on 27% of trips; peaks 07–08 and 15:30–16:30. [V] | Published aggregates only. | Microdata: ask the city or the survey firm (STEM/MARK). [U] | Trip rates, departure-time profiles, mode share. |
| **MV ČR Kam dojíždíme** ([about the data](https://www.kamdojizdime.cz/o-datech)) | Mobile-network-based counts from all 3 operators: residents, OD between municipalities, presence per hour of the week. Values below 7 suppressed; values smoothed by a few %. [V] | 4 × 28 days, autumn 2021 – winter 2022/23; municipality level only. [V] | Web search per municipality; bulk download not found. [V] | External gateway demand (which municipalities send trips to Olomouc). Olomouc itself is one zone. |
| **SLDB 2021 commuting** ([NKOD](https://data.gov.cz/dataset?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F00025593%2F1fde1d5e15b699c2618af512e4826dc7)) | Commuting between municipalities incl. daily commuting, CSV. [V] | Census day 26 Mar 2021. | Open, no copyright. [V] | Prior for external commuting; cross-check for Kam dojíždíme. |
| Vodafone × KGI 2020/2022 | Not opened, as required. | — | Password-protected. | Do not use; already used by route-optimizer. |
| Microzones (61), OSM, parking occupancy | Zone indicators, network, car-park counts (hackathon index). [U] | — | Open. | Zones, network, trip-generation covariates. |
| **DPMO GTFS** ([zip](https://www.dpmo.cz/doc/dpmo-olomouc-cz.zip)) | 41 routes (13 tram, 28 bus), 8,119 trips, shapes included. [V] | Valid 15 Oct – 12 Dec 2026. [V] Older versions need an archive (transit.land refused access: 403). | Open. | Transit paths, headways and the service-access metric. |
| **DPMO live positions** ([Radniční listy 9/2026](https://olomouc.eu/administrace/repository/radnicni-listy/202609.cs.pdf)) | Since the 2026 radio upgrade, live positions in CestujOK and delays on IDOS. [V] | Live only; no public archive found. | Archive on request from DPMO. | Bus probe travel times; transit delay (validation). |
| **Police accident data** ([2025 page](https://policie.gov.cz/statistiky-dopravni-nehodovosti-za-rok-2025)) | Full-year CSV in a RAR, with GPS table. [V] | Annual. | Open. | Flag anomalous days. Safety is out of scope. |
| **Weather** ([ČHMÚ metadata](https://opendata.chmi.cz/meteorology/climate/now/metadata/meta1-20261121.json)) | Stations Olomouc-Holice (0-203-0-11742) and Klášterní Hradisko; 10-minute "now" plus historical series. [V] EnCLOD weather stations (10 sites) also exist. [V] | Long history. | Open. | Covariate for day selection and baseline adjustment. |

## C. Not yet obtainable without an agreement, registration or payment

| Source | What it would add | Facts | Access |
|---|---|---|---|
| **NDIC FCD v2** ([registry](http://registr.dopravniinfo.cz/cs/sources/cz-ndic_d2-fcd-v2/)) | Link speeds, travel times, delays, queues and sample quality. | DATEX II, updated at most every 5 min; network listed as motorways to urban/local roads; in service since 2021. [V] **Push only; no historical archive offered.** [V] | Free, but needs a contract via [mobilitydata.rsd.cz](https://mobilitydata.rsd.cz/) (registration). [V] |
| NDIC TPEG2-TFP pilot ([site](https://tpeg.dopravniinfo.cz/)) | Same content with OpenLR geometry. | Pilot (CEDA Maps). [V] | Subscription. [V] |
| ŘSD automatic counters (ASD) | 5/60-minute counts and speeds by lane and class. | Specification exists; no open feed found. [U] | Request to ŘSD. |
| **Waze for Cities** ([program](https://www.waze.com/wazeforcities/), [CZ guide](https://data.gov.cz/%C4%8Dl%C3%A1nky/data-waze-2021)) | Jams, irregularities (delay vs free flow), alerts. | Feed refreshes every 2 min; history available only from the date the city joins. [V] No evidence Olomouc is a partner. [U] PUMMO used Waze/Google congestion levels. [V] | The city must apply (free). [V] |
| TomTom Traffic Stats ([docs](https://docs.tomtom.com/traffic-stats/documentation/product-information/introduction)) | Historical per-segment speeds and travel-time percentiles; relative volume. | 30-day trial; otherwise sales quote. [V] Olomouc is not in the TomTom Traffic Index (only Prague, Brno, Ostrava). [V] | Commercial. |
| Google Routes API ([traffic models](https://developers.google.com/maps/documentation/routes/traffic-model)) | Typical travel time per OD pair (best-guess, optimistic, pessimistic traffic models). | Pre-GA feature. [V] | Paid API key. |
| **Signal plans** (CROSS eDaptiva at `olomouc.edaptiva.com`) | Cycle times, green splits, priority logic, which detector feeds which lane. | The controller list names CROSS eDaptiva; no timing data is published. [V] | Request to the city. |

## Historical closures inside sensor coverage

All from NDIC events. [V]

| Event | Dates | Inside |
|---|---|---|
| I/35 bridge 35-147..1, 1+1 contraflow | 3 Nov – 7 Dec 2025 | EnCLOD, Telraam |
| Same works, one carriageway closed (two lanes in use) | 16–19 Dec 2025 | EnCLOD, Telraam |
| Pasteurova II/448 one lane, then full; detour via Velkomoravská, Wittgensteinova, 17. listopadu | 1–28 Oct 2025 | EnCLOD baseline (**confounder**) |
| Rooseveltova one lane (Polská – rail crossing) | 27 Oct – 21 Nov 2025 | EnCLOD (Trnkova/Rooseveltova) |
| Polská full closure | 15 Sep – 21 Oct 2025 | EnCLOD (Tržnice/Polská) |
| Holická rail-crossing closure; Šlechtitelů; Hamerská | Apr – Jun 2026 | EnCLOD, Invipo |
| **I/35 Pražská one lane (new junction)** | 17 May – 30 Nov 2026 | Invipo, EnCLOD CITIQ. Overlaps route-optimizer's Invipo calibration window (1 Oct – 20 Nov 2026). |
| nám. Národních hrdinů full closure (buses and emergency vehicles allowed) | 7 Jul – 5 Aug 2026 | Invipo (junctions 101/102 have no data) |
| tř. Svobody × Lafayettova narrowed to two lanes | 7–17 Jul 2026 | Invipo |
| Slavonínská II/570 full closure; Jeremenkova station exit | Aug 2026 | Invipo |
| Wolkerova (tram/rail crossing) | 22–27 Oct 2026 | Invipo, EnCLOD CITIQ |
| **Rooseveltova/Alšova one lane** | 9 Nov 2026 – 3 Jan 2027 (ongoing) | Invipo 131/132, EnCLOD Trnkova/Rooseveltova. A live chance to collect targeted observations. |

## Gap analysis

| Quantity the closure model needs | Observed by | Status |
|---|---|---|
| Link/approach counts | EnCLOD (18 sites), Invipo (39 controllers), ŘSD (annual), Telraam (3) | Partial; inner city and signalled arterials only. |
| Turning counts | Invipo lane detectors, only where turns have their own lanes | **Mostly missing.** |
| Queue length, spillback onset and clearance | none (occupancy empty; cameras give snapshots only) | **Missing.** |
| Link travel times / speeds | none openly; NDIC FCD needs a contract; EnCLOD bands unusable | **Missing.** |
| Saturation flow, discharge in work zones | none (Invipo peaks give a rough upper bound) | **Missing.** |
| Signal timings, transit priority | none | **Missing.** |
| Origin–destination within the city | household survey (aggregates), city model (on request) | Weak prior. |
| External / through traffic | Kam dojíždíme, SLDB (municipality level), ŘSD cordon counts | Partial; through traffic is not split out. |
| Signed detours, compliance | NDIC free text | Detours partial; **compliance missing.** |
| Bus/tram delay | GTFS schedule; live positions not archived | **Missing historically.** |

## Top 5 acquisitions (value for closure modelling ÷ effort)

1. **Archive the public feeds now (effort: very low).** Invipo per-day detector data back to 1 Apr 2026 for all controllers, all NDIC events, the full EnCLOD regional table, EnCLOD CITIQ (paced under the rate limit), Telraam and every GTFS version. This captures the 2026 closures and the ongoing Rooseveltova closure. Nothing is lost if it waits a day, except that the CITIQ retention period is unknown.
2. **NDIC FCD v2 contract (low–medium effort, high value).** It is the only realistic source of link speeds, travel times and queues. Start archiving immediately. Separately ask ŘSD for archived FCD for 3 Nov – 19 Dec 2025 and May–Nov 2026. The team or the city must register; I did not.
3. **Signal plans, detector-to-lane maps and the approved temporary traffic plans for the reference closures (medium effort, high value for the micro model).** Request them from the city and the controller vendors (CROSS/ELTODO).
4. **DPMO vehicle-location archive, stop-level actual times since spring 2026 (medium effort).** Gives bus and tram delays during the July 2026 closures and doubles as probe travel times on shared corridors.
5. **CityTraffic 2025 model files (SHP network and any OD matrices) plus household-survey microdata (low–medium effort).** An independent demand prior and benchmark, kept out of validation.

*Field-measurement alternative to item 2:* video turning counts and queue tails at 3–5 critical junctions during the Rooseveltova closure. *Alternative source:* Waze for Cities, if the city joins (history starts only from the join date).

## Out of scope (flagged, not pursued)

Accident-risk modelling, cycling/pedestrian counts, heat data, LPR-based OD matching (privacy review needed), HERE/INRIX and other paid speed products beyond trials.

**Biggest open uncertainty:** how far back CITIQ keeps EnCLOD history, which the rate limit stopped me checking. Second: whether ŘSD can supply *historical* FCD. Without it, no source observes travel times or queues for any past Olomouc closure.
