import { useMemo } from 'react';
import type { ExpressionSpecification, GeoJSONSource, Map as MlMap } from 'maplibre-gl';
import type { Events, NetworkAudit, Sensors } from '../types';
import { type Network, networkSource, useNetwork } from '../map/network';
import { type MapModule, entry } from '../map/module';
import { MapStage, useBasemapOff } from '../map/stage';

export type Selection = { kind: 'sensor' | 'controller' | 'problem' | 'event' | 'edge'; id: string } | null;
export type LayerId = 'roads' | 'problems' | 'enclod' | 'invipo' | 'telraam' | 'rsd' | 'controllers' | 'events';

export const SOURCE_COLOR = { enclod: '#0b5cad', invipo: '#7c3aed', telraam: '#1a7340', rsd: '#955600' } as const;
export const ROLE_COLOR: Record<string, string> = {
  development: '#0b5cad',
  heldout: '#b2182b',
  sealed: '#17212b',
  prospective: '#5f6b76',
  confounder: '#e8590c',
  'null-check': '#8a96a3',
  excluded: '#cfd5db',
};
const PROBLEM_COLOR = '#e8590c';
const OFF_NETWORK = '#b2182b';
// the built-up city, used to frame the first view (the network itself reaches 2 km beyond the boundary)
const CITY: [number, number][] = [[17.205, 49.560], [17.325, 49.630]];

interface Props {
  audit: NetworkAudit;
  sensors: Sensors | null;
  events: Events | null;
  visible: Record<LayerId, boolean>;
  selected: Selection;
  onSelect: (s: Selection) => void;
  focus: [number, number] | null;
}

/** A sensor is held out if its own id is, or (Invipo approaches) all its detectors are. */
export const isHeldOut = (s: { id: string; members?: string[] }, held: Set<string>) =>
  held.has(s.id) || (!!s.members?.length && s.members.every((m) => held.has(m)));

const featureCollection = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features });
const point = (lon: number, lat: number, properties: Record<string, unknown>): GeoJSON.Feature => ({
  type: 'Feature',
  properties,
  geometry: { type: 'Point', coordinates: [lon, lat] },
});

type State = Props & { offline: boolean };
const KIND: Record<string, NonNullable<Selection>['kind']> = {
  events: 'event', sensors: 'sensor', controllers: 'controller', problems: 'problem', 'net-roads': 'edge',
};
const OVERLAYS = ['snaps', 'controllers', 'sensors', 'events'] as const;
const setData = (map: MlMap, source: string, features: GeoJSON.Feature[]) => (map.getSource(source) as GeoJSONSource).setData(featureCollection(features));

