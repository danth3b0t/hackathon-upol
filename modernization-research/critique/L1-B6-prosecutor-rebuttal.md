# B6 debate round: prosecutor rebuttal to the advocate

**21 Nov 2026.** This rebuts [L1-B6-advocate.md](L1-B6-advocate.md) and builds on my [L1-B6-prosecutor.md](L1-B6-prosecutor.md).

**Labels:** **[verified]** means I re-checked it today against the advocate's frozen files in `downloads/B6-advocate/` or against my own files in `downloads/B6-prosecutor/`. **[judgment]** is opinion. I parsed the advocate's GTFS zip and JSON files as data and executed nothing.

---

## 0. Corrections to my own first brief

1. **Šmeralova station.** I called Šmeralova (MOLS) "the traffic-oriented station". The operator's page in the advocate's `airzu.html` [verified] describes it as **"městská, pozaďová, obytná"** (urban background, residential). It measures PM10, PM2.5, PM1, PAHs, metals and meteorology, and NO₂ is not in its current programme. It sits in the university dormitory grounds, where construction has affected it since 1 Jul 2025, with an expected end of 31 Dec 2026.
   - The conclusion still holds and is stronger: Olomouc has **no** traffic-site NO₂ monitor in the network, and its second station is compromised until year end.
2. **"Live frost data is not supportable."** This was true of today's feed only. The advocate's cold replay (`cold.json`, 8 Jan 2026, 03–08 UTC) [verified] shows the network was mostly healthy then:
   - all **10 pavement probes** reported plausible sub-zero values, roughly −3 to −10 °C;
   - **7 of 9** air-temperature series were plausible;
   - the exceptions were Fugnerova, already at 125.01 °C, and UPOL.meteostanice at **+9.5 °C with 41 % RH while every neighbour read about −8 °C**, which points to an indoor or heated site.
   - I concede that a credible historical frost replay exists. The decline from January to November is itself evidence, and it helps T7-1 (§4).

---

## 1. T6-1 Frost Queue

### Enhancements that fix my objections (conceded)

| Advocate enhancement | My objection it addresses | Assessment |
|---|---|---|
| A journey earns credit only when every required link is checked **for that profile** and the departure is still reachable. Uses real GTFS: trip `126_1_54_78` at Tržnice 07:38, Fakultní nemocnice 07:45 [verified in `gtfs.zip`, workday service `Prac.dny_0`, flagged `wheelchair_accessible=1`]. | "So what?" and the risk that the objective just restates the existing priority list | **Fixed in part.** A departure-anchored restoration clock goes beyond "stops first". It is the scoring rule I said was undocumented. |
| Compare against the operator's order and shortest-distance-first **at the same budget**. Report kilograms and delayed areas separately. If plausible task durations change the winner, issue an inspection request rather than claim optimality. | Overclaiming optimisation | **Fixed.** Honest framing. |
| The Czech agent only parses and fetches; the solver checks constraints; no public "ice-free" advice. | AI Act framing risk | **Fixed**, provided the pitch wording stays this way. |
| Sell a seasonal planning and after-action module, not replacement fleet software. Renew only on shadow-queue results. | Competing with METIS/Vaisala | **Mostly fixed.** It positions as an add-on. |
| The advocate concedes that the TSMO–Flora contract expired on **31 Mar 2026**. | The buyer chain | **Honest, and it hurts the concept** (below). |

### Wishful parts (with evidence)

1. **The crew-sequence enumeration rests on numbers nobody has.** "Enumerate feasible crew sequences, including travel, treatment time and material limits" needs crew positions, travel times and per-task durations.
   - The only public operational artefact is the city layer `Zimní_údržba_komunikací_view` (5,889 sidewalk segments). TSMO's own page (`zima.html`) [verified] states: **"Barevné rozlišení není rozdělením důležitosti tras, ale typů komunikací a mechanismů… Priorita je určena schváleným operačním plánem."** The colours show machine type, not priority, and there is no data on sequence or timing.
   - The advocate's jury moment uses "simulated task times", so the decisive comparison (bundle beats operator order) would be built on invented durations. [judgment] Experienced dispatchers on the jury will ask where 12 versus 18 minutes for a ramp came from.
2. **"Imports the incumbent's work orders."** I found no evidence that TSMO or Flora keep digital per-task work orders. The contract pays per "kompletní zásah". This is an assumption, not a known feed.
3. **It ignores the asset that needs no assumptions.** The advocate never uses the published maintenance layer. A *plan audit* can be shown with real data alone: does a step-free round trip from Tržnice or Hněvotínská to FNOL cross a `neudržováno` segment (32 km in total), a "dodavatel ručně" segment or the bridge deck? Crew-sequence simulation should sit on top of that audit, not replace it.

