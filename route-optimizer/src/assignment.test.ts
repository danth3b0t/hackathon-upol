import { describe, expect, it } from 'vitest';
import { linkTime, routingCost, solve, type Network, type OriginDemand, type Tracker, type TurnTable } from './assignment';

// Classic Braess network (affine costs), demand 6 from s to t:
//   s->a: 10x   a->t: 50+x   s->b: 50+x   b->t: 10x   a->b: 10+x
// Without a->b: 3 per route, 83 each. With a->b selfish drivers all pay 92; optimum stays 83.
// Affine a+bx as BPR with beta=1: t0=a, cap=a/b (alpha=1). "10x" uses a tiny t0.
const EPS = 1e-6;
const s = 0, a = 1, b = 2, t = 3;
const links: [number, number, number, number][] = [
  [s, a, EPS, EPS / 10],
  [a, t, 50, 50],
  [s, b, 50, 50],
  [b, t, EPS, EPS / 10],
  [a, b, 10, 10],
];
const net: Network = {
  numNodes: 4,
  from: Int32Array.from(links.map((l) => l[0])),
  to: Int32Array.from(links.map((l) => l[1])),
  t0: Float64Array.from(links.map((l) => l[2])),
  cap: Float64Array.from(links.map((l) => l[3])),
  alpha: 1,
  beta: 1,
};
const demand: OriginDemand[] = [{ origin: s, dests: Int32Array.of(t), trips: Float64Array.of(6) }];
const AB = 4;
const opts = { maxIterations: 2000, targetGap: 1e-7 };

describe('frankWolfe on the Braess network', () => {
  it('selfish routing gets slower when the shortcut opens (Braess paradox)', () => {
    const open = solve(net, demand, { mode: 'ue', ...opts });
    const closed = solve(net, demand, { mode: 'ue', closed: new Set([AB]), ...opts });
    expect(closed.totalVehHours * 3600 / 6).toBeCloseTo(83, 1);
    expect(open.totalVehHours * 3600 / 6).toBeCloseTo(92, 1);
    expect(open.flows[AB]).toBeCloseTo(2, 1);
  });

  it('system optimum ignores the shortcut and keeps 83', () => {
    const so = solve(net, demand, { mode: 'so', ...opts });
    expect(so.totalVehHours * 3600 / 6).toBeCloseTo(83, 1);
    expect(so.flows[AB]).toBeCloseTo(0, 1);
  });

  it('tracks per-group link usage that adds up to the equilibrium flows', () => {
    // Two groups on the same OD pair (4 + 2 trips): usage must split each counted link's flow 2:1.
    const two: OriginDemand[] = [{ origin: s, dests: Int32Array.of(t, t), trips: Float64Array.of(4, 2), groups: Int32Array.of(0, 1) }];
    const track: Tracker = { counted: new Set([0, 1, 2, 3, 4]), usage: [new Map(), new Map()] };
    const st = solve(net, two, { mode: 'ue', track, ...opts });
    for (const l of track.counted) {
      const g0 = track.usage[0].get(l) ?? 0, g1 = track.usage[1].get(l) ?? 0;
      expect(g0 + g1).toBeCloseTo(st.flows[l], 6);
      if (st.flows[l] > 1e-3) expect(g0 / (g0 + g1)).toBeCloseTo(2 / 3, 6);
    }
    expect(st.flows[AB]).toBeCloseTo(2, 1);
  });

  it('reports trips with no remaining path as unserved', () => {
    const cut = solve(net, demand, { mode: 'ue', closed: new Set([1, 3]), ...opts });
    expect(cut.unservedTrips).toBe(6);
    expect(cut.servedTrips).toBe(0);
    expect(cut.flows.every((f) => f === 0)).toBe(true);
  });
});

