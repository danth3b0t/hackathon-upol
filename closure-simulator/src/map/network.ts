import { useEffect, useState } from 'react';
import type { SourceSpecification } from 'maplibre-gl';

/** Road network as drawn by the map modules: the published network.geojson without unused properties. */
export type Network = GeoJSON.FeatureCollection<GeoJSON.LineString, {
  id: string; name: string | null; class: string; passenger: boolean; lanes?: number; in_main_component?: boolean;
}>;
const KEEP = ['id', 'name', 'class', 'passenger', 'lanes', 'in_main_component'] as const;

let loading: Promise<Network> | undefined;
/** Fetched and parsed once per page; every screen shares the same object (and so the same map source). */
export function loadNetwork() {
  loading ??= fetch(import.meta.env.BASE_URL + 'data/network.geojson')
    .then(r => r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status)))
    .then((net: Network) => {
      for (const f of net.features) {
        const p = f.properties as Record<string, unknown>;
        f.properties = Object.fromEntries(KEEP.filter(k => k in p).map(k => [k, p[k]])) as Network['features'][number]['properties'];
      }
      return net;
    });
  // A failed load may be retried by the next screen that asks.
  loading.catch(() => { loading = undefined; });
  return loading;
}

export function useNetwork(enabled = true) {
  const [data, setData] = useState<Network | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || data) return;
    let current = true;
    loadNetwork().then(n => { if (current) setData(n); }, (e: Error) => { if (current) setError(e.message); });
    return () => { current = false; };
  }, [enabled, data]);
  return [data, error] as const;
}

const sources = new WeakMap<GeoJSON.FeatureCollection, SourceSpecification>();
/** The shared "roads" source; the same spec object lets the stage keep it (and its tiles) across screens. */
export function networkSource(net: GeoJSON.FeatureCollection) {
  if (!sources.has(net)) sources.set(net, { type: 'geojson', data: net, promoteId: 'id' });
  return sources.get(net)!;
}
