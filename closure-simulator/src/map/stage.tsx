import { Fragment, type ReactNode, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { CameraOptions, GeoJSONSource, MapMouseEvent, PaddingOptions, SourceSpecification } from 'maplibre-gl';
import { CZECH_CONTROLS, FALLBACK_STYLE, SLOT, basemapStyle, bounds, installBasemap, padding } from './basemap';
import { type Entry, type HitLayer, type Pick, pickAt } from './module';

/** A screen's use of the shared map. */
export interface StageView {
  /** Camera memory: a screen gets back the viewport it was left with. */
  id: string;
  label: string;
  testId?: string;
  /** First view of the screen. */
  bounds: [number, number][];
  padding?: () => PaddingOptions;
  doubleClickZoom?: boolean;
}

type Installed = { entry: Entry; cleanup?: () => void };

/**
 * One MapLibre map per page. Screens adopt its element in turn, so the WebGL context, the basemap, shared
 * sources and each screen's camera survive navigation. Module layers come and go with their screens.
 */
class Stage {
  readonly element = document.createElement('div');
  private readonly readoutElement = document.createElement('p');
  map: maplibregl.Map | null = null;
  basemapOff = false;
  readout = '';
  private loaded = false;
  private basemapSettled = false;
  private view: StageView | null = null;
  private wanted: Entry[] = [];
  private installed = new Map<string, Installed>();
  private specs = new Map<string, SourceSpecification>();
  private cameras = new Map<string, CameraOptions>();
  private hovered: Pick | null = null;
  private popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 12, className: 'street-tip' });
  private listeners = new Set<() => void>();
  private idleToken = 0;

  constructor() {
    this.element.id = 'map';
    this.element.setAttribute('role', 'region');
    this.readoutElement.id = 'map-readout';
    this.readoutElement.className = 'visually-hidden';
    this.element.setAttribute('aria-describedby', this.readoutElement.id);
  }

  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private notify() { this.listeners.forEach(l => l()); }

  attach(host: HTMLElement, view: StageView) {
    this.view = view;
    host.prepend(this.element);
    const el = this.element;
    el.setAttribute('aria-label', view.label);
    if (view.testId) el.dataset.testid = view.testId; else delete el.dataset.testid;
    el.dataset.ready = 'false';
    el.dataset.idle = 'false';
    const fit = { padding: (view.padding ?? padding)(), maxZoom: 15 };
    if (!this.map) this.create(view, fit);
    else {
      // Detached, the map measured itself as 0×0.
      this.map.resize();
      const camera = this.cameras.get(view.id);
      if (camera) this.map.jumpTo(camera);
      else this.map.fitBounds(bounds(view.bounds), { ...fit, duration: 0 });
    }
    if (view.doubleClickZoom === false) this.map!.doubleClickZoom.disable(); else this.map!.doubleClickZoom.enable();
  }

  detach(view: StageView, host: HTMLElement) {
    if (this.view?.id === view.id && this.map) {
      const { map } = this;
      this.cameras.set(view.id, { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() });
      this.view = null;
      this.wanted = [];
      this.leave();
    }
    if (this.element.parentElement === host) this.element.remove();
  }

  sync(entries: Entry[]) {
    this.wanted = entries;
    this.reconcile();
  }

  private create(view: StageView, fit: { padding: PaddingOptions; maxZoom: number }) {
    const map = new maplibregl.Map({
      container: this.element,
      style: FALLBACK_STYLE,
      bounds: bounds(view.bounds),
      fitBoundsOptions: fit,
      attributionControl: false,
      locale: CZECH_CONTROLS,
    });
    this.map = map;
    (this.element as HTMLDivElement & { __map?: maplibregl.Map }).__map = map;
    this.element.append(this.readoutElement);
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');
    map.on('mousemove', e => this.pointer(e));
    map.on('click', e => this.click(e));
    map.on('mouseout', () => this.leave());
    map.on('movestart', () => this.leave());
    map.once('load', () => {
      this.loaded = true;
      this.reconcile();
      void basemapStyle().then(style => {
        if (style) installBasemap(map, style); else this.basemapOff = true;
        this.basemapSettled = true;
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
    const wanted = new Map(this.view ? this.wanted.map(e => [e.module.id, e]) : []);
    for (const [id, { entry, cleanup }] of this.installed) {
      if (wanted.get(id)?.module === entry.module) continue;
      if (this.hovered?.module === id) this.leave();
      cleanup?.();
      for (const layer of entry.module.layers ?? []) if (map.getLayer(layer.id)) map.removeLayer(layer.id);
      this.installed.delete(id);
    }
    for (const [id, entry] of wanted) {
      const current = this.installed.get(id);
      if (current) {
        if (current.entry.state !== entry.state) {
          const prev = current.entry.state;
          current.entry = entry;
          entry.module.apply?.(map, entry.state, prev);
        }
        continue;
      }
      const { module, state } = entry;
      for (const [sourceId, spec] of Object.entries(module.sources ?? {})) this.source(sourceId, spec);
      for (const layer of module.layers ?? []) {
        const slot = (layer.metadata as { slot?: string } | undefined)?.slot ?? module.beforeId ?? 'top';
        map.addLayer(layer, slot === 'below-labels' ? SLOT.labels : undefined);
      }
      const installed: Installed = { entry };
      this.installed.set(id, installed);
      installed.cleanup = module.mount?.(map, state) ?? undefined;
      module.apply?.(map, state, undefined);
    }
    if (this.view && this.element.dataset.ready !== 'true' && wanted.size && wanted.size === this.installed.size) {
      this.element.dataset.ready = 'true';
      this.whenIdle();
    }
  }

  /** Same id and spec object: keep the source and its tiles. Otherwise replace its data or the source. */
  private source(id: string, spec: SourceSpecification) {
    const map = this.map!, existing = map.getSource(id);
    if (existing && this.specs.get(id) === spec) return;
    if (existing?.type === 'geojson' && spec.type === 'geojson') (existing as GeoJSONSource).setData(spec.data);
    else {
      if (existing) map.removeSource(id);
      map.addSource(id, spec);
    }
    this.specs.set(id, spec);
  }

  /** data-idle: the screen's modules are on the map, the basemap has arrived or failed, and rendering has settled. */
  private whenIdle() {
    const map = this.map, token = ++this.idleToken;
    if (!map || !this.basemapSettled || this.element.dataset.ready !== 'true') return;
    map.once('idle', () => { if (token === this.idleToken) this.element.dataset.idle = 'true'; });
    map.triggerRepaint();
  }

  private hitLayers() {
    const hits = new Map<string, HitLayer & { module: string }>();
    for (const [id, { entry }] of this.installed) for (const h of entry.module.hitLayers ?? []) hits.set(h.layer, { ...h, module: id });
    return hits;
  }

  private pick(e: MapMouseEvent) {
    const map = this.map!, hits = this.hitLayers();
    const layers = [...hits.keys()].filter(l => map.getLayer(l));
    return layers.length ? pickAt(map, e.point, map.queryRenderedFeatures(e.point, { layers }), hits) : undefined;
  }

  private pointer(e: MapMouseEvent) {
    const map = this.map!, pick = this.pick(e);
    if (!pick) return this.leave();
    this.hovered = pick;
    map.getCanvas().style.cursor = 'pointer';
    for (const [id, { entry }] of this.installed) entry.module.hover?.(map, id === pick.module ? pick : null, entry.state);
    const owner = this.installed.get(pick.module)!.entry;
    const text = owner.module.describe?.(pick, owner.state) ?? null;
    if (text) this.popup.setLngLat(e.lngLat).setText(text).addTo(map); else this.popup.remove();
    this.setReadout(text ?? '');
  }

  private leave() {
    const map = this.map;
    if (!map || !this.hovered) return;
    this.hovered = null;
    this.popup.remove();
    map.getCanvas().style.cursor = '';
    for (const { entry } of this.installed.values()) entry.module.hover?.(map, null, entry.state);
  }

  private click(e: MapMouseEvent) {
    const pick = this.pick(e);
    this.leave();
    for (const [id, { entry }] of this.installed) entry.module.click?.(pick && id === pick.module ? pick : null, entry.state);
  }

  /** Text alternative of the feature last hovered or picked (map region's description, useMapReadout). */
  setReadout(text: string) {
    if (text === this.readout) return;
    this.readout = text;
    this.readoutElement.textContent = text;
    this.notify();
  }
}

let stage: Stage | undefined;
const getStage = () => stage ??= new Stage();

/**
 * Hosts the shared map for one screen: place it where the screen's map element used to be.
 * Children, then the modules' legends, are drawn over the map.
 */
export function MapStage({ view, modules, children }: { view: StageView; modules: Entry[]; children?: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const s = getStage();
  const live = useRef(view);
  live.current = view;
  useLayoutEffect(() => {
    const el = host.current!, v = live.current;
    s.attach(el, v);
    return () => s.detach(v, el);
  }, [s, view.id]);
  useEffect(() => { s.sync(modules); });
  useEffect(() => () => s.sync([]), [s]);
  // display: contents keeps #stage as the positioning parent of the map and its overlays.
  return <div ref={host} style={{ display: 'contents' }}>
    {children}
    {modules.map(e => <Fragment key={e.module.id}>{e.module.legend?.(e.state)}</Fragment>)}
  </div>;
}

/** The shared map once created (for canvas overlays that follow it). */
export function useStageMap() {
  const s = getStage();
  return useSyncExternalStore(s.subscribe, () => s.map);
}

/** True when the basemap style could not be loaded; the map then shows a plain background. */
export function useBasemapOff() {
  const s = getStage();
  return useSyncExternalStore(s.subscribe, () => s.basemapOff);
}

/** Text alternative of the hovered or last picked map feature, for panels and live regions. */
export function useMapReadout() {
  const s = getStage();
  return useSyncExternalStore(s.subscribe, () => s.readout);
}
