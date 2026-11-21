# Traffic & map data – use-case catalogue (deduplicated from 10 brainstorm agents, POV1–POV10)
Ratings = demo feasibility / usefulness (H/M/L) as given by brainstormers. POV numbers show which viewpoints proposed it (more = convergent).
POVs: 1 city transport dept, 2 kraj/ŘSD/IZS, 3 public transport, 4 residents, 5 businesses/logistics, 6 planning/development, 7 environment/health, 8 road safety, 9 institutions/events, 10 data products/scale.

## Shared caveats raised by brainstormers
- Engine = weekday 07–08 static car assignment (OSM, Vodafone-derived OD prior, fitted to ~18 count profiles, Frank–Wolfe/BPR). Good for relative scenario comparison, NOT live ETAs, queues, signals, spillback, through traffic; understates congestion.
- Vodafone-derived data rights must be checked before public outputs/exports.
- Known comparators: one.network (UK clash & coordination), CDV C-ZONE (central digital register of traffic restrictions, impact simulation pilot), Brno KVP closure map, BKOM utility-works coordination, Olomouc's own 2025 traffic model & 2040 outlook (kam.olomouc.eu), Moje Olomouc disruption notifications, Waze for Cities / CIFS feed, StreetLight closure analytics, PTV Visum/Vistro, Remix, Conveyal, SUMO.
- Mentor (city side): real pain = coordinating roadworks between city and kraj roads; suggested feeding results to Google/Waze/Mapy.cz/NDIC.

## A. Roadworks coordination core
1. City–kraj clash desk / cross-owner closure review – catch works on different roads that overload the same detour; compare simultaneous vs staggered phases (vehicle-hours, spillover, stranded trips). POV 1,2,3,5,9,10. H/H
2. Permit preflight – check a drawn closure application (wrong-way detour leg, affected stops, missing dates) before submission; Permit copilot variant: Czech closure-notice PDF → reviewable simulation draft with source quotes. POV 1,10. H/H, M/H
3. Dig once – bundle utility digs and resurfacing into one disruption. POV 1. M/H
4. Publish once, correct once / Closure relay – one approved closure record → consistent city notice, Waze CIFS, NDIC handoff, Mapy.com draft, GTFS-RT passenger alert; revisions propagate. POV 1,2,3,10. H/H
5. Closure scorecard / Works evidence pack / Incident replay / Twin replay – compare predicted vs observed diversion at held-out counters for a past closure or incident; recovery time. POV 1,2,3,10. M/H
6. Where to count next / CounterScout – place temporary counters where competing scenarios disagree most. POV 1,2,6,10. H/H–M
7. Disruption-aware bid comparison (A+B style: price vs closure duration). POV 1. M/M
8. Signal engineer's briefing – shortlist junctions to measure before a diversion. POV 1. H/M
9. Truck detour validator – check signed detours against clearance/weight restrictions and vehicle sizes. POV 1,2. H/H
10. Regional gateway stress test – sensitivity of motorway detour decisions to unknown through-traffic (Kam dojíždíme, ŘSD census). POV 2. M/H

## B. Impact layers on a closure plan (who bears the detour)
11. School-street spillover / Roadworks safety gate / Detour health check / Detour equity ledger / Who gets the detour – flag schedules that push traffic past schools, crossings, homes, clinics; compare on added cars near vulnerable sites, not just total delay. POV 1,2,7,8,9,10. H/H
12. Emergency access check (ZZS/HZS) & Hospital access guard / gate continuity (FN Olomouc) – flag closure combinations that cut agreed emergency or hospital approaches. POV 1,2,9. M/H
13. Bus continuity check / Transit-aware works calendar / Bus detour preflight – affected departures, skipped stops, walking distance, before approval. POV 1,3,10. H/H
14. Tram-to-bus replacement detour builder; Rail replacement fleet calculator. POV 3. M/H
15. Transfer stress test at hlavní nádraží – which rail–bus connections survive +2/+5/+10 min. POV 3. H/H
16. Step-free / walk-bike work-zone audit – temporary detours that strand wheelchair users or cyclists (stairs, missing crossings). POV 1,3,4,8,9. M/H
17. Trade access score / Still open / Open-for-business widget – shops and loading bays reachable under each works phase; QR map to the open entrance. POV 5,10. H/H
18. Parking fallback during works (garage approach blocked). POV 1. H/M
19. Electric bus detour charging-margin check. POV 3. L/M

