import type {
  ExpressionSpecification as Expr,
  FilterSpecification,
  GeoJSONSource,
  Map as MlMap,
} from "maplibre-gl";
import type { MapModule } from "../module";
import {
  MINOR_CLASSES,
  type Network,
  type NetworkIndex,
  type Road,
  networkSource,
  roadName,
} from "../network";
import type { EdgeReading } from "../readings";
import {
  CHANGE_STEPS,
  CONGESTION_LABELS,
  CONGESTION_STEPS,
  TOKENS,
  VOLUME_STEPS,
  congestionClass,
} from "../tokens";

export type TrafficMode = "traffic" | "change";

export interface TrafficState {
  /** Readings of the shown hour (hourReadings). A new Map switches the hour via feature-state. */
  readings: Map<string, EdgeReading>;
  mode: TrafficMode;
  /** Selected sections (ids from index.sectionId); only affects the card hint. */
  selected?: ReadonlySet<string>;
  /** Click on a road: the section id (both directions). Omit to make roads not clickable. */
  onSection?: (section: string) => void;
  /** Section highlighted from the panel (search preview, list hover). */
  focus?: string | null;
  /**
   * Sections a click on 'section' selects, for the hover/focus highlight (e.g. its sectionChain mapped to section
   * ids), so the highlight previews the click. Default: the section alone.
   */
  expand?: (section: string) => string[];
  /** Dims the lines (e.g. under detours, design D-15). */
  muted?: boolean;
  /** Hides the lines and their hover/click (Objížďky view: routes only). The roads source stays loaded. */
  hidden?: boolean;
}

/** One direction row of the segment card. */
export interface CardDirection {
  /** "směr tř. Svobody" or "oba směry" (one-way). */
  label: string;
  /** "640 voz/h · 31 km/h · zhuštěný" or "▲ +210 voz/h oproti stavu bez uzavírky". */
  value: string;
  /** Colour of the swatch (the line's colour). */
  color: string;
}
export interface SegmentCard {
  kind: "segment";
  section: string;
  street: string;
  extent: string | null;
  directions: CardDirection[];
  selected: boolean;
  /** "Kliknutím přidáte úsek do výběru" / "Kliknutím odeberete úsek z výběru", null when not clickable. */
  hint: string | null;
}

const flow: Expr = ["coalesce", ["feature-state", "flow"], 0];
const ratio: Expr = ["coalesce", ["feature-state", "ratio"], 0];
const change: Expr = ["coalesce", ["feature-state", "change"], 0];
const [v1, v2, v3] = VOLUME_STEPS;
const [c1, c2, c3] = CONGESTION_STEPS;
const [mild, strong] = CHANGE_STEPS;

const trafficColor: Expr = [
  "case",
  ["<=", flow, 0],
  TOKENS.impactZero,
  ["<=", ratio, 0],
  TOKENS.impactZero,
  [
    "step",
    ratio,
    TOKENS.traffic[0],
    c1,
    TOKENS.traffic[1],
    c2,
    TOKENS.traffic[2],
    c3,
    TOKENS.traffic[3],
  ],
];
const changeColor: Expr = [
  "step",
  change,
  TOKENS.impactLessStrong,
  -strong + 1e-6,
  TOKENS.impactLessMild,
  -mild + 1e-6,
  TOKENS.impactZero,
  mild,
  TOKENS.impactMoreMild,
  strong,
  TOKENS.impactMoreStrong,
];
/** Base width (px at z≈14) by volume class; in change mode "beze změny" is a hairline. */
const baseWidth = (mode: TrafficMode): Expr => {
  const volume: Expr = ["step", flow, 1.5, v1, 2.5, v2, 4, v3, 6];
  return mode === "traffic" ? volume : ["case", ["<", ["abs", change], mild], 0.75, volume];
};
const zoomed = (f: (w: Expr) => Expr | number, mode: TrafficMode): Expr => [
  "interpolate",
  ["linear"],
  ["zoom"],
  12,
  f(["*", 0.6, baseWidth(mode)]),
  16,
  f(["*", 1.8, baseWidth(mode)]),
];
const width = (mode: TrafficMode) => zoomed((w) => w, mode);
/** Two-way roads: each direction drawn right of its travel direction, side by side. */
const offset = (mode: TrafficMode) =>
  zoomed((w) => ["case", ["get", "twoWay"], ["+", ["/", w, 2], 0.25], 0], mode);

