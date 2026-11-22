/** Point halfway along a line (screen-independent, in degrees scaled for Olomouc's latitude). */
export function midpoint(coords: GeoJSON.Position[]): GeoJSON.Position {
  return along(coords, 0.5);
}

/** Point at fraction t (0–1) of a line's length. */
export function along(coords: GeoJSON.Position[], t: number): GeoJSON.Position {
  const seg = (a: GeoJSON.Position, b: GeoJSON.Position) =>
    Math.hypot((b[0] - a[0]) * 0.65, b[1] - a[1]);
  let total = 0;
  for (let i = 1; i < coords.length; i++) total += seg(coords[i - 1], coords[i]);
  let left = total * t;
  for (let i = 1; i < coords.length; i++) {
    const d = seg(coords[i - 1], coords[i]);
    if (d >= left && d > 0) {
      const t = left / d,
        a = coords[i - 1],
        b = coords[i];
      return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    }
    left -= d;
  }
  return coords[0];
}

export const lineLength = (coords: GeoJSON.Position[]) =>
  coords
    .slice(1)
    .reduce((sum, b, i) => sum + Math.hypot((b[0] - coords[i][0]) * 0.65, b[1] - coords[i][1]), 0);
