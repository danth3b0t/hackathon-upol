import type { NetworkIndex, Road } from "@uzavirky/map";

/**
 * Street chains: selected sections of one street that touch end to end form one group (both directions merged).
 * Local stand-in until packages/map ships sectionChain(); same landmark rule as the map's index (named road end
 * within 30 m, other street name).
 */
type P = GeoJSON.Position;
const MX = 72200,
  MY = 111200;
const TOUCH2 = 25 ** 2;
const LANDMARK2 = 30 ** 2;
const d2 = (a: P, b: P) => ((a[0] - b[0]) * MX) ** 2 + ((a[1] - b[1]) * MY) ** 2;
const cell = (v: number) => Math.floor(v * 2000);
const ends = (r: Road): [P, P] => [r.geometry.coordinates[0]!, r.geometry.coordinates.at(-1)!];

interface Topo {
  near(p: P, max2: number): { road: Road; p: P; end: 0 | 1 }[];
}
const cache = new WeakMap<NetworkIndex, Topo>();
function topo(index: NetworkIndex): Topo {
  let t = cache.get(index);
  if (t) return t;
  const grid = new Map<string, { road: Road; p: P; end: 0 | 1 }[]>();
  index.byId.forEach((road) => {
    ends(road).forEach((p, end) => {
      const k = cell(p[0]) + ":" + cell(p[1]);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k)!.push({ road, p, end: end as 0 | 1 });
    });
  });
  t = {
    near(p, max2) {
      const out = [];
      for (let x = cell(p[0]) - 1; x <= cell(p[0]) + 1; x++)
        for (let y = cell(p[1]) - 1; y <= cell(p[1]) + 1; y++)
          for (const e of grid.get(x + ":" + y) ?? []) if (d2(e.p, p) <= max2) out.push(e);
      return out;
    },
  };
  cache.set(index, t);
  return t;
}

/** Same street despite OSM spelling variants ("tř. Svobody" / "třída Svobody" / "Třída Svobody"). */
const sameStreet = (a: string | null, b: string | null) => !!a && !!b && norm(a) === norm(b);
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/^tř\.\s*/, "třída ")
    .replace(/^nám\.\s*/, "náměstí ")
    .trim();

const bearing = (r: Road) => {
  const [a, b] = ends(r);
  return (Math.atan2((b[0] - a[0]) * MX, (b[1] - a[1]) * MY) * 180) / Math.PI;
};

/** Nearest other named street at a point, or "". */
function landmark(index: NetworkIndex, p: P, own: string) {
  let best = LANDMARK2 + 1,
    name = "";
  for (const e of topo(index).near(p, LANDMARK2)) {
    const n = e.road.properties.name;
    if (!n || sameStreet(n, own)) continue;
    const d = d2(e.p, p);
    if (d < best) {
      best = d;
      name = n;
    }
  }
  return name;
}

export interface ChainRow {
  section: string;
  street: string;
  /** The section's directed edges (two when both directions exist). */
  roads: Road[];
}

export interface Chain<R extends ChainRow> {
  street: string;
  rows: R[];
  /** "v úseku A – B" over the whole chain, or null. */
  extent: string | null;
  /** "oba směry", "směr X" (one-way chain) or "část jednosměrně". */
  direction: string;
  /** Unselected sections of the same street that continue the chain at either end. */
  next: string[];
  /** Per-row "v úseku A – B" (street-name variants never count as a landmark). */
  rowExtent: Map<R, string | null>;
}

/** Groups rows into connected chains per street, ordered along the street. */
export function chains<R extends ChainRow>(index: NetworkIndex, rows: R[]): Chain<R>[] {
  const parent = rows.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  const touches = (a: R, b: R) =>
    sameStreet(a.street, b.street) &&
    ends(a.roads[0]!).some((p) => ends(b.roads[0]!).some((q) => d2(p, q) <= TOUCH2));
  for (let i = 0; i < rows.length; i++)
    for (let j = 0; j < i; j++) if (touches(rows[i]!, rows[j]!)) parent[find(i)] = find(j);
  const groups = new Map<number, R[]>();
  rows.forEach((r, i) => groups.set(find(i), [...(groups.get(find(i)) ?? []), r]));
  const selected = new Set(rows.map((r) => r.section));
  return [...groups.values()].map((g) => describe(index, g, selected));
}

