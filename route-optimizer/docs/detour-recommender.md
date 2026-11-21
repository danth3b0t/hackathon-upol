# Detour recommender – handoff for the next phase

> **Status (21 Nov 2026, branch `omar-detour`):** **detour service built** in `route-optimizer/detours/` and
> tested live: `npm run dev` serves `POST /api/detours`, results are cached to `public/detours/cache/` (committed),
> three real examples are precomputed. Not built: waypoint dragging (`via`), the optional neediness check (§7), mapping
> detours onto simulator edges. The old prototype `src/detour.ts` was removed (superseded by §6). Keep this line current.

## 0. Running it

```sh
cd route-optimizer
npm run dev                                   # app + POST /api/detours on the same server
npm run detours                               # standalone service, http://localhost:8787/api/detours
npm run detours:compute -- request.json       # fill the cache without the UI (a DetourRequest or an array)
npm run detours:compute -- --examples --refresh   # recompute public/detours/examples/*
```
- A new closure takes ~9 s (one-way) to ~20 s (two-way) on the public Valhalla server (1 request/s); the server log
  shows each category's result. Repeated clicks and the video recording read `public/detours/cache/<key>.json`.
- `?refresh=1` on the endpoint (or `--refresh`) recomputes and overwrites the cache entry. Results with router
  errors are returned but not cached.
- Env: `VALHALLA_URL` (self-hosted server), `VALHALLA_GAP_MS` (default 1100; 0 for your own server), `PORT` (8787).
- Commit new files in `public/detours/cache/` so the UI person and the recording machine get them.

| File | Role |
|---|---|
| `detours/types.ts` | data contract (§4), category labels, `PROFILE_VERSION` |
| `detours/client.ts` | `fetchDetours()` for the UI, `closureKey()` |
| `detours/core.ts` | the method (§6): `computeDetours(segments)` |
| `detours/valhalla.ts` | Valhalla queue (1 req/s, User-Agent), vehicle presets `COSTING` |
| `detours/geo.ts` | geometry helpers, exclusion squares, polyline decoding |
| `detours/service.ts` | disk cache, in-flight de-duplication, HTTP handler |
| `detours/server.ts`, `detours/cli.ts` | standalone server, cache-filling CLI |
| `vite.config.ts` | mounts the handler at `/api/detours`; ignores cache writes for reloads |

## 1. What this part does and who owns what

When a road segment is closed in a scenario, the detour recommender proposes **one detour per vehicle category** around
it:

| Category | Card label (`CATEGORY_LABELS`) | Valhalla costing | Vehicle preset |
|---|---|---|---|
| `car` | Osobní vozidla | `auto` | – |
| `truck` | Nákladní vozidla nad 3,5 t | `truck` | Valhalla default articulated truck, sent explicitly: weight 21.77 t, height 4.11 m, width 2.6 m, length 21.64 m, axle load 9.07 t |
| `mhd` | Autobusy MHD | `bus` | 12 m solo city bus: length 12 m, width 2.55 m, height 3.2 m, weight 18 t |

Ownership:
- **Detour logic / backend** – Omar (this document). Exposes data and functions; does **not** build UI.
- **UI, including the D-15 "Návrhy objížděk" view** – another person and their agents. Design mock:
  `hackathon-upol/D-15_Navrhy_objizdek.png` (untracked, repo root). Its numbers (e.g. Tylova "+0,8 km via Švermova")
  are mock data – the real Tylova result is in §8.
- **Traffic simulation** – `route-optimizer` (car-only static assignment). Stays car-only.
- **Daniel's `closure-simulator`** (branch `origin/dan/simulation`, SUMO) – developed in parallel. **Do not merge with,
  extend or depend on it.** Avoid his names: `scripts/build_transit.py`, `src/transit/`.

## 2. Decisions and why

