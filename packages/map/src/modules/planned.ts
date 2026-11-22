import type { GeoJSONSource } from "maplibre-gl";
import { lineLength, midpoint } from "../geometry";
import { chip, hatch } from "../images";
import type { MapModule } from "../module";
import type { NetworkIndex } from "../network";
import { TOKENS } from "../tokens";

export interface PlannedClosure<C = unknown> {
  id: string;
  /** Sections (index.sectionId) the closure covers. */
  sections: string[];
  /** Inclusive ISO dates (YYYY-MM-DD). */
  from: string;
  to: string;
  /** Date chip text, e.g. "3. 5. – 28. 5.". */
  chip: string;
  /** Accessible name / card title, e.g. "Rekonstrukce vodovodu – Tylova". */
  title: string;
  /** Extra text for the readout, e.g. "Schváleno · 3. 5. – 28. 5. 2027 · denně 7:00–18:00". */
  detail?: string;
  /** App data passed through to the card (status, applicant…). */
  card?: C;
}

export interface PlannedState {
  closures: PlannedClosure[];
  /** Selected ISO date: only closures in force that day are drawn. null draws all. */
  date: string | null;
  /** Click on a planned closure. */
  onClosure?: (id: string) => void;
}

export interface PlannedCard<C = unknown> {
  kind: "planned";
  id: string;
  title: string;
  data?: C;
}

/** Planned (approved) closures in force on the chosen date: hatched lines with a date chip (layer 4). */
export function plannedModule(index: NetworkIndex): MapModule<PlannedState> {
  const empty: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
  let byId = new Map<string, PlannedClosure>();
  return {
    id: "planned",
    sources: {
      planned: { type: "geojson", data: empty, promoteId: "key" },
      "planned-chips": { type: "geojson", data: empty },
    },
    layers: [
      {
        id: "planned-casing",
        type: "line",
        source: "planned",
        metadata: { slot: "planned" },
        paint: {
          "line-color": TOKENS.closurePlanned,
          "line-width": ["interpolate", ["linear"], ["zoom"], 12, 6, 16, 12],
        },
      },
      {
        id: "planned",
        type: "line",
        source: "planned",
        metadata: { slot: "planned" },
        paint: {
          "line-pattern": "hatch",
          "line-width": ["interpolate", ["linear"], ["zoom"], 12, 4, 16, 9],
        },
      },
      {
        id: "planned-hit",
        type: "line",
        source: "planned",
        paint: { "line-width": 14, "line-opacity": 0 },
      },
      {
        id: "planned-chips",
        type: "symbol",
        source: "planned-chips",
        minzoom: 13,
        metadata: { slot: "top" },
        layout: {
          "text-field": ["get", "chip"],
          "text-font": ["Arimo"],
          "text-size": 12,
          "icon-image": "chip",
          "icon-text-fit": "both",
          "icon-text-fit-padding": [3, 6, 3, 6],
          "text-offset": [0, -1.8],
          "icon-allow-overlap": false,
          "text-optional": false,
        },
        paint: { "text-color": TOKENS.text },
      },
    ],
    hitLayers: [
      {
        layer: "planned-hit",
        priority: 1,
        identify: (f) => ({ id: String(f.properties.closure) }),
      },
    ],
    mount(map) {
      hatch(map);
      chip(map);
    },
    apply(map, s, prev) {
      if (s.closures === prev?.closures && s.date === prev?.date) return;
      byId = new Map(s.closures.map((c) => [c.id, c]));
      const active = s.closures.filter(
        (c) => s.date == null || (c.from <= s.date && s.date <= c.to),
      );
      const lines = active.flatMap((c) =>
        c.sections.flatMap((sec) =>
          index
            .section(sec)
            .slice(0, 1)
            .map((r) => ({
              type: "Feature" as const,
              geometry: r.geometry,
              properties: { key: c.id + "|" + sec, closure: c.id },
            })),
        ),
      );
      const chips = active.flatMap((c) => {
        const longest = lines
          .filter((l) => l.properties.closure === c.id)
          .sort(
            (a, b) => lineLength(b.geometry.coordinates) - lineLength(a.geometry.coordinates),
          )[0];
        return longest
          ? [
              {
                type: "Feature" as const,
                properties: { chip: c.chip },
                geometry: {
                  type: "Point" as const,
                  coordinates: midpoint(longest.geometry.coordinates),
                },
              },
            ]
          : [];
      });
      void (map.getSource("planned") as GeoJSONSource).setData({
        type: "FeatureCollection",
        features: lines,
      });
      void (map.getSource("planned-chips") as GeoJSONSource).setData({
        type: "FeatureCollection",
        features: chips,
      });
    },
    describe(pick) {
      const c = byId.get(pick.id);
      if (!c) return null;
      const card: PlannedCard = { kind: "planned", id: c.id, title: c.title, data: c.card };
      return { text: ["Plánovaná uzavírka", c.title, c.detail].filter(Boolean).join(". "), card };
    },
    click: (pick, s) => {
      if (pick) s.onClosure?.(pick.id);
    },
  };
}
