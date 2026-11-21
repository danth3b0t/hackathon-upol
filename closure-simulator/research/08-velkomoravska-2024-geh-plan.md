# Plan: GEH backtest of the Velkomoravská closure, August 2024

Status: **plan only**. Nothing has been run. The decisive blocker is missing counts (§2).

## 1. Event

| | |
|---|---|
| What | Full closure, both directions, of Velkomoravská (I/35) from the Brněnská × Albertova junction to the Šantovka exit (Švýcarské nábřeží); asphalt resurfacing |
| When | NDIC Closure `66bdfefc100ed23a0269cf87`: Sat 17 Aug 2024 03:00 to Sat 31 Aug 2024 13:30 (Europe/Prague). Press and ŘSD announced 17 Aug – 1 Sep |
| Signed detours | D35 made toll-free (no vignette), Brněnská, Týnecká, Přerovská, Rolsberská ([ŘSD](https://kraje.rsd.cz/olomoucky/koncem-prazdnin-bude-neprujezdna-velkomoravska-ulice-v-olomouci/), [detour map](https://kraje.rsd.cz/olomoucky/wp-content/uploads/sites/10/2024/08/Mapa-objizdnych-tras.pdf), [ČRo](https://olomouc.rozhlas.cz/velkomoravska-ulice-v-olomouci-bude-od-soboty-uzavrena-opravy-silnice-potrvaji-9294656)) |
| Scored days | 10 weekdays, 19–30 Aug 2024, all in the summer school holidays. Fri 30 Aug and the reopening Saturday are reported separately |
| Why it is a good test | A full closure of the city's main through road gives large, signed diversions, unlike the 1+1 works of E1. That makes a model-vs-no-change comparison decisive |

## 2. Data: what exists and what must be requested

Checked 21 Nov 2026:

- **Open archive: nothing for August 2024.**
  - EnCLOD starts 1 Oct 2025.
  - Telraam (our 3 segments) starts 22 Oct 2025.
  - The ŘSD census gives annual averages only.
- **Invipo open API: no 2024 records.** `aggregated-detector-data` returned 0 records on 6 and 20 Aug 2024 for controllers 120 (Velkomoravská × Jižní spojka) and 111 (Velkomoravská × Rooseveltova). It also returned 0 on 10 Jun 2025 and 10 Mar 2026. The positive control (12 May 2026, controller 120) returned 2,725 records. The open history starts in April 2026. The city's own Invipo system and its controllers very likely kept older detector data.
- **Not usable for GEH:**
  - Mapbox Traffic, which is what chytra.olomouc.eu shows, is congestion levels from phone telemetry. It has no flows.
  - Mapbox Typical Speeds is a typical week, not dated history.
  - TomTom Traffic Stats and INRIX have dated historical speeds. These could support a later travel-time check, but not GEH.

**Data request (gate G0).** Ask the city (Odbor dopravy / Incinity) and ŘSD Olomouc for hourly or 15-min vehicle counts for 5 Aug – 13 Sep 2024:

1. Invipo detectors at controllers 111, 120, 121, 122 and 138, and at the signalised junctions on Brněnská, Týnecká, Přerovská, Rolsberská, tř. Svobody / 17. listopadu, Polská and Hodolanská.
2. ŘSD automatic counters on D35 and I/35 around Olomouc.
3. Any counts commissioned for the closure.

The request needs detector-to-lane mappings and outage flags. A missing interval must not be counted as zero.

**Go/no-go.** The test goes ahead only if all of the following hold. Otherwise we report "not testable" and stop.

- At least 8 count locations, of which at least 4 are on signed or plausible detour routes and at least 2 are on parallel inner-city routes.
- At least 5 complete pre-closure weekdays per location, chosen from 5–16 Aug or 2–13 Sep 2024. September runs after school starts, so it is a sensitivity check only.
- At least 6 complete closure weekdays per location.

## 3. Model preparation (only pre-closure data)

1. **Registry.** Add the event as held-out E8 with the NDIC ID above. This changes the frozen digest, so it needs your approval and an explicit `--refreeze`.
2. **Network for 2024.**
   - Diff our OSM extract against an August 2024 OSM snapshot (ohsome or a full-history extract).
   - Revert any later changes on the affected corridor; ignore the rest of the city.
   - Freeze the closure as an edge manifest, including ramps and both directions. Check it on the map against the ŘSD detour PDF.
3. **D35 toll.** Today the model does not penalise D35. In 2024 a vignette was normally required, and it was waived during the closure. The base therefore needs a vignette-avoidance penalty for local cars, which the scenario removes.
   - This penalty is a behavioural parameter we cannot identify from data we have.
   - Report a bracket (no penalty / a published value-of-time-based penalty) instead of tuning it.
4. **August demand.** The prior is an average school-term weekday.
   - Fit at most one global hourly-profile scale and one I/35 gateway factor.
   - Fit only on the pre-closure weekdays at the requested counters.
   - Then freeze. No OD-cell fitting.
5. **Base GEH (reported, not the test).**
   - GEH per counter-hour on the pre-closure weeks, at 07–08, 15–16, 16–17 and for daily totals.
   - Share of GEH < 5 against the usual 85% guideline.
   - Plus the hourly model-vs-measured screen from M4.

## 4. Frozen forecast

- Run two variants: "first day" (closingReroute, as in the planner) and "equilibrium" (DUA re-converged with the closure). The closure lasted two weeks, so equilibrium is the primary variant; first day is reported but not scored for pass/fail.
- Write the outputs and a SHA-256 manifest of the inputs and outputs, and commit before any closure-period counts are loaded.
- The loader refuses closure dates until a forecast hash file exists.

## 5. Scoring

GEH = √(2(M − C)² / (M + C)), on hourly vehicle flows, both directions summed per cross-section. This matches the EnCLOD comparison. Use per-direction rows where the detector mapping allows.

| Measure | Model | Baselines |
|---|---|---|
| Closure-period level fit | share of counter-hours with GEH < 5; median GEH | **no-change** (pre-closure median flows) and **static diversion** (AequilibraE or all-or-nothing with the closure) |
| Change fit (the actual test) | error of Δflow = closure − pre-closure, per counter-hour | same |
| Diversion direction | sign agreement on locations with observed \|Δ\| > 2 × the day-to-day pre-closure range | same |
| Screenlines | GEH of summed flow across the river / the I/35 corridor | same |

GEH is lenient at low flows, so report counter-hours with observed flow < 100 veh/h separately.

**Pass:**

- The equilibrium model's Δflow mean absolute error is lower than **both** baselines.
- Sign agreement is at least 75% at diverted locations.

The criteria are frozen before scoring. Publish a failure the same way as a pass. GEH < 5 at 85% is reported as context and is not the pass criterion: no-change can score well on unaffected counters.

## 6. Visible output

Add a Podklady screen "Backtest Velkomoravská 2024":

- **Map:** counters coloured by GEH band, with a colour-blind-safe ramp and numbers on the markers.
- **Per counter:** hourly model, observed and baseline values.
- **Header:** the forecast hash and the frozen criteria.

## 7. Effort and order

| Step | Size | Depends on |
|---|---|---|
| G0 data request | S to send; weeks to receive | city / ŘSD |
| E8 registry + closure manifest | S | your approval for the refreeze |
| 2024 network diff | M | — |
| August base + D35 penalty bracket | M | G0 pre-closure counts |
| Forecast freeze + scoring + screen | M | G0 closure counts |

Steps 2 and 3.2 can start now. Nothing in steps 3.4–5 can run without the requested counts.
