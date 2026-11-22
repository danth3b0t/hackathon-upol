/** Length of a WGS84 polyline in metres (equirectangular, fine at city scale). */
export function lineLength(coords: readonly (readonly number[])[]): number {
  let m = 0;
  for (let i = 1; i < coords.length; i++) {
    const [x1, y1] = coords[i - 1]!;
    const [x2, y2] = coords[i]!;
    const kx = 111_320 * Math.cos((((y1! + y2!) / 2) * Math.PI) / 180);
    m += Math.hypot((x2! - x1!) * kx, (y2! - y1!) * 110_574);
  }
  return m;
}

/** "120 m", "1,2 km" (NBSP before the unit). */
export function formatLength(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10 || Math.round(m)}\u00A0m`;
  return `${(m / 1000).toFixed(1).replace(".", ",")}\u00A0km`;
}
