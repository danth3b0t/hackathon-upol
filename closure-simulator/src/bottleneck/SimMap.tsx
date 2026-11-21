import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { MapLibreOverlay } from '@deck.gl/maplibre';
import { PathLayer, ScatterplotLayer } from '@deck.gl/layers';
import type { Bottleneck, Scenario } from '../types';
import { bounds, createMap, padding } from '../basemap';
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

export function SimMap({ data, scenario, trips, t }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlay = useRef<MapLibreOverlay | null>(null);
  const [basemapOff, setBasemapOff] = useState(false);
  const [ready, setReady] = useState(false);
  const { coordinates, m } = data.route;
  const at = useMemo(() => makeLocator(coordinates, m), [coordinates, m]);
  const length = scenario.edges.reduce((s, e) => Math.max(s, e.startM + e.lengthM), 0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const created = await createMap(container.current!, coordinates);
      if (cancelled) return created.map.remove();
      mapRef.current = created.map;
      setBasemapOff(created.basemapOff);
      overlay.current = new MapLibreOverlay({ interleaved: false, layers: [] });
      created.map.addControl(overlay.current);
      setReady(true);
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [coordinates]);

  // frame the active network and label its bottlenecks
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.fitBounds(bounds(stretch(coordinates, m, 0, length)), { padding: padding(), maxZoom: 16, duration: 600 });
    const markers = scenario.edges
      .filter((e) => e.servicePerMin !== null)
      .map((e) => {
        const el = document.createElement('div');
        el.className = 'map-tag server-tag';
        el.textContent = `${e.id === 'bn' ? 'Zúžení' : 'Výjezd'} ${e.servicePerMin}/min`;
        // the bottleneck labelled up-left of the road, the exit down-right, so the two never collide
        const first = e.id === 'bn';
        return new maplibregl.Marker({ element: el, anchor: first ? 'bottom-right' : 'top-left', offset: first ? [-8, -8] : [8, 8] }).setLngLat(at(e.startM + e.lengthM / 2)).addTo(map);
      });
    return () => markers.forEach((mk) => mk.remove());
  }, [scenario, ready, coordinates, m, length, at]);

  // static road pieces of the active network
  const servers = useMemo(
    () => scenario.edges.filter((e) => e.servicePerMin !== null).map((e) => ({ path: stretch(coordinates, m, e.startM, e.startM + e.lengthM) })),
    [scenario, coordinates, m],
  );
  const bins = useMemo(
    () => Array.from({ length: Math.ceil(length / BIN) }, (_, i) => ({ path: stretch(coordinates, m, i * BIN, Math.min(length, (i + 1) * BIN)) })),
    [length, coordinates, m],
  );

  useEffect(() => {
    if (!overlay.current || !ready) return;
    const vehicles = trips ? vehiclesAt(trips, t) : [];
    const occ = occupancy(vehicles, length, BIN, data.setup.vehLengthWithGapM);
    overlay.current.setProps({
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
  }, [t, trips, ready, bins, servers, length, at, data.setup.vehLengthWithGapM]);

  return (
    <>
      <div ref={container} id="map" role="region" aria-label="Mapa simulace: obsazenost silnice a vozidla" data-testid="sim-map" />
      <div className="map-overlay top">
        <p className="chip chip-sim">Simulace SUMO · syntetický test</p>
        {basemapOff && <p className="chip chip-warn">Podkladová mapa není dostupná</p>}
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
  );
}
