import type { ReactNode } from "react";
import type {
  LayerSpecification,
  Map as MlMap,
  MapGeoJSONFeature,
  Point,
  SourceSpecification,
} from "maplibre-gl";

import type { LayerSlot } from "./basemap";

/** Where a layer sits in the design's order; per layer via metadata: { slot } (default 'top'). */
export type Slot = LayerSlot;

/** One feature under the pointer, resolved to a stable identity. */
export interface Pick {
  module: string;
  layer: string;
  id: string;
  group: string;
  feature: MapGeoJSONFeature;
}

export interface HitLayer {
  layer: string;
  /** A higher priority wins regardless of distance; equal priorities compare screen distance, then group, then id. */
  priority: number;
  /** Stable identity of a rendered feature, or null to ignore it. 'group' is what a click acts on (default: id). */
  identify?: (f: MapGeoJSONFeature) => { id: string; group?: string } | null;
  /** Untiled geometry for an id; tile-clipped rendered geometry otherwise. */
  geometry?: (id: string) => GeoJSON.Geometry | undefined;
}

/**
 * A self-contained map layer group. The stage adds its sources and layers when the module appears,
 * calls apply() whenever its state object changes, and removes its layers when it goes. Update through
 * feature-state, filters, paint properties or small overlay sources; never re-send a large source per hour.
 */
export interface MapModule<S> {
  id: string;
  /** A source id is shared across modules and screens while its spec object is the same (===). */
  sources?: Record<string, SourceSpecification>;
  layers?: LayerSpecification[];
  hitLayers?: HitLayer[];
  /** Legend and other overlay elements drawn over the map. */
  legend?: (state: S) => ReactNode;
  /** Imperative extras (HTML markers, deck.gl) that live while the module is mounted; return their cleanup. */
  mount?: (map: MlMap, state: S) => (() => void) | void;
  apply?: (map: MlMap, state: S, prev: S | undefined) => void;
  /** Called once the basemap source ('basemap', Protomaps schema) exists, for layers that draw from it. */
  basemap?: (map: MlMap, state: S) => void;
  /** Card data and text alternative for a picked feature (never ids or coordinates); null shows nothing. */
  describe?: (pick: Pick, state: S) => Described | null;
  hover?: (map: MlMap, pick: Pick | null, state: S) => void;
  /** pick is null when the click hit none of this module's features. */
  click?: (pick: Pick | null, state: S) => void;
}

/** What the map says about a feature: 'text' for the aria readout, 'card' for the app's card component. */
export interface Described<C = unknown> {
  text: string;
  card?: C;
}

export interface Entry<S = unknown> {
  module: MapModule<S>;
  state: S;
}
/** Typed pairing of a module with its current state for MapStage. */
export const entry = <S>(module: MapModule<S>, state: S): Entry => ({ module, state }) as Entry;

function squaredDistance(map: MlMap, at: Point, geometry: GeoJSON.Geometry): number {
  const lines: GeoJSON.Position[][] =
    geometry.type === "Point"
      ? [[geometry.coordinates]]
      : geometry.type === "MultiPoint" || geometry.type === "LineString"
        ? [geometry.coordinates]
        : geometry.type === "MultiLineString" || geometry.type === "Polygon"
          ? geometry.coordinates
          : geometry.type === "MultiPolygon"
            ? geometry.coordinates.flat()
            : [];
  let minSq = Infinity;
  for (const coords of lines) {
    let a = map.project([coords[0][0], coords[0][1]]);
    if (coords.length === 1) minSq = Math.min(minSq, (at.x - a.x) ** 2 + (at.y - a.y) ** 2);
    for (let i = 1; i < coords.length; i++) {
      const b = map.project([coords[i][0], coords[i][1]]);
      const dx = b.x - a.x,
        dy = b.y - a.y,
        px = at.x - a.x,
        py = at.y - a.y;
      const lengthSq = dx * dx + dy * dy;
      const t = lengthSq ? Math.max(0, Math.min(1, (dx * px + dy * py) / lengthSq)) : 0;
      minSq = Math.min(minSq, (px - t * dx) ** 2 + (py - t * dy) ** 2);
      a = b;
    }
  }
  return minSq;
}

/**
 * The feature a hover or click means. MapLibre supplies the candidates within each hit layer's drawn width;
 * rendering order is not a distance, so candidates are ranked by priority, then by their distance to the
 * pointer in screen pixels, then by stable ids. Hover and click call this with the same input and agree.
 */
export function pickAt(
  map: MlMap,
  at: Point,
  features: MapGeoJSONFeature[],
  hits: Map<string, HitLayer & { module: string }>,
) {
  let best: (Pick & { priority: number; distance: number }) | undefined;
  const seen = new Set<string>();
  for (const f of features) {
    const hit = hits.get(f.layer.id);
    if (!hit) continue;
    const identity = hit.identify ? hit.identify(f) : { id: String(f.id ?? f.properties.id) };
    if (!identity || seen.has(hit.layer + "\n" + identity.id)) continue;
    seen.add(hit.layer + "\n" + identity.id);
    const { id } = identity,
      group = identity.group ?? id;
    // Ignore floating-point noise when the same line is traversed in reverse.
    const distance = Math.round(squaredDistance(map, at, hit.geometry?.(id) ?? f.geometry) * 1e8);
    if (
      !best ||
      hit.priority > best.priority ||
      (hit.priority === best.priority &&
        (distance < best.distance ||
          (distance === best.distance &&
            (group < best.group || (group === best.group && id < best.id)))))
    ) {
      best = {
        module: hit.module,
        layer: hit.layer,
        id,
        group,
        feature: f,
        priority: hit.priority,
        distance,
      };
    }
  }
  return best;
}
