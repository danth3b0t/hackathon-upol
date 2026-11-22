import {
  Fragment,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useSyncExternalStore,
} from "react";
import type * as maplibregl from "maplibre-gl";
import type {
  CameraOptions,
  GeoJSONSource,
  LngLat,
  MapMouseEvent,
  PaddingOptions,
  SourceSpecification,
} from "maplibre-gl";
import {
  CZECH_CONTROLS,
  type LayerSlot,
  bounds,
  fallbackStyle,
  installBasemap,
  slotMarker,
} from "./basemap";
import { type Described, type Entry, type HitLayer, type Pick, pickAt } from "./module";

// MapLibre is most of the map's weight: it loads as its own chunk, fetched in parallel with the app from the start.
let maplibreLoad: Promise<typeof import("./maplibre")> | null = null;
const loadMaplibre = () => (maplibreLoad ??= import("./maplibre"));
if (typeof window !== "undefined") void loadMaplibre();

/** A screen's use of the shared map. */
export interface StageView {
  /** Camera memory: a screen gets back the viewport it was left with. */
  id: string;
  label: string;
  testId?: string;
  /** First view of the screen. */
  bounds: [number, number][];
  /** Space taken by panels over the map, for fitting bounds into the visible part. */
  padding?: () => PaddingOptions;
  doubleClickZoom?: boolean;
}

/** The feature the map is describing: hovered, or tapped/clicked (pinned until closed or another click). */
export interface MapCard<C = unknown> extends Described<C> {
  module: string;
  lngLat: LngLat;
  pinned: boolean;
}

export interface StageOptions {
  /** URL of the Olomouc PMTiles archive (served with HTTP Range, never precompressed). */
  tilesUrl: string;
}

type Installed = { entry: Entry; cleanup?: () => void };

const options: StageOptions = { tilesUrl: import.meta.env.BASE_URL + "tiles/olomouc.pmtiles" };
/** Call before the first MapStage renders. */
export function configureStage(next: Partial<StageOptions>) {
  Object.assign(options, next);
}

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const defaultPadding = (): PaddingOptions => ({
  top: 60,
  bottom: 60,
  left: 60,
  right: window.innerWidth > 820 ? 440 : 60,
});

/**
 * One MapLibre map per page. Screens adopt its element in turn, so the WebGL context, the basemap, shared
 * sources and each screen's camera survive navigation. Module layers come and go with their screens.
 */
class Stage {
  readonly element = document.createElement("div");
  private readonly readoutElement = document.createElement("p");
  map: maplibregl.Map | null = null;
  basemapOff = false;
  /** Set when WebGL 2 is unavailable; the app shows its system-error state instead of the map. */
  error: string | null = null;
  readout = "";
  card: MapCard | null = null;
  private loaded = false;
  private basemapSettled = false;
  private view: StageView | null = null;
  private wanted: Entry[] = [];
  private installed = new Map<string, Installed>();
  private specs = new Map<string, SourceSpecification>();
  private cameras = new Map<string, CameraOptions>();
  private hovered: Pick | null = null;
  /** The feature the open card describes (re-described when module state changes). */
  private cardPick: Pick | null = null;
  private listeners = new Set<() => void>();
  private idleToken = 0;

