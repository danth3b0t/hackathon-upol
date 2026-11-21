import * as maplibregl from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

// MapLibre locates its worker relative to its own module, which Vite relocates; point it at the bundled worker.
maplibregl.setWorkerUrl(maplibreWorkerUrl);

// OpenFreeMap needs no API key. The style is fetched up front so a blocked tile server falls back to a plain
// background and the overlays stay usable.
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#eef0f3' } }],
};

/** Map fitted to the points, kept clear of the floating panel on wide screens. */
export async function createMap(container: HTMLElement, points: [number, number][]) {
  let style = FALLBACK_STYLE;
  let basemapOff = false;
  try {
    const r = await fetch(STYLE_URL, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error(String(r.status));
    style = await r.json();
  } catch {
    basemapOff = true;
  }
  const map = new maplibregl.Map({
    container,
    style,
    bounds: bounds(points),
    fitBoundsOptions: { padding: padding(), maxZoom: 15 },
    attributionControl: false,
  });
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');
  map.once('load', () => map.once('idle', () => container.setAttribute('data-idle', 'true')));
  return { map, basemapOff };
}

export function bounds(points: [number, number][]) {
  return points.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds(points[0], points[0]));
}

export const padding = () => ({ top: 90, bottom: 90, left: 90, right: window.innerWidth > 820 ? 500 : 90 });
