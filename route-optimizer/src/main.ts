import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, MapLayerMouseEvent } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { linkTime } from './assignment';
import { geh, modelled, stationEdges, toNetwork, type CityData, type StationJson } from './data';
import type { Snapshot, WorkerRequest, WorkerResponse } from './worker';
import { segmentEdges } from './optimizer';
import * as viz from './viz';
import { attachTransit } from './transit';
import type { Candidate, OptimizerRequest, OptimizerResponse, Phase, PlanResult } from './optimizer.worker';

type ColorMode = 'delay' | 'change';
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const fmt = (n: number, digits = 0) => n.toLocaleString('cs', { maximumFractionDigits: digits, minimumFractionDigits: digits });
/** Czech plural: 1 → one, 2–4 → few, else many. */
const plural = (n: number, one: string, few: string, many: string) => (n === 1 ? one : n >= 2 && n <= 4 ? few : many);

// MapLibre locates its worker relative to its own module, which Vite relocates; point it at the bundled worker.
maplibregl.setWorkerUrl(maplibreWorkerUrl);

// Basemap style is fetched up front so an offline/blocked tile server falls back to a plain background
// instead of leaving the map without a 'load' event (the simulation layers need it).
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const FALLBACK_STYLE: maplibregl.StyleSpecification = {
  version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#eef0f3' } }],
};
const stylePromise: Promise<maplibregl.StyleSpecification | null> = fetch(STYLE_URL, { signal: AbortSignal.timeout(6000) })
  .then((r) => (r.ok ? r.json() : null)).catch(() => null);

const data: CityData = await fetch(import.meta.env.BASE_URL + 'data/olomouc.json').then((r) => {
  if (!r.ok) throw new Error('Could not load data/olomouc.json – run "npm run data" first');
  return r.json();
}).catch((err) => {
  setStatus('error', 'Data nelze načíst', String(err));
  throw err;
});
const net = toNetwork(data);
const E = data.edges.length;

// Two-way roads have a twin edge in the opposite direction; closing a road closes both.
const { twin, segmentOf, edgesOf } = segmentEdges(data.edges);
const closedSegments = new Set<number>();
const closedEdges = () => [...closedSegments].flatMap(edgesOf);
/** OSM highway classes in Czech road terminology. */
const HWY_LABELS: Record<string, string> = {
  motorway: 'dálnice', motorway_link: 'nájezd dálnice', trunk: 'silnice pro motorová vozidla', trunk_link: 'nájezd',
  primary: 'silnice I. třídy', primary_link: 'nájezd', secondary: 'silnice II. třídy', secondary_link: 'nájezd',
  tertiary: 'silnice III. třídy', tertiary_link: 'nájezd', residential: 'obslužná ulice', unclassified: 'místní komunikace',
  living_street: 'obytná zóna', service: 'účelová komunikace',
};
const hwyLabel = (h: string) => HWY_LABELS[h] ?? h;
const roadName = (s: number) => data.edges[s].name || 'Bez názvu (' + hwyLabel(data.edges[s].hwy) + ')';
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&${({ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' } as Record<string, string>)[c]};`);

// ---------- simulation worker ----------
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
worker.postMessage({ type: 'init', data } satisfies WorkerRequest);
let requestId = 0;
let baseline: Snapshot | undefined;
let scenario: Snapshot | undefined;
let mode: 'ue' | 'so' = 'ue';
let scale = 1;
let hour = data.meta.peakHour;
let updateTransit: ReturnType<typeof attachTransit> | undefined;
const refreshTransit = () => updateTransit?.(hour, [...closedSegments].map(i => data.edges[i].coords));
let colorMode: ColorMode = 'delay';
const hourLabel = (h: number) => `${String(h).padStart(2, '0')}:00–${String((h + 1) % 24).padStart(2, '0')}:00`;

function solve() {
  requestId++;
  scenario = undefined;
  worker.postMessage({ type: 'solve', id: requestId, mode, hour, scale, closed: closedEdges() } satisfies WorkerRequest);
  setStatus('busy', 'Počítám…');
}

worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
  const msg = e.data;
  if (msg.type === 'error') return setStatus('error', 'Chyba simulace', msg.message);
  if (msg.id !== requestId) return;
  if (msg.phase === 'baseline') baseline = msg.state;
  else scenario = msg.state;
  const showing = msg.phase === 'baseline' && closedSegments.size > 0;
  const s = msg.state;
  const gap = fmt(s.gap * 100, 2) + ' %';
  if (showing) setStatus('busy', 'Počítám…', msg.done ? 'Výchozí stav hotov, počítám scénář s uzavírkami.' : `Výchozí stav bez uzavírek, iterace ${s.iteration}.`);
  else if (!msg.done) setStatus('busy', 'Počítám…', `Řidiči hledají nové trasy: iterace ${s.iteration}, odchylka od rovnováhy ${gap}.`);
  else if (s.gap < 5e-4) setStatus('done', 'Hotovo', `Ustáleno po ${s.iteration} iteracích (odchylka od rovnováhy ${gap}).`);
  else setStatus('warn', 'Neustáleno', `Zastaveno po ${s.iteration} iteracích, odchylka od rovnováhy ${gap}. Výsledky berte s rezervou.`);
  render();
};

// ---------- map ----------
// Open on the city: its zones' loading points (the network also reaches 25 km out for traffic entering the city).
const cityNodes = data.centroids.filter((c) => !c.gateway).flatMap((c) => c.nodes.map((n) => data.nodes[n]));
const lons = cityNodes.map((n) => n[0]);
const lats = cityNodes.map((n) => n[1]);
const basemap = await stylePromise;
if (!basemap) $('#basemap-off').hidden = false;
const map = new maplibregl.Map({
  container: 'map',
  style: basemap ?? FALLBACK_STYLE,
  bounds: [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]],
  fitBoundsOptions: { padding: 20 },
});
map.addControl(new maplibregl.NavigationControl(), 'top-left');
if (import.meta.env.DEV) Object.assign(window, { map, data });
map.addControl(new maplibregl.ScaleControl(), 'bottom-left');

const roads: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: data.edges.map((e, i) => ({
    type: 'Feature', id: i,
    properties: { name: e.name, hwy: e.hwy, offset: twin[i] >= 0 ? 1 : 0, major: /motorway|trunk|primary|secondary/.test(e.hwy) ? 1 : 0 },
    geometry: { type: 'LineString', coordinates: e.coords },
  })),
};

