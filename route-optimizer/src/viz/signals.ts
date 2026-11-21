import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MapLibreMap, MapLayerMouseEvent } from 'maplibre-gl';
import type { EdgeJson } from '../data';
import {
  axisGroups, hash01, latOf, lonOf, pointAt, signalLamp, SIGNAL_CYCLE_S, SIGNAL_GREEN_SHARE, type EdgeGeom, type Lamp,
} from './model';

export const SIGNALS_MIN_ZOOM = 15;
export const SIGNAL_LAYER = 'viz-signals';
const SOURCE = 'viz-signals';

interface Approach { edge: number; node: number; group: number; lon: number; lat: number }

/** Signal-controlled approaches (edges flagged signal=true) grouped by their junction node v. */
export function signalApproaches(edges: EdgeJson[], geom: EdgeGeom[], origin: [number, number], mPerUnit: number): Approach[] {
  const byNode = new Map<number, number[]>();
  edges.forEach((e, i) => { if (e.signal) byNode.set(e.v, [...(byNode.get(e.v) ?? []), i]); });
  const out: Approach[] = [];
  const p = { x: 0, y: 0, dx: 0, dy: 0 };
  for (const [node, list] of byNode) {
    const headings = list.map((i) => { pointAt(geom[i], geom[i].length, p); return Math.atan2(p.dy, p.dx); });
    const groups = axisGroups(headings);
    list.forEach((i, k) => {
      const g = geom[i];
      // Stop line: 12 m before the junction, 5 m to the right of the direction of travel (y grows southward).
      pointAt(g, g.length - Math.min(12, g.length * 0.4), p);
      const side = 5 / mPerUnit;
      const x = p.x - p.dy * side + origin[0], y = p.y + p.dx * side + origin[1];
      out.push({ edge: i, node, group: groups[k], lon: lonOf(x), lat: latOf(y) });
    });
  }
  return out;
}

/** Small traffic-light icon (dark housing, three lamps); lit = which lamp glows, 'x' = all dim (static). */
function lightIcon(lit: Lamp | 'x'): ImageData {
  const s = 2, w = 12 * s, h = 26 * s;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1d232a';
  g.strokeStyle = '#ffffff';
  g.lineWidth = 1.5 * s;
  g.beginPath();
  g.roundRect(0.75 * s, 0.75 * s, w - 1.5 * s, h - 1.5 * s, 3 * s);
  g.fill(); g.stroke();
  const lamps: [Lamp, string, string][] = [['r', '#ff3b30', '#5a2222'], ['a', '#ffb300', '#5a4a1e'], ['g', '#2ee86b', '#1f4a2c']];
  lamps.forEach(([id, on, off], k) => {
    g.beginPath();
    g.arc(w / 2, (5 + k * 8) * s, 3 * s, 0, Math.PI * 2);
    g.fillStyle = lit === id ? on : lit === 'x' ? on + '99' : off;
    g.fill();
  });
  return g.getImageData(0, 0, w, h);
}

