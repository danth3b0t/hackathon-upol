import type { Network, Road } from "./network";
import { roadName, twin as idTwin } from "./network";

/** Higher = more important road. Links rank just below their road. */
const RANK: Record<string, number> = {
  motorway: 8,
  motorway_link: 7.5,
  trunk: 7,
  trunk_link: 6.5,
  primary: 6,
  primary_link: 5.5,
  secondary: 5,
  secondary_link: 4.5,
  tertiary: 4,
  tertiary_link: 3.5,
  unclassified: 3,
  residential: 2,
  living_street: 1,
  service: 0,
};
const rank = (r: Road) => RANK[r.properties.class] ?? 0;
/** Ramps at least this long are interchange ramps (they end a section); shorter links are slip lanes of a junction. */
const RAMP_M = 100;
/**
 * A crossing street ends a section: same or higher class, or any street of tertiary class or higher (an at-grade
 * crossing, or an interchange ramp of that class), so main-road sections do not run across major junctions.
 */
const endsSection = (crossing: Road, road: Road) =>
  rank(crossing) >= rank(road) ||
  (rank(crossing) >= RANK.tertiary &&
    (!crossing.properties.class.endsWith("_link") || length(crossing) >= RAMP_M));
/** Local metres per degree in Olomouc. */
const MX = 72200,
  MY = 111200;
const dist = (a: GeoJSON.Position, b: GeoJSON.Position) =>
  Math.hypot((a[0] - b[0]) * MX, (a[1] - b[1]) * MY);
const length = (r: Road) =>
  r.geometry.coordinates.slice(1).reduce((s, p, i) => s + dist(r.geometry.coordinates[i], p), 0);
/** Edge ends closer than this are one junction (SUMO edges meet exactly; this absorbs rounding). */
const NODE_M = 3;
/** An edge running the opposite way with both ends within this distance is the other direction of the road. */
const TWIN_M = 15;
/**
 * A junction is every node within this distance: big (divided-road) junctions are several SUMO nodes, and a crossing
 * street may touch the walked node only with a lower-class piece while its main part meets a few metres away.
 */
const JUNCTION_M = 20;
/** The other carriageway of a divided road: same street, opposite way, mostly within this distance of the run. */
const CARRIAGEWAY_M = 40;

/** Distance in metres from a point to a polyline, and the polyline's direction (unit-free) at the nearest segment. */
function nearest(p: GeoJSON.Position, line: GeoJSON.Position[]) {
  let best = Infinity,
    dir: [number, number] = [0, 0];
  for (let i = 1; i < line.length; i++) {
    const ax = line[i - 1][0] * MX,
      ay = line[i - 1][1] * MY,
      bx = line[i][0] * MX - ax,
      by = line[i][1] * MY - ay,
      px = p[0] * MX - ax,
      py = p[1] * MY - ay;
    const t = Math.max(0, Math.min(1, (px * bx + py * by) / (bx * bx + by * by || 1)));
    const d = Math.hypot(px - t * bx, py - t * by);
    if (d < best) [best, dir] = [d, [bx, by]];
  }
  return { d: best, dir };
}

/** One group of selected edges: a connected run of one street, in one or both directions. */
export interface EdgeGroup {
  /** Street name ("Tylova"), or the class name for unnamed roads. */
  street: string;
  /** Edges in travel order of the group's main direction. */
  forward: string[];
  /** Selected edges of the opposite direction (twins of forward edges, or the other carriageway of a divided road). */
  backward: string[];
  /** All selected edges of the group. */
  edges: string[];
  /** "both": the opposite direction is selected along (≥ 90 % of) the run; "partial": in part; "one": not at all. */
  directions: "both" | "partial" | "one";
  /** Cross-street names at the start and end of the forward run (the most important other street there), or null. */
  from: string | null;
  to: string | null;
  /** Length of the forward run in metres (one direction, also for both-direction groups). */
  lengthM: number;
}

/**
 * Junction graph of the passenger network for semantic selection: sections between cross streets
 * ("Uzavřít navazující úseky") and grouping of a selection into streets with from/to names.
 */
