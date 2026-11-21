# How others solve roadworks coordination between authorities – global research

Researched 21 Nov 2026 for the Olomouc closure-coordination idea. Builds on
[road-works-actors-olomouc.md](road-works-actors-olomouc.md) and [closure-stats-olomouc-2023-2026.md](closure-stats-olomouc-2023-2026.md).
**Proofed** by an independent Opus 5.5 review: 92 claims checked, 11 corrected below. See **Proofing** at the end.

## The problem has a name

Abroad this is called **street works / right-of-way coordination**. Many owners (road authorities, utilities, transit,
rail) need to occupy the same street, and different authorities issue the permits, one application at a time. The
mature solutions combine some of these four things. Software alone was never enough:

1. **A duty** – an obligation to tell others early and to coordinate.
2. **One shared record** of planned and live works.
3. **A venue with authority** – a coordinator or coordination office.
4. **An incentive** – a fee or a reputation cost for disruptive timing. Not everyone uses one: Hamburg explicitly
   doesn't use bonus–malus rules.

## Pattern A – national legal duty + permit scheme + one digital service (England)

- **The duty.** The New Roads and Street Works Act 1991 (s.59 for authorities, s.60 for undertakers) sets a duty to
  co-ordinate and co-operate. The Traffic Management Act 2004 (Part 3, s.32–39) lets highway authorities run **permit
  schemes**.
