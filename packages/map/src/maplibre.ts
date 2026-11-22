import * as maplibregl from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

// MapLibre locates its worker relative to its own module, which Vite relocates; point it at the bundled worker.
maplibregl.setWorkerUrl(maplibreWorkerUrl);

export { maplibregl };
