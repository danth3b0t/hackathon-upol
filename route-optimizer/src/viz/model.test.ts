import { describe, expect, it } from 'vitest';
import { axisGroups, bprTime, displayFactor, edgeGeometry, linkTraffic, pointAt, signalLamp } from './model';

describe('viz model', () => {
  it('BPR time matches α 0.15, β 4 and floors t0 like toNetwork', () => {
    expect(bprTime(20, 1000, 1000)).toBeCloseTo(23); // 20 × 1.15
    expect(bprTime(20, 1000, 2000)).toBeCloseTo(20 * (1 + 0.15 * 16));
    expect(bprTime(0, 1000, 0)).toBe(0.1);
  });

  it('cars on a link follow Little\'s law and fill it at the computed spacing', () => {
    const tr = linkTraffic(500, 30, 1000, 1200); // t = 30 × (1 + 0.15 × 1.2⁴) ≈ 39.33 s
    expect(tr.vehicles).toBeCloseTo((1200 * 39.3312) / 3600, 2);
    expect(tr.spacing * tr.vehicles).toBeCloseTo(500);
    expect(linkTraffic(500, 30, 1000, 0).spacing).toBe(Infinity);
  });

  it('thins dots in 1-2-5 steps only when over the cap', () => {
    expect(displayFactor(6000, 7000)).toBe(1);
    expect(displayFactor(7001, 7000)).toBe(2);
    expect(displayFactor(30000, 7000)).toBe(5);
    expect(displayFactor(80000, 7000)).toBe(20);
  });

  it('signal phases: 45 % green per approach, crossing groups never green together', () => {
    let green0 = 0, both = 0;
    for (let t = 0; t < 90; t += 0.1) {
      const a = signalLamp(t, 17, 0), b = signalLamp(t, 17, 1);
      if (a === 'g') green0++;
      if (a === 'g' && b === 'g') both++;
    }
    expect(green0 / 900).toBeCloseTo(0.45, 2);
    expect(both).toBe(0);
  });

  it('groups opposite approaches together and crossing ones apart', () => {
    const E = 0, N = Math.PI / 2, W = Math.PI, S = -Math.PI / 2;
    expect(axisGroups([E, W, N, S + 0.3])).toEqual([0, 0, 1, 1]);
  });

  it('interpolates position and direction along a polyline', () => {
    const g = edgeGeometry([[17, 49.5], [17.01, 49.5], [17.01, 49.51]], 0.5, 0.3, 1);
    const p = pointAt(g, g.cum[1] + (g.cum[2] - g.cum[1]) / 2, { x: 0, y: 0, dx: 0, dy: 0 });
    expect(p.x).toBeCloseTo(g.x[1]);
    expect(p.y).toBeCloseTo((g.y[1] + g.y[2]) / 2);
    expect(p.dy).toBeCloseTo(-1); // northward = decreasing Mercator y
  });
});
