/**
 * Pure helpers for the zoomed-in visualisation (no MapLibre / DOM): link travel times, colours,
 * edge geometry in local Web-Mercator units and the illustrative signal phases.
 */

/** BPR link cost, same parameters as the assignment (α 0.15, β 4); t0 floored like toNetwork(). */
export const BPR_ALPHA = 0.15;
export const BPR_BETA = 4;
export function bprTime(t0: number, cap: number, flow: number): number {
  const t = Math.max(t0, 0.1);
  return cap > 0 ? t * (1 + BPR_ALPHA * Math.pow(Math.max(flow, 0) / cap, BPR_BETA)) : t;
}

/**
 * Vehicles on a link at once = flow × travel time (Little's law) and the gap between consecutive
 * vehicles (metres) when they all drive at the congested speed len / t.
 */
export function linkTraffic(len: number, t0: number, cap: number, flow: number) {
  const t = bprTime(t0, cap, flow);
  const speed = len / t; // m/s
  const vehicles = (flow * t) / 3600;
  const spacing = flow > 0 ? (speed * 3600) / flow : Infinity;
  return { t, speed, vehicles, spacing };
}

/** Volume/capacity colour ramp for car particles (RGB 0..1). */
const VC_STOPS: [number, [number, number, number]][] = [
  [0, [0.26, 0.63, 0.28]], [0.5, [0.26, 0.63, 0.28]], [0.75, [0.99, 0.85, 0.21]],
  [0.95, [0.98, 0.55, 0]], [1.15, [0.83, 0.18, 0.18]],
];
export const VC_LEGEND: [string, string][] = [
  ['#43a047', '< 0,5'], ['#fdd835', '≈ 0,75'], ['#fb8c00', '≈ 0,95'], ['#d32f2f', '≥ 1,15 (přetíženo)'],
];
export function vcColor(vc: number): [number, number, number] {
  if (!(vc > VC_STOPS[0][0])) return VC_STOPS[0][1];
  for (let k = 1; k < VC_STOPS.length; k++) {
    const [x1, c1] = VC_STOPS[k];
    if (vc <= x1) {
      const [x0, c0] = VC_STOPS[k - 1];
      const a = (vc - x0) / (x1 - x0);
      return [c0[0] + a * (c1[0] - c0[0]), c0[1] + a * (c1[1] - c0[1]), c0[2] + a * (c1[2] - c0[2])];
    }
  }
  return VC_STOPS[VC_STOPS.length - 1][1];
}

/** Display thinning: show 1 dot per k vehicles so at most maxDots are drawn; k from a 1-2-5 series. */
export function displayFactor(vehicles: number, maxDots: number): number {
  if (!(vehicles > maxDots)) return 1;
  const need = vehicles / maxDots;
  for (let p = 1; ; p *= 10) for (const m of [1, 2, 5]) if (m * p >= need) return m * p;
}

// ---------- geometry ----------
const EARTH_CIRCUMFERENCE = 40075016.686;
export const mercX = (lon: number) => (lon + 180) / 360;
export const mercY = (lat: number) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;
export const lonOf = (x: number) => x * 360 - 180;
export const latOf = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
/** Metres per Mercator unit at a latitude. */
export const metersPerUnit = (lat: number) => EARTH_CIRCUMFERENCE * Math.cos((lat * Math.PI) / 180);

/** Polyline in Mercator units relative to an origin, with cumulative ground length in metres. */
export interface EdgeGeom {
  x: Float64Array; y: Float64Array; cum: Float64Array; length: number;
  minX: number; minY: number; maxX: number; maxY: number;
}

export function edgeGeometry(coords: [number, number][], ox: number, oy: number, mPerUnit: number): EdgeGeom {
  const n = coords.length;
  const x = new Float64Array(n), y = new Float64Array(n), cum = new Float64Array(n);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let k = 0; k < n; k++) {
    x[k] = mercX(coords[k][0]) - ox;
    y[k] = mercY(coords[k][1]) - oy;
    if (k) cum[k] = cum[k - 1] + Math.hypot(x[k] - x[k - 1], y[k] - y[k - 1]) * mPerUnit;
    minX = Math.min(minX, x[k]); maxX = Math.max(maxX, x[k]);
    minY = Math.min(minY, y[k]); maxY = Math.max(maxY, y[k]);
  }
  return { x, y, cum, length: n ? cum[n - 1] : 0, minX, minY, maxX, maxY };
}

/** Point at ground distance d (clamped) along the polyline and the unit direction of travel there. */
export function pointAt(g: EdgeGeom, d: number, out: { x: number; y: number; dx: number; dy: number }) {
  const n = g.x.length;
  if (n < 2) { out.x = g.x[0] ?? 0; out.y = g.y[0] ?? 0; out.dx = 1; out.dy = 0; return out; }
  d = Math.min(Math.max(d, 0), g.length);
  let lo = 0, hi = n - 1; // last k with cum[k] <= d
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (g.cum[mid] <= d) lo = mid; else hi = mid; }
  const seg = g.cum[lo + 1] - g.cum[lo];
  const a = seg > 0 ? (d - g.cum[lo]) / seg : 0;
  const dx = g.x[lo + 1] - g.x[lo], dy = g.y[lo + 1] - g.y[lo];
  const l = Math.hypot(dx, dy) || 1;
  out.x = g.x[lo] + a * dx; out.y = g.y[lo] + a * dy; out.dx = dx / l; out.dy = dy / l;
  return out;
}

/** Deterministic hash → [0, 1). */
export function hash01(a: number, b = 0): number {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca77);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// ---------- illustrative signals ----------
/** Illustrative two-phase plan matching the model's capacity assumption (green share 0.45). */
export const SIGNAL_CYCLE_S = 90;
export const SIGNAL_GREEN_SHARE = 0.45;
export const SIGNAL_AMBER_S = 3;
export type Lamp = 'g' | 'a' | 'r';

/** Lamp of an approach in phase group 0 or 1 (group 1 starts half a cycle later) at time tSec. */
export function signalLamp(tSec: number, offsetS: number, group: number): Lamp {
  const local = (((tSec + offsetS - group * (SIGNAL_CYCLE_S / 2)) % SIGNAL_CYCLE_S) + SIGNAL_CYCLE_S) % SIGNAL_CYCLE_S;
  const green = SIGNAL_CYCLE_S * SIGNAL_GREEN_SHARE;
  return local < green ? 'g' : local < green + SIGNAL_AMBER_S ? 'a' : 'r';
}

/**
 * Split a junction's approaches into two phase groups by axis: approaches within 45° of the first
 * approach's axis (either direction) share its phase, crossing approaches get the other.
 */
export function axisGroups(headings: number[]): number[] {
  if (!headings.length) return [];
  const ref = headings[0];
  return headings.map((h) => {
    let d = Math.abs(h - ref) % Math.PI;
    if (d > Math.PI / 2) d = Math.PI - d;
    return d < Math.PI / 4 ? 0 : 1;
  });
}
