# Detour recommender – executive summary of requirements

*Self-contained spec, framework-agnostic (the tech stack is still being decided). A working TypeScript reference
implementation exists in `route-optimizer/detours/` (see §10); it may be ported, not required.*

## 1. Goal

In the Olomouc road-closure planner (hackathon project), when a user closes a road segment on the map, propose
**one detour per vehicle category** around it, with its extra length and time, so the D-15 "Návrhy objížděk" screen
(design: `D-15_Navrhy_objizdek.png` in the repo root) can show one card per category.

## 2. Scope

| In scope | Out of scope |
|---|---|
| Detour route per category and direction, with +km / +min vs. driving through the open road | Truck/bus traffic volumes ("+voz/h" for trucks/buses) – only the car simulation produces flows |
| Status when a category cannot use / get around the road | UI design (owned by another team member) |
| Persistent cache so a demo works offline | Changing the traffic simulation (stays car-only) |
| | Daniel's parallel `closure-simulator` (branch `origin/dan/simulation`) – don't depend on or merge with it; avoid his names `build_transit.py`, `src/transit/` |

## 3. Vehicle categories

| id | Card label (Czech, as in the design) | Router profile | Vehicle preset (send explicitly) |
|---|---|---|---|
| `car` | Osobní vozidla | Valhalla `auto` | – |
| `truck` | Nákladní vozidla nad 3,5 t | Valhalla `truck` | articulated truck: weight 21.77 t, height 4.11 m, width 2.6 m, length 21.64 m, axle_load 9.07 t |
| `mhd` | Autobusy MHD | Valhalla `bus` | 12 m city bus: height 3.2 m, width 2.55 m, length 12 m, weight 18 t |