/** The citywide network, sensors and controllers with their matches, and the closure registry. */
function networkModule(net: Network, audit: NetworkAudit): MapModule<State> {
  const byId = new Map(net.features.map((f) => [f.properties.id, f]));
  const major: ExpressionSpecification = ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'motorway_link', 'primary_link', 'secondary_link']]];
  return {
    id: 'network',
    sources: {
      roads: networkSource(net),
      'sel-edges': { type: 'geojson', data: featureCollection([]) },
      problems: { type: 'geojson', data: featureCollection(audit.problems.map((p) => point(p.lon, p.lat, { id: p.id, type: p.type }))), promoteId: 'id' },
      ...Object.fromEntries(OVERLAYS.map((id) => [id, { type: 'geojson', data: featureCollection([]), promoteId: 'id' } as const])),
    },
    layers: [
      {
        id: 'net-roads',
        type: 'line',
        source: 'roads',
        filter: ['!=', ['get', 'class'], 'tram'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['case', ['!', ['get', 'in_main_component']], OFF_NETWORK, major, '#44515d', ['==', ['get', 'class'], 'tertiary'], '#5f6b76', '#8f9aa5'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 11, ['*', 0.8, ['get', 'lanes']], 16, ['*', 2.4, ['get', 'lanes']]],
        },
      },
      { id: 'net-trams', type: 'line', source: 'roads', filter: ['==', ['get', 'class'], 'tram'], paint: { 'line-color': '#9b59b6', 'line-width': 1.2, 'line-dasharray': [2, 2] } },
      { id: 'sel-edges', type: 'line', source: 'sel-edges', paint: { 'line-color': '#f59f00', 'line-width': 7, 'line-opacity': 0.85 } },
      {
        id: 'problems',
        type: 'circle',
        source: 'problems',
        paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 2.5, 16, 6], 'circle-color': PROBLEM_COLOR, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 },
      },
      { id: 'snaps', type: 'line', source: 'snaps', paint: { 'line-color': '#17212b', 'line-width': 1, 'line-dasharray': [1, 1.5] } },
      {
        id: 'controllers',
        type: 'circle',
        source: 'controllers',
        paint: {
          'circle-radius': 5,
          'circle-color': ['case', ['==', ['get', 'status'], 'matched'], '#ffffff', OFF_NETWORK],
          'circle-stroke-color': SOURCE_COLOR.invipo,
          'circle-stroke-width': 2,
        },
      },
      {
        id: 'sensors',
        type: 'circle',
        source: 'sensors',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 3.5, 16, 7],
          'circle-color': ['case', ['==', ['get', 'status'], 'rejected'], '#cfd5db', ['get', 'heldout'], '#ffffff', ['get', 'color']],
          'circle-stroke-color': ['case', ['get', 'heldout'], ROLE_COLOR.heldout, ['==', ['get', 'status'], 'rejected'], '#8a96a3', '#ffffff'],
          'circle-stroke-width': ['case', ['get', 'heldout'], 2.5, 1.2],
        },
      },
      {
        id: 'events',
        type: 'circle',
        source: 'events',
        paint: { 'circle-radius': 8, 'circle-color': ['get', 'color'], 'circle-opacity': 0.9, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 },
      },
      {
        id: 'event-labels',
        type: 'symbol',
        source: 'events',
        layout: { 'text-field': ['get', 'id'], 'text-size': 10, 'text-font': ['Noto Sans Bold'], 'text-allow-overlap': true },
        paint: { 'text-color': '#fff' },
      },
    ],
    // registry entries over sensors over controllers over problems over roads, as drawn
    hitLayers: ['events', 'sensors', 'controllers', 'problems', 'net-roads'].map((layer, i, all) => ({ layer, priority: all.length - i })),
    click: (pick, s) => s.onSelect(pick && { kind: KIND[pick.layer], id: pick.id }),
    apply(map, s, prev) {
      // overlays that arrive later than the network
      if (s.sensors !== prev?.sensors || s.events !== prev?.events) {
        const held = new Set(s.events?.heldOutSensors ?? []);
        const sensors = s.sensors?.sensors ?? [];
        setData(map, 'sensors', sensors.map((x) => point(x.lon, x.lat, { id: x.id, source: x.source, status: x.status, heldout: isHeldOut(x, held), color: SOURCE_COLOR[x.source] })));
        setData(map, 'snaps', sensors.filter((x) => x.snap).map((x) => ({
          type: 'Feature',
          properties: { id: x.id, source: x.source },
          geometry: { type: 'LineString', coordinates: [[x.lon, x.lat], [x.snap!.lon, x.snap!.lat]] },
        })));
        setData(map, 'controllers', (s.sensors?.controllers ?? []).map((c) => point(c.lon, c.lat, { id: c.id, status: c.status })));
        setData(map, 'events', (s.events?.events ?? []).map((ev) => point(ev.lon, ev.lat, { id: ev.id, role: ev.role, color: ROLE_COLOR[ev.role] })));
      }
      if (s.visible !== prev?.visible) {
        const show = (layer: string, on: boolean) => map.setLayoutProperty(layer, 'visibility', on ? 'visible' : 'none');
        show('net-roads', s.visible.roads);
        show('net-trams', s.visible.roads);
        show('problems', s.visible.problems);
        show('controllers', s.visible.controllers);
        show('events', s.visible.events);
        show('event-labels', s.visible.events);
        const sources = (['enclod', 'invipo', 'telraam', 'rsd'] as const).filter((x) => s.visible[x]);
        map.setFilter('sensors', ['in', ['get', 'source'], ['literal', sources]]);
        map.setFilter('snaps', ['in', ['get', 'source'], ['literal', sources]]);
      }
      // highlight the edges behind the selection
      if (s.selected !== prev?.selected || s.sensors !== prev?.sensors) {
        const { selected } = s;
        let ids: string[] = [];
        if (selected?.kind === 'sensor') ids = s.sensors?.sensors.find((x) => x.id === selected.id)?.edges ?? [];
        if (selected?.kind === 'problem') ids = audit.problems.find((p) => p.id === selected.id)?.edges ?? [];
        if (selected?.kind === 'edge') ids = [selected.id];
        setData(map, 'sel-edges', ids.flatMap((id) => byId.get(id) ?? []).map((f) => ({ type: 'Feature', properties: {}, geometry: f.geometry })));
      }
      if (s.focus && s.focus !== prev?.focus) map.flyTo({ center: s.focus, zoom: Math.max(map.getZoom(), 15), duration: 700 });
    },
    legend: (s) => (
      <>
        <div className="map-overlay top">
          <p className="chip">Podklady modelu · OSM, EnCLOD, Invipo, Telraam, ŘSD, NDIC</p>
          {s.offline && <p className="chip chip-warn">Podkladová mapa není dostupná</p>}
        </div>
        <details className="map-card" open>
          <summary>Legenda</summary>
          <ul className="legend-items">
            <li><span className="swatch-bar" style={{ background: '#44515d' }} aria-hidden="true" /> silnice (šířka = pruhy)</li>
            <li><span className="swatch-bar" style={{ background: OFF_NETWORK }} aria-hidden="true" /> mimo souvislou síť</li>
            <li><span className="dot" style={{ background: PROBLEM_COLOR, boxShadow: 'none' }} aria-hidden="true" /> problém sítě</li>
            {(Object.keys(SOURCE_COLOR) as (keyof typeof SOURCE_COLOR)[]).map((k) => (
              <li key={k}><span className="dot" style={{ background: SOURCE_COLOR[k], boxShadow: 'none' }} aria-hidden="true" /> {k === 'rsd' ? 'ŘSD' : k === 'enclod' ? 'EnCLOD' : k === 'invipo' ? 'Invipo' : 'Telraam'}</li>
            ))}
            <li><span className="dot" style={{ background: '#fff', borderColor: ROLE_COLOR.heldout, boxShadow: 'none' }} aria-hidden="true" /> odložený senzor (test)</li>
            <li><span className="dot" style={{ background: ROLE_COLOR.confounder, boxShadow: 'none' }} aria-hidden="true" /> uzavírka z registru</li>
          </ul>
        </details>
      </>
    ),
  };
}

const NO_ROADS: Network = { type: 'FeatureCollection', features: [] };
const VIEW = { id: 'network', label: 'Mapa silniční sítě, senzorů a uzavírek', testId: 'network-map', bounds: CITY };

export function NetworkMap(props: Props) {
  const [loaded, error] = useNetwork();
  const offline = useBasemapOff();
  // Without the road geometry the sensors, controllers and registry still show.
  const net = loaded ?? (error ? NO_ROADS : null);
  const module = useMemo(() => net && networkModule(net, props.audit), [net, props.audit]);
  return <MapStage view={VIEW} modules={module ? [entry(module, { ...props, offline })] : []} />;
}