// Data colours. Congestion: sequential free flow → congested (light→dark so it survives colour-blindness);
// change: diverging blue (less traffic) – grey – red (more traffic); closures/works/highlights use hues outside both ramps.
const PALETTE = {
  delay: [[1, '#2b9348'], [1.06, '#a7c957'], [1.15, '#f2c14e'], [1.5, '#e76f51'], [2.5, '#9d0208']] as [number, string][],
  change: [[-400, '#1d4e89'], [-60, '#6fa8dc'], [-5, '#d9dde2'], [5, '#d9dde2'], [60, '#f4a582'], [400, '#b2182b']] as [number, string][],
  idle: '#c5cbd3', closed: '#1b1f24', works: '#7048e8', highlight: '#15aabf', gateway: '#343a40',
};
const ramp = (stops: [number, string][], fallback: number): maplibregl.ExpressionSpecification =>
  ['interpolate', ['linear'], ['coalesce', ['feature-state', 'v'], fallback], ...stops.flat()] as maplibregl.ExpressionSpecification;
const delayColor = ramp(PALETTE.delay, 1);
const changeColor = ramp(PALETTE.change, 0);
const gradient = (stops: [number, string][]) => `linear-gradient(to right,${[...new Set(stops.map((s) => s[1]))].join(',')})`;
const legends: Record<ColorMode, [string, string, string[]]> = {
  delay: ['Zpomalení oproti volnému toku', gradient(PALETTE.delay), ['volný tok', '+6 %', '+15 %', '+50 %', '2,5×']],
  change: ['Změna intenzity oproti stavu bez uzavírek', gradient(PALETTE.change), ['−400', '−60', '0', '+60', '+400 voz/h']],
};

map.on('load', () => {
  map.addSource('roads', { type: 'geojson', data: roads });
  map.addSource('closed', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addSource('works', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addSource('highlight', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addSource('counts', {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: data.stations.flatMap((c, k) => (c.role === 'model' ? [] : [{
      type: 'Feature' as const, id: k, properties: { name: c.name, source: c.source, role: c.role },
      geometry: { type: 'Point' as const, coordinates: [c.lon, c.lat] } }])) },
  });
  map.addSource('gateways', {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: data.centroids.filter((c) => c.gateway).map((c) => ({
      type: 'Feature', properties: { name: c.name }, geometry: { type: 'Point', coordinates: [c.lon, c.lat] } })) },
  });

  map.addLayer({
    id: 'roads', type: 'line', source: 'roads',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['case', ['>', ['coalesce', ['feature-state', 'f'], 0], 1], delayColor, PALETTE.idle],
      'line-width': ['interpolate', ['linear'], ['coalesce', ['feature-state', 'f'], 0], 0, 0.6, 300, 2, 1000, 4.5, 3000, 9],
      'line-offset': ['interpolate', ['linear'], ['zoom'], 12, ['*', ['get', 'offset'], 1], 16, ['*', ['get', 'offset'], 4]],
    },
  });
  map.addLayer({
    id: 'works', type: 'line', source: 'works', layout: { 'line-cap': 'round' },
    paint: { 'line-color': PALETTE.works, 'line-width': 10, 'line-opacity': 0.45 },
  });
  map.addLayer({
    id: 'highlight', type: 'line', source: 'highlight', layout: { 'line-cap': 'round' },
    paint: { 'line-color': PALETTE.highlight, 'line-width': 11, 'line-opacity': 0.5 },
  });
  map.addLayer({
    id: 'closed-casing', type: 'line', source: 'closed', layout: { 'line-cap': 'round' },
    paint: { 'line-color': '#fff', 'line-width': 8 },
  });
  map.addLayer({
    id: 'closed', type: 'line', source: 'closed',
    paint: { 'line-color': PALETTE.closed, 'line-width': 4.5, 'line-dasharray': [1.2, 0.8] },
  });
  map.addLayer({ id: 'roads-hit', type: 'line', source: 'roads', paint: { 'line-width': 14, 'line-opacity': 0 } });
  map.addLayer({
    id: 'gateways', type: 'circle', source: 'gateways',
    paint: { 'circle-radius': 5, 'circle-color': PALETTE.gateway, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 },
  });
  const sourceColor: maplibregl.ExpressionSpecification = ['match', ['get', 'source'],
    'enclod', SOURCE_COLORS.enclod, 'invipo', SOURCE_COLORS.invipo, 'rsd', SOURCE_COLORS.rsd, SOURCE_COLORS.telraam];
  map.addLayer({
    id: 'counts', type: 'circle', source: 'counts',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 3.5, 15, 7],
      'circle-color': ['case', ['==', ['get', 'role'], 'calibration'], sourceColor, '#fff'],
      'circle-stroke-color': ['case', ['==', ['get', 'role'], 'calibration'], '#fff', ['==', ['get', 'role'], 'excluded'], '#9e9e9e', sourceColor],
      'circle-stroke-width': ['case', ['==', ['get', 'role'], 'calibration'], 1.5, 3],
      'circle-opacity': ['case', ['boolean', ['feature-state', 'measured'], true], 1, 0.25],
      'circle-stroke-opacity': ['case', ['boolean', ['feature-state', 'measured'], true], 1, 0.25],
    },
  });

  const hover = new maplibregl.Popup({ closeButton: false, closeOnClick: false, maxWidth: '280px' });
  for (const layer of ['roads-hit', 'counts', 'gateways']) {
    map.on('mouseenter', layer, () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; hover.remove(); });
  }
  map.on('mousemove', 'roads-hit', (ev: MapLayerMouseEvent) => {
    if (map.queryRenderedFeatures(ev.point, { layers: ['counts', 'gateways', ...viz.HIT_LAYERS] }).length) return;
    const i = Number(ev.features![0].id);
    hover.setLngLat(ev.lngLat).setHTML(roadInfo(i)).addTo(map);
  });
  map.on('mousemove', 'counts', (ev: MapLayerMouseEvent) => {
    hover.setLngLat(ev.lngLat).setHTML(countInfo(Number(ev.features![0].id))).addTo(map);
  });
  map.on('mousemove', 'gateways', (ev: MapLayerMouseEvent) => {
    hover.setLngLat(ev.lngLat).setHTML('<div class="pop-title">Vstup do modelu</div>Zde vjíždějí a vyjíždějí cesty z okolí Olomouce.').addTo(map);
  });
  map.on('click', 'roads-hit', (ev: MapLayerMouseEvent) => {
    if (map.queryRenderedFeatures(ev.point, { layers: ['counts', 'gateways', ...viz.HIT_LAYERS] }).length) return;
    const i = Number(ev.features![0].id);
    if (pickingWorks) toggleWork(segmentOf(i));
    else toggleSegment(segmentOf(i));
    hover.setLngLat(ev.lngLat).setHTML(roadInfo(i)).addTo(map);
  });

  viz.init(map, data);
  updateTransit = attachTransit(map);
  refreshTransit();
  solve();
});