const car: FilterSpecification = ["==", ["get", "passenger"], true];
const major: FilterSpecification = [
  "all",
  car,
  ["!", ["in", ["get", "class"], ["literal", MINOR_CLASSES]]],
];
const minor: FilterSpecification = [
  "all",
  car,
  ["in", ["get", "class"], ["literal", MINOR_CLASSES]],
];
const MINOR_ZOOM = 13.5;
const collection = (features: Road[]): GeoJSON.FeatureCollection => ({
  type: "FeatureCollection",
  features,
});

const fmt = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });
const NBSP = "\u00A0";
/** Czech integer with a true minus sign. */
export const fmtInt = (n: number) => fmt.format(Math.round(n)).replace("-", "−");

export function readingText(r: EdgeReading | undefined, mode: TrafficMode) {
  if (!r) return "bez modelových dat";
  if (mode === "change") {
    if (Math.abs(r.change) < mild) return "beze změny oproti stavu bez uzavírky";
    return (
      (r.change > 0 ? "▲ +" : "▼ ") + fmtInt(r.change) + NBSP + "voz/h oproti stavu bez uzavírky"
    );
  }
  if (r.flow <= 0) return "bez provozu";
  const parts = [fmtInt(r.flow) + NBSP + "voz/h"];
  if (r.speed != null) parts.push(fmtInt(r.speed) + NBSP + "km/h");
  if (r.ratio != null && r.ratio > 0) parts.push(CONGESTION_LABELS[congestionClass(r.ratio)]);
  return parts.join(" · ");
}

export function readingColor(r: EdgeReading | undefined, mode: TrafficMode): string {
  if (!r) return TOKENS.impactZero;
  if (mode === "change") {
    const c = r.change;
    return c >= strong
      ? TOKENS.impactMoreStrong
      : c >= mild
        ? TOKENS.impactMoreMild
        : c > -mild
          ? TOKENS.impactZero
          : c > -strong
            ? TOKENS.impactLessMild
            : TOKENS.impactLessStrong;
  }
  if (r.flow <= 0 || !r.ratio) return TOKENS.impactZero;
  return TOKENS.traffic[congestionClass(r.ratio)];
}

/**
 * Hourly flows and congestion on the passenger network (or the change against the run without the closure).
 * Hours switch through feature-state on the shared roads source, only for edges whose values changed; the mode
 * switches paint properties. Hover/focus highlight is a small separate source.
 */
