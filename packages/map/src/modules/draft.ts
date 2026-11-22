import type { GeoJSONSource } from "maplibre-gl";
import type { MapModule } from "../module";
import type { NetworkIndex } from "../network";
import { TOKENS } from "../tokens";

export interface DraftState {
  /** Sections of the closure being drafted (ids from index.sectionId); each draws both directions. */
  sections: ReadonlySet<string>;
}

const width = (w: number) =>
  ["interpolate", ["linear"], ["zoom"], 12, w * 0.6, 16, w * 1.4] as never;

/** Closure draft: dashed black line with a white casing over the traffic lines (dev notes layer 5). */
export function draftModule(index: NetworkIndex): MapModule<DraftState> {
  return {
    id: "draft",
    sources: { draft: { type: "geojson", data: { type: "FeatureCollection", features: [] } } },
    layers: [
      {
        id: "draft-casing",
        type: "line",
        source: "draft",
        metadata: { slot: "draft" },
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": TOKENS.white, "line-width": width(9) },
      },
      {
        id: "draft",
        type: "line",
        source: "draft",
        metadata: { slot: "draft" },
        layout: { "line-join": "round" },
        paint: {
          "line-color": TOKENS.closureDraft,
          "line-width": width(5),
          "line-dasharray": [1, 0.7],
        },
      },
    ],
    apply(map, s, prev) {
      if (s.sections === prev?.sections) return;
      // One line per section: both directions overlap exactly, the dash pattern would otherwise interfere.
      const features = [...s.sections].flatMap((id) => index.section(id).slice(0, 1));
      void (map.getSource("draft") as GeoJSONSource).setData({
        type: "FeatureCollection",
        features,
      });
    },
  };
}
