# L1 · B2 · Prosecutor: arguments for dropping each concept

*21 Nov 2026 · Concepts T2-1, T3-1, T3-2, T3-3 · Role: argue for dropping each one, then list the honest pros I couldn't refute.*

**How to read this.** "Verified" means I fetched or queried the source today. Downloads are in `modernization-research/downloads/B2-prosecutor/`. Nothing there was executed. "Judgment" marks my opinion. "Reported" means a secondary source I didn't open in full.

## Evidence I checked myself

| Claim in triage | Check | Result |
| --- | --- | --- |
| CITIQ weather API can support rain or storm logic (#04/#08) | `GET /portal/api/v2/view/meteorological-data-olomouc/` → `citiq_meteo_view.json` | **17 devices, no precipitation channel.** Measurements: soil temp at 80 cm, 200 cm temp and humidity, pressure, wind direction and speed. Triage was right that #04/#08 is "not a rainfall feed". It also means **no live-sensor (OLC prize) hook exists for any water concept**. |
| ČHMÚ 10-min precipitation exists for Olomouc | `opendata.chmi.cz/.../10min/precipitation/2024/` + `meta1.csv` | Verified. Station `0-203-0-11742` **Olomouc-Holice** has `SRA10M-202409.csv`. It is **one gauge for the whole city**, and convective pluvial storms are sub-km scale. |
| ČHMÚ Nové Sady 2024 hourly file | `H_0-203-1-367000_HQ_2024.json` | Verified. September maximum is **493 cm at 2024-09-17T02:00Z** and **315 m³/s at 03:00Z**. The city report says 492 cm / 317 m³/s at 04:00 local. These are observations, with no delivery timestamps. |
| City report quotes forecast vintages | Full text of [souhrnná zpráva](https://www.olomouc.eu/administrace/repository/gallery/articles/29_/29715/souhrnn-zprava-o-povodni-zari-2024.cs.pdf) | Verified. On 13 Sep at 09:30, ČHMÚ forecast **358 m³/s, 501 cm on Sun 15 Sep**. On 15 Sep at 02:45 it forecast **279 m³/s, 480 cm on Tue evening**. The observed crest was early Tuesday. The report also states this was the **"first truly significant flood that left no significant material damage in Olomouc as a whole"** and calls it a **10-year flood**. 1997 reached 647 cm. |
| Brownfield footprint at Holice (#19) | `Brownfieldy/FeatureServer/0` query → `brownfieldy.json` | Verified. **19 polygons in total.** FID 1 lies in k.ú. Holice u Olomouce: 3.5 ha, private (its Nazev field reads "Sladovny Prostějov"). |
| #22 school-catering layer usable for kitchens | `zařízení_školního_stravování/FeatureServer/11` → `skolni_stravovani.json` | Verified. 798 regional records, **120 in Olomouc** (114 distinct addresses, so there are duplicates). Of those, **98 are "výdejna" (serving only, no cooking)**, 21 are "jídelna" and 1 is "vývařovna". There is a `ZAR_KAPACITA` field. It is a registry capacity (diners), not emergency meal output. Nothing in the layer says which kitchen supplies which výdejna. |
| Regional timetables for T3-3 | [IDSOK bus page](https://www.idsok.cz/jizdni-rad/bus/) + search | **No official IDSOK GTFS.** Timetables are per-line PDFs and closures are HTML pages. National CIS JŘ data is JDF/NeTEx ([doc](https://portal.cisjr.cz/pub/netex/CISJR_NeTEx.pdf)). An unofficial GTFS exists at data.jr.ggu.cz, but it didn't render for me. DPMO GTFS covers only city legs. |
| City has a defensible drainage baseline (T2-1's own kill condition) | [Koncepce vodního hospodářství](https://www.olomouc.eu/o-meste/uzemni-planovani/koncepce-metodiky/kvh) | The page says the 2016 update **"did not recompute the mathematical models"; it only documented network changes to end-2015**. A Generel kanalizace and a Studie odtokových poměrů (incl. "riziková území při extrémních přívalových srážkách") exist as PDFs. The models themselves aren't public. |

---

## T2-1 Sponge Swap: buy peak reduction at the bottleneck

### Case against
1. **Prior art the triage missed covers the "auction + bundle + pay for performance" core.**
   - **Bids ranked by benefit per cost:** Cincinnati's [Shepherd Creek reverse auction](https://archive.epa.gov/epa/sciencematters/epa-science-matters-newsletter-volume-2-number-1.html) (EPA, 2007–08) took sealed homeowner bids for rain gardens and barrels and ranked them by environmental benefit per cost.
   - **Bundling across private parcels:** Philadelphia's [Greened Acre Retrofit Program](https://water.phila.gov/wp-content/uploads/files/smip-garp-1114.pdf) pays aggregators who bundle retrofits across private parcels (≥10 acres recommended).
   - **Payment tied to outcomes:** Prince George's County [Clean Water Partnership](https://thecleanwaterpartnership.com/about-the-project/) ties a P3 to outcomes.
   - **Coordinated distributed storage:** Amsterdam's [RESILIO](https://resilio.amsterdam/en/faq/) already runs networked smart blue-green roofs. A DSS operated by Waternet empties them before forecast storms. This is distributed storage managed against the network, not just counted.
   - With DC DOEE, DC Water's EIB, Somerset and SWMMLIDopt also in the picture, what's left is "rank bundles against a downstream peak constraint". That's a standard SWMM/LID optimisation objective. *Judgment: the delta is an objective function, not an invention.*
2. **The verification promise has failed in the closest real trial.** The Shepherd Creek follow-up is titled ["Minimal responses of water quality and stream biota to partial retrofit stormwater management"](https://pubmed.ncbi.nlm.nih.gov/24465468/). Distributed retrofits were hard to detect downstream. The "bundle-level field test" depends on a downstream gauge that Olomouc doesn't publish, rainfall from one station, and a sewer model last computed before 2016.
3. **The baseline doesn't exist in usable form** (verified above). The city's sewer model isn't open or current. CITIQ has no rain sensor. Drain connections, infiltration and contamination are "synthetic fixtures" in the demo. So every hydraulic result in the pitch would be invented. *Judgment:* a geoinformatics jury member focused on uncertainty will spot a three-node toy model with synthetic drains immediately.
4. **It aims at the wrong flood mechanism for Olomouc's recent pain.** In 2024 the city's problems were groundwater rising through the sewer in Slavonínská ulice and the Chomoutov pump overwhelmed by sewage plus stormwater during **high river stage** (city report). Upstream sponge offers don't help when the soil is saturated and the outfall is backed up. The concept admits that saturation kills its benefit.
5. **Buyer and legal friction (judgment):**
   - The city owns the sewer and Moravská vodárenská operates it (reported, city 2024 yearbook as summarised by search; not opened).
   - The city's existing lever is the [stormwater discharge charge (§20(6) zák. 274/2001)](https://e-sbirka.gov.cz/sb/2001/274?odkazId=39547427). Households and roads are exempt from it, so the owners most likely to offer roofs and yards have no fee to avoid.
   - Paying private owners for "a service" is either a subsidy (as in Brno and Bratislava, cited by triage) or public procurement under ZZVZ. A "clearing protocol" for many micro-sellers isn't a procurement category that a Czech city can use off the shelf.
6. **So-what test:** the payment rule matters only once the city has (a) a named bottleneck node, (b) a budget line bigger than its current subsidies and (c) more bidders than sites. None of these is evidenced. The brownfield-lease part (10-07) overlaps **T4-2 Brownfield Option Lab**, which already includes "no-build flood retention" as an option.

### Pros I can't refute
- The city's SECAP admits the retained/infiltrated area indicator is unknown, so the problem is real and acknowledged.
- The ČHMÚ Olomouc-Holice 10-min series and ČÚZK DMR5G are real and open. A real hyetograph replay is possible.
- "A cheap bundle loses when peaks synchronise downstream" is a clear and visual teaching point that fits the geoinformatics jury.
- The Studie odtokových poměrů already names pluvial risk areas, which gives a non-arbitrary place to start.

### Verdict: **DROP as a standalone pitch** (fold the routing check into T4-2's no-build option)
I'd change my mind if:
1. Moravská vodárenská or the city can share one node's flow record or the generel model for a single catchment named in the riziková území analysis.
2. A named pending decision exists, e.g. a 2027 blue-green subsidy round or a capex line, where ranking bundles by peak changes who gets funded.
3. The pitch is reframed honestly as "prior-art auction + downstream-constraint check", with RESILIO/Shepherd Creek cited, rather than as a new market.

**Demo slice if kept:** a real ČHMÚ Holice 10-min storm (e.g. Sep 2024 or a summer convective event) on one real riziková území catchment, two real roofs from #14/#22, and no infiltration. Show the cheap bundle versus a timing-aware bundle at one node, and print "no award: baseline unknown" when the drain link is unverified.

---

## T3-1 Morava Rewind: score the decision, not the flood map

### Case against
1. **Nine ideas merged into one is a warning sign.** All ten ideation agents converged on "72-hour flood tabletop + offline pack". *Judgment:* the obvious idea gets the fewest invention points, and 9/10 teams at a flood-region hackathon think of it.
2. **The headline replay case has little contrast.** By the city's own verified report, 2024 in Olomouc was a ~Q10 event (493 cm versus 647 cm in 1997) that left **no significant material damage citywide** thanks to the completed flood defences. Replaying a success with one partly flooded district (Chomoutov) gives little room for a "better rule" to show up. Any rule that acted at all looks fine.
3. **n = 1, and hindsight leaks in.** Scoring two trigger rules on one event tells you nothing about which rule is better. The open record has **forecast publication times only** (verified: 13 Sep 09:30, 15 Sep 02:45). It has no receipt or decision logs, and triage concedes HZS logs probably can't be exported. Without receipt times, "only what was known at the time" becomes "what was published at the time". That's a weaker and already-known claim.
4. **It's crowded with incumbents.**
   - [PRACTIS/POSIM](https://tsoft.cz/simulacni-ucebna-utb/) for exercise control and flood simulation.
   - The regional Síť Krize with GINA, GIS and crisis logs.
   - [POVODEŇ 2026](https://hzscr.gov.cz/olomoucky-kraj/povoden-zaplavila-tri-obce-unikatni-cviceni-s-neziskovymi-organizacemi), run with UPOL and NGOs on 19 Nov 2026, two days before this hackathon.
   - The June 2026 blackout exercise, plus AMICE and DRIVER+ for bulletin replay and trials.
   - HZS owns exercise design. A city odbor ochrany buying a separate scoring tool next to the regional stack is *(judgment)* an unlikely purchase, and the jury's Region member will know it.
5. **The AI layer is a liability, not a feature.**
   - The "read-only evidence assistant" queries a CITIQ series that, as verified, contains no river, rain or flood signal.
   - In a real event, an LLM that drafts handoffs in a crisis cell moves towards AI Act Annex III emergency-response uses. In a drill it's fine, but it adds disclaimers rather than value.
6. **Its unique metric is subjective.** "Completeness of the offline handoff" and "unresolved tasks with an owner" are scored on authored injects with synthetic staffing. That makes it a checklist audit, not data analysis.

### Pros I can't refute
- It uses the best verified data in the batch: an hourly gauge, quoted forecast vintages, a detailed day-by-day report, the Q20 footprint and open OSM.
- **The forecast vintages are actually interesting.** The 13 Sep forecast was 501 cm on Sunday; the 15 Sep forecast was 480 cm on Tuesday evening; the observed crest was 493 cm early Tuesday. That error in timing and peak is exactly the decision-under-uncertainty material a UPOL geoinformatics juror values.
- The report contains concrete, non-hypothetical injects better than Chomoutov:
  - the **Litovel well field lost power** (1 of 7 sources supplying Olomouc);
  - **Centrum Ostrůvek children's home lost power**, and the city lent a generator;
  - **Neředín airport became the regional humanitarian air hub** for Jeseník.
- It has a clear owner (city odbor ochrany / HZS OLK) and an annual exercise cycle, so recurring use is plausible.

### Verdict: **KEEP-WITH-FIXES** (narrowly)
Fixes:
- (a) Score rules across **several events or scenarios**: 1997, 2006, 2024 and the Q20 planning footprint. Report a rule as better only if it's better across them.
- (b) Make the hook **"forecast vintage → trigger lead time and regret"**, using the published vintages as the only time-stamped evidence. Drop "receipt" language.
- (c) Use the real 2024 injects (water source, care-home power, airport hub) instead of invented staffing.
- (d) Remove the LLM from the critical path. Keep at most a provenance and timestamp checker over ČHMÚ/HPPS.

I'd move to DROP if:
1. HZS/PRACTIS already score inject timeliness the same way.
2. The multi-event replay shows both rules giving identical decisions in every case, so the metric doesn't discriminate.

**Demo slice:** the 2024 Nové Sady hydrograph with three forecast vintages overlaid. Two trigger rules each produce a timeline of "inspect / stage / stand down". Then inject the Litovel outage and the Ostrůvek power loss and show which service gaps open. Print one watermarked handoff card.

---

## T3-2 Canteen Island: count meals that can actually reach people

### Case against
1. **This is a statutory duty with an existing plan.** Under [vyhláška 328/2001 Sb.](https://www.zakonyprolidi.cz/cs/2001-328) (příloha 1, část C), the regional **plán nouzového přežití obyvatelstva** must cover nouzové zásobování potravinami a pitnou vodou, nouzové ubytování, humanitarian aid and the split of responsibility. HZS kraje maintains it. *Judgment:* it very likely already lists catering facilities and capacities, though non-publicly. The pitch would rebuild a planning annex that HZS owns. The triage's open question ("is there a non-public equivalent?") is answered: yes, by law there is a plan, though I couldn't verify its contents.
2. **Most "kitchens" don't cook (verified).** Of 120 school-catering records in Olomouc, **98 are výdejny**, which only serve food brought from elsewhere, and only 22 cook. The open data has no link from a výdejna to its supplying kitchen. The `ZAR_KAPACITA` totals are registry diner counts, with duplicate records, not emergency meal output. Every real capacity number (water, power, staff, food-safety sign-off) has to come from operators. The model would be a solver running on a synthetic capability sheet.
3. **The so-what is weak for Olomouc.** In 2024 Olomouc needed no mass feeding. The water-source outage was covered by six other sources (city report). Czech mass feeding in disasters typically uses Army, Red Cross or NGO field kitchens and caterers through ARGIS/KRIZKOM *(judgment, consistent with triage's ready-made table)*. School kitchens have hygiene constraints (KHS, HACCP) and are run by ~69 city- and 23 region-founded schools (verified `ORG_ZRIZ_TYP`). That's many separate legal entities to sign standby agreements with.
4. **There is international prior art.** Fukuoka's school-lunch centre (triage) and the Connecticut school-food-authority guide cover the operating model. Published relief-pickup solvers cover the optimisation. What remains is "capacitated flow with binding constraint shown", which is textbook.
5. **The buyer is unclear.** The city odbor ochrany, HZS (which owns the plan), the Region (founder of 23 schools) and UPOL SKM each own a piece. None owns the whole.

### Pros I can't refute
- **The výdejna/vývařovna split is a real and data-backed insight.** "Four out of five school canteens can't cook" is a crisp, verifiable headline. It shows the hidden dependency (a výdejna fails when its kitchen or the delivery van fails) that a pin map hides.
- The regional layer is open, has coordinates and a capacity field, and covers the whole region. It also allows a cross-municipality version (Olomouc as hub, as in 2024).
- The blackout exercise brief explicitly lists backup feeding, so the topic is on the city's agenda.
- It fits the EU Preparedness Union's 72-hour framing and has a clean, safe demo with no personal data.

### Verdict: **KEEP-WITH-FIXES only as a module of T3-1 (or T1-1), not standalone**
Fixes:
- (a) Recast it as a **capability dependency check** for the plán nouzového přežití: kitchen → výdejna → pickup point → zone, with water and power as failure injects. Pitch it as feeding HZS's plan, not replacing it.
- (b) Lead with the verified 98/22 split.
- (c) Ask one operator (SKM UPOL or one city school) for a single real capability line.

I'd change my mind (to standalone KEEP) if:
1. HZS confirms the plan's feeding annex holds only nameplate capacity and no dependency or failure logic.
2. An operator validates meal-mode rates for one kitchen.

**Demo slice:** the 120 Olomouc points split into cook and serve-only. Draw synthetic supply links for three výdejny. Kill water at one vývařovna and watch three serving points go dark. Show meals short by zone and shift, then the printed manifest.

---

## T3-3 The Missing Shift: commuter disruption to care coverage

### Case against
1. **The core input doesn't exist, and the proxy is ruled out.** The concept needs skills by shift and coarse origin bands from providers. Nothing public has this. The only open mobility data is #31 Kam dojíždíme, which triage itself forbids as a staff proxy. It's also municipality-level, from 2021–23, and relations under ~7 people are reportedly suppressed ([reported](https://www.brandysboleslav.cz/aktuality/lavka-varianty/podklady/dokument-2ebec8ecd8/)). And Olomouc is one municipality, so there's no intra-city OD at all.
2. **Regional transit data is poor (verified).** IDSOK has no official GTFS, only per-line PDFs. The "real inbound connection with a city transfer" needs JDF/NeTEx parsing or an unofficial GTFS feed. That's feasible, but it's plumbing with no payoff unless (3) holds.
3. **The causal premise is unproven (judgment).** A single cancelled bus connection is rarely what leaves a qualified shift uncovered. Care staff often drive, and the usual causes are sickness, snow or flooded roads, and childcare when schools close. Nothing in the evidence shows transit cancellation as a binding failure mode in Olomouc. The "correlated loss" story needs a real incident to be credible.
4. **Mandatory planning already covers it.**
   - Social-service [quality standard 14 (vyhl. 505/2006)](https://www.mpsv.cz/cms/documents/bb107dde-073a-0a05-ebbb-0b4ce7dec84d/skss_final_web.pdf) requires every registered provider to have written emergency procedures.
   - MPSV methodologies already prescribe substitutability plans and fallback to core activities for [day centres](https://www.mpsv.cz/cms/documents/931df5f9-30ae-592a-9f06-bf22e51cc282/Metodick%C3%BD%2Bpostup_DENN%C3%8D%2BSTACION%C3%81%C5%98.pdf) and personal assistance.
   - Hospitals' [traumatologický plán](https://mzd.gov.cz/traumatologicke-plany-poskytovatel-jednodenni-a-luzkove-pece/) (372/2011, vyhl. 101/2012) covers staff call-in.
   - Planly and OrdiPlan handle rosters, and US CMS/ASPR TRACIE guidance covers home-health emergency staffing.
   - What remains is "cross-provider" lending. That's mostly a legal and HR problem (employer of record, qualifications, liability), not a data problem.
5. **GDPR and the AI Act.** Even coarse origin bands from small providers (a few staff per role per shift) are personal data with re-identification risk, which means a DPIA, the employer's legal basis and works-council sensitivity. If the tool ever allocates tasks to workers, it touches AI Act Annex III(4) (employment, task allocation). For a hackathon pitch to the Region, that's an awkward conversation.
6. **It overlaps across the pipeline.** T5-2 "Buy the Last Connection" already models shift workers stranded by first/last connections at FNOL/UPOL. T5-4 already models qualified-shift supply for respite. T3-3 is T5-2 with a disruption inject.

### Pros I can't refute
- **There's money.** MPSV runs a [2026 extraordinary subsidy, area C](https://mpsv.gov.cz/vyhlaseni-mimoradneho-dotacniho-rizeni-pro-socialni-sluzby-pro-rok-2026-oblast-c-mimoradne-situace-podle-104-odst-3-pism-c-zakona-o-socialnich-sluzbach-) for social-service costs in emergencies (natural disasters, etc.).
- The Region's 2026 action plan names staffing as a constraint.
- The metric ("qualified service-hours uncovered, not commuters delayed") is the right one and is genuinely under-measured.
- IDSOK closure notices are free-text HTML. Parsing them into a structured disruption with an LLM is a legitimate, bounded AI use.
- The 2024 report shows a real care-site continuity incident: the Ostrůvek children's home lost power.

### Verdict: **DROP as standalone; merge into T5-2 as its "disruption mode"**
I'd change my mind if:
1. One provider (e.g. a Region-founded social-care organisation) supplies aggregate shift, skill and commute-mode counts.
2. A documented Olomouc incident shows transit disruption, not sickness or roads, causing uncovered care shifts.
3. Legal confirmation that cross-provider staff lending is feasible under current employment rules.

**Demo slice (inside T5-2):** parse one real IDSOK closure notice into a structured cut. Apply it to a CIS JŘ/JDF connection feeding a DPMO transfer. Show uncovered qualified hours for two fictional providers under three fallbacks, flagged "synthetic staffing".

---

## Merge recommendations

1. **One "continuity ledger" engine, not three or four apps.** T3-1, T3-2, T3-3 and cross-pipeline **T1-1 Night Shift Reserve** all compute the same thing: demand zones × capacity providers × link or site failures → unserved demand plus a printed handoff. Build one engine with pluggable resource types (assistance seats, meals, qualified staff-hours) and pitch one hazard story. My pick is the flood replay with real 2024 injects. Keep T3-2 as the meals module.
2. **T3-3 → T5-2** ("Buy the Last Connection"), as a disruption stress case. Its staffing-qualification logic also overlaps **T5-4**.
3. **T2-1's brownfield-lease part (10-07) → T4-2** "Brownfield Option Lab", whose no-build retention option needs exactly this downstream-routing check. The roof/yard auction part should be dropped or kept as a cited reference to Shepherd Creek, GARP and RESILIO.

## Cross-cutting warning
No B2 concept has a **live-sensor AI hook** that the open data supports. CITIQ has no rain, river or flood channel (verified). Teams chasing the OLC prize shouldn't attach it to a water concept.
