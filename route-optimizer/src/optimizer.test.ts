import { describe, expect, it } from 'vitest';
import { solve, type Network, type OriginDemand } from './assignment';
import { braessScores, closureCost, planCost, planPhases } from './optimizer';

// Classic Braess network (see assignment.test.ts): closing a->b (link 4) lowers selfish travel time 92 -> 83.
const EPS = 1e-6;
const links: [number, number, number, number][] = [
  [0, 1, EPS, EPS / 10], [1, 3, 50, 50], [0, 2, 50, 50], [2, 3, EPS, EPS / 10], [1, 2, 10, 10],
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
const demand: OriginDemand[] = [{ origin: 0, dests: Int32Array.of(3), trips: Float64Array.of(6) }];
const opts = { maxIterations: 2000, targetGap: 1e-7 };

describe('Braess search', () => {
  const ue = solve(net, demand, { mode: 'ue', ...opts });
  const so = solve(net, demand, { mode: 'so', ...opts });

  it('ranks the shortcut as the top candidate', () => {
    const scores = braessScores(net, ue.flows, so.flows, [0, 1, 2, 3, 4].map((i) => [i]));
    const best = scores.indexOf(Math.max(...scores));
    expect(best).toBe(4);
    expect(scores[4]).toBeGreaterThan(0);
  });

  it('closing the top candidate saves time; closing another road costs time', () => {
    const shortcut = solve(net, demand, { mode: 'ue', closed: new Set([4]), ...opts });
    const other = solve(net, demand, { mode: 'ue', closed: new Set([1]), ...opts });
    expect(closureCost(ue, shortcut)).toBeLessThan(0);
    expect(closureCost(ue, other)).toBeGreaterThan(0);
  });
});

describe('planPhases', () => {
  // Works 0 and 1 clash badly; 2 and 3 clash; cross pairs are harmless.
  const single = [1, 1, 1, 1];
  const pair = [
    [0, 10, 0, 0],
    [10, 0, 0, 0],
    [0, 0, 0, 8],
    [0, 0, 8, 0],
  ];

  it('separates clashing works into different phases', () => {
    const a = planPhases(single, pair, 2);
    expect(a[0]).not.toBe(a[1]);
    expect(a[2]).not.toBe(a[3]);
    expect(planCost(a, single, pair)).toBe(4);
  });

  it('groups works that help each other', () => {
    const helping = [[0, -3], [-3, 0]];
    const a = planPhases([2, 2], helping, 2);
    expect(a[0]).toBe(a[1]);
  });

  it('local search path (large problem) still separates clashes', () => {
    const n = 16;
    const s = new Array(n).fill(1);
    const p = s.map((_, a) => s.map((_, b) => (a !== b && a % 4 === b % 4 ? 5 : 0)));
    const a = planPhases(s, p, 4);
    expect(planCost(a, s, p)).toBe(n);
  });
});
