import type {
  LayerSpecification,
  LngLatBoundsLike,
  Map as MlMap,
  StyleSpecification,
} from "maplibre-gl";
import arimoLatin from "@fontsource/arimo/files/arimo-latin-400-normal.woff2?url";
import arimoLatinExt from "@fontsource/arimo/files/arimo-latin-ext-400-normal.woff2?url";
import { TOKENS } from "./tokens";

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

export const absolute = (url: string) => new URL(url, location.href).href;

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

/**
 * Adds the basemap around the slot markers. Resolves false when the tile archive cannot be read
 * (the map then stays plain, design D-20).
 */
export async function installBasemap(map: MlMap, tilesUrl: string) {
  // The Protomaps style and the PMTiles reader are not needed for first paint: loaded with the tile check.
  const style = import("./basemap-style");
  try {
    const head = await fetch(absolute(tilesUrl), {
      headers: { Range: "bytes=0-126" },
      signal: AbortSignal.timeout(5000),
    });
    if (!head.ok) return false;
  } catch {
    return false;
  }
  let parts;
  try {
    parts = (await style).basemapParts(tilesUrl);
  } catch {
    return false;
  }
  const { source, layers } = parts;
  map.addSource("basemap", source);
  for (const layer of layers)
    map.addLayer(layer, layer.type === "symbol" ? SLOT.top : SLOT.overlays);
  return true;
}

export function bounds(points: [number, number][]): LngLatBoundsLike {
  let [w, s] = points[0],
    [e, n] = points[0];
  for (const [x, y] of points) {
    w = Math.min(w, x);
    e = Math.max(e, x);
    s = Math.min(s, y);
    n = Math.max(n, y);
  }
  return [w, s, e, n];
}
