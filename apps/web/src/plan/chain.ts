import type { EdgeGroup, NetworkIndex, Road, Topology } from "@uzavirky/map";

/**
 * Header texts and "Uzavřít navazující úseky" on top of the map package's topology (groupEdges / sectionChain).
 */
type P = GeoJSON.Position;
const MX = 72200,
  MY = 111200;
const TOUCH2 = 15 ** 2;
const d2 = (a: P, b: P) => ((a[0] - b[0]) * MX) ** 2 + ((a[1] - b[1]) * MY) ** 2;
const ends = (r: Road): [P, P] => [r.geometry.coordinates[0]!, r.geometry.coordinates.at(-1)!];

const norm = (s: string | null | undefined) =>
  (s ?? "")
    .toLowerCase()
    .replace(/^tř\.\s*/, "třída ")
    .replace(/^nám\.\s*/, "náměstí ");
const MERGE2 = 60 ** 2;

interface Row {
  section: string;
  edges: string[];
  extent: string | null;
}
export interface StreetGroup<R extends Row> {
  street: string;
  extent: string | null;
  direction: string | null;
  lengthM: number;
  rows: (R & { label: string | null })[];
  edges: string[];
  next: string[];
}

/**
 * One display group per street chain. groupEdges keeps the carriageways of a divided road (> 15 m apart) and OSM name
 * variants ("tř." / "třída") apart; touching runs of one street are merged here so both directions read as one.
 */
export function streetGroups<R extends Row>(
  index: NetworkIndex,
  topo: Topology,
  rows: R[],
): StreetGroup<R>[] {
  const runs = topo.groupEdges(rows.flatMap((r) => r.edges));
  const tips = (g: EdgeGroup) => [
    ends(index.byId.get(g.forward[0]!)!)[0],
    ends(index.byId.get(g.forward.at(-1)!)!)[1],
  ];
  const parent = runs.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  for (let i = 0; i < runs.length; i++)
    for (let j = i + 1; j < runs.length; j++)
      if (
        norm(runs[i]!.street) === norm(runs[j]!.street) &&
        tips(runs[i]!).some((p) => tips(runs[j]!).some((q) => d2(p, q) <= MERGE2))
      )
        parent[find(j)] = find(i);
  const selected = new Set(rows.map((r) => r.section));
  const out: StreetGroup<R>[] = [];
  for (let i = 0; i < runs.length; i++) {
    if (find(i) !== i) continue;
    const members = runs.filter((_, j) => find(j) === i);
    const main = members.reduce((a, b) => (b.lengthM > a.lengthM ? b : a));
    const [s, e] = tips(main);
    const ax = [(e[0] - s[0]) * MX, (e[1] - s[1]) * MY];
    const sameWay = (g: EdgeGroup) => {
      const [p, q] = tips(g);
      return (q[0] - p[0]) * MX * ax[0] + (q[1] - p[1]) * MY * ax[1] >= 0;
    };
    // Ends of all runs as named points; the extent spans the two farthest apart.
    const named = members.flatMap((g) => {
      const [p, q] = tips(g);
      return [
        { p, n: g.from },
        { p: q, n: g.to },
      ].filter((x): x is { p: P; n: string } => !!x.n);
    });
    let a = named[0],
      b = named[0];
    for (const x of named)
      for (const y of named) if (a && b && d2(x.p, y.p) > d2(a.p, b.p)) [a, b] = [x, y];
    if (a && b && d2(a.p, e) < d2(a.p, s)) [a, b] = [b, a];
    const both = members.some((g) => g.directions !== "one") || members.some((g) => !sameWay(g));
    const single = members.length === 1 ? groupTexts(index, main) : null;
    const extent = a && b && a.n !== b.n ? `v úseku ${a.n} – ${b.n}` : a ? `u ${a.n}` : null;
    const direction = !both
      ? (single?.direction ?? (b ? "směr " + b.n : null))
      : members.every((g) => g.directions === "both") ||
          (members.length > 1 && members.every((g) => g.directions === "one"))
        ? "oba směry"
        : "oba směry jen v části";
    const edges = members.flatMap((g) => g.edges);
    const lengthM = Math.max(
      ...[true, false].map((w) =>
        members.filter((g) => sameWay(g) === w).reduce((t, g) => t + g.lengthM, 0),
      ),
    );
    const order = new Map(
      [
        ...main.forward,
        ...members.filter((g) => g !== main).flatMap((g) => g.forward),
        ...members.flatMap((g) => g.backward),
      ].map((id, k) => [index.sectionId(id), k]),
    );
    const groupExtent = extent;
    const mine = rows
      .filter((r) => r.edges.some((id) => edges.includes(id)))
      .sort((x, y) => (order.get(x.section) ?? 0) - (order.get(y.section) ?? 0))
      .map((r) => {
        // Divided road: the two carriageways of one piece read the same; name the way this one runs.
        const road = r.edges.length === 1 && both ? index.byId.get(r.edges[0]!) : undefined;
        // A name variant of the street itself ("tř." vs "třída") is no landmark.
        const own = (n: string) => norm(n) === norm(main.street);
        const m = r.extent?.match(/^(?:v úseku (.+) – (.+)|u (.+))$/);
        const marks = m ? [m[1] ?? m[3]!, m[2]].filter((x): x is string => !!x && !own(x)) : [];
        const extent =
          marks.length === 2
            ? `v úseku ${marks[0]} – ${marks[1]}`
            : marks[0]
              ? `u ${marks[0]}`
              : m
                ? null
                : r.extent;
        return {
          ...r,
          // No own landmark (e.g. one carriageway of a divided road): fall back to the group's extent.
          label: road
            ? [extent ?? groupExtent, index.direction(road)].filter(Boolean).join(" · ") || null
            : extent,
        };
      });
    const next = new Set(members.flatMap((g) => continuations(index, topo, g, selected)));
    out.push({
      street: main.street,
      extent,
      direction,
      lengthM,
      rows: mine,
      edges,
      next: [...next],
    });
  }
  return out;
}

