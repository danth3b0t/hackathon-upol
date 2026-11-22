import * as maplibregl from "maplibre-gl";
import type { LayerSpecification } from "maplibre-gl";
import { Protocol } from "pmtiles";
import { type Flavor, layers as basemapLayers, namedFlavor } from "@protomaps/basemaps";
import { ATTRIBUTION, absolute } from "./basemap";
import { TOKENS } from "./tokens";

// Loaded after the map (see installBasemap): the Protomaps layer list and the PMTiles reader.
maplibregl.addProtocol("pmtiles", new Protocol().tile);

const muted = "#EDEEE9",
  neutral = "#EFEFED",
  casing = "#E2E2DF";
const FLAVOR: Flavor = {
  ...namedFlavor("light"),
  background: TOKENS.land,
  earth: TOKENS.land,
  water: TOKENS.water,
  buildings: TOKENS.building,
  park_a: muted,
  park_b: muted,
  wood_a: muted,
  wood_b: muted,
  scrub_a: "#EFF0EC",
  scrub_b: "#EFF0EC",
  zoo: muted,
  industrial: neutral,
  aerodrome: neutral,
  military: neutral,
  hospital: "#F1F0EE",
  school: "#F1F0EE",
  pedestrian: "#F7F7F5",
  sand: "#F1F0EC",
  beach: "#F1F0EC",
  glacier: "#F7F7F7",
  runway: "#E8E8E6",
  pier: TOKENS.land,
  other: TOKENS.road,
  minor_service: TOKENS.road,
  minor_a: TOKENS.road,
  minor_b: TOKENS.road,
  link: TOKENS.road,
  major: TOKENS.road,
  highway: TOKENS.road,
  minor_casing: "#E9E9E6",
  minor_service_casing: "#E9E9E6",
  link_casing: casing,
  major_casing_early: casing,
  major_casing_late: casing,
  highway_casing_early: "#DCDCD9",
  highway_casing_late: "#DCDCD9",
  roads_label_minor: TOKENS.label,
  roads_label_major: TOKENS.label,
  roads_label_minor_halo: TOKENS.white,
  roads_label_major_halo: TOKENS.white,
  city_label: TOKENS.label,
  subplace_label: TOKENS.label,
  state_label: "#737373",
  country_label: "#737373",
  address_label: "#737373",
  ocean_label: "#737373",
};
// Icon layers would need a sprite; the planner does not use points of interest or route shields.
const DROP = new Set(["pois", "roads_shields", "roads_oneway"]);

/** The basemap source and layers (Protomaps schema, Czech names, design colours). */
export function basemapParts(tilesUrl: string) {
  const source = {
    type: "vector" as const,
    url: "pmtiles://" + absolute(tilesUrl),
    attribution: ATTRIBUTION,
  };
  const layers = basemapLayers("basemap", FLAVOR, { lang: "cs" })
    .filter((l) => !DROP.has(l.id))
    .map((l) => {
      const copy = { ...l, id: "basemap:" + l.id } as LayerSpecification;
      if (copy.type === "symbol") {
        const { "icon-image": _icon, ...layout } = copy.layout ?? {};
        copy.layout = { ...layout, "text-font": ["Arimo"] };
      }
      return copy;
    });
  return { source, layers };
}
