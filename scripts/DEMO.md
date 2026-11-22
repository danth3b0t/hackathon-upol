# Demo runbook · Plánovač uzavírek · Olomouc

Live demo on the M-series laptop, ≈ 10:30 CET. Everything below runs from the repo root on `dan/core` (or the
tagged demo commit). Ports: web/API 8780 in production mode. Never 5173/4173/8765 (prototype).

## T − 2 h: prepare (online)

1. **Code and tools**
   ```sh
   git switch dan/core && git pull --ff-only
   vp install
   (cd apps/api && uv sync --locked) && (cd apps/sim/pipeline && uv sync --locked)
   vp run check && vp run test        # sim tests ≈ 20–50 s
   ```
2. **Simulation data** (1.2 GB, gitignored). In a worktree, link the main checkout's copy:
   `ln -sfn /Users/danth3b0t/projects/hackathon-upol/apps/sim/data apps/sim/data`.
   Check the base snapshots exist: `ls apps/sim/data/work/sim` → `base-wd` (or `base`), `base-sat`, `base-sun`.
   A missing snapshot makes every run of that day type fail with `missing_base`.
3. **Offline basemap** (14 MB, gitignored, must end up in `apps/web/public/tiles/` _before_ the build):
   ```sh
   TILES_FROM=/Users/danth3b0t/projects/hackathon-upol/packages/map/tiles/olomouc.pmtiles \
     vp run @uzavirky/map#tiles:fetch $PWD/apps/web/public/tiles/olomouc.pmtiles
   ```
   Without a local copy, drop `TILES_FROM` (downloads from build.protomaps.com). Do **not** put `--` before the path:
   `vp run` forwards it as the first argument.
4. **Start in production mode** (builds `apps/web`, then the API serves the SPA, `/data`, `/tiles` and `/api`):
   ```sh
   PLANNER_ENV=demo PLANNER_DEMO_LOGIN=1 PLANNER_SESSION_SECRET="$(openssl rand -hex 32)" vp run start
   ```
   Real SUMO runs are the default (`PLANNER_SIM_RUNNER=subprocess`). `PLANNER_SIM_RUNNER=fake` is only for UI
   rehearsal and must not be used for the demo. The database is `apps/api/var/app.db` (seeded with the demo
   closures on first start). Delete it to reset the demo state.
5. **Pre-warm** in a second terminal:
   ```sh
   vp run demo:prewarm --dates 2027-04-12,2027-04-17,2027-04-18 --timeout 2400
   ```
   - Starts one impact job per demo closure (every day-type group, ≈ 50 s each, 3 in parallel) and fetches the
     detours (Valhalla public server, ≥ 1.1 s per call, ≈ 20 s per new closure). The `--dates` warm the day-state
     map for the dates you will show (weekday, Saturday, Sunday).
   - It must end with `prewarm: … 0 failed`. Rerun it: the second run must take seconds (everything cached).
   - Valhalla `error` results are not cached. Rerun prewarm. If the public server is down, the committed cache
     in `apps/api/detour-cache/` is the fallback; closures not in it will show "Objížďku se nepodařilo spočítat".
6. **Commit the new detour cache files** (owned by the detours agent; send them through the coordinator):
   ```sh
   git status --short apps/api/detour-cache/     # new <key>.json files from this prewarm
   ```
   Hand the list to the detours agent / coordinator so they land on `dan/core`. Then the spare machine and a fresh
   checkout have them too. Do not commit results containing `"status": "error"`.
7. **Walk the demo once** at http://127.0.0.1:8780 at 1440×1000 and on a phone-sized window: D-01 map →
   search "Tylova" → select → Termín → Spočítat dopad (must be instant from cache) → result → objížďky →
   share → reviewer decision. Note any closure that is _not_ instant, then rerun prewarm for it
   (`--closures <id>`).

## Performance budgets (`E2E_PERF=1 vp run e2e`, phone 390×844, 4× CPU, 10 Mbit/s, 90 ms)

| Metric                                            | Budget           | Last measured |
| ------------------------------------------------- | ---------------- | ------------- |
| First control interactive                         | 2,5 s            | 0,8 s         |
| Map hit-testable (incl. MapLibre + data download) | 3,5 s            | 2,1 s         |
| Hour switch (median)                              | 80 ms            | 59 ms         |
| Initial JS (entry + modulepreloads, gzip)         | **420 KiB**      | 335 KiB       |
| MapLibre + pmtiles + basemap style (lazy, gzip)   | — (in map-ready) | ≈ 315 KiB     |

Why 420 still holds: MapLibre (≈ 300 KiB gzip) would not fit next to the MVP's React + Base UI + router + query + zod
(≈ 335 KiB) on the first load. Since the map package loads MapLibre and the basemap style as dynamic imports, they
are no longer startup JS. Their cost shows up in the map-ready time instead, which has its own 3,5 s budget. Keep
`apps/web/vite.config.ts` free of chunk groups that match maplibre-gl/pmtiles/@protomaps or all of node_modules.
Such a group is modulepreloaded again (+300 KiB at startup).

Data: `network.geojson` + hourly base are ≈ 6,7 MB raw. The build writes `.br`/`.gz` copies, and both `vp preview`
and the production API (patch via api) serve them: `network.geojson` is 4,1 MB → 233 KB brotli. Without that, map-ready is ≈ 5–6 s
on the throttled phone.

## T − 15 min: offline checklist

Turn Wi-Fi off, reload the browser with an empty cache (DevTools → Network → Disable cache), and check:

- [ ] Basemap is visible (streets, labels): `curl -sI -H 'Range: bytes=0-15' 127.0.0.1:8780/tiles/olomouc.pmtiles`
      → `206` with `content-range … /14010915`. A `text/html` answer means the file is missing from `dist`.
      Copy it (step 3) and restart `vp run start`.
- [ ] Map font and Arimo load (no external font requests in the Network panel).
- [ ] `/data/network.geojson` and `/data/traffic/base*.json` load (200).
- [ ] Every demo closure computes instantly (cache hit) and shows "modelový odhad".
- [ ] Detours show for every demo closure, without the network.
- [ ] Demo login works and lists the demo users. Reviewer flow works.
- [ ] No request in the Network panel goes to a host other than 127.0.0.1.
- [ ] Laptop: power connected, sleep off, notifications off, browser zoom 100 %, `prefers-reduced-motion` as intended.

## During the demo

- Keep the `vp run start` terminal visible on a second screen. A new, uncached closure takes ≈ 50 s per day type.
  Say so, or show a pre-warmed closure.
- The model is uncalibrated: say "modelový odhad", never "live" or "real traffic".
- If the API dies, run `vp run start` again (rebuild + start takes a few seconds). Results and detours are on disk,
  so nothing has to be recomputed.

## Spare

Second machine: same steps 1–6 from a fresh clone. Copy `apps/sim/data/work/sim` (base snapshots + `cache/`) and
`olomouc.pmtiles` over by disk or AirDrop first, so no SUMO or Valhalla work is needed there.
