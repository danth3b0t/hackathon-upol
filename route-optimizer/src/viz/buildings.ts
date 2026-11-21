import type { ExpressionSpecification, IControl, Map as MapLibreMap } from 'maplibre-gl';

export const BUILDINGS_MIN_ZOOM = 14;
const VECTOR_SOURCE = 'openmaptiles';
const height: ExpressionSpecification = ['coalesce', ['get', 'render_height'], 8];

/**
 * 3D buildings from the basemap's OpenMapTiles 'building' layer (OpenFreeMap). Inserted below the
 * simulator's road layers so flow lines are always drawn on top. No-op if the basemap failed to load.
 */
export function addBuildings(map: MapLibreMap, beforeId?: string): boolean {
  if (!map.getSource(VECTOR_SOURCE) || map.getLayer('viz-buildings')) return false;
  map.addLayer({
    id: 'viz-buildings', type: 'fill-extrusion', source: VECTOR_SOURCE, 'source-layer': 'building',
    minzoom: BUILDINGS_MIN_ZOOM,
    filter: ['!=', ['get', 'hide_3d'], true],
    paint: {
      'fill-extrusion-color': ['interpolate', ['linear'], height, 0, '#e6e3de', 25, '#d6d2cb', 60, '#c4bfb7'],
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], BUILDINGS_MIN_ZOOM, 0, BUILDINGS_MIN_ZOOM + 1, height],
      'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], BUILDINGS_MIN_ZOOM, 0, BUILDINGS_MIN_ZOOM + 1,
        ['coalesce', ['get', 'render_min_height'], 0]],
      'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], BUILDINGS_MIN_ZOOM, 0, BUILDINGS_MIN_ZOOM + 0.8, 0.82],
      'fill-extrusion-vertical-gradient': true,
    },
  }, beforeId);
  return true;
}

const TILT = 55;
const AUTO_TILT_ZOOM = 16.5;

/** 2D/3D toggle button; also tilts once automatically when the user first zooms in close. */
export class PitchToggle implements IControl {
  private map?: MapLibreMap;
  private el = document.createElement('div');
  private btn = document.createElement('button');
  private touched = false;
  private reducedMotion: () => boolean;

  constructor(reducedMotion: () => boolean) { this.reducedMotion = reducedMotion; }

  onAdd(map: MapLibreMap) {
    this.map = map;
    this.el.className = 'maplibregl-ctrl maplibregl-ctrl-group';
    this.btn.type = 'button';
    this.btn.className = 'viz-pitch-btn';
    this.btn.onclick = () => {
      this.touched = true;
      const tilted = map.getPitch() > 5;
      const duration = this.reducedMotion() ? 0 : 700;
      if (tilted) map.easeTo({ pitch: 0, bearing: 0, duration });
      else map.easeTo({ pitch: TILT, zoom: Math.max(map.getZoom(), 15.5), duration });
    };
    this.el.append(this.btn);
    map.on('pitchend', this.sync);
    map.on('zoomend', this.autoTilt);
    this.sync();
    return this.el;
  }

  onRemove() {
    this.map?.off('pitchend', this.sync);
    this.map?.off('zoomend', this.autoTilt);
    this.el.remove();
  }

  private sync = () => {
    const tilted = (this.map?.getPitch() ?? 0) > 5;
    this.btn.textContent = tilted ? '2D' : '3D';
    this.btn.title = tilted ? 'Plochá mapa (2D)' : 'Šikmý 3D pohled s budovami';
    this.btn.setAttribute('aria-label', this.btn.title);
    this.btn.setAttribute('aria-pressed', String(tilted));
  };

  private autoTilt = () => {
    const map = this.map;
    if (!map || this.touched || map.getZoom() < AUTO_TILT_ZOOM || map.getPitch() > 5) return;
    this.touched = true;
    map.easeTo({ pitch: 45, duration: this.reducedMotion() ? 0 : 900 });
  };
}
