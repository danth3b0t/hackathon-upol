# Coordinator notes (inputs to the MVP plan)

## Detours (source: `detour-requirements.md`, user note 22 Nov 2026)

The spec is the contract: three categories (car / truck / MHD bus), Valhalla, legs per direction, statuses
`ok | cut-off | not-allowed | error`, a closure key shared across implementations, and errors are never cached.
D-15 "Návrhy objížděk" and D-07c "Dopad · objížďky" consume it.

### Rate limit → a single global gate

- The public Valhalla server allows at most 1 request/s. Use **one process-wide serialised gate** with a gap of at
  least 1.1 s and retry with backoff on 429/5xx. Every caller goes through it: API requests, eager prefetch and the
  batch/CLI cache filler. The CLI must not get its own queue. It either submits jobs to the running service or takes
  the same lock (e.g. a DB/file lease).
- The gap and server URL come from config. Self-hosted Valhalla (Docker + Czech/Olomouc OSM extract) uses the same
  API with no limit.
- Cost: about 9 calls for a one-way closure and about 18 for a two-way closure (plus retries), so about 10–20 s per
  closure. Ten queued drafts take more than 3 min. Expose `pendingCalls` / queue position so the UI can show an ETA.
- Our own API limits: accept and dedupe by closure key (concurrent requests for one key share a job), cap pending
  detour jobs per session/user, and return 202 + job status instead of blocking.

### Eager background fetching (user decision)

- Start detour jobs as soon as a closure's segments are known, not when the user opens D-15. That means the
  wizard's step 1 "Úseky" (D-05a), debounced about 1–2 s after the selection stops changing, plus saving a draft.
- Priority queue: (1) a closure the user is actively waiting on (D-15/D-07c open), (2) the current draft selection,
  (3) backfill of all saved, pending and approved closures (on startup and after creation).
- If the selection changes, drop queued jobs for the old selection that have not started. Keep completed results.
- Option: cache per connected stretch as well as per closure (same key algorithm over the stretch's pieces), so
  extending a selection with a non-adjacent piece reuses work. Decide during implementation.

### Integration risks to resolve

- **Geometry source.** The closure input must be OSM geometry. SUMO edge shapes in `network.geojson` can be
  offset from the OSM centreline per direction, and the 4 × 4 m exclusion squares may miss the Valhalla edge.
  Carry the OSM way id/geometry per SUMO edge (SUMO ids derive from OSM way ids) and send that.
- **"Most loaded street +N voz/h"** on the cards: match `detour.coords` to SUMO edges. This connects the
  detour and simulation workstreams.
- Detour times are free-flow and differ from the simulation's congested times. Label them accordingly.
- **Reference implementation** `route-optimizer/detours/` (TypeScript) is not in this checkout or any fetched
  branch. Either the author pushes it, or we implement from the spec.
- Spec clauses written before the MVP no longer apply: "don't depend on closure-simulator", and "demo is a
  recorded video, cache must be static files with no backend". Keep the committed cache anyway as the offline
  fallback for the demo.

## GEH evaluation of the simulation (user request, 22 Nov 2026)

Groundwork in closure-simulator: `research/04-evaluation-metric.md` (standards: TAG M3.1, TfNSW, Czech practice ≥ 85 %
of profiles at GEH < 5), `research/08-velkomoravska-2024-geh-plan.md` (closure backtest plan), PLAN.md decision 3
(base GEH is an entry gate; the primary score is the predicted *change* on held-out closures), and
`pipeline/compare_counts.py` → `public/data/count-comparison.json` (model vs EnCLOD median/range per matched edge,
working days 12–30 Jan 2026). The pipeline does not compute GEH yet.

MVP scope (proposal):
1. **Base GEH (must).** GEH = √(2(M−C)²/(M+C)) on hourly directional flows (per cross-section when direction is
   unmapped), for every matched counter (`sensors.json`) and hour. Reported values: share < 5 against the 85 %
   guideline, share < 10, median, and low-flow counter-hours (C < 100 veh/h) separately. Use only development sensors;
   respect `holdout.lock.json` (sealed events stay sealed).
2. **Show it in "Podklady"** (the only place for model status per design): counters on the map coloured by GEH band
   (colour-blind-safe, number on the marker, text alternative/table), plus a summary line. Main screens keep the
   "modelový odhad" label only.
3. **Closure backtest (stretch).** E1 Velkomoravská (development) per research 08: closure-period GEH and Δ-response
   against the no-change baseline, with criteria frozen (hashed) before scoring. Report failures as visibly as passes.
4. Make it reproducible: one command (e.g. `vp run sim:evaluate` → `uv run …`), JSON output with run id + net hash,
   pytest on the GEH function with hand-computed cases (incl. M = C = 0).
