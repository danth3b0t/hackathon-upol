# L1 critique, batch B3: Prosecutor (refute)

21 Nov 2026 · Concepts: **T2-2 Sun Pays the Headway**, **T2-3 Trade One Lecture Hour**, **T7-3 Here But Not Counted**.
Inputs: `triage/T2.md`, `triage/T7.md`, source ideas 01-04, 02-04, 03-03, 04-03, 06-04, 08-04, 09-04, 02-12, 05-08, 01-11, `00-trends-brief.md`, `hackathon-upol-data-index.md`.
Downloads and my own scripts are in `modernization-research/downloads/B3-prosecutor/`: DPMO annual report 2024, DPMO GTFS (feed from 15 Oct 2026), STAG timetable JSON pulls, KMOL annual report 2024, `terminus_slots.py`. Nothing downloaded was executed. **[V]** = I verified it this session from the cited source. **[J]** = my judgement. **[S]** = a search-engine summary I could not open myself.

---

## Facts verified this session (they change the picture)

| # | Fact | Source |
|---|---|---|
| F1 | DPMO will charge e-buses **overnight at the Dolní Hejčínská depot** and **during the day with OppCharge at the Farmak, Tabulový vrch and Fibichova termini**. A charge of about 10 minutes gives about 30 km. The infrastructure scope explicitly includes "nové trafostanice, **energetický řídicí systém**". The first vehicles and the infrastructure are due in mid-2028. [V] | [DPMO 16 Jul 2026](https://www.dpmo.cz/informace-pro-cestujici/aktuality/?id=913) |
| F2 | Charging tender 717210-2026 covers 4 sites and is estimated at CZK 206.5m excl. VAT. Award criteria: price 80 %, warranty on the charging technology 20 %. Bids closed **31 Oct 2026**. Works run 4 Jan 2027–30 Jun 2028 and are IROP-funded. [V] | [Tender mirror](https://www.hellotender.eu/cs/verejne-zakazky/vystavba-dobijecich-stanic-pro-bezemisni-vozidla-m-717210-2026) |
| F3 | When sharing uses the distribution grid (community / active customer), **the consumption point still pays the regulated per-MWh component**. Sharing only displaces the commodity part of the price. Allocation uses a **static key**, with iteration only for smaller groups. A consumption point can take from at most 5 sources. [V] | [ERÚ](https://eru.gov.cz/sdileni-elektriny-energeticka-spolecenstvi) |
| F4 | City and its companies use **about 58,000 MWh a year**. The foreseen community PV is **about 2,700 MWh a year**, so PV ≈ 4.7 % of member demand. Both are council-floor estimates ("tuším"). [V, approximate] | [ZMO 2 Sep 2025 minutes](https://olomouc.eu/administrace/repository/gallery/articles/29_/29645/015-zmo-20250902-zapis.pdf) |
| F5 | DPMO trams alone used **5,512 MWh in 2024** (5,685 in 2023), at an average of 5.01 CZK/kWh. [V] | [DPMO VZ 2024](https://www.dpmo.cz/doc/vyrocni-zprava-2024.pdf), p. 16 |
| F6 | My GTFS replay for Wed 25 Nov 2026 (service IDs active that day): **68 bus trips end at Farmak** (lines 15/17/20) and **88 at Tabulový vrch** (16/19/21). Between 06:00 and 18:00, at least one bus arrives at one of the two in **45 of 48 quarter-hours**. **No bus trip currently ends at Fibichova** (tram terminus in this feed). [V; an arrival is not a charge] | `downloads/B3-prosecutor/terminus_slots.py` |
| F7 | **UPOL's IS/STAG REST API is public**. `getRozvrhByKatedra` returns every timetable event with building, room, room capacity, planned and actual enrolment (`obsazeni`), weekday and real start/end time. No student identities are returned; teacher names are. [V] | e.g. `stagservices.upol.cz/ws/services/rest2/rozvrhy/getRozvrhByKatedra?katedra=KGI&rok=2025&semestr=ZS&outputFormat=JSON` |
| F8 | I pulled ZS 2025 for 12 departments (4,357 events; the main building is "LP"). **Start times are already staggered across several grids**: 08:00 (537 events, Σenrolled 4,387 Mon–Fri), 08:30 (305 / 1,843), 08:45 (108 / 1,251), 09:00 (624 / 2,438), 09:45 (208 / 3,017), and so on. [V for this subset] | `downloads/B3-prosecutor/stag/` |
| F9 | Nijmegen "Slim Roosteren" (2018): HAN moved from 08:45 to 09:00 and Radboud from 08:45 to 08:30. Load in the busiest quarter-hour fell **22 % on trains and 10 % on the campus shuttle**, and overcrowding ended. It took about 2 years of stakeholder work and needed no bespoke software. [V] | [Rijkswaterstaat](https://www.rijkswaterstaat.nl/zakelijk/zakendoen-met-rijkswaterstaat/werkwijzen/werkwijze-in-gww/nederland-bereikbaar-hinderaanpak/toolbox/slim-roosteren-nijmeegse-campus) |
| F10 | The city **already used MV geolocation data** to estimate **12–15k people living in Olomouc without registration**. It responded with a **CZK 10,000 registration bonus** (Aug–Dec 2025): almost 2,700 people registered, and the city counts about CZK 21k per resident from RUD for 2026. It also requires permanent residence for tenants of city flats. [V] | [ZMO minutes](https://olomouc.eu/administrace/repository/gallery/articles/29_/29645/015-zmo-20250902-zapis.pdf), [Rozhlas](https://olomouc.rozhlas.cz/v-olomouci-se-zvysil-diky-motivacnimu-bonusu-radnice-pocet-zajemcu-o-trvaly-9586972) |
| F11 | UPOL's Zbrojnice library already runs a **24/7 night study room** (ISIC entry). [V] | [Knihovna UP](https://www.knihovna.upol.cz/pobocky/zbrojnice/) |
| F12 | KMOL 2024: 13,732 registered readers, 169,712 physical visits, 651 per day. It earned CZK 427,822 for regional-function services and CZK 1.39m in registration and penalty fees. The report says branch attendance is "not very efficient" and readers prefer the central building. The region budgets CZK 15.94m in 2026 for regional library functions (methodological support for 470 municipal libraries). [V] | [KMOL VZ 2024](https://kmol.cz/wp-content/uploads/2025/05/vyrocni-zprava-kmol-2024.pdf), [olkraj](https://www.olkraj.cz/sport-kultura-a-pamatkova-pece-kultura-v-olomouckem-kraji/regionalni-funkce-knihoven) |

---

## T2-2 · Sun Pays the Headway: price a solar-backed bus duty

### Case against

1. **The flexibility being priced is close to worthless, because the pool has no surplus to place.**
   - PV is about 4.7 % of member demand (F4). Trams alone use about twice the whole foreseen PV output (F5), and run all day.
   - Once the static key points surplus at always-on daytime loads such as tram substations, depot, offices and pumps, almost every shared kWh is absorbed whatever the e-buses do [J].
   - Retiming a bus charge only adds matched kWh in intervals where surplus would otherwise be exported *and* the charger is the only member able to absorb it. On these numbers that is rare: summer weekend middays, which is also when bus service is thinnest [J].
   - The triage's own kill condition was "drop if feasible windows leave no meaningful match". This is it, before any solver is written.
2. **The bus charging load is already spread across the day.** Buses arrive at the two OppCharge termini in 45 of 48 daytime quarter-hours (F6). A rule like "charge at arrival k instead of k+1" moves load by one quarter-hour inside a load that is already near-continuous [J]. And layover length, not solar, decides when a charge can happen.
3. **Each shared kWh is worth little.** The regulated per-MWh distribution component is paid anyway (F3). The gain is commodity price minus foregone export revenue, applied to the few extra kWh from point 1. The headline "bill delta per scheduled service-hour" will be small [J]. Battery-wear and operating costs from extra high-power partial charges can easily cancel it.
4. **The buyer has already bought.**
   - DPMO's infrastructure scope already includes an energy management system (F1). Bids closed 31 Oct 2026, scored 80 % on price (F2).
   - The community's allocation design is already contracted out (the Asitis-Leon feasibility study, per [DPMO blog](https://www.dpmo.cz/blog/detail/?id=217)).
   - Czech vendors already sell sharing-key optimisation (Ensim, EnerCA, COEN; see the T2 ready-made table).
   - No one has an open budget line for "a planning layer above the EMS and EDC" [J]. A configuration request to the EMS supplier would do the same job.
5. **There is no data to show it works.** No e-bus exists until mid-2028. The duty is synthetic (GTFS has no block IDs). The PV is a PVGIS profile disaggregated to quarter-hours. Loads are scaled from 2020–22 annual totals (#15, and UPOL buildings are not community members). Charger EANs do not exist yet. **Every number in the demo is a fixture, so the result tells nobody anything** [J]. Seven source ideas converged here, which shows the frame was attractive, not that the value exists.
6. **Prior art the triage under-weighted.** Joint e-bus charging and PV scheduling is a mature research topic:
   - [TR-E 2024, charging with PV and storage](https://www.sciencedirect.com/science/article/pii/S1366554524001637)
   - [Applied Energy 2025, fleet charging at PV-storage-charging stations](https://www.sciencedirect.com/science/article/pii/S0306261925004441)
   - [TR-D 2021, power matching and seasonality](https://www.sciencedirect.com/science/article/pii/S1361920921003540)

   Swapping on-site PV for a "virtual" EDC-allocated profile is the same optimisation plus an accounting step. The claimed delta (separating physical flows, matched kWh and bill delta) is good bookkeeping, not invention.
7. **Jury "so what".**
   - ICOK (business potential): who pays, how much, for a saving of what size? See points 3–4.
   - City smart-city: DPMO already has an EMS in the tender.
   - Geoinformatics: there is nothing spatial beyond three termini.
   - It also misses both OLC special-prize lanes (live sensor AI and heat island).
8. **Fibichova is a loose end.** The press release names it as an OppCharge terminus, but no bus trip ends there today (F6). Lines will be re-planned before 2028, so today's GTFS is a weak basis for 2028 duties [J].

### Honest pros I can't refute
- It is timely and local. The energy community exists, with DPMO as a co-founder. The e-bus and charger contracts are real and public. The region's 24 Nov 2026 "Smart řešení pro obce" meeting has energy sharing on the agenda.
- The 15-minute matching rule is real and widely misunderstood. A ledger showing "equal annual totals ≠ matched kWh" is genuinely educational for members.
- The GTFS replay is real and reproducible (F6). A negative result ("retiming adds ≈ nothing; spend the effort on the key") would itself be useful to the community.

### Convincing demo slice (if anyone insists)
Use real GTFS arrivals at Farmak and Tabulový vrch, a PVGIS profile for one named school roof, and a stated community load proxy that includes the tram traction scale (F5). Compute matched kWh for "charge at every arrival" against the "best retime" plan for a summer Saturday and a November weekday. Pre-register the threshold that would justify the tool. Show it is or is not crossed.

### Verdict: **DROP** (as a pitch; at most keep a 30-minute negative-result calculation for the energy-community discussion)
I would change my mind if:
1. The community's feasibility study or interval data shows **recurring unabsorbed surplus** in intervals where an e-bus charge is genuinely discretionary.
2. DPMO confirms its EMS **cannot** take an external price or surplus signal and wants one specified before commissioning.
3. A real-GTFS replay shows that retiming moves a material share of charger energy into otherwise exported intervals. The threshold must be fixed in advance.

---

## T2-3 · Trade One Lecture Hour: timetable flexibility with a transit and comfort floor

### Case against

1. **The pattern is already proven, and it needed no software.** Nijmegen moved two institutions' start times by 15 minutes and cut busiest-quarter-hour load by 22 % on trains and 10 % on buses (F9). Rennes, the NS–education agreements of 2020 ([NS](https://nieuws.ns.nl/ov-sector-maakt-afspraken-met-onderwijsinstellingen-over-spreiding/)) and a [Linköping school-start study](https://trid.trb.org/View/887796) cover the rest. The triage's own test was "if a fixed stagger performs as well, adopt the Rennes pattern and drop the software". Nijmegen is evidence that a fixed stagger is exactly what works.
2. **UPOL already staggers.** The real STAG data (F8) shows starts spread across 08:00, 08:30, 08:45, 09:00, 09:45 and later on parallel time grids. Moving "two seminars" is noise next to that existing spread [J]. The only lever with enough mass is a block-grid change, which is a governance decision and not an optimisation output.
3. **The problem in Olomouc has not been shown.**
   - I found no current, citable evidence that a DPMO link to campus is overloaded at a lecture-driven peak. A search summary points to a 2021 city parking analysis naming tram line 7 between 07:00 and 08:00, crowded by "students and pupils" [S; the PDF would not open for me].
   - If school pupils drive that peak, UPOL is the wrong lever.
   - Many UPOL students walk or cycle from dorms and the centre; Envelopa measures exactly those modes [J].
   - Without a named overloaded departure, the "joint counterfactual" optimises a fixture.
4. **The comfort and energy part is unsupported and should go.**
   - No indoor temperature or room-level data exists in the catalogue. Outdoor CITIQ temperature cannot set a room-heat ceiling, as the triage itself says.
   - Teaching runs 22 Sep–19 Dec and 9 Feb–10 May (Envelopa page), so overheating overlaps only a few weeks.
   - The "PV overlap ranking" inherits every T2-2 weakness, and solar-rich hours are already teaching hours.
   - These elements add claims the team cannot back.
5. **There is no buyer for software.**
   - Timetables are built faculty by faculty and department by department (`owner: RKGI` in STAG, i.e. department scheduler).
   - City-ordered MHD planning sits with DPMO and the city.
   - Nijmegen's spend was a one-off analysis and two years of negotiation. ICOK will ask what is sold more than once [J].
6. **Equity risk.** Moving starts shifts cost to carers, working students and regional commuters, as the source idea already flags. Aggregate enrolment cannot show who bears it.

### Honest pros I can't refute
- **The data is better than the triage thought.** The public STAG API (F7) gives real per-event start time, building, room capacity and enrolment, with no personal student data. Envelopa/EnCLOD/Telraam counts show the arrival shape, and GTFS gives departures. A fully real-data demo of "enrolled starts per quarter-hour per building vs. departures arriving within N minutes" is feasible today.
- It suits the UPOL geoinformatics jury and the city's PUMMO work, and stands apart from past winners.
- Nijmegen gives a credible, quantified benefit story, which most hackathon pitches lack.

### Convincing demo slice
1. For the LP building (PřF), plot enrolled start-time demand from STAG (ZS 2025), the Envelopa/Telraam arrival curve, and DPMO arrivals at the nearest stops.
2. Show the busiest quarter-hour, then test one **grid-level** shift (e.g. 08:00 → 08:15 for one faculty), not two seminars. Report the change in peak arrivals and the worst-off transfer from one real IDSOK arrival.
3. Show nothing about energy or comfort.

### Verdict: **KEEP-WITH-FIXES**: remove energy and comfort, reframe as "Slim roosteren for Olomouc", grid-level only. **DROP if fix 1 fails.**
I would upgrade or drop on these conditions:
1. **DPMO or KAM names an overloaded campus-linked departure** (or a passenger count shows one). Without it, DROP.
2. STAG plus counts show that a material share of the peak is UPOL-driven rather than pupil-driven.
3. A plain fixed 15-minute stagger performs measurably worse than the constrained search. If not, ship the analysis as a one-off study, not a tool.

---

## T7-3 · Here But Not Counted: a service budget that follows actual use

### Case against

1. **The city has already made this decision, with a different instrument.** Olomouc used the MV geolocation data to estimate 12–15k unregistered present residents. It then paid people to **register** (≈2,700 did) and made residence compulsory for city-flat tenants (F10). The council frames the gap as RUD income, not as voluntary cost-sharing with the region or UPOL. A negotiation sheet competes with a policy that pays about CZK 21k per head per year [J]. Nobody at the city asked for it.
2. **The example service is already solved, and each library has its own funder.**
   - UPOL runs a 24/7 night study room (F11), which removes the "study-seat shift" case for students.
   - The region founds and funds VKOL, and already pays for regional library functions (CZK 15.94m in 2026; KMOL earns CZK 0.43m from them, F12).
   - The city funds KMOL.
   - There is no single facility whose cost three partners must split [J]. KMOL's stated management problem is underused city-district branches, a problem of residents' use and not of non-resident presence (F12).
3. **Mobile data is the wrong measuring tool.**
   - #31 is **municipality-level, hourly, from four 28-day windows in 2021–23**: one number per hour for all of Olomouc. It says nothing about who uses a given library or seat.
   - It predates the 2025 registration wave (F10), so the gap it measures has since shrunk.
   - Libraries already know their reader mix from registration records and counters (13,732 readers, 651 visits a day, F12), and readers' residence is presumably in those records [J].
   - The triage itself concedes the mobile layer can only be a "sensitivity range". Then the decision rests on library counts the team doesn't have, plus fictional cost inputs.
4. **The money is too small to justify the negotiation.** One extra opening block costs a fraction of one staff FTE [J]. Transaction costs between three public bodies exceed it, and a "reversible voluntary pilot" with no binding mechanism has no owner.
5. **Prior art and existing mechanisms.**
   - Dane County library reimbursement, Cambridge–Harvard/MIT and Boston-style PILOT agreements (triage) cover the formula.
   - In Czechia, regional library functions (F12) and IDSOK transit financing (region and city ordering integrated services) are existing cost-sharing channels [J on IDSOK detail].
   - "Use-weighted cost share with sensitivity" is a spreadsheet method, not an invention.
6. **Jury "so what".**
   - The city informatics member knows the registration campaign. Pitching "budget follows presence" without mentioning it looks uninformed; mentioning it shows the city already acted.
   - ICOK sees no product.
   - The organiser's interest in mobile-operator data is better served by concepts where municipal-level OD actually *decides* something, e.g. T1-3's corridor demand bounds.
7. **Legal and ethics (minor).** Using aggregate data is fine. Any move toward "estimate each institution's liability from SIM counts" would be both statistically and politically toxic; the triage already bans it.

### Honest pros I can't refute
- The underlying gap is real and politically salient. The city's own documents cite 12–15k present-but-unregistered people.
- It fits the organiser's mobile-data theme and the KGI Vodafone study. The "no-mobile baseline" and "show when the choice flips" framing is good decision-support hygiene, which the geoinformatics jury values.
- It is cheap to demo.

### Convincing demo slice
There isn't one that uses real data at the decision level. Every decisive input (user mix, marginal cost, partner willingness) is fictional. The nearest honest slice is a #31 term-vs-summer hourly presence curve for Olomouc beside KMOL's published visit totals, labelled "context, not allocation".

### Verdict: **DROP**
I would change my mind if:
1. A **named shared service** exists with heavy joint use, no existing funding channel, and a partner willing to negotiate (e.g. a city facility used mainly by UPOL students).
2. Facility-level independent counts or anonymous user-mix data are obtainable for it.
3. The city asks for a **post-campaign** estimate of the remaining gap. That would be a different concept (campaign evaluation), not this one.

---

## Merge recommendations
- **Do not merge T2-2 with T2-3.** Their shared "campus flexibility for DPMO" frame would multiply unknowns. Strip the energy and PV module from T2-3 instead; it is T2-2's weakest part transplanted.
- **T7-3 → absorbed, not standalone.** Its useful pieces fold into concepts where the data decides something: the term/holiday presence sensitivity and the "no-mobile baseline" toggle go to T2-3 (term vs exam vs holiday demand) and to T1-3 / T3-3 (corridor demand bounds from #31).
- **T2-2's leftover value** (the 96-slot "matched ≠ annual" ledger) is an explainer for the Energetické společenství Olomouc members, already covered by the vendors in the T2 ready-made table. It is not a pipeline concept.

## Scorecard (prosecutor view)
| Concept | Verdict | Main reason |
|---|---|---|
| T2-2 | **DROP** | No surplus for the flexibility to place (PV ≈ 4.7 % of member demand; trams alone ≈ 2× PV output). Bus charging already covers 45/48 daytime quarter-hours. EMS already in the tender. Every number is a fixture. |
| T2-3 | **KEEP-WITH-FIXES** | Real public STAG enrolment data plus counts plus GTFS make an honest demo possible. But remove energy and comfort, work at grid level, and drop it unless an overloaded departure is named; Nijmegen shows a plain stagger works. |
| T7-3 | **DROP** | The city already acted on the same mobile-data finding through the registration bonus. The example service already exists 24/7 and each library has its own funder. Municipality-level 2021–23 data can't allocate any facility's costs. |