export function trafficModule(network: Network, index: NetworkIndex): MapModule<TrafficState> {
  let highlighted = "";
  const highlight = (
    map: MlMap,
    section: string | null | undefined,
    expand?: (section: string) => string[],
  ) => {
    const sections = section ? (expand?.(section) ?? [section]) : [];
    const key = sections.join(",");
    if (key === highlighted) return;
    highlighted = key;
    void (map.getSource("road-focus") as GeoJSONSource | undefined)?.setData(
      collection(sections.flatMap((s) => index.section(s))),
    );
  };
  const lineLayer = (id: string, filter: FilterSpecification, minzoom?: number) => ({
    id,
    type: "line" as const,
    source: "roads",
    filter,
    ...(minzoom ? { minzoom } : {}),
    metadata: { slot: "traffic" },
    layout: { "line-cap": "butt" as const, "line-join": "round" as const },
    paint: {
      "line-color": trafficColor,
      "line-width": width("traffic"),
      "line-offset": offset("traffic"),
    },
  });
  const hitLayer = (id: string, filter: FilterSpecification, minzoom?: number) => ({
    id,
    type: "line" as const,
    source: "roads",
    filter,
    ...(minzoom ? { minzoom } : {}),
    paint: { "line-width": 12, "line-opacity": 0 },
  });
  const identify = (f: { properties: Record<string, unknown> }) => {
    const id = f.properties.id as string;
    return index.byId.has(id) ? { id, group: index.sectionId(id) } : null;
  };
  const geometry = (id: string) => index.byId.get(id)?.geometry;
  return {
    id: "traffic",
    sources: {
      roads: networkSource(network),
      "road-focus": { type: "geojson", data: collection([]) },
    },
    layers: [
      {
        id: "road-focus",
        type: "line",
        source: "road-focus",
        metadata: { slot: "traffic" },
        layout: { "line-join": "round" },
        paint: {
          "line-color": TOKENS.text,
          "line-opacity": 0.18,
          "line-width": ["interpolate", ["linear"], ["zoom"], 12, 10, 16, 22],
        },
      },
      lineLayer("traffic-minor", minor, MINOR_ZOOM),
      lineLayer("traffic", major),
      hitLayer("traffic-hit-minor", minor, MINOR_ZOOM),
      hitLayer("traffic-hit", major),
    ],
    hitLayers: [
      { layer: "traffic-hit", priority: 0, identify, geometry },
      { layer: "traffic-hit-minor", priority: 0, identify, geometry },
    ],
    mount: () => {
      highlighted = "";
    },
    apply(map, s, prev) {
      if (s.readings !== prev?.readings) {
        const old = prev?.readings;
        s.readings.forEach((r, id) => {
          const o = old?.get(id);
          if (!o || o.flow !== r.flow || o.ratio !== r.ratio || o.change !== r.change) {
            map.setFeatureState(
              { source: "roads", id },
              { flow: r.flow, ratio: r.ratio ?? 0, change: r.change },
            );
          }
        });
        // Edges missing from the new hour fall back to "no data".
        old?.forEach((_, id) => {
          if (!s.readings.has(id)) map.removeFeatureState({ source: "roads", id });
        });
      }
      if (s.hidden !== prev?.hidden) {
        for (const layer of [
          "traffic",
          "traffic-minor",
          "traffic-hit",
          "traffic-hit-minor",
          "road-focus",
        ])
          map.setLayoutProperty(layer, "visibility", s.hidden ? "none" : "visible");
      }
      if (s.mode !== prev?.mode || s.muted !== prev?.muted) {
        for (const layer of ["traffic", "traffic-minor"]) {
          map.setPaintProperty(
            layer,
            "line-color",
            s.mode === "traffic" ? trafficColor : changeColor,
          );
          map.setPaintProperty(layer, "line-width", width(s.mode));
          map.setPaintProperty(layer, "line-offset", offset(s.mode));
          map.setPaintProperty(layer, "line-opacity", s.muted ? 0.35 : 1);
        }
      }
      if (s.focus !== prev?.focus || s.expand !== prev?.expand) highlight(map, s.focus, s.expand);
    },
    hover: (map, pick, s) => highlight(map, pick ? pick.group : s.focus, s.expand),
    describe(pick, s) {
      const edges = index.section(pick.group);
      const road = edges[0];
      if (!road) return null;
      const directions: CardDirection[] = edges.map((r) => {
        const reading = s.readings.get(r.properties.id);
        return {
          label: edges.length === 2 ? index.direction(r) : "jednosměrná · " + index.direction(r),
          value: readingText(reading, s.mode),
          color: readingColor(reading, s.mode),
        };
      });
      const selected = s.selected?.has(pick.group) ?? false;
      const hint = !s.onSection
        ? null
        : selected
          ? "Kliknutím odeberete úsek z výběru"
          : "Kliknutím přidáte úsek do výběru";
      const card: SegmentCard = {
        kind: "segment",
        section: pick.group,
        street: roadName(road),
        extent: index.extent(road),
        directions,
        selected,
        hint,
      };
      const text = [
        card.street,
        card.extent,
        ...directions.map((d) => d.label + ": " + d.value),
        hint,
      ]
        .filter(Boolean)
        .join(". ");
      return { text, card };
    },
    click: (pick, s) => {
      if (pick && s.onSection) s.onSection(pick.group);
    },
  };
}
