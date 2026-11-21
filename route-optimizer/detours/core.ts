/**
 * Detour computation (docs/detour-recommender.md §6). Valhalla itself shows how each category drives through the
 * closure (so turn bans, split carriageways and one-ways come for free); the detour then runs between points on that
 * real route just before and after the closure, with the closed road excluded.
 */
import { closureKey } from './client.ts';
import { along, bearing, decodePolyline, length, longestRun, offset, overlap, squares, trimmed, walk } from './geo.ts';
import { COSTING, route, type ValhallaTrip } from './valhalla.ts';
import {
  CATEGORIES, PROFILE_VERSION, type Category, type CategoryResult, type ClosureSegment, type DetourLeg, type DetourResponse,
  type LonLat, type Waypoint,
} from './types.ts';

const COMPASS = ['sever', 'severovýchod', 'východ', 'jihovýchod', 'jih', 'jihozápad', 'západ', 'severozápad'];
/** How far before / after the closure the detour starts / ends, tried in turn while there is no way round. */
const END_DISTANCES_M = [80, 150, 300];
/** Through-route reference points this far before / after the closure. */
const APPROACH_M = 300;
/** The through-route must run along at least this share of the closure, else the category doesn't use the road. */
const MIN_THROUGH_SHARE = 0.7;
const ATTRIBUTION = '© OpenStreetMap contributors · routing: Valhalla (FOSSGIS)';

const r2 = (x: number) => Math.round(x * 100) / 100;
const r1 = (x: number) => Math.round(x * 10) / 10;
const roundPoint = (w: Waypoint): Waypoint => ({ lon: +w.lon.toFixed(6), lat: +w.lat.toFixed(6), heading: Math.round(w.heading) });
const loc = (w: Waypoint, extra: object = {}) => ({ lon: w.lon, lat: w.lat, heading: Math.round(w.heading), heading_tolerance: 45, ...extra });
const shapeOf = (trip: ValhallaTrip) => trip.legs.flatMap((l, k) => decodePolyline(l.shape).slice(k ? 1 : 0));

function streets(trip: ValhallaTrip, road: string) {
  const via: string[] = [];
  for (const m of trip.legs.flatMap((l) => l.maneuvers ?? [])) {
    const name = m.street_names?.[0];
    if (name && name !== road && !via.includes(name)) via.push(name);
  }
  return via;
}

/** Groups pieces that share end points into stretches, each chained into one line (in the first piece's direction). */
function stretches(segments: ClosureSegment[]) {
  const key = (p: LonLat) => `${p[0].toFixed(6)},${p[1].toFixed(6)}`;
  const rest = segments.filter((s) => s.coords.length >= 2).map((s) => ({ ...s, coords: [...s.coords] }));
  const out: { line: LonLat[]; pieces: LonLat[][]; oneway: boolean; road: string }[] = [];
  while (rest.length) {
    const first = rest.shift()!;
    let line = [...first.coords];
    const used = [first];
    for (let k = rest.findIndex(touches); k >= 0; k = rest.findIndex(touches)) {
      const c = rest.splice(k, 1)[0];
      used.push(c);
      const p = c.coords;
      if (key(p[0]) === key(line.at(-1)!)) line = [...line, ...p.slice(1)];
      else if (key(p.at(-1)!) === key(line[0])) line = [...p, ...line.slice(1)];
      else if (key(p[0]) === key(line[0])) line = [...[...p].reverse(), ...line.slice(1)];
      else line = [...line, ...[...p].reverse().slice(1)];
    }
    out.push({ line, pieces: used.map((s) => s.coords), oneway: used.every((s) => s.oneway), road: used.find((s) => s.name)?.name ?? '' });
    function touches(s: ClosureSegment) {
      const ends = [key(line[0]), key(line.at(-1)!)];
      return ends.includes(key(s.coords[0])) || ends.includes(key(s.coords.at(-1)!));
    }
  }
  return out;
}

type Solved = CategoryResult & { ends?: [Waypoint, Waypoint] };

