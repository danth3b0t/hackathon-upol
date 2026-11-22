import type { GeoJSONSource } from "maplibre-gl";
import type { MapModule } from "../module";
import { TOKENS } from "../tokens";

/** One counter of geh.json (Podklady). */
export interface GehCounter {
  id: string;
  name: string;
  lon: number;
  lat: number;
  status: "scored" | "excluded" | string;
  reason: string | null;
  band: "lt5" | "5to10" | "ge10" | null;
  daytimeMedianGeh: number | null;
  daytimeMedianGehCar: number | null;
}

/** Colour-blind safe bands (Okabe–Ito blue / orange / vermilion); the number is always printed too. */
export const GEH_BANDS = [
  { band: "lt5", label: "GEH pod 5", color: "#0072B2" },
  { band: "5to10", label: "GEH 5–10", color: "#E69F00" },
  { band: "ge10", label: "GEH 10 a více", color: "#D55E00" },
] as const;
const EXCLUDED = "#9E9E9E";

export interface GehState {
  counters: GehCounter[];
  /** Car-adjusted headline figure (counts × car share) or the raw one. */
  adjust: "car" | "raw";
  onCounter?: (id: string) => void;
}

const fmt = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** Development counters coloured by their daytime median GEH, with the value as a number. */
export function gehModule(): MapModule<GehState> {
  let byId = new Map<string, GehCounter>();
  let adjust: GehState["adjust"] = "car";
  const value = (c: GehCounter) => (adjust === "car" ? c.daytimeMedianGehCar : c.daytimeMedianGeh);
  return {
    id: "geh",
    sources: { geh: { type: "geojson", data: { type: "FeatureCollection", features: [] } } },
    layers: [
      {
        id: "geh-circles",
        type: "circle",
        source: "geh",
        metadata: { slot: "top" },
        filter: ["==", ["get", "scored"], true],
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 9, 16, 13],
          "circle-color": ["get", "color"],
          "circle-stroke-color": TOKENS.white,
          "circle-stroke-width": 2,
        },
      },
      {
        id: "geh-excluded",
        type: "circle",
        source: "geh",
        metadata: { slot: "top" },
        minzoom: 13,
        filter: ["!=", ["get", "scored"], true],
        paint: {
          "circle-radius": 4,
          "circle-color": TOKENS.white,
          "circle-stroke-color": EXCLUDED,
          "circle-stroke-width": 1.5,
        },
      },
      {
        id: "geh-labels",
        type: "symbol",
        source: "geh",
        metadata: { slot: "top" },
        filter: ["==", ["get", "scored"], true],
        layout: {
          "text-field": ["get", "value"],
          "text-font": ["Arimo"],
          "text-size": 10,
          "text-allow-overlap": true,
        },
        paint: {
          "text-color": ["case", ["==", ["get", "band"], "5to10"], TOKENS.text, TOKENS.white],
        },
      },
    ],
    hitLayers: [
      { layer: "geh-circles", priority: 3, identify: (f) => ({ id: String(f.properties.id) }) },
      { layer: "geh-excluded", priority: 3, identify: (f) => ({ id: String(f.properties.id) }) },
    ],
    apply(map, s, prev) {
      if (s.counters === prev?.counters && s.adjust === prev?.adjust) return;
      adjust = s.adjust;
      byId = new Map(s.counters.map((c) => [c.id, c]));
      const features = s.counters.map((c) => {
        const v = value(c),
          scored = c.status === "scored" && v != null;
        return {
          type: "Feature" as const,
          geometry: { type: "Point" as const, coordinates: [c.lon, c.lat] },
          properties: {
            id: c.id,
            scored,
            band: c.band,
            value: scored ? String(Math.round(v)) : "",
            color: GEH_BANDS.find((b) => b.band === c.band)?.color ?? EXCLUDED,
          },
        };
      });
      void (map.getSource("geh") as GeoJSONSource).setData({ type: "FeatureCollection", features });
    },
    describe(pick) {
      const c = byId.get(pick.id);
      if (!c) return null;
      const v = value(c);
      const text =
        c.status === "scored" && v != null
          ? c.name +
            ". Medián GEH 6–20 h: " +
            fmt.format(v) +
            " (" +
            (GEH_BANDS.find((b) => b.band === c.band)?.label ?? "") +
            ")"
          : c.name + ". Nehodnoceno" + (c.reason ? ": " + c.reason : "");
      return { text, card: { kind: "geh", counter: c, value: v } };
    },
    click: (pick, s) => {
      if (pick) s.onCounter?.(pick.id);
    },
  };
}
