import type { Network, OriginDemand, TurnTable } from './assignment';

export interface EdgeJson {
  u: number; v: number; t0: number; cap: number; len: number; hwy: string; name: string;
  oneway: boolean; signal: boolean; roundabout?: boolean;
  coords: [number, number][];
}
/**
 * A zone or external zone. Its trips are split across its loading nodes by wOut (departures) and wIn (arrivals),
 * from OSM floor area and car parks; evenly when absent.
 */
export interface CentroidJson { name: string; nodes: number[]; wOut?: number[]; wIn?: number[]; lon: number; lat: number; gateway?: boolean }

/** [fromNode, toNode, share] for every loading-node pair of a zone pair (shares sum to ≤ 1). */
export function loadingPairs(o: CentroidJson, t: CentroidJson): [number, number, number][] {
  const out: [number, number, number][] = [];
  o.nodes.forEach((a, i) => t.nodes.forEach((b, j) => {
    if (a !== b) out.push([a, b, (o.wOut?.[i] ?? 1 / o.nodes.length) * (t.wIn?.[j] ?? 1 / t.nodes.length)]);
  }));
  return out;
}

export type StationSource = 'enclod' | 'invipo' | 'rsd' | 'telraam' | 'citymodel';
export interface StationJson {
  name: string;
  source: StationSource;
  /**
   * calibration: fitted to; validation: held out, only compared; excluded: not a road cross-section;
   * model: a link volume from the city's transport model 2025 (not a count).
   */
  role: 'calibration' | 'validation' | 'excluded' | 'model';
  lon: number; lat: number;
  edges: number[];
  /** sum: both directions; max: one-direction sensor, compare with the busier edge; single: one directed edge. */
  mode: 'sum' | 'max' | 'single';
  /** Measured mean weekday veh/h by local hour; null = no data for that hour. */
  hourly: (number | null)[];
  speed7?: number | null;
  note: string;
}
/** Hourly demand = am × calibrated 07–08 matrix + pm × its transpose (return direction). */
export interface HourFactor { am: number; pm: number }

export interface CityData {
  meta: {
    peakHour: number;
    sources: string[];
    hours?: HourFactor[];
    calibration?: Record<string, unknown>;
    /** Junction model chosen by calibration; absent = no turn table, BPR only. */
    junctions?: JunctionSettings;
  };
  nodes: [number, number][];
  edges: EdgeJson[];
  centroids: CentroidJson[];
  /** Prior OD [originCentroid, destCentroid, veh/h] for 07–08. */
  prior: [number, number, number][];
  stations: StationJson[];
  /** Calibrated 07–08 OD [originNode, destNode, veh/h], written by scripts/calibrate.ts */
  od?: [number, number, number][];
  /** OSM turn restrictions as banned [fromEdge, toEdge] movements. */
  bannedTurns?: [number, number][];
}

/** Junction model used by the assignment (see buildTurns); written by scripts/calibrate.ts. */
export interface JunctionSettings {
  /** Multiplier on the fixed movement delays in JUNCTION_DELAY (0 = only bans). */
  delayScale: number;
  /** Akçelik delay parameter on signal approaches (0 = BPR everywhere). */
  akcelikJ: number;
  /**
   * Free-flow speed factor on local streets (residential, living_street, unclassified): parked cars, bumps and a
   * junction every ~100 m keep them below the signed limit. 1 = OSM speed.
   */
  localSpeed?: number;
}

/**
 * Fixed movement delays (s) at free flow, by junction control and movement (right-hand traffic). Starting values from
 * HCM / Webster: a signal costs ~half the red time even with no queue (c = 90 s, g/c = 0.45: 0.5·c·(1−g/c)² ≈ 14 s);
 * a give-way approach waits for a gap; a left turn crosses the opposing stream. The overall level is calibrated
 * (delayScale), congestion delay stays in the link functions.
 */
export const JUNCTION_DELAY = {
  signal: { straight: 12, right: 12, left: 18 },
  minor: { straight: 8, right: 5, left: 10 },
  majorLeft: 3,
  /** unsigned junction of local streets: priority to the right (zákon 361/2000 Sb. § 22), every driver slows */
  equalRank: 3,
  roundabout: 6,
  deadEndUturn: 10,
};
const LOCAL = new Set(['residential', 'living_street', 'unclassified']);
const ROAD_RANK: Record<string, number> = {
  motorway: 6, motorway_link: 5, trunk: 5, trunk_link: 4, primary: 4, primary_link: 3, secondary: 3,
  secondary_link: 2, tertiary: 2, tertiary_link: 1, unclassified: 1, residential: 0, living_street: 0,
};

/**
 * Turn table: every movement from an edge into the next one at its end node, with a fixed delay by junction type.
 * U-turns are banned except at dead ends; OSM turn restrictions are banned.
 */