## C. Resident-facing
20. My commute during works / Next-week commute digest – route-specific advance alerts for planned works with a transit alternative (B2G sponsor or employer). POV 1,2,4,10. H/H–M
21. Clinic arrival card / Appointment arrival link (FNOL) – right gate, drop-off, stop and step-free path in the appointment SMS; changes when a gate closes. POV 3,4,9. H/H
22. Park plan B / Park or ride today – historical occupancy backtest; recommend a lot + fallback. POV 3,4. H/H
23. Park then tram / P+R site selector / P+R carbon check. POV 3,4,7. M/H
24. Rent/commute reality check (compare flats by weekly trips and disruption resilience). POV 2,3,4,6. H/M–L
25. Bike stress test / Quiet way / Quiet bike directions (avoid streets inheriting diverted cars). POV 4,8,10. M/M–H
26. Bench budget / Cool errands / Cooler walks (seniors, heat). POV 4,7,9. H/M
27. After-dark transfer / Light the crossing first. POV 4,8. M/M–H
28. Campus bell gap / Dorm-to-degree (UP timetable travel feasibility). POV 4,6,9. H/M
29. Frost check / First to grit / Frost-shift briefing (traffic exposure + EnCLOD frost/thaw). POV 1,4,8. H/H–M
30. Winter walk-to-transit gaps. POV 1. H/M
31. Shift access / Shiftpool / Shift start match / Shift swap lab (FNOL, employers). POV 3,4,5,10. M/H

## D. Business & logistics
32. Dispatch rehearsal / Fleet disruption quote – replay a delivery round under next month's works; late/unreachable stops; bid buffers. POV 2,5,10. H/H
33. Loading bay swap during works. POV 5. M/H
34. Van-to-bike microhub / Cargo-bike handoff (brownfield sites). POV 5,6,7. M/H
35. FN dock slots (hospital supplier deliveries). POV 5. M/H
36. Locker on the way (parcel locker siting by detour on existing trips). POV 5. M/H
37. Lease stress test / business location under closures. POV 5. H/M
38. Works evidence kit (Telraam pedestrians + opt-in till totals vs control street). POV 5. M/H
39. Misc: taxi pickup shift, car-share staging, EV depot fit, empty-van exchange, footfall staffing, quiet delivery windows. POV 5,7. M/M

## E. Planning & development
40. Development permit preflight – quick traffic-impact screening of a proposed development (low/base/high trips). POV 6. H/H
41. Development pipeline – cumulative impact of several projects, shared city–kraj review. POV 6. M/H
42. Brownfield reuse test (housing vs workshops vs mixed). POV 6. M/H
43. Zoning swap (same homes, different locations). POV 6. M/H
44. Planning agreement menu (developer mitigations). POV 6. M/H
45. Small works, big access / One missing crossing / One link, more places / Missing crossing finder. POV 6,7,8. M–H/H
46. 15-minute access audit. POV 6. H/H
47. Share parking before building it. POV 6. H/M
48. Asphalt payback – depave under-used parking using occupancy + heat. POV 7. H/H
49. Tram & land-value observatory (price map 2006–2023). POV 6. M/M

## F. Environment & safety (mostly standalone, not needing the sim)
50. Low-emission zone sandbox (boundary displacement). POV 7. M/H
51. Where to measure air next. POV 7. H/H
52. Double-burden map (traffic + heat + vulnerable population). POV 7. H/H
53. Shade the wait / Shade this stop. POV 3,7. M–H/M–H
54. Vision Zero priority network / Crash rates not crash dots (CDV crashes + exposure). POV 2,8. H/H
55. Speed audit queue (EnCLOD speed bands, Telraam). POV 8. H/H
56. Fear vs measured traffic (pocitové mapování vs counts/crashes). POV 8. H/H
57. School street sandbox (close a school frontage, see displacement). POV 7,8. H/H
58. Unhide the zebra (parking obscuring crossings). POV 8. H/H
59. Enough time to cross? (signal timing audit for older pedestrians). POV 8. H/H
60. Last 150 m to transit (stop approaches). POV 8. H/H
61. Active travel health case (WHO HEAT). POV 7. M/H
62. Wildlife crossing watchlist; salt-to-stream screening. POV 7. H–M/M
63. SECAP scenario ledger. POV 7. H/M

## G. Transit network
64. Tram-priority shortlist; bus-lane trade-off; bunching replay; same fleet better route; flex-to-train DRT. POV 3. M/H–M

## H. Events & institutions
65. Event traffic receipt (observed event-day vs similar days). POV 9. H/H
66. Flora park & walk pass; final whistle tram; exhibitor load-in slots; pop-up venue screen; coach turnaround; Olomouc in 90 minutes. POV 9. M–H/M–H
67. Stagger first lecture; bike rack bang for buck; FNOL shift parking sandbox. POV 9. M–H/M–H

## I. Crisis & resilience
68. Flood access tabletop / Flood egress (road access to services/shelters under flood closure scenarios). POV 1,2. M/H
69. Car-free evacuation pickup; relief depot scout; bridge redundancy screen; winter treatment tie-breaker; tow coverage bid. POV 2. M/H–M

## J. Platform & scale
70. City-in-a-box (port engine to Žilina/other EnCLOD cities, report fit on withheld counts). POV 10. M/H
71. Scenario API for consultancies (QGIS). POV 10. M/H
72. Road exposure API for insurers. POV 10. M/M
73. OpenWorkLab (browser Braess/closure sandbox for teaching); Roadworks tabletop (training game); Street sound postcards. POV 10. H/M–L
