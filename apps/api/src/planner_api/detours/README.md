# Detours: how to call them (for the web app)

Contract: `detour-requirements.md` §4. Result and job fields are **camelCase** (shared with the committed cache files),
unlike the rest of the API. Generated client: `useSubmitDetours`, `getDetoursKey`, `useGetDetours` from
`packages/api-client`. Responses are `{ status, data }`.

## 1. Prefetch on selection (D-05a) and on draft save

```ts
// debounced ~1.5 s after the selected edges stop changing, and on "Uložit rozpracované"
submitDetours({ edges, priority: "draft" });
```
- Send the SUMO edge ids as selected (both directions = both ids). The server looks up the OSM geometry.
- A newer `draft` from the same session drops the older selection's work if it has not started yet. Results
  that are already finished stay cached.
- Fire and forget. 200 = already cached, 202 = queued. On 429 (too many pending jobs per session), just skip it.

## 2. User waiting on D-15 / D-07c

```ts
const r = await submitDetours({ edges, priority: "waiting" }); // moves the job to the front
if (r.status === 200) show(r.data);                            // DetourResult
else if (r.status === 202) poll(r.data.key);                   // DetourJob
```
Poll `useGetDetours(key, { query: { refetchInterval: (q) => (q.state.data?.status === 202 ? 2000 : false) } })`:

| HTTP | Body | UI |
|---|---|---|
| 200 | `DetourResult` | cards; a category with `status: "error"` means a router failure (shown once, never cached): "Objížďku se nepodařilo spočítat" + "Zkusit znovu" → resubmit with `recompute: true` |
| 202 | `DetourJob` `{status: queued\|running, callsDone, callsTotal, queuePosition, etaS}` | "Objížďky se počítají…" with progress `callsDone/callsTotal`, "ve frontě: N", "≈ etaS s" |
| 404 `detours_not_computed` | not computed or dropped (superseded) | resubmit with `priority: "waiting"` |
| 502 `detours_failed` | worker failure | error state + retry |

A new closure takes about 10–40 s, because the public Valhalla server allows 1 request/s for the whole app.

## 3. Rendering a result

- `legs[]`: one per drivable direction. `direction` is a Czech compass word. Two-way roads have 2 legs, so pick
  one, e.g. a toggle labelled with `direction`.
- `legs[i].results.{car,truck,mhd}.status`:
  - `ok`: `deltaKm`, `deltaMin`, `detour.via` (street names), `detour.coords` ([lon, lat] line for the map).
  - `cut-off`: "Objížďka neexistuje – úsek nelze objet".
  - `not-allowed`: "Tato kategorie úsekem neprojíždí ani bez uzavírky".
- Times are free-flow ("bez kongescí"), not the simulation's times.
- Always show `attribution` with the routes.

## Ops

- Cache: `apps/api/detour-cache/<key>.json` (committed, the offline fallback).
- Fill the cache for the seeded closures: `cd apps/api && uv run python -m planner_api.detours fill --seed`.
- Settings: `PLANNER_VALHALLA_URL`, `PLANNER_VALHALLA_GAP_S` (≥ 1.1 for the public server).
- Live tests: `DETOUR_LIVE=1 uv run pytest -m live tests/detours`.
