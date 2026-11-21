import { useMemo, useState } from 'react';
import type { ExpressionSpecification as Expr, GeoJSONSource, Map as MlMap } from 'maplibre-gl';
import { bounds } from '../map/basemap';
import { networkSource } from '../map/network';
import { type MapModule, entry } from '../map/module';
import { MapStage, useBasemapOff, useStageMap } from '../map/stage';
import { FlowMotion } from './FlowMotion';
import { fmtInt } from '../format';

import { roadName, type indexSegments, type Road, type Roads } from './segments';
export type ColorMode = 'delay' | 'change';
export interface EdgeReading { flow: number; speed: number | null; ratio: number | null; change: number }
export interface RoadFocus { roads: Road[]; highlight?: boolean }
const focusedRoads = (focus: RoadFocus | null) => focus?.highlight ? focus.roads : [];
const collection = (features: Road[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features });

const CITY: [number, number][] = [[17.21, 49.565], [17.305, 49.623]];
const carRoad: Expr = ['==', ['get', 'passenger'], true];
const amount: Expr = ['coalesce', ['feature-state', 'flow'], 0];
const ratio: Expr = ['coalesce', ['feature-state', 'ratio'], 0];
const change: Expr = ['coalesce', ['feature-state', 'change'], 0];
const trafficColor: Expr = ['case', ['<=', amount, 0], '#c7cecf', ['==', ratio, 0], '#a1abad',
  ['interpolate', ['linear'], ratio, 1, '#358475', 1.15, '#a6aa55', 1.45, '#e4a146', 1.9, '#cf5a3d', 3, '#9f3335']];
const changeColor: Expr = ['interpolate', ['linear'], change, -350, '#175a9a', -30, '#5892c2', -1, '#c0d1dc', 0, '#d3d7d7',
  1, '#dfc8be', 30, '#d37c51', 350, '#a63623'];
const width = (mode: ColorMode): Expr => ['interpolate', ['linear'], mode === 'delay' ? amount : ['abs', change],
  ...(mode === 'delay' ? [0, .7, 5, 1.4, 200, 2.8, 800, 4.8, 2600, 7] : [0, .7, 2, 2, 30, 3.5, 350, 7])];

interface Props {
  roads: Roads; state: Map<string, EdgeReading>; closed: Set<string>; mode: ColorMode;
  segments: ReturnType<typeof indexSegments>; onToggle: (id: string) => void;
  mapLabel: string; closureLabel: string; focus: RoadFocus | null;
}
type TrafficState = Props & { motion: boolean; setMotion: (on: boolean) => void; offline: boolean };

// The camera follows a new focus only once, so returning from Podklady keeps the viewport.
let fitted: RoadFocus | null = null;
let highlighted: Road[] = [];
const highlight = (map: MlMap, roads: Road[]) => {
  if (roads.length === highlighted.length && roads.every((r, i) => r === highlighted[i])) return;
  highlighted = roads;
  (map.getSource('road-focus') as GeoJSONSource).setData(collection(roads));
};

/**
 * Hourly flows and speeds on the passenger network, the draft or computed closure and the focused section.
 * Hours switch through feature-state on the shared road source; only the roads layer reads it, so a switch
 * re-evaluates one layer. Closure marks and highlights are small separate sources.
 */