export interface SignalOptions {
  edges: EdgeJson[];
  approaches: Approach[];
  reducedMotion: () => boolean;
  flows: () => Float64Array | undefined;
  closed: () => Set<number>;
  beforeId?: string;
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&${({ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' } as Record<string, string>)[c]};`);
const fmt = (n: number, d = 0) => n.toLocaleString('cs', { maximumFractionDigits: d, minimumFractionDigits: d });
const LAMP_LABEL: Record<Lamp, string> = { g: 'zelená', a: 'žlutá', r: 'červená' };

/** Traffic-light symbols at each signal-controlled approach with an illustrative two-phase cycle. */
export function addSignals(map: MapLibreMap, o: SignalOptions) {
  for (const l of ['g', 'a', 'r', 'x'] as const) if (!map.hasImage('viz-tl-' + l)) map.addImage('viz-tl-' + l, lightIcon(l), { pixelRatio: 2 });
  const offsets = new Map<number, number>();
  for (const a of o.approaches) if (!offsets.has(a.node)) offsets.set(a.node, hash01(a.node, 3) * SIGNAL_CYCLE_S);
  const lamps = (t: number) => o.approaches.map((a) => (o.reducedMotion() ? 'x' : signalLamp(t, offsets.get(a.node)!, a.group)));
  const collection = (ls: string[]): GeoJSON.FeatureCollection => ({
    type: 'FeatureCollection',
    features: o.approaches.map((a, k) => ({
      type: 'Feature', properties: { node: a.node, edge: a.edge, lamp: ls[k] },
      geometry: { type: 'Point', coordinates: [a.lon, a.lat] },
    })),
  });
  let current = lamps(Date.now() / 1000);
  map.addSource(SOURCE, { type: 'geojson', data: collection(current) });
  map.addLayer({
    id: SIGNAL_LAYER, type: 'symbol', source: SOURCE, minzoom: SIGNALS_MIN_ZOOM,
    layout: {
      'icon-image': ['concat', 'viz-tl-', ['get', 'lamp']],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 15, 0.7, 17, 1, 19, 1.3],
      'icon-allow-overlap': true, 'icon-ignore-placement': true,
    },
  }, o.beforeId);

  // Lamp updates twice a second while visible (setData only when some lamp changed).
  setInterval(() => {
    if (document.hidden || map.getZoom() < SIGNALS_MIN_ZOOM) return;
    const next = lamps(Date.now() / 1000);
    if (next.some((l, k) => l !== current[k])) {
      current = next;
      (map.getSource(SOURCE) as GeoJSONSource | undefined)?.setData(collection(current));
    }
  }, 500);

  const popup = new maplibregl.Popup({ maxWidth: '340px' });
  map.on('mouseenter', SIGNAL_LAYER, () => (map.getCanvas().style.cursor = 'pointer'));
  map.on('mouseleave', SIGNAL_LAYER, () => (map.getCanvas().style.cursor = ''));
  map.on('click', SIGNAL_LAYER, (ev: MapLayerMouseEvent) => {
    const node = Number(ev.features?.[0]?.properties?.node);
    popup.setLngLat(ev.lngLat).setHTML(junctionInfo(node)).addTo(map);
  });

  function junctionInfo(node: number) {
    const flows = o.flows(), closed = o.closed();
    const list = o.approaches.filter((a) => a.node === node);
    const t = Date.now() / 1000;
    const rows = list.map((a) => {
      const e = o.edges[a.edge];
      const f = flows?.[a.edge];
      const isClosed = closed.has(a.edge);
      const vc = f !== undefined && e.cap > 0 ? f / e.cap : NaN;
      const lamp = signalLamp(t, offsets.get(node)!, a.group);
      return `<tr><td>${esc(e.name || '(bez názvu, ' + e.hwy + ')')}</td><td>${a.group ? 'B' : 'A'}</td><td>${fmt(e.cap)}</td>` +
        (isClosed ? '<td colspan="2"><b>uzavřeno</b></td>'
          : `<td>${f === undefined ? '…' : fmt(f)}</td><td class="${vc >= 1 ? 'worse' : ''}">${Number.isFinite(vc) ? fmt(vc, 2) : '…'}</td>`) +
        (o.reducedMotion() ? '' : `<td><span class="viz-lamp viz-lamp-${lamp}" title="${LAMP_LABEL[lamp]}"></span></td>`) + '</tr>';
    }).join('');
    return '<b>Křižovatka se světelnou signalizací</b><br>' +
      `<table class="viz-tbl"><thead><tr><th>Vjezd</th><th>Fáze</th><th>Kapacita</th><th>Intenzita</th><th>v/c</th>${o.reducedMotion() ? '' : '<th></th>'}</tr></thead><tbody>${rows}</tbody></table>` +
      `<span class="muted">Kapacita a modelová intenzita vjezdu ve voz/h. Model dává řízeným vjezdům kapacitu pruhy × 1 800 voz/h × podíl zelené ${fmt(SIGNAL_GREEN_SHARE, 2)}. ` +
      `Světla jsou <b>jen ilustrativní</b> (cyklus ${SIGNAL_CYCLE_S} s, dvě fáze A/B podle směru ulice, ${Math.round(SIGNAL_GREEN_SHARE * 100)} % zelené) – nejde o skutečné signální plány.</span>`;
  }
}