/** "tř. Svobody · v úseku Lafayettova – 17. listopadu · oba směry" parts. */
export function groupTexts(index: NetworkIndex, g: EdgeGroup) {
  const extent =
    g.from && g.to && g.from !== g.to
      ? `v úseku ${g.from} – ${g.to}`
      : g.from || g.to
        ? `u ${g.from || g.to}`
        : null;
  const last = index.byId.get(g.forward.at(-1)!);
  const direction =
    g.directions === "both"
      ? "oba směry"
      : g.directions === "partial"
        ? "oba směry jen v části"
        : g.to
          ? "směr " + g.to
          : last
            ? index.direction(last)
            : null;
  return { extent, direction };
}

/**
 * Sections that continue a group: first the rest of its own section between cross streets, else the sections of
 * the same street beyond either end.
 */
export function continuations(
  index: NetworkIndex,
  topo: Topology,
  g: EdgeGroup,
  selected: Set<string>,
) {
  const out = new Set<string>();
  const add = (edges: string[] | undefined) =>
    edges?.forEach((e) => {
      const sid = index.sectionId(e);
      if (!selected.has(sid)) out.add(sid);
    });
  for (const e of [g.forward[0]!, g.forward.at(-1)!]) add(topo.sectionChain(e)?.edges);
  if (out.size) return [...out];
  const first = index.byId.get(g.forward[0]!),
    last = index.byId.get(g.forward.at(-1)!);
  if (!first || !last) return [];
  const name = first.properties.name;
  const tips = [ends(first)[0], ends(last)[1]];
  if (!name) return [];
  // One neighbouring chain per end and click, so the selection grows predictably.
  for (const tip of tips) {
    for (const road of index.byId.values()) {
      if (norm(road.properties.name) !== norm(name)) continue;
      if (g.edges.includes(road.properties.id) || selected.has(index.sectionId(road.properties.id)))
        continue;
      if (ends(road).some((p) => d2(p, tip) <= TOUCH2)) {
        add(topo.sectionChain(road.properties.id)?.edges);
        break;
      }
    }
  }
  return [...out];
}