// ---------- rendering ----------
const currentFlows = () => (closedSegments.size ? scenario?.flows : baseline?.flows);

function render() {
  if (!map.getSource('roads')) return;
  data.stations.forEach((s, k) => { if (s.role !== 'model') map.setFeatureState({ source: 'counts', id: k }, { measured: s.hourly[hour] != null }); });
  const flows = currentFlows();
  if (!flows) return renderStats();
  viz.update({ flows, closed: closedEdges() });
  for (let i = 0; i < E; i++) {
    const f = flows[i];
    const v = colorMode === 'delay' ? linkTime(net, i, f) / net.t0[i] : f - (baseline?.flows[i] ?? f);
    map.setFeatureState({ source: 'roads', id: i }, { f: colorMode === 'change' ? Math.max(f, Math.abs(v)) : f, v });
  }
  renderStats();
}

/** Impact summary: network totals (scenario vs. all roads open) and the most affected streets. */
function renderStats() {
  const meanMin = (s?: Snapshot) => (s && s.servedTrips > 0 ? (s.totalVehHours * 60) / s.servedTrips : NaN);
  const compare = closedSegments.size > 0;
  const scen = compare ? scenario : baseline;
  const kpis: [string, (s?: Snapshot) => number, number, string][] = [
    ['Celkový čas v síti', (s) => s?.totalVehHours ?? NaN, 0, 'voz·h'],
    ['Průměrná doba jízdy', meanMin, 1, 'min'],
    ['Cesty bez možné trasy', (s) => s?.unservedTrips ?? NaN, 0, 'jízd/h'],
  ];
  const show = (x: number, digits: number) => (Number.isFinite(x) ? fmt(x, digits) : '…');
  $('#kpis').innerHTML = kpis.map(([label, get, digits, unit]) => {
    const a = get(baseline), b = get(scen);
    if (!compare) {
      return `<div class="kpi"><div class="kpi-label">${label}</div><div class="kpi-value">${show(a, digits)} <small>${unit}</small></div></div>`;
    }
    const d = Math.round((b - a) * 10 ** digits) / 10 ** digits;
    const cls = !Number.isFinite(d) || d === 0 ? '' : d > 0 ? 'worse' : 'better';
    const pct = Number.isFinite(d) && a > 0 && d !== 0 ? ` (${signed((100 * d) / a, 1)} %)` : '';
    return `<div class="kpi"><div class="kpi-label">${label}</div>` +
      `<div class="kpi-value ${cls}">${Number.isFinite(d) ? signed(d, digits) : '…'} <small>${unit}</small></div>` +
      `<div class="kpi-sub">${show(a, digits)} → ${show(b, digits)}${pct}</div></div>`;
  }).join('');
  const trips = baseline ? fmt(baseline.servedTrips + baseline.unservedTrips) : '…';
  $('#impact-note').textContent = compare
    ? `Rozdíl proti stavu bez uzavírek, ${hourLabel(hour)}. Celkem ${trips} jízd autem za hodinu.`
    : `Výchozí stav, všechny silnice otevřené, ${hourLabel(hour)}. Celkem ${trips} jízd autem za hodinu. Uzavřete úsek v mapě a uvidíte rozdíl.`;
  renderAffected();
  renderFit();
}

/** Named streets with the largest one-direction flow change (streets with a closure themselves excluded). */
function renderAffected() {
  const box = $('#affected-box');
  if (!closedSegments.size || !baseline || !scenario) { box.hidden = true; return; }
  const closedNames = new Set([...closedSegments].map((s) => data.edges[s].name));
  const best = new Map<string, { d: number; edge: number }>();
  for (let i = 0; i < E; i++) {
    const name = data.edges[i].name;
    if (!name || closedNames.has(name)) continue;
    const d = scenario.flows[i] - baseline.flows[i];
    const cur = best.get(name);
    if (!cur || Math.abs(d) > Math.abs(cur.d)) best.set(name, { d, edge: i });
  }
  const top = [...best].filter(([, v]) => Math.abs(v.d) >= 20).sort((a, b) => Math.abs(b[1].d) - Math.abs(a[1].d)).slice(0, 6);
  box.hidden = false;
  const list = $('#affected');
  if (!top.length) { list.innerHTML = '<li class="empty">Žádná ulice se nezměnila o víc než 20 voz/h.</li>'; return; }
  const max = Math.abs(top[0][1].d);
  list.innerHTML = '';
  for (const [name, { d, edge }] of top) {
    const dir = d > 0 ? 'up' : 'down';
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'row-btn';
    btn.setAttribute('aria-label', `${name}: ${signed(d, 0)} vozidel za hodinu. Ukázat v mapě.`);
    btn.innerHTML = `<span class="name">${esc(name)}</span><span class="bar" aria-hidden="true"><i class="${dir}" style="width:${(Math.abs(d) / max) * 100}%"></i></span>` +
      `<span class="num ${dir}">${signed(d, 0)}</span>`;
    btn.onclick = () => flyTo([segmentOf(edge)]);
    li.append(btn);
    list.append(li);
  }
}

