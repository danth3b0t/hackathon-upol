# L1 · B5 · PROSECUTOR — FN Olomouc access, last connections, rural clinics, respite

21 November 2026 · Critique loop 1 · Concepts T5-1, T5-2, T5-3, T5-4 (source: [triage/T5.md](../triage/T5.md); source ideas 04-09, 05-03, 06-06, 07-02, 08-05, 09-06, 10-06, 01-06, 02-08, 09-12, 03-08, 07-05, 07-10).

Role: refute. Each section gives the case against, the pros I could not knock down, a verdict and the conditions that would change it. **Verified** means I fetched or parsed the source today; **Judgment** is my opinion. All downloads are in `modernization-research/downloads/B5-prosecutor/`. Nothing downloaded was executed. The only scripts in that folder are my own parsing scripts (`inspect_fnol*.py`, `gtfs_fn.py`).

---

## 0. Evidence gathered today (shared across concepts)

| # | What | Finding (verified unless marked) | File |
|---|---|---|---|
| E1 | **FNOL gate workbook (#26)**, 174.7 MB XLSX, downloaded from the catalogue Drive link | Sheets: `Legenda k datům`, `Nefunkčnost závor`, `Vjezdy vše upravené` (784,003 rows), `Výjezdy vše upravené` (752,063 rows). The legend says the data covers **1 Nov 2023 – 9 Jun 2024** (222 distinct days), and P5 was out of service. There are 15-minute fields and day parts. `Typ_vozidla` takes 13 classes: Anonym 531,284 (ticketed short-term), Zaměstnanec 175,529, Stavba 31,332, Servis 11,176, Služební 10,794, Převoz 4,510, Zdr_firma 4,440, **MHD 3,859**, Zásobování 3,608, Soused 2,685, Organizace 2,250, **Pacient 1,718** ("where dialysis or transplant"), Nájemce 818. **The 13-digit card/ticket number (`Číslo`) is kept unchanged**: 1,412 distinct employee cards and 24 "Pacient" cards. A barrier-failure sheet lists periods when the barriers stood open. | `fnol_gates.xlsx`, `inspect_fnol*.py` |
| E2 | FNOL employee timing (car drivers only) | Employee **entries** from the street peak at 05h (20,257), **06h (49,914)**, 07h (18,107), 17h (9,317) and 18h (9,607). Employee **exits** peak at 14h (22,848), **15h (32,053)**, 18h (13,063) and 19h (6,574). Employee exits at 21–23h total **811 across 222 days** (≈3.7/day). Car visitors (Anonym) enter mostly 07–10h, peaking at 08h (63,358). **11.6 %** of ticketed entries (55,338 of 476,064) come at 16:00 or later. | same |
| E3 | **DPMO GTFS** (feed 15 Oct – 12 Dec 2026) | Stops Fakultní nemocnice / Lékařská fakulta / Hněvotínská / Pionýrská are served from **04:24 to 23:43** by trams 4 and X1/X6 and buses 21/26, and from **00:41 to 03:42** by night lines 50/52. **Line 42, the only line inside the campus, runs on weekdays only, first 06:43, last 15:53, 21 departures. It does not run on Saturdays or Sundays.** In 2023/24 the gate log also shows MHD vehicles entering only between 06h and 15h. | `dpmo_gtfs/`, `gtfs_fn.py` |
| E4 | FNOL closure notice | From 30 Sep 2026 to about mid-2027, Za Nemocnicí (between Psychiatry and Obstetrics/Gynaecology) is closed to cars. It stays open to pedestrians, buses and IZS (emergency services). [fnol.cz](https://www.fnol.cz/aktuality/uzavirka-komunikace-v-ulici-za-nemocnici-pro-automobilovou-dopravu-1) | — |
| E5 | **CITIQ live feed** `verejny-prehled-teploty` (fetched ~02:57 CET) | Of the 10 meteo stations, **5 report 200 cm air temperature = 125.0 °C**: Fischerova, Tržnice (last seen 24 Jul 2026), Nádraží, Nám. Republiky and Fugnerova. Many report RH = 100.0 %, and Trnkova reports 7.1 %. Only about 4 give plausible 2 m readings (Smetanovy sady, Flora, U Letadla, Trnkova). UPOL reads 13.8 °C against ≈7 °C elsewhere, which is suspicious. **No station is on the FNOL campus.** The nearest, Flora, is ≈0.5 km east of the Hněvotínská gates (Judgment: computed from coordinates). | `citiq_latest.json` |
| E6 | Olomoucko social-services plan 2026–28 | ORP Olomouc has **5 respite services (§44) with 107 staff (2023)** and **423 respite users (2023)**. Residential respite costs **49,371 CZK per bed-month**. Staff costs are **77.2 %** of all service costs. Capacity refusals are reported **by form, not by service type**: residential 1,567, ambulatory 257 and field 363 in 2023 (Tabulka 11). Weaknesses named: "nedostatek personálních kapacit… nedostatečná kapacita odlehčovacích služeb". **5 of 36 responding municipalities asked for "Senior taxi"**, and none asked for a rotating clinic. | `plan_ss_olomoucka_2026_2028.pdf`, `plan.txt` |
| E7 | IDSOK line 364 (Uničov – Štěpánov – Olomouc), valid 14 Dec 2025 – 12 Dec 2026 | ≈101 distinct trip numbers across both directions and all day types, run by two operators. The first Uničov departure is 04:35. The inbound first reaches Olomouc hl.n. at 05:18, and inbound trips run until about 22:3x. | `idsok_364.pdf/.txt` |
| E8 | ČPZP list "Oblasti se sníženou dostupností VPL 2026" | **ORP Šternberk** is the only area listed in Olomoucký kraj. Uničov and Olomouc are not listed. | `cpzp_vpl_2026.pdf` |
| E9 | Law (via e-Sbírka and an MZ methodology) | §11(5) of zákon 372/2011: care is given in the facility and at places named in the provider's licence (*oprávnění*). An MZ methodology says a new place of provision needs an application to change the licence; notifying is not enough. §36 of zákon 48/1997: insurers pay **for medically indicated transport** to and from the provider when the patient's health prevents normal travel. [e-Sbírka 372/2011](https://e-sbirka.gov.cz/sb/2011/372?odkazId=41486095) · [MZ methodology](https://mzd.gov.cz/wp-content/uploads/2021/12/Metodicke-stanovisko-k-postupu-spravnich-organu-v-rizeni-o-zmene-opravneni-k-poskytovani-zdravotnich-sluzeb-dle-pravni-upravy-ucinne-od-1.1.-2022.pdf) · [e-Sbírka 48/1997](https://e-sbirka.gov.cz/sb/1997/48?odkazId=27891507&predmetneDatum=1998-04-30&zalozka=text) · [VZP FAQ](https://www.vzp.cz/o-nas/nejcasteji-resite/otazka/mam-narok-na-proplaceni-dopravy-k-lekari) | — |
| E10 | Prior art the triage missed | **[Mobilitätsgarantie NRW](https://www.mobil.nrw/fahren/mobigarantie.html)**: after a ≥20 min departure delay or a cancellation, a taxi is reimbursed up to €30 (05–20h) or €60 (20–05h). **[RMV 10-Minuten-Garantie](https://www.dadina.de/fileadmin/user_upload/RMV-10-Minuten-Garantie_Broschuere.pdf)**: taxi up to €25 for departures from 21h. **[Královéhradecký kraj mobile-ambulance pilot](https://www.khk.cz/aktuality/dostupna-zdravotni-pece-v-odlehlych-castech-regionu-kraj-pracuje-na-pilotnim-projektu-mobilnich-ambulanci)**, announced to start in 2026. **[Zlín IDS annex "Garance návazností ŽD"](https://smlouvy.gov.cz/smlouva/soubor/11464823/P4_k_IDS%20ZK_P%C5%99%C3%ADl%2010%20Garance%20n%C3%A1vaznost%C3%AD%20%C5%BDD.pdf)**: guaranteed connections written into a Czech transport contract. **[MSK social-services catalogue](https://sluzby.msk.cz/kss/rozsirene-hledani)**: filters respite services and shows capacity. FNOL has **no single online booking system**; each clinic books on its own, many by phone ([fnol.cz "Chci se objednat"](https://www.fnol.cz/?type=order)). | — |

---

## T5-1 · Can You Still Reach the Clinic?

### Charges (against)
1. **The flagship scenario cannot be shown with real data.** The gate log ends on 9 Jun 2024 (E1), but the Za Nemocnicí closure starts on 30 Sep 2026 (E4). The log has not captured gate behaviour under the closure, or since the Hněvotínská 1 gate was rebuilt. "Reproduce the documented car restriction" therefore means a scenario on a stale baseline, not a replay. The pitch must not imply before/after evidence.
2. **The heat angle is aimed at the wrong hours.** Car visitors arrive mostly 07–10h (E2), but heat stress peaks in the afternoon. The live sensor network is unreliable: half the 2 m stations read 125 °C today, and none is on campus (E5). *Judgment:* "minutes in the sun" fits the OLC prize, but it is the weakest link. In a November demo it is pure scenario. T1-2 (Shade on Warranty) already covers shade at waiting points.
3. **The most vulnerable group already has a funded door-to-door option.** Patients whose condition prevents normal travel get insurer-paid medical transport (E9, §36). The residual target, people limited but not eligible plus carers and visitors, is real but smaller. It has to be named explicitly, otherwise a clinician on the jury will say "they come by sanitka" (Judgment).
4. **The appointment-shifting lever has nothing to plug into.** FNOL has no central booking system (E10), so "shift optional windows" means persuading dozens of clinic schedulers who book by phone. Whoever buys an estates scenario tool (estates/facilities) does not control appointment grids. Two buyers, and neither obviously has the budget (Judgment).
5. **"So what" against a competent walk-through.** For one pavilion and two approaches, an estates officer with the FNOL accessibility sheets and the line 42 timetable may reach the same recommendation without software. The triage itself asked this question, and nothing so far rules it out.
6. **Privacy hygiene of #26.** Card numbers persist unchanged: 1,412 employee cards and 24 dialysis/transplant patient cards (E1). That is pseudonymous personal data, and the "Pacient" class is health-adjacent. Any product needs aggregate-only outputs, small-cell suppression and an FNOL data-protection sign-off. The hackathon slice is fine if it shows hourly aggregates only.
7. **The prior art is crowded.** HIRTA, MLaaS4H, IQ Navigace at Thomayer (all in the triage) cover most of it. The triage also missed crowdsourced step-free maps and OTP wheelchair routing. The novelty claimed, *joint* capacity + door-level step-free + exposure under a mode-specific closure, is a combination of known parts (Judgment).

### Pros I can't refute
- **There is a concrete, verifiable gap.** Line 42, the only step-free leg inside the campus (a search summary of [fnol.cz/where-to-find-us](https://www.fnol.cz/where-to-find-us) describes it as mainly for immobile patients; I did not open the page myself), **runs weekdays 06:43–15:53 only, with no weekend service** (E3). In 2023/24, 11.6 % of ticketed car entries came at 16:00 or later (E2: a proxy for visitor timing, not transit demand). Afternoon clinics, visiting hours and weekends lose the interior leg. Today's public data shows this; it is not a mock.
- The data is real and open (GTFS, the closure notice, the accessibility sheets, and #26 for vehicle pressure), and the decision maker is identifiable (FNOL operations with DPMO).
- Excellent fit with the jury: geoinformatics (network + uncertainty), City (DPMO) and Region (FNOL is a regional hospital). The safeguards are mature: no patient data, no booking automation.

### Convincing demo slice (on merit)
Use one pavilion served by line 42, two access profiles and the real GTFS. Show which outpatient or visiting windows lose the step-free interior leg after 15:53 and at weekends. Compare three fixes: extend line 42 by N trips (priced in vehicle-hours as a labelled assumption), a staffed escort at the Pionýrská / Fakultní nemocnice stop, and moving optional afternoon slots. Overlay the real 2023/24 hourly gate-pressure profile, labelled as vehicles, not patients. Heat stays an optional toggle with the live-data QA visible: the "5/10 stations rejected: 125 °C" banner is itself a good demo moment for the OLC prize.

### Verdict: **KEEP-WITH-FIXES**
Fixes: (a) lead with the line 42 service-hours gap and the closure, and demote heat to a secondary scenario; (b) name the residual population not covered by §36 transport; (c) say the gate log is pre-closure and stale; (d) merge with T6-2 (see §5).
**Would change to DROP if:** FNOL confirms that afternoon/weekend outpatient and visitor volumes at line 42-dependent pavilions are negligible; or FNOL already runs an escort/porter service for those hours. **Would upgrade to KEEP if:** an FNOL or DPMO contact confirms that extending line 42 (or an alternative) is a live decision in 2026–27.

---

## T5-2 · Buy the Last Connection

### Charges (against)
1. **There is no FNOL "last connection" gap in the data.** Employee car traffic shows FNOL shift changes at about 06h, 14–15h and 18–19h (E2). Exits between 21h and 23h average about 3.7 per day. At those hours the hospital stops have trams and buses from 04:24 to 23:43, plus night lines 50/52 (E3). For city residents the "last connection" problem barely exists at the hours FNOL staff actually leave. *Caveat:* the log only sees car drivers, so transit-dependent staff could keep different hours. But the concept has no evidence that they do, and the triage itself asked "is there a material, repeatable gap?" **Answer from the data: not in the city.**
2. **The regional variant is also weak on the corridor checked.** Line 364 reaches Olomouc hl.n. from 05:18 and runs inbound until about 22:3x, with ≈101 trip numbers (E7). Any real gap would be on thin corridors, and nobody has identified one. There is **no open delay archive** (the triage admits it), so "who gets stranded" is synthetic in every scenario.
3. **The prior art is closer than the triage admits.** **Mobilitätsgarantie NRW** and **RMV 10-Minuten-Garantie** (E10) are exactly this "pre-priced fallback ride after a failed connection", run across whole networks with caps by hour. Add Rheinbahn, IDSOK capped holds and central dispatch, the Zlín IDS "Garance návazností" contract annex, and CITYA (already a regional partner) for shift shuttles. What is left, "a cost-split table between FNOL, UPOL and KIDSOK", is **procurement wording on top of a timetable replay** (Judgment).
4. **Buyer and liability.** KIDSOK orders regional services and the city orders DPMO. FNOL/UPOL co-funding a transit guarantee crosses public-procurement and state-aid lines, and no counterparty has said it wants this (Judgment). The source idea already lists cross-operator liability as its biggest risk.
5. **Triage scores were already the weakest in the batch** (Innovation 3/5). With charge 1 the problem statement itself falls.

### Pros I can't refute
- The demo is clean and deterministic: inject a delay and show the tipping point between holding and a rescue ride.
- "Report infeasible corridors instead of silently dropping passengers" is a good principle, and charging through-riders for the delay a hold causes is a sound one.
- Early shifts (05–06h arrivals, E2) from thin regional corridors *might* be a real first-connection problem. Nobody has shown it yet.

### Verdict: **DROP** (as a standalone concept)
Salvage: fold the "first connection for 06:00 shifts from thin regional corridors" scenario and the hold-vs-rescue costing into **T3-3 The Missing Shift**, which already models commuter disruption → care coverage and has a stronger output metric (qualified service-hours restored).
**Would change my mind if:** (1) FNOL HR or a union supplies aggregate shift-end bands showing material staff leaving after the last regional departure on named corridors; or (2) a KIDSOK delay log shows repeated missed transfers at hl.n. on early or late runs; or (3) KIDSOK says it is drafting a NRW-style guarantee and wants a costing.

---

## T5-3 · Same-Day Return Clinic

### Charges (against)
1. **The binding constraint is legal and workforce, not timetable.** A rotating clinic in a village room is a new place of provision: it needs a change to the provider's licence (E9) and has to meet the minimum equipment rules (vyhláška 92/2012). It probably also needs an insurer contract that covers the site (Judgment: insurer contracting not verified). Optimising day, site and hour on top of that is the easy part. The source ideas say so themselves ("Provider capacity, licensing and reimbursement, not optimisation").
2. **The demo corridor is not where the documented shortage is.** The only ORP in the region listed by ČPZP as short of GPs in 2026 is **Šternberk** (E8). The proposed Uničov–Štěpánov–Olomouc corridor is not listed, and line 364 is dense, with ≈101 trip numbers (E7). Removing one return bus there will barely change anything, so the "stress test" would show a non-result (Judgment).
3. **Demand signals point elsewhere.** In the city's 2024 survey, 5 of 36 municipalities asked for **Senior taxi**; nobody asked for travelling clinics (E6). The cheap answer may be transport to the fixed site, which is what T6-2 and T5-1 cost.
4. **Prior art keeps growing.** Add the **Královéhradecký kraj mobile-ambulance pilot** (2026, E10) to Blesk Ordinace, AGAPE/IPOP, Turkish/Virginia periodic routing and TravelTime/ArcGIS location-allocation. "Transit-feasible return + coverage floor + equal staff-hours" is a constraint set inside a known model class, not a new product (Judgment).
5. **The data is weaker than the 4/5 score.** #24 has no accessibility layers (index), #25 stops at 2022, and the provider register does not encode appointments. Staff blocks, room availability and attendance would all be mocked.

### Pros I can't refute
- Non-clinical sessions (social advice, prevention events run by insurers, municipal advisory days) avoid most of charge 1. The region and municipal associations own the network decisions.
- Timetables in both directions are real, open and parseable (E7), so the demo is reliable.
- "Compare against the distance-only rotation at equal staff-hours, and if the same rota wins, admit the optimisation added nothing" is honest and testable. A geoinformatics jury will like it.

### Convincing demo slice (on merit)
Use ORP Šternberk villages (the documented shortage), their real IDSOK legs and one *non-clinical* advisory block. Compare: fixed site in Šternberk plus a Senior-taxi-style feeder, against a rotating session. Show where the return trip, not distance, flips the choice. If it never flips, say so.

### Verdict: **KEEP-WITH-FIXES (weak — closer to DROP)**
Fixes: retarget to ORP Šternberk; restrict to non-clinical or provider-confirmed sessions; add "feeder transport to a fixed site" as a mandatory comparator; merge with T5-4's protected-capacity metric (see §5).
**Would change to DROP if:** on the Šternberk corridors, timetable-feasible returns never change the best rota compared with distance-only, or no provider or municipality will name a session to schedule. **Would upgrade if:** a provider (e.g. a GP practice or a social-advice NGO) confirms it would run sessions at two village sites and wants the day/hour chosen.

---

## T5-4 · Respite Exchange — Buy the Next Useful Shift

### Charges (against)
1. **None of the deciding inputs exists in the open, and they are special-category data.** Current offers, qualifications and unmet requests are provider/KISSoS records about dependent people and their families (GDPR Art. 9 health/dependency data). The triage itself says "the inputs that decide the outcome are not open; mock them". So the whole demo would be synthetic.
2. **Even the size of the problem can't be read from public data.** The city plan reports capacity refusals by *form* (residential 1,567 in 2023), not by service type, and people apply to several homes at once (E6; the double-counting is my judgment). Unmet respite demand specifically is not quantified.
3. **Staff are the binding constraint, and the concept can't change that.** Personnel costs are 77.2 % of service costs, and the plan names staff shortage alongside insufficient respite capacity (E6). Only 5 respite services with 107 staff serve ORP Olomouc. The source idea admits "an exchange cannot create workers". "Buy one staffed block" is what the region's annual action plan and network process already decide (DERS KISSoS, action plan 2027; triage).
4. **The transport leg, the only part with real data, is mostly irrelevant.** Respite users are largely dependent people: 352 users at care-allowance degree IV across residential-type services in 2023 (E6). They rarely make a bus round trip alone. Families drive, providers transport, or field respite comes to the home (Judgment, consistent with the service forms). "Reject the nearest slot because the return bus fails" is a construct.
5. **Regulatory exposure.** A public-authority tool that matches people to care services comes close to EU AI Act Annex III 5(a) (eligibility for and access to essential public services, high-risk from Dec 2027 per the brief), even if it claims to "not automate eligibility" (Judgment). On top of that come the GDPR DPIA and provider data-sharing agreements.
6. **The prior art covers both halves.** Capacity catalogues exist (MSK catalogue, MPSV register, E10), Fraser Health BookABreak handles availability and booking, Vysočina keeps a shared waitlist, IRESOFT CYGNUS covers provider records and shifts, and KISSoS covers commissioning. What is left is a counterfactual commissioning calculation, which needs exactly the data you can't get.

### Pros I can't refute
- The pain is real and documented: respite capacity is named as a weakness, and a new residential respite service (SPOLU Olomouc, 10 persons per year, 2026–28) is planned (E6). There is an identifiable commissioner (region and city).
- The metric ("additional reachable, compatible, funded hours; protect higher-support capacity") is good commissioning hygiene and could be reused.

### Verdict: **DROP**
Keep the protected-capacity and "usable hours, not empty slots" metric as a module for T5-3 or T3-3.
**Would change my mind if:** (1) two respite providers and the city share anonymised refused-request logs by type, reason and time band; and (2) those logs show travel or timing, not staffing, blocking a material share; or (3) the region asks for a counterfactual tool for the 2027–28 network update.

---

## 5. Merges

| Merge | Why |
|---|---|
| **T5-1 + T6-2 (Bench, Bolt or Bus?)** | Same engine: an audited stop-to-door graph, a round trip on one timetable clock, access profiles and a costed bundle of fixes. T6-2's own demo is "one real stop-to-clinic corridor". FNOL is the natural first buyer, and line 42's service hours are the shared hook. Two teams building the same graph waste effort. |
| **T5-1 heat ⟶ T1-2 (Shade on Warranty)** | Shade at waiting points is T1-2's core. T5-1 should consume T1-2's shade evidence rather than duplicate it. |
| **T5-2 ⟶ T3-3 (The Missing Shift)** | Both are about commuter disruption to shift coverage. T3-3 has the better output metric. Move T5-2's hold-vs-rescue costing and the early-shift corridor scenario there. |
| **T5-4 ⟶ T5-3 (module only)** | Both are "service capacity × timetable round trip × staff budget". T5-4 alone has no open inputs; its protected-capacity rule makes T5-3's coverage floor fairer. |

## 6. Summary

| Concept | Verdict | Killer finding | Flip condition |
|---|---|---|---|
| T5-1 | KEEP-WITH-FIXES | Gate log is pre-closure (2023/24); 5 of 10 CITIQ stations read 125 °C; §36 transport covers the most limited patients. **But** line 42 runs weekdays 06:43–15:53 only, a real gap. | FNOL confirms afternoon/weekend volumes are negligible, or an escort service already exists. |
| T5-2 | DROP (fold into T3-3) | FNOL shift ends are 14–15h and 18–19h, when trams run 04:24–23:43; Mobilitätsgarantie NRW and RMV already productise the guarantee. | Aggregate shift-end or delay logs show a material regional gap. |
| T5-3 | KEEP-WITH-FIXES (weak) | Licence per place of provision; demo corridor is dense and not the ČPZP shortage area (Šternberk is); municipalities asked for Senior taxi. | Return-trip feasibility never flips the rota on the Šternberk corridors → DROP. |
| T5-4 | DROP (keep the metric) | All deciding inputs are closed and special-category; staff are binding; respite users rarely travel by bus. | Providers share anonymised refusal logs showing travel/timing blocks. |
