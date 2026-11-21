# Detour recommender – how it works

## What it does

You close a road on the map. For that closure it proposes **one detour per vehicle type**:

| Card | Vehicle used for routing |
|---|---|
| Osobní vozidla | normal car |
| Nákladní vozidla nad 3,5 t | articulated truck (21.8 t, 21.6 m, 4.1 m) |
| Autobusy MHD | 12 m city bus |

For each one you get the route on the map, the streets it goes through ("via Vančurova"), and how much longer it is
than driving through the open road ("+0.34 km · +0.8 min"). Two-way roads get a detour for each direction.
If a vehicle type isn't allowed on the road anyway (e.g. trucks in a residential street), it says so instead.

Example, 1. máje (one-way block in the centre): detour via Masarykova třída > Husova > Komenského, +0.34 km.

## Why it works

- **The routing is done by Valhalla**, a free open-source route planner on OpenStreetMap data (public server, no
  API key). It knows one-way streets, turn bans, truck bans, bus lanes and height/weight limits.
- **We tell Valhalla about the closure** by putting tiny no-go squares (4 × 4 m) on the closed road. Valhalla then
  has to find another way.
- **We let Valhalla show us where traffic really comes from.** First we ask for a route *through* the closed road
  (road still open). Where that route enters and leaves the closure is where the detour should start and end –
  so it always starts on a street traffic actually uses, even at messy junctions (split carriageways, turn bans).
  If that route can't use the road at all, the vehicle type is "not allowed" there.
- **Detour vs. normal route:** we route between the same two points twice – once with the closure, once without –
  and the difference is the "+km / +min".
- **Everything is cached.** Each result is saved as a small JSON file. The first click takes 10–20 s (the public
  server allows 1 request per second); after that it's instant and works offline – good for a recorded demo.

## How to use it

```sh
cd route-optimizer
npm run dev          # app + detour API on the same server
```

From the frontend:

```ts
import { fetchDetours } from '../detours/client';

const result = await fetchDetours({ closure: { segments: [{ coords: clickedRoad.coords, name: clickedRoad.name }] } });
// result.legs[0].results.car   → { status: 'ok', detour: { km, min, via, coords }, deltaKm, deltaMin }
// result.legs[0].results.truck → { status: 'not-allowed' }  …
```

Ready-made examples to build the UI with: `public/detours/examples/` (Tylova, 1. máje, Dobnerova).
Fill the cache without the UI: `npm run detours:compute -- request.json`.

## How to build the rest on this

| Next piece | How, on this setup |
|---|---|
| **D-15 cards in the UI** | Call `fetchDetours()` when a road is closed; one card per `results.car / truck / mhd`, show a spinner for new closures (10–20 s). Labels are in `CATEGORY_LABELS` (`types.ts`). |
| **"Most loaded street +140 voz/h"** | Not from Valhalla: take the detour line (`detour.coords`), find the simulator's road segments along it, and read the traffic change from the existing car simulation. |
| **Drag a waypoint to change the route** | Add `via` points to the request; in `core.ts` pass them to Valhalla as `through` locations. Refuse points placed on the closed road. |
| **Show/hide trucks or buses per road** | Already partly there (`not-allowed`). Valhalla ignores some Czech truck signs (`maxweightrating:hgv`), so a stricter check would read that tag from OpenStreetMap. |
| **No dependence on the public server** | Run Valhalla yourself in Docker with the Czech map and set `VALHALLA_URL` – no code changes. |
| **Bus lines and stops** | DPMO publishes timetables (GTFS). Lines running along the closed road can be listed and their skipped stops shown – a separate addition. |

## Limits to keep in mind

- Detour times assume empty roads (no rush-hour traffic); the traffic simulation is separate.
- Truck routes are only as good as the truck signs mapped in OpenStreetMap.
- The public routing server is free but has no guarantee – commit the cache files before the demo.

More detail (data format, method, test results): `docs/detour-recommender.md`.
