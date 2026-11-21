import * as maplibregl from 'maplibre-gl';
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

// MapLibre locates its worker relative to its own module, which Vite relocates; point it at the bundled worker.
maplibregl.setWorkerUrl(maplibreWorkerUrl);

// OpenFreeMap needs no API key. The map starts on a plain background and the basemap is added under the
// overlays when (if) its style arrives, so a slow or blocked tile server never delays the operational layers.
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

/** Empty markers that keep the stack ordered: basemap, overlays below labels, basemap labels, overlays on top. */
export const SLOT = { overlays: 'slot:overlays', labels: 'slot:labels', top: 'slot:top' } as const;
const marker = (id: string): LayerSpecification => ({ id, type: 'background', layout: { visibility: 'none' } });
export const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#eef0f3' } },
    marker(SLOT.overlays), marker(SLOT.labels), marker(SLOT.top),
  ],
};

export const CZECH_CONTROLS: Record<string, string> = {
  'AttributionControl.ToggleAttribution': 'Zobrazit nebo skrýt zdroje mapy',
  'AttributionControl.MapFeedback': 'Nahlásit chybu mapy',
  'Map.Title': 'Mapa',
  'Marker.Title': 'Značka',
  'NavigationControl.ResetBearing': 'Otočit mapu k severu',
  'NavigationControl.ZoomIn': 'Přiblížit',
  'NavigationControl.ZoomOut': 'Oddálit',
  'Popup.Close': 'Zavřít',
};

// Street and place names in Czech (the local name is Czech in Olomouc); route shields keep their refs.
const CZECH_NAME: ExpressionSpecification = ['coalesce', ['get', 'name:cs'], ['get', 'name']];
const usesName = (field: unknown) => JSON.stringify(field ?? '').includes('name');

let style: Promise<StyleSpecification | null> | undefined;
/** The basemap style, or null when it cannot be loaded (the map then stays plain). Fetched once per page. */
export function basemapStyle() {
  return style ??= fetch(STYLE_URL, { signal: AbortSignal.timeout(5000) })
    .then(r => r.ok ? r.json() as Promise<StyleSpecification> : null)
    .catch(() => null);
}

/** Adds the basemap's sources and layers around the slot markers of a map created with FALLBACK_STYLE. */
export function installBasemap(map: maplibregl.Map, basemap: StyleSpecification) {
  if (basemap.glyphs) map.setGlyphs(basemap.glyphs);
  if (typeof basemap.sprite === 'string') map.setSprite(basemap.sprite);
  else basemap.sprite?.forEach(s => map.addSprite(s.id, s.url));
  for (const [id, source] of Object.entries(basemap.sources)) map.addSource('basemap:' + id, source);
  for (const layer of basemap.layers) {
    const copy = { ...layer, id: 'basemap:' + layer.id } as LayerSpecification & { source?: string };
    if ('source' in layer && typeof layer.source === 'string') copy.source = 'basemap:' + layer.source;
    if (copy.type === 'symbol' && usesName(copy.layout?.['text-field'])) copy.layout = { ...copy.layout, 'text-field': CZECH_NAME };
    map.addLayer(copy, copy.type === 'symbol' ? SLOT.top : SLOT.overlays);
  }
}

export function bounds(points: [number, number][]) {
  return points.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds(points[0], points[0]));
}

export const padding = () => ({ top: 90, bottom: 90, left: 90, right: window.innerWidth > 820 ? 500 : 90 });
