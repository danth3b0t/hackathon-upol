import { describe, expect, it } from 'vitest';
import { buildTurns, type CityData, type EdgeJson } from './data';

// Cross junction at node 0 (x right = east, y up = north). Arms: 1 east, 2 north, 3 west, 4 south.
// The east–west road is secondary, the north–south road residential; the westbound approach from 1 is signalised
// only in the 'signal' case.
const P: Record<number, [number, number]> = { 0: [0, 0], 1: [0.01, 0], 2: [0, 0.01], 3: [-0.01, 0], 4: [0, -0.01] };
const edge = (u: number, v: number, hwy: string, signal = false): EdgeJson =>
  ({ u, v, t0: 10, cap: 1000, len: 700, hwy, name: '', oneway: false, signal, coords: [P[u], P[v]] });
const city = (signal: boolean, banned: [number, number][] = []): CityData => ({
  meta: { peakHour: 7, sources: [] }, nodes: [P[0], P[1], P[2], P[3], P[4]], centroids: [], prior: [], stations: [],
  edges: [
    edge(1, 0, 'secondary', signal), edge(0, 1, 'secondary'), edge(3, 0, 'secondary'), edge(0, 3, 'secondary'),
    edge(2, 0, 'residential'), edge(0, 2, 'residential'), edge(4, 0, 'residential'), edge(0, 4, 'residential'),
  ],
  bannedTurns: banned,
});
const moves = (d: CityData, a: number) => {
  const t = buildTurns(d, 1), out = new Map<number, number>();
  for (let k = t.start[a]; k < t.start[a + 1]; k++) out.set(t.to[k], t.pen[k]);
  return out;
};

describe('buildTurns', () => {
  it('bans U-turns and OSM restrictions, keeps the other movements', () => {
    const m = moves(city(false, [[0, 5]]), 0);  // westbound from the east arm; banned: turn right into the north arm
    expect(m.has(1)).toBe(false);   // back east = U-turn
    expect(m.has(5)).toBe(false);   // restriction
    expect([...m.keys()].sort()).toEqual([3, 7]);
  });

  it('charges signal, give-way and major-road movements by direction (right-hand traffic)', () => {
    const J = { signal: { straight: 12, right: 12, left: 18 }, minor: { straight: 8, right: 5, left: 10 }, majorLeft: 3 };
    const sig = moves(city(true), 0);  // westbound, signalised: straight west 3, right = north (5), left = south (7)
    expect(sig.get(3)).toBe(J.signal.straight);
    expect(sig.get(5)).toBe(J.signal.right);
    expect(sig.get(7)).toBe(J.signal.left);
    const major = moves(city(false), 0);
    expect(major.get(3)).toBe(0);
    expect(major.get(7)).toBe(J.majorLeft);
    const minor = moves(city(false), 4);  // southbound from the residential north arm onto / across the secondary road
    expect(minor.get(7)).toBe(J.minor.straight);
    expect(minor.get(3)).toBe(J.minor.right);  // heading south, west is on the right
    expect(minor.get(1)).toBe(J.minor.left);
  });
});
