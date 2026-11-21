# UI/UX review, November 2026: summary and fix order

Two independent adversarial reviews ran on the same build. Each reviewer used headless Chromium against its own isolated runner (base `aaf7bb610496`). Full reports:

- [Opus 5.5](07-reviews/opus-5-5.md)
- [GPT-6.2 Astra](07-reviews/gpt-6-2-astra.md)

The screenshots they cite were in `/tmp/cs-review/*/shots/` and are not kept. This summary also covers the user's request for a fast, maintainable map that new modules can plug into.

## Verdict (both reviewers agree)

**The tool cannot yet support a "together vs. separate dates" decision.** Three reasons:

1. **It keeps only one scenario.** Any edit discards the result, and there are no dates or durations.
2. **The headline vehicle-hours figure can show a false saving.** Trips that never start, or that find no detour, drop out of the total travel time. Examples:
   - `tř. Svobody` `333130663`: −48,9 voz·h with 278 trips that never started.
   - 17. listopadu: −82,4 voz·h with 455 trips that found no detour.
   - The I/46 gateway: −424,1 voz·h with 1 960 unfinished trips.
3. **Closures with no traffic still show citywide changes.** Closing an unused or isolated road (Legionářská, Náves Svobody) gives about +0,8 voz·h and up to ±89 veh/h on about 2 500 edges. A difference between "together" and "separately" of about 5 voz·h falls inside this residual.

Both reviewers confirm what works: hover and click on the map, same-spot reopening, keeping the plan when going to Podklady and coming back, stale-reply handling, the skip link and keyboard picking, reduced-motion handling, and honest "nekalibrováno" and synthetic labels.

## Lead verification

**Residual: the cause is confirmed in code.** `pipeline/simulate/scenario.py` `simulate()` passes `--weight-files … --device.rerouting.mode 8` only when `additional` is set, that is, only to the closure run. Astra found that *different* zero-exposure closures produce an *identical* delta. So the residual is not random noise: it is the configuration difference between the two runs.

The right fix is therefore to run the paired control with the same weights and rerouting device, and to gate it with a regression test: a null closure must give a delta of exactly 0. Publishing a "noise band", as Opus suggested, would be weaker. A band becomes necessary only if some residual remains after the runs are aligned.

## Where the reviewers differ, and the resolution

| Topic | Opus | Astra | Resolution |
|---|---|---|---|
| Small differences | Per-window noise band from an empty closure | Flag zero exposure; treat the residual as undiagnosed | Align the control run (above), add a null-closure test, and flag closed edges with zero paired traffic |
| Search ranking | Busiest section first | Don't auto-pick the busiest; show flow before confirming | Normalise `tř./třída/nám./náměstí` and dots; group results by street; show directional veh/h on each row; nothing is auto-picked |
| Reload | Plan in the URL, resubmit | sessionStorage, resume the job by ID, never re-POST automatically | Put the plan (IDs, hour) in the URL hash so it can be shared. Resume the pending job by ID. Re-run only after an explicit click |
| Focus after a result | Always move focus to the result | Only if the user is still at the run button | Astra's version |

## Additional findings agreed or verified (selection)

- **The window doesn't match how works happen.** It is fixed at hour −1 to hour +2, with no all-day or two-peak option. (Opus H3)
- **Hidden diagnostics.** Teleports, trips with no detour, trips that started on a closed edge, and the per-edge delay change are already in the API response but are not shown. (Opus H7)
- **Both directions are drawn on the same line**, so one direction hides the other. Use `line-offset`. (Opus H6)
- **Closure-list and affected-list problems:**
  - the closure list is capped at 120 px and rows 3 and later are hidden;
  - the affected list is crowded out by the closed edges themselves and by single OSM pieces;
  - increases appear only from row 11 onwards.
- **Map reading isn't accessible.** Touch and keyboard users can't read hourly flows and changes without editing the closure (Astra 05). The slowdown colour ramp fails contrast and colour-blind checks: free flow vs. severe is 1,57:1 (Opus M3).
- **Evidence screens mislead in four ways:**
  - Měření 2025 opens with the zero-filling rule: +3,7 % instead of +13,1 % with complete windows only.
  - Síť a senzory shows a green 6/6 when the sensor input fails to load.
  - "Ověření modelu" and the green ticks read as accuracy claims.
  - Comparison opens at 07:00 regardless of the hour chosen in the planner.