/** How well the all-roads-open model matches the counts measured in the selected hour (GEH < 5 = good match). */
function renderFit() {
  const flows = baseline?.flows;
  const out = $('#fit');
  if (scale !== 1) { out.innerHTML = '<p class="note">Shoda se počítá jen pro 100 % kalibrované poptávky (viz Pokročilé).</p>'; return; }
  if (!flows) { out.innerHTML = '<p class="note">Počítám…</p>'; return; }
  const row = (role: StationJson['role'], label: string, help: string) => {
    const ks = data.stations.flatMap((st, k) => (st.role === role && st.hourly[hour] != null ? [k] : []));
    if (!ks.length) return '';
    const g = ks.map((k) => geh(modelled(data.stations[k], flows), data.stations[k].hourly[hour]!)).sort((a, b) => a - b);
    const good = g.filter((x) => x < 5).length;
    const median = g.length % 2 ? g[(g.length - 1) / 2] : (g[g.length / 2 - 1] + g[g.length / 2]) / 2;
    return `<div class="fit-row"><span>${label}</span><span class="fit-count">${good} z ${ks.length}</span>` +
      `<span class="bar" aria-hidden="true"><i style="width:${(good / ks.length) * 100}%"></i></span>` +
      `<span class="fit-sub">${help} Medián GEH ${fmt(median, 1)}.</span></div>`;
  };
  const rows = row('calibration', 'Kalibrační stanice s GEH < 5', 'Model byl na tato místa nastaven.') +
    row('validation', 'Kontrolní stanice s GEH < 5', 'Nezávislé sčítání ŘSD a Telraam, při kalibraci nepoužité.');
  out.innerHTML = rows
    ? rows + `<p class="note">Stav bez uzavírek, ${hourLabel(hour)}${mode === 'so' ? ', systémové optimum' : ''}. GEH pod 5 je běžné kritérium ` +
      'dobré shody hodinových intenzit. Model vystihuje rozložení provozu v síti, na jednotlivých místech se může výrazně lišit – ' +
      'detail ukáže bod v mapě.</p>'
    : `<p class="note">Pro ${hourLabel(hour)} nejsou k dispozici žádná měření.</p>`;
}

function renderLegend() {
  const [title, bar, labels] = legends[colorMode];
  $('#legend').innerHTML = `<p class="legend-title">${title}</p><div class="legend-bar" style="background:${bar}"></div>` +
    `<div class="legend-labels">${labels.map((l) => `<span>${l}</span>`).join('')}</div>` +
    '<ul class="legend-items">' +
    '<li><span class="swatch-width" aria-hidden="true"></span>Šířka čáry = intenzita</li>' +
    `<li><span class="swatch-line dashed" style="border-color:${PALETTE.closed}" aria-hidden="true"></span>Uzavřený úsek</li>` +
    `<li><span class="swatch-line" style="border-color:${PALETTE.works};opacity:.6" aria-hidden="true"></span>Plánovaná stavební práce</li>` +
    `<li><span class="swatch-line" style="border-color:${PALETTE.highlight};opacity:.6" aria-hidden="true"></span>Přínosná uzavírka (optimalizace)</li>` +
    '</ul>';
}

function roadInfo(i: number) {
  const e = data.edges[i];
  const flows = currentFlows();
  const f = flows?.[i] ?? 0;
  const speed = (e.len / linkTime(net, i, f)) * 3.6;
  const free = (e.len / net.t0[i]) * 3.6;
  const base = baseline?.flows[i];
  const seg = segmentOf(i);
  const closed = closedSegments.has(seg);
  const planned = works.includes(seg);
  return `<div class="pop-title">${esc(e.name || 'Bez názvu')}</div><span class="muted">${esc(hwyLabel(e.hwy))}${e.signal ? ' · světelná signalizace' : ''}</span><br>` +
    (closed ? '<span class="tag">Uzavřeno</span><br>'
      : `${fmt(f)} voz/h v tomto směru (kapacita ${fmt(e.cap)})<br>Rychlost ${fmt(speed)} km/h (volný tok ${fmt(free)} km/h)<br>`) +
    (base !== undefined && closedSegments.size ? `Bez uzavírek: ${fmt(base)} voz/h<br>` : '') +
    (planned ? '<span class="tag works">Plánovaná stavební práce</span><br>' : '') +
    `<span class="muted">${pickingWorks
      ? (planned ? 'Kliknutím odeberete z plánovaných prací' : 'Kliknutím přidáte do plánovaných prací')
      : (closed ? 'Kliknutím úsek znovu otevřete' : 'Kliknutím úsek uzavřete')}</span>`;
}

const SOURCE_COLORS = { invipo: '#1c7ed6', enclod: '#0b7285', rsd: '#862e9c', telraam: '#495057' } as const;
const SOURCE_LABELS = {
  enclod: 'Sčítač EnCLOD', invipo: 'Detektory světelné signalizace (Invipo)', rsd: 'Celostátní sčítání dopravy ŘSD 2025', telraam: 'Kamera Telraam',
  citymodel: 'Dopravní model města 2025',
} as const;
const SOURCE_SHORT = { invipo: 'Detektory SSZ (Invipo)', enclod: 'Sčítače EnCLOD', rsd: 'Sčítání ŘSD', telraam: 'Telraam' } as const;
const ROLE_LABELS = { calibration: 'použito pro kalibraci', validation: 'kontrolní, při kalibraci nepoužito', excluded: 'nepoužito (vjezd na parkoviště)', model: 'výstup dopravního modelu města, ne sčítání' } as const;