Always compute all three for every closure. MHD = one generic bus route (no GTFS lines/stops). Vans ≤ 3.5 t count as
cars (Valhalla's `truck` profile applies truck bans even at 3.5 t). Without explicit bus sizes Valhalla routes buses
with car dimensions (verified: through a 2.2 m underpass).

## 4. Interface contract (language-neutral JSON)

**Input** – the closure as geometry (OpenStreetMap coordinates of the clicked road piece(s), WGS84 `[lon, lat]`):
```json
{ "closure": { "segments": [ { "coords": [[17.247068, 49.593219], [17.246028, 49.593102]], "name": "Tylova", "oneway": true } ] } }
```
- `coords` ≥ 2 points; `name`, `oneway` optional. One-way pieces are given **in their travel direction**.
- Several pieces may be sent (e.g. a whole street); both directed copies of a two-way road may be sent.

**Output:**
```json
{
  "key": "8c443ee1d0671a25", "cached": true, "computedAt": "2026-11-21T21:51:28.321Z", "profileVersion": 1,
  "legs": [{
    "road": "Tylova", "direction": "západ", "closedLen": 140,
    "from": { "lon": 17.24725, "lat": 49.59408, "heading": 171 },
    "to":   { "lon": 17.246221, "lat": 49.593622, "heading": 82 },
    "results": {
      "car":   { "status": "ok", "detour": { "km": 0.3, "min": 1.5, "via": ["tř. Svobody", "Vančurova"], "coords": [[17.2, 49.5]] },
                 "baseline": { "km": 0.29, "min": 1.2 }, "deltaKm": 0.01, "deltaMin": 0.3 },
      "truck": { "status": "not-allowed" },
      "mhd":   { "status": "cut-off" }
    }
  }],
  "attribution": "© OpenStreetMap contributors · routing: Valhalla (FOSSGIS)"
}
```
- One **leg** per drivable direction through each connected closed stretch. `direction`: Czech compass word of
  travel (sever, severovýchod, východ, jihovýchod, jih, jihozápad, západ, severozápad). `closedLen` in metres.
- `via`: street names of the detour in order, excluding the closed road. km rounded to 0.01, min to 0.1.
- **Statuses:** `ok` (detour found) · `cut-off` (category drives the road when open, but no way around) ·
  `not-allowed` (category doesn't drive this road even when open: ban, size limit, wrong way) · `error` (router or
  network failure; never cached; optional `message`).
- `attribution` must be displayed with the routes.

**Closure key** (cache id; identical in every implementation so caches are shareable): for each piece, the
coordinates formatted `lon.toFixed(6),lat.toFixed(6)` joined by `;`, taking the lexicographically smaller of forward
and reversed order; remove duplicates; sort; join with `|`; prefix `v<profileVersion>|`; SHA-256; first 16 hex chars.
Bump `profileVersion` whenever presets or the method change.

## 5. Method (per closure)

1. **Stretches:** chain pieces that share end points (after 6-decimal rounding) into lines. Directions: travel
   direction only if every piece is one-way, else both.
2. **Exclusion areas:** for each piece, squares of ~4 × 4 m (half-side `min(2 m, len/4)`) at interior points, one per
   ~50 m (`n = max(1, floor(len/50))`, at fractions `(k+0.5)/n`). Sent as Valhalla `exclude_polygons`. *Not* long
   buffers (they also block bridges/crossing streets and vanish on short pieces) and *not* `exclude_locations` points
   (they leaked when both route ends sat on the same Valhalla edge).
3. For each direction and category:
   1. **Through-route (road open):** from a point 300 m before the line's start (straight-line offset opposite to the
      first segment's heading) via a `through` location at the line's midpoint (heading of travel, tolerance 45°) to
      300 m beyond its end. If Valhalla returns error 442, or the **longest continuous run** of the route within 5 m
      of the closure is < 70 % of the closure length → `not-allowed`.
   2. **Detour ends:** `from` = point 80 m before that run starts, `to` = 80 m after it ends, both measured along the
      through-route, with heading of travel (tolerance 45°). This puts the detour on the approach traffic really uses
      (handles turn bans, split carriageways, one-ways – a self-built street graph failed on this).
   3. **Detour:** route `from → to` with the exclusion areas. On error 442 retry with ends 150 m, then 300 m out; still
      442 → `cut-off`.
   4. **Baseline:** same `from → to` without exclusions → `deltaKm`, `deltaMin`.
   5. **Leak check:** metres of the detour within 5 m of the closure minus 8 m at each end; > 15 m → log a warning.
4. Use the first category's `from/to` that succeeded as the leg's `from/to`. Drop a direction where every category is
   `not-allowed` if another direction of the same stretch works (one-way road sent without the flag).

Cost: 3 router calls per direction and category (+ retries) → ≈ 9 calls one-way, ≈ 18 two-way.

## 6. External service: Valhalla

- Public server `https://valhalla1.openstreetmap.de/route` (FOSSGIS; free, no key, CORS open). Rules: **max 1 request
  per second** (use one serialised queue, ≥ 1.1 s gap), no heavy use, generic app `User-Agent`
  (e.g. `olomouc-detour-hackathon/0.1`, **no personal data**), show attribution, no uptime guarantee.
- Request fields used: `locations` (lon, lat, heading, heading_tolerance, type `through`), `costing`,
  `costing_options`, `exclude_polygons`, `directions_type: "maneuvers"`, `units: "kilometers"`. Response: `trip.summary`
  (length km, time s), `trip.legs[].shape` (polyline, precision 6), `maneuvers[].street_names`. Error code 442 = no route.
- Server URL must be configurable (self-hosted Valhalla in Docker with the Czech OSM extract has the same API; then no
  rate limit). Don't use `alternates` (unreliable, not supported with > 2 locations).
- Rejected alternatives: Mapy.cz (no truck/bus, cannot be told about a closure), GraphHopper free (car only), TomTom
  (rectangles only), OpenRouteService/HERE (keys, untested).

## 7. Caching and runtime behaviour

- Compute **on demand** when a road is clicked; persist each result as `<key>.json`; serve cache hits without calling
  Valhalla. The cache is **committed to git** so teammates and the demo machine share it; the demo is a recorded video,
  so all shown closures must be cached beforehand.
- Cache must be readable as static files by the frontend (no backend needed during the recording).
- Don't cache results containing `error`. De-duplicate concurrent requests for the same key. Offer a "recompute"
  option and a batch/CLI way to fill the cache without the UI.
- A new closure takes ~10–20 s → the UI needs a loading state.
- Validate input (non-empty segments, ≥ 2 numeric `[lon, lat]` pairs each); reject malformed JSON with HTTP 400.

## 8. Acceptance tests (live, 21 Nov 2026; exact geometries in `route-optimizer/public/detours/examples/index.json`)

| Closure | Expected |
|---|---|
| Tylova, whole street (140 m, one-way, the D-15 scenario) | 1 leg `západ`; car/truck/mhd `ok`, via Vančurova, ≈ +0.01 km / +0.3 min |
| 1. máje, longest block (136 m, one-way, centre) | 1 leg `severozápad`; all `ok`, via Masarykova třída > Husova > Komenského, ≈ +0.34 km |
| Dobnerova, middle block (58 m, two-way, residential) | 2 legs; car + mhd `ok` (≈ +0.64 km / +0.37 km), truck `not-allowed` both ways |
| Same closure sent reversed / as both directed copies | same key |

Results can drift slightly as OpenStreetMap is edited. A detour must never run along the closed road (leak ≈ 0 m).

## 9. Known limitations / pitfalls

- Detour times are free-flow (no congestion); they don't match the simulation's 7:00 times.
- Valhalla ignores the Czech tag `maxweightrating:hgv` (Tylova is signed max 6 t, the 21.8 t truck still routes
  through) → truck results can be too permissive; a stricter check would read that OSM tag.
- Dual carriageways are two separate one-way roads; closing one side leaves the other open.
- The detour end after the closure follows the main continuation of traffic, not necessarily the same street.
- The design mock's numbers (e.g. "+0,8 km via Švermova") are placeholders, not real results.

## 10. Not yet built (next steps)

1. **D-15 UI cards** from the output (one per category; states for `cut-off` / `not-allowed`; choose which direction
   to show on two-way roads).
2. **"Most loaded street +N voz/h"**: match `detour.coords` to the car simulation's road segments and take the largest
   flow change; for truck/bus cards it can only be the car change (label it) or be hidden.
3. **Drag-a-waypoint editing**: accept via points, pass them as `through` locations, reject points on the closure.
4. Optional stricter truck/bus permission check; optional per-line MHD info from DPMO GTFS
   (`https://www.dpmo.cz/doc/dpmo-olomouc-cz.zip`; attribution "Zdroj dopravních dat: Dopravní podnik města Olomouce,
   a.s. – www.dpmo.cz"; raw files must not be redistributed).

**Reference implementation** (TypeScript, Node built-in http, no dependencies): `route-optimizer/detours/` –
`types.ts` (contract), `client.ts` (key + fetch), `core.ts` (method), `valhalla.ts` (queue, presets), `geo.ts`
(geometry), `service.ts` (cache, HTTP handler), `server.ts`, `cli.ts`; overview in `detours/README.md`, full notes in
`route-optimizer/docs/detour-recommender.md`.