function trafficModule(roads: Roads, segments: Props['segments']): MapModule<TrafficState> {
  highlighted = [];
  return {
    id: 'traffic',
    sources: {
      roads: networkSource(roads),
      'road-focus': { type: 'geojson', data: collection([]) },
      'road-closed': { type: 'geojson', data: collection([]) },
    },
    layers: [
      { id: 'roads', type: 'line', source: 'roads', filter: carRoad, metadata: { slot: 'below-labels' },
        layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': trafficColor, 'line-width': width('delay') } },
      { id: 'road-focus', type: 'line', source: 'road-focus', paint: { 'line-color': '#204a64', 'line-width': 10, 'line-opacity': .45 } },
      { id: 'closed-casing', type: 'line', source: 'road-closed', paint: { 'line-color': '#fff', 'line-width': 9 } },
      { id: 'closed', type: 'line', source: 'road-closed', paint: { 'line-color': '#212f3e', 'line-width': 5, 'line-dasharray': [1, .7] } },
      { id: 'roads-hit', type: 'line', source: 'roads', filter: carRoad, paint: { 'line-width': 12, 'line-opacity': 0 } },
    ],
    hitLayers: [{
      layer: 'roads-hit', priority: 0,
      identify: f => {
        const id = f.properties.id as string;
        return segments.byId.has(id) ? { id, group: segments.sectionId(id) } : null;
      },
      geometry: id => segments.byId.get(id)?.geometry,
    }],
    apply(map, s, prev) {
      if (s.state !== prev?.state) {
        // Only values that changed: night hours and unaffected roads cost nothing.
        const old = prev?.state;
        s.state.forEach((r, id) => {
          const o = old?.get(id);
          if (!o || o.flow !== r.flow || o.ratio !== r.ratio || o.change !== r.change) {
            map.setFeatureState({ source: 'roads', id }, { flow: r.flow, ratio: r.ratio, change: r.change });
          }
        });
      }
      if (s.closed !== prev?.closed) {
        // Also as feature-state on the shared source, for other modules (and tests) to read.
        prev?.closed.forEach(id => { if (!s.closed.has(id)) map.removeFeatureState({ source: 'roads', id }, 'closed'); });
        s.closed.forEach(id => map.setFeatureState({ source: 'roads', id }, { closed: true }));
        (map.getSource('road-closed') as GeoJSONSource).setData(collection([...s.closed].flatMap(id => segments.byId.get(id) ?? [])));
      }
      if (s.mode !== prev?.mode) {
        map.setPaintProperty('roads', 'line-color', s.mode === 'delay' ? trafficColor : changeColor);
        map.setPaintProperty('roads', 'line-width', width(s.mode));
      }
      if (s.focus !== prev?.focus) {
        highlight(map, focusedRoads(s.focus));
        if (s.focus?.roads.length && s.focus !== fitted) {
          map.fitBounds(bounds(s.focus.roads.flatMap(r => r.geometry.coordinates) as [number, number][]), {
            maxZoom: 16, padding: window.innerWidth > 820 ? { top: 60, bottom: 60, left: 70, right: 420 } : 48,
            duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 350
          });
        }
        fitted = s.focus;
      }
    },
    hover: (map, pick, s) => highlight(map, pick ? segments.section(pick.group) : focusedRoads(s.focus)),
    describe(pick, s) {
      const group = segments.section(pick.group);
      const r = segments.byId.get(pick.id)!;
      const detail = segments.describe(r, true);
      const reading = s.state.get(pick.id);
      const value = !reading ? 'Bez modelových dat' : s.mode === 'change'
        ? (reading.change > 0 ? '+' : '') + fmtInt(reading.change) + ' voz/h oproti jízdě bez uzavírky'
        : fmtInt(reading.flow) + ' voz/h' + (reading.speed == null ? '' : ' · ' + fmtInt(reading.speed) + ' km/h');
      const action = (s.closed.has(pick.group) ? 'Kliknutím otevřít' : 'Kliknutím uzavřít') + (group.length === 2 ? ' oba směry' : ' tento směr');
      return roadName(r) + ' · ' + detail.direction + '\n' + detail.extent + '\n' + value + '\n' + action;
    },
    click: (pick, s) => { if (pick) s.onToggle(pick.group); },
    legend: s => <div className="map-key" aria-label="Legenda mapy">
      <b>{s.mapLabel}</b>
      <small>{s.mode === 'delay' ? 'Doba jízdy vůči volné silnici' : 'Změna intenzity · voz/h ve směru'}</small>
      <i className="key-scale" data-mode={s.mode} />
      <div className="scale-values">{(s.mode === 'delay' ? ['≤1×', '2×', '≥3×'] : ['≤−350', '0', '≥+350']).map(label => <span key={label}>{label}</span>)}</div>
      {s.mode === 'delay' && <small>Šedá: bez provozu či rychlosti</small>}
      {s.closed.size > 0 && <small className="closed-key">{s.closureLabel}</small>}
      <button type="button" className="motion-switch" aria-pressed={s.motion} onClick={() => s.setMotion(!s.motion)}>
        Pohyb proudu</button>
      {s.motion && <small>Ilustrace podle průměrné rychlosti · 8×</small>}
      {s.offline && <small>Bez podkladové mapy</small>}
    </div>,
  };
}

const VIEW = {
  id: 'traffic', label: 'Mapa uzavírek v Olomouci', testId: 'traffic-map', bounds: CITY, doubleClickZoom: false,
  padding: () => window.innerWidth > 820 ? { left: 40, top: 45, bottom: 45, right: 405 } : { left: 16, right: 16, top: 32, bottom: 32 },
};

export function TrafficMap(props: Props) {
  const { roads, segments } = props;
  const [motion, setMotion] = useState(false);
  const offline = useBasemapOff();
  const map = useStageMap();
  const module = useMemo(() => trafficModule(roads, segments), [roads, segments]);
  // A quick second tap reopens the same section, so double-click zoom is off (VIEW);
  // pinch, wheel, +/- controls and keyboard zoom remain available.
  return <MapStage view={VIEW} modules={[entry(module, { ...props, motion, setMotion, offline })]}>
    {motion && map && <FlowMotion map={map} roads={roads} readings={props.state} />}
  </MapStage>;
}
