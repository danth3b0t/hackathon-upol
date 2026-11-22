import { useEffect, useState } from "react";
import type { SourceSpecification } from "maplibre-gl";
import { ATTRIBUTION } from "./basemap";

export interface RoadProps {
  id: string;
  name: string | null;
  class: string;
  passenger: boolean;
  /** The opposite direction exists ('-' + id or id without '-'). Set on load. */
  twoWay: boolean;
}
/** Road network as drawn by the map modules: one LineString per directed SUMO edge. */
export type Network = GeoJSON.FeatureCollection<GeoJSON.LineString, RoadProps>;
export type Road = Network["features"][number];

export const twin = (id: string) => (id.startsWith("-") ? id.slice(1) : "-" + id);
/** Streets hidden below z13.5 (still searchable). */
export const MINOR_CLASSES = ["residential", "service", "living_street"];

let loading: Promise<Network> | undefined;
/** Fetched and parsed once per page; every screen shares the same object (and so the same map source). */
export function loadNetwork(url: string = import.meta.env.BASE_URL + "data/network.geojson") {
  loading ??= fetch(url)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status))))
    .then((net: GeoJSON.FeatureCollection<GeoJSON.LineString, Record<string, unknown>>) => {
      const ids = new Set(net.features.map((f) => String(f.properties.id)));
      for (const f of net.features) {
        const p = f.properties,
          id = String(p.id);
        f.properties = {
          id,
          name: (p.name as string | null) ?? null,
          class: String(p.class),
          passenger: p.passenger === true,
          twoWay: ids.has(twin(id)),
        };
      }
      return net as unknown as Network;
    });
  // A failed load may be retried by the next screen that asks.
  loading.catch(() => {
    loading = undefined;
  });
  return loading;
}

export function useNetwork(url?: string) {
  const [data, setData] = useState<Network | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (data) return;
    let current = true;
    loadNetwork(url).then(
      (n) => {
        if (current) setData(n);
      },
      (e: Error) => {
        if (current) setError(e.message);
      },
    );
    return () => {
      current = false;
    };
  }, [url, data]);
  return [data, error] as const;
}

const sources = new WeakMap<GeoJSON.FeatureCollection, SourceSpecification>();
/** The shared "roads" source; the same spec object lets the stage keep it (and its tiles) across screens. */
export function networkSource(net: Network) {
  if (!sources.has(net))
    sources.set(net, { type: "geojson", data: net, promoteId: "id", attribution: ATTRIBUTION });
  return sources.get(net)!;
}

const CLASS_NAMES: Record<string, string> = {
  motorway: "Dálnice",
  motorway_link: "Dálniční větev",
  trunk: "Silnice pro motorová vozidla",
  primary_link: "Spojovací větev",
  secondary_link: "Spojovací větev",
  tertiary_link: "Spojovací větev",
  primary: "Silnice I. třídy",
  secondary: "Silnice II. třídy",
  tertiary: "Místní komunikace",
  residential: "Obytná ulice",
  living_street: "Obytná zóna",
  service: "Účelová komunikace",
};
export const roadName = (r: Road) =>
  r.properties.name || CLASS_NAMES[r.properties.class] || "Silnice bez názvu";

const HEADINGS = [
  "sever",
  "severovýchod",
  "východ",
  "jihovýchod",
  "jih",
  "jihozápad",
  "západ",
  "severozápad",
];

/**
 * Sections (both directions of a road piece), named landmarks and search over the passenger network.
 * Texts never contain ids or coordinates (design dev notes): an end without a named neighbour falls back to
 * a compass direction.
 */
export function indexNetwork(network: Network) {
  const byId = new Map(
    network.features.filter((r) => r.properties.passenger).map((r) => [r.properties.id, r]),
  );
  const ends = (r: Road) => [r.geometry.coordinates[0], r.geometry.coordinates.at(-1)!];
  // SUMO ends stop short of the junction centre: nearby named endpoints serve as landmarks.
  const grid = new Map<string, { p: GeoJSON.Position; name: string }[]>();
  const cell = (v: number) => Math.floor(v * 2000);
  byId.forEach((r) => {
    const name = r.properties.name;
    if (!name) return;
    for (const p of ends(r)) {
      const key = cell(p[0]) + ":" + cell(p[1]);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key)!.push({ p, name });
    }
  });
  function landmark(p: GeoJSON.Position, own: string | null) {
    let nearest = "",
      best = 30 ** 2;
    for (let x = cell(p[0]) - 1; x <= cell(p[0]) + 1; x++) {
      for (let y = cell(p[1]) - 1; y <= cell(p[1]) + 1; y++) {
        for (const other of grid.get(x + ":" + y) ?? []) {
          if (other.name === own) continue;
          // Local metres per degree in Olomouc.
          const d = ((other.p[0] - p[0]) * 72200) ** 2 + ((other.p[1] - p[1]) * 111200) ** 2;
          if (d < best) {
            best = d;
            nearest = other.name;
          }
        }
      }
    }
    return nearest;
  }
  function heading(r: Road) {
    const [a, b] = ends(r);
    const bearing = Math.atan2((b[0] - a[0]) * 72200, (b[1] - a[1]) * 111200);
    return HEADINGS[(Math.round(bearing / (Math.PI / 4)) + 8) % 8];
  }
  /** "směr tř. Svobody" towards the named end, else "směr sever". */
  function direction(r: Road) {
    const [a, b] = ends(r);
    const towards = landmark(b, r.properties.name);
    // A landmark that is also at the start does not tell the two directions apart.
    return "směr " + (towards && towards !== landmark(a, r.properties.name) ? towards : heading(r));
  }
  /** "v úseku tř. Spojenců – tř. Svobody", or null when the ends have no named neighbours. */
  function extent(r: Road) {
    const [a, b] = ends(r),
      first = landmark(a, r.properties.name),
      last = landmark(b, r.properties.name);
    if (first && last && first !== last) return "v úseku " + first + " – " + last;
    if (first || last) return "u " + (first || last);
    return null;
  }
  /** Section id: the edge without '-' when both directions exist. */
  const sectionId = (id: string) => (id.startsWith("-") && byId.has(twin(id)) ? twin(id) : id);
  /** The directed edges of a section (one or two). */
  const section = (id: string) => [id, twin(id)].flatMap((edge) => byId.get(edge) ?? []);
  /** Streets by name for the search field (case- and diacritics-insensitive prefix of any word). */
  const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  function search(query: string, limit = 8) {
    const q = fold(query.trim());
    if (!q) return [];
    const seen = new Map<string, Road>();
    for (const r of byId.values()) {
      const name = r.properties.name;
      if (!name || seen.size >= limit * 6) continue;
      const sid = sectionId(r.properties.id);
      if (
        !seen.has(sid) &&
        fold(name)
          .split(/[\s.-]+/)
          .some((w) => w.startsWith(q))
      )
        seen.set(sid, r);
    }
    return [...seen.entries()]
      .slice(0, limit)
      .map(([section, road]) => ({ section, name: roadName(road), extent: extent(road) }));
  }
  return { byId, sectionId, section, direction, extent, heading, search };
}
export type NetworkIndex = ReturnType<typeof indexNetwork>;
