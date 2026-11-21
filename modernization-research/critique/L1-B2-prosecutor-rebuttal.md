# L1 · B2 · Prosecutor rebuttal to the Advocate

*21 Nov 2026 · Responds to [L1-B2-advocate.md](L1-B2-advocate.md) and builds on [L1-B2-prosecutor.md](L1-B2-prosecutor.md).*

I re-checked the Advocate's key data claims today. My new files are in `downloads/B2-prosecutor/` (`citiq_latest.json`, `holice_rain_202406.csv`, `holice_rain_202409.csv`). I also inspected the Advocate's own files in `downloads/B2-advocate/` without executing anything. **Verified** means I reproduced it myself. **Reported** means I saw it in news or a search summary but didn't open the primary source. **Judgment** marks my opinion.

## Fact-check of the Advocate's new evidence

| Advocate claim | My check | Effect |
| --- | --- | --- |
| Holice 10-min rain: 14.5 mm at 17:30 UTC on 26 Jun 2024 | **Verified.** The sequence is 14.5, 11.1 and 8.5 mm (17:30–17:50Z), so **34.1 mm in 30 min**. News **reports** pluvial impacts in the city that evening: cellars at Černá cesta and Táboritů, the U Podjezdu underpass flooded, inlets overwhelmed ([REJ](https://olomoucky.rej.cz/clanky/zpravy/3415-kroupy-prutrz-mracen-i-vitr-hasici-museli-cerpat-vodu-ze-sklepu-a-garazi-resili-i-pozar), [Deník](https://hranicky.denik.cz/zpravy_region/olomouckym-krajem-postupuji-bourky-lakou-stromy-zaplavuji-cesty-20240626.html)). By contrast, the September 2024 Holice maximum was only 1.5 mm/10 min. | **Weakens my T2-1 objection #4.** Olomouc does have a recent, documented pluvial event. The gauge is ~4 km from Černá cesta, so this is one point measuring a convective cell. |
| CITIQ Fischerova 200 cm shows **125.01 °C** | **Verified, and it's worse than stated.** **5 of the 10** devices with that sensor report 125.01 °C / 100.006 % RH in the latest view: Fischerova, Tržnice, Nádraží, Nám. Republiky, Fugnerova. In the 1-day hourly history, **101 of 225** `200cm_temp` points are above 100 °C. Tržnice was last seen 24 Jul 2026. | A real and valuable data-quality finding, with consequences below. It isn't a flood signal. |
| #03 Chomoutov 962 day / 1,056 night | **Verified** (`PopGrid_Denni`, `PopGrid_Nocni`). The same record also gives `obyv_vek_celkem` = 1,094 and `obyv_sum` = 1,329. | So the layer holds three different population totals for one zone. That supports the Advocate's "bracket, don't count" stance. |
| Kam dojíždíme Šternberk → Olomouc 1,357 | **Verified** (OID 625; `Po_Pa` 1,166; tagged "pouze nejsilnější proud"). | A real corridor, but it counts all commuters in autumn 2021. |
| Train 3816 Šternberk 09:11 → hl. n. 09:26; DPMO trip `126_3_106_198` 09:34 → Envelopa 09:37 | **Plausible and partly verified.** 3816 appears in the line 290 PDF text, with Šternberk at 9:09/9:11. The GTFS trip exists and runs **Saturdays only** (`Soboty_1`, line 1 to Nová Ulice). | The connection is decorative: a Saturday 09:37 arrival at a university campus is neither a care site nor a typical shift change *(judgment)*. |
| Region plan table 4.16 (seniors per direct-care FTE) | **Verified.** ORP Olomouc has **130 FTE** across field and day services for **34,707** seniors (266.1 per FTE). | It's a planning KPI, not a shift metric. It also shows how small the workforce is, which strengthens my re-identification objection. |
| Blackout brief included substitute feeding for disadvantaged groups | **Verified** in the city article text ("organizace náhradního stravování pro znevýhodněné skupiny"). | A pro for T3-2. |

---

## T2-1 Sponge Swap

**Concessions**
- **So-what (my objection #4) is partly fixed.** A 34 mm/30 min cloudburst with city flooding in June 2024 is a real, recent and local hook. I withdraw "wrong mechanism" for pluvial cases. It still applies to the September 2024 backflow.
- **"No award" and "sell survey design if there's no baseline"** are honest exits. They answer my fear of fabricated hydraulics on stage, provided the demo really ends that way.
- **Deferring the holdback when attribution is impossible** is the correct response to the Shepherd Creek result.

**Wishful**
- **"Route through the same catchment model."** There is no current model to route through. The city's KVH page says the 2016 update *didn't recompute* the models. The Advocate's demo uses "explicitly fictional connections, prices and capacities", so every L/s on the outlet curves is authored. The geoinformatics juror will ask where the curve comes from. The answer is "we made it up", even with good labelling.
- **Prior art isn't answered.** The Advocate still cites only SWMMLIDopt, Somerset and RAINMESH. Shepherd Creek (reverse auction ranked by benefit per cost), Philadelphia GARP (aggregated bundles) and RESILIO (networked roof storage dispatched before storms) go unaddressed. The claimed invention, "a bundle-level award and acceptance rule", is close to GARP plus a downstream constraint.
- **The buyer.** "City capital works buys a one-catchment options appraisal" describes an ordinary engineering study. A Czech consultancy with SWMM or Mike Urban sells that. *Judgment:* the auction framing adds nothing to that purchase.

**New risks the Advocate introduced**
- **The "bid-changing field check" is T7-2.** That's *Missing Map Bounty — pay for the observation that can change a decision*. Two pipeline concepts now claim the same value-of-information idea.
- **The shade and accessibility tie-break** uses #03 thermal fields as "screening context". That pulls in T1-2 territory and invites an opaque multi-criteria score the Advocate itself warns against.

| Pros | Cons |
| --- | --- |
| Real, documented pluvial event on 26 Jun 2024 with a verified 10-min record | One gauge for a convective cell; no flow gauge; no current network model |
| Honest "no award" exit; teaches peak synchronisation visually | Hydraulic outputs are authored on stage |
| Fits sponge-city policy; SECAP admits the indicator gap | Missed prior art (Shepherd Creek, GARP, RESILIO, CWP) covers the auction and bundle core |
| Survey-design fallback is sellable | That fallback duplicates T7-2; brownfield lease duplicates T4-2 |

**Final verdict: KEEP-WITH-FIXES only as a module, either the stormwater check inside T4-2 or the hydrology case for T7-2. Still DROP as a standalone pitch.** This is an upgrade from my L1 verdict because of the 26 June evidence.
**Single most important fix:** anchor on the **26 Jun 2024 cloudburst** and the reported flooded locations. Get one **operator-confirmed drainage link or node** for that sub-catchment from Moravská vodárenská or the KVH generel. Without it, present only the "which survey changes the award" output, not flow curves.

---

## T3-1 Morava Rewind

**Concessions**
- **Separating observed, publication, receipt and exercise-release times, and calling it a "public-evidence replay with synthetic delays, never a grade for real responders"**, fixes my receipt-log and hindsight objection as far as it can be fixed.
- **Locked decisions plus the near-miss replay where early staging starves another district** directly answer "don't reward always act first". This was my strongest worry about the metric. It is partly fixed: the near-miss is synthetic, but it does let the metric discriminate.
- **Showing 492 cm (report) and 493 cm (archive) side by side** is good provenance practice. I verified both.
- **The live-sensor hook exists after all.** I wrote that "no B2 concept has a live-sensor AI hook". That was true for water signals. The Advocate found a legitimate one: sensor-validity vetoes. With half the 200 cm channel reporting a 125 °C fault code, an agent that refuses a broken reading is a sharp OLC demo. I concede the point.

**Wishful**
- **The temperature card is irrelevant to the flood decision.** "Can I put the current 2 m air temperature on the shift card?" is grafted onto a flood exercise. Nothing in the decision under test depends on air temperature. The Advocate's own combination table admits the overlap with **T7-1 Signal Black Box**. The validator belongs there. In T3-1 it's an unrelated second demo.
- **The low-contrast case isn't addressed.** The city report calls 2024 a Q10 event with no significant citywide damage. The Advocate still replays only 2024, with a fictional closed link. It doesn't use the 1997/2006 events or the real 2024 injects I identified (Litovel well-field power loss, the Ostrůvek children's home outage, the Neředín humanitarian air hub). Real injects beat fictional ones in front of the City and Region jurors.
- **"Sell City/ORP a facilitated comparison per exercise."** HZS designs the exercises and PRACTIS/POSIM is already in the region. POVODEŇ 2026 ran two days ago without this tool. The buyer case is still a judgment call with no evidence of demand.

**New risks**
- **Exposing that half the city's CITIQ network returns fault values, in front of the City and OLC jurors.** *Judgment:* this is either the most useful finding of the weekend or an embarrassment for the sponsor. Frame it as a constructive data-quality receipt, and tell the data owner before going on stage.
- **Two-player plus Wi-Fi-off plus print plus bilingual cards plus live agent** makes the demo complex to run, with many failure points for one pitch.

| Pros | Cons |
| --- | --- |
| Best verified data in the batch: gauge, quoted forecast vintages, day-by-day report, #03 brackets | 2024 was Q10 with no significant damage, so a replay of a success has low contrast |
| Forecast-vintage error (501 cm Sun → 480 cm Tue eve → 493 cm Tue early) is genuine decision-under-uncertainty material | n = 1 real event; the discriminating near-miss is synthetic |
| Honest provenance and "never grade real responders" framing | Crowded: PRACTIS/POSIM, Síť Krize/GINA, POVODEŇ 2026 |
| Sensor-veto gives a real OLC hook | That hook is unrelated to flooding and duplicates T7-1 |

**Final verdict: KEEP-WITH-FIXES.** This is the batch lead, and I agree with the Advocate on that.
**Single most important fix:** replace fictional injects with **real 2024 events from the city report** (Litovel source outage, Ostrůvek power loss, airport hub demand). Add **one second event** (2006 or the Q20 footprint) so the rule comparison isn't n = 1. Move the 125 °C validator to T7-1, or show it only as a 20-second "receipt" aside.

---

## T3-2 Canteen Island

**Concessions**
- **"Another hot-kitchen shift vs pre-positioned no-cook stock plus assisted handout, for the same budget"** is a genuine, purchasable trade-off. It's better than my "dependency check" framing because it ends in a spend decision.
- **"Start from premises, not register rows"** accepts my 98/22 finding and the duplicate-record problem. The Advocate's independent count matches mine.
- **A max-min objective with a throughput baseline**, plus the reveal "who misses a meal while stock remains elsewhere", has real wit. Physical meal tokens will land with a jury.
- **The blackout brief verifies the city is interested in substitute feeding.**

**Wishful**
- **The statutory plan is ignored.** The Advocate never mentions the regional *plán nouzového přežití obyvatelstva* (vyhl. 328/2001, příloha 1 C), which legally covers emergency food supply and is held by HZS kraje. "No parallel ordering system" is not the same as "feeds the statutory plan". Until the pitch says how it plugs into HZS's plan, the Region juror will see a duplicate.
- **"Recurring availability fee conditional on periodic tests."** In my verified data, 69 of Olomouc's 120 catering records are city-founded and 23 region-founded. A city paying an availability fee to its own contributory organisations is an internal budget transfer, not a market. The real counterparties for paid standby are UPOL SKM and the 21 private-sector records, which is a much smaller pool.
- **"AI extracts proposed constraints from a signed capability sheet."** No such sheets exist yet. Building LLM extraction for documents nobody has written is a solution looking for an input. It adds AI Act transparency duties and a hallucination gate for no evidential gain, since one manager could just fill in a form.

**New risks**
- **"Lead with Canteen Island for a first paid pilot."** The Advocate names no budget line. The MPSV area-C subsidy I found is for social-service providers, not canteens. *Judgment:* the first pilot is more likely to be unfunded exercise time from HZS or the city than a paid contract.
- **Using real kitchens on the board.** Even with fictional capabilities, showing a named school canteen "failing" can read as a public weakness claim. The Advocate guards against this, correctly.

| Pros | Cons |
| --- | --- |
| Verified open layer with coordinates; 98 of 120 can't cook, a crisp truth | Statutory feeding plan (HZS) not addressed, so it looks like a duplicate |
| Clear spend trade-off (hot shift vs no-cook stock) with an equity objective | Availability-fee market is mostly the city paying itself |
| City brief lists substitute feeding; jury-friendly token demo | LLM constraint extraction has no input documents |
| Combines cleanly as the scored unit inside T3-1 | Olomouc needed no mass feeding in 2024; capacities are all synthetic |

**Final verdict: KEEP-WITH-FIXES, as the service unit scored inside T3-1** (the Advocate's own "within B2" proposal, which I endorse). Not standalone.
**Single most important fix:** position the output explicitly as **an input to HZS's plán nouzového přežití feeding annex**, i.e. "a tested capability line per premises". Get one real line from UPOL SKM (Menza 17. listopadu or Holice). Drop the LLM extraction.

---

## T3-3 The Missing Shift

**Concessions**
- **Real corridor, real train, real GTFS join.** The Advocate did the plumbing I called unrewarded, and the Šternberk corridor and train 3816 are real (verified).
- **"Next feasible connection and late arrival, not a whole shift lost"** fixes an over-claim I would otherwise have attacked.
- **The lender-floor rejection ("lend a worker, reject the rescue if it creates a deficit") and the break-even band** are the right mechanics. "Ask the providers one more question" is an honest output.

**Wishful**
- **The connection doesn't match the problem.** The demo transfer arrives at **Envelopa, a university campus, on a Saturday at 09:37**. That is neither a care-site arrival nor a plausible shift start *(judgment: care shifts typically change early morning, afternoon and night)*. The one concrete anchor the Advocate added doesn't touch care.
- **Provider data still doesn't exist.** All staffing stays fictional. "Ask for aggregate role-by-shift bands" is a request, not data. Verified table 4.16 gives **130 FTE of direct care** for the whole ORP Olomouc across four service types. Any per-provider, per-role, per-shift band will contain single-digit counts, so "aggregate" offers little protection in practice. The GDPR objection stands.
- **The causal premise is still unevidenced.** The Advocate offers no incident in which a transit cancellation, rather than sickness, snow or roads, left care uncovered in Olomouc. "Only fund this if correlated loss changes the standby agreement" concedes that nobody knows whether it does.

**New risks**
- **The T3-3 × T5-1 combination (FNOL appointments × qualified team)** bolts hospital clinical staffing onto social-care staffing. That's two regulators and two rostering systems, which makes the concept more complex, not more convincing. The Advocate itself warns credentials don't transfer.
- **Cross-employer lending as the headline rescue** puts a labour-law question (employer of record, liability, qualification recognition) at the centre of a data pitch.

| Pros | Cons |
| --- | --- |
| Right unit (qualified hours, not delayed commuters) | No provider data; small workforce (130 FTE, ORP) makes bands identifying |
| Real corridor and GTFS/PDF join demonstrated | Demo connection is Saturday-to-campus, not care |
| MPSV 2026 area-C subsidy is a funding route | No evidence transit loss is the binding failure mode |
| Lender-floor and break-even mechanics are sound | Overlaps T5-2/T5-4; lending is a legal problem, not a data one |

**Final verdict: DROP as standalone; merge into T5-2 (Buy the Last Connection) as its disruption stress case.** Unchanged.
**Single most important fix:** before any build, obtain **one** documented Olomouc-region incident, or **one** willing provider's aggregate shift and commute-mode answer, showing that transit disruption actually uncovers care shifts. Without it the concept has no premise.

---

## Where the Advocate and I now agree
- **The lead project is T3-1, with T3-2 as its scored service unit.** One exercise clock, one counterfactual, no four dashboards.
- **T2-1 × T4-2 is the right home for stormwater**, and T3-3 does not stand alone.
- **AI must never be on the decision path.** The deterministic solver owns results, and the language model only checks provenance or drafts approved text.

## Remaining disagreement
The Advocate would put a **live CITIQ temperature veto** inside the flood demo. I'd put it in **T7-1** and give T3-1 a provenance checker for *its own* evidence (ČHMÚ vintages), so the AI checks something the decision actually uses.