### New risks the advocate introduced

- **Mixing time periods.** January weather is laid over the November timetable. That is acceptable only if the demo labels it "scenario". If not, it looks like a reconstruction.
- **No current authorising document.** The 2025–26 plan is the last one published, and the season started on 1 Nov. Any "within the current plan" claim is unverifiable until the 2026–27 plan appears.
- **Worker monitoring.** "Who confirms the last link" brings back per-worker location and time logging at a subcontractor. The advocate does not address GDPR or labour-code limits on employee monitoring.

### Final verdict: **KEEP-WITH-FIXES**

| Pros | Cons |
|---|---|
| Real GTFS departures anchor a concrete "missed tram" story | The objective overlaps TSMO's written priorities (stops, schools, seniors) |
| A credible historical frost replay exists (Jan 2026: 10/10 pavement probes) | Crew times and work orders do not exist publicly, so the sequence comparison is simulated |
| City sidewalk maintenance layer: 392 km, 32 km unmaintained | Contract expired 31 Mar 2026; the 2026–27 plan is unpublished |
| The dispatcher legally owns sequencing | Third "sensors → maintenance" pitch after the 2025 podium |
| Deterministic solver plus inspection-request framing is AI-Act-safe | Last-link confirmation implies worker tracking |

**Most important fix:** lead with a **plan audit on real data**, so the demo needs no invented numbers. Intersect the city's published sidewalk maintenance classes with GTFS stop-to-FNOL round trips and show where an essential journey is broken by design. Run the crew-sequence replay afterwards as a clearly labelled scenario.

---

## 2. T6-2 Bench, Bolt or Bus?

### Enhancements that fix my objections (conceded)

| Advocate enhancement | Assessment |
|---|---|
| **The six-steps exhibit.** FNOL building G sheet [verified, `g.pdf`]: the route from the Hněvotínská stop is marked "bezbariérová: ANO", yet the main entrance has "schodiště o 6 schodech, výška 18 cm… rampa NE, zvedací plošina NE" and "směrovka k alternativnímu bezbariérovému vchodu: NE". | **Concede: this is the best "so what" in the batch.** It shows on an official document that "barrier-free route" does not mean "barrier-free trip". It answers my objection that city officials would only hear their own intuition restated. |
| **Per-owner spending ceilings and separate cost lines**, with no pooled budget assumed. | **Fixes my "three budgets, no common owner" objection** at the modelling level. |
| **Paid disability-advocate walk-through and sign-off**, results by profile, counting time windows rather than patients. | Fixes the health-data and persona objection. |
| **Real line 21 times:** 07:12 → 07:39 and 09:43 → 10:10 [verified: trips `21026_2_44_5121` and `21026_2_85_5090`, service `Prac.dny_3`]. | Real round-trip timing. |

### Wishful parts

1. **The demo stops at "unknown" before it reaches the steps.** The concept's own rule is that unknown is not passable.
   - **Both line 21 trips the advocate chose have a blank `wheelchair_accessible`**, and so do 6,971 of the 8,119 trips in the feed (86 %): bus 4,019 blank versus 300 flagged; tram 2,952 blank versus 848 flagged [verified].
   - Both Hněvotínská stop records have blank `wheelchair_boarding` (the advocate notes this), as do 110 of 375 stops.
   - So for the wheelchair profile, the honest result fails at the *bus*, not at the door. That is honest, but it means the "bench + connection" comparison has no valid result for that profile without a DPMO vehicle-roster check.
2. **"Joint works order" signed by FNOL, DPMO and the city.** FNOL is a state hospital whose capital spending is set by its own and ministry budgets [judgment]. Nothing shows any of the three would co-sign. The advocate also never uses the one existing purchaser I verified: the **Národní program přístupnosti pro všechny**. Its 2028 round accepts route-level *záměry* until **16 Apr 2027**, and it already requires "ucelené bezbariérové trasy". That is the concrete buyer for a round-trip-checked, costed route.
3. **"Engineer-approved crossing-phase option"** is still presented as a costed lever. Without a released signal plan it stays illustrative, which the advocate admits.

### New risks

- **Embarrassing the data provider.** FNOL supplied catalogue dataset #26. Presenting "the hospital ends at six steps" in public without asking FNOL first could cost goodwill. FNOL may also have an unsigned accessible side entrance, which the sheet does not rule out, and that would undo the exhibit live. **Phone FNOL before pitching.**
- **The T6-2 × T5-1 "clinic window" bundle** touches appointment scheduling, which is patient-facing health service. Keep it out of the demo.

