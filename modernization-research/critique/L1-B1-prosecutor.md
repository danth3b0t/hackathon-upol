# L1-B1 — Prosecutor critique (heat, cooling, shade, indoor overheating)

**21 November 2026 · Critique loop 1 · batch B1: T1-1, T1-2, T1-3, T4-1 · role: PROSECUTOR (refute).**
I tried to kill each concept: data, law, buyer, prior art, "so what". Anything not backed by a source below is marked **[judgment]**. Downloads are in `modernization-research/downloads/B1-prosecutor/` (JSON/XML data only; nothing executed).

---

## 0. Verification log: what I checked myself

| # | Check | Result | Source / file |
|---|---|---|---|
| V1 | CITIQ archive window used in the T1-1 demo (28 Jun 2026, 12–22 UTC) | **Returns data.** 19 devices; 10 have `200cm_temp`. Device 8114b177 reads 38.99 °C at 13 UTC and 26.65 °C at 22 UTC (hourly means). The humidity unit is labelled `°`, not `%`, which is a metadata defect. | `citiq_20260628.json`; [API call](https://iot.citiq.cloud/portal/api/v2/view/meteorological-data-olomouc/?start=2026-06-28T12%3A00%3A00Z&stop=2026-06-28T22%3A00%3A00Z&window=1h&agg_func=mean) |
| V2 | Whole summer 2026 (Jun–Aug), hourly means, `200cm_temp`, 10 stations | **The raw feed is not usable without QC.** Hourly means include sentinel/impossible values (e.g. exactly **125.0 °C**, plus 50–115 °C artefacts): 8114b17d 1,240 of 1,247 hours; 8114b177 810/2,139; 8114b18f 537/2,141; 8114b1d1 599/2,145; 8114b1d8 595/2,140. Station 8114b19e reads 22–23 °C night minima in early June while its neighbours read 8–9 °C. A naive count gives "tropical nights" on 85 of 92 nights. | `citiq_2026_06/07/08.json`; script logic: night = 18–06 UTC, ≥10 valid hours |
| V3 | Tropical nights after QC (drop >45 °C; drop station-nights >3 °C from network median) | **12 nights** where the network-median night minimum was ≥20 °C: 26–30 Jun, 30–31 Jul, 3–6 Aug and 10 Aug. That is 14 nights with any station passing QC. There were **21 days** with a median station maximum ≥30 °C. These figures use hourly *means*, so a true instantaneous minimum is slightly lower and the count is an upper-bound-ish estimate. | same files |
| V4 | ČHMÚ warning system | **Since 1 Jul 2026 ČHMÚ issues separate "high temperatures affecting human health" warnings, based on UTCI.** It calls this the Czech Heat Health Warning System, intended as the basis for action plans for seniors, school children and others. The CAP codebook changed on the same date. | [ČHMÚ announcement](https://www.chmi.cz/o-chmu/aktuality/chmu-od-cervence-spousti-inovovany-vystrazny-system/-/asset_publisher/fsws/?category=62394) |
| V5 | Indoor-temperature law | **Vyhláška 43/2025 Sb.** (in force since 1 Mar 2025, replacing 6/2003) sets globe temperature *t*g limits for living rooms in buildings under §13(1) of Act 258/2000. *Ubytovací zařízení*: 20–28 °C. *Kulturní zařízení*: 20–27 °C. Under §3(3), if the average indoor temperature exceeds the maximum on **more than two consecutive days**, the heat load on occupants must be reduced, "**zejména pobytem v tepelně nezatíženém prostředí**", and drinking water provided. Flats in residential buildings are not covered by §13(1). | [43/2025 Sb.](https://www.zakonyprolidi.cz/cs/2025-43) · [258/2000 Sb. §13](https://www.zakonyprolidi.cz/cs/2000-258) |
| V6 | Envelopa shelter order | mmcité AE310b-SS Aureo, 4.2 × 1.7 m, **roof = "kalené bezpečnostní sklo"** (tempered safety glass), 219,272 CZK excl. VAT, ordered 17 Mar 2023. No shade or thermal requirement. | [Register](https://smlouvy.gov.cz/smlouva/23810181) · [order PDF](https://smlouvy.gov.cz/smlouva/soubor/29510449/aa_zav_objednavka.pdf) |
| V7 | KAM shelter concept (ÚHA, Oct 2020, uploaded 2026/05) | The standard spec is a **glass roof** ("lepené bezpečnostní sklo 2×5 mm s potiskem") with glass walls. **No hits** for *přehř*, *teplot*, *zeleň*, *klima*; "stín" occurs only in "odstínů" (colour). Portfolio is about **58 shelters in maintenance, rising to about 130** after the euroAWK transfer. Routine maintenance is estimated at about 1.5–2 M CZK/yr. | [Koncepce PDF](https://kam.olomouc.eu/wp-content/uploads/2026/05/Kon_pristresky_fin.pdf) |
| V8 | Cooling-centre effectiveness | UKHSA systematic review (2024): "**No studies conclusively measured health and wellbeing outcomes directly after cooling centre use**". Barriers include accessibility, **operational hours** and public perception. One modelling study gave an NNT of **1 million** per heat death avoided, though in a hotter, more air-conditioned setting. | [Eur J Public Health 34 Suppl 3](https://pmc.ncbi.nlm.nih.gov/articles/PMC11516608/) (read via Europe PMC XML, `PMC11516608.xml`) |
| V9 | Barcelona climate-shelter uptake | More than 350 shelters; "98% of the population can reach a shelter within 10-minutes"; "Only 32% of residents know or have heard of … and only 7.7% used it in 2023". The hypothesis given is that the shelters don't suit caregivers or long stays. | [CHANGE City Learning Labs](https://www.citieschange.org/resources/city-learning-labs/) |
| V10 | Cooling-centre siting prior art | 1,402 centres in 81 US cities, analysed for 0.5-mile access areas. Access areas were less inclusive of people aged 65+. | [Examining the Optimal Placement of Cooling Centers… 81 US Cities (2023)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10576472/) (abstract via Europe PMC) |
| V11 | Cooling-centre programmes near Olomouc | Vienna has city-run **Coole Zonen** and Red Cross **Cooling Centers**, air-conditioned rooms with cots ("auf unseren Liegeplätzen schlafen"). Brno opened historic halls at Nová radnice in summer 2026 and is preparing a **heat action plan**: "hotový na konci jara příštího roku … platit by mohl od příštího léta". | [Wien Coole Zonen](https://www.wien.gv.at/umwelt/coole-zonen) · [Rotes Kreuz Wien](https://www.roteskreuz.at/wien/cooling-center) · [TN.cz 13 Aug 2026](https://tn.nova.cz/zpravodajstvi/clanek/654563-brno-chysta-plan-na-zvladnuti-veder-je-prvnim-krajskym-mestem-ktere-s-tim-prislo) |
| V12 | Olomouc's current heat guidance | The city's 2026 heat advice points people to **parks** ("fungují jako přirozená klimatizace"). I found no indoor cooling-place list. | [proseniory.olomouc.eu](https://proseniory.olomouc.eu/aktuality/31178) |
| V13 | DPMO vehicles | "Aktuálně má DPMO klimatizaci v **10 autobusech a 18 tramvajích EVO**". DPMO dispatches AC vehicles preferentially on hot days but cannot guarantee them. | [DPMO blog](https://dpmo.cz/blog/detail/?id=226) |
| V14 | Shelter shade analysis as a vendor service | OUTFRONT/JCDecaux (LA) already models shade from shelter roofs by stop orientation. A typical roof "does not provide maximum shade all day long". | [outfrontjcdecaux.com/shadeanalysis](https://www.outfrontjcdecaux.com/shadeanalysis) |
| V15 | Indoor temperature as personal data | WP29: "the inside temperature of a house can be personal data since it can show whether or not the house is occupied". EDPB Guidelines 05/2020 (§§16–17): consent is unlikely to be freely given where a **public authority** is controller. | [WP205](https://ec.europa.eu/justice/article-29/documentation/opinion-recommendation/files/2013/wp205_en.pdf) · [EDPB 05/2020](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-052020-consent-under-regulation-2016679_en) |
| V16 | UPOL dorms in summer | Summer accommodation runs **30 Jun–1 Sep 2026**, short- and long-term, and is also sold to the public. | [UPOL news](https://www.upol.cz/nc/en/news/news/clanek/letni-ubytovani-studentu-univerzity-palackeho-moznosti-kratkodobych-i-dlouhodobych-pobytu/) · [SKM public](https://skm.upol.cz/verejnost/ubytovani/) |

**Cross-cutting findings**
1. **V2 hurts any batch pitch that "queries live sensors".** An LLM answering "how many tropical nights did Olomouc have?" from the raw CITIQ feed would be wildly wrong. That is a con for data claims, and the strongest pro for an evidence gate. Fold the gate in from T7-1 (Signal Black Box) rather than re-inventing it per concept.
2. **V4 moves the trigger problem from "build one" to "consume one".** A heat trigger is now a national product (ČHMÚ HHWS/CAP), so an "agent that decides whether it is hot" is not invention.
3. **V3 bounds the market.** In 2026 the city had roughly 3–4 heat episodes and about 12 tropical nights. Anything priced per activation is a small, seasonal line item. **[judgment]**

---

## 1. T1-1 Night Shift Reserve

### Strongest arguments against
1. **It optimises the variable that isn't binding.** Barcelona already has 98% of residents within 10 minutes of a shelter, yet only 7.7% used one in 2023 (V9). The UKHSA review found no study showing health benefit from cooling-centre use (V8). A capacity-constrained seat-hour solver fixes *supply allocation*, but the literature says the problems are *awareness, hours and fit for carers*. Better allocation of seats nobody uses doesn't pass the "so what" test. **[judgment, grounded in V8–V9]**
2. **The night population at risk is the least mobile.** The concept targets "still hot into the evening", meaning older, frail and isolated people at home. Expecting them to walk or ride a tram to a campus room at 21:00 and back conflicts with the documented transport and awareness barriers among older adults ([CDC MMWR 71(24)](https://www.cdc.gov/mmwr/volumes/71/wr/mm7124a1.htm)). Vienna's answer is a cooling centre where you can lie down (V11); Paris uses a phone register and night-opened parks. Neither is a seat-hour optimiser. The likely real night users are unhoused people, who already have Charita services. **[judgment]**
3. **The solver is commodity, and prior art is thick.** Capacitated, time-dependent facility location is textbook. The ASU poster cited in triage already does sites + flexible hours, and the 81-US-city study (V10) already does access-area equity. Bratislava's manual and Vienna/Brno already run the operations. What remains is "count seats once per interval and re-solve when a host withdraws", which is a routine solver feature, not a product.
4. **Olomouc doesn't yet have a *daytime* indoor cooling list** (V12). Pitching an *evening reserve with procurement of seat-hours* leapfrogs a missing basic. A city official's honest answer is likely "first sign three daytime hosts and print a list". **[judgment]**
5. **Small market, small buyer.** About 12 tropical nights in about 4 episodes in 2026 (V3), so the tool runs about four times a year. Brno, the most advanced Czech city, will only have a heat plan from summer 2027 (V11). ICOK's "business potential" criterion gets little here. A Czech SaaS for ~4 activations/year/city is a hard sell; it's a consultancy deliverable or an open-source template. **[judgment]**
6. **Host rooms may not be cool, and the law already sets their bar.** Libraries and cultural buildings fall under 43/2025 Sb. (*kulturní zařízení* max 27 °C *t*g, V5). Many historic buildings have no cooling. Verifying "is this room actually cool tonight" needs indoor sensors that don't exist in the catalogue; the triage itself marks room readings as exercise inputs.
7. **The data demo is weaker than claimed.** The CITIQ feed needs heavy QC (V2). #03 microzone night population is a static aggregate, not tonight's at-home vulnerable count. Costs, staff, seats and indoor readings are all fixtures. The only real live input is outdoor air temperature, which now sits *below* the national HHWS in authority.
8. **AI Act / liability.** Once the published roster steers vulnerable people to a place, a wrong "open" is a safety incident. Human approval is in the design, which is good. Keeping it advisory is mandatory, which in turn makes the AI part thin.

### Honest pros I can't refute
- Problem is real and timely: 2026 had a verified 5-night run (26–30 Jun) and a 4-night run (3–6 Aug) of urban tropical nights (V3), and ČHMÚ now explicitly invites heat action plans (V4).
- The output is a decision (open / don't open / what is lost if host X withdraws), not a map. That is the right shape for this jury.
- The demo is cheap and authentic: a real replay window, a real QC failure (V2) and a real HHWS trigger format.
- It fits the OLC prize (AI + live sensors + heat) better than anything else in the batch, provided the QC gate is front and centre.

### Verdict: **KEEP-WITH-FIXES**
Fixes:
- (a) Put **uptake on the same frontier as supply**. Compare "open room X 19–23" against "outreach calls / home visits to the registered vulnerable list" and "daytime-only network + fans/cool packs", with an explicit uptake range (Barcelona's 7.7% as a sobering anchor).
- (b) Use the **ČHMÚ HHWS CAP** as the trigger and drop the "agent drafts the trigger".
- (c) Make the **CITIQ QC gate** (V2) the visible AI moment, shared with T7-1.
- (d) Start with a **daytime + evening** list, not night-only.

Change my mind if:
1. A host (VKOL, UPOL, Charita, a senior home) confirms it would extend hours on HHWS days *and* has measured indoor temperatures.
2. Local evidence shows evening demand (e.g. Charita/U3V survey results on whether seniors would travel in the evening).
3. The city's social department names a budget line for heat response.

**Convincing demo slice:** replay 26–30 Jun 2026. The raw feed shows a "125 °C" station, the gate rejects it and an honest network night-minimum is computed. An HHWS-style trigger fires and the solver proposes 3 hosts. Withdraw one and show lost seat-hours *and* the uptake band, so the jury sees "even with perfect allocation, expect N users".

---

## 2. T1-2 Shade on Warranty

### Strongest arguments against
1. **The failure is the spec, and a one-line spec fix beats a warranty.** The city's own standard shelter has a **glass roof** (V7), and the Envelopa order specifies a tempered-glass roof (V6). The cheapest, most decisive intervention is changing the concept's standard to an opaque or high-frit roof, plus orientation and tree rules. **[judgment]**
2. **Geometric shade is deterministic, so a "warranty" is overkill.** The primary endpoint (shaded fraction of the waiting footprint at service times) follows from as-built geometry and sun position. It can be checked at design approval (UMEP, any architecture tool, OUTFRONT/JCDecaux's existing shade analysis, V14) and confirmed at handover with a tape measure and a photo. "Replayable evidence" for a deterministic quantity is ceremony.
3. **The radiant-relief field test is statistically weak and contractually toxic.** Paired globe sensors at one treated and one control stop over a few summer days give tiny n. Confounding from cloud, wind and traffic is large, and the contractor controls none of it. Bidders will price that risk or not bid, and for a 219k CZK shelter (V6) an independent verification campaign may cost a sizeable fraction of the asset. Triage itself concedes radiant relief should probably never carry payment consequences, which leaves only the trivial geometric part. **[judgment]**
4. **Tiny local market.** About 130 shelters in the whole portfolio, maintenance about 1.5–2 M CZK/yr, and orders arriving one at a time (V6–V7). The ICOK "business potential" criterion fails locally. The scale-up story would need national or tree-planting contracts, which the concept doesn't model. **[judgment]**
5. **This is mostly procurement wording on top of a sun-position model.** Strip the warranty language and what remains is "shadow simulation at stop + clause template". The "invention" claim leans on the contract framing, which a jury of geoinformaticians will see through. **[judgment]**
6. **Waiting-footprint data doesn't exist.** #29/#30 Telraam counts are footfall, not people waiting, and there are no boarding counts per stop. "Hours when people actually wait" therefore falls back to the timetable, which is fine but much less than the pitch claims.
7. **Prior art triage under-weighted:** OUTFRONT/JCDecaux runs a vendor shade study of shelter roofs by stop orientation (V14), and Phoenix's Shade plan (cited in triage) already plans shade at transit sites. Search results also surfaced shelter design guides ([NACTO](https://nacto.org/publication/transit-street-design-guide/station-stop-elements/small-transit-shelter/), [Transport for NSW](https://www.transport.nsw.gov.au/system/files/media/documents/2025/bus-stop-urban-design-guideline.pdf)) that treat shade as a design goal; I didn't open them. A measurable shade clause seems uncommon, but shade-aware shelter *design* is ordinary practice. **[judgment]**

### Honest pros I can't refute
- **Verified local gap.** Olomouc's shelter concept has zero heat/shade criteria and standardises glass roofs (V7), and the city just bought one (V6). That's a sharp, local, documentable "so what".
- Sun-geometry modelling is genuine geoinformatics (UPOL KGI's home turf), is reproducible, and needs no personal data.
- The "insufficient evidence" output is an honest, good design pattern.
- Cheap and robust demo: real stop, real timetable, real order PDF.

### Verdict: **KEEP-WITH-FIXES (narrowed)**
Reframe as **"Shade Spec Check"**:
- (a) A design-stage comparator: the city's glass-roof standard vs. an opaque/fritted roof vs. a tree, measured by shaded waiting-footprint × service-hours. Apply it across **all ~130 shelters** to rank retrofits (roof swaps are cheap), not just the next tender.
- (b) A clause template with a *geometric* acceptance check at handover.
- (c) The radiant field trial demoted to an optional UPOL research protocol with no payment link.
- (d) Absorb T1-3's "exposed waiting minutes" metric.

Change my mind on keeping the warranty framing if:
1. KAM/ÚHA confirms an upcoming batch (≥10 shelters or a stop-tree programme) where a performance clause is actually being considered.
2. A procurement lawyer or the city's VZ office says a measured-shade clause is acceptable and wouldn't shrink the bidder pool.
3. Field data show glass-roof shelters are measurably *worse* than no shelter at service times (that would make the pitch much sharper).

**Convincing demo slice:** a citywide ranking of existing shelters by "unshaded waiting-minutes at service times" from geometry + GTFS. The Envelopa glass roof vs. a fritted roof shows the delta; a one-page clause and a handover checklist are exported.

---

## 3. T1-3 Heatwave Bus Dividend

### Strongest arguments against
1. **The data can't resolve a connection.** #31 Kam dojíždíme gives 2021–23 municipal, all-mode daily commuting totals (e.g. 303 or 385 commuters/day). There is no time-of-day OD and no mode split, and nothing per connection. Triage itself says don't assume hourly access. Every demand number at the one interchange is therefore a fixture, and the "flip threshold" is driven entirely by assumptions. The tool would be computing on invented demand. **[judgment, grounded in catalogue #31]**
2. **The exposure at stake is minutes.** A transfer wait at Tržnice is a few minutes at about 30–35 °C. The in-vehicle exposure is arguably larger, since DPMO has AC on only 10 buses and 18 trams (V13). A "staffed cool waiting room" for a short transfer is self-defeating: walking to and from it can exceed the wait. Triage's own demo ends by showing the room becoming infeasible as lateness rises. **[judgment]**
3. **The operational lever already exists.** IDSOK publishes conditional waits (line 377 at Tržnice plocha, per triage). Adding a heat-day hold is a dispatch rule, not a product.
4. **Fragmented buyers, no shared budget.** Regional lines are ordered by the region (KIDSOK) and city lines by DPMO/the city. Heat-day extra trips need fleet and crew slack precisely when everyone is stretched. No party has a "heatwave service budget" today. **[judgment]**
5. **It duplicates other kept concepts.** The mechanism (retime vs. capped hold vs. fallback, KIDSOK + DPMO) is **T5-2 Buy the Last Connection**. "Complete trip per Kč" is **T6-2 Bench, Bolt or Bus?**. The cool room is **T1-1**, and stop exposure is **T1-2**. Nothing unique is left.
6. **It comes from a single source idea (05-10)** with Wildness 3, while triage scored it Innovation 4. That looks generous. **[judgment]**

### Honest pros I can't refute
- Putting two operators' actions and a non-transport action on one cost/exposure frontier is genuinely uncommon.
- It uses the organiser-highlighted mobile data in a privacy-safe way (aggregate scenarios only).

### Verdict: **DROP (fold the parts)**
- Fold "heat-day variant" into **T5-2** as a scenario.
- Fold stop exposure into **T1-2**.
- Fold the interchange room as a host type into **T1-1**.
- The only standalone version I'd reconsider is **"AC fleet allocation on HHWS days"**: which lines get the 28 air-conditioned vehicles, weighted by in-vehicle exposure (V13). It's a concrete, DPMO-owned, daily decision.

Change my mind if:
1. Connection-level boardings or check-in data exist for one interchange.
2. A real indoor waiting space exists within ~2 min of a stop with ≥10-min scheduled transfers.
3. KIDSOK/DPMO state that a heat-day service budget is under discussion.

---

## 4. T4-1 Night Commons — comfort warranty tenants can verify

### Strongest arguments against
1. **The "warranty + remedy" already exists in Czech law for dorms.** Under 43/2025 Sb., accommodation facilities have a *t*g max of 28 °C, and exceeding it for more than 2 consecutive days triggers a duty to reduce heat load, "zejména pobytem v tepelně nezatíženém prostředí" (V5). That is the concept's flagship remedy ("offer a cooler room"), already mandated and enforceable via the regional hygiene station (KHS). What remains is measurement and custody. The invention claim mostly evaporates for dorms. Whether *koleje* count as *ubytovací zařízení* under §13(1) is likely but should be confirmed with KHS **[judgment]**. For municipal *flats* there's no statutory limit, but the concept's pilot is SKM/dorms.
2. **Wrong metric for the legal hook.** The decree uses **globe temperature *t*g**. Cheap air-temperature loggers in bedrooms don't produce compliance-grade evidence, so either buy proper instruments (cost up) or accept that the evidence can't be used where it would bite.
3. **Season mismatch.** Peak 2026 heat was 26–30 Jun and early August (V3). Term-time residents largely leave after exams, and from 30 Jun–1 Sep the dorms are sold as short-term summer accommodation, including to the public (V16). Before/after cohorts of the same tenants across summers are therefore hard to build, and comparison rooms change occupants weekly. **[judgment]**
4. **GDPR is heavier than the design admits.** Indoor temperature can be personal data because it reveals occupancy (V15, WP29). The landlord is a public university, so consent is presumptively not freely given (EDPB 05/2020). The design leans on an "independent steward", a role nobody currently holds or funds. Small floors and wings make k-anonymity fragile, and triage admits the controls "reduce disclosure risk, not guarantee anonymity".
5. **There is no local evidence that the problem is current.** Triage cites only *older* dorm-council minutes; "present-day incidence is unverified". The catalogue has **no indoor data at all**, so every number in the demo is synthetic. The geoinformatics and Region jurors will notice.
6. **Prior art is close, and triage applied a double standard.** Better Renting (tenant-led summer monitoring), Heat Seek (tenant accountability), Switchee/HomeLINK (landlord workflows), London/Newham retrofit monitoring and Energiesprong in-use warranties all exist. Triage sent the sister concept **Dry Lease** to APPLY-DIRECTLY ("run a consented pilot with existing tools") on essentially the same logic; the same verdict should apply here. Czech adjacent work: Agentura Koniklec's **#KlimaNaDoma** screening of housing climate resilience ([koniklec.cz](https://koniklec.cz/orientacni-screeningove-hodnoceni-klimaticke-odolnosti-a-adaptivni-kapacity-bydleni/)). That is not sensor-lending as far as I could verify, so it's adjacent only.
7. **Who signs?** SKM must agree to a remedy that is self-incriminating evidence before a hygiene authority. The rational landlord response is to decline the pilot. **[judgment]**
8. **The AI part is thin.** An assistant fetching outdoor weather for a fixed test isn't the value, and the design forbids it from touching indoor data (correctly).

### Honest pros I can't refute
- The data-custody design (local reduction, deletion, fixed cohorts, abstain) is careful and would impress privacy-minded jurors.
- Indoor night heat is a real gap. EnCLOD's tropical-night tools are outdoor-only.
- V5 gives a *legal* reason for a buyer to care, so the reframing below has more teeth than the original.

### Verdict: **DROP as a standalone pitch → MERGE into T1-1**
Use the indoor-evidence layer as T1-1's **demand signal and remedy route**:
- Rooms or flats that exceed the threshold feed "who can't cool at home tonight".
- The statutory "stay in a thermally unburdened environment" duty (V5) is exactly what a Night Shift Reserve seat provides.

That merge gives T1-1 a legal driver and a demand estimate, and gives T4-1 a buyer-friendly remedy that already exists.

Change my mind if:
1. SKM or the dorm council confirms current overheating complaints and agrees to a summer cohort.
2. KHS confirms that 43/2025 applies to koleje and that it has handled overheating complaints, which would show demand for evidence.
3. The city's housing department wants it for municipal flats (no statutory limit there, so a voluntary standard would be genuinely new).

---

## 5. Merge recommendations

| Proposal | Rationale |
|---|---|
| **T4-1 → T1-1** ("Night Shift Reserve + indoor evidence") | Indoor exceedance becomes the demand signal. The 43/2025 §3(3) duty becomes the legal reason to buy reserve seats. One heat-night story instead of two thin ones. |
| **T1-3 → split into T5-2 / T1-2 / T1-1** | Every component already lives elsewhere (connection buying, stop exposure, cool room). |
| **T7-1 evidence gate → shared by T1-1 (and T1-2 field data)** | V2 shows the raw CITIQ feed is unusable without QC. The gate is the visible AI moment for the OLC prize; build it once. |
| **T1-2 ↔ T6-3 / T7-2 methodology** (not a merge) | All three use "pre-registered test + abstain + pay for the observation that flips a decision". Share one protocol component so the team doesn't build three. |

## 6. Summary of verdicts

| ID | Verdict | One-line reason |
|---|---|---|
| T1-1 Night Shift Reserve | **KEEP-WITH-FIXES** | Real problem and right decision shape, but it optimises supply where uptake is the bottleneck (7.7% Barcelona use). Needs an uptake band, the HHWS trigger, the QC gate and a daytime list first. |
| T1-2 Shade on Warranty | **KEEP-WITH-FIXES (narrowed)** | Verified gap (glass-roof standard, zero heat criteria), but the warranty/radiant test is overkill. Pivot to a citywide shade-spec ranking + geometric clause. |
| T1-3 Heatwave Bus Dividend | **DROP (fold)** | No connection-level demand data, minute-scale exposure, and it duplicates T5-2/T1-1/T1-2. Only "AC-fleet allocation on HHWS days" would be worth reopening. |
| T4-1 Night Commons | **DROP standalone → merge into T1-1** | 43/2025 Sb. already mandates the dorm limit + cooler-space remedy. Air loggers ≠ *t*g, dorm season mismatch, GDPR consent imbalance, and no local indoor data. |
