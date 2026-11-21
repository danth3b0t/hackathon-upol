# L1 debate, batch B3: Prosecutor rebuttal

21 Nov 2026 · This answers `critique/L1-B3-advocate.md`; my original is `critique/L1-B3-prosecutor.md` (facts F1–F12).
New checks are in `downloads/B3-prosecutor/`: `farmak_check.py`, `intercampus.py`, `envelopa_hourly.csv`, `envelopa_telraam.csv`, `kmol-vz-2025.pdf`, `prf-dopravni-pruzkum-2019.pdf`. All are data files or my own scripts; nothing downloaded was executed.
Markers: **[V]** verified this round · **[J]** judgement · **[A]** the advocate's claim, which I did not re-check.

## New evidence this round

| # | Finding | Source |
|---|---|---|
| R1 | ZŠ Demlova and six other schools (Gorkého, Helsinská, Holečkova, Holice, Nedvědova, Řezníčkova) **do have PV**. The strategy gives no kWp. [V] | [Koncepce školství 2026–30, §2.3](https://olomouc.eu/administrace/repository/gallery/articles/11_/11327/koncepce-rozvoje-skolstvi-2026-2030.pdf) |
| R2 | EDC **iterative allocation** (5 iterations, which pass unused shares on to other members) is available for sharing groups of **up to 100 EANs**. ERÚ calls it advisable because it "increases the volume shared in each 15-minute interval". [V] | [ERÚ](https://eru.gov.cz/sdileni-elektriny-energeticka-spolecenstvi) |
| R3 | The advocate's Farmak pair is real: line 20 arrives 13:10 (`20026_2_126_4860`) and departs 13:25 (`20026_2_97_4818`). But between 12:45 and 13:45 on a weekday **11 bus events** happen at Farmak (lines 15, 17, 20, 21). [V] | `farmak_check.py` on DPMO GTFS |
| R4 | Line 1 trip `126_2_60_79` runs Fibichova 07:46 → Hlavní nádraží 07:48 → Envelopa 07:51, as the advocate says. [V] | same GTFS |
| R5 | The Envelopa "front" Telraam on 17. listopadu is **mostly a car counter**. On weekday 3 Nov 2025 it logged 5,708 cars, 565 heavy vehicles, 785 pedestrians and 122 bikes, so cars ≈ 80 %. The advocate's "489 at hour 8" day also logs 59 at 01:00. [V] | `envelopa_telraam.csv`, `envelopa_hourly.csv` |
| R6 | The 2019 PřF survey had 188 respondents (185 valid), recruited through Facebook groups and personal invitations. Fig. 14 covers students **travelling between the Envelopa and Šlechtitelů sites**, i.e. trips *between* campuses, not arrivals *to* campus. [V] | [PřF survey](https://www.prf.upol.cz/fileadmin/userdata/PrF/Akademicky_senat/2020/Dopravni_pruzkum_vyhodnoceni_final.pdf) |
| R7 | **The inter-campus link is bunched.** On a weekday 07–18 there are 41 direct trips Envelopa → Šlechtitelů (lines 13 and 22, 10–14 min ride). Line 13 and line 22 run as near-pairs: headways of 34/6, 35/5, 36/4, 36/4 min. A rider arriving at a random time waits **12.0 min**; the same trips evenly spaced would give **8.2 min**. The reverse direction is 9.2 vs 8.3. [V; GTFS cannot say whether the pairing is deliberate] | `intercampus.py` |
| R8 | KMOL reading room hours are confirmed: Wed 09:00–15:00, Sat 08:00–12:00. KMOL 2025: 113,951 central-building visits, 171,485 in total, two branches closed for low use. [V] | [KMOL](https://kmol.cz/knihovna/oddeleni/citarna-a-studovna/), [VZ 2025](https://kmol.cz/wp-content/uploads/2026/06/Vyrocni-zprava-KMOL-2025.pdf) |
| R9 | **VKOL** (founded by the region) is open **Mon–Fri 08:30–19:00 and Sat 09:00–13:00**. UPOL Zbrojnice is open Mon–Thu 08:00–22:00 and has a 24/7 night study room (F11). [V] | [VKOL hours](https://www.vkol.cz/oteviraci-doba) |

---

## T2-2 · "How much is five minutes at Farmak worth?"

| Advocate enhancement | Ruling | Why |
|---|---|---|
| Named exporter (ZŠ Demlova) and named future consumer (Farmak) | **Concede, partly.** | R1 makes the exporters real, which answers my "everything is a fixture" point *for the supply side*. Roof sizes, on-site use and export traces are still unknown. |
| Two ledgers (physical kW vs EDC accounting) and the "price of five minutes" as the most the group could pay after compensating losers | **Concede: good framing.** | It is the right economic question, and it keeps no simulated Kč on a savings banner. It does not raise the number it measures (next row). |
| Drag a 10-min charge across 13:15 and "show which account changes even when the physical energy and departures do not" | **Wishful, and it argues my case.** | (a) Eleven bus events at Farmak in that hour (R3) mean any allocation the charger misses in one quarter-hour is picked up by the next bus. Retiming moves *which bus* absorbs it, not whether it is absorbed [J]. (b) For groups ≤100 EANs, EDC iteration passes the unused share on to other members anyway (R2). (c) Their own wording admits physical energy and departures don't change. What remains is the gap between two adjacent quarter-hours of a smooth PV curve. That is close to zero by construction [J]. |
| Fixed-fee "independent acceptance study above both systems" | **New risk.** | It puts the team in the role of auditor of a CZK 206m tender whose bids have closed and which was scored 80 % on price (F2). Adding scope after bids is a procurement problem; DPMO acceptance testing belongs to the contract. I see no budget line [J]. |
| Stop conditions (tender already covers it, no adjustable dwell, value vanishes against B) | **Concede: we agree.** | These are my kill tests. Its premise, F4/F5 (pool PV ≈ 4.7 % of member demand), is not answered. Nothing in the advocate's file shows recurring *unabsorbed* surplus, and with no unabsorbed surplus the flexibility has nothing to capture. |
| #14/#15 matches (LI12, PEPO) as annual scale checks | Neutral. | Honest labelling. But UPOL buildings are not community members, so they add a competing load that has no contract. |

**Unanswered objections:** pool absorption (F4/F5), charging load already continuous (F6, R3), the EMS already in the tender (F1/F2), and no e-bus until mid-2028.

### FINAL: **DROP**

| Pros | Cons |
|---|---|
| Real exporters (R1), real termini and trips (R3) | Value is near zero by construction: dense charging, EDC iteration (R2), and pool PV is only ≈4.7 % of demand |
| Two-ledger idea is honest and teaches members something | The buyer has already procured an EMS; the "acceptance study" means post-bid scope creep |
| Strong local story (DPMO co-founded the community) | No vehicle, charger EAN or interval data until 2028; misses both OLC prize lanes |

**Single most important fix (if anyone revives it):** before building any UI, run a **pre-registered replay**: real GTFS at Farmak and Tabulový vrch × PVGIS for one Demlova-sized roof, with iteration on and off. Pitch only if retiming moves a stated share of charger energy that would otherwise be exported.

---

## T2-3 · "Move the bell, not the burden"

| Advocate enhancement | Ruling | Why |
|---|---|---|
| PřF survey fig. 14 as evidence of a frequency/capacity problem | **Concede, but it points elsewhere.** | The sample is small and self-selected (R6), and fig. 14 is about **travel between the two campuses**, not the morning peak. Combined with R7, that is the strongest finding of the round: lines 13 and 22 run as near-pairs, so students leaving class at fixed times can face waits of up to 36 min. That is a genuine *joint* problem. Class end times come from UPOL (STAG); departure offsets come from DPMO. Moving one line-22 departure by a few minutes, with no extra vehicle-hours, or shifting a class grid, are the two levers the concept's title promises. This is the version I would keep. |
| Line 1 07:48 → Envelopa 07:51 + Šternberk line 290 connection | Concede the data; **wishful as the target.** | R4 is verified, but trams on that corridor are frequent; the advocate concedes "just the next tram may be as good". A regional rail connection plus tram leg is a weaker case than the bunched inter-campus buses. |
| Envelopa hourly count (489 at hour 8) as a "plausibility check" | **Wishful.** | That counter is ≈80 % cars (R5). It describes 17. listopadu road traffic, not student arrivals; pedestrian counts are a tenth of that. Drop it or use only the pedestrian column. |
| "Three fictional cohorts" | **Regression.** | Real per-event enrolment, rooms and start/end times are public from STAG (F7/F8). Fictional cohorts throw away the concept's best asset. |
| CITIQ live outdoor temperature + labelled hot-room fixture; comfort turns "unknown" without a room trace | **New risk: bolted on to chase the OLC prize.** | In November the comfort verdict will always be *unknown* by the advocate's own rule, so the live query shows nothing that affects the decision. It looks like the 2025 winner TVARGL, and duplicates T7-1, which owns "live sensor answer with a receipt". Keep CITIQ out of T2-3. |
| #14 building 15 lat/lon swapped | **Concede.** | Good data-quality catch; fix it before mapping. |
| Buyer: per-semester timetable review by registrar/estates, DPMO approval, KIDSOK check | Partly wishful. | Scheduling is per department (`owner: RKGI`). A one-off study is more realistic than a subscription [J]. Nijmegen (F9) shows the one-off can still be worth a lot. |
| Merge T2-3 × T5-2 (move a seminar vs hold a connection) | **Not now.** | It adds a second model before the first is shown to matter. Revisit only if the inter-campus case holds. |

### FINAL: **KEEP-WITH-FIXES** (upgraded in confidence: there is now a measurable problem, R7)

| Pros | Cons |
|---|---|
| Fully real data: STAG class end/start times and enrolment, GTFS departures, lines 13 and 22 bunching measured (12.0 vs 8.2 min expected wait) | Pairing may be deliberate (other connections, vehicle cycles); only DPMO can say |
| A genuine two-party trade (class grid vs departure offset) at zero vehicle-hours; Nijmegen precedent | Inter-campus demand size is unknown: one 2019 self-selected survey, no boardings |
| Fits the geoinformatics jury and PUMMO; not a past winner | No recurring buyer; comfort, energy and live-sensor grafts must be removed |

**Single most important fix:** retarget to the **Envelopa ↔ Šlechtitelů changeover**. Join STAG class *end* times at LP with class *start* times at the Šlechtitelů site, using real enrolment. Compare against GTFS departures on lines 13 and 22, and show the worst-cohort wait under three options: today, de-bunched departures and a shifted class grid. Drop the energy, comfort and CITIQ parts.

---

## T7-3 · "Who buys Wednesday after 15:00?"

| Advocate enhancement | Ruling | Why |
|---|---|---|
| Concrete gap: KMOL reading room closes 15:00 Wed and 12:00 Sat (R8) | **Concede the fact; wishful as a gap.** | VKOL, founded by the region, is open Wed until 19:00 and Sat until 13:00 (R9). UPOL Zbrojnice is open until 22:00 with a 24/7 night room (F11). The region and UPOL are **already paying** for those seats, all in the historic centre within a short walk [J]. KMOL's 2025 report is about closing underused branches (R8). The question for KMOL is one library managing its own hours, not who pays. |
| Three denominators kept apart; break-even `C/p` per added occupied seat-hour; agreement to trial alternating blocks | **Concede: good method.** | It is a clean, honest pilot design. It is also standard library service evaluation: a seat sweep plus a cost threshold. The multi-party and presence parts that made it distinctive are gone. |
| Mobile data optional; the advocate notes the MV result terms require consent and bar commercial use and modification [A] | **Concedes my point and adds a risk.** | If presence data cannot be reused commercially and the decision runs "entirely on library/partner counts", the concept's title and its fit with the organiser's mobile-data theme disappear. What is left has no data angle the jury can't get from KMOL's own counter. |
| The city's own account of nonresident service use | Not answered. | The city has already turned that finding into a **registration bonus** (F10). The advocate does not mention it. A juror from city informatics will. |
| Merge T7-3 × T1-3 (library shift as a cool-room bidder at an interchange) | **Wishful.** | It moves the library into a different concept. The advocate admits "do not presume the central library is the right site". Then it isn't T7-3 any more; it is a T1-3 input. |

### FINAL: **DROP**

| Pros | Cons |
|---|---|
| Real, published hours and visit counts (R8) | The gap is already covered nearby by VKOL (region) and Zbrojnice (UPOL) (R9, F11) |
| Clean pilot and break-even design; honest no-mobile baseline | Without mobile data it is ordinary library management; with it, licence limits [A] and municipal-level 2021–23 data |
| Real political issue (12–15k unregistered) | The city already chose registration incentives (F10); no partner has asked to negotiate |

**Single most important fix (to revive):** find a **named service with no existing nearby provider or funding channel**, where joint use is shown by the operator's own anonymous counts, and a second partner states willingness to co-fund. Otherwise give the break-even sheet to KMOL as a free note.

---

## Closing position
- **T2-2 DROP.** The advocate made the supply side real but could not show any unabsorbed surplus; the Farmak demo itself shows retiming changes accounting, not energy.
- **T2-3 KEEP-WITH-FIXES.** The advocate's survey plus my GTFS check surfaced a better target: the bunched lines 13/22 on the inter-campus link, against real STAG class times.
- **T7-3 DROP.** The proposed Wednesday gap is already filled by the region's and UPOL's libraries; with mobile data switched off, nothing distinctive is left.
- **Cross-pipeline:** keep CITIQ live-sensor features in **T7-1** only. The useful parts of T7-3 (break-even per seat-hour, no-mobile baseline) are small helpers for T1-3, not a pitch.