$('#station-legend').innerHTML = '<p class="legend-title">Sčítací místa</p><ul class="legend-items">' +
  (Object.keys(SOURCE_SHORT) as (keyof typeof SOURCE_SHORT)[]).map((k) =>
    `<li><span class="dot" style="background:${SOURCE_COLORS[k]};border-color:${SOURCE_COLORS[k]}" aria-hidden="true"></span>${SOURCE_SHORT[k]}</li>`).join('') +
  `<li><span class="dot" style="background:${PALETTE.gateway};border-color:#fff;box-shadow:0 0 0 1px ${PALETTE.gateway}" aria-hidden="true"></span>Vstup do modelu (okolí)</li></ul>` +
  '<p class="legend-note">Plný bod = kalibrace, prázdný = kontrolní měření, bledý = v této hodině bez dat.</p>';
renderLegend();
if (matchMedia('(max-width: 800px)').matches) $('#legend-card').removeAttribute('open');

/** Measured weekday profile with the selected hour marked. */
function sparkline(values: (number | null)[]) {
  const max = Math.max(1, ...values.map((v) => v ?? 0));
  const bars = values.map((v, h) => {
    const height = v == null ? 0 : (v / max) * 28;
    return `<rect x="${h * 9}" y="${30 - height}" width="7" height="${height}" fill="${h === hour ? '#0b5cad' : '#b8c0c8'}"/>`;
  }).join('');
  return `<svg width="216" height="32" role="img" aria-label="Naměřená vozidla za hodinu, 0–23 h">${bars}</svg>`;
}

function countInfo(k: number) {
  const c = data.stations[k];
  const flows = currentFlows();
  const measured = c.hourly[hour];
  const model = flows ? modelled(c, flows) : NaN;
  let speed = NaN;
  if (flows) {
    const es = stationEdges(c, flows);
    const f = es.reduce((sum, i) => sum + flows[i], 0);
    speed = f > 0 ? es.reduce((sum, i) => sum + flows[i] * (data.edges[i].len / linkTime(net, i, flows[i])) * 3.6, 0) / f : NaN;
  }
  const dir = c.mode === 'sum' ? 'oba směry' : 'jeden směr';
  return `<div class="pop-title">${esc(c.name)}</div><span class="muted">${SOURCE_LABELS[c.source]} · ${ROLE_LABELS[c.role]}</span><br>` +
    (measured != null ? `Naměřeno ${fmt(measured)} voz/h (${dir}), ${hourLabel(hour)}<br>` : `Bez měření pro ${hourLabel(hour)}<br>`) +
    `Model ${Number.isFinite(model) ? fmt(model) : '…'} voz/h` +
    (measured != null && Number.isFinite(model) ? ` · GEH ${fmt(geh(model, measured), 1)}` : '') + '<br>' +
    (hour === 7 && c.speed7 != null ? `Naměřená rychlost ≈ ${fmt(c.speed7)} km/h (3 rychlostní pásma); model ${Number.isFinite(speed) ? fmt(speed) : '–'} km/h<br>` : '') +
    sparkline(c.hourly) + (c.note ? `<br><span class="muted">${esc(c.note)}</span>` : '');
}

// ---------- interaction ----------
function toggleSegment(s: number) {
  if (closedSegments.has(s)) closedSegments.delete(s);
  else closedSegments.add(s);
  closuresChanged();
}

/** Replace all closures (used by the optimiser's "Show" buttons). */
function setClosures(segs: number[]) {
  closedSegments.clear();
  for (const s of segs) closedSegments.add(s);
  closuresChanged();
}

function closuresChanged() {
  const features = [...closedSegments].map((i) => roads.features[i]);
  (map.getSource('closed') as GeoJSONSource).setData({ type: 'FeatureCollection', features });
  renderClosedList();
  refreshTransit();
  updateHint();
  solve();
}

function updateHint() {
  const hint = $('#map-hint');
  hint.hidden = !pickingWorks && closedSegments.size > 0;
  hint.textContent = pickingWorks ? 'Plánování prací: klikněte na silnice, kde se bude stavět.' : 'Klikněte na silnici v mapě a uzavřete ji.';
}