### Final verdict: **KEEP-WITH-FIXES, merged with T6-1 into one "complete-journey engine"** (DROP as standalone)

I moved up from a plain DROP because the six-steps exhibit and the per-owner cost lines answer two of my main objections.

| Pros | Cons |
|---|---|
| Verified six-steps contradiction on an official FNOL sheet: the best local exhibit | GTFS accessibility is mostly blank (86 % of trips, both Hněvotínská stops), so wheelchair results are mostly unknown |
| Real line 21 round-trip times | Optimiser and round-trip routing are textbook (OTP plus knapsack) |
| Per-owner ceilings remove the fake pooled budget | No owner has agreed to co-sign; FNOL capital spending is outside the city's control |
| A real funding channel (NPPV 2028, deadline 16 Apr 2027) with a route-level rule | Signal phases and prices remain illustrative |
| Same engine as T6-1, so the build is shared | Risk of embarrassing FNOL; the alternative entrance is unverified |

**Most important fix:** reframe the output as a **draft NPPV route záměr**: a costed, round-trip-checked route with every unverified link listed. Verify with FNOL and DPMO, before the pitch, the alternative entrance and the vehicle accessibility of the two line 21 trips.

---

## 3. T6-3 School Street on Trial

### Enhancements that fix my objections (conceded)

- **Two organisations share the Svatoplukova 65/11 point.** The advocate's catch is correct and useful (my distance analysis also counted both).
- The advocate now **requires co-located, reference-checked, time-resolved NO₂**, rejects uninformative designs, and offers **"the option not to spend the deployment budget"**. That is the honest version, and it concedes my central point: the decisive instrument does not exist yet.
- The advocate's own evidence agrees with me:
  - Šmeralova is construction-affected and is not a control;
  - the real ČHMÚ hourly value is Hejčín NO₂ **4.0 µg/m³**, background and night-time, and the advocate correctly says "keep it off the gate chart";
  - the detector sample is at Fugnerova, about 2 km from Svatoplukova (my school-to-gate distances: nearest device ≈ 1.46 km).

### Wishful parts

1. **The demo's only decision-relevant series is still synthetic.** The real data shown (a Fugnerova count, Fugnerova wind) proves that a join works, not anything about the school. The advocate says so. [judgment] What the jury would see is a pre-registration form plus a simulated result.
2. **The diversion paths come from the team's own route-optimizer, which is uncalibrated.** Its README [verified] says capacities "are **not** calibrated against measured congestion", and its demand comes from Vodafone 2022 presence data. It can suggest Balbínova or Řepčínská as candidates, but carries no evidential weight.
3. **"Pay for defensible decisions including nulls."** There is no sign of a buyer. The city's air office handles permits and LEZ exemptions, and nobody in Olomouc has asked for a school-street NO₂ verdict. The local school-street story is about safety and parents driving.

### New risks

- **"Pupil/resident jury" plus a monitoring budget** involves minors in a public decision game. That needs parental consent and school agreement, and adds organisational weight for no technical gain.
- **The T6-3 × T7-2 combination**, where an audit voucher checks whether the comparison block lies on the diversion path, is good, and it is exactly the merge I proposed. It moves the value into T7-2.

### Final verdict: **DROP** (unchanged)

The surviving core, the value of information, goes to T7-2.

| Pros | Cons |
|---|---|
| Methodologically exemplary: pre-registration, boundary harm, "inconclusive" as a valid verdict | No traffic-site NO₂ anywhere in Olomouc; Šmeralova compromised to 31 Dec 2026 |
| A genuine local trial history (Svatoplukova 2023) | Flagship school ≈ 1.46 km from any traffic device; the demo's key series is synthetic |
| Honest "don't spend" option | Local problem is safety and parent behaviour; regional NO₂ is under the limit |
| Fits the T7-2 value-of-information engine | UK and Czech (ČHMÚ / Senzorvzduchu 2024) evidence already exists; no buyer |

**Most important fix (only if revived):** make it a **traffic-displacement trial at a gate-covered school**, for example FZŠ Holečkova, about 79 m from the Trnkova.Rooseveltova gate. Use real counts as the outcome and treat NO₂ as a funded extension only once real instruments are committed.

---

## 4. T7-1 Signal Black Box

### Enhancements that fix my objections (conceded)

