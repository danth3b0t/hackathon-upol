# L1-B1 — Prosecutor rebuttal (debate round)

**21 Nov 2026 · responding to [L1-B1-advocate.md](L1-B1-advocate.md) · my opening brief: [L1-B1-prosecutor.md](L1-B1-prosecutor.md) (verification items V1–V16 are cited from there).** **[judgment]** marks opinion. New downloads are in `downloads/B1-prosecutor/` (data only; nothing executed).

## 0. New checks made for this round

| # | Check | Result |
|---|---|---|
| R1 | Advocate's CAP message [`alert_cap_50_281133.xml`](https://opendata.chmi.cz/meteorology/weather/alerts/cap/alert_cap_50_281133.xml), saved as `cap_50_281133.xml` | **Confirmed.** Sent `2026-06-28T13:33:15+02:00`, msgType `Update`. Block *Extrémně vysoké teploty*, severity `Extreme`, area "Olomoucký kraj (Hranice, Lipník nad Bečvou, **Olomouc**, Prostějov, Přerov)", onset 28 Jun 13:30, **expires 30 Jun 00:00**. The same message carries *Žádná výstraha před teplotou* for "Olomoucký kraj" from **30 Jun 00:00 to 20:00**. I did not check later messages. |
| R2 | Advocate's Fischerova value (`NHxfjGZWyWSTP8a6FLkZJG`, `200cm_temp`, 20:00 UTC on 28 Jun) | **Confirmed: 30.87 °C** (hourly mean) in my own `citiq_20260628.json`. In June this channel was plausible. In August it was at the 125 °C sentinel (V2), and the advocate's latest-value snapshot shows 125.01 °C. So the same channel moved from valid to failed within one summer. |
| R3 | Warning coverage vs observed tropical nights (R1 × V3) | QC'd network-median night minima were ≥20 °C on the evenings of 26, 27, 28, 29 **and 30 Jun** (V3). The 30 Jun evening falls *after* the extreme warning expired, inside a period this message marks as "no temperature warning" (at least until 20:00). **A warning-only trigger would have missed at least one tropical night of the episode.** |

R3 helps the advocate and I concede it below. R1 also shows the 28 June replay predates the new HHWS (V4, from 1 Jul 2026), so the demo uses the *legacy* warning type. That is fine for a replay, but the pitch should say so.

---

## 1. T1-1 Night Shift Reserve

### Point-by-point
| Advocate enhancement | Ruling | Why |
|---|---|---|
| Low/high uptake scenarios; compare at equal budget with ordinary hours and one extended library shift | **Partly fixes my objection 1/3.** Concede. | This is the comparison I asked for. **Still missing:** a *non-seat* alternative (outreach calls/visits, Paris-REFLEX-style), and an uptake anchor. Without one, "low/high" is arbitrary. Use Barcelona's 7.7% annual use with 98% within 10 min (V9) as the sobering low end. |
| Hosts quote two prices (standby vs activated); "extra Kč to keep the service floor after one host fails" | **Genuine improvement.** Concede. | It turns a coverage map into a priced preparedness contract, which is what a duty officer buys. Of all the enhancements it gets closest to an invention. |
| Count only seats in a measured-cool room with a verified step-free entrance and a way home; report "no feasible backup" | **Correct, but wishful on data.** | No catalogue source has indoor temperatures, entrance audits or staff rosters; the advocate labels all of these as exercise inputs. The demo therefore proves arithmetic, not feasibility. That is acceptable only if it is said out loud. |
| Live Fischerova 125.01 °C as the "jury test" | **Fixes my QC objection (V2).** Concede. | A real fault beats a planted one. R2 also shows the channel was fine in June and failed by August, which is a nice story about drift. |
| Agent retrieves warning and #08 series; solver does the arithmetic | **Fine, but R3 gives the sensor a real job.** Concede more than I did. | Observed nights outlasted the warning (R3). A QC-gated observation trigger therefore adds decision value the national warning lacks. That answers my "sensor sits below HHWS in authority" objection. |
| Door counts, turnaways, outreach to non-users; renew only if better than the simpler arrangement | **Good evaluation design.** | It doesn't answer the evidence gap on health benefit (V8), but it does make the pilot falsifiable. |