function renderClosedList() {
  const list = $('#closed');
  $<HTMLButtonElement>('#reopen-all').disabled = closedSegments.size === 0;
  if (!closedSegments.size) {
    list.innerHTML = '<li class="empty">Zatím žádné. Klikněte na silnici v mapě.</li>';
    return;
  }
  list.innerHTML = '';
  for (const s of closedSegments) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="closed-mark" aria-hidden="true"></span><span class="name">${esc(roadName(s))}</span>`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Otevřít';
    btn.setAttribute('aria-label', 'Znovu otevřít ' + roadName(s));
    btn.onclick = () => toggleSegment(s);
    li.append(btn);
    list.append(li);
  }
}

$('#reopen-all').onclick = () => setClosures([]);
document.querySelectorAll<HTMLInputElement>('input[name=mode]').forEach((el) =>
  el.addEventListener('change', () => { mode = el.value as 'ue' | 'so'; baseline = undefined; solve(); }));
document.querySelectorAll<HTMLInputElement>('input[name=color]').forEach((el) =>
  el.addEventListener('change', () => {
    colorMode = el.value as ColorMode;
    map.setPaintProperty('roads', 'line-color',
      ['case', ['>', ['coalesce', ['feature-state', 'f'], 0], 1], colorMode === 'delay' ? delayColor : changeColor, PALETTE.idle]);
    renderLegend();
    render();
  }));
const hourInput = $<HTMLInputElement>('#hour');
hourInput.value = String(hour);
$('#hour-out').textContent = hourLabel(hour);
hourInput.setAttribute('aria-valuetext', hourLabel(hour));
hourInput.addEventListener('input', () => {
  $('#hour-out').textContent = hourLabel(+hourInput.value);
  hourInput.setAttribute('aria-valuetext', hourLabel(+hourInput.value));
});
hourInput.addEventListener('change', () => { hour = +hourInput.value; baseline = undefined; refreshTransit(); render(); solve(); });
const scaleInput = $<HTMLInputElement>('#scale');
scaleInput.addEventListener('input', () => ($('#scale-out').textContent = Math.round(+scaleInput.value * 100) + ' %'));
scaleInput.addEventListener('change', () => { scale = +scaleInput.value; baseline = undefined; solve(); });

/** Simulation status: short live text in the impact header, details below, busy chip on the map. */
function setStatus(state: 'busy' | 'done' | 'warn' | 'error', text: string, detail = '') {
  const el = $('#status');
  if (el.textContent !== text) el.textContent = text;
  el.dataset.state = state;
  $('#status-detail').textContent = detail;
  $('#busy').hidden = state !== 'busy';
  $('#busy-text').textContent = text;
  $('#impact').setAttribute('aria-busy', String(state === 'busy'));
}

type Fit = { n: number; gehUnder5: number; gehUnder5ci95?: [number, number]; medianGeh: number };
const cal = data.meta.calibration as {
  level: { internal: number; external: number }; final07: Fit; validation07: Fit; crossValidated07?: Fit;
  cityModelTargets?: number;
} | undefined;
const junctions = data.meta.junctions;
const pct = (x: number) => Math.round(100 * x);
const fitText = (f: Fit) => `${f.gehUnder5} z ${f.n} s GEH < 5` +
  (f.gehUnder5ci95 ? ` (95% interval ${pct(f.gehUnder5ci95[0])}–${pct(f.gehUnder5ci95[1])} %)` : '') + `, medián GEH ${fmt(f.medianGeh, 1)}`;
$('#about').innerHTML =
  '<p>Statické přidělení dopravy na síť (Frank–Wolfe, uživatelská rovnováha) na silniční síti OpenStreetMap: celé město a hlavní silnice ' +
  'do 25 km, aby auta zvenku vjížděla do města po silnici, kterou by opravdu použila. ' +
  (junctions
    ? `Křižovatky mají pevná zdržení podle řízení a směru (se světly ${fmt(12 * junctions.delayScale, 0)}–${fmt(18 * junctions.delayScale, 0)} s, ` +
      'vedlejší silnice, přednost zprava, kruhové objezdy); otáčení a odbočení zakázaná v OSM se nepoužijí. ' +
      (junctions.akcelikJ ? 'Vjezdy se světelnou signalizací mají zdržení podle Akçelika (roste s frontou nad kapacitou). ' : '')
    : 'Funkce zdržení BPR (α = 0,15, β = 4). ') +
  'Kapacita vjezdu se světly 1 800 voz/h na pruh × 0,45 podíl zelené (inženýrský odhad), u vjezdů s detektory Invipo nejméně podle naměřených pruhů a provozu.</p>' +
  '<p><b>Uživatelská rovnováha:</b> žádný řidič si nezkrátí cestu změnou trasy. <b>Systémové optimum:</b> nejmenší celkový počet vozidlohodin.</p>' +
  '<p><b>Cesty 7–8 h.</b> Pohyby do a z města a tranzit: data Vodafone (pracovní dny, říjen–listopad 2022) přepočtená na Sčítání 2021, 30 vnějších zón. ' +
  'Uvnitř města gravitační model; auta vjíždějí a vyjíždějí tam, kde jsou budovy a parkoviště (OpenStreetMap, plocha podlaží), nikdy ne mezi detektorem a křižovatkou. ' +
  (cal
    ? `Úrovně podle sčítání: cesty uvnitř města × ${fmt(cal.level.internal, 2)}, přes hranici × ${fmt(cal.level.external, 2)}. ` +
      'Matice pak upravena podle sčítání (Spiess 1990, každá dvojice zón ⅓–3×)' +
      (cal.cityModelTargets ? `, s nízkou vahou i podle ${cal.cityModelTargets} úseků z dopravního modelu města 2025` : '') +
      '; počet kroků zvolen křížovou validací.</p>' +
      (cal.crossValidated07 ? `<p><b>Shoda 7–8 h, křížová validace</b> (každé sčítací místo předpovězeno bez své křižovatky): ${fitText(cal.crossValidated07)}. ` : '<p>') +
      `<b>Nezávislá kontrola</b> (celé vynechané křižovatky Invipo, úseky ŘSD, Telraam – do kalibrace ani výběru modelu nevstupují): ${fitText(cal.validation07)}.</p>`
    : 'Zatím nekalibrováno.</p>') +
  '<p><b>Ostatní hodiny:</b> poptávka = a · (cesty 7–8 h) + b · (tytéž cesty zpáteční), a, b nastaveny podle sčítání v dané hodině. ' +
  'Trasy uvnitř města jsou odhad, ne pozorování – dopady uzavírek berte jako orientační.</p><p>Zdroje dat: ' +
  data.meta.sources.map((u) => (u.startsWith('http') ? `<a href="${u.split(' ')[0]}" target="_blank" rel="noopener">${new URL(u.split(' ')[0]).hostname}</a>` : esc(u))).join(', ') + '.</p>';

// ---------- closure optimiser ----------
const optimizer = new Worker(new URL('./optimizer.worker.ts', import.meta.url), { type: 'module' });
optimizer.postMessage({ type: 'init', data } satisfies OptimizerRequest);
let optId = 0;
let pickingWorks = false;
let works: number[] = [];
const MAX_WORKS = 12;
const signed = (x: number, digits = 1) => (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(Math.abs(x), digits);
const deltaClass = (x: number, tol: number) => (x < -tol ? 'better' : x > tol ? 'worse' : '');

function setHighlight(segs: number[]) {
  (map.getSource('highlight') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: segs.map((s) => roads.features[s]) });
}

function startTask(req: OptimizerRequest) {
  optimizer.postMessage(req);
  $('#opt-progress').hidden = false;
  $<HTMLProgressElement>('#opt-bar').removeAttribute('value');
  $('#opt-label').textContent = 'Spouštím…';
  $<HTMLButtonElement>('#run-search').disabled = true;
  $<HTMLButtonElement>('#run-plan').disabled = true;
}
function endTask() {
  $('#opt-progress').hidden = true;
  $<HTMLButtonElement>('#run-search').disabled = false;
  renderWorks();
}

optimizer.onmessage = (e: MessageEvent<OptimizerResponse>) => {
  const msg = e.data;
  if (msg.id !== optId) return;
  if (msg.type === 'progress') {
    const bar = $<HTMLProgressElement>('#opt-bar');
    bar.max = Math.max(1, msg.total);
    bar.value = msg.done;
    $('#opt-label').textContent = msg.label;
  } else if (msg.type === 'search') {
    renderSearch(msg.baseVehHours, msg.ueSoGap, msg.candidates, msg.available, msg.final);
    if (msg.final) endTask();
  } else if (msg.type === 'plan') {
    renderPlan(msg.result);
    endTask();
  } else {
    endTask();
    $('#opt-label').textContent = 'Chyba: ' + msg.message;
    $('#opt-progress').hidden = false;
  }
};

$('#opt-cancel').onclick = () => {
  optId++;
  optimizer.postMessage({ type: 'cancel', id: optId } satisfies OptimizerRequest);
  endTask();
};

// Tabs (WAI-ARIA tabs pattern: roving tabindex, arrow keys switch tabs)
const tabs = [['#tab-search-btn', '#tab-search'], ['#tab-plan-btn', '#tab-plan']] as const;
function selectTab(btn: string) {
  for (const [b, p] of tabs) {
    const on = b === btn;
    $(b).setAttribute('aria-selected', String(on));
    $(b).tabIndex = on ? 0 : -1;
    $(p).hidden = !on;
  }
  if (btn !== '#tab-plan-btn' && pickingWorks) setPicking(false);
}
tabs.forEach(([btn], k) => {
  $(btn).onclick = () => selectTab(btn);
  $(btn).onkeydown = (ev) => {
    if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
    const next = tabs[(k + (ev.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length][0];
    selectTab(next);
    $(next).focus();
  };
});

// --- search for closures that lower total travel time ---
$('#run-search').onclick = () => {
  const topK = Math.max(1, Math.min(300, Math.round(+$<HTMLInputElement>('#topk').value || 30)));
  $('#search-summary').textContent = '';
  $('#search-results').innerHTML = '';
  setHighlight([]);
  startTask({ type: 'search', id: ++optId, hour, scale, topK });
};

function renderSearch(base: number, gap: number, cands: Candidate[], available: number, final: boolean) {
  const tol = Math.max(0.1, base * 3e-4);
  const helpful = cands.filter((c) => c.cost < -tol && c.deltaUnserved <= 0);
  const pct = (gap / base) * 100;
  $('#search-summary').innerHTML =
    `${hourLabel(hour)}, ${Math.round(scale * 100)} % poptávky: celkem ${fmt(base)} voz·h. Systémové optimum by ušetřilo ` +
    `≈ ${fmt(Math.max(0, gap), 1)} voz·h (${fmt(pct, 2)} %) – víc nemůže ušetřit žádná kombinace uzavírek.<br>` +
    (available === 0 || gap < tol
      ? '<b>Uzavírky zde nepomohou:</b> trasy řidičů jsou prakticky stejné jako systémové optimum. ' +
        (available ? `Potvrzuje to ${cands.length} otestovaných úseků. ` : '') + 'Zkuste vyšší poptávku.'
      : `Otestováno ${cands.length} z ${available} kandidátů${final ? '' : ' (průběžně)'}. ` +
        (helpful.length
          ? `<b class="better">${helpful.length} ${plural(helpful.length, 'uzavírka zkracuje', 'uzavírky zkracují', 'uzavírek zkracuje')} celkový čas.</b>`
          : final ? '<b>Žádná celkový čas nezkracuje</b> – každá testovaná uzavírka situaci zhorší nebo nezmění.' : ''));
  const list = $('#search-results');
  list.innerHTML = '';
  for (const c of cands.slice(0, 30)) {
    const li = document.createElement('li');
    li.innerHTML =
      `<span class="name" title="${esc(roadName(c.segment))}">${esc(roadName(c.segment))}</span>` +
      `<span class="num ${deltaClass(c.cost, tol)}" title="Změna celkových vozidlohodin ve zvolené hodině">${signed(c.cost)} voz·h</span>` +
      (c.deltaUnserved > 0 ? `<span class="num worse" title="Cesty bez možné trasy">${fmt(c.deltaUnserved)} bez trasy</span>` : '');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Ukázat';
    btn.setAttribute('aria-label', 'Uzavřít ' + roadName(c.segment) + ' v mapě');
    btn.onclick = () => { setClosures([c.segment]); flyTo([c.segment]); };
    li.append(btn);
    list.append(li);
  }
  setHighlight(helpful.map((c) => c.segment));
}

function flyTo(segs: number[]) {
  const pts = segs.flatMap((s) => data.edges[s].coords);
  if (!pts.length) return;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 120, maxZoom: 15.5, duration: 600 });
}

// --- Road-works planning ---
function setPicking(on: boolean) {
  pickingWorks = on;
  const b = $('#pick-works');
  b.setAttribute('aria-pressed', String(on));
  b.textContent = on ? 'Hotovo' : 'Přidat práce kliknutím v mapě';
  updateHint();
}
$('#pick-works').onclick = () => setPicking(!pickingWorks);

function toggleWork(s: number) {
  if (works.includes(s)) works = works.filter((w) => w !== s);
  else if (works.length >= MAX_WORKS) {
    $('#plan-results').innerHTML = `<p class="note worse">Nejvýše ${MAX_WORKS} prací – počet dvojic k simulaci rychle roste.</p>`;
    return;
  } else works.push(s);
  worksChanged();
}

function worksChanged() {
  (map.getSource('works') as GeoJSONSource).setData({ type: 'FeatureCollection', features: works.map((w) => roads.features[w]) });
  $('#plan-results').innerHTML = '';
  renderWorks();
}

function renderWorks() {
  const list = $('#works');
  const busy = !$('#opt-progress').hidden;
  $<HTMLButtonElement>('#run-plan').disabled = busy || works.length < 1;
  $<HTMLButtonElement>('#clear-works').disabled = works.length === 0;
  if (!works.length) { list.innerHTML = '<li class="empty">Zatím žádné práce.</li>'; return; }
  list.innerHTML = '';
  for (const s of works) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="name">${esc(roadName(s))}</span>`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Odebrat';
    btn.setAttribute('aria-label', 'Odebrat ' + roadName(s) + ' z plánovaných prací');
    btn.onclick = () => toggleWork(s);
    li.append(btn);
    list.append(li);
  }
  const pairs = (works.length * (works.length - 1)) / 2;
  const note = document.createElement('li');
  note.className = 'empty';
  note.textContent = `Prací: ${works.length} → simulací: ${works.length + pairs} (každá samostatně i v dvojicích).`;
  list.append(note);
}

