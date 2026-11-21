# 03 · Map rendering for the MVP (Plánovač uzavírek · Olomouc)

Research date 2026-11-22. Tags: **V** = verified from a primary source I opened (link given); **M** = I measured or tried it locally (scratch in `/tmp/mvp-research-scratch/map/`); **U** = unverified or second-hand.
The bench page is plain TypeScript with no React. It reproduces the prototype's load path: the same `network.geojson` / `base.json`, brotli, and a Playwright phone profile of 390×844 @2x, 10 Mbit/s, 90 ms and 4× CPU, as in `closure-simulator/e2e/perf.spec.ts`. The browser was headless-shell Chromium 159 on SwiftShader. Times are milliseconds since navigation, median of 3 runs.

## 1. Recommendation

1. **Keep MapLibre GL JS and pin `maplibre-gl@6.19.0`** (released 2026-11-17, **V** [npm](https://www.npmjs.com/package/maplibre-gl), [CHANGELOG](https://github.com/maplibre/maplibre-gl-js/blob/main/CHANGELOG.md)). v6.0 shipped on 2026-07-22 and 19 minor releases followed in 4 months, so pin the exact version and upgrade on purpose. The repo is healthy: 12.1k stars, 306 open issues+PRs, pushed daily (**V** GitHub API).
2. **Port the prototype's own `MapStage` + `MapModule` + `pickAt` into a source-only workspace package `packages/map`.**
   - Do not adopt `@vis.gl/react-maplibre` or mapcn. Neither has the one-map-per-page stage, camera memory, the module reconcile, or the prioritised hit-testing that the prototype measured and tuned (§2).
   - Overlays are plain React plus shadcn components rendered as children of `<MapStage>`.
3. **Draw every planner layer natively in MapLibre. Do not use deck.gl in the planner.**
   - Two offset lines per two-way road: `line-offset` driven by `feature-state` (**V** [style spec](https://maplibre.org/maplibre-style-spec/layers/#line-offset); `line-offset`/`line-width`/`line-color` accept `feature-state`).
   - 4 congestion classes and 4 volume classes: `step` expressions on `feature-state` (prototype `TrafficMap.tsx` → `step`, as the dev notes ask).
   - Diverging change map: swap `line-color` and `line-width` with `setPaintProperty`.
   - Hatched planned closures: `line-pattern` with a canvas-generated `addImage`.
   - Draft closure: white casing plus a black `line-dasharray`.
   - Detours: casing + line + `symbol-placement: line` arrows + numbered circle badges, all on symbol layers.
   - 3D buildings: a `fill-extrusion` layer with `minzoom: 14`, inserted *before* the traffic layer.
   - All of these rendered correctly in the bench (**M**, screenshots `shot-closures.png`, `shot-3d.png`).
4. **Load deck.gl 9.4.1 lazily, and only on evidence screens** (the bottleneck vehicle playback in `SimMap.tsx`).
   - It would add 234 kB gzip to the planner, or 201 kB with the `visgl:webgl-only` condition. MapLibre's main bundle is 291 kB gzip (**M**).
   - deck.gl 9.4 is "the final v9 release"; v10 is in alpha with WebGPU-first and Arrow-first changes (**V** [whats-new](https://github.com/visgl/deck.gl/blob/master/docs/whats-new.md)). Don't adopt v10.
5. **Flow-dot animation: keep the prototype's 2D canvas `FlowMotion`** (≤140 particles, 25 fps, paused while the map moves, off by default).
   - Don't start it under `prefers-reduced-motion: reduce`, and hide the toggle.
   - Switch to a deck.gl `TripsLayer` only if a reviewer asks for denser motion.
6. **Basemap: a self-hosted Protomaps PMTiles extract of Olomouc**, served from the app's own origin.
   - Pins: `pmtiles@4.5.0` (2026-08-10) and `@protomaps/basemaps@5.7.2` (2026-03-10) (**V** npm).
   - The style is built in code from the design tokens with `lang: 'cs'`.
   - The extract covers bbox `17.08,49.49,17.48,49.71`, z0–15, and is **14.0 MB**. It was built from daily build `20261121.pmtiles` with go-pmtiles CLI v1.31.2 (**M**).
   - The initial phone view transfers **263 kB** of tiles (**M**). The archive includes `name:cs` and building `height`/`min_height` (**M**).
7. **Labels need no glyph server.** Omit `glyphs` and declare `font-faces: { Arimo: [latin, latin-ext woff2] }` from `@fontsource/arimo@5.3.0`.
   - MapLibre ≥6.7 rasterises the design font locally (**V** [CHANGELOG 6.7.0](https://github.com/maplibre/maplibre-gl-js/blob/main/CHANGELOG.md#670), style spec `font-faces`).
   - Czech diacritics rendered correctly ("Kožušany-Tážaly", "Švermova") (**M**).
   - Drop the `pois`, `roads_shields` and `roads_oneway` layers, and remove `icon-image` from `places_locality`. Then no sprite is needed.
8. **Keep the prototype's basemap-after-`load` pattern, even with local tiles.**
   - The map starts on a plain background with slot markers, and the basemap layers are inserted after `load`.
   - With the basemap in the initial style: pick-ready 2308 ms. Added after `load`: **1364 ms** (**M**).
   - Keep the "basemap failed" fallback (design D-20).
9. **Network transport: keep GeoJSON**, fetched on the main thread at module start and passed as an object with `promoteId: 'id'`.
   - Letting the worker fetch it (`data: url`) was slower: pick-ready 2790 ms vs 1364 ms (**M**).
   - Ask the pipeline for slim properties (`id, name, class, passenger, twoWay, section`) and 5-decimal coordinates: 233 → 204 kB brotli (**M**).
10. **Hourly results: keep feature-state per hour.** `setFeatureState` for all 13,177 edges takes **20–28 ms** at 4× CPU (**M**); the prototype reports a ~50 ms hour switch (**U**, repo `PLAN.md`).
    - Keep the JSON columnar layout for the MVP.
    - A binary `Uint16` flow + `Uint8` speed layout is the measured fallback: 104 kB vs 202 kB brotli (**M**). Use it only if the budget fails.
11. **Camera and panel.**
    - Use `map.setPadding()` with the 380 px panel or the bottom-sheet height, so `fitBounds` and centring use the visible area. `fitBounds({absolutePadding: true})` exists since 6.12 (**V** d.ts).
    - No auto-pitch. The 2D/3D control does `easeTo({pitch: 0|45})`, and MapLibre already jumps instead of animating under reduced motion (**V** CHANGELOG 6.14).
12. **Attribution must stay visible.** Use the default responsive `AttributionControl` (not `compact: true`) with "© přispěvatelé OpenStreetMap" linked to `/copyright`.
    - Put the same attribution on the `roads` source too. The roads are OSM-derived and still show when the basemap fails (**V** [OSMF guideline](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines), [Protomaps data licence](https://github.com/protomaps/basemaps/blob/main/LICENSE_DATA.md)).
13. **Tests.**
    - Functional and screenshot e2e run on Playwright `@playwright/test@1.65.1` headless shell. It uses SwiftShader WebGL2, because Playwright passes `--enable-unsafe-swiftshader` by default (**V** playwright-core 1.65.1 source, **M** renderer string).
    - The perf spec runs on `channel: 'chromium'`, which uses the real GPU (ANGLE Metal on macOS, 60 fps vs 40 fps on SwiftShader, **M**).
    - Keep the `perf.spec.ts` budgets, and include the local basemap in them.
14. **Serving.** Vite 8.3.8 `dev` and `preview` both answer HTTP Range with `206` for `.pmtiles` (**M**).
    - Never precompress `.pmtiles`: the tiles inside are already gzip, and Range needs the identity encoding.
    - The demo laptop serves the app, tiles, fonts and API from one origin. No internet is needed.

## 2. Alternatives considered

| Option | Verdict | Why | Evidence |
|---|---|---|---|
| Own `MapStage` (prototype) in `packages/map` | **Chosen** | It is already measured: one map per page, shared source, a single pointer manager, camera memory, and `data-ready`/`data-idle` flags. ~400 lines, no wrapper dependency. | repo `closure-simulator/src/map/*` |
| `@vis.gl/react-maplibre` 8.1.3 (react-map-gl) | Rejected | Supports v6 since 8.1.2 (2026-07-29). Its `reuseMaps` and `useControl` would still need our module reconcile, hit priority and camera memory on top. That adds a layer without removing code. | **V** [releases](https://github.com/visgl/react-map-gl/releases), tarball `src/utils/transform.ts` |
| mapcn (shadcn registry) | Rejected as the core. Its control markup may be borrowed. | A single 2,763-line `map.tsx` copied into the repo. Default basemap is CARTO (online). Controls are 32 px with English labels (the design needs ≥44 px, Czech). Each component creates and removes its own map. No GitHub releases. 12.4k stars, active. | **V** [repo](https://github.com/AnmolSaini16/mapcn), `registry.json` (maplibre-gl@^6) |
| deck.gl `MapLibreOverlay` interleaved, for planner layers | Rejected | Every required layer exists natively. Adds 201–234 kB gzip and a second picking path. v9.4 is the last v9 release; v10 is alpha. | **M** bundle; **V** [using-with-maplibre](https://github.com/visgl/deck.gl/blob/master/docs/developer-guide/base-maps/using-with-maplibre.md) |
| deck.gl `TripsLayer` for flow dots | Deferred | GPU animation, but needs per-vertex timestamps and the deck bundle. The canvas version already meets the need. | **U** |
| OpenFreeMap (public `tiles.openfreemap.org`) | Rejected for the demo | Free with no key, but online only. Self-hosting means a full planet download (weekly; ~300 GB SSD per a search summary). No city extract. | **V** [openfreemap.org](https://openfreemap.org/); size **U** |
| **Protomaps PMTiles extract + `@protomaps/basemaps`** | **Chosen** | One 14 MB file, Range-served, `name:cs`, building heights, style generated in code. Daily planet builds (v4.15.2, 2026-11-21). Production users include the Washington Post, Reuters and NexSIS (**U**). | **M** extract; **V** [docs](https://docs.protomaps.com/guide/getting-started), [builds](https://maps.protomaps.com/builds/) |
| VersaTiles extract (`versatiles convert --bbox … .pmtiles`) + `@versatiles/style@9.1.0` | Viable runner-up | Same single-file model with the Shortbread schema. There is `name`/`name_en`/`name_de` but no `name:cs`; that is fine for Olomouc's local names. Needs its glyph/sprite assets. Less tested here. | **V** [docs](https://docs.versatiles.org/), npm 9.1.0 (2026-11-09); bbox command **U** |
| MapTiler Cloud / SDK 5.0.0 | Rejected | Needs an API key. The free plan is for non-commercial use. The Cloud terms forbid bulk download for offline use. | **U** ([terms](https://www.maptiler.com/terms/cloud/) via search summary) |
| Glyph PBFs (`basemaps-assets/fonts`, Noto Sans), self-hosted | Fallback | Proven path, but more files and not the design font. Use it if `font-faces` misbehaves. | **V** [Protomaps assets](https://docs.protomaps.com/basemaps/maplibre) |
| Network as vector tiles (MVT/MLT in PMTiles) | Rejected for the MVP | Loses the untiled geometry that search, landmarks and picking use, and needs a tiling step. Feature-state works on GeoJSON already. Revisit if the network exceeds about 100k edges. | design judgement |
| GeoJSON `data: url` (the worker fetches and parses) | Rejected | Slower to become pickable (2790 vs 1364 ms), and the main thread needs the object anyway. | **M** |
| FlatGeobuf 4.6.1 / GeoArrow (`@geoarrow/deck.gl-layers` 0.3.2) | Rejected | FlatGeobuf still decodes to GeoJSON objects for MapLibre. GeoArrow is a deck.gl-only path and still in beta (0.4.0-beta.6). | **V** npm |
| Binary hourly arrays (`Uint16` flow, `Uint8` km/h) | Optional | 104 kB vs 202 kB brotli and no `JSON.parse`. Adopt only if the budget fails. | **M** |
| `global-state` expression for the hour | Rejected | Values are per feature, so feature-state is the right tool. `global-state` in layout or filters reloads sources. | **V** maplibre-gl.d.ts `_setGlobalStateValues` comment |

## 3. Open questions for the user

1. **Volume width classes.** Design says "4 classes" but gives no thresholds. Default: one direction, **<200 · 200–799 · 800–1599 · ≥1600 voz/h**. At z13 these draw as 1.5 / 2.5 / 4 / 6 px, and are scaled with zoom.
2. **City-zoom density.** All 12.6k passenger edges are drawn at z12, which looks busy (`shot-modeobjectbasemappmtiles.png`). Default: hide `residential`/`service`/`living_street` below z13.5 with a layer `filter`/`minzoom`. They stay searchable in the panel.
3. **Tile file in git?** Default: don't commit the 14 MB `olomouc.pmtiles`. Add `vp run tiles:fetch` (a pinned build date and bbox), and keep one verified copy on the demo laptop and a USB stick. Protomaps keeps only about 61 daily builds (**M** `builds.json`), so the URL will expire.
4. **Keep deck.gl at all in the MVP?** Default: only if the bottleneck playback evidence screen is ported. Otherwise drop it.

## 4. Risks and mitigations

| Risk | Mitigation |
|---|---|
| `font-faces` local rendering is new (6.7, 2026-09). Label pixels depend on the OS canvas rasteriser. | It worked in the bench (**M**). Fallback: self-hosted Noto Sans PBFs from `basemaps-assets`. Take screenshot baselines in one environment (the Playwright Docker image `mcr.microsoft.com/playwright:v1.65.1-noble`, **U**). |
| MapLibre moves fast (6.0→6.19 in 4 months) | Pin exactly, upgrade deliberately, and re-run `perf.spec` plus the screenshots. 6.14/6.15 fixed `load`/`idle` not firing on failed tiles, which matters for `data-idle`. Stay ≥6.15. |
| No WebGL2 on the venue laptop or projector browser | v6 throws `GPUInitializationError` from the constructor (6.7, **V**). Catch it, show the system-error state, and test the demo machine beforehand. |
| SwiftShader CI timings don't predict a phone | Use SwiftShader for functional and screenshot tests only. Run perf on GPU (`channel: 'chromium'`) and keep budgets as soft asserts, as now. |
| Two-direction offsets make the side under the pointer ambiguous | A click acts on the **section** (both directions) and the card shows both directions, so the ambiguity is harmless. Keep the prototype's group/id tie-break. |
| Detours (Valhalla polylines, per category and direction) don't match SUMO edges | Use a separate `detours` GeoJSON source with `promoteId: 'key'`. Don't join to `roads`. The "+N voz/h" match is the backend's job (coordinator notes). |
| A static host recompresses or ignores Range for `.pmtiles` | Serve from Vite preview or Bun on the laptop (Range verified, **M**). Never add `.pmtiles` to the precompress list. |
| The basemap style package is quiet (5.7.2 from 2026-03) | Low churn is fine: it only emits style JSON. Vendor the generated layer list if the package breaks. |
| The attribution collapses or is hidden by panels | Default responsive control, in the corner not covered by the panel or sheet. Check it in a screenshot test. |

## 5. Expert context pack (inject verbatim)

```text
ROLE: you own map rendering for "Plánovač uzavírek · Olomouc" MVP. Design source of truth: design.pen (parse with python json;
dev notes frame "99 Poznámky pro vývoj"). Ignore DESIGN.md. Do not read route-optimizer*/.

PINS (verified Nov 2026)
  maplibre-gl 6.19.0 · pmtiles 4.5.0 · @protomaps/basemaps 5.7.2 · @fontsource/arimo 5.3.0
  go-pmtiles CLI v1.31.2 (build-time) · Protomaps daily build 20261121 (tiles v4.15.2)
  @playwright/test 1.65.1 (Chromium 159.0.8154.6, headless shell rev 1255) · vite 8.3.8 · react 19.3.1
  deck.gl (@deck.gl/core|layers|maplibre) 9.4.1 ONLY lazily for evidence screens; v10 is alpha — do not adopt.
  Not used: @vis.gl/react-maplibre 8.1.3, mapcn, MapTiler, OpenFreeMap.

PROTOTYPE MECHANISMS TO PRESERVE (closure-simulator/src/map, src/traffic) — and why
  - One MapLibre map per page (Stage singleton). Screens adopt its <div>; WebGL context, basemap, sources survive
    navigation. Camera memory per view id (jumpTo on return), fitBounds only on first visit.
  - MapModule {id, sources, layers(metadata.slot), hitLayers, apply(map,state,prev), hover, click, describe, legend, mount}.
    Stage reconciles: adds/removes module layers, calls apply() only when the state object identity changes.
  - One shared "roads" GeoJSON source (same spec object === → never re-added). Hours switch via setFeatureState
    (only changed edges) — never setData per hour. Mode switch via setPaintProperty. Small separate sources for
    closures/focus (setData is cheap there).
  - One pointer manager: queryRenderedFeatures on invisible wide "*-hit" layers (line-opacity 0, width 12), ranked by
    priority > screen distance to UNTILED geometry > group > id; hover and click use the same pickAt → they agree.
    describe() feeds both tooltip and a visually-hidden aria readout (#map-readout, useMapReadout).
  - Slots: empty background layers 'slot:overlays' < 'slot:labels' < 'slot:top' order basemap / overlays / labels / top.
  - Basemap added AFTER map 'load' on a plain FALLBACK_STYLE → operational layers never wait for tiles.
    Measured: pick-ready 1364 ms (after load) vs 2308 ms (basemap in initial style).
  - data-ready (modules installed) and data-idle (basemap settled + map 'idle') attributes on #map: tests wait on them.
    #map.__map exposes the instance to tests.
  - perf.spec.ts budgets (390x844@2, 10 Mbit/s, 90 ms, 4x CPU): searchReady<2500, pickReady<3500, hourSwitch<80 ms,
    main JS gzip<420 kB. Vite plugin writes .br/.gz for text assets (network.geojson 4.15 MB → 233 kB br).

PACKAGE LAYOUT (vp monorepo, source-only internal package, no separate build)
  packages/map/src/{stage.tsx, module.ts, pick.ts, basemap.ts, network.ts, tokens.ts,
                    modules/{traffic.ts, closures.ts, detours.ts, buildings.ts}, FlowMotion.tsx, index.ts}
  apps/web/public/{tiles/olomouc.pmtiles, data/network.geojson, data/traffic/base.json}
  vp add -E maplibre-gl@6.19.0 pmtiles@4.5.0 @protomaps/basemaps@5.7.2 @fontsource/arimo@5.3.0 --filter <scope>/map
  peerDependencies of packages/map: react ^19, maplibre-gl 6.19.0. App imports "maplibre-gl/dist/maplibre-gl.css".

MAPLIBRE v6 IDIOMS / GOTCHAS
  - ESM only: `import * as maplibregl from 'maplibre-gl'` (no default import). Worker for Vite:
      import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'; maplibregl.setWorkerUrl(workerUrl);
  - WebGL2 required; `new Map()` throws GPUInitializationError → render the system-error state.
  - map.transform is gone (use getters). setData() has no 2nd arg, returns void. Events are typed classes.
  - GeoJSONSource.getData() is async. updateData() exists for diffs.
  - Feature-state + promoteId:'id' on the roads source; feature-state is allowed in line-color/width/offset/opacity,
    NOT in line-pattern/line-dasharray (cross-faded) — use separate small sources for hatched/dashed lines.
  - Paint transitions default 300 ms: not applied to feature-state; keep hour switch instant.
  - prefers-reduced-motion: easeTo/flyTo/fitBounds already jump (unless essential:true). Still gate FlowMotion yourself.
  - fadeDuration: 0 in test builds (symbol fade makes screenshots flaky).
  - AttributionControl: use default (responsive), not compact:true; OSM text must stay visible (OSMF guideline).
  - map.setPadding({right: 412}) desktop (380 panel + 16 margin + 16) / {bottom: sheetHeight} phone; update on sheet snap.
  - Canvas size: warning once when clamped to maxCanvasSize (6.8) — large venue screens at DPR 2.

BASEMAP (offline, design tokens)
  Build tiles once:
    curl -L -o pm.zip https://github.com/protomaps/go-pmtiles/releases/download/v1.31.2/go-pmtiles-1.31.2_Darwin_arm64.zip
    unzip pm.zip && ./pmtiles extract https://build.protomaps.com/20261121.pmtiles apps/web/public/tiles/olomouc.pmtiles \
      --bbox=17.08,49.49,17.48,49.71 --maxzoom=15        # 14.0 MB, 1620 tiles, ~11 s
    ./pmtiles show apps/web/public/tiles/olomouc.pmtiles  # check bounds/maxzoom; layers: earth water landuse roads buildings places pois boundaries
  Runtime:
    import { Protocol } from 'pmtiles'; maplibregl.addProtocol('pmtiles', new Protocol().tile);
    import { layers, namedFlavor } from '@protomaps/basemaps';
    const flavor = { ...namedFlavor('light'), background:'#F4F4F2', earth:'#F4F4F2', water:'#DCE6EE', buildings:'#E6E6E3',
      minor_a:'#FFFFFF', minor_b:'#FFFFFF', minor_service:'#FFFFFF', other:'#FFFFFF', link:'#FFFFFF', major:'#FFFFFF', highway:'#FFFFFF',
      roads_label_minor:'#5E5E5E', roads_label_major:'#5E5E5E', city_label:'#5E5E5E', subplace_label:'#5E5E5E',
      regular:'Arimo', bold:'Arimo', italic:'Arimo' /* + mute park/landuse/casings to near-land greys */ };
    const DROP = new Set(['pois','roads_shields','roads_oneway']);   // icon layers → no sprite needed
    layers('basemap', flavor, { lang: 'cs' }).filter(l => !DROP.has(l.id))  // strip icon-image from places_locality
    source: { type:'vector', url:'pmtiles://' + location.origin + '/tiles/olomouc.pmtiles',
              attribution:'<a href="https://www.openstreetmap.org/copyright">© přispěvatelé OpenStreetMap</a>' }
    FALLBACK_STYLE root: NO `glyphs`; 'font-faces': { Arimo: [
      { url: arimoLatin /* @fontsource/arimo/files/arimo-latin-400-normal.woff2?url */, 'unicode-range':['U+0000-00FF'] },
      { url: arimoLatinExt, 'unicode-range':['U+0100-02AF'] } ] }   // absolute URLs
    Insert non-symbol layers before 'slot:overlays', symbol layers before 'slot:top' (as installBasemap does).
  Do NOT precompress .pmtiles; server must answer Range with 206 (vite dev/preview do).
  Attribution also on the 'roads' source (OSM-derived; visible when basemap fails).

PLANNER LAYERS (all native; z-order from dev notes: basemap → buildings → traffic|change → planned → draft → detours → labels → cards)
  const flow=['coalesce',['feature-state','flow'],0], ratio=['coalesce',['feature-state','ratio'],0],
        change=['coalesce',['feature-state','change'],0];
  traffic color: ['case',['<=',flow,0],'#BDBDBD',['step',ratio,'#2E9A4B',1.15,'#B35F00',1.45,'#9C2F22',1.9,'#561010']]
                 (tokens traffic-1..4; brand red #F41E1F/#D0151A never in map data)
  width W:       ['step',flow,1.5,200,2.5,800,4,1600,6]  (default thresholds, open question) wrapped in
                 ['interpolate',['linear'],['zoom'],12,['*',0.6,W],16,['*',1.8,W]]
  two-way:       line-offset ['case',['get','twoWay'],['+',['/',W,2],0.5],0]  (positive = right of digitised direction;
                 network.geojson has one feature per directed SUMO edge, twin id = '-'+id) ; line-cap 'butt'.
  change color:  ['step',change,'#1D5A9E',-350,'#3F86C6',-30,'#BDBDBD',30,'#C2620A',350,'#8A3B00']; zero class hairline
                 (width 0.75 when |change|<30). Legend words only: "▼ ubude · beze změny · ▲ přibude".
  planned:       addImage('hatch', ImageData from OffscreenCanvas 16×16 diagonal #1A1A1A on white, {pixelRatio:2});
                 line-pattern:'hatch', width 8; date chip = maplibregl.Marker + React portal (shadcn Badge).
  draft:         'draft-casing' #FFFFFF w9, then 'draft' #000000 w5 line-dasharray [1,0.7].
  detours:       source promoteId 'key' (category+route+dir); casing #FFF w7, line #3C3C3B w4 (feature-state hover → w6);
                 arrows: symbol, symbol-placement 'line', symbol-spacing 80, icon-image 'arrow' (addImage …,{sdf:true}),
                 icon-color #3C3C3B, icon-rotation-alignment 'map'; badges: point features, icon 'badge' (sdf circle) +
                 text-field ['to-string',['get','route']], text-font ['Arimo'], *-allow-overlap true. Hover from panel →
                 setFeatureState({source:'detours',id},{hover:true}). hitLayer priority above roads.
  3D buildings:  {id:'buildings-3d', type:'fill-extrusion', source:'basemap','source-layer':'buildings', minzoom:14,
                 layout:{visibility:'none'}, paint:{'fill-extrusion-color':'#D9D9D6','fill-extrusion-height':
                 ['coalesce',['get','height'],8],'fill-extrusion-base':['coalesce',['get','min_height'],0],
                 'fill-extrusion-opacity':0.6}} added BEFORE 'roads' → lines always drawn over buildings.
                 Toggle "3D budovy" disabled below z14 (hint "Dostupné při přiblížení na úroveň ulic"); 2D/3D toggle =
                 easeTo({pitch:0|45}); maxPitch 60; never auto-pitch on zoom; off by default.
  flow dots:     prototype FlowMotion (2D canvas, ≤140 particles, 25 fps, skips while map.isMoving()); not started when
                 matchMedia('(prefers-reduced-motion: reduce)').matches; illustrative label stays in legend.

SHADCN OVERLAYS
  Map host `relative h-dvh`; overlays are absolutely positioned siblings inside <MapStage> children; wrapper
  pointer-events-none, controls pointer-events-auto. Controls = shadcn Button(size icon, ≥44 px) group (zoom via
  map.zoomIn/zoomOut), ToggleGroup 2D|3D, Switch "3D budovy"; Czech aria-labels = visible labels. Legend: plain card 256 px.
  Segment card (hover/focus/tap, non-interactive): Stage emits {pick, lngLat}; render a shadcn Card at map.project(lngLat)
  (+12 px, clamp to viewport, re-project on 'move'); phone → render the same component in the bottom sheet (half snap).
  Never show IDs or coordinates in the card (dev notes). Esc closes and returns focus.

DATA CONTRACT (ask pipeline owner)
  network.geojson: LineString per directed edge, props {id,name,class,passenger,twoWay,section}, coords 5 decimals
  (233 → 204 kB br). Fetch at module start on main thread (not data:url). base.json: {edges[], flow[e][24], speed[e][24],
  freeSpeed[e]}; set only changed edges per hour (13,177 edges = 20–28 ms at 4x CPU). Optional binary fallback:
  flow Uint16 + speed Uint8 (104 kB br vs 202 kB).

TESTING
  - Functional/screenshot: default headless shell (SwiftShader WebGL2 via Playwright's default --enable-unsafe-swiftshader).
    `vp exec playwright install --only-shell chromium` on CI. Wait for #map[data-idle=true]; page.emulateMedia
    ({reducedMotion:'reduce'}); Map fadeDuration:0; expect(locator('#map')).toHaveScreenshot({maxDiffPixelRatio:0.01});
    generate baselines in ONE environment (labels are OS-rasterised via font-faces).
  - Perf: project with use:{channel:'chromium'} (real GPU; `vp exec playwright install chromium`), keep perf.spec budgets,
    remove the OpenFreeMap route.abort (basemap is local now) and add soft budget basemap idle < 6 s, tiles < 400 kB.
  - Assert attribution text visible; assert 3D toggle disabled at z<14; assert no request leaves the origin
    (page.route('**', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort())).

LINKS
  MapLibre changelog: https://github.com/maplibre/maplibre-gl-js/blob/main/CHANGELOG.md (v5→v6 guide linked from 6.0.0)
  Style spec: https://maplibre.org/maplibre-style-spec/ (layers#line-offset, root#font-faces, glyphs, expressions#step)
  Protomaps: https://docs.protomaps.com/guide/getting-started · https://docs.protomaps.com/basemaps/maplibre
             https://maps.protomaps.com/builds/ · https://github.com/protomaps/go-pmtiles/releases
  Attribution: https://osmfoundation.org/wiki/Licence/Attribution_Guidelines
  deck.gl + MapLibre (evidence screens only): https://deck.gl/docs/developer-guide/base-maps/using-with-maplibre
  Playwright headless modes: https://playwright.dev/docs/browsers#chromium-new-headless-mode
```