### New risks introduced
- **Coordinate defect in #14.** The advocate found `Lat=17,2635; Lon=49,5924` for 17. listopadu 12, i.e. axis-swapped. Routing on uncleaned #14 would put a host in Somalia. **[judgment]** It needs the same QC gate as the sensors.
- **Time-mixing.** A November GTFS (valid 15 Oct–12 Dec 2026) on June weather means the "way home" check runs on the wrong service calendar. Evening and summer frequencies differ, so it must be labelled clearly or a summer-dated feed used ([Mobility Database archive](https://mobilitydatabase.org/feeds/gtfs/mdb-1901) is cited in T4-2).
- **Scope creep via T1-1 × T3-2 (Canteen Island).** The shared-resource constraint is clever, but a second service ledger doubles the fixtures. Keep it as a talking point, not demo scope. **[judgment]**

### Final verdict: **KEEP-WITH-FIXES** (stronger than in my opening)
| Pros | Cons |
|---|---|
| A real, dated episode: CAP extreme warning for ORP Olomouc (R1) and a 5-night tropical run (V3) | Health benefit of cooling centres is unproven (V8); use is low even with near-universal access (V9) |
| Sensor adds information beyond the warning: tropical nights outlasted it (R3) | All capacity, indoor, entrance and cost inputs are exercise data |
| Priced backup ("Kč to keep the floor after a failure") is a sellable, novel framing | Small seasonal market: about 4 episodes and about 12 nights in 2026 (V3) |
| Real live-data fault (125 °C) is the ideal OLC-prize demo (V2, R2) | Night travel by frail residents is doubtful; there is still no daytime list in Olomouc (V12) |

**Single most important fix:** put an **uptake-anchored, non-seat alternative on the same budget frontier**. That means outreach calls, a daytime-only network or extended hours, with uptake bounded by evidence such as Barcelona's 7.7%. The tool must be able to say "don't buy evening seats; buy calls". Otherwise it is a seat optimiser for seats nobody uses.

---

## 2. T1-2 Shade on Warranty

### Point-by-point
| Advocate enhancement | Ruling | Why |
|---|---|---|
| Two separate findings: (1) geometric coverage, (2) radiant change; queue-weighted benefit is "planning benefit, **not** a supplier obligation"; verifier pay not contingent on a pass | **Mostly fixes my "contractually toxic" objection.** Concede. | Only (1) binds the supplier, and it is deterministic, which is what I asked for. **Residual:** the advocate still sells (2) as an acceptance-style finding. At ~220k CZK per shelter (V6), a calibrated paired-globe campaign is disproportionate unless it is a UPOL research protocol. **[judgment]** |
| Per-window minimum shaded fraction; measured glass transmission; show the worst failing time and place | **Fixes my "glass rendered opaque" concern.** Concede. | That is good engineering. It also proves my point: once glass transmission is measured, the city's standard **glass roof** (V7) will fail most windows. The fix is the spec, not the warranty. |
| "Did we buy shade?" document assistant highlights the roof sentence and drafts a clause | **Wishful as an AI showcase.** | The order is a short PDF (V6); the roof sentence is found by Ctrl-F. An LLM extraction over one document isn't a credible "technical implementation" point for the jury. It scales only to a corpus, e.g. all shelter or tree orders in the [Register of Contracts](https://smlouvy.gov.cz/) for SMOl, which the advocate doesn't propose. **[judgment]** |
| Six GTFS points named Envelopa; verify kerb before attaching trips | **Honest, and it adds a risk.** | Stop-to-asset matching is manual. That is fine for one stop, but a citywide version needs RÚIAN or a field survey per shelter. |
| ICOK service "per asset tested plus retests" | **Wishful on market size.** | About 130 shelters citywide, maintenance about 1.5–2 M CZK/yr, orders one at a time (V7). Per-asset testing revenue in Olomouc is a rounding error. The business case only works as a **one-off citywide retrofit ranking** or a national spec template. **[judgment]** |
| T1-2 × T7-2: pay for the field observation that could flip the award | **Good combination.** Concede. | It costs little, makes the field check decision-driven, and gives students a paid role. |

### New risks introduced
- **Reference sun + November GTFS.** Posing 20 Nov departures (16:05, 16:07) under a "reference summer sun" mixes calendars. Summer timetables and sun azimuth at 16:05 differ, so it must be labelled or done on a summer feed.
- **Accessibility auditor in the critical path.** This is right ethically, but it adds a party whose sign-off has no budget line today. **[judgment]**

### Final verdict: **KEEP-WITH-FIXES**
| Pros | Cons |
|---|---|
| Verified local gap: no heat or shade criterion in the shelter concept; glass-roof standard (V6, V7) | The geometric endpoint is deterministic: a design-review rule, not a warranty product |
| Pure geoinformatics, no personal data, reproducible; strong fit for the UPOL juror | Tiny local asset base (~130 shelters), so weak ICOK business case per asset |
| Separating geometric (binding) from radiant (evidence) findings is now contract-safe | Radiant field test is underpowered and costly relative to a ~220k CZK asset |
| "Bigger roof loses when the shadow misses the accessible bay" is a memorable demo | The document-AI step is trivial on a one-page order |

**Single most important fix:** make **geometric shade at service times the only binding endpoint, and run it citywide over all existing shelters as a retrofit ranking** (glass roof → fritted/opaque, add a tree), with the clause template as a by-product. Demote radiant measurement to an optional research protocol.

---

## 3. T1-3 Heatwave Bus Dividend

### Point-by-point
| Advocate enhancement | Ruling | Why |
|---|---|---|
| Concrete window: 377 at Tržnice plocha 16:52 → route 16 from *Tržnice* 16:57/17:12, different boarding points | **Honest and useful.** | It also **confirms my objection 2**: there are five minutes to *cross*, so a cool room cannot be on the path of a successful transfer. The advocate concedes this ("a cool room … cannot make that connection successful"). |
| Hold arithmetic: `13 × rescued > 2 × delayed` | **Correct, but it isn't about heat.** | This is the standard hold/no-hold trade-off from T5-2 (and the real-time connection-control literature cited in [T5 triage](../triage/T5.md)). Heat enters only as a weight on waiting minutes. The decision has no heat-specific content. |
| Shadow mode: tally anonymous transfers, time the crossing, get a host quote and crew sign-off | **Good, and it concedes the data gap.** | It confirms that loads at the connection are unknown today (my objection 1). The deliverable for the first season is "count here first", which is a survey plan, not a tool. |
| Municipal OD 385/303 "makes the corridor worth testing" | **Wishful.** | All-mode daily municipal totals from 2022 can't single out *one* connection among many. A corridor with 303 daily commuters across modes could have a 377-to-16 transfer volume of anywhere from near zero upwards. **[judgment]** |
| Advocate's own fallback: "fold the analysis into T5-2" | **Agreed.** | On merit, both of us land on the same place. |

### New risks introduced
- **The 377 source is a dated diversion timetable PDF** (advocate's own words), not a stable service. A demo built on a temporary diversion can be invalid by summer.
- **"An extra trip may cost a whole duty."** This is the advocate's own admission, and it makes the extra-trip option rarely feasible on heat days, when crews and fleet are most stretched.

### Final verdict: **DROP (fold into T5-2 as a heat-day scenario)**
| Pros | Cons |
|---|---|
| Real dated connection and real arithmetic; honest framing | The room can't rescue a connection (advocate concedes), so the heat-specific action vanishes |
| A cross-operator frontier is uncommon | Hold logic duplicates T5-2; no connection-level demand data |
| Shadow-mode survey is a cheap, honest first step | Depends on a diversion timetable PDF and November GTFS |

**Single most important fix (if anyone revives it):** reframe around the heat lever DPMO actually controls daily: **assign the 10 AC buses and 18 AC trams (V13) to lines and blocks by exposed passenger-minutes on warning days**. Otherwise keep it as a heat weight inside T5-2.

---

## 4. T4-1 Night Commons

### Point-by-point
| Advocate enhancement | Ruling | Why |
|---|---|---|
| Housing concept OP 3 life-cycle cost analysis as the decision hook; KO17 in #14/#15 as plausible pilot owner and baseline | **Real improvement on "who buys".** Concede. | It ties the test to a named appraisal process. #15 is 2020–22 utility totals, useful as context only, as the advocate says. |
| Staggered rollout across comparably exposed rooms, common weather, prior-day heat | **Partly fixes the comparison objection.** Concede. | Stepped-wedge designs are the right tool. It doesn't fix **season mismatch** (objection 3): term-time residents leave around the end of June, and from 30 Jun–1 Sep dorm rooms turn over as short-term summer accommodation (V16). Staggered cohorts need stable occupants across July–August, which they won't have. |
| Immediate support regardless of study arm or consent | **Good ethics.** | It also implicitly recognises the statutory duty (next row). |
| "**Do not claim a legal Czech comfort standard**" | **Factually wrong, and the most consequential error in the advocate's brief.** | Vyhláška 43/2025 Sb. sets *t*g 20–28 °C for *ubytovací zařízení*. If the average indoor temperature exceeds the maximum on more than two consecutive days, the operator must reduce heat load, "zejména pobytem v tepelně nezatíženém prostředí" (V5). A locally "agreed threshold" can't override that. **[judgment]** Whether *koleje* fall under §13(1) as ubytovací zařízení should be confirmed with KHS, but it is likely. |
| Temperature-only loan loggers, local deletion, steward-held rosters | **Privacy design fine; the instrument is wrong for the legal metric.** | The legal metric is globe temperature (*t*g). Air loggers produce evidence that is weak where it would matter, and an independent steward is still unnamed and unfunded (V15). |

### New risks introduced
- **Liability trap for the buyer.** Under 43/2025, a logger showing >28 °C for 3 days is evidence of a breach that already obliges SKM to act. A trial that "fails the agreed target" may simultaneously document non-compliance, so the rational landlord declines the pilot. **[judgment]** The advocate's framing as a voluntary, negotiated remedy hides this. It should be faced openly: it is a *compliance* tool, which is a stronger buyer reason but a harder sign-off.
- **Two thresholds.** An agreed comfort threshold that differs from 28 °C *t*g creates a confusing dual standard for tenants and estates.

### Final verdict: **DROP standalone → MERGE into T1-1** (unchanged, but with a clearer path back)
| Pros | Cons |
|---|---|
| Careful custody design (local reduction, fixed cohorts, abstain) | Advocate's "no legal standard" is wrong. 43/2025 already sets the limit and remedy for accommodation, so the "warranty" novelty shrinks |
| Concrete appraisal hook (housing concept OP 3) and a named dorm (KO17) | Season mismatch: peak heat falls in summer turnover (V16); staggered cohorts unstable |
| Real gap: EnCLOD heat tools are outdoor-only | No local indoor data; present-day incidence unverified (advocate concedes) |
| Statutory remedy gives a legal buyer motive | Air loggers ≠ *t*g; steward unfunded; consent imbalance with a public landlord (V15) |

**Single most important fix:** rebuild it on **43/2025 Sb.**: the *t*g instrument, the 28 °C limit and the >2-consecutive-day rule. Pilot it where occupants are present in July–August, e.g. a municipal senior-housing block or a dorm wing reserved for long-stay summer residents, and route its "cooler space" remedy to **T1-1 seats**. Without a stable summer cohort, there's nothing to test.

---

## 5. Where we now agree, and where we still disagree

| Topic | Status |
|---|---|
| T1-1 is the OLC-prize lead; the 125 °C live fault is the demo moment | **Agree** |
| Live observations add decision value beyond the warning (R3) | **Agree** (prosecutor concedes) |
| T1-3 folds into T5-2 | **Agree** (the advocate's fallback = my verdict) |
| T4-1 remedy → T1-1 seat | **Agree** (both briefs propose it) |
| T1-2 as the "lead" pitch | **Disagree.** The binding part is a deterministic design rule over ~130 assets. It is strong as a citywide analysis, weak as a warranty business. |
| T4-1 as "boldest institutional idea" | **Disagree.** Its core remedy is already law; its bold part (tenant-checkable test) can't run without a summer-stable cohort. |

## 6. Final verdicts
| ID | Final | Single most important fix |
|---|---|---|
| T1-1 | **KEEP-WITH-FIXES** | Put an uptake-anchored, non-seat alternative (outreach/daytime) on the same budget frontier. |
| T1-2 | **KEEP-WITH-FIXES** | Geometric shade at service times as the only binding endpoint, run citywide as a retrofit ranking. |
| T1-3 | **DROP → T5-2** | If revived: allocate DPMO's 28 AC vehicles by exposed passenger-minutes on warning days. |
| T4-1 | **DROP standalone → merge into T1-1** | Anchor on 43/2025 (*t*g, 28 °C, >2 days) and a cohort that is present in July–August. |