- **Czech copy.** Ungrammatical "u Barvířská", raw coordinates and IDs in the main text, inconsistent verbs (Uzavřít / Otevřít / Odebrat) and the screen-reader name differs from the visible label, raw `Errno` and English "Failed to fetch", an English basemap and map controls, "citywide".
- **Robustness.** Reload loses the job. Polling gives up after one failed request. There is no cancel and no stage progress: the first 17:00 run took 56 s. The readiness check treats a JSON 500 as ready.
- **Load size.** First load transfers 9,7 MB uncompressed: `network.geojson` 4,15 MB, `base.json` 2,6 MB, JS 2,3 MB including deck.gl and Plot. On a phone with 10 Mbit/s and 90 ms latency, a pickable road appears after 11 s.

## Map platform proposal (user request: fast, optimised, easy to add modules)

Today 5 components each create their own MapLibre map, basemap fetch and hit-testing: `MapView`, `SimMap`, `NetworkMap`, `TrafficMap` and `CounterMap`. Hour changes in `TrafficMap` already use feature-state, which is fast.

Proposal, without rewriting the architecture:

1. **`MapStage`, one shared map shell.** It owns the map lifecycle, the basemap (fallback shown first, style swapped in, Czech labels and controls), fit/padding, the idle flag and the compact legend slot. It keeps one map instance across Podklady navigation, so the viewport survives.
2. **`MapModule` interface**, `{ id, sources, layers, beforeId, hitLayers, legend, apply(state) }`.
   - Modules add and remove their own sources and layers and update through feature-state or filters, never by `setData` per hour.
   - A new overlay (for example GEH counters, transit or registered works) becomes one file plus registration.
3. **One interaction manager.** Nearest-feature picking across module hit layers, with explicit priority and a stable ID tie-break (the current rule), and identical hover and click. Each module supplies the tooltip and the accessible text alternative for its features, which also fixes Astra 05.
4. **Data.**
   - Load `network.geojson` once and share it.
   - Strip unused properties and use `promoteId`.
   - Serve all large JSON with gzip or brotli (assumption: about 70 % smaller).
   - Move to vector tiles only if a measured budget still fails.
5. **Code splitting.** `React.lazy` per screen, so Doprava doesn't load deck.gl or Observable Plot.
6. **Performance budget in Playwright** on a throttled phone profile:
   - search-ready and pick-ready times;
   - hour switch < 50 ms;
   - main-bundle size limit.

   A regression fails CI.

## Recommended fix order (for approval)

| Slice | Content | Size |
|---|---|---|
| 1. Trustworthy result | Align the control run with the closure run, plus a null-closure = 0 test (Legionářská) and re-benchmark. Warn about trips that didn't start, found no detour, or teleported; never show a "saving" alongside lost trips (acceptance case: `333130663`). Flag zero exposure. Show a "Kvalita výpočtu" line. Make Měření open with complete windows only. Mark failed inputs in the network/sensor audit. Rename "Ověření modelu" | S–M |
| 2. Map platform | `MapStage` + `MapModule` + interaction manager. Migrate the 5 maps. Lazy screens, compression, performance-budget tests | M |
| 3. Find and read | Search normalisation and grouping with flows. Uncapped closure list grouped by street and direction. Affected list without closed edges, increases and decreases side by side, delay in s per vehicle. Focus/scroll to the result. Directions offset. Colour-blind-safe slowdown ramp. A trust sentence for the selected hour linked to the comparison at that hour. Czech copy pass. Map read-only inspection for touch and keyboard | M |
| 4. Recovery | Plan in the URL hash, resume the job by ID, retry polls, cancel, stage and elapsed time, a readiness check that distinguishes 404 from 5xx | S–M |
| 5. Alternatives | A / B / A+B slots on the same model and window, with exposure, lost trips and interaction against the null test. Window presets. No winner badge. Dates and durations wait until the closure backtest (M6 / Velkomoravská 2024) passes | M |

Engine follow-up (L, later): keep stranded vehicles waiting at the closure, with a penalty, instead of deleting them.
