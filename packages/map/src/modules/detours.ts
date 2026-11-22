import type { ExpressionSpecification as Expr, GeoJSONSource, Map as MlMap } from "maplibre-gl";
import { midpoint } from "../geometry";
import { arrow, circle } from "../images";
import type { MapModule } from "../module";
import { TOKENS } from "../tokens";

export type DetourCategory = "car" | "truck" | "mhd";

/** One drawn detour: a leg's route for one vehicle category. */
export interface DetourRoute {
  /** Stable key, unique among the drawn routes (detourRoutes uses "category|leg"). */
  key: string;
  /** Number on the badge and in the panel. */
  route: number;
  category: DetourCategory;
  coords: [number, number][];
  /** Readout text, e.g. "Objížďka 1 · směr západ · přes tř. Svobody, Vančurova · +0,3 km". */
  label: string;
}

/** Subset of the /api/detours result (detour-requirements.md §4) the map draws. */
export interface DetourResultLike {
  legs: {
    road?: string;
    direction?: string;
    results: Partial<
      Record<
        DetourCategory,
        {
          status: string;
          detour?: { km: number; min: number; via?: string[]; coords: [number, number][] };
          deltaKm?: number;
          deltaMin?: number;
        }
      >
    >;
  }[];
}

const km = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** The routes of one category, numbered by leg (1-based), so a leg keeps its number across categories. */
export function detourRoutes(
  result: DetourResultLike | null | undefined,
  category: DetourCategory,
): DetourRoute[] {
  return (result?.legs ?? []).flatMap((leg, i) => {
    const r = leg.results[category];
    if (r?.status !== "ok" || !r.detour || r.detour.coords.length < 2) return [];
    const parts = ["Objížďka " + (i + 1)];
    if (leg.direction) parts.push("směr " + leg.direction);
    if (r.detour.via?.length) parts.push("přes " + r.detour.via.join(", "));
    if (r.deltaKm != null)
      parts.push((r.deltaKm >= 0 ? "+" : "−") + km.format(Math.abs(r.deltaKm)) + "\u00A0km");
    return [
      {
        key: category + "|" + i,
        route: i + 1,
        category,
        coords: r.detour.coords,
        label: parts.join(" · "),
      },
    ];
  });
}

export interface DetoursState {
  routes: DetourRoute[];
  /** Route highlighted from the panel (key), or null. */
  highlight?: string | null;
  /** Map hover over a route (key) or null, to highlight the panel row. */
  onHover?: (key: string | null) => void;
}

const hover: Expr = ["boolean", ["feature-state", "hover"], false];
/** Zoom must be the top-level input; the hover case goes into the stops. */
const zoomed = (normal: number, hovered: number): Expr => [
  "interpolate",
  ["linear"],
  ["zoom"],
  12,
  ["case", hover, hovered * 0.7, normal * 0.7],
  16,
  ["case", hover, hovered * 1.3, normal * 1.3],
];

/** Numbered detour routes with direction arrows and circle badges (layer 6), hover-highlighted with the panel. */
export function detoursModule(): MapModule<DetoursState> {
  const empty: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
  let mapHover: string | null = null,
    panelHover: string | null = null,
    shown: string | null = null;
  let labels = new Map<string, string>();
  const show = (map: MlMap) => {
    const next = mapHover ?? panelHover;
    if (next === shown) return;
    if (shown && map.getSource("detours"))
      map.setFeatureState({ source: "detours", id: shown }, { hover: false });
    if (next) map.setFeatureState({ source: "detours", id: next }, { hover: true });
    shown = next;
  };
  return {
    id: "detours",
    sources: {
      detours: { type: "geojson", data: empty, promoteId: "key" },
      "detour-badges": { type: "geojson", data: empty, promoteId: "key" },
    },
    layers: [
      {
        id: "detours-casing",
        type: "line",
        source: "detours",
        metadata: { slot: "detours" },
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": TOKENS.white, "line-width": zoomed(7, 10) },
      },
      {
        id: "detours",
        type: "line",
        source: "detours",
        metadata: { slot: "detours" },
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": TOKENS.detour, "line-width": zoomed(4, 6) },
      },
      {
        id: "detours-arrows",
        type: "symbol",
        source: "detours",
        metadata: { slot: "detours" },
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 80,
          "icon-image": "arrow",
          "icon-size": 0.7,
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
        paint: { "icon-color": TOKENS.white },
      },
      {
        id: "detours-hit",
        type: "line",
        source: "detours",
        paint: { "line-width": 14, "line-opacity": 0 },
      },
      {
        id: "detour-badges",
        type: "symbol",
        source: "detour-badges",
        metadata: { slot: "top" },
        layout: {
          "icon-image": "circle",
          "icon-size": 1.1,
          "text-field": ["to-string", ["get", "route"]],
          "text-font": ["Arimo"],
          "text-size": 13,
          "icon-allow-overlap": true,
          "text-allow-overlap": true,
          "symbol-sort-key": ["get", "route"],
        },
        paint: {
          "icon-color": TOKENS.detour,
          "icon-halo-color": TOKENS.white,
          "icon-halo-width": 2,
          "text-color": TOKENS.white,
        },
      },
    ],
    hitLayers: [
      { layer: "detours-hit", priority: 2, identify: (f) => ({ id: String(f.properties.key) }) },
    ],
    mount(map) {
      arrow(map);
      circle(map);
      mapHover = panelHover = shown = null;
      return () => {
        mapHover = panelHover = shown = null;
      };
    },
    apply(map, s, prev) {
      if (s.routes !== prev?.routes) {
        labels = new Map(s.routes.map((r) => [r.key, r.label]));
        map.removeFeatureState({ source: "detours" });
        shown = null;
        const line = (r: DetourRoute) => ({
          type: "Feature" as const,
          properties: { key: r.key, route: r.route },
          geometry: { type: "LineString" as const, coordinates: r.coords },
        });
        void (map.getSource("detours") as GeoJSONSource).setData({
          type: "FeatureCollection",
          features: s.routes.map(line),
        });
        void (map.getSource("detour-badges") as GeoJSONSource).setData({
          type: "FeatureCollection",
          features: s.routes.map((r) => ({
            type: "Feature" as const,
            properties: { key: r.key, route: r.route },
            geometry: { type: "Point" as const, coordinates: midpoint(r.coords) },
          })),
        });
      }
      panelHover = s.highlight ?? null;
      show(map);
    },
    hover(map, pick, s) {
      const key = pick?.id ?? null;
      if (key === mapHover) return;
      mapHover = key;
      show(map);
      s.onHover?.(key);
    },
    describe: (pick) => {
      const label = labels.get(pick.id);
      return label ? { text: label, card: { kind: "detour", key: pick.id, label } } : null;
    },
  };
}
