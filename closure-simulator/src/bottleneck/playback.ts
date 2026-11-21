import type { Steps } from '../types';

/** One vehicle: SUMO time (s) and metres along the straight test network, linear between points. */
export interface Trip {
  t: Float64Array;
  x: Float64Array;
}

export interface Vehicle {
  x: number;
  speed: number;
}

/** [dt, dx, ...] in half seconds and decimetres, first pair absolute. */
export function decode(flat: number[]): Trip {
  const n = flat.length / 2;
  const t = new Float64Array(n);
  const x = new Float64Array(n);
  let ti = 0;
  let xi = 0;
  for (let i = 0; i < n; i++) {
    ti += flat[2 * i];
    xi += flat[2 * i + 1];
    t[i] = ti / 2;
    x[i] = xi / 10;
  }
  return { t, x };
}

/** Index of the last value <= v, or -1. */
function floorIndex(a: ArrayLike<number>, v: number) {
  let lo = 0;
  let hi = a.length - 1;
  if (a.length === 0 || v < a[0]) return -1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (a[mid] <= v) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** Vehicles on the network at time t (between their first and last recorded position). */
export function vehiclesAt(trips: Trip[], t: number): Vehicle[] {
  const out: Vehicle[] = [];
  for (const trip of trips) {
    const n = trip.t.length;
    if (t < trip.t[0] || t > trip.t[n - 1]) continue;
    const i = Math.min(floorIndex(trip.t, t), n - 2);
    if (i < 0) {
      out.push({ x: trip.x[0], speed: 0 });
      continue;
    }
    const dt = trip.t[i + 1] - trip.t[i];
    const speed = (trip.x[i + 1] - trip.x[i]) / dt;
    out.push({ x: trip.x[i] + speed * (t - trip.t[i]), speed });
  }
  return out;
}

/** Vehicles past a point at time t, including those that already left the network. */
export function passed(trips: Trip[], t: number, at: number) {
  let n = 0;
  for (const trip of trips) {
    const last = trip.t.length - 1;
    if (t > trip.t[last] || (t >= trip.t[0] && positionOf(trip, t) >= at)) n++;
  }
  return n;
}

function positionOf(trip: Trip, t: number) {
  const i = Math.max(0, Math.min(floorIndex(trip.t, t), trip.t.length - 2));
  return trip.x[i] + ((trip.x[i + 1] - trip.x[i]) * (t - trip.t[i])) / (trip.t[i + 1] - trip.t[i]);
}

/** Value of a change-point series at time t (s). */
export function stepAt(series: Steps, t: number) {
  const i = floorIndex(
    series.map(([s]) => s),
    t,
  );
  return i < 0 ? 0 : series[i][1];
}

/** Queue tail: walking upstream from the bottleneck through stopped or slow vehicles spaced like a queue. */
export function queueTail(vehicles: Vehicle[], at: number, maxGap = 20) {
  const upstream = vehicles.filter((v) => v.x <= at).sort((a, b) => b.x - a.x);
  let tail = at;
  for (const v of upstream) {
    if (tail - v.x > maxGap) break;
    tail = v.x;
  }
  return at - tail;
}

/** Vehicles per bin as a share of jam storage (one vehicle per lengthWithGap). */
export function occupancy(vehicles: Vehicle[], length: number, bin: number, vehLength: number) {
  const counts = new Array(Math.ceil(length / bin)).fill(0);
  for (const v of vehicles) {
    const i = Math.min(counts.length - 1, Math.max(0, Math.floor(v.x / bin)));
    counts[i]++;
  }
  return counts.map((c, i) => (c * vehLength) / Math.min(bin, length - i * bin));
}

/** Route polyline lookup: metres along the network -> [lon, lat]. */
export function makeLocator(coordinates: [number, number][], m: number[]) {
  return (x: number): [number, number] => {
    const i = Math.max(0, Math.min(floorIndex(m, x), m.length - 2));
    const f = (x - m[i]) / (m[i + 1] - m[i]);
    const a = coordinates[i];
    const b = coordinates[i + 1];
    return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])];
  };
}

/** The polyline between two distances, for drawing a stretch of road. */
export function stretch(coordinates: [number, number][], m: number[], from: number, to: number) {
  const at = makeLocator(coordinates, m);
  return [at(from), ...coordinates.filter((_, i) => m[i] > from && m[i] < to), at(to)];
}
