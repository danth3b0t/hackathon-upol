import { describe, expect, it } from 'vitest';
import { distanceToRoad } from './index';

describe('platform proximity to the selected road', () => {
  it('finds a platform near the middle of a long segment with distant endpoints', () => {
    const distance = distanceToRoad(17.25, 49.6005, [[17.24, 49.60], [17.26, 49.60]]);
    expect(distance).toBeGreaterThan(55);
    expect(distance).toBeLessThan(56);
  });

  it('uses the endpoint when the platform lies beyond the road', () => {
    const distance = distanceToRoad(17.252, 49.6, [[17.245, 49.6], [17.25, 49.6]]);
    expect(distance).toBeGreaterThan(140);
    expect(distance).toBeLessThan(150);
  });

  it('handles coincident vertices and uses every segment of a curved road', () => {
    const distance = distanceToRoad(17.25, 49.61, [[17.24, 49.6], [17.24, 49.6], [17.25, 49.61]]);
    expect(distance).toBe(0);
  });
});
