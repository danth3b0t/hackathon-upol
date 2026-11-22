# @uzavirky/map

MapLibre stage and map layers for Plánovač uzavírek · Olomouc (port of `closure-simulator/src/map`). TS source package:
`import { … } from "@uzavirky/map"`. The app also imports `maplibre-gl/dist/maplibre-gl.css` once.

## Setup in apps/web

1. Dependency: `"@uzavirky/map": "workspace:*"`.
2. Tiles (14 MB, gitignored, never precompress, server must answer Range with 206 – vite dev/preview do):
   `vp run @uzavirky/map#tiles:fetch -- $PWD/apps/web/public/tiles/olomouc.pmtiles`
   (or `TILES_FROM=/path/olomouc.pmtiles` to copy a verified file). Default URL: `<BASE_URL>tiles/olomouc.pmtiles`;
   override with `configureStage({ tilesUrl })` before the first `MapStage`. Missing tiles → plain map + `useBasemapOff()`.
3. Data: `network.geojson` and hourly results (`base.json` layout) under `public/data/`.
4. CSS: `#map` must fill its positioned parent (`position:absolute; inset:0`); a `.sr-only` class must exist (Tailwind has it).

## API

```tsx
const [network] = useNetwork();                       // fetch once per page (default <BASE_URL>data/network.geojson)
const index = useMemo(() => network && indexNetwork(network), [network]);
const traffic = useMemo(() => network && index && trafficModule(network, index), [network, index]); // create ONCE
const draft = useMemo(() => index && draftModule(index), [index]);
const readings = useMemo(() => hourReadings(base, hour, scenarioDelta), [base, hour, scenarioDelta]);

<div className="relative h-dvh">
  <MapStage view={{ id: "planner", label: "Mapa uzavírek", bounds: CITY, doubleClickZoom: false,
                    padding: () => ({ top: 16, bottom: 16, left: 16, right: 412 }) }}
            modules={[entry(traffic, { readings, mode, selected, onSection: toggle, focus }), entry(draft, { sections: selected })]}>
    {/* overlays: legend, controls, the card */}
  </MapStage>
</div>
```

- **Module state objects**: a new object/Map identity triggers `apply`; keep them stable otherwise (memoise).
  Hour switch = new `readings` Map → feature-state for changed edges only. Mode switch = paint properties.
- `trafficModule` state: `readings`, `mode: "traffic" | "change"`, `selected` (section ids, card hint only),
  `onSection(sectionId)` (click toggles a whole section = both directions), `focus` (section highlighted from the panel),
  `muted` (dim under detours).
- `draftModule` state: `sections` → dashed black line with white casing.
- Section ids: `index.sectionId(edgeId)`, edges of a section: `index.section(id)`. `index.search(q)` →
  `{ section, name, extent }` for the search field. `index.extent(road)` → "v úseku A – B".
- **Card**: `useMapCard<SegmentCard>()` → `{ text, card, lngLat, pinned } | null`. Hover opens it, click/tap pins it
  (stays until `closeMapCard()` or the next click). `card.card` = `{ street, extent, directions: [{ label, value, color }],
  selected, hint }` – all display-ready Czech text; render `section` never (it is an id). Owner chip comes from the app.
  Position: `useProjected(card.lngLat)` (re-renders on map move); on phone render it in the bottom sheet instead.
  The same text goes to the visually hidden `#map-readout` (`aria-describedby` of the map region).
- `<LegendSwatch kind={row.kind} />`: the 32×12 sample for a legend row, drawn like its map layer (dashed draft with
  casing, hatched planned, date chip, detour line with badge).
- `legendFor(mode, { draft, planned, detours })` → `{ title, scale: { colors, labels } | null, rows }` for the 256 px legend.
- `fitMap(points)` frames points in the visible area (jumps under reduced motion). `useStageMap()` gives the map
  (zoom buttons: `map.zoomIn()`). `useMapError()` → non-null when WebGL 2 is unavailable (show the system-error state).
- Tokens/classes: `TOKENS`, `CONGESTION_STEPS` (1.15/1.45/1.9), `VOLUME_STEPS` (200/800/1600), `CHANGE_STEPS` (30/350),
  `congestionClass`, `readingText`, `fmtInt`.

### Loading

MapLibre (≈300 KiB gzip) is its own chunk, requested when `@uzavirky/map` is first evaluated and awaited by the stage
before it creates the map; the Protomaps style and PMTiles reader (≈15 KiB) load with the tile check after the map's
`load`. Helpers (`legendFor`, `detourRoutes`, `buildTopology`, tokens…) do not pull MapLibre in. Until MapLibre has
arrived the stage has no map: `#map[data-ready]` stays false and `fitMap`/camera calls are no-ops.

### Objížďky view

