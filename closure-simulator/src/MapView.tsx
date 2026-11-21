import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { Replay, Rule, WindowId } from './types';
import { fmtPct } from './format';

// MapLibre locates its worker relative to its own module, which Vite relocates; point it at the bundled worker.
maplibregl.setWorkerUrl(maplibreWorkerUrl);

const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#eef0f3' } }],
};

interface Props {
  data: Replay;
  selected: string;
  onSelect: (id: string) => void;
  windowId: WindowId;
  rule: Rule;
}

export function MapView({ data, selected, onSelect, windowId, rule }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const markers = useRef(new Map<string, HTMLButtonElement>());
  const select = useRef(onSelect);
  select.current = onSelect;
  const [basemapOff, setBasemapOff] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let map: maplibregl.Map | undefined;
    let cancelled = false;
    (async () => {
      let style = FALLBACK_STYLE;
      try {
        const r = await fetch(STYLE_URL, { signal: AbortSignal.timeout(5000) });
        if (!r.ok) throw new Error(String(r.status));
        style = await r.json();
      } catch {
        setBasemapOff(true);
      }
      if (cancelled || !container.current) return;
      const { bridge } = data.works;
      const pts = [...data.sites.map((s) => [s.lon, s.lat] as [number, number]), bridge.start, bridge.end];
      const bounds = pts.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds(pts[0], pts[0]));
      map = new maplibregl.Map({
        container: container.current,
        style,
        bounds,
        // keep the features clear of the floating panel on wide screens
        fitBoundsOptions: { padding: { top: 90, bottom: 90, left: 90, right: window.innerWidth > 820 ? 500 : 90 }, maxZoom: 15 },
        attributionControl: false,
      });
      map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');
      map.on('load', () => {
        map!.addSource('works', {
          type: 'geojson',
          data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [bridge.start, bridge.end] } },
        });
        map!.addLayer({ id: 'works-casing', type: 'line', source: 'works', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 11 } });
        map!.addLayer({ id: 'works', type: 'line', source: 'works', paint: { 'line-color': '#955600', 'line-width': 6, 'line-dasharray': [1, 0.7] } });
        map!.once('idle', () => container.current?.setAttribute('data-idle', 'true'));
      });

      const label = document.createElement('div');
      label.className = 'map-tag works-tag';
      label.textContent = 'Most 35-147..1 · 1+1';
      const mid: [number, number] = [(bridge.start[0] + bridge.end[0]) / 2, (bridge.start[1] + bridge.end[1]) / 2];
      new maplibregl.Marker({ element: label, anchor: 'top', offset: [0, 10] }).setLngLat(mid).addTo(map);

      for (const s of data.sites) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'counter';
        b.dataset.testid = `map-counter-${s.short}`;
        b.setAttribute('aria-label', `Vybrat sčítač ${s.name}`);
        b.innerHTML = '<span class="pin" aria-hidden="true"></span><span class="map-tag"><b></b><span class="pct"></span></span>';
        b.querySelector('b')!.textContent = s.short;
        b.addEventListener('click', () => select.current(s.id));
        markers.current.set(s.id, b);
        new maplibregl.Marker({ element: b, anchor: 'left', offset: [-9, 0] }).setLngLat([s.lon, s.lat]).addTo(map);
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
      markers.current.clear();
      map?.remove();
    };
  }, [data]);

  useEffect(() => {
    markers.current.forEach((b, id) => {
      const r = data.summary[id][windowId][rule];
      b.classList.toggle('selected', id === selected);
      b.setAttribute('aria-pressed', String(id === selected));
      const el = b.querySelector('.pct')!;
      el.textContent = r.pct === null ? '–' : fmtPct(r.pct);
      el.className = `pct ${r.pct === null ? '' : r.pct > 0 ? 'up' : 'down'}`;
    });
  }, [selected, windowId, rule, data, ready]);

  return (
    <>
      <div ref={container} id="map" role="region" aria-label="Mapa místa prací a sčítačů" />
      <div className="map-overlay top">
        <p className="chip">Pozorování EnCLOD · žádná simulace</p>
        {basemapOff && <p className="chip chip-warn">Podkladová mapa není dostupná</p>}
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
  );
}