$('#clear-works').onclick = () => { works = []; worksChanged(); };
$('#run-plan').onclick = () => {
  setPicking(false);
  const phases = Math.max(1, Math.min(12, Math.round(+$<HTMLInputElement>('#phases').value || 2)));
  $('#plan-results').innerHTML = '';
  startTask({ type: 'plan', id: ++optId, hour, scale, works: [...works], phases });
};

function renderPlan(r: PlanResult) {
  const planned = r.allAtOnce.works;
  const total = (ph: Phase[]) => ph.reduce((s, p) => s + p.actual, 0);
  const stranded = (ph: Phase[]) => ph.reduce((s, p) => s + Math.max(0, p.deltaUnserved), 0);
  const out = $('#plan-results');
  out.innerHTML = '';
  const head = document.createElement('p');
  head.className = 'note';
  head.textContent = 'Doporučený plán, simulovaný po etapách: vozidlohodiny navíc za hodinu, dokud etapa probíhá ' +
    `(uživatelská rovnováha, ${hourLabel(hour)}, ${Math.round(scale * 100)} % poptávky; etapy stejně dlouhé).`;
  out.append(head);

  r.phases.forEach((p, k) => {
    const box = document.createElement('div');
    box.className = 'phase';
    box.innerHTML =
      `<div class="phase-head"><span>Etapa ${k + 1}</span><span class="num ${deltaClass(p.actual, 0.1)}">${signed(p.actual)} voz·h</span></div>` +
      `<ul>${p.works.map((w) => `<li>${esc(roadName(w))}</li>`).join('')}</ul>` +
      (p.deltaUnserved > 0 ? `<p class="note worse">${fmt(p.deltaUnserved)} cest/h bez možné trasy</p>` : '') +
      `<p class="note">Odhad z dvojic ${signed(p.predicted)} voz·h</p>`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Ukázat v mapě';
    btn.onclick = () => { setClosures(p.works); flyTo(p.works); };
    box.append(btn);
    out.append(box);
  });
  if (r.phases.length < r.inOrder.length) {
    const p = document.createElement('p');
    p.className = 'note';
    p.textContent = `Použito jen ${r.phases.length} ${plural(r.phases.length, 'etapa', 'etapy', 'etap')}: provést tyto práce současně vyjde lépe než je rozložit ` +
      '(např. sousední úseky jedné silnice – po uzavření jednoho z nich už provoz silnici opustil).';
    out.append(p);
  }

  const cmp = document.createElement('table');
  cmp.className = 'compare';
  const row = (label: string, ph: Phase[]) =>
    `<tr><th scope="row">${label}</th><td>${signed(total(ph))} voz·h</td><td>${stranded(ph) ? fmt(stranded(ph)) + ' bez trasy' : ''}</td></tr>`;
  cmp.innerHTML = `<thead><tr><th scope="col">Součet za etapy</th><th scope="col">Čas navíc</th><th scope="col"><span class="visually-hidden">Cesty bez trasy</span></th></tr></thead><tbody>` +
    row('Doporučený plán', r.phases) + row('Rozdělení podle pořadí', r.inOrder) + row('Vše najednou (1 etapa)', [r.allAtOnce]) + '</tbody>';
  out.append(cmp);

  // Strongest interactions, to explain the plan.
  const pairs: [number, number, number][] = [];
  for (let a = 0; a < planned.length; a++) for (let b = a + 1; b < planned.length; b++) pairs.push([a, b, r.pair[a][b]]);
  const strong = pairs.filter((p) => Math.abs(p[2]) > 0.05).sort((x, y) => Math.abs(y[2]) - Math.abs(x[2])).slice(0, 5);
  const note = document.createElement('p');
  note.className = 'note';
  note.innerHTML = strong.length
    ? '<b>Nejsilnější interakce</b> (čas navíc, když běží obě současně, nad součet každé zvlášť):<br>' +
      strong.map(([a, b, v]) => `${esc(roadName(planned[a]))} + ${esc(roadName(planned[b]))}: <span class="${v > 0 ? 'worse' : 'better'}">${signed(v)} voz·h</span>`).join('<br>')
    : 'Mezi pracemi nejsou významné interakce: každá ovlivňuje dopravu nezávisle.';
  out.append(note);
}