Draw routes only: `entry(traffic, { …, hidden: true })` hides the traffic lines and their hit layers (the roads source
stays loaded). Routes: `DETOUR_CATEGORIES.flatMap((c) => detourRoutes(result, c.id, leg))` – the badge number is the
category's position in `DETOUR_CATEGORIES` (1 osobní, 2 nákladní, 3 MHD), the same order and numbers as the panel
cards; pass the panel's `leg` so the map shows the same direction as the cards. Legend:
`detoursLegend(routes.map((r) => ({ route: r.route, label: DETOUR_CATEGORIES[r.route - 1].label })), { draft: true })`
and `<LegendSwatch kind={row.kind} route={row.route} />`. Hovering a route (map or panel `highlight`) shows a dark
"+0,3 km · +1 min" label at its badge.

### Semantic selection (`buildTopology`)

`const topo = useMemo(() => network && buildTopology(network), [network])` (≈30 ms on the Olomouc network; build once).

- `topo.sectionChain(edgeId)` → `{ forward, backward, edges } | null`: the section around an edge – consecutive edges of
  the same street (unnamed roads: same class) connected end to end, up to a junction with another street of the same
  or higher class or of class tertiary or higher (incl. interchange ramps ≥ 100 m; meeting within 20 m – big
  junctions are several SUMO nodes), a fork, or the street's end. `forward` is ordered in the given edge's travel direction; `backward`
  holds the opposite directions (id twin `-id`/`id`, else an edge running back between the same ends within 15 m).
  Use it for a map click (select the section) and for "Uzavřít navazující úseky" (chain of each neighbouring section).
- `topo.groupEdges(edgeIds)` → `EdgeGroup[]`: the selection grouped into connected runs of one street:
  `{ street, forward, backward, edges, directions: "both" | "partial" | "one", from, to, lengthM }`. `from`/`to` are the
  most important other named streets at the run's ends (within 15 m), null when there is none; `lengthM` is one
  direction (the forward run) also for both-direction groups. Unknown ids are ignored. Divided roads: the other
  carriageway (same name, opposite way, within 40 m) counts as the backward direction, in `sectionChain` too;
  `directions` compares lengths ("both" ≥ 90 %).
- Map click = section chain: give the traffic module `expand: (s) => [...new Set((topo.sectionChain(s)?.edges ?? [s]).map(index.sectionId))]`
  (memoised) so hover/focus highlight the whole chain, and in `onSection(s)` add or remove `expand(s)` (remove when `s`
  is already selected). The harness does exactly this.
- `topo.twinOf(edgeId)` → the opposite direction or null.

### M2 layers

- `plannedModule(index)` state `{ closures: PlannedClosure[], date: "YYYY-MM-DD" | null, onClosure? }`: hatched lines
  + date chip (`chip` text) for closures in force on `date` (approved only – the app filters). Card:
  `{ kind: "planned", id, title, data }` (`data` = your `card` field passed through). Wins hover over roads.
- `detoursModule()` state `{ routes, highlight, onHover }`; `routes = detourRoutes(apiResult, "car" | "truck" | "mhd")`
  (numbered by leg, so a leg keeps its number across categories). `highlight` = route key hovered in the panel;
  `onHover(key | null)` reports map hover. Show `apiResult.attribution` next to the routes. Use `muted: true` on traffic
  under detours (D-15).
- `gehModule()` state `{ counters: geh.json.counters, adjust: "car" | "raw" }`: counters within 80 m form a site
  (approaches of one junction). Below z15 one marker per site shows its worst rounded median GEH ("12+" when it stands
  for several; click zooms in); from z15 each counter sits in a ring around the site. Colours `GEH_BANDS` (Okabe–Ito,
  numbers always printed), unscored counters grey "–". Cards: `{ kind: "geh", counter, value }` or
  `{ kind: "geh-site", counters }`.
- `buildingsModule()` state `{ enabled }` (off by default): translucent 3D buildings from z14, under all lines.
  Disable the "3D budovy" switch while `useZoom() < BUILDINGS_MIN_ZOOM`. 2D/3D toggle: `setPitch3D(on)`; never auto-pitch.
- Reduced motion: `fitMap`/`setPitch3D` jump, symbol fade is off.
- The card's `card.kind` tells the module: `"segment" | "planned" | "detour" | "geh"`.

### Performance notes

- Hour switch: keep `readings` derivation cheap – precompute scenario deltas once, not per hour (`hourReadings` only
  indexes). Harness at 390×844@2, 4× CPU, SwiftShader: 62–87 ms per switch (budget 80 ms on real GPU).
- MapLibre is ~300 kB gzip of the 420 kB main-JS budget; basemap style + pmtiles add ~15 kB.

Tests: `#map[data-ready=true]` (modules installed), `#map[data-idle=true]` (basemap settled + rendered),
`document.querySelector("#map").__map` is the MapLibre instance. Layer ids: `traffic`, `traffic-minor`, `traffic-hit`,
`traffic-hit-minor`, `draft`, `basemap:*`.

## Harness

`vp run @uzavirky/map#dev` (port 5182; `harness/public` symlinks `tiles/` and `apps/sim/public/data`, gitignored),
`node harness/shoot.mjs` writes screenshots to /tmp/mapagent-shots.
