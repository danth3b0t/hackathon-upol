import type { ExpressionSpecification as Expr, GeoJSONSource, Map as MlMap } from "maplibre-gl";
import { along } from "../geometry";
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
  /** Readout text, e.g. "Objížďka 1 – Osobní vozidla · směr západ · přes tř. Svobody · +0,3 km · +1 min". */
  label: string;
  /** Map label of the highlighted route, e.g. "+0,3 km · +1 min". */
  summary?: string;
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
const int = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });
const signed = (n: number, f: Intl.NumberFormat) => (n < 0 ? "−" : "+") + f.format(Math.abs(n));

/** Panel order of the categories; a route's number is its category's position (1 osobní, 2 nákladní, 3 MHD). */
export const DETOUR_CATEGORIES: { id: DetourCategory; label: string }[] = [
  { id: "car", label: "Osobní vozidla" },
  { id: "truck", label: "Nákladní vozidla nad 3,5\u00A0t" },
  { id: "mhd", label: "Autobusy MHD" },
];

/**
 * Routes of one category ("category|leg" keys). The number is the category's position in DETOUR_CATEGORIES,
 * the same as the panel cards. Pass 'leg' to draw only the direction shown in the panel (cards show one leg).
 */
export function detourRoutes(
  result: DetourResultLike | null | undefined,
  category: DetourCategory,
  leg?: number,
): DetourRoute[] {
  const number = DETOUR_CATEGORIES.findIndex((c) => c.id === category) + 1;
  const name = DETOUR_CATEGORIES[number - 1]?.label ?? category;
  return (result?.legs ?? []).flatMap((l, i) => {
    if (leg != null && i !== leg) return [];
    const r = l.results[category];
    if (r?.status !== "ok" || !r.detour || r.detour.coords.length < 2) return [];
    const summary = [
      r.deltaKm != null ? signed(r.deltaKm, km) + "\u00A0km" : null,
      r.deltaMin != null ? signed(Math.round(r.deltaMin), int) + "\u00A0min" : null,
    ]
      .filter(Boolean)
      .join(" · ");
    const parts = ["Objížďka " + number + " – " + name];
    if (l.direction) parts.push("směr " + l.direction);
    if (r.detour.via?.length) parts.push("přes " + r.detour.via.join(", "));
    if (summary) parts.push(summary);
    return [
      {
        key: category + "|" + i,
        route: number,
        category,
        coords: r.detour.coords,
        label: parts.join(" · "),
        summary,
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
    // The highlighted route's distance and time as a dark label at its badge.
    map.setFilter("detour-label", ["==", ["get", "key"], next ?? ""]);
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
      {
        id: "detour-label",
        type: "symbol",
        source: "detour-badges",
        metadata: { slot: "top" },
        filter: ["==", ["get", "key"], ""],
        layout: {
          "text-field": ["get", "summary"],
          "text-font": ["Arimo"],
          "text-size": 14,
          "text-offset": [0, 1.6],
          "text-anchor": "top",
          "text-allow-overlap": true,
        },
        paint: {
          "text-color": TOKENS.white,
          "text-halo-color": TOKENS.detour,
          "text-halo-width": 1.5,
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
            properties: { key: r.key, route: r.route, summary: r.summary ?? "" },
            // Routes of several categories often coincide: spread their badges along the line by number.
            geometry: {
              type: "Point" as const,
              coordinates: along(r.coords, 0.25 + 0.25 * ((r.route - 1) % 3)),
            },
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