| Advocate enhancement | Assessment |
|---|---|
| **Typed results** (supported / stale / suspect / insufficient) with reason and allowed statement. **Ask-back** on ambiguity. Receipt with as-of clock, input hash and rule version. **Replay over pinned bytes.** | **Fixes "the only output is chat".** This is a real product surface. |
| A **blinded comparison** with a plain tool-assistant, scoring both unsupported-as-current answers **and** needless refusals | Fixes my worry that the product "mostly refuses". Over-refusal is now measured. |
| Three distinct real failure modes, all reproduced in my files [verified]: a 125.01 °C fault value; Tržnice `last_seen` 24 Jul with no series; an empty traffic-gates response (HTTP 200 with `[]`) | Concede: no staging needed. |
| **T7-1 → T6-1 handoff**: "Is the Tržnice bridge icy?" → "no current surface evidence, request inspection". Tržnice.chodník has been silent since 4 Jun 2026 [verified]. | Strong, and it fits the OLC prize. |

### Wishful parts

1. **The "smaller question" substitution brings back the label problem.** The jury moment offers the **80 cm hourly mean** as a safe fallback. But the same key `ds18b20_temp1` is labelled **"80cm"** on meteostanice devices and **"−6cm"** on chodník devices in the latest view, and "80cm_temp" on *both* in the time-series and metadata [verified]. Without steward-confirmed sensor geometry, the system cannot know that the fallback measures 80 cm air temperature. Offering it "with the user's agreement" is still an unverified substitution. The rule must be: **no fallback without confirmed metadata.**
2. **The buyer is still a hope.** The advocate's buyer is "City informatics buys rule authoring with the provider, then a recurring independent acceptance service". EnCLOD ended in 10/2026. No owner, budget line or follow-on contract has been found.
3. **The advocate does not engage with the incumbent's own quality badge.** CITIQ already publishes BRONZE/SILVER/GOLD quality scores with automated Validity and steward verification. The meteorological series is **GOLD, Validity 100 %**, last assessed 30 Apr 2026, while it serves 125.01 °C above its own 100 °C maximum. That is the strongest argument *for* an independent verifier. Leaving it out, the advocate pitches against "Grafana/Golemio" instead of against the actual local incumbent.

### New risks

- **"Supplier test" language with the vendor in the jury's orbit.** CITIQ was an EnCLOD partner. Framed as "supplier fails acceptance", the demo can read as an accusation. The advocate rightly says "not a public allegation", but the demo needs the same care: call it a "found issue, ticket raised".
- **The T7-1 × T3-1 flood "known-at" extension** is scope creep for the stage. The advocate already limits it.

### New evidence for T7-1 from the debate

The **same stations were healthy on 8 Jan 2026 and faulty on 21 Nov 2026** [verified]. Fischerova 200 cm read −6.96 °C in January and 125.01 °C now. Nám. Republiky and Nádraží show the same January-plausible, November-faulty pattern. The vendor badge (assessed 30 Apr) did not change. This is a clean **drift-over-time** story: a static endpoint badge goes stale, while claim-level checks rerun on every answer.

### Final verdict: **KEEP-WITH-FIXES** (closest to KEEP in the batch)

| Pros | Cons |
|---|---|
| Real, unstaged failures: fault value, stale device, empty-200 response, inconsistent height labels | Range and freshness checks are commodity tooling |
| January-healthy versus November-faulty drift, while the vendor badge still says GOLD/100 % | The incumbent vendor already sells quality badges; the fix could happen upstream |
| Typed verdicts, receipts and pinned replay give more than chat | TVARGL won 3rd place plus ICOK and EnCLOD prizes in 2025 on the same feed |
| Clean OLC-prize fit; handoff to T6-1 | Buyer unnamed after EnCLOD ended |
| No personal data; AI Act limited to Art. 50 transparency | The "smaller question" fallback risks unverified substitution |

**Most important fix:** set the demo up as **vendor badge versus claim-level verdict over time**. Show the same station on 8 Jan 2026 (supported) and 21 Nov 2026 (suspect, fault value) beside CITIQ's unchanged "GOLD · Validity 100 %" badge. Every verdict carries a replayable receipt, and no fallback is allowed without steward-confirmed sensor metadata.

---

## 5. Overall ranking after the debate

1. **T7-1: lead pitch.** It is the OLC-prize entry, with T6-1 as its customer story, and I agree with the advocate's recommendation.
2. **T6-1 + T6-2 merged: the civic "complete-journey engine".** Its two exhibits are the plan audit on the city maintenance layer and FNOL's six steps. Its two buyers are TSMO's seasonal plan and the NPPV 2028 záměr.
3. **T6-3: drop.** Its value-of-information core goes to T7-2.
