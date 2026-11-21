/** Small WGS84 geometry helpers for detour computation (metres, compass degrees; equirectangular, fine at city scale). */
import type { LonLat, Waypoint } from './types.ts';

const RAD = Math.PI / 180;
const M_PER_DEG = 111_320;

export function distance(a: LonLat, b: LonLat) {
  const dx = (b[0] - a[0]) * Math.cos(((a[1] + b[1]) / 2) * RAD), dy = b[1] - a[1];
  return Math.hypot(dx, dy) * M_PER_DEG;
}

/** Compass bearing a → b in degrees (0 = north, 90 = east). */
export function bearing(a: LonLat, b: LonLat) {
  const dx = (b[0] - a[0]) * Math.cos(((a[1] + b[1]) / 2) * RAD), dy = b[1] - a[1];
  return (Math.atan2(dx, dy) / RAD + 360) % 360;
}

export const length = (line: LonLat[]) => line.slice(1).reduce((s, p, k) => s + distance(line[k], p), 0);

/** Point `d` metres along a polyline (clamped to its ends), with the heading of travel there. */
export function along(line: LonLat[], d: number): Waypoint {
  for (let k = 1; k < line.length; k++) {
    const seg = distance(line[k - 1], line[k]);
    if (d <= seg || k === line.length - 1) {
      const f = seg > 0 ? Math.min(1, Math.max(0, d / seg)) : 0;
      const [a, b] = [line[k - 1], line[k]];
      return { lon: a[0] + f * (b[0] - a[0]), lat: a[1] + f * (b[1] - a[1]), heading: bearing(a, b) };
    }
    d -= seg;
  }
  return { lon: line[0][0], lat: line[0][1], heading: 0 };
}

/** The point `m` metres from p in direction `heading`. */
export function offset(p: LonLat, heading: number, m: number): LonLat {
  const r = heading * RAD;
  return [p[0] + (Math.sin(r) * m) / (M_PER_DEG * Math.cos(p[1] * RAD)), p[1] + (Math.cos(r) * m) / M_PER_DEG];
}

/** Distance (m) from p to the segment a–b. */
function toSegment(p: LonLat, a: LonLat, b: LonLat) {
  const kx = Math.cos(p[1] * RAD), ax = (b[0] - a[0]) * kx, ay = b[1] - a[1], px = (p[0] - a[0]) * kx, py = p[1] - a[1];
  const t = Math.max(0, Math.min(1, (px * ax + py * ay) / (ax * ax + ay * ay || 1)));
  return Math.hypot(px - t * ax, py - t * ay) * M_PER_DEG;
}

export const near = (p: LonLat, lines: LonLat[][], tol = 5) => lines.some((c) => c.slice(1).some((b, i) => toSegment(p, c[i], b) < tol));

/** Metres of `route` running along `lines` (consecutive route points both within 5 m). */
export function overlap(route: LonLat[], lines: LonLat[][]) {
  let s = 0;
  for (let i = 1; i < route.length; i++) if (near(route[i - 1], lines) && near(route[i], lines)) s += distance(route[i - 1], route[i]);
  return s;
}

/** Longest stretch of consecutive route points on `lines`: [first index, last index, metres]. */
export function longestRun(route: LonLat[], lines: LonLat[][]): [number, number, number] {
  let best: [number, number, number] = [-1, -1, 0], start = -1, m = 0;
  for (let i = 0; i < route.length; i++) {
    if (!near(route[i], lines)) { start = -1; continue; }
    if (start < 0) { start = i; m = 0; } else m += distance(route[i - 1], route[i]);
    if (m >= best[2]) best = [start, i, m];
  }
  return best;
}

/** Point `d` metres from route index i, walking backwards (dir −1) or forwards (+1), with the heading of travel. */
export function walk(route: LonLat[], i: number, d: number, dir: 1 | -1): Waypoint {
  let k = i;
  while (k + dir >= 0 && k + dir < route.length) {
    const seg = distance(route[k], route[k + dir]);
    if (seg >= d) {
      const f = seg > 0 ? d / seg : 0;
      const [a, b] = dir === 1 ? [route[k], route[k + 1]] : [route[k - 1], route[k]];
      return { lon: route[k][0] + f * (route[k + dir][0] - route[k][0]), lat: route[k][1] + f * (route[k + dir][1] - route[k][1]), heading: bearing(a, b) };
    }
    d -= seg;
    k += dir;
  }
  const j = Math.max(1, Math.min(route.length - 1, k));
  return { lon: route[k][0], lat: route[k][1], heading: bearing(route[j - 1], route[j]) };
}

/** The line minus `trim` metres at each end (empty when shorter than 2 × trim). */
export function trimmed(line: LonLat[], trim: number): LonLat[] {
  const L = length(line);
  if (L <= 2 * trim) return [];
  const inner: LonLat[] = [];
  let d = 0;
  for (let i = 0; i < line.length; i++) {
    if (i) d += distance(line[i - 1], line[i]);
    if (d > trim && d < L - trim) inner.push(line[i]);
  }
  const a = along(line, trim), b = along(line, L - trim);
  return [[a.lon, a.lat], ...inner, [b.lon, b.lat]];
}

/**
 * Exclusion areas for Valhalla: ~4 m squares at interior points of each closed piece (one per ~50 m). Small, so they
 * don't catch bridges or cross streets, and still work on pieces of a few metres.
 */
export function squares(pieces: LonLat[][]): LonLat[][] {
  return pieces.flatMap((c) => {
    const L = length(c), n = Math.max(1, Math.floor(L / 50)), half = Math.min(2, L / 4);
    return Array.from({ length: n }, (_, k) => {
      const p = along(c, ((k + 0.5) / n) * L);
      const dx = half / (M_PER_DEG * Math.cos(p.lat * RAD)), dy = half / M_PER_DEG;
      return [[p.lon - dx, p.lat - dy], [p.lon + dx, p.lat - dy], [p.lon + dx, p.lat + dy], [p.lon - dx, p.lat + dy], [p.lon - dx, p.lat - dy]] as LonLat[];
    });
  });
}

/** Decodes Valhalla's polyline (precision 6) to [lon, lat]. */
export function decodePolyline(s: string): LonLat[] {
  const out: LonLat[] = [];
  let i = 0, lat = 0, lon = 0;
  const next = () => {
    let shift = 0, res = 0, b: number;
    do { b = s.charCodeAt(i++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    return res & 1 ? ~(res >> 1) : res >> 1;
  };
  while (i < s.length) {
    lat += next();
    lon += next();
    out.push([lon / 1e6, lat / 1e6]);
  }
  return out;
}