/** One category, one direction of travel along `line`. */
async function solve(line: LonLat[], pieces: LonLat[][], road: string, cat: Category, exclude: LonLat[][]): Promise<Solved> {
  const { costing, options } = COSTING[cat];
  const base = { costing, costing_options: { [costing]: options }, directions_type: 'maneuvers', units: 'kilometers' };
  const L = length(line);
  const mid = along(line, L / 2);
  const start = offset(line[0], bearing(line[0], line[1]) + 180, APPROACH_M);
  const end = offset(line.at(-1)!, bearing(line.at(-2)!, line.at(-1)!), APPROACH_M);

  // 1. How does this category drive through the closure? Road open, forced through its middle in this direction.
  const through = await route({
    ...base,
    locations: [{ lon: start[0], lat: start[1] }, loc(mid, { type: 'through' }), { lon: end[0], lat: end[1] }],
  });
  if (!through.ok) return through.code === 442 ? { status: 'not-allowed' } : { status: 'error', message: through.error };
  const path = shapeOf(through.trip);
  const [entry, exit, run] = longestRun(path, pieces);
  if (run < MIN_THROUGH_SHARE * L) return { status: 'not-allowed' };

  // 2–4. Detour between points on that real approach / exit; further out while there is no way round.
  const inner = trimmed(line, 8);
  for (const d of END_DISTANCES_M) {
    const ends: [Waypoint, Waypoint] = [walk(path, entry, d, -1), walk(path, exit, d, 1)];
    const locations = ends.map((w) => loc(w));
    const shut = await route({ ...base, locations, exclude_polygons: exclude });
    if (!shut.ok) {
      if (shut.code === 442) continue;
      return { status: 'error', message: shut.error };
    }
    const open = await route({ ...base, locations });
    if (!open.ok) return { status: 'error', message: open.error };
    const coords = shapeOf(shut.trip).map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)] as LonLat);
    const leak = inner.length ? overlap(coords, [inner]) : 0;
    if (leak > 15) console.warn(`[detours] ${cat} detour runs ${Math.round(leak)} m along the closed road ${road}`);
    const detour = { km: r2(shut.trip.summary.length), min: r1(shut.trip.summary.time / 60), via: streets(shut.trip, road), coords };
    const baseline = { km: r2(open.trip.summary.length), min: r1(open.trip.summary.time / 60) };
    return { status: 'ok', detour, baseline, deltaKm: r2(detour.km - baseline.km), deltaMin: r1(detour.min - baseline.min), ends };
  }
  return { status: 'cut-off' };
}

/** Detours for all three categories, per stretch and direction. Takes ~3 Valhalla requests per direction and category. */
export async function computeDetours(segments: ClosureSegment[], log: (msg: string) => void = () => {}): Promise<DetourResponse> {
  const legs: DetourLeg[] = [];
  for (const s of stretches(segments)) {
    const exclude = squares(s.pieces);
    // One-way pieces come in their travel direction (the app's directed edges), so the chain is the travel direction.
    const directions = s.oneway ? [s.line] : [s.line, [...s.line].reverse()];
    const found: DetourLeg[] = [];
    for (const line of directions) {
      const direction = COMPASS[Math.round(bearing(line[0], line.at(-1)!) / 45) % 8];
      const results: DetourLeg['results'] = {};
      let ends: [Waypoint, Waypoint] | undefined;
      for (const cat of CATEGORIES) {
        const { ends: e, ...result } = await solve(line, s.pieces, s.road, cat, exclude);
        results[cat] = result;
        ends ??= e;
        log(`${s.road || 'unnamed'} → ${direction}, ${cat}: ${result.status}` + (result.detour ? ` (+${result.deltaKm} km, +${result.deltaMin} min)` : result.message ? ` – ${result.message}` : ''));
      }
      const fallback: [Waypoint, Waypoint] = [{ lon: line[0][0], lat: line[0][1], heading: 0 }, { lon: line.at(-1)![0], lat: line.at(-1)![1], heading: 0 }];
      const [from, to] = ends ?? fallback;
      found.push({ road: s.road, direction, closedLen: Math.round(length(line)), from: roundPoint(from), to: roundPoint(to), results });
    }
    // A direction nobody can drive (e.g. a one-way road sent without the oneway flag) is dropped if the other works.
    const driven = found.filter((l) => Object.values(l.results).some((r) => r.status !== 'not-allowed'));
    legs.push(...(driven.length ? driven : found));
  }
  return {
    key: await closureKey(segments), cached: false, computedAt: new Date().toISOString(), profileVersion: PROFILE_VERSION,
    legs, attribution: ATTRIBUTION,
  };
}