export function buildTopology(network: Network) {
  const roads = new Map(
    network.features.filter((r) => r.properties.passenger).map((r) => [r.properties.id, r]),
  );
  // Junctions: cluster edge ends within NODE_M (grid + union-find).
  const ends: GeoJSON.Position[] = [];
  const endOwner: { id: string; atStart: boolean }[] = [];
  for (const [id, r] of roads) {
    const c = r.geometry.coordinates;
    ends.push(c[0], c[c.length - 1]);
    endOwner.push({ id, atStart: true }, { id, atStart: false });
  }
  const parent = ends.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const cellOf = (p: GeoJSON.Position, m: number) => [
    Math.floor((p[0] * MX) / m),
    Math.floor((p[1] * MY) / m),
  ];
  const grid = new Map<string, number[]>();
  ends.forEach((p, i) => {
    const [x, y] = cellOf(p, NODE_M);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        for (const j of grid.get(x + dx + ":" + (y + dy)) ?? [])
          if (dist(p, ends[j]) <= NODE_M) parent[find(i)] = find(j);
      }
    const key = x + ":" + y;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key)!.push(i);
  });
  const from = new Map<string, number>(),
    to = new Map<string, number>();
  const outs = new Map<number, string[]>(),
    ins = new Map<number, string[]>();
  endOwner.forEach(({ id, atStart }, i) => {
    const node = find(i);
    (atStart ? from : to).set(id, node);
    const list = atStart ? outs : ins;
    if (!list.has(node)) list.set(node, []);
    list.get(node)!.push(id);
  });
  const nodePos = new Map<number, GeoJSON.Position>();
  ends.forEach((p, i) => {
    if (!nodePos.has(find(i))) nodePos.set(find(i), p);
  });
  // Nodes by position at TWIN_M resolution for geometric twins.
  const nodeGrid = new Map<string, number[]>();
  for (const [node, p] of nodePos) {
    const [x, y] = cellOf(p, TWIN_M),
      key = x + ":" + y;
    if (!nodeGrid.has(key)) nodeGrid.set(key, []);
    nodeGrid.get(key)!.push(node);
  }
  const nodesNear = (p: GeoJSON.Position, radius = TWIN_M) => {
    const [x, y] = cellOf(p, TWIN_M),
      k = Math.ceil(radius / TWIN_M),
      out: number[] = [];
    for (let dx = -k; dx <= k; dx++)
      for (let dy = -k; dy <= k; dy++) {
        for (const n of nodeGrid.get(x + dx + ":" + (y + dy)) ?? [])
          if (dist(p, nodePos.get(n)!) <= radius) out.push(n);
      }
    return out;
  };

  const twins = new Map<string, string | null>();
  /** The opposite direction of an edge: id twin, else an edge running back between the same ends (≤ 15 m). */
  function twinOf(id: string): string | null {
    if (twins.has(id)) return twins.get(id)!;
    let found: string | null = roads.has(idTwin(id)) ? idTwin(id) : null;
    const r = roads.get(id);
    if (!found && r) {
      const c = r.geometry.coordinates,
        start = c[0],
        end = c[c.length - 1];
      for (const node of nodesNear(end)) {
        for (const other of outs.get(node) ?? []) {
          if (other === id) continue;
          const oc = roads.get(other)!.geometry.coordinates;
          if (
            dist(oc[oc.length - 1], start) <= TWIN_M &&
            Math.abs(length(roads.get(other)!) - length(r)) <= 2 * TWIN_M
          ) {
            found = other;
            break;
          }
        }
        if (found) break;
      }
    }
    twins.set(id, found);
    return found;
  }

  const byName = new Map<string, string[]>();
  for (const [id, r] of roads) {
    const n = r.properties.name;
    if (!n) continue;
    if (!byName.has(n)) byName.set(n, []);
    byName.get(n)!.push(id);
  }
  /**
   * Edges of the other carriageway of a divided (named) road along a run: same name, no id/geometric twin, running the
   * opposite way, with both ends and at least 3/4 of their points within CARRIAGEWAY_M of the run. Optionally limited to 'within'.
   */
  function carriageway(run: string[], within?: Set<string>) {
    const first = roads.get(run[0])!;
    const name = first.properties.name;
    if (!name) return [];
    const line = run.flatMap((e) => roads.get(e)!.geometry.coordinates);
    const own = new Set(run);
    const out: string[] = [];
    for (const c of byName.get(name) ?? []) {
      if (own.has(c) || (within && !within.has(c)) || twinOf(c)) continue;
      const cc = roads.get(c)!.geometry.coordinates;
      const near = cc.map((q) => nearest(q, line));
      // Mostly alongside, and both ends too: an edge reaching past the run's end junction is not part of the section.
      if (near.filter((n) => n.d <= CARRIAGEWAY_M).length < 0.75 * cc.length) continue;
      if (near[0].d > CARRIAGEWAY_M || near[near.length - 1].d > CARRIAGEWAY_M) continue;
      const vx = (cc[cc.length - 1][0] - cc[0][0]) * MX,
        vy = (cc[cc.length - 1][1] - cc[0][1]) * MY;
      const { dir } = near[Math.floor(near.length / 2)];
      if (vx * dir[0] + vy * dir[1] < 0) out.push(c);
    }
    return out;
  }

  /** Same street: equal names; unnamed roads match unnamed roads of the same class. */
  const sameStreet = (a: Road, b: Road) =>
    a.properties.name
      ? a.properties.name === b.properties.name
      : !b.properties.name && a.properties.class === b.properties.class;
  /** Edges (both directions) meeting at a node. */
  const atNode = (node: number) => [...(outs.get(node) ?? []), ...(ins.get(node) ?? [])];

  /** The next (forward) or previous edge of the same street through a node, or null at a junction that ends the section. */
  function step(
    id: string,
    forward: boolean,
    within?: Set<string>,
    stopAtJunctions = true,
  ): string | null {
    const r = roads.get(id)!,
      node = (forward ? to : from).get(id)!;
    const back = twinOf(id);
    const candidates =
      (forward ? outs : ins)
        .get(node)
        ?.filter((c) => c !== id && c !== back && (!within || within.has(c))) ?? [];
    // U-turns: an edge leading straight back to where this one started.
    const other = (forward ? from : to).get(id);
    const same = candidates.filter(
      (c) => sameStreet(r, roads.get(c)!) && (forward ? to : from).get(c) !== other,
    );
    if (same.length !== 1) return null;
    const next = same[0];
    if (stopAtJunctions) {
      const own = new Set([id, back, next, twinOf(next)]);
      const here = nodePos.get(node)!,
        behind = nodePos.get((forward ? from : to).get(id)!)!,
        beyond = nodePos.get((forward ? to : from).get(next)!)!;
      // A crossing at a nearby node counts unless it lies along the current edge (already passed) or the next one
      // (a stub inside the junction: the walk takes the stub and stops at the crossing's own node).
      const crossing = nodesNear(here, JUNCTION_M).some(
        (n) =>
          (n === node ||
            (dist(nodePos.get(n)!, beyond) > dist(nodePos.get(n)!, here) &&
              dist(nodePos.get(n)!, behind) > dist(nodePos.get(n)!, here))) &&
          atNode(n).some(
            (c) => !own.has(c) && !sameStreet(r, roads.get(c)!) && endsSection(roads.get(c)!, r),
          ),
      );
      if (crossing) return null;
    }
    return next;
  }

  function walk(id: string, within?: Set<string>, stopAtJunctions = true) {
    const run = [id],
      seen = new Set(run);
    for (
      let e: string | null = id;
      (e = step(e, false, within, stopAtJunctions)) && !seen.has(e);
    ) {
      run.unshift(e);
      seen.add(e);
    }
    for (let e: string | null = id; (e = step(e, true, within, stopAtJunctions)) && !seen.has(e);) {
      run.push(e);
      seen.add(e);
    }
    return run;
  }

  /**
   * The section around an edge: consecutive edges of the same street, up to junctions with another street of the same
   * or higher class or a fork, plus their opposite directions. "forward" is in the given edge's travel direction.
   */
  function sectionChain(id: string) {
    if (!roads.has(id)) return null;
    const forward = walk(id);
    const backward = forward
      .map(twinOf)
      .filter((t): t is string => !!t)
      .reverse();
    // Divided roads: the other carriageway has no twins; take its edges running alongside this run.
    if (forward.some((e) => !twinOf(e)))
      for (const c of carriageway(forward)) if (!backward.includes(c)) backward.push(c);
    return { forward, backward, edges: [...forward, ...backward] };
  }

  /**
   * Most important other street at a node (cross-street name), or null. Big junctions are several SUMO nodes,
   * so streets meeting within TWIN_M of the node count too.
   */
  function crossName(node: number | undefined, street: Road) {
    if (node == null) return null;
    let best: Road | null = null;
    for (const c of nodesNear(nodePos.get(node)!).flatMap(atNode)) {
      const r = roads.get(c)!;
      if (!r.properties.name || sameStreet(street, r)) continue;
      if (
        !best ||
        rank(r) > rank(best) ||
        (rank(r) === rank(best) && r.properties.name < best.properties.name!)
      )
        best = r;
    }
    return best?.properties.name ?? null;
  }

  /** Groups selected edges into connected same-street runs; unknown ids are ignored. */
  function groupEdges(ids: Iterable<string>): EdgeGroup[] {
    const remaining = new Set([...ids].filter((id) => roads.has(id)));
    const groups: EdgeGroup[] = [];
    while (remaining.size) {
      // Longest run first, so a direction with gaps (missing twins) does not split the group. Ties: digitised
      // direction ('-' less) first, then by id, for a deterministic result.
      const order = [...remaining].sort(
        (a, b) => Number(a.startsWith("-")) - Number(b.startsWith("-")) || (a < b ? -1 : 1),
      );
      let forward: string[] = [];
      for (const start of order) {
        const run = walk(start, remaining, false);
        if (run.length > forward.length) forward = run;
      }
      const backward: string[] = [];
      for (const e of forward) {
        remaining.delete(e);
        const t = twinOf(e);
        if (t && remaining.has(t)) {
          backward.unshift(t);
          remaining.delete(t);
        }
      }
      if (forward.some((e) => !twinOf(e)))
        for (const c of carriageway(forward, remaining)) {
          backward.push(c);
          remaining.delete(c);
        }
      const metres = (ids: string[]) => ids.reduce((s, e) => s + length(roads.get(e)!), 0);
      const forwardM = metres(forward),
        backwardM = metres(backward);
      const first = roads.get(forward[0])!,
        last = roads.get(forward[forward.length - 1])!;
      groups.push({
        street: roadName(first),
        forward,
        backward,
        edges: [...forward, ...backward],
        // By length: divided carriageways do not pair edge by edge.
        directions:
          backward.length === 0 ? "one" : backwardM >= 0.9 * forwardM ? "both" : "partial",
        from: crossName(from.get(forward[0]), first),
        to: crossName(to.get(forward[forward.length - 1]), last),
        lengthM: Math.round(forwardM),
      });
    }
    return groups;
  }

  return { sectionChain, groupEdges, twinOf };
}
export type Topology = ReturnType<typeof buildTopology>;