function describe<R extends ChainRow>(
  index: NetworkIndex,
  g: R[],
  selected: Set<string>,
): Chain<R> {
  const street = g[0]!.street;
  // Free ends: road ends not shared with another row of the chain.
  const free: { p: P; end: 0 | 1; row: R }[] = [];
  for (const row of g)
    ends(row.roads[0]!).forEach((p, end) => {
      if (!g.some((o) => o !== row && ends(o.roads[0]!).some((q) => d2(p, q) <= TOUCH2)))
        free.push({ p, end: end as 0 | 1, row });
    });
  const oneWay = g.every((r) => r.roads.length === 1);
  const twoWay = g.every((r) => r.roads.length === 2);
  // Axis: the two free ends farthest apart (a divided road has four); one-way chains run entry → exit.
  let s = free[0]?.p ?? ends(g[0]!.roads[0]!)[0],
    e = free[1]?.p ?? ends(g[0]!.roads[0]!)[1];
  for (const x of free) for (const y of free) if (d2(x.p, y.p) > d2(s, e)) [s, e] = [x.p, y.p];
  const entry = free.find((f) => f.end === 0);
  if (oneWay && free.length === 2 && entry && d2(entry.p, e) < d2(entry.p, s)) [s, e] = [e, s];
  const along = (p: P) =>
    (p[0] - s[0]) * MX * (e[0] - s[0]) * MX + (p[1] - s[1]) * MY * (e[1] - s[1]) * MY;
  const placed = g.map((row) => {
    const [p, q] = ends(row.roads[0]!);
    const [from, to] = along(p) <= along(q) ? [p, q] : [q, p];
    return { row, from, to, key: along(from) + along(to) };
  });
  placed.sort((x, y) => x.key - y.key);
  const rows = placed.map((x) => x.row);
  const rowExtent = new Map<R, string | null>();
  const marks = placed.map(({ row, from, to }) => {
    const m = [landmark(index, from, street), landmark(index, to, street)] as const;
    rowExtent.set(
      row,
      m[0] && m[1] && m[0] !== m[1]
        ? `v úseku ${m[0]} – ${m[1]}`
        : m[0] || m[1]
          ? `u ${m[0] || m[1]}`
          : null,
    );
    return m;
  });
  const first = marks.map((m) => m[0] || m[1]).find(Boolean) ?? "";
  const last =
    [...marks]
      .reverse()
      .map((m) => m[1] || m[0])
      .find(Boolean) ?? "";
  const extent =
    first && last && first !== last
      ? `v úseku ${first} – ${last}`
      : first || last
        ? `u ${first || last}`
        : null;
  const towards = last;
  // Divided roads: one-way carriageways running opposite ways close both directions.
  const bearings = g.filter((r) => r.roads.length === 1).map((r) => bearing(r.roads[0]!));
  const opposite = bearings.some((a) =>
    bearings.some((b) => Math.abs(((a - b + 540) % 360) - 180) < 45),
  );
  const direction =
    twoWay || opposite
      ? "oba směry"
      : oneWay
        ? towards
          ? "směr " + towards
          : index.direction(rows.at(-1)!.roads[0]!)
        : "část jednosměrně";
  // Continuations: same-street roads touching a free end, not yet selected.
  const next = new Set<string>();
  for (const f of free)
    for (const e of topo(index).near(f.p, TOUCH2)) {
      if (!sameStreet(e.road.properties.name, street)) continue;
      const sid = index.sectionId(e.road.properties.id);
      if (!selected.has(sid)) next.add(sid);
    }
  // Divided road: the two carriageways of one piece read the same; say which way each runs.
  if (direction === "oba směry" && !twoWay)
    for (const row of g) {
      if (row.roads.length !== 1) continue;
      const to = landmark(index, ends(row.roads[0]!)[1], street);
      const base = rowExtent.get(row);
      rowExtent.set(
        row,
        [base, to ? "směr " + to : index.direction(row.roads[0]!)].filter(Boolean).join(" · "),
      );
    }
  return { street, rows, extent, direction, next: [...next], rowExtent };
}
