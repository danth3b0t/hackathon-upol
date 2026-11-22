import type { ExpressionSpecification as Expr, GeoJSONSource } from "maplibre-gl";
import { circle } from "../images";
import { fitMap } from "../stage";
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
const bandOf = (v: number) => (v < 5 ? "lt5" : v < 10 ? "5to10" : "ge10");
const colorOf = (band: string | null) => GEH_BANDS.find((b) => b.band === band)?.color ?? EXCLUDED;

/** Counters closer than this (metres, single linkage) form one site, e.g. the approaches of one junction. */
const SITE_METRES = 80;
/** From this zoom a site's counters are drawn individually, arranged in a ring around the site. */
export const GEH_EXPAND_ZOOM = 15;
/** Ring radius: at least 15 px, more for big sites so markers (≈18 px) don't touch. */
const ringPx = (n: number) => (n > 1 ? Math.max(15, (n * 21) / (2 * Math.PI)) : 0);
const ICON_SIZE = 0.95;
const TEXT_SIZE = 10;

export interface GehState {
  counters: GehCounter[];
  /** Car-adjusted headline figure (counts × car share) or the raw one. */
  adjust: "car" | "raw";
  onCounter?: (id: string) => void;
}

const fmt = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** Groups co-located counters into sites. */
export function gehSites(counters: GehCounter[]) {
  const parent = counters.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < counters.length; i++) {
    for (let j = i + 1; j < counters.length; j++) {
      const a = counters[i],
        b = counters[j];
      if (Math.hypot((a.lon - b.lon) * 72200, (a.lat - b.lat) * 111200) < SITE_METRES)
        parent[find(j)] = find(i);
    }
  }
  const sites = new Map<number, GehCounter[]>();
  counters.forEach((c, i) => {
    const root = find(i);
    if (!sites.has(root)) sites.set(root, []);
    sites.get(root)!.push(c);
  });
  return [...sites.values()];
}

/**
 * Development counters coloured by their daytime median GEH, with the value printed. Below z15 one marker per
 * site shows its worst counter and how many it stands for; from z15 the site's counters sit in a ring.
 */
