import * as maplibregl from "maplibre-gl";
import type { LayerSpecification, StyleSpecification } from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { Protocol } from "pmtiles";
import { type Flavor, layers as basemapLayers, namedFlavor } from "@protomaps/basemaps";
import arimoLatin from "@fontsource/arimo/files/arimo-latin-400-normal.woff2?url";
import arimoLatinExt from "@fontsource/arimo/files/arimo-latin-ext-400-normal.woff2?url";
import { TOKENS } from "./tokens";

// MapLibre locates its worker relative to its own module, which Vite relocates; point it at the bundled worker.
maplibregl.setWorkerUrl(maplibreWorkerUrl);
maplibregl.addProtocol("pmtiles", new Protocol().tile);

/**
 * Empty markers that keep the stack in the design's order (dev notes "Pořadí vrstev mapy"): basemap fills,
 * buildings, traffic | change, planned closures, draft, detours, basemap labels, then hit layers and badges on top.
 * A module layer names its slot in metadata.slot and is inserted just below that marker.
 */
export const LAYER_SLOTS = [
  "buildings",
  "traffic",
  "planned",
  "draft",
  "detours",
  "labels",
  "top",
] as const;
export type LayerSlot = (typeof LAYER_SLOTS)[number];
export const SLOT = { overlays: "slot:buildings", labels: "slot:labels", top: "slot:top" } as const;
export const slotMarker = (slot: LayerSlot) => "slot:" + slot;
const marker = (id: string): LayerSpecification => ({
  id,
  type: "background",
  layout: { visibility: "none" },
});

export const ATTRIBUTION =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© přispěvatelé OpenStreetMap</a>';

const absolute = (url: string) => new URL(url, location.href).href;

/**
 * The style the map starts with: land colour and slot markers only, so operational layers never wait for tiles.
 * Labels are rasterised locally from the design font (no glyph server, works offline).
 */
export function fallbackStyle(): StyleSpecification {
  return {
    version: 8,
    "font-faces": {
      Arimo: [
        { url: absolute(arimoLatin), "unicode-range": ["U+0000-00FF"] },
        { url: absolute(arimoLatinExt), "unicode-range": ["U+0100-02AF"] },
      ],
    },
    sources: {},
    layers: [
      { id: "background", type: "background", paint: { "background-color": TOKENS.land } },
      ...LAYER_SLOTS.map((s) => marker(slotMarker(s))),
    ],
  } as StyleSpecification;
}

export const CZECH_CONTROLS: Record<string, string> = {
  "AttributionControl.ToggleAttribution": "Zobrazit nebo skrýt zdroje mapy",
  "AttributionControl.MapFeedback": "Nahlásit chybu mapy",
  "Map.Title": "Mapa",
  "Marker.Title": "Značka",
  "NavigationControl.ResetBearing": "Otočit mapu k severu",
  "NavigationControl.ZoomIn": "Přiblížit",
  "NavigationControl.ZoomOut": "Oddálit",
  "Popup.Close": "Zavřít",
};

const muted = "#EDEEE9",
  neutral = "#EFEFED",
  casing = "#E2E2DF";
const FLAVOR: Flavor = {
  ...namedFlavor("light"),
  background: TOKENS.land,
  earth: TOKENS.land,
  water: TOKENS.water,
  buildings: TOKENS.building,
  park_a: muted,
  park_b: muted,
  wood_a: muted,
  wood_b: muted,
  scrub_a: "#EFF0EC",
  scrub_b: "#EFF0EC",
  zoo: muted,
  industrial: neutral,
  aerodrome: neutral,
  military: neutral,
  hospital: "#F1F0EE",
  school: "#F1F0EE",
  pedestrian: "#F7F7F5",
  sand: "#F1F0EC",
  beach: "#F1F0EC",
  glacier: "#F7F7F7",
  runway: "#E8E8E6",
  pier: TOKENS.land,
  other: TOKENS.road,
  minor_service: TOKENS.road,
  minor_a: TOKENS.road,
  minor_b: TOKENS.road,
  link: TOKENS.road,
  major: TOKENS.road,
  highway: TOKENS.road,
  minor_casing: "#E9E9E6",
  minor_service_casing: "#E9E9E6",
  link_casing: casing,
  major_casing_early: casing,
  major_casing_late: casing,
  highway_casing_early: "#DCDCD9",
  highway_casing_late: "#DCDCD9",
  roads_label_minor: TOKENS.label,
  roads_label_major: TOKENS.label,
  roads_label_minor_halo: TOKENS.white,
  roads_label_major_halo: TOKENS.white,
  city_label: TOKENS.label,
  subplace_label: TOKENS.label,
  state_label: "#737373",
  country_label: "#737373",
  address_label: "#737373",
  ocean_label: "#737373",
};
// Icon layers would need a sprite; the planner does not use points of interest or route shields.
const DROP = new Set(["pois", "roads_shields", "roads_oneway"]);

/** The basemap source and layers (Protomaps schema, Czech names, design colours). */
export function basemapParts(tilesUrl: string) {
  const source = {
    type: "vector" as const,
    url: "pmtiles://" + absolute(tilesUrl),
    attribution: ATTRIBUTION,
  };
  const layers = basemapLayers("basemap", FLAVOR, { lang: "cs" })
    .filter((l) => !DROP.has(l.id))
    .map((l) => {
      const copy = { ...l, id: "basemap:" + l.id } as LayerSpecification;
      if (copy.type === "symbol") {
        const { "icon-image": _icon, ...layout } = copy.layout ?? {};
        copy.layout = { ...layout, "text-font": ["Arimo"] };
      }
      return copy;
    });
  return { source, layers };
}

/**
 * Adds the basemap around the slot markers. Resolves false when the tile archive cannot be read
 * (the map then stays plain, design D-20).
 */
export async function installBasemap(map: maplibregl.Map, tilesUrl: string) {
  try {
    const head = await fetch(absolute(tilesUrl), {
      headers: { Range: "bytes=0-126" },
      signal: AbortSignal.timeout(5000),
    });
    if (!head.ok) return false;
  } catch {
    return false;
  }
  const { source, layers } = basemapParts(tilesUrl);
  map.addSource("basemap", source);
  for (const layer of layers)
    map.addLayer(layer, layer.type === "symbol" ? SLOT.top : SLOT.overlays);
  return true;
}

export function bounds(points: [number, number][]) {
  return points.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds(points[0], points[0]));
}
