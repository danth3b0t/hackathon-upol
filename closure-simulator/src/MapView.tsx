import { useMemo } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { Replay, Rule, WindowId } from './types';
import { fmtPct } from './format';
import { type MapModule, entry } from './map/module';
import { MapStage, useBasemapOff } from './map/stage';

interface Props {
  data: Replay;
  selected: string;
  onSelect: (id: string) => void;
  windowId: WindowId;
  rule: Rule;
}
type State = Props & { offline: boolean };

/** The works on the bridge and the two counters, with the change in the chosen window on each marker. */
function replayModule(data: Replay): MapModule<State> {
  const { bridge } = data.works;
  const markers = new Map<string, HTMLButtonElement>();
  let select = (_: string) => {};
  return {
    id: 'replay',
    sources: {
      works: { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [bridge.start, bridge.end] } } },
    },
    layers: [
      { id: 'works-casing', type: 'line', source: 'works', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 11 } },
      { id: 'works', type: 'line', source: 'works', paint: { 'line-color': '#955600', 'line-width': 6, 'line-dasharray': [1, 0.7] } },
    ],
    mount(map) {
      const label = document.createElement('div');
      label.className = 'map-tag works-tag';
      label.textContent = 'Most 35-147..1 · 1+1';
      const mid: [number, number] = [(bridge.start[0] + bridge.end[0]) / 2, (bridge.start[1] + bridge.end[1]) / 2];
      const added = [new maplibregl.Marker({ element: label, anchor: 'top', offset: [0, 10] }).setLngLat(mid).addTo(map)];

      for (const s of data.sites) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'counter';
        b.dataset.testid = `map-counter-${s.short}`;
        b.setAttribute('aria-label', `Vybrat sčítač ${s.name}`);
        b.innerHTML = '<span class="pin" aria-hidden="true"></span><span class="map-tag"><b></b><span class="pct"></span></span>';
        b.querySelector('b')!.textContent = s.short;
        b.addEventListener('click', () => select(s.id));
        markers.set(s.id, b);
        added.push(new maplibregl.Marker({ element: b, anchor: 'left', offset: [-9, 0] }).setLngLat([s.lon, s.lat]).addTo(map));
      }
      return () => { markers.clear(); added.forEach((m) => m.remove()); };
    },
    apply(_, { selected, windowId, rule, onSelect }) {
      select = onSelect;
      markers.forEach((b, id) => {
        const r = data.summary[id][windowId][rule];
        b.classList.toggle('selected', id === selected);
        b.setAttribute('aria-pressed', String(id === selected));
        const el = b.querySelector('.pct')!;
        el.textContent = r.pct === null ? '–' : fmtPct(r.pct);
        el.className = `pct ${r.pct === null ? '' : r.pct > 0 ? 'up' : 'down'}`;
      });
    },
    legend: (s) => (
      <>
        <div className="map-overlay top">
          <p className="chip">Pozorování EnCLOD · žádná simulace</p>
          {s.offline && <p className="chip chip-warn">Podkladová mapa není dostupná</p>}
        </div>
        <details className="map-card" open>
          <summary>Legenda</summary>
          <ul className="legend-items">
            <li><span className="swatch-line dashed works" aria-hidden="true" /> Práce ŘSD (poloha přibližná)</li>
            <li><span className="dot counter-dot" aria-hidden="true" /> Sčítač, oba směry</li>
            <li><span className="legend-pct up">%</span> změna ve zvoleném okně</li>
          </ul>
        </details>
      </>
    ),
  };
}

export function MapView(props: Props) {
  const { data } = props;
  const offline = useBasemapOff();
  const module = useMemo(() => replayModule(data), [data]);
  const view = useMemo(() => ({
    id: 'replay', label: 'Mapa místa prací a sčítačů',
    bounds: [...data.sites.map((s) => [s.lon, s.lat] as [number, number]), data.works.bridge.start, data.works.bridge.end],
  }), [data]);
  return <MapStage view={view} modules={[entry(module, { ...props, offline })]} />;
}