- **Advance notice.** Promoters share forward-planning information early. Major works need a **Provisional Advance
  Authorisation at least 3 months ahead**. If the final application differs, the promoter must explain why. The
  guidance recommends asking clashing promoters to collaborate before refusing.
  [Co-ordination code, 7th ed., Mar 2026](https://assets.publishing.service.gov.uk/media/64357897cc9980000cb89367/co-ordination-code-of-practice-2023.pdf),
  [permit guidance, Mar 2026](https://assets.publishing.service.gov.uk/media/69414a1b29501ea90654a4ef/permit-schemes-statutory-guidance-2025.pdf)
- **Street Manager.** A national digital service of the Department for Transport that every authority and promoter
  must use. Development cost about £10 m. The final impact assessment (Dec 2019) puts the best-estimate benefit at
  **about £4.9 m a year** (range £2.5–7.4 m), almost all of it congestion savings. The estimate rests on an illustrative
  assumption that work days fall by 0.1 %. The data is free for app developers.
  [impact assessment](https://assets.publishing.service.gov.uk/media/5ffb6a29e90e0763a0c45da0/street-manager-impact-assessment.pdf)
- **Standard permit conditions.** National texts with codes NCT01a–NCT13; "no other type or wording … can be developed
  locally". A permit becomes a structured record – a light form of "rules as code".
  [conditions guidance](https://assets.publishing.service.gov.uk/media/6a998f663b22fb169dc191ca/dft-highway-authority-permit-scheme-conditions.pdf)
- **Commercial layer: Causeway One Network** (acquired 2023). Clash detection and alerting. It also marketed a
  **Traffic Simulator** for roadworks and diversions. Vendor claims, unaudited: "almost every highway authority in the
  UK" (95 %+ in 2020) and 200+ road agencies including US state DOTs.
  [causeway.com](https://www.causeway.com/infrastructure/road-management)

## Pattern B – a coordination office + a shared map

| City | Set-up | Evidence |
|---|---|---|
| **Chicago** | Project Coordination Office (since 2012), run by a contractor (Collins Engineers), with the **dotMaps** map. Members upload plans, PCO staff find conflicts, and the parties sign an MoU on the order of works | $10 m saved in 2012 (city). At least **$18.1 m in 2016**, confirmed by the city Inspector General (audit, **Jan 2018**), which also found contractors could bypass coordination via permits. **$153 m since 2012** (city estimate, Apr 2019). [chicago.gov](https://www.chicago.gov/city/en/depts/mayor/press_room/press_releases/2019/april/DataToolConstruction.html), [OIG audit](https://igchicago.org/wp-content/uploads/2023/08/CDOT-Public-Way-Audit.pdf) |
| **New York** | NYC DOT's OCMC reviews street-construction permits and holds coordination meetings before street openings; **NYCStreets** handles permits online; permit data is open | [NYC DOT](https://www.nyc.gov/html/dot/html/infrastructure/permits.shtml), [open data](https://catalog.data.gov/dataset/street-construction-permits) |
| **Hamburg** | Roadworks coordination department of the transport authority (formerly **KOST**) for main roads. Road owners, utilities, rail operators and big events must report early; police, fire brigade and bus operators are consulted; telecoms in footways are exempt. Software **ROADS** (by WPS). Its back end **TRIAS (PTV Visum) simulates how planned works redistribute traffic**, used since 2020 by the road agency and the police | [hamburg.de](https://www.hamburg.de/verkehr/stau-und-baustellen/baustellenkoordination), [ROADS](https://www.hamburg.de/verkehr/stau-und-baustellen/roads-1074642) |
| **Vienna** | Since 2015 a city **Baustellenmanager** checks every construction activity in advance for its effect on the whole traffic system, coordinating city, Wiener Linien, ASFINAG and ÖBB. For the largest works each year it runs **traffic reassignment models**. MA 28 coordinated **8,872 utility excavations** and 726 road construction sites in 2025 | [wien.gv.at](https://www.wien.gv.at/verkehr/baustellen/management/), [MA 28 report](https://www.wien.gv.at/spezial/leistungsberichte/leistungsberichte-der-magistratsdienststellen/magistratsabteilung-28-strassenverwaltung-und-strassenbau/) |
| **Plzeň** | Since 2017 the "Intenzita dopravy" traffic-model tool "for the coordination of planned constructions" shows expected traffic under scheduled closures (H2020 PoliVisu) | [smartcity.plzen.eu](https://smartcity.plzen.eu/?p=17219) |
| **Prague** | Excavation applications need a statement from **TSK's coordination commission**. opravujeme.to publishes plans with a disruption level for each. In **Jan 2019** the city announced software because "each institution has its own database" (outcome not verified). DTM Praha holds about 80–90 % of network data | [Praha 1](https://www.praha1.cz/chci-pozadat-o-zvlastni-uzivani-komunikace-pro-stavebni-zabory-a-vykopy/), [Ekonomický deník 2025](https://ekonomickydenik.cz/hleda-se-spravce/) |
| **Brno** | A coordination team at Brněnské komunikace since **early 2019**. Its head: big works are hard to align because projects are prepared years ahead, with contractual penalties and permits. Current status not verified | [Seznam Zprávy 2019](https://www.seznamzpravy.cz/clanek/brno-se-chysta-na-dopravni-kolaps-pro-lidi-z-nekterych-casti-bude-nejlepsi-sednout-na-kolo-74107) |

## Pattern C – pay for disruption (lane rental)

- **London (since 2012).** TfL charges £350–2,500 a day for occupying the busiest roads at busy times. It initially
  covered about 330 km (56–57 % of TfL's network); **69 % since May 2021**.
- **Results.** Serious and severe disruption from planned works fell **46 %** (TfL-commissioned study, 2014). By July
  2021 more than £25 m had been reinvested in 79 projects that reduce disruption.
  [TfL 2014](https://tfl.gov.uk/info-for/media/press-releases/2014/april/mayors-lane-rental-scheme-cuts-roadwork-disruption-by-almost-50-per-cent-at-traffic-hotspots)
- **Czechia.** The local fee for using public space (zákon 565/1990 §4) covers excavations, but it is **capped at
  10 Kč per m² per day**, charged per whole day, and only in places listed in the ordinance. Rates that differ by
  location look possible; **lane-rental-level charges would need a law change**. The owner's conditions (§25) are
  weaker than they look: see section 3.

## Pattern D – mandatory "ask before you dig" + planned-works registers

- **Netherlands – KLIC (Kadaster, WIBON law).** Mechanical digging, on public or private land, is allowed only after a
  notification filed 20 to 3 working days ahead.
  [business.gov.nl](https://business.gov.nl/regulation/notification-digging-excavating/)
- **Denmark – LER.** Asking before digging has been obligatory since Sept 2005. Since July 2023 every utility owner
  must deliver data in the LER 2 format. About 3 million transactions in 2023. [ler.dk](https://ler.dk/Portal/P.10.English.aspx)
- **EU – Gigabit Infrastructure Act (Reg. 2024/1309; applies from 12 Nov 2025, parts from 12 May 2026).** Serves
  broadband roll-out:
  - single information points with georeferenced data on existing infrastructure **and planned civil works** (Arts 4
    and 6);
  - a right to negotiate coordination of civil works, which publicly funded works must accept on reasonable request
    (Art. 5);
  - electronic permit applications with status tracking (Art. 7).

  [EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32024R1309)
- **Czechia – from 3 Dec 2026 (Act 218/2026 Sb., implementing the GIA).** Network operators and public bodies owning
  infrastructure – utilities, ŘSD, SŽ, SSOK, DPMO, the city – must enter **planned civil works** into the **non-public
  part of the kraj's digital technical map**:
  - type of works, affected infrastructure, georeferenced location, funding;
  - "without undue delay after preparation starts, at the latest **2 months before the permit application**" (§7);
  - exempt: works up to **100 m**, closed sites, emergencies (§6, §8).

  Penalties are in Act 219/2026 Sb. **A legal forward plan therefore partly exists from twelve days after the
  hackathon.** [218/2026 Sb.](https://esipa.cz/sbirka/sbsrv.dll/sb?CP=2026s218&DR=SB)
- **Olomouc example.** An SŽ contractor (2025) hit "a sewer of an unknown administrator", which extended a tram
  closure. [olomouc.eu](https://www.olomouc.eu/aktualni-informace/aktuality/30279)

## Pattern E – publish works as standard data

- **EU Delegated Regulation 2022/670 (real-time traffic information).** From 1 Jan 2025, for the whole public road
  network: road and lane closures, roadworks and temporary traffic measures go through the **National Access Point** in
  **DATEX II** – but only data the authority **already collects**.
  [EUR-Lex](https://eur-lex.europa.eu/eli/reg_del/2022/670/oj/eng), [DATEX II profile](https://docs.datex2.eu/recommended-profiles/rrp/rtti/rtti-670/)
- **USA – WZDx.** A voluntary federal work-zone spec modelled on GTFS. v4.2 released Feb 2023. $2.37 m in grants to
  13 states (2021). [FHWA](https://ops.fhwa.dot.gov/WZ/wzdx/index.htm)
- **Czechia – the duty already exists.** Road authorities must publish data from closure (§24) and special-use (§25)
  decisions through the **Central Road Register** (zákon 13/1997 §29a, per the proofing review). It feeds the
  **national register of closures in JSDI**, and **NDIC** passes the data on as DATEX II (dopravniinfo.cz). The
  national audit office found the Ministry had neglected the Central Road Register for 17 years (NKÚ K23026).
  [MV – JSDI](https://archiv.mv.gov.cz/clanek/jednotny-system-dopravnich-informaci.aspx), [NKÚ](https://www.nku.cz/assets/kon-zavery/K23026.pdf)
- **Czechia – the next register.** Cendis (the Ministry of Transport's IT organisation) is preparing a **new central
  register of traffic restrictions**:
  - prototype in first testing, pilot and full operation "within about two years" (Sept 2026);
  - it will include **the approval process with all affected organisations** and collision checks, plus open data
    for Waze and Google;
  - background: the **C-ZONE** methodology (TA ČR project CK01000037, 2020–22, led by VŠB-TU Ostrava with CDV,
    certified by the Ministry).

  [Ekonomický deník](https://ekonomickydenik.cz/centralni-registr-dopravnich-omezeni/),
  [STARFOS](https://starfos.tacr.cz/projekty/CK01000037)

## Pattern F – digital-ready law and "rules as code"

- **Denmark.** Bills submitted since 1 July 2018 must follow seven principles:
  1. simple and clear rules;
  2. digital communication;
  3. automated processing;
  4. consistency across authorities (shared concepts, data reuse);
  5. secure data handling;
  6. use of public IT infrastructure;
  7. prevention of fraud and errors.

  In 2018–20 the secretariat commented on 218 of 519 bills.
  [digst.dk](https://en.digst.dk/digital-transformation/digital-ready-legislation/)
- **OECD "Cracking the Code" (Oct 2020).** An official machine-consumable version of rules alongside the legal text.
  [OECD OPSI](https://oecd-opsi.org/publications/cracking-the-code/)
- **Tools.** OpenFisca (France; reused by New Zealand's Better Rules) and Catala (a language mirroring statutes).
  [Catala](https://www.microsoft.com/en-us/research/publication/catala-a-programming-language-for-the-law/)
- **EU – Interoperable Europe Act (Reg. 2024/903).** Interoperability assessments have been mandatory since 12 Jan
  2025, but only for rules that affect cross-border digital public services, so local closure procedures are unlikely
  to be in scope.
- **Czechia – Act 12/2020 on the right to digital services** (once-only). §14(5), the right to have any act handled
  digitally, was postponed to Feb 2027 (Act 23/2025 Sb.). The DIA agency was created by Act 471/2022 Sb.

## Pattern G – AI as a reviewer's copilot

- **Seattle (CivCheck pilot, Mar–Oct 2025, building permits).** Reviewers agreed with the AI plan review 92 % of the
  time. The intake check could be **up to 46 days shorter** (median 54.5 → 29 days). The city recommends a production
  pilot limited to completeness checks, and found rules must be made unambiguous before they can be automated.
  [Seattle](https://seattle.gov/documents/Departments/Performance/Publications/2026CivCheckEvaluationReport.pdf)
- **Other cities.** Honolulu: −70 % in the pilot (city and vendor figures); −55 % time to decision after launch.
  Denver: a target of 80 % first-round approvals, not a result.
- **The critique.** Keep humans accountable.
  [CDT](https://cdt.org/insights/faster-permits-fewer-eyes-the-case-for-and-against-ai-review/)
- **Applying it to closure applications is our proposal, not a proven result.**

## Does anyone simulate closure combinations? (corrected)

Yes, but **case by case and for big works**:
- Vienna runs traffic reassignment models for its largest works each year;
- Hamburg's ROADS/TRIAS (PTV Visum) is used by the road agency and the police;
- Plzeň has a traffic-model tool for coordinating constructions;
- TSK Praha models closures for major projects;
- vendors: the One Network Traffic Simulator and Replica;
- a 2026 Charles University thesis optimises sets of closures with a simulator.

**What we did not find** is a routine, automatic check of *every* closure against all other planned closures, inside a
mid-size city's coordination workflow, reusing an existing calibrated model. That gap is narrower than "nobody does
this", but real. Vienna and Hamburg are **evidence that the idea works**, not competitors to hide.

## What this means for Olomouc (corrected)

| Lesson | Status in Olomouc |
|---|---|
| A shared forward plan | **Partly a legal duty from 3 Dec 2026** (planned works in DTM, non-public, ≥2 months before the permit). Still missing: works ≤100 m, the city's own maintenance, emergencies, exact closure dates and detours, and a view across owners for coordination |
| Publishing closures as data | **Already a legal duty** (Central Road Register → JSDI → NDIC/DATEX II). Build to feed it and the coming Cendis register, never to compete |
| A venue with authority | **Possible now.** The Magistrát's odbor stavební issued about 75 of 97 closure decisions in 2023–26. Under **§24(4)** it must ensure the detour "works for traffic", and the simulation can be **advisory evidence** for that. The coordinator (city self-government) must not instruct the authority (delegated state competence) |
| The owner's consent as leverage | **Weak.** Not required for public-benefit constructions, utility connections and small technical infrastructure (§25(1)); none for emergencies (§36(6)); for closures the owner is only *consulted* (§24). City companies can't be instructed on business management (company law §435(3)) – use contracts |
| An incentive | **Missing.** Lawful options: a public disruption league table (like TfL), fast-track pre-consultation for works in the plan, shared reinstatement costs. Real lane rental needs a law change |
| Routine simulation of combinations | **Our differentiator**, framed as advisory and validated by backcasts |

## Needs a lawyer (from the proofing)

1. The scope of the §25(1) consent exemption.
2. Lawful conditions in the owner's consent.
3. Whether §24(4) is a ground to refuse or reschedule clashing closures.
4. Rates of the local public-space fee that differ by location.
5. The Magistrát's access to non-public planned-works data in DTM (zákon 200/1994 §4b).
6. Obligations of TSMO and DPMO through contracts.
7. A simulation result as evidence in an administrative decision, and disclosing it to the parties (správní řád).

## Proofing

Independent review by Opus 5.5 (subagent), 21 Nov 2026: 92 claims, 49 verified, 26 needed nuance, 11 corrected, 6
unverifiable. All corrections are applied above. The two claims that change the conclusions were re-checked
independently in the main session:
- Act 218/2026 Sb. – title, effective 3 Dec 2026, the §7 duty and the 2-month deadline, read on esipa.cz;
- the JSDI national closure register – confirmed by the Ministry of Interior's JSDI page and the NKÚ audit summary.

The wording of §29a itself was read only by the subagent.