// Square o -> x -> d with two routes: via n (0->1 then 1->3, a left turn at n) and via e (2 then 3... ) - see links.
//   links: 0: o->n (10 s)  1: n->d (10 s)  2: o->e (12 s)  3: e->d (12 s)
// Without turn costs everyone takes o-n-d (20 s < 24 s); a 10 s delay on the n movement flips them to o-e-d.
const sq: Network = {
  numNodes: 4, from: Int32Array.of(0, 1, 0, 2), to: Int32Array.of(1, 3, 2, 3),
  t0: Float64Array.of(10, 10, 12, 12), cap: Float64Array.of(1e6, 1e6, 1e6, 1e6), alpha: 0.15, beta: 4,
};
const sqDemand: OriginDemand[] = [{ origin: 0, dests: Int32Array.of(3), trips: Float64Array.of(100) }];
const turns = (penN: number, allowN = true): TurnTable => ({
  start: Int32Array.of(0, allowN ? 1 : 0, 1, 2, 2), to: Int32Array.from(allowN ? [1, 3] : [3]), pen: Float64Array.from(allowN ? [penN, 0] : [0]),
});

describe('turn table', () => {
  it('a junction delay moves traffic to the other route and counts in vehicle-hours', () => {
    expect(solve({ ...sq, turns: turns(0) }, sqDemand, { mode: 'ue', ...opts }).flows[1]).toBeCloseTo(100, 6);
    const st = solve({ ...sq, turns: turns(10) }, sqDemand, { mode: 'ue', ...opts });
    expect(st.flows[3]).toBeCloseTo(100, 6);
    expect(st.totalVehHours * 3600).toBeCloseTo(100 * 24, 3);
    const short = solve({ ...sq, turns: turns(3) }, sqDemand, { mode: 'ue', ...opts });
    expect(short.flows[1]).toBeCloseTo(100, 6);
    expect(short.totalVehHours * 3600).toBeCloseTo(100 * 23, 3);  // 20 s of links + 3 s at the junction
  });

  it('a banned movement is never used and trips are unserved when nothing else is left', () => {
    expect(solve({ ...sq, turns: turns(0, false) }, sqDemand, { mode: 'ue', ...opts }).flows[1]).toBe(0);
    const cut = solve({ ...sq, turns: turns(0, false) }, sqDemand, { mode: 'ue', closed: new Set([2]), ...opts });
    expect(cut.unservedTrips).toBe(100);
  });

  it('per-group tracking adds up to the flows with a turn table', () => {
    const net = { ...sq, cap: Float64Array.of(60, 60, 60, 60), turns: turns(2) };
    const two: OriginDemand[] = [{ origin: 0, dests: Int32Array.of(3, 3), trips: Float64Array.of(70, 30), groups: Int32Array.of(0, 1) }];
    const track: Tracker = { counted: new Set([0, 1, 2, 3]), usage: [new Map(), new Map()] };
    const st = solve(net, two, { mode: 'ue', track, ...opts });
    expect(st.flows[1]).toBeGreaterThan(1);
    expect(st.flows[3]).toBeGreaterThan(1);
    for (const l of track.counted) expect((track.usage[0].get(l) ?? 0) + (track.usage[1].get(l) ?? 0)).toBeCloseTo(st.flows[l], 6);
  });
});

describe('Akçelik delay', () => {
  const ak: Network = { ...sq, cap: Float64Array.of(600, 600, 600, 600), akcelikJ: Float64Array.of(0.5, 0, 0, 0) };
  it('matches the published form and grows with the queue beyond capacity', () => {
    // x = 1: 900 * sqrt(8 * 0.5 / 600) = 73.5 s on top of t0
    expect(linkTime(ak, 0, 600) - 10).toBeCloseTo(900 * Math.sqrt(4 / 600), 6);
    expect(linkTime(ak, 0, 0)).toBeCloseTo(10, 9);
    expect(linkTime(ak, 0, 900) - 10).toBeGreaterThan(450);  // half an hour of excess demand queues ~ T/4·(x−1)·2
    expect(linkTime(ak, 1, 600)).toBeCloseTo(10 * 1.15, 9);   // J = 0 keeps BPR
  });
  it('system-optimum routing uses the exact marginal cost d(v·t)/dv', () => {
    const h = 1e-3;
    for (const v of [300, 600, 700]) {
      const numeric = ((v + h) * linkTime(ak, 0, v + h) - (v - h) * linkTime(ak, 0, v - h)) / (2 * h);
      expect(routingCost(ak, 'so', 0, v)).toBeCloseTo(numeric, 4);
    }
  });
});
