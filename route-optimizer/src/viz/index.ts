/**
 * Zoomed-in map visualisation: 3D buildings, animated car particles, traffic lights, closure barriers.
 * main.ts calls init() once the map style is loaded and update() whenever new link flows arrive.
 */
import type { ExpressionSpecification, Map as MapLibreMap } from 'maplibre-gl';
import type { CityData } from '../data';
import { segmentEdges } from '../optimizer';
import { addBuildings, PitchToggle } from './buildings';
import { CARS_MIN_ZOOM, FlowParticles, originOf } from './flowParticles';
import { edgeGeometry, latOf, metersPerUnit, SIGNAL_CYCLE_S, SIGNAL_GREEN_SHARE, VC_LEGEND } from './model';
import { addSignals, SIGNAL_LAYER, signalApproaches } from './signals';
import './viz.css';

export interface VizState {
  /** Modelled veh/h per directed edge (index = data.edges index). */
  flows: Float64Array;
  /** Closed directed edge indices. */
  closed: Iterable<number>;
}

/** Layers that should take clicks before the road layer underneath. */
export const HIT_LAYERS = [SIGNAL_LAYER];

export interface LegendItem { id: string; label: string; /** Inline HTML swatch (no external CSS needed). */ swatch: string }

const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined;
const reducedMotion = () => !!motionQuery?.matches;

let particles: FlowParticles | undefined;
let latest: VizState | undefined;
let closedSet = new Set<number>();
let vehiclesPerDot = 1;
let legendEl: HTMLElement | undefined;
let mapRef: MapLibreMap | undefined;

/** Add all visualisation layers. Call inside the map 'load' handler, after the simulator's own layers. */
export function init(map: MapLibreMap, data: CityData) {
  mapRef = map;
  const before = map.getLayer('roads-hit') ? 'roads-hit' : undefined;
  try {
    addBuildings(map, map.getLayer('roads') ? 'roads' : undefined);
  } catch (err) { console.warn('3D buildings unavailable', err); }
  map.addControl(new PitchToggle(reducedMotion), 'top-left');

  const origin = originOf(data.nodes);
  const mPerUnit = metersPerUnit(latOf(origin[1]));
  const geom = data.edges.map((e) => edgeGeometry(e.coords, origin[0], origin[1], mPerUnit));
  const { twin } = segmentEdges(data.edges);

  // Closures: red/white barrier stripes and a no-entry sign on the simulator's 'closed' source when zoomed in.
  if (map.getSource('closed')) {
    if (!map.hasImage('viz-no-entry')) map.addImage('viz-no-entry', noEntryIcon(), { pixelRatio: 2 });
    const w: ExpressionSpecification = ['interpolate', ['linear'], ['zoom'], 14.5, 6, 18, 14];
    map.addLayer({ id: 'viz-closed-base', type: 'line', source: 'closed', minzoom: 14.5,
      layout: { 'line-cap': 'butt' }, paint: { 'line-color': '#ffffff', 'line-width': w } }, before);
    map.addLayer({ id: 'viz-closed-stripes', type: 'line', source: 'closed', minzoom: 14.5,
      layout: { 'line-cap': 'butt' }, paint: { 'line-color': '#d32f2f', 'line-width': w, 'line-dasharray': [1.2, 1.2] } }, before);
    map.addLayer({ id: 'viz-closed-sign', type: 'symbol', source: 'closed', minzoom: 14.5,
      layout: { 'symbol-placement': 'line-center', 'icon-image': 'viz-no-entry', 'icon-allow-overlap': true,
        'icon-rotation-alignment': 'viewport', 'icon-size': ['interpolate', ['linear'], ['zoom'], 14.5, 0.8, 18, 1.2] } }, before);
  }

  try {
    particles = new FlowParticles({
      edges: data.edges, geom, origin, reducedMotion,
      twoWay: Uint8Array.from(twin, (t) => (t >= 0 ? 1 : 0)),
      onScale: (k) => { vehiclesPerDot = k; renderLegend(); },
    });
    map.addLayer(particles, before);
  } catch (err) {
    console.warn('Car animation unavailable', err);
    particles = undefined;
    if (map.getLayer('viz-cars')) map.removeLayer('viz-cars');
  }

  addSignals(map, {
    edges: data.edges, reducedMotion, beforeId: before,
    approaches: signalApproaches(data.edges, geom, origin, mPerUnit),
    flows: () => latest?.flows, closed: () => closedSet,
  });

  legendEl = document.createElement('div');
  legendEl.className = 'maplibregl-ctrl viz-legend';
  legendEl.setAttribute('role', 'note');
  map.addControl({ onAdd: () => legendEl!, onRemove: () => legendEl?.remove() }, 'bottom-left');
  map.on('zoomend', renderLegend);
  motionQuery?.addEventListener('change', () => { if (latest) update(latest); renderLegend(); });
  renderLegend();
  if (latest) update(latest);
}

/** New link flows from the simulation worker (baseline or scenario). */
export function update(state: VizState) {
  latest = state;
  closedSet = new Set(state.closed);
  particles?.setFlows(state.flows, closedSet);
  mapRef?.triggerRepaint();
}

/** Legend entries for the zoomed-in layers (for the side panel, if it wants them). */
export function legendItems(): LegendItem[] {
  const car = (c: string) => `<span class="viz-sw-car" style="background:${c}"></span>`;
  return [
    ...VC_LEGEND.map(([c, label], k) => ({ id: 'car-' + k, label: (k ? '' : 'Auta – vytížení (intenzita / kapacita) ') + label, swatch: car(c) })),
    {
      id: 'car-scale',
      label: (reducedMotion() ? 'Hustota aut (bez animace)' : 'Auta jedou modelovou rychlostí') +
        (vehiclesPerDot > 1 ? ` · 1 tečka ≈ ${vehiclesPerDot} vozidel` : ' · 1 tečka = 1 vozidlo'),
      swatch: '',
    },
    {
      id: 'signal',
      label: `Semafor – ilustrativní cyklus ${SIGNAL_CYCLE_S} s, ${Math.round(SIGNAL_GREEN_SHARE * 100)} % zelené (ne skutečné řízení); kliknutím zobrazíte vjezdy`,
      swatch: '<span class="viz-sw-light"><i></i><i></i><i></i></span>',
    },
    { id: 'closed', label: 'Uzavřený úsek', swatch: '<span class="viz-sw-closed"></span>' },
  ];
}

function renderLegend() {
  if (!legendEl || !mapRef) return;
  const show = mapRef.getZoom() >= CARS_MIN_ZOOM - 0.5;
  legendEl.hidden = !show;
  if (!show) return;
  legendEl.innerHTML = legendItems()
    .map((it) => `<div class="viz-legend-row">${it.swatch}<span>${it.label}</span></div>`).join('');
}

function noEntryIcon(): ImageData {
  const s = 2, size = 18 * s;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.beginPath(); g.arc(size / 2, size / 2, size / 2 - s, 0, Math.PI * 2);
  g.fillStyle = '#d32f2f'; g.fill();
  g.lineWidth = 1.5 * s; g.strokeStyle = '#ffffff'; g.stroke();
  g.fillStyle = '#ffffff';
  g.fillRect(size * 0.22, size * 0.42, size * 0.56, size * 0.16);
  return g.getImageData(0, 0, size, size);
}
