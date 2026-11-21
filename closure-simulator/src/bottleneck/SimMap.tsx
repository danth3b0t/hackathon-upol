import { useMemo } from 'react';
import * as maplibregl from 'maplibre-gl';
import { MapLibreOverlay } from '@deck.gl/maplibre';
import { PathLayer, ScatterplotLayer } from '@deck.gl/layers';
import type { Bottleneck, Scenario } from '../types';
import { bounds, padding } from '../map/basemap';
import { type MapModule, entry } from '../map/module';
import { MapStage, useBasemapOff } from '../map/stage';
import { type Trip, makeLocator, occupancy, stretch, vehiclesAt } from './playback';

const BIN = 50; // m of road per congestion colour

/** Share of jam storage -> colour; classes match the legend. Free flow here is ~0.08 (90 m spacing), a standing
 * queue 0.75–0.9 (one vehicle per 8–10 m), so the queue class starts well below jam. */
export const OCCUPANCY_CLASSES: { max: number; color: [number, number, number]; label: string }[] = [
  { max: 0.2, color: [46, 158, 91], label: 'volno' },
  { max: 0.4, color: [242, 183, 5], label: 'houstne' },
  { max: 0.6, color: [232, 89, 12], label: 'zpomaluje' },
  { max: Infinity, color: [178, 24, 43], label: 'kolona' },
];
const colorFor = (o: number) => OCCUPANCY_CLASSES.find((c) => o <= c.max)!.color;
const MOVING: [number, number, number] = [255, 255, 255];
const STOPPED: [number, number, number] = [23, 33, 43];

interface Props {
  data: Bottleneck;
  scenario: Scenario;
  trips: Trip[] | null;
  t: number;
}
type Path = { path: [number, number][] };
type State = Props & { length: number; bins: Path[]; servers: Path[]; offline: boolean };

/** The synthetic test laid along the route: occupancy per 50 m and the vehicles, drawn by deck.gl. */
function simModule(coordinates: [number, number][], m: number[]): MapModule<State> {
  const at = makeLocator(coordinates, m);
  let overlay: MapLibreOverlay | undefined;
  let labels: maplibregl.Marker[] = [];
  return {
    id: 'bottleneck',
    mount(map) {
      overlay = new MapLibreOverlay({ interleaved: false, layers: [] });
      map.addControl(overlay);
      return () => {
        labels.forEach((mk) => mk.remove());
        map.removeControl(overlay!);
        overlay = undefined;
      };
    },
    apply(map, s, prev) {
      // frame the active network and label its bottlenecks
      if (s.scenario !== prev?.scenario) {
        map.fitBounds(bounds(stretch(coordinates, m, 0, s.length)), { padding: padding(), maxZoom: 16, duration: 600 });
        labels.forEach((mk) => mk.remove());
        labels = s.scenario.edges
          .filter((e) => e.servicePerMin !== null)
          .map((e) => {
            const el = document.createElement('div');
            el.className = 'map-tag server-tag';
            el.textContent = `${e.id === 'bn' ? 'Zúžení' : 'Výjezd'} ${e.servicePerMin}/min`;
            // the bottleneck labelled up-left of the road, the exit down-right, so the two never collide
            const first = e.id === 'bn';
            return new maplibregl.Marker({ element: el, anchor: first ? 'bottom-right' : 'top-left', offset: first ? [-8, -8] : [8, 8] }).setLngLat(at(e.startM + e.lengthM / 2)).addTo(map);
          });
      }
      if (s.t === prev?.t && s.trips === prev.trips && s.bins === prev.bins && s.servers === prev.servers) return;
      const { t, trips, bins, servers, length } = s;
      const vehicles = trips ? vehiclesAt(trips, t) : [];
      const occ = occupancy(vehicles, length, BIN, s.data.setup.vehLengthWithGapM);
      overlay?.setProps({
        layers: [
          new PathLayer({
            id: 'road',
            data: bins.map((b, i) => ({ ...b, occ: occ[i] })),
            getPath: (d) => d.path,
            getColor: (d) => colorFor(d.occ),
            getWidth: 16,
            widthUnits: 'meters',
            widthMinPixels: 8,
            capRounded: true,
            updateTriggers: { getColor: [t, trips] },
          }),
          new PathLayer({
            id: 'servers',
            data: servers,
            getPath: (d) => d.path,
            getColor: [149, 86, 0],
            getWidth: 26,
            widthUnits: 'meters',
            widthMinPixels: 12,
          }),
          new ScatterplotLayer({
            id: 'vehicles',
            data: vehicles,
            getPosition: (v) => at(v.x),
            getFillColor: (v) => (v.speed > 2 ? MOVING : STOPPED),
            getLineColor: STOPPED,
            stroked: true,
            getLineWidth: 0.6,
            lineWidthUnits: 'meters',
            lineWidthMinPixels: 0.5,
            getRadius: 2.4,
            radiusUnits: 'meters',
            radiusMinPixels: 1.6,
            updateTriggers: { getPosition: [t], getFillColor: [t] },
          }),
        ],
      });
    },
    legend: (s) => (
      <>
        <div className="map-overlay top">
          <p className="chip chip-sim">Simulace SUMO · syntetický test</p>
          {s.offline && <p className="chip chip-warn">Podkladová mapa není dostupná</p>}
        </div>
        <details className="map-card" open>
          <summary>Legenda</summary>
          <ul className="legend-items">
            {OCCUPANCY_CLASSES.map((c) => (
              <li key={c.label}>
                <span className="swatch-bar" style={{ background: `rgb(${c.color.join(',')})` }} aria-hidden="true" /> {c.label}
              </li>
            ))}
            <li><span className="swatch-bar" style={{ background: '#955600' }} aria-hidden="true" /> zúžení</li>
            <li><span className="veh moving" aria-hidden="true" /> jede <span className="veh stopped" aria-hidden="true" /> stojí</li>
          </ul>
          <p className="legend-note">Silnice z OSM jen pro umístění testu.</p>
        </details>
      </>
    ),
  };
}

export function SimMap(props: Props) {
  const { data, scenario } = props;
  const { coordinates, m } = data.route;
  const offline = useBasemapOff();
  const module = useMemo(() => simModule(coordinates, m), [coordinates, m]);
  const view = useMemo(() => ({ id: 'bottleneck', label: 'Mapa simulace: obsazenost silnice a vozidla', testId: 'sim-map', bounds: coordinates }), [coordinates]);
  const length = scenario.edges.reduce((s, e) => Math.max(s, e.startM + e.lengthM), 0);

  // static road pieces of the active network
  const servers = useMemo(
    () => scenario.edges.filter((e) => e.servicePerMin !== null).map((e) => ({ path: stretch(coordinates, m, e.startM, e.startM + e.lengthM) })),
    [scenario, coordinates, m],
  );
  const bins = useMemo(
    () => Array.from({ length: Math.ceil(length / BIN) }, (_, i) => ({ path: stretch(coordinates, m, i * BIN, Math.min(length, (i + 1) * BIN)) })),
    [length, coordinates, m],
  );
  return <MapStage view={view} modules={[entry(module, { ...props, length, bins, servers, offline })]} />;
}