  constructor() {
    this.element.id = "map";
    this.element.setAttribute("role", "region");
    this.readoutElement.id = "map-readout";
    this.readoutElement.className = "sr-only";
    this.readoutElement.setAttribute("aria-live", "polite");
    this.element.setAttribute("aria-describedby", this.readoutElement.id);
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private notify() {
    this.listeners.forEach((l) => l());
  }

  attach(host: HTMLElement, view: StageView) {
    this.view = view;
    host.prepend(this.element);
    const el = this.element;
    el.setAttribute("aria-label", view.label);
    if (view.testId) el.dataset.testid = view.testId;
    else delete el.dataset.testid;
    el.dataset.ready = "false";
    el.dataset.idle = "false";
    const fit = { padding: this.padding(), maxZoom: 15 };
    if (!this.map) {
      void this.create();
      return;
    } else {
      // Detached, the map measured itself as 0×0.
      this.map.resize();
      const camera = this.cameras.get(view.id);
      if (camera) this.map.jumpTo(camera);
      else this.map.fitBounds(bounds(view.bounds), { ...fit, duration: 0 });
    }
    this.applyView(view);
  }

  private applyView(view: StageView) {
    if (!this.map) return;
    if (view.doubleClickZoom === false) this.map.doubleClickZoom.disable();
    else this.map.doubleClickZoom.enable();
  }

  detach(view: StageView, host: HTMLElement) {
    if (this.view?.id === view.id && this.map) {
      const { map } = this;
      this.cameras.set(view.id, {
        center: map.getCenter(),
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      });
      this.view = null;
      this.wanted = [];
      this.leave();
      this.closeCard();
    }
    if (this.element.parentElement === host) this.element.remove();
  }

  sync(entries: Entry[]) {
    this.wanted = entries;
    this.reconcile();
  }

  padding() {
    return (this.view?.padding ?? defaultPadding)();
  }

  /** Frames the given points in the visible part of the map; jumps when the user prefers reduced motion. */
  fit(points: [number, number][], maxZoom = 16) {
    if (!this.map || !points.length) return;
    this.map.fitBounds(bounds(points), {
      padding: this.padding(),
      maxZoom,
      duration: reducedMotion() ? 0 : 350,
    });
  }

  private creating = false;
  private async create() {
    if (this.creating) return;
    this.creating = true;
    let maplibregl: typeof import("maplibre-gl");
    try {
      ({ maplibregl } = await loadMaplibre());
    } catch {
      this.creating = false;
      maplibreLoad = null;
      this.error = "Mapu se nepodařilo načíst";
      this.notify();
      return;
    }
    // The screen may have changed (or left) while MapLibre loaded: build for the one attached now.
    const view = this.view;
    if (!view || !this.element.isConnected) {
      this.creating = false;
      return;
    }
    const fit = { padding: this.padding(), maxZoom: 15 };
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: this.element,
        style: fallbackStyle(),
        bounds: bounds(view.bounds),
        fitBoundsOptions: fit,
        attributionControl: false,
        locale: CZECH_CONTROLS,
        maxPitch: 60,
        fadeDuration: reducedMotion() ? 0 : 300,
      });
    } catch (e) {
      this.error = (e as Error).message || "WebGL 2 není k dispozici";
      this.notify();
      return;
    }
    this.map = map;
    this.applyView(view);
    (this.element as HTMLDivElement & { __map?: maplibregl.Map }).__map = map;
    this.element.append(this.readoutElement);
    // Responsive (not compact): the OpenStreetMap credit stays visible (OSMF attribution guideline).
    map.addControl(new maplibregl.AttributionControl(), "bottom-left");
    map.on("mousemove", (e) => this.pointer(e));
    map.on("click", (e) => this.click(e));
    map.on("mouseout", () => this.leave());
    map.on("movestart", () => this.leave());
    // A pinned card whose feature has left the view would float over unrelated roads: close it.
    map.on("moveend", () => {
      if (this.card?.pinned && !map.getBounds().contains(this.card.lngLat)) this.closeCard();
    });
    map.once("load", () => {
      this.loaded = true;
      this.reconcile();
      void installBasemap(map, options.tilesUrl).then((ok) => {
        this.basemapOff = !ok;
        this.basemapSettled = true;
        if (ok)
          for (const { entry } of this.installed.values()) entry.module.basemap?.(map, entry.state);
        this.notify();
        this.whenIdle();
      });
    });
    this.notify();
  }

  /** Brings the map's modules in line with the screen's entries. */
  private reconcile() {
    const map = this.map;
    if (!map || !this.loaded) return;
    const wanted = new Map(this.view ? this.wanted.map((e) => [e.module.id, e]) : []);
    for (const [id, { entry, cleanup }] of this.installed) {
      if (wanted.get(id)?.module === entry.module) continue;
      if (this.hovered?.module === id) this.leave();
      if (this.card?.module === id) this.closeCard();
      cleanup?.();
      for (const layer of entry.module.layers ?? [])
        if (map.getLayer(layer.id)) map.removeLayer(layer.id);
      this.installed.delete(id);
    }
    for (const [id, entry] of wanted) {
      const current = this.installed.get(id);
      if (current) {
        if (current.entry.state !== entry.state) {
          const prev = current.entry.state;
          current.entry = entry;
          entry.module.apply?.(map, entry.state, prev);
          this.refreshCard();
        }
        continue;
      }
      const { module, state } = entry;
      for (const [sourceId, spec] of Object.entries(module.sources ?? {}))
        this.source(sourceId, spec);
      for (const layer of module.layers ?? []) {
        const slot = (layer.metadata as { slot?: LayerSlot } | undefined)?.slot ?? "top";
        map.addLayer(layer, slotMarker(slot));
      }
      const installed: Installed = { entry };
      this.installed.set(id, installed);
      installed.cleanup = module.mount?.(map, state) ?? undefined;
      if (this.basemapReady()) module.basemap?.(map, state);
      module.apply?.(map, state, undefined);
    }
    if (
      this.view &&
      this.element.dataset.ready !== "true" &&
      wanted.size &&
      wanted.size === this.installed.size
    ) {
      this.element.dataset.ready = "true";
      this.whenIdle();
    }
  }

  /** Same id and spec object: keep the source and its tiles. Otherwise replace its data or the source. */
  private source(id: string, spec: SourceSpecification) {
    const map = this.map!,
      existing = map.getSource(id);
    if (existing && this.specs.get(id) === spec) return;
    if (existing?.type === "geojson" && spec.type === "geojson")
      void (existing as GeoJSONSource).setData(spec.data);
    else {
      if (existing) map.removeSource(id);
      map.addSource(id, spec);
    }
    this.specs.set(id, spec);
  }

  /** data-idle: the screen's modules are on the map, the basemap has arrived or failed, and rendering has settled. */
  private whenIdle() {
    const map = this.map,
      token = ++this.idleToken;
    if (!map || !this.basemapSettled || this.element.dataset.ready !== "true") return;
    map.once("idle", () => {
      if (token === this.idleToken) this.element.dataset.idle = "true";
    });
    map.triggerRepaint();
  }

  private hitLayers() {
    const hits = new Map<string, HitLayer & { module: string }>();
    for (const [id, { entry }] of this.installed)
      for (const h of entry.module.hitLayers ?? []) hits.set(h.layer, { ...h, module: id });
    return hits;
  }

  private pick(e: MapMouseEvent) {
    const map = this.map!,
      hits = this.hitLayers();
    const layers = [...hits.keys()].filter((l) => map.getLayer(l));
    return layers.length
      ? pickAt(map, e.point, map.queryRenderedFeatures(e.point, { layers }), hits)
      : undefined;
  }

  private describe(pick: Pick) {
    const owner = this.installed.get(pick.module)?.entry;
    return owner?.module.describe?.(pick, owner.state) ?? null;
  }

  private pointer(e: MapMouseEvent) {
    const map = this.map!,
      pick = this.pick(e);
    if (!pick) return this.leave();
    this.hovered = pick;
    map.getCanvas().style.cursor = "pointer";
    for (const [id, { entry }] of this.installed)
      entry.module.hover?.(map, id === pick.module ? pick : null, entry.state);
    if (this.card?.pinned) return;
    const described = this.describe(pick);
    this.setCard(
      described && { ...described, module: pick.module, lngLat: e.lngLat, pinned: false },
      pick,
    );
  }

  private leave() {
    const map = this.map;
    if (!map || !this.hovered) return;
    this.hovered = null;
    map.getCanvas().style.cursor = "";
    for (const { entry } of this.installed.values()) entry.module.hover?.(map, null, entry.state);
    if (!this.card?.pinned) this.setCard(null);
  }

  private click(e: MapMouseEvent) {
    const pick = this.pick(e);
    for (const [id, { entry }] of this.installed)
      entry.module.click?.(pick && id === pick.module ? pick : null, entry.state);
    // A tap has no hover: the card opens on the click and stays until closed or the next click.
    const described = pick ? this.describe(pick) : null;
    this.setCard(
      pick && described
        ? { ...described, module: pick.module, lngLat: e.lngLat, pinned: true }
        : null,
      pick ?? null,
    );
  }

  /** After a state change (new hour, selection) the open card describes the same feature again. */
  private refreshCard() {
    const card = this.card,
      pick = this.cardPick;
    if (!card || !pick || pick.module !== card.module) return;
    const described = this.describe(pick);
    this.setCard(
      described && { ...described, module: card.module, lngLat: card.lngLat, pinned: card.pinned },
      pick,
    );
  }

  closeCard() {
    if (!this.card) return;
    this.setCard(null);
    if (this.hovered && this.map) {
      const map = this.map;
      this.hovered = null;
      for (const { entry } of this.installed.values()) entry.module.hover?.(map, null, entry.state);
    }
  }

  private setCard(card: MapCard | null, pick: Pick | null = null) {
    this.card = card;
    this.cardPick = card ? pick : null;
    this.setReadout(card?.text ?? "");
    this.notify();
  }

  /** Text alternative of the feature last hovered or picked (the map region's description). */
  setReadout(text: string) {
    if (text === this.readout) return;
    this.readout = text;
    this.readoutElement.textContent = text;
  }

  basemapReady() {
    return this.basemapSettled && !this.basemapOff;
  }
}