export function gehModule(): MapModule<GehState> {
  let counters = new Map<string, GehCounter>();
  let sites = new Map<string, GehCounter[]>();
  let adjust: GehState["adjust"] = "car";
  const value = (c: GehCounter) =>
    c.status !== "scored" ? null : adjust === "car" ? c.daytimeMedianGehCar : c.daytimeMedianGeh;
  const marker = (filter: Expr, minzoom?: number, maxzoom?: number) => ({
    type: "symbol" as const,
    metadata: { slot: "top" },
    filter,
    ...(minzoom ? { minzoom } : {}),
    ...(maxzoom ? { maxzoom } : {}),
    layout: {
      "icon-image": "circle",
      "icon-size": ICON_SIZE,
      "icon-offset": ["get", "iconOffset"] as Expr,
      "text-field": ["get", "label"] as Expr,
      "text-font": ["Arimo"],
      "text-size": TEXT_SIZE,
      "text-offset": ["get", "textOffset"] as Expr,
      "icon-allow-overlap": true,
      "text-allow-overlap": true,
      "symbol-sort-key": ["get", "rank"] as Expr,
    },
    paint: {
      "icon-color": ["get", "color"] as Expr,
      "icon-halo-color": TOKENS.white,
      "icon-halo-width": 1.5,
      "text-color": ["case", ["==", ["get", "band"], "5to10"], TOKENS.text, TOKENS.white] as Expr,
    },
  });
  return {
    id: "geh",
    sources: { geh: { type: "geojson", data: { type: "FeatureCollection", features: [] } } },
    layers: [
      {
        id: "geh-sites",
        source: "geh",
        ...marker(
          ["all", ["==", ["get", "kind"], "site"], ["!=", ["get", "band"], null]],
          undefined,
          GEH_EXPAND_ZOOM,
        ),
      },
      {
        id: "geh-counters",
        source: "geh",
        ...marker(["==", ["get", "kind"], "counter"], GEH_EXPAND_ZOOM),
      },
    ],
    hitLayers: [
      { layer: "geh-sites", priority: 3, identify: (f) => ({ id: String(f.properties.id) }) },
      { layer: "geh-counters", priority: 3, identify: (f) => ({ id: String(f.properties.id) }) },
    ],
    mount(map) {
      circle(map);
    },
    apply(map, s, prev) {
      if (s.counters === prev?.counters && s.adjust === prev?.adjust) return;
      adjust = s.adjust;
      counters = new Map(s.counters.map((c) => [c.id, c]));
      sites = new Map();
      const features: GeoJSON.Feature[] = [];
      const point = (lon: number, lat: number) => ({
        type: "Point" as const,
        coordinates: [lon, lat],
      });
      gehSites(s.counters).forEach((members, i) => {
        const id = "site:" + i;
        sites.set(id, members);
        const lon = members.reduce((t, c) => t + c.lon, 0) / members.length;
        const lat = members.reduce((t, c) => t + c.lat, 0) / members.length;
        const values = members.map(value).filter((v): v is number => v != null);
        const worst = values.length ? Math.max(...values) : null;
        features.push({
          type: "Feature",
          geometry: point(lon, lat),
          properties: {
            kind: "site",
            id,
            band: worst == null ? null : bandOf(worst),
            color: worst == null ? EXCLUDED : colorOf(bandOf(worst)),
            label: worst == null ? "" : String(Math.round(worst)) + (members.length > 1 ? "+" : ""),
            rank: worst ?? -1,
            iconOffset: [0, 0],
            textOffset: [0, 0],
          },
        });
        members.forEach((c, k) => {
          const v = value(c),
            n = members.length;
          const angle = (2 * Math.PI * k) / n - Math.PI / 2,
            r = ringPx(n);
          const dx = r * Math.cos(angle),
            dy = r * Math.sin(angle);
          features.push({
            type: "Feature",
            geometry: point(lon, lat),
            properties: {
              kind: "counter",
              id: c.id,
              band: v == null ? null : bandOf(v),
              color: v == null ? EXCLUDED : colorOf(bandOf(v)),
              label: v == null ? "–" : String(Math.round(v)),
              rank: v ?? -1,
              iconOffset: [dx / ICON_SIZE, dy / ICON_SIZE],
              textOffset: [dx / TEXT_SIZE, dy / TEXT_SIZE],
            },
          });
        });
      });
      void (map.getSource("geh") as GeoJSONSource).setData({ type: "FeatureCollection", features });
    },
    describe(pick) {
      const one = (c: GehCounter) => {
        const v = value(c);
        return v != null
          ? c.name +
              ": medián GEH 6–20 h " +
              fmt.format(v) +
              " (" +
              (GEH_BANDS.find((b) => b.band === bandOf(v))?.label ?? "") +
              ")"
          : c.name + ": nehodnoceno" + (c.reason ? " – " + c.reason : "");
      };
      const members = sites.get(pick.id);
      if (members) {
        const text =
          members.length === 1
            ? one(members[0])
            : members.length +
              " sčítače na jednom místě (přibližte pro jednotlivé). " +
              members.map(one).join(". ");
        return { text, card: { kind: "geh-site", counters: members } };
      }
      const c = counters.get(pick.id);
      return c ? { text: one(c), card: { kind: "geh", counter: c, value: value(c) } } : null;
    },
    click: (pick, s) => {
      if (!pick) return;
      const members = sites.get(pick.id);
      if (counters.has(pick.id)) s.onCounter?.(pick.id);
      else if (members?.length === 1) s.onCounter?.(members[0].id);
      // A site of several counters opens at the zoom where they are drawn apart.
      else if (members)
        fitMap(
          members.map((c) => [c.lon, c.lat]),
          GEH_EXPAND_ZOOM + 1,
        );
    },
  };
}
