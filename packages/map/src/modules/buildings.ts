import type { MapModule } from "../module";

export interface BuildingsState {
  /** "3D budovy" switch; off by default. The app disables it below BUILDINGS_MIN_ZOOM. */
  enabled: boolean;
}
export const BUILDINGS_MIN_ZOOM = 14;

/**
 * Translucent 3D buildings at street level, always under the traffic, closure and detour lines (layer 2).
 * Drawn from the basemap tiles, so the layer appears once the basemap is there. Never changes the pitch.
 */
export function buildingsModule(): MapModule<BuildingsState> {
  let enabled = false;
  return {
    id: "buildings",
    basemap(map) {
      if (map.getLayer("buildings-3d")) return;
      map.addLayer(
        {
          id: "buildings-3d",
          type: "fill-extrusion",
          source: "basemap",
          "source-layer": "buildings",
          minzoom: BUILDINGS_MIN_ZOOM,
          layout: { visibility: enabled ? "visible" : "none" },
          paint: {
            "fill-extrusion-color": "#D9D9D6",
            "fill-extrusion-height": ["coalesce", ["get", "height"], 8],
            "fill-extrusion-base": ["coalesce", ["get", "min_height"], 0],
            "fill-extrusion-opacity": 0.6,
          },
        },
        "slot:buildings",
      );
    },
    mount: (map) => () => {
      if (map.getLayer("buildings-3d")) map.removeLayer("buildings-3d");
    },
    apply(map, s) {
      enabled = s.enabled;
      if (map.getLayer("buildings-3d"))
        map.setLayoutProperty("buildings-3d", "visibility", enabled ? "visible" : "none");
    },
  };
}