let stage: Stage | undefined;
const getStage = () => (stage ??= new Stage());

/**
 * Hosts the shared map for one screen: place it where the screen's map element used to be.
 * Children, then the modules' legends, are drawn over the map.
 */
export function MapStage({
  view,
  modules,
  children,
}: {
  view: StageView;
  modules: Entry[];
  children?: ReactNode;
}) {
  const host = useRef<HTMLDivElement>(null);
  const s = getStage();
  const live = useRef(view);
  useLayoutEffect(() => {
    live.current = view;
  });
  useLayoutEffect(() => {
    const el = host.current!,
      v = live.current;
    s.attach(el, v);
    return () => s.detach(v, el);
  }, [s, view.id]);
  useEffect(() => {
    s.sync(modules);
  });
  useEffect(() => () => s.sync([]), [s]);
  // display: contents keeps the app's positioned container as the parent of the map and its overlays.
  return (
    <div ref={host} style={{ display: "contents" }}>
      {children}
      {modules.map((e) => (
        <Fragment key={e.module.id}>{e.module.legend?.(e.state)}</Fragment>
      ))}
    </div>
  );
}

/** The shared map once created (zoom buttons, camera, canvas overlays that follow it). */
export function useStageMap() {
  const s = getStage();
  return useSyncExternalStore(s.subscribe, () => s.map);
}