export function buildTurns(d: CityData, delayScale: number): TurnTable {
  const E = d.edges;
  const heading = (c: [number, number][], atEnd: boolean) => {
    const [a, b] = atEnd ? [c[Math.max(0, c.length - 2)], c[c.length - 1]] : [c[0], c[1]];
    return Math.atan2(b[1] - a[1], (b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180));
  };
  const outOf = Array.from({ length: d.nodes.length }, () => [] as number[]);
  const into = Array.from({ length: d.nodes.length }, () => [] as number[]);
  E.forEach((e, i) => { outOf[e.u].push(i); into[e.v].push(i); });
  const banned = new Set((d.bannedTurns ?? []).map(([a, b]) => a * E.length + b));
  const legs = (v: number) => new Set([...outOf[v].map((i) => E[i].v), ...into[v].map((i) => E[i].u)]).size;
  const J = JUNCTION_DELAY;
  const start = new Int32Array(E.length + 1), to: number[] = [], pen: number[] = [];
  E.forEach((a, ai) => {
    const v = a.v, n = legs(v), inAng = heading(a.coords, true);
    const otherRank = Math.max(-1, ...into[v].filter((i) => E[i].u !== a.u).map((i) => ROAD_RANK[E[i].hwy] ?? 0),
      ...outOf[v].filter((i) => E[i].v !== a.u).map((i) => ROAD_RANK[E[i].hwy] ?? 0));
    const minor = (ROAD_RANK[a.hwy] ?? 0) < otherRank;
    for (const bi of outOf[v]) {
      if (banned.has(ai * E.length + bi)) continue;
      const b = E[bi];
      let p = 0;
      if (b.v === a.u) {  // U-turn
        if (outOf[v].length > 1) continue;
        p = J.deadEndUturn;
      } else if (n >= 3) {
        const delta = Math.atan2(Math.sin(heading(b.coords, false) - inAng), Math.cos(heading(b.coords, false) - inAng));
        const move = delta > Math.PI / 6 ? 'left' : delta < -Math.PI / 6 ? 'right' : 'straight';
        if (b.roundabout && !a.roundabout) p = J.roundabout;
        else if (a.roundabout) p = 0;
        else if (a.signal) p = J.signal[move];
        else if (minor) p = J.minor[move];
        else if (otherRank <= 1 && (ROAD_RANK[a.hwy] ?? 0) <= 1) p = J.equalRank;
        else if (move === 'left') p = J.majorLeft;
      }
      to.push(bi); pen.push(p * delayScale);
    }
    start[ai + 1] = to.length;
  });
  return { start, to: Int32Array.from(to), pen: Float64Array.from(pen) };
}

/** Network for the assignment; with junction settings, also turn delays / bans and Akçelik signal approaches. */
export function toNetwork(d: CityData, junctions = d.meta.junctions): Network {
  const extra = junctions ? {
    turns: buildTurns(d, junctions.delayScale),
    akcelikJ: junctions.akcelikJ ? Float64Array.from(d.edges, (e) => (e.signal ? junctions.akcelikJ : 0)) : undefined,
  } : {};
  return {
    ...extra,
    numNodes: d.nodes.length,
    from: Int32Array.from(d.edges, (e) => e.u),
    to: Int32Array.from(d.edges, (e) => e.v),
    t0: Float64Array.from(d.edges, (e) => Math.max(e.t0, 0.1) / (junctions?.localSpeed && LOCAL.has(e.hwy) ? junctions.localSpeed : 1)),
    cap: Float64Array.from(d.edges, (e) => e.cap),
    alpha: 0.15,
    beta: 4,
  };
}

function group(cells: Iterable<[number, number, number]>): OriginDemand[] {
  const byOrigin = new Map<number, Map<number, number>>();
  for (const [o, t, v] of cells) {
    if (o === t || !(v > 0)) continue;
    const m = byOrigin.get(o) ?? new Map<number, number>();
    m.set(t, (m.get(t) ?? 0) + v);
    byOrigin.set(o, m);
  }
  return [...byOrigin].map(([origin, m]) => ({
    origin, dests: Int32Array.from(m.keys()), trips: Float64Array.from(m.values()),
  }));
}

/** Prior 07–08 demand at loading-node level. */
export function priorCells(d: CityData): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const [o, t, veh] of d.prior)
    for (const [a, b, share] of loadingPairs(d.centroids[o], d.centroids[t])) out.push([a, b, veh * share]);
  return out;
}

export function toDemand(cells: [number, number, number][], scale = 1): OriginDemand[] {
  return group(cells.map(([o, t, v]) => [o, t, v * scale] as [number, number, number]));
}

/** Demand for a local hour: am × 07–08 matrix + pm × its transpose, × scale. */
export function demandForHour(d: CityData, hour: number, scale = 1): OriginDemand[] {
  const cells = d.od ?? priorCells(d);
  const f = d.meta.hours?.[hour] ?? { am: 1, pm: 0 };
  const out: [number, number, number][] = [];
  for (const [o, t, v] of cells) {
    if (f.am > 0) out.push([o, t, v * f.am * scale]);
    if (f.pm > 0) out.push([t, o, v * f.pm * scale]);
  }
  return group(out);
}

/** GEH statistic, the standard fit measure for hourly counts (< 5 is a good match). */
export function geh(model: number, measured: number): number {
  return model + measured > 0 ? Math.sqrt((2 * (model - measured) ** 2) / (model + measured)) : 0;
}

/** Edges whose flow a station measures, given current flows (one-direction sensors take the busier edge). */
export function stationEdges(s: StationJson, flows: Float64Array): number[] {
  return s.mode === 'max' ? [s.edges.reduce((a, b) => (flows[b] > flows[a] ? b : a))] : s.edges;
}

/** Modelled volume at a station. */
export function modelled(s: StationJson, flows: Float64Array): number {
  return stationEdges(s, flows).reduce((sum, e) => sum + flows[e], 0);
}
