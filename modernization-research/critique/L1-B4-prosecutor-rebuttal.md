# L1 · B4 · PROSECUTOR rebuttal — debate round

21 Nov 2026. This replies to [L1-B4-advocate.md](L1-B4-advocate.md) and follows on from [L1-B4-prosecutor.md](L1-B4-prosecutor.md) (facts F1–F8 there). I re-checked the advocate's claims myself. New downloads are in `downloads/B4-prosecutor/`: `cyk_k_realizaci.json`, `cyk_0_geom.json`, `meteo-3h-recheck.json`, `dpmo-gtfs.zip` and `bf_detail_11.pdf`. Lines marked **[judgment]** are my opinion.

## Advocate claims I verified

| Advocate claim | Check | Result |
|---|---|---|
| Planned-rack layer `Cyklostojany_k_realizaci_view` | Queried | **True.** 30 points with fields `lokalita / realizace / počet`. They hold **110 racks** in total (sum of `počet`): 12 sites for 2026 and 5 for 2027. OBJECTID 1 is “U stadionu – křižovatka s ul. Na Střelnici”, 2026, 3 racks. |
| Masarykova planned point vs existing FID 166 about 36 m apart | Haversine on published points | **True (36 m).** FID 166 “Masarykova třída 27” (3 racks, 6 places) is the **highest FID** in the layer. **[judgment]** That fits a recent installation of the planned item. The ambiguity can be settled at the desk without fieldwork. |
| Staroměstská kasárna, territorial study US.161, valid, 21 Jul 2026 | Regional register + [Report.cz](https://www.report.cz/staromestska-kasarna-bytovy-dum-vnitroblok-olomouc) + detail PDF 011 | **True.**<br>• Study status “platná”.<br>• Deputy mayor Pejpek describes an apartment building facing ASO park and a publicly accessible inner courtyard with two through-paths.<br>• The detail PDF shows **one private owner (100 %)**, **flood zone ANO**, **listed monument ANO**, ecological burden NE, zoned smíšené obytné, inside the city heritage reserve. |
| Resident question and spring-2027 opening (Radniční listy, Sept 2026) | `sept.pdf` text | **True.** Revitalisation is “těsně před dokončením” (just before completion). Public opening is expected “na jaře příštího roku” (next spring). |
| Greenery addendum 1, v37052869, signed 4 Mar | Register | **True.** Signed 4 Mar 2026 by deputy mayor Tichý, counterparty LT EkoLesServis, linked to contract 34408657. |
| DPMO GTFS feed version 20261015074356, valid 15 Oct–12 Dec | `feed_info.txt` | **True.** |
| CITIQ station `200cm_temp` about 125.01 °C | Re-queried | **True.** It is constant at 125.01 °C, and `200cm_humidity` is constant at 100.006. **[judgment]** These look like a saturated or failed sensor, not weather. This is real T7-1 material. |

The advocate's evidence is sound. My disagreements are about what follows from it.

---

## T4-2 · Brownfield Option Lab

### Where the advocate fixes my objections (conceded)
1. **The site problem is mostly fixed.** I said every big site is private or blocked, and Neředín is a depot candidate. The advocate moved to Staroměstská kasárna: a real site, zoned residential, with a valid study, a named housing intent and a public-passage question. That is a far better anchor than any polygon in the triage. Neředín as a negative control is right.
2. **They concede it is not a fee calculator.** They accept the FOI fact (no adopted rules) and frame the tool as a rehearsal of voluntary terms. That is honest.
3. **The value-of-information maths is correct.** The walk-away threshold, the break-even table instead of invented probabilities, and “a survey has value only if it can move the decision across the line” are all right. They also say an absent counterparty can't be fixed by a soil survey. Agreed.
4. **They reuse the MMR pro forma instead of building their own.** Conceded.

### Where the enhancement is wishful
1. **There is no legal route to a “long rent covenant” on a single private heritage building.** Czech law has no inclusionary zoning. A planning contract is voluntary, and Olomouc has adopted **no rules** and **assigned no department** (F4). The council can't act before its January 2027 deadline.
   - The only real municipal lever on rents is buying units (OP 2) or offering a planning-related benefit in exchange. The site needs no zoning change, because it is already smíšené obytné, so the city's leverage is thin.
   - **[judgment]** “Would the city seek a rent covenant?” has a likely answer of no, and nobody yet has the authority to say yes.
2. **The transit module no longer fits the site.** Staroměstská kasárna sits inside the heritage reserve next to the centre and ASO park. The verified GTFS leg (line 4, Fakultní nemocnice → Náměstí Hrdinů, 22:17) is a western-corridor trip.
   - For a central site, the evening connection is unlikely to be the constraint that breaks the deal.
   - **[judgment]** Keeping “late-shift household, close the passage, reroute” is narrative glue left over from the six merged ideas, not this site's binding constraint.
3. **The parts that decide the deal are missing from the demo.** The real hard constraints here are flood zone ANO and listed-monument ANO; neither appears in the advocate's demo. Monument constraints (NPÚ, the National Heritage Institute), flood conditions and conversion costs of an 1808–10 pentagonal barracks will dominate. Rent caps and passage hours won't.
4. **The buyer is speculative.** “City housing/property and strategy teams commission a fixed-fee options workshop per site” has no budget line or owner (F4, ad 5: no responsible department). An ICOK licence to “other cities” assumes demand nobody has evidenced.
5. **The bounded Czech assistant extracts residents' briefs that do not exist.** No resident negotiation is open on US.161; the study is already done and valid. **[judgment]** The LLM step is decoration.

### New risks the advocate introduced
- **A spurious-join temptation on the jury map.** Kasárna, the rack point and ASO park sit together on one screen. The advocate says the tool should refuse the join, but the visual still implies one programme. Graders may read it as three dashboards.
- **The study pre-empts the passage “deal”.** US.161 already sets out a public courtyard with two through-paths (per the deputy mayor). The negotiation the advocate wants to stage may already be decided in the city's own study. Read the study before claiming the question is open.

### Final verdict T4-2: **KEEP-WITH-FIXES** (raised from borderline DROP thanks to the site change)
| Pros | Cons |
|---|---|
| A real site with a valid study (US.161, 21 Jul 2026) and stated housing intent | Single private owner, no contribution rules, no responsible department |
| Dated political decision: the new council must decide planning-contract rules by Jan 2027 (draft 1,000 / 1,500 Kč per m² of floor area, open developer asks) | Rent covenant has no legal hook; city leverage is thin on land already zoned residential |
| Correct threshold and value-of-information logic; honest “unknown blocks buildable” rule | Hard constraints (flood ANO, monument ANO) are missing from the demo; transit module irrelevant for a central site |
| Detail PDFs give a real screen of zoning, flood, monument, burden and owners (F1) for all 19 sites | Crowded prior art (DAT, Devcheck, MapCraft); buyer unproven |

**Most important fix:** recast the product as a **term tester for the January 2027 planning-contract decision**, run on US.161 Staroměstská kasárna plus VOP.
- Inputs: draft rates, parking in or out of floor area, the sustainability coefficient, and in-kind alternatives such as a maintained public passage or a kindergarten class (the FOI precedent).
- Gate the screen on flood and monument constraints.
- Drop the transit module and the rent-covenant/LLM brief extraction.
- Read US.161 first. If it already fixes the passage, test only what is still open.

---

## T7-2 · Missing Map Bounty

### Conceded
1. **There is a real planned list.** 30 dated planned sites (110 racks) exist, so there is a concrete works programme with 2026–27 items still to come. My “decision already made” point is weaker for the 17 sites not yet built.
2. **The toy example is honest.** The 5 / 8-or-0 / 3 model with an 80 %-reliable check (1.5 → 0.7 places) is correct, transparent decision analysis. Adding a random-check baseline and stopping when no answer can change the choice are the right controls.
3. **They partly concede my main point.** Their own cons say “a field visit may cost more than the placement mistake”. Their combination with T6-2 says crossings that decide a complete accessible trip have “higher potential value per visit than a low-cost rack”.

### Still wishful
1. **The stakes are still too low.** 1.5 useful places is less than one rack: about 2 places per rack at about 8.2k Kč (F5), so roughly ≤ 6k Kč of value even with a perfect check. The 80 %-reliable case is 0.7 places, about 3k Kč. One paid visit, a spot-check, admin, insurance and equal pay for null results will eat that. **[judgment]** The value of information is near zero or negative at rack scale.
2. **KAM already does the checks in-house.** The `Neschválená místa` layer (129 sites) is literally where placement “bylo prověřováno” (was checked) and rejected. A paid crowd audit duplicates existing staff verification.
3. **The demo ambiguity resolves at the desk.** The Masarykova pair is 36 m apart, and FID 166 is the newest record. Asking KAM or checking the record date answers it for free. **[judgment]** If the showcase uncertainty resolves without fieldwork, the bounty idea fails its own stopping rule, which is good maths and a bad pitch.
4. **No mandate or budget.** The C.01 line is 0.2 m Kč a year for racks, not for audits.

### New risk introduced
- The rack point next to the ASO park works invites the jury to think the IROP grant or ITI is buying racks. The advocate warns against it, but the visual still says it.

### Final verdict T7-2: **DROP as a standalone → MERGE as a module**
| Pros | Cons |
|---|---|
| Correct, explainable value-of-information model with random baseline and stopping rule | Value per check is about 3–6k Kč at best for racks; costs swallow it |
| Real planned-site layer (30 sites, 110 racks), real rejected layer (129) | KAM already verifies sites in-house; showcase ambiguity resolves at the desk |
| “Empty cell ≠ no need” and equal pay for null results are sound principles | No buyer, mandate or budget line; legal and admin friction of paying citizens |
| Valuable where a check decides an expensive or hard-to-reverse outcome (T6-2 crossings, T7-4 opening audit) | As a pitch, “pay before placing a bike rack” fails the so-what test |

**Most important fix:** delete it as a product. Use its engine as T7-4's “which single audit is worth ordering at ASO park opening?” step, or for a T6-2 crossing. Never attach it to racks.

---

## T7-4 · Grant Receipt

### Conceded
1. **“Nothing to verify yet” was partly wrong.** The works are “just before completion” and opening is expected in spring 2027. Pre-registering a test *now*, before opening, is a genuine strength: it can't be fitted after the fact.
2. **The resident question is real.** The Radniční listy question (“when can I use it, with children?”) is a better acceptance test than spend percentages. It gives the jury a human hook.
3. **The separate evidence fields are right**, and so is reporting both funding-percentage quotations instead of inventing a reconciliation. I accept their correction: the two statements use different denominators (total vs eligible cost). Calling it an outright error was too strong; it is ambiguous public messaging.
4. **Real version events exist.** v1 → v2 (counterparty field correction) and Addendum 1 (timing) make the re-evaluate-on-change behaviour visible without staging.
5. **They concede the strawman.** It is now framed as “a proposed community test, not a retroactive grant condition”, co-designed with wheelchair users. That mostly answers my objection.

### Still wishful or missing
1. **They ignored the strongest evidence for their own concept.** NKÚ KA 25/24 (Sept 2026) found the programme's only result indicator, 444 011 / RCR95, is estimated population within a straight 2 km, with no baseline and nothing about quality (F6).
   - The advocate never cites it.
   - It is the one claim the city *actually reported*, and it can be tested **today** with real data (#03, #09, RÚIAN) without entering a closed site.
   - Their step-free test can only run after opening, so at the hackathon it is simulated (“sandbox visit”). **[judgment]** Leading with a simulated visit when a real, audit-backed test is available is a strategic error.
2. **The buyer is still weak.** “The ITI/project office pays a fixed pilot fee for a handover evidence pack.” Recipients already prepare implementation reports for CRR, and CRR runs on-site checks. **[judgment]** A recipient will not pay for an extra public test that can only find it short. The credible buyers are the managing authority (MMR), CRR and NKÚ follow-up, or the ITI coordinator measuring the strategy. That is a national path, which is ambitious for ICOK but at least has a documented need.
3. **The AI agent's role is still oversold.** For n = 1 the crosswalk took me minutes by hand, and the advocate's own table was done by hand too. Keep the LLM to drafting the qualified sentence.
4. **Prior art is still not faced.** Monithon and Kohesio (F8) go unmentioned; the advocate cites only DotaceEU, Cityvizor, OC4IDS and MapaInversiones.

### New risks introduced
- **Scope creep into OLC, T1-2 and T7-1.** The shade-procurement and CITIQ detour dilutes T7-4. The 125.01 °C finding is excellent, but it belongs to T7-1. Pitching both in one deck is the two-receipt-products problem.
- **Site-entry ethics.** They correctly say “without entering a closed site”. But any team member tempted to photograph the works for the demo would undermine the concept's integrity.

### Final verdict T7-4: **KEEP-WITH-FIXES** (strongest in the batch)
| Pros | Cons |
|---|---|
| A national auditor (NKÚ KA 25/24, Sept 2026) documented exactly the gap: the result indicator is a straight 2 km population estimate | Step-free test can't run before the spring 2027 opening; the demo version is simulated |
| Real chain: IROP listing → two contracts → v2 → Addendum 1, all cited; real resident question | Recipient is the wrong buyer; real buyers (MMR, CRR, ITI coordinator) are national or regional and unproven |
| Pre-registration before opening is a genuine, checkable commitment | Prior art (Monithon civic monitoring, Kohesio, OC4IDS) is close; the invention must be the deterministic, replayable test |
| Strong geoinformatics showcase for the UPOL jury; scales to 457 SC 2.2 / 5.1 projects | Risk of drifting into OLC / T7-1; LLM role is thin |

**Most important fix:** lead with a **real, run-today test of the reported indicator.**
- Compute the population inside the official 2 km Euclidean buffer and the population with a walkable network route to ASO park's actual entrances, then show the gap, citing NKÚ KA 25/24.
- Then show the **pre-registered** step-free opening test (protocol only, no simulated pass).
- Use T7-2's engine to pick the single audit worth ordering at opening.

Change my mind to DROP if the network catchment is within a few percent of the buffer population. Then the indicator critique has no local bite.

---

## Merge position (final)
- **T7-2 → module of T7-4.** Both sides now agree its value lies outside racks.
- **T7-4 and T7-1 share the receipt engine.** Pitch one. The advocate's CITIQ finding strengthens T7-1, so keep it there.
- **T4-2 stays separate.** It should be a policy tool for the January 2027 council, not merged into the grant or receipt story. The shared map of Kasárna, the rack and ASO is a visual trap, not a product.

| ID | Final verdict | Single most important fix |
|---|---|---|
| T4-2 | KEEP-WITH-FIXES | Planning-contract term tester for the Jan 2027 decision on US.161 Staroměstská kasárna, gated on flood and monument constraints; drop transit and the rent covenant |
| T7-2 | DROP standalone → merge | Use it only as T7-4's “which single opening audit to buy” step (or for a T6-2 crossing), never for racks |
| T7-4 | KEEP-WITH-FIXES | Lead with the run-today test of indicator 444 011 (2 km buffer vs walkable network) citing NKÚ KA 25/24, plus the pre-registered opening test |