/** True when the basemap could not be loaded; the map then shows a plain background. */
export function useBasemapOff() {
  const s = getStage();
  return useSyncExternalStore(s.subscribe, () => s.basemapOff);
}

/** True once the basemap tiles source exists (3D buildings need it). */
export function useBasemapReady() {
  const s = getStage();
  return useSyncExternalStore(s.subscribe, () => s.basemapReady());
}

/** Message when the map could not start (no WebGL 2), else null. */
export function useMapError() {
  const s = getStage();
  return useSyncExternalStore(s.subscribe, () => s.error);
}

/** The card for the hovered or tapped feature, or null. Its 'card' field is the owning module's describe() data. */
export function useMapCard<C = unknown>() {
  const s = getStage();
  return useSyncExternalStore(s.subscribe, () => s.card) as MapCard<C> | null;
}

/** Closes the card (Esc, click outside); the app returns focus where it belongs. */
export const closeMapCard = () => getStage().closeCard();

/** Frames points (e.g. a searched section) in the visible map area; respects reduced motion. */
export const fitMap = (points: [number, number][], maxZoom?: number) =>
  getStage().fit(points, maxZoom);

/** Screen position of a map coordinate, kept current while the map moves (for cards anchored to the map). */
export function useProjected(lngLat: LngLat | [number, number] | null | undefined) {
  const map = useStageMap();
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!map || !lngLat) return;
    map.on("move", tick);
    return () => {
      map.off("move", tick);
    };
  }, [map, lngLat]);
  return map && lngLat ? map.project(lngLat) : null;
}

/** Current zoom, re-rendering on zoom changes (e.g. to disable "3D budovy" below z14). */
export function useZoom() {
  const map = useStageMap();
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!map) return;
    map.on("zoomend", tick);
    return () => {
      map.off("zoomend", tick);
    };
  }, [map]);
  return map ? map.getZoom() : null;
}

/** 2D/3D view switch: tilts to 45° or back; jumps under reduced motion. Never called automatically. */
export function setPitch3D(on: boolean) {
  getStage().map?.easeTo({ pitch: on ? 45 : 0, duration: reducedMotion() ? 0 : 300 });
}
