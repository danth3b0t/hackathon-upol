# L1 · B4 · PROSECUTOR — T4-2, T7-2, T7-4

21 Nov 2026 · Critique loop 1 · Role: prosecution. I tried to kill each concept. Facts below are checked against live sources. Lines marked **[judgment]** are my opinion.

Downloads (data only, nothing executed): `modernization-research/downloads/B4-prosecutor/`. These are the brownfield layer and its attributes, all 19 brownfield detail PDFs, the bike-rack layers, the PUMMO action plan, the housing concept (proposal part), the IROP call-77 rules, NKÚ Věstník 2026/4, and the city's FOI reply with its planning-contract attachments.

---

## New facts the triage did not have

| # | Fact | Source | Bears on |
|---|---|---|---|
| F1 | City brownfield layer #19 (`Brownfieldy/FeatureServer/0`) has **19 sites**, last edited March 2024 (`editingInfo.lastEditDate` 1711012652879). Ownership is only *soukromé / veřejné / smíšené*. A sibling `Brownfield` layer links a 4-page detail PDF for each site: planned use in the zoning plan (ÚPD), utilities, an environmental-burden flag (ANO / NE / “lze předpokládat”), number of owners and cadastral encumbrances. | `brownfield_attrs.json`, `bf_detail_*.pdf` | T4-2 |
| F2 | Only a few sites are **publicly owned and zoned residential** (“plochy smíšené obytné”): Teskáče **0.29 ha** (ecological burden ANO), Karafiátova 0.03 ha, U Cukrovaru 0.02 ha and Trnkova 0.02 ha (the last three are old heat-exchanger or boiler buildings). ZD Slavonín (1.5 ha) is mixed ownership. The large residential-zoned sites are **private**: VOP 17 ha (burden “lze předpokládat”), Staroměstská kasárna 1.9 ha and ZD Okružní 1.27 ha. **Kasárna Neředín is zoned “smíšené výrobní”**, has 20 owners and burden ANO, and DPMO has reportedly bought half the land needed for a depot. Tomkova 40 and Malá hala are zoned for civic facilities, not housing. | `bf_detail_*.pdf`; [zdopravy](https://zdopravy.cz/myslenka-presunu-olomoucke-vozovny-do-neredina-zije-dopravni-podnik-uz-vykoupil-polovinu-pozemku-270977/) | T4-2 |
| F3 | The housing concept's brownfield route is **OP 2 “Akvizice a konverze”**. Its target is **min. 40 flats by 2032**; the owner is the Odbor majetkoprávní (property department) and the council member for property. Its listed activity is literally “economic, technical and legal assessment of shortlisted objects”. The overall goal (SC 1) is about 200 flats, or 20–25 a year, mostly 1+kk to 2+kk. | [Koncepce bydlení, návrhová část](https://www.olomouc.eu/administrace/repository/kulkal/_29/37929/Koncepce-bydleni-2026-2032-navrhova-cast.cs.pdf) (`kb.txt` l.265–545) | T4-2 |
| F4 | **Olomouc has no approved planning-contract or developer-contribution rules.** The Council noted a draft “Metodika uzavírání plánovacích smluv” on 15 Jul 2025. On 2 Jun 2026 it ordered the options to be prepared for the **new council after the autumn 2026 elections (deadline: January 2027)**. The city “běžně nepožaduje” (does not normally require) contributions beyond what a project itself needs, and no department is assigned. The draft rates are 1,000 Kč/m² of gross floor area (HPP), 1,500 Kč/m² at the increased rate, and 1,000 Kč/m² of extra floor area after a zoning change. Developers asked for lower rates, surface parking excluded from HPP, and a “sustainability coefficient” that rewards adaptation measures. The city says it has no basis yet for judging “urbanistická ekonomie”. | [FOI reply S-SMOL/480528/2026, answered 2 Nov 2026](https://www.olomouc.eu/o-meste/povinne-informace/vyzadane-informace/2026); attachments `planovaci-smlouvy-priloha-3/4` | T4-2 (pivot) |
| F5 | Bike racks: the PUMMO action plan item C.01 budgets **0.2 m Kč per year** (2023–2027). There were 511 racks at the end of 2024. The city's own June 2025 order was **30 racks for 245,530 Kč excl. VAT (≈ 8.2k Kč each)**. NXTLVL Parking already collected **102 public requests**; KAM assessed all of them, picked 40 sites and turned them into a **2025–27 action plan (114 racks, 9 boxes)**, and published the assessment map. Layer `Neschválená místa` has 129 rejected sites; the records I sampled have a blank description. | [AP PUMMO 2025](https://www.olomouc.eu/administrace/action/usneseni_zmo_priloha.php?cesta=RmlsZXMvUHJpbG9oYV9jXzFfQVBfUFVNTU9fMjAyNS5wZGY%25&den=20250602&id=250514104629000085&stav=neupravene); [Hlídač / contract 33629937](https://www.hlidacstatu.cz/Detail/33629937); [city news 29456](https://www.olomouc.eu/aktualni-informace/aktuality/29456); `cyk_*.json` | T7-2 |
| F6 | **NKÚ audit KA 25/24** covers exactly the IROP programme lines that fund ASO park (SC 2.2 and 5.1 public spaces). Its conclusion was approved 7 Sep 2026. The only result indicator, **444 011, counts the estimated population within 2 km of the site**. It has no baseline value and “nevypovídá nic o kvalitativní změně” (says nothing about any change in quality). MMR does not track new and renovated space separately, and retention-tank commitments are under a third of plan. Olomouc was not among the audited recipients. The EU's RCR95 definition is the same 2 km radius. | [Věstník NKÚ 2026/4](https://www.nku.gov.cz/assets/publikace-a-dokumenty/vestnik/vestnik-nku-2026-castka-4.pdf) (`nku.txt` ~l.8540–9130); [IROP call 77 rules](https://irop.gov.cz/getmedia/7410a867-a8f8-4db7-9474-652fcf39b73f/Specificka-pravidla-77v-Zelena-infrastruktura-22092025.pdf.aspx?ext=.pdf); [SFC RCR95 Q&A](https://sfc.ec.europa.eu/en/rcr-95-population-having-access-new-or-improved-green-infrastructure-what-calculation-methodology) | T7-4 |
| F7 | ASO park records:<br>• IROP listing: total 35,112,391.67 Kč, grant 15,000,000 Kč (≈ 43 %).<br>• City news 30751 says IROP covers “85 procent z celkových nákladů” (85 % of the *total* cost); the ITI article says 85 % of *eligible* costs.<br>• Construction contract 36564973: 23.35 m Kč incl. VAT.<br>• Greenery contract [36660001](https://smlouvy.gov.cz/smlouva/36660001): 7.86 m Kč incl. VAT, with 5-year aftercare. It **already has a version 2 (9 Feb 2026)**.<br>• Timing conflict: the city says construction starts “spring this year” (2026); the ITI article of 11 Feb 2026 says “v příštím roce” (next year).<br>• “zlepšení dostupnosti” (improved accessibility) is **boilerplate from the call 77 objective**, not a project-specific step-free promise. | [IROP list](https://www.olomouc.eu/projekty-mesta/projekty-z-fondu-evropske-unie/irop-2021-2027); [news 30751](https://www.olomouc.eu/aktualni-informace/aktuality/30751); [ITI article](https://olomoucka-aglomerace.eu/obnova-aso-parku-zacala-projekt-iti-prinese-do-olomouce-funkcni-verejny-prostor/); `irop77.txt` l.376–378 | T7-4 |
| F8 | Prior art the triage missed:<br>• **Monithon**: EU-wide civic monitoring of cohesion projects with site visits and reports to authorities. I found no Czech programme.<br>• **Kohesio**: the European Commission's project database, mostly 2014–20 so far.<br>• **CRR on-site checks** (kontroly na místě): they verify declared indicators.<br>• **Homes England DAT**: free viability appraisal with sensitivity analysis.<br>• **Devcheck's Prague developer-contribution calculator.** | [Monithon](https://www.monithon.eu/civicmonitoring/); [Kohesio data](https://cohesiondata.ec.europa.eu/projects); [CRR](https://crr.gov.cz/irop/projekt-a-kontrola/verejnospravni-kontrola-kontrola-na-miste-od-stolu-vsk/); [GOV.UK viability](https://www.gov.uk/guidance/financial-viability-for-housing-led-projects); [Devcheck](https://devcheck.cz/kalkulacky/prispevek-na-infrastrukturu) | all |

---

## T4-2 · Brownfield Option Lab

### Case against
1. **Wrong sites for the pitch.** The pitch is public-led housing versus a mixed-income deal versus no-build on a real brownfield. In #19 the only public, residential-zoned sites are 0.29 ha (Teskáče, with ecological burden) and three plots of 0.02–0.03 ha (F2).
   - Every site big enough for a “deal” is private or has many owners.
   - Neředín is zoned for mixed production and already earmarked for a depot.
   - **[judgment]** The “public-led” option is acquisition, not a site choice. The demo would compare options the city cannot carry out on land it does not control.
2. **Wrong scale and the wrong owner.** The city's brownfield route is OP 2: at least 40 flats by 2032 through purchase or conversion, run by the property department (F3).
   - That department needs a building-acquisition check: price, condition, conversion cost, small-flat yield.
   - It does not need a residents' jury, an evening bus departure and a flood-retention scenario.
   - Six ideas merged into one concept (housing, transit, flood, heat, jury, LLM). **[judgment]** That reads as scope creep, not a product.
3. **The city has no lever to negotiate with yet.** Olomouc has no approved contribution rules, does not normally ask for contributions, and no department owns the topic (F4). A “negotiate the deal” tool has nobody to negotiate on the city's behalf until the new council decides.
4. **Prior art covers the core.** “The first failure and its threshold” is break-even and sensitivity analysis, which these tools already do:
   - **Homes England DAT**: free, with ±2.5/5/10 % sensitivity tests.
   - **Argus-type appraisal**, MapCraft and HDOS.
   - **BGS / Liverpool DSS**: viability combined with ground risk.
   - **MMR's PPP toolkit**, which already models affordable-rental finances.
   - **Devcheck**, which already sells Czech parcel checks and a contribution calculator.
   - “Which survey to buy next” is the textbook value-of-information idea and appears in the BGS work.

   **[judgment]** What is left is a framing, not a capability.
5. **Every number that decides the outcome is made up.** That covers remediation cost, acquisition price, rents, operating subsidy and departure cost. #20 is historic price-map data, and the detail PDFs show “n. a.” land price for several public sites. The demo becomes a spreadsheet with hypothetical inputs over a map. A jury of geoinformatics and city experts will see that the map does no decision work.
6. **The transport add-on overreaches.** Pricing a hypothetical evening departure against a housing subsidy needs DPMO and regional operating costs and an ordering authority, none of which are present. The DPMO GTFS page is reachable (HTTP 200), but a timetable only gives travel times. It does not say who would pay.
7. **The “so what” test fails for the stated user.** **[judgment]** No Olomouc citizens' jury exists for brownfields. The consulted Hradisko-východ study already chose recreation, greenery and water, so that “decision” is closed.

### Honest pros I can't refute
- Housing is a priority in the 2026–32 Strategic Development Plan, and SC 1 has concrete targets (F3).
- The brownfield detail PDFs are better than the triage assumed: zoning, burden flag, utilities and encumbrances in a uniform form. A deterministic “not buildable as housing under the current plan” screen is real and quick to build.
- **There is a genuinely open, dated decision:** the new council must decide the contribution rules by January 2027 (F4). The open questions are which rate (1,000 or lower), whether surface parking counts toward floor area, and whether adaptation measures earn a discount. Testing those rules on real private residential sites would be timely: VOP 17 ha, Staroměstská kasárna 1.9 ha, ZD Okružní 1.27 ha. The city itself says it lacks the basis for judging the sustainability coefficient.

### Convincing demo slice (if kept)
1. Load the 19 sites and screen them on zoning, ownership and burden from the detail PDFs. Show that most fall out, and say so.
2. On VOP and Staroměstská kasárna, compute the contribution yield under the draft rates (1,000 / 1,500 Kč/m² HPP) for illustrative floor-area assumptions, then toggle the developer asks: lower rate, parking excluded, sustainability coefficient.
3. Show which option changes the yield enough to fund, say, one kindergarten class. The FOI reply cites a 28-place kindergarten delivered in kind under a 2012 sale contract (Moravia Star Invest).
4. Mark all floor-area, cost and value figures as illustrative.

### Verdict: **KEEP-WITH-FIXES (borderline DROP)**
As written (residents' jury, public-led versus mixed-income deal, evening service), it should be dropped. It survives only if it pivots to **testing the planning-contract rules on real private brownfields for the January 2027 council decision**, plus an OP 2 acquisition screen.

Change my mind:
- (a) The Odbor strategie a řízení or the property department names a site and confirms they would use the output for the January 2027 decision.
- (b) Someone shows a public residential brownfield of at least 1 ha that the city controls.
- (c) Otherwise I go to DROP if the team keeps the transit and jury scope.

---

## T7-2 · The Missing Map Bounty

### Case against
1. **The value of information is close to zero in the chosen demo.** A rack costs about 8.2k Kč excl. VAT (the city's own 2025 order) and the whole annual rack budget is 0.2 m Kč (F5).
   - A wrong rack can be moved and costs little; a paid audit costs a similar amount.
   - Value-of-information analysis would itself say: don't audit, just install and watch use.
   - **[judgment]** The demo therefore disproves its own premise.
2. **The decision has already been made.** KAM ran a public request round (102 requests), assessed every one, published the result map and fixed a 2025–27 plan (F5). An “undecided site with a deadline” is not on the record. The triage already asked whether KAM could name one.
3. **The method is old.** Value-of-information analysis, paid citizen science, Project Sidewalk and StreetComplete all exist, and the triage cites them. Ranking checks by expected loss reduction per Kč is standard decision analysis. **[judgment]** The new part, committing a loss function and coverage floors in advance, is good governance, not a product, and a city cannot buy it.
4. **No buyer and no budget line.** Paying volunteers creates practical friction **[judgment, not legal advice]**:
   - contract form (DPP agreements or microgrants), tax reporting, insurance and liability for field auditors;
   - spot-check costs, and the equal-pay-for-null-results rule;
   - no city department owns “fieldwork bounties”.
   
   Each of these costs more than the decision it informs at rack scale.
5. **The baselines may win.** Random checks, or checking the “most complaints” list, may perform as well for a handful of sites. With three candidate sites and two tasks, any ranking looks clever. That is not evidence.
6. **The jury will be lukewarm.** **[judgment]** “Pay someone to check before installing a bike rack” fails the “so what” test for a city official. It has little business potential (ICOK) and no AI hook for the OLC prize.

### Honest pros I can't refute
- The insight that an empty perception-map cell means “unknown”, not “no problem”, is correct and matters for the #27 data.
- Paying the same for null results is a sound rule against bias.
- The data is real and live: 165 racks, 187 boxes and 129 rejected sites in `Cyklostojany_SMOl_view`.
- The method becomes powerful when the decision is **expensive and hard to reverse**. PUMMO lists items of tens of millions of Kč, for example a 22 m Kč pedestrian item that is stalled, and IROP grants are paid against claimed outcomes.

### Verdict: **DROP as a standalone concept; MERGE its engine**
Its core, “price the next check that could change a decision; if none would, buy none”, is exactly T4-2's “what evidence the city should buy before committing” and T7-4's “which measurements are still missing”.
- Put it inside T7-4: which access audit would change the claim's status?
- Or put it inside the T4-2 pivot: which survey moves a site across the contribution or viability threshold?

Change my mind:
- (a) KAM names a pending decision worth at least about 1 m Kč with a deadline, where an observation could plausibly flip the choice.
- (b) The team shows, on real data, that their ranking beats random and complaint-led checking.

---

## T7-4 · Grant Receipt

### Case against
1. **It attacks a claim the project never made.** “zlepšení dostupnosti” is the call-77 objective, copied into every SC 2.2 project description (F7). Testing a step-free route to a named amenity sets up a strawman. **[judgment]** City and Region jury members will see that.
2. **There is nothing to verify yet.**
   - There is no “after” state: construction is either just starting or due in 2027 (the sources conflict).
   - Payment data is not machine-readable: the city budget app (`rozpocet.olomouc.eu`) is a JavaScript-only Vaadin app, and the triage already said ledger extracts need authorisation.
   - The demo can only show “unverified”. That is honest, but every cell is empty.
3. **The wrong buyer.** The city has no incentive to buy a tool that labels its own flagship project “not supported”. The parties that could use it already have channels:
   - the managing authority (MMR) and CRR, which run on-site checks of declared indicators;
   - NKÚ, which has just audited this very programme line.
   
   **[judgment]** Journalists and residents don't pay. ICOK will rate the business potential low.
4. **Prior art the triage missed:**
   - **Monithon** already runs exactly this: civic checks of whether funded projects deliver, with site visits and structured reports to authorities.
   - **Kohesio** already links projects, beneficiaries and locations.
   - With OC4IDS, MapaInversiones, DotaceEU, Hlídač státu and Project DIME, the receipt idea is crowded.
5. **The join is trivial at the scale of one project.** I traced grant → construction contract → greenery contract → contract version 2 by hand in a few minutes (F7). **[judgment]** An “AI-assisted crosswalk” for one park is overkill and is the procurement-wording-on-a-dashboard trap. At scale, there are no shared project IDs between the Register of Contracts and IROP, so automatic matching is unreliable.
6. **AI Act and GDPR are not a problem.** That is not an argument for the concept, but it rules out “trust” as the selling point because there is no regulatory pull.

### Honest pros I can't refute
- **The national audit office, in September 2026, documented exactly the gap this concept fills** (F6):
  - the only result indicator for this programme line is estimated population within a straight-line 2 km of the site;
  - it has no baseline;
  - it “says nothing about qualitative change”.
  
  That is a real, current, citable problem on this exact project type.
- It is a strong geoinformatics showcase (the UPOL jury). Compare the official 2 km buffer population (RCR95 / 444 011) with the population that has a **network-based walkable route**, and optionally a step-free one, to the new park, using #03, #09 and RÚIAN. Barriers matter here: the stadium, the river and rail lines. **This tests the indicator the city actually reports**, not a strawman.
- There are real, cited inconsistencies a receipt can flag deterministically:
  - the city's “85 % of total cost” statement against the listed 15 m Kč of 35.1 m Kč;
  - construction start “spring this year” against “next year”;
  - a real version 2 of the greenery contract, which gives the “document changed → re-evaluate” event without staging.
- It generalises to all 457 SC 2.2 / 5.1 projects (the NKÚ figure). That gives MMR, CRR and the Region a plausible scale-up path, which is the business angle.

### Convincing demo slice
1. **Receipt** for ASO park, with every number cited: the IROP listing, the two contracts (one with v2) and the city and ITI statements, each kept in a separate field.
2. **The figure-check catches a real mismatch**: “85 % of total” against 15 / 35.1 m Kč. Show what each statement would need in order to be true.
3. **Indicator check:** the 2 km Euclidean buffer population against the walkable-network catchment population (for example within 10 or 15 minutes). Show the share of the official count that the network actually reaches. Label it as a test metric.
4. Swap in contract v1 for v2, or remove the link, and the dependent claims flip to “not verifiable”. The LLM only drafts the qualified sentence.

### Verdict: **KEEP-WITH-FIXES**
Fixes:
- (1) Replace the step-free strawman with a test of the **official 444 011 / RCR95 indicator** against network accessibility, citing NKÚ KA 25/24.
- (2) Add Monithon and Kohesio to the prior art and differ honestly: a deterministic, re-runnable indicator test, not citizen reports.
- (3) Name the buyer as the MMR managing authority, CRR or the Region's ITI coordination, not the city's finance department.
- (4) Drop the AI-crosswalk claim at n = 1.

Change my mind towards DROP if:
- (a) the network catchment is roughly the same as the 2 km buffer for ASO park (then the indicator critique has no local bite; compute this early);
- (b) the team can't get the population grid or addresses fine enough to beat the ZSJ (basic settlement unit) fallback.

Change my mind towards KEEP if CRR or the ITI coordinator says they would use a network-based companion metric.

---

## Merges
1. **T7-2 → absorb into T7-4 (preferred) or T4-2.** “Which check would change the verdict, and is it worth its price?” becomes a module, not a product. In T7-4 it answers which on-site audit, for example of a specific entrance or crossing, would move the catchment claim.
2. **T7-4 ↔ T7-1 (Signal Black Box, other batch) share one engine:** a claim-level receipt, deterministic checks, abstention, and replay on version change. Don't pitch two receipt products in one hackathon. Pick one front-end (sensor claims for the OLC prize, or the grant indicator for the UPOL and audit angle) and mention the other as reuse.
3. **T4-2 pivot is close to T4's dropped “Parcel Compiler” (APPLY-DIRECTLY: LandSpot / Devcheck).** If the team takes the planning-contract pivot, it must lead with the January 2027 council decision. Otherwise it collapses into Devcheck.

## Verdict summary
| ID | Verdict | Killer fact | Survives if |
|---|---|---|---|
| T4-2 | KEEP-WITH-FIXES (borderline DROP) | Public residential-zoned brownfields are ≤0.29 ha; the city's route is purchase/conversion of 40 flats; there are no contribution rules (F2–F4) | It pivots to testing the planning-contract rules on private brownfields for the January 2027 council decision |
| T7-2 | DROP standalone → merge | Rack ≈ 8.2k Kč, budget 0.2 m Kč a year, 2025–27 plan already set (F5) | KAM names an expensive, irreversible pending decision |
| T7-4 | KEEP-WITH-FIXES | Step-free test is a strawman; nothing to verify yet; Monithon is prior art | It reframes as a network-accessibility test of indicator 444 011, which NKÚ found reports only estimated population within 2 km |