| Decision | Reason |
|---|---|
| Router = **public Valhalla** `https://valhalla1.openstreetmap.de` | Free, no key, open source, has `auto`/`truck`/`bus`, can exclude areas, knows turn bans and split carriageways. Mapy.cz has no truck/bus and cannot be told about a closure; GraphHopper free = car only; TomTom avoids rectangles only; ORS/HERE need keys. |
| Car detour = Valhalla `auto` route (not the simulation's re-routing) | Same source and units as truck/MHD. Free-flow times, so it can differ from where the simulation sends cars. |
| MHD = one generic `bus` route, **no GTFS lines/stops** | Matches the design's single "Autobusy MHD" card. Per-line detours were prototyped and work, but are out of scope (§10). |
| Closures defined by **OpenStreetMap geometry** (the clicked segment's `coords`), not by `olomouc.json` edge ids | `olomouc.json` is not on the dev machine; geometry keys survive network rebuilds. |
| Compute **on click**, cache to **disk**, cache **committed** in `public/detours/cache/` | The demo is a recorded video. First click computes (rate-limited); later clicks and the recording read static files – no server, no network. |
| Always compute all three categories | The UI decides what to show; "may this category use the road?" falls out of the method as status `not-allowed` (§6). |
| Both directions for two-way roads | Backend returns both legs; the UI picks (the design shows one arrow). |
| No per-category flows ("+voz/h" for trucks/MHD) | Only the car model produces flows. |

## 3. Architecture

```
UI ── fetchDetours(request) ──┬─▶ GET  public/detours/cache/<key>.json   (static, committed)
       detours/client.ts      └─▶ POST /api/detours  → detour service (Vite plugin or node:http)
                                                         ├─ writes public/detours/cache/<key>.json
                                                         └─ Valhalla queue: 1 request at a time, ≥ 1.1 s apart
```
- `route-optimizer/detours/types.ts` – the data contract (§4). `route-optimizer/detours/client.ts` – `closureKey()`,
  `fetchDetours()`. Both framework-free, run in the browser and in Node 26 (`node file.ts`).
- The service runs inside the Vite dev server (plugin in `vite.config.ts`) or standalone (`npm run detours`).
- Concurrent requests for the same closure share one computation; all Valhalla calls go through one queue.
- Why a service and not browser code: the UI only knows `fetchDetours()`; router swap (self-hosted Valhalla), rate
  limiting, caching and future simulation hooks change server-side only.

## 4. API contract (`detours/types.ts` is the source of truth)

Request (`DetourRequest`; the segment shown is one of Tylova's four pieces):
```jsonc
{
  "closure": { "segments": [ { "coords": [[17.247068, 49.593219], [17.246947, 49.593208], [17.246111, 49.593105], [17.246028, 49.593102]], "name": "Tylova", "oneway": true } ] },
  "categories": ["car", "truck", "mhd"],  // optional, default all
  "neediness": false                      // optional, reserved (§7)
}
```
Response (`DetourResponse`), shape of a real cached file (values shortened):
```jsonc
{
  "key": "8c443ee1d0671a25", "cached": true, "computedAt": "2026-11-21T21:51:28.321Z", "profileVersion": 1,
  "legs": [{
    "road": "Tylova", "direction": "západ", "closedLen": 140,
    "from": { "lon": 17.24725, "lat": 49.59408, "heading": 171 },   // detour start, on the real approach
    "to":   { "lon": 17.246221, "lat": 49.593622, "heading": 82 },  // detour end
    "results": {
      "car":   { "status": "ok", "detour": { "km": 0.3, "min": 1.5, "via": ["tř. Svobody", "Vančurova", "tř. Spojenců", "Bezručova"], "coords": [[…]] },
                 "baseline": { "km": 0.29, "min": 1.2 }, "deltaKm": 0.01, "deltaMin": 0.3 },
      "truck": { … }, "mhd": { … }
    }
  }],
  "attribution": "© OpenStreetMap contributors · routing: Valhalla (FOSSGIS)"
}
```
Statuses: `ok` = detour found; `cut-off` = no way around for this category (but it drives the road when open);
`not-allowed` = this category does not drive this road even when open (ban, weight/size limit, wrong way);
`error` = router/network failure (never cached).

**Closure key** (`closureKey()`): SHA-256 of the coordinates rounded to 6 decimals (as in `olomouc.json`), each piece
in a fixed direction (both directions of a two-way road → same key), duplicates removed, sorted, plus
`PROFILE_VERSION`; first 16 hex chars. It is also the cache file name. Bump `PROFILE_VERSION` when presets or the method
change.

## 5. UI kit – how to use it now

```ts
import { fetchDetours } from '../detours/client';
import { CATEGORIES, CATEGORY_LABELS, type DetourResponse } from '../detours/types';

const res: DetourResponse = await fetchDetours({ closure: { segments: [{ coords: edge.coords, name: edge.name }] } });
```
- Send the clicked segment's geometry. In route-optimizer a two-way road is two directed edges with the same
  geometry reversed – send one or both, the key is the same.
- Cache hit → static file, no network. Miss → `POST /api/detours` computes it (seconds; show a loading state).
- **Examples:** `public/detours/examples/index.json` lists `{ slug, title, key, request }`; the full responses are in
  `public/detours/examples/<slug>.json` and also in `public/detours/cache/<key>.json`, so
  `fetchDetours(example.request)` returns them. Exact key hits for clicks in the app only happen when the clicked
  geometry is identical (same OSM nodes).

| Example | Closure | Legs | Statuses |
|---|---|---|---|
| `tylova` | Tylova, whole street, 140 m, one-way (D-15 design scenario) | west | car/truck/mhd ok |
| `1-maje` | 1. máje, longest block, 136 m, one-way (centre, tram street) | north-west | car/truck/mhd ok |
| `dobnerova` | Dobnerova, middle block, 58 m, two-way (residential) | north-west, south-east | car ok, **truck not-allowed**, mhd ok |

Mapping to the D-15 design:

| Design element | Source |
|---|---|
| Card "Trasa n · <category>" | `legs[i].results[category]`, label `CATEGORY_LABELS` |
| "via Švermova", "via tř. Spojenců a Palackého" | `detour.via` (UI picks the 1–2 most relevant) |
| "+0,8 km · +3 min" | `deltaKm`, `deltaMin` |
| Route line, numbered circle, arrow | `detour.coords`, `legs[i].from/to`, `direction` |
| "nejvíce zatížená ulice Švermova +140 voz/h" | **Not from this service.** Car simulation flows (route-optimizer): match `detour.coords` to simulator edges, take the largest flow change (cf. `renderAffected` in `src/main.ts`). For truck/MHD cards it can only be the all-car change – label it so or hide it. |
| Draggable waypoint, arrow keys, "Upravená trasa" | **Not built.** Future: `via` points in the request (Valhalla `through` locations; a waypoint on the closed road returns error 442 – block it in the UI). |
| "Uložit objížďky", "Obnovit návrh" | UI state; reset = re-request (cache hit). |
| No-detour states | `cut-off` / `not-allowed` – the design has no card state for them yet. |

## 6. How a detour is computed (`detours/core.ts`)

Per closure: chain the closed pieces into one line; directions = the travel direction for one-way pieces, both
otherwise. Then **per direction and per category**:
1. **Through-route** (road open): from ~300 m before the closure's start (straight-line offset, Valhalla snaps it) via
   a `through` location at the closure's middle (heading of travel, ±45°) to ~300 m beyond its end. If it fails (442)
   or its **longest continuous run along the closure** is < 70 % of the closure length → `not-allowed`.
2. **Detour ends** on that real route: `from` = 80 m before the run starts, `to` = 80 m after it ends (with headings).
   This automatically uses the approach traffic really takes (turn bans, split carriageways, one-ways).
3. **Detour** = route `from → to` with `exclude_polygons`: ~4 m squares at interior points of each closed piece
   (one per ~50 m). If 442, retry with ends 150 m and 300 m out; still 442 → `cut-off`.
4. **Baseline** = the same `from → to` with the road open → `deltaKm`, `deltaMin`.
5. **Leak check**: metres of the detour along the closure minus 8 m at each end (must be ~0).
- Requests: 3 per direction and category (+ retries) → one-way closure ≈ 9, two-way ≈ 18 ≈ 20 s at 1 req/s.
- Several closed pieces are chained into stretches by shared end points; each stretch gets its own legs. If a
  direction is `not-allowed` for every category while the other works (a one-way road sent without `oneway`), it is
  dropped.
- The example geometries were taken from OpenStreetMap (Overpass) once; the service only uses the request geometry.

**Why not the earlier "junction graph" method** (Overpass street graph + `detourLegs()`, removed prototype): it has no
turn bans and splits junctions differently from Valhalla. On Tylova it picked tř. Svobody approaches from which Valhalla
never turns into Tylova, so the "detour" was just the normal route. Valhalla's own through-route shows the real entry
(southbound tř. Svobody carriageway 167475599 → Tylova). The public Overpass server was also overloaded (HTTP 502)
during testing – the service should not depend on it.

Valhalla rules (FOSSGIS public server): max 1 request/s, no heavy use, send a generic app `User-Agent` (no personal
data), show OSM + routing attribution, no availability guarantee. A self-hosted Valhalla (Docker + Czech OSM extract)
has the same API.

## 7. Optional "neediness" layer (non-blocking, not built)

"May trucks / buses drive the closed road at all?" The through-route of §6 step 1 already answers it per category
(`not-allowed`). A separate check could use Valhalla `/locate` with `verbose: true` per category on the closed road.
Caveat from §8: Valhalla ignores some Czech weight tags (`maxweightrating:hgv`), so "allowed" can be too optimistic for
trucks; reading those OSM tags directly would close the gap.

## 8. Verified facts (live tests, 21 Nov 2026) – regression cases

- Categories differ where rules differ: Nová Ulice → Hodolany car 6.5 km, 12 t truck 8.6 km, 40 t truck 10.1 km.
- Dobnerova: car and bus detours ≈ +0.4–0.6 km; the articulated truck is `not-allowed` in both directions.
- 1. máje (136 m block, one-way): detour 0.64 km via Masarykova třída > Husova > Komenského vs 0.30 km open, all
  categories. Earlier test: `exclude_locations` points on 1. máje did not block the road; polygons did.
- **Tylova** (one-way west, 140 m, 4 OSM pieces, `maxweightrating:hgv=6` except delivery): traffic enters from the
  southbound carriageway of tř. Svobody; the real detour is via the parallel Vančurova, only +0.01 km / +0.3 min.
  Valhalla routes the 21.8 t truck through Tylova despite the 6 t sign → Valhalla ignores `maxweightrating:hgv`.
- Using a 3.5 t `truck` for vans is wrong: Valhalla still applies truck bans (`hgv=no`) → vans = `auto`.
- `bus` with default options drove through the 2.2 m underpass on Dr. Milady Horákové; with bus dimensions → 442.
  Always send bus dimensions.
- Lazecká (signed max 12 t, like ~104 ways in Olomouc): 12 t truck routes, 18 t gets 442 – presets matter.
- Valhalla `alternates`: unreliable (asked 3 → got 1; with exclusion → 0) and not supported with > 2 locations.
- I/46 (Dr. Milady Horákové) is a dual carriageway: each carriageway is a separate one-way road.
- Valhalla public server answers CORS (`Access-Control-Allow-Origin: *`).

## 9. Pitfalls

- Valhalla times are free-flow; they don't match the simulation's congested times at 7:00.
- Truck routing is only as good as OSM tags **and** Valhalla's support for them (see `maxweightrating:hgv`).
- The detour end after the closure (`to`) follows wherever the through-route continues; it is 80 m past the closure
  on the main continuation, not necessarily on the same street.
- A whole Valhalla edge is excluded when a square touches it – closing part of a block closes the block.
- `closure-authority/.cache/` is untracked on this branch (missing `.gitignore` rule from branch `omar-csv-owners`);
  don't `git add -A`.

## 10. Next steps

Backend (this part), remaining:
1. Waypoint dragging: accept `via` points in the request (Valhalla `through` locations; reject points on the closure).
2. Optional neediness check (§7), incl. reading `maxweightrating:hgv` from OSM.
3. Map detours onto route-optimizer edges (needs `public/data/olomouc.json`) for "most loaded street".

For the UI / next phase:
- Build the D-15 cards on `public/detours/examples/*.json`; call `fetchDetours()` on click (loading state: a new closure takes 10–20 s).
- Decide which direction to show for two-way roads, and the card states for `cut-off` / `not-allowed`.
- "Most loaded street": from the car simulation along `detour.coords`.
- Waypoint dragging needs the `via` extension (§5).

Possible later extensions (not decided): per-line MHD detours from DPMO GTFS
(`https://www.dpmo.cz/doc/dpmo-olomouc-cz.zip`, 13 tram + 28 bus lines with shapes; licence: free use incl. commercial,
no redistribution of the raw files, attribution "Zdroj dopravních dat: Dopravní podnik města Olomouce, a.s. –
www.dpmo.cz"), car detour from the simulation's congested times, self-hosted Valhalla.

## 11. References

- Valhalla API: https://valhalla.github.io/valhalla/api/route/api-reference/
- FOSSGIS server terms: https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/ ·
  https://routing.openstreetmap.de/about.html
- Mapy.com routing spec (why rejected): https://api.mapy.com/v1/docs/routing/openapi.json
- DPMO GTFS: https://mobilitydatabase.org/feeds/gtfs/mdb-1901
- Simulator model and limits: `route-optimizer/README.md`
