# L1 · B5 · PROSECUTOR — rebuttal to the Advocate

21 November 2026 · Responds to [L1-B5-advocate.md](L1-B5-advocate.md) · My opening brief: [L1-B5-prosecutor.md](L1-B5-prosecutor.md)

**Verified** = I re-fetched or parsed the source today; all files are in `downloads/B5-prosecutor/`. **Judgment** = my opinion. Nothing downloaded was executed.

### Correction to my own opening brief
- **E6 had the wrong year.** Table 10 of the Olomoucko plan covers **2019–2024**, so the **423 respite users are 2024**, not 2023. The advocate is right. The staff figures (Table 9: 5 services, 107 staff) are 2023. Nothing else in my case depends on this.

### New evidence collected for this round

| # | Check | Result (verified) |
|---|---|---|
| R1 | DPMO GTFS: tram 4 trip `426_5_267_1199` | Fakultní nemocnice **22:32** → Hlavní nádraží **22:47**, on a weekday service. **Advocate's figures confirmed.** |
| R2 | DPMO GTFS: line 42, last call by stop | FN, Ortopedie **15:47**; Fakultní nemocnice 15:52; Pionýrská 15:53. Weekday and holiday service only. **Confirmed.** |
| R3 | FNOL Building C access sheet | "FN, Ortopedie (linka 42)"; single-leaf door, 90 cm; "otevírají se automaticky: **NE**". **Confirmed.** |
| R4 | IDSOK 364 (version valid 14 Jun – 12 Dec 2026), outbound late evening | Olomouc hl.n. has **two** late departures, **22:43** and **22:50**. Štěpánov, kino arrivals are **23:09** and **23:19**, and the column order suggests a further arrival at 23:27 (day type not resolved). Strukov times 08:33, 10:10 and 11:17 confirmed. |
| R5 | CITIQ history, 20 Aug 2026, 11–15 UTC | Fischerova 2 m = **125.01 °C in every hour**, so the sensor has been broken since at least August. The other 8 stations agree closely: **30.6–31.4 °C at 13:00 UTC**. Smetanovy sady (8114b184) shows 31.25 °C. **Advocate's figure confirmed; a quality-checked replay is feasible.** |
| R6 | Zet-My respite page | Clients are **children from age 4 and adults up to 64** cared for at home. The same provider also runs **field (terénní) respite**: staff come to the home, Mon–Thu 12:00–17:00 for 1–2 clients at a time, and Sat–Sun 9:00–18:00 for 1 client. The ambulatory service at Kyselovská takes up to 4 clients. Price 160 CZK/h. [zet-my.cz](https://www.zet-my.cz/odlehcovaci-sluzba/) |
| R7 | GP in Štěpánov | OPL Štěpánov s.r.o. (MUDr. Karczubová, Březecká 256/38) runs a practice in the village. Its site says it is **not accepting new patients until further notice** (via search summary of [praktikstepanov.cz](https://www.praktikstepanov.cz/); I did not open the page myself). |
| R8 | Line 17, Tržnice ↔ Kyselovská | 11:26→11:38, 12:37→12:50 (Kyselovská→Tržnice), 15:31→15:43 and 16:27→16:40. **Advocate's figures confirmed.** |

---

## T5-1 · Access sign-off per works phase

### Point by point
| Advocate enhancement | My ruling | Why |
|---|---|---|
| Re-frame the concept as an access test **before a works phase is approved**, with pass / fail / not checked per access profile | **Concede: this fixes my "who buys, when" objection** | It ties the tool to a recurring decision (each construction phase until mid-2027 and beyond) with a named signatory. "Not checked" as a separate status is the right uncertainty treatment for a geoinformatics jury. |
| A door → check-in chain, using the Building C non-automatic 90 cm door (R3) | **Concede: this strengthens the case** | It is a real barrier in a public source, and the remedy (a door opener or a steward) is cheap and actionable. |
| Line 42 last call 15:47 at FN, Ortopedie (R2) | **Agree; it is the same gap I raised (E3)** | We now agree on the strongest fact in the batch. |
| Mask barrier-outage intervals in #26 and show vehicle-pressure bands only | **Concede partly** | This is correct hygiene. It still does not make a pre-closure log (to 9 Jun 2024) evidence of anything after the closure. The advocate says the right things about #26, but the jury moment ("close the car link: the bus chain survives") needs no gate data at all. #26 is decoration here (Judgment). |
| Live CITIQ query → reject 125 °C → switch to the 20 Aug replay | **Concede feasibility** (R5) | Eight stations agree within ~1 °C, so a quality-checked replay is defensible, and showing the rejected value is a good OLC moment. **Remaining objection:** the replay hour (13 UTC = 15:00 CEST) is when line 42 is on its last runs, and car visitors arrive mostly 07–10h (E2). The heat module answers a weaker question than the door and bus-hours chain. |
| Pilot success = "a bad works or slot proposal changed compared with an ordinary site walk" | **Concede: the right falsification test** | It answers my "competent walk-through" objection by making it the control. |
| Agent turns closure notices into proposed mode/date restrictions | **Wishful** | FNOL publishes a closure notice every few weeks or months. A planner copies one sentence; an LLM adds risk (misread dates) without saving work (Judgment). Keep it as a convenience, not the "AI core". |

### New risks introduced
- **"Sign-off" implies certification.** A paper chain marked "pass" can be read as a compliance statement about accessibility during works. If someone then cannot get in, FNOL holds a document saying they could. The output must be phrased as "evidence for the signatory" and must expire with the works phase. Every pass needs a dated field check, or it stays "not checked".
- **The steward option has an unpriced labour cost.** "Offer a steward instead of another shuttle" needs a staffing cost per hour and a named owner, or it becomes the default answer that nobody funds.
- **Still unaddressed: §36 insurer-paid transport** (my E9). The advocate's "worst-served profile" must exclude people entitled to medically indicated transport, or explicitly include their arrival chain as well, because a sanitka also has to reach the right door.

### Final verdict: **KEEP-WITH-FIXES** (higher confidence than in loop 1)
| Pros | Cons |
|---|---|
| Real, open, verified gaps: line 42 ends 15:47–15:53 on weekdays with no weekend service; Building C door is non-automatic | The gate data (#26) is pre-closure and adds little to the core claim |
| A recurring decision with a signatory (works-phase approval until about mid-2027) | Liability of a "pass"; steward cost unpriced |
| Falsifiable pilot metric against an ordinary site walk | Heat module weakly aligned with arrival hours |
| Heat replay works with visible QA (OLC prize hook) | Patients eligible for §36 insurer-paid transport not separated from the target group |
| No patient data needed | Two buyers (estates vs. clinic schedulers); FNOL has no central booking system |

**Single most important fix:** make the **door-level chain against line 42's service hours** the product: stop → approach → door → check-in, per profile, with pass / fail / not checked. Move heat to an optional module shared with T1-2/T7-1.

---

## T5-2 · "A price and an owner on three minutes at hlavní nádraží"

### Point by point
| Advocate enhancement | My ruling | Why |
|---|---|---|
| A concrete 3-minute connection: tram 4 at 22:47 into the 364 at 22:50 (R1, R4) | **The arithmetic is right, but the problem is wishful** | (1) **It is not the last way home:** the previous tram (22:17 → 22:32) makes the **22:43** departure with an 11-minute margin, arriving at Štěpánov kino at 23:09 (R4). A later arrival at 23:27 may also exist. (2) **The cohort barely exists in the data we have:** FNOL employee car exits at 22h total **262 over 222 days ≈ 1.2/day** (E2). Shift ends cluster at 14–15h and 18–19h, not around 22:15. The car-only caveat stands, but nothing shows a transit-dependent cohort leaving at that time. |
| A "reliability tender" priced as CZK per additional completed trip, with no success probability until logs exist | **Honest, and that is the problem** | Without delay logs or a named cohort every number in the tender is illustrative. The advocate concedes this ("not proof it is the last way home, protected, or regularly missed"). A tender with no demonstrated demand is procurement wording, which is my original charge. |
| The IDSOK 448 holds (10 min at Luká, 5 at Budětsko) are not transferable to 364 | **Agree** | This shows that IDSOK already writes named holds into timetables, which is prior art for the "contract" layer. |
| Mobilitätsgarantie NRW and RMV 10-Minuten-Garantie | **Not addressed** | Those schemes are the productised version of the "fallback ride" (E10). The remaining delta is only the institutional cost split. |
| "Optional, employer-approved release or retiming" of the shift | **A new risk** | Releasing nursing staff a few minutes early changes the handover between shifts, which is clinical and labour-law territory. A transport tool must not propose it as a cheap lever. |
| Merge with T3-3 on an inbound handover | **Agree; this is my recommendation too** | Inbound qualified care-hours is the metric that gives the idea a reason to exist. |

### Final verdict: **DROP** as a standalone concept → merge its costing into T3-3
| Pros | Cons |
|---|---|
| Clean, deterministic demo; the "no covered ride" output is honest | Proposed "last" connection has an earlier alternative (22:43 departure, 11-minute margin) |
| IDSOK already writes holds, so a contract vocabulary exists | Data shows ≈1.2 employee car exits/day at 22h; no evidence of a cohort |
| Through-rider delay accounted for | NRW and RMV guarantees already productise the fallback ride; no delay archive |
| | Funding and liability across FNOL, UPOL and KIDSOK unclear; shift-release lever is clinically risky |

**Single most important fix (inside T3-3):** **show a cohort before you price a guarantee.** Use a volunteered, aggregate shift-end band from FNOL HR, or a KIDSOK missed-transfer log, for one corridor. Without one of them, do not demo a guarantee.

---

## T5-3 · Commission an advice session people can get home from

### Point by point
| Advocate enhancement | My ruling | Why |
|---|---|---|
| Restrict to **non-clinical** advice; add clinical care only with licensing and reimbursement confirmed | **Concede: this removes my licensing objection (E9)** | Social advice is a registered social service with a field form; the licensing barrier is far lower (Judgment on the exact registration terms). |
| Equal paid hours *including staff travel, setup and breaks*; allocate each slot once; return "no feasible rota at this budget" | **Concede: a real methodological fix** | The comparison is now fair and honest about infeasibility. |
| The 08:33 → 08:53 / 09:56 → 10:10 pair; remove the 09:56 bus and the return slips to 11:17 (R4) | **The figures check out, but the problem is manufactured** | The trip times are real, but "too late" depends entirely on the illustrative **10:30 home deadline the advocate set**. With an 11:17 return the same-day trip still works. The drill shows a threshold effect of an assumption, not a service gap. |
| Strukov 38, Pňovice 174 and Štěpánov 720 residents aged 65+ (ČSÚ; I did not re-verify) | **Partly wishful** | If true, a coverage floor for 38 seniors is a real design choice. But **Štěpánov already has a GP practice that has closed its list** (R7). On this corridor the binding constraint is GP list capacity, not the return bus. Line 364 is dense (≈101 trip numbers, E7). |
| Retarget to the documented shortage area | **Not done** | ČPZP lists **ORP Šternberk** as the region's only reduced-GP-access area for 2026 (E8). The advocate kept the Uničov–Štěpánov corridor. |
| Compare against a fixed-site extension with phone booking | **Agree, but incomplete** | Also compare **feeder transport to a fixed site** (5 of 36 municipalities asked for Senior taxi, E6). Field social workers who already visit villages are another incumbent the comparison must beat (Judgment). |

### New risk introduced
- A "bounded document reader" that extracts timetable columns from IDSOK PDFs. The 364 PDF interleaves two operators, day-type symbols and "〈" pass-through marks. My own parsing needed manual column mapping (R4). One misread column puts a non-existent bus into a counted slot. The advocate's own rule (export both legs for every counted slot, planner confirms) must be a **hard gate**, not a courtesy.

### Final verdict: **KEEP-WITH-FIXES** (still weak)
| Pros | Cons |
|---|---|
| Non-clinical scope removes the licensing barrier | Demo corridor is dense and not the documented shortage area |
| Fair equal-hours comparator; "no feasible rota" output | The drill only "fails" against an invented 10:30 deadline |
| Real open timetables and accessibility layer; exact trip legs exported for every counted slot | Štěpánov's binding constraint is a closed GP list, not transport |
| Region and municipalities are a natural buyer | Municipalities asked for Senior taxi; incumbent field services not modelled |

**Single most important fix:** **move the demo to ORP Šternberk villages** and make the jury moment a case where the timetable-aware rota *beats* both a fixed-site extension and a Senior-taxi-style feeder at equal cost. If it cannot win there, drop the concept.

---

## T5-4 · Buy a break, not a vacancy

### Point by point
| Advocate enhancement | My ruling | Why |
|---|---|---|
| Count the carer's **usable uninterrupted break**, including all four travel legs (R8: 4 funded hours → ≤2 h 41 min back at Tržnice) | **Concede: a genuinely good insight** | The arithmetic checks out, and "funded hours ≠ usable break" is a metric a commissioner has probably not seen (Judgment). |
| The example is ambulatory respite at Zet-My, Kyselovská | **Undercut by the provider's own page** | Zet-My runs **field respite** on the same weekday hours (Mon–Thu 12:00–17:00) and at weekends (R6). Field respite delivers the full break at home with no travel legs, at 1–2 clients at a time. The obvious alternative in the comparison is "switch to the field form", which is **staffing-bound**. That brings back my charge: staffing binds and the exchange cannot create workers. |
| Use synthetic requests and calendars; providers sign constraint cards | **This confirms my charge 1** | Every deciding input stays synthetic. There is still no open measure of unmet respite demand: refusals are reported by form (E6), not by service type. |
| Buyer = Region/ORP commissioner at the next block purchase | **Agree on who, doubt on why** | That decision is already made in the network and annual action-plan process (KISSoS). The tool would need to change a past purchase in the advocate's own private replay test, and nobody has offered to run that replay. |
| Target group | **New limit** | Zet-My serves children from 4 and adults up to 64 (R6), so the senior, ageing-driven respite demand is outside the example. Its scope is narrower than the pitch implies. |

### New risks introduced
- **Carer location data.** Modelling "all four legs" means knowing where the carer goes during the break and where the family lives. That is more personal data than the original concept needed, and it is linked to a disabled dependant (GDPR Art. 9 context). It needs explicit consent and a DPIA, even in a pilot.
- **Bias toward ambulatory respite.** Optimising "usable break by transit" can push families toward the service form that fits buses, when field respite might suit them better. The tool must show the field form as a comparator.

### Final verdict: **DROP** as a product; **keep the "usable break" metric**
| Pros | Cons |
|---|---|
| Strong new metric: funded hours ≠ usable break | All deciding inputs synthetic and special-category |
| Transport legs are real and verified | The provider's own field form removes the travel problem, so staffing binds again |
| Clear commissioner exists | Example provider's scope excludes seniors |
| | New carer-location privacy load; no commissioner has offered to replay a past purchase |

**Single most important fix (if anyone revives it):** first get **two providers' anonymised refusal and unused-hour logs by service form** and show that *timing or travel*, not staff, blocks a material share. Until then, publish the "usable break" metric as a commissioning note attached to T5-3 or T3-3, not as a tool.

---

## Final scoreboard

| Concept | Loop-1 verdict | Final verdict | Moved by | Most important fix |
|---|---|---|---|---|
| T5-1 | KEEP-WITH-FIXES | **KEEP-WITH-FIXES** (stronger) | Works-phase sign-off framing, the Building C door, falsifiable pilot metric | Door-level chain against line 42's hours; heat optional |
| T5-2 | DROP | **DROP → merge into T3-3** | Nothing; the 3-minute example has an earlier alternative (22:43, 11-min margin) and no visible cohort | Show a cohort before pricing a guarantee |
| T5-3 | KEEP-WITH-FIXES (weak) | **KEEP-WITH-FIXES (weak)** | Non-clinical scope and the equal-hours comparator | Move the demo to ORP Šternberk; beat the fixed-site and Senior-taxi alternatives |
| T5-4 | DROP | **DROP; keep the metric** | "Usable break" is good, but the provider's own field form brings staffing back as the binding constraint | Get refusal and unused-hour logs before building anything |

**Merges we agree on:** T5-1 × T1-2 × T7-1 (shade and sensor quality as modules); T5-2 → T3-3. **My extra merge:** T5-1 × T6-2, because both build the same stop-to-door round-trip graph.
