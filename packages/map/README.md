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
- `legendFor(mode, { draft, planned, detours })` → `{ title, scale: { colors, labels } | null, rows }` for the 256 px legend.
- `fitMap(points)` frames points in the visible area (jumps under reduced motion). `useStageMap()` gives the map
  (zoom buttons: `map.zoomIn()`). `useMapError()` → non-null when WebGL 2 is unavailable (show the system-error state).
- Tokens/classes: `TOKENS`, `CONGESTION_STEPS` (1.15/1.45/1.9), `VOLUME_STEPS` (200/800/1600), `CHANGE_STEPS` (30/350),
  `congestionClass`, `readingText`, `fmtInt`.

Tests: `#map[data-ready=true]` (modules installed), `#map[data-idle=true]` (basemap settled + rendered),
`document.querySelector("#map").__map` is the MapLibre instance. Layer ids: `traffic`, `traffic-minor`, `traffic-hit`,
`traffic-hit-minor`, `draft`, `basemap:*`.

## Harness

`vp run @uzavirky/map#dev` (port 5182; `harness/public` symlinks `tiles/` and `apps/sim/public/data`, gitignored),
`node harness/shoot.mjs` writes screenshots to /tmp/mapagent-shots.
