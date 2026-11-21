import { DirectedGraph } from 'graphology';

/** Directed road network. Arrays are indexed by link id. t0 in seconds, cap in veh/h. */
export interface Network {
  numNodes: number;
  from: Int32Array;
  to: Int32Array;
  t0: Float64Array;
  cap: Float64Array;
  /** BPR: t = t0 * (1 + alpha * (x / cap) ^ beta) */
  alpha: number;
  beta: number;
  /**
   * Optional Akçelik (1991) delay parameter J per link (0 = use BPR). For J > 0, with x = v / cap and T = 1 h:
   * t = t0 + 900 · [(x − 1) + √((x − 1)² + 8·J·x / cap)] seconds - the queueing delay that a BPR curve misses.
   */
  akcelikJ?: Float64Array;
  /** Optional turn table (link-to-link); without it any link may follow any other at no cost. */
  turns?: TurnTable;
}

/**
 * Allowed movements: for link a, successors turnTo[turnStart[a] .. turnStart[a + 1]) with a fixed
 * delay turnPen (s) for the junction movement. Movements not listed are banned.
 */
export interface TurnTable { start: Int32Array; to: Int32Array; pen: Float64Array }

/** Trips (veh/h) from an origin node to destination nodes. */
export interface OriginDemand {
  origin: number;
  dests: Int32Array;
  trips: Float64Array;
  /** Optional demand-group id per destination (used only with a Tracker). */
  groups?: Int32Array;
}

/**
 * Records, for selected ("counted") links, how many trips of each demand group use them in the
 * Frank–Wolfe solution (the convex combination of all-or-nothing loadings). Used by matrix estimation.
 * usage[g] maps counted link -> veh/h of group g on that link.
 */
export interface Tracker {
  counted: ReadonlySet<number>;
  usage: Map<number, number>[];
  /** internal: global scale so that a (1-θ) shrink of all entries is O(1) */
  scale?: number;
}

/** 'ue': every driver picks their own fastest route (selfish). 'so': routes minimise total time. */
export type Mode = 'ue' | 'so';

export interface AssignmentState {
  iteration: number;
  /** Relative gap; 0 at equilibrium/optimum. */
  gap: number;
  flows: Float64Array;
  /** Actual travel time per link (s) at current flows. */
  times: Float64Array;
  totalVehHours: number;
  servedTrips: number;
  unservedTrips: number;
}

export function linkTime(net: Network, i: number, x: number): number {
  const J = net.akcelikJ?.[i];
  if (J) {
    const r = x / net.cap[i] - 1;
    return net.t0[i] + 900 * (r + Math.sqrt(r * r + (8 * J * (r + 1)) / net.cap[i]));
  }
  return net.t0[i] * (1 + net.alpha * Math.pow(x / net.cap[i], net.beta));
}

/** Cost seen by the router: own travel time (UE) or marginal social cost t + x*t'(x) (SO). */
export function routingCost(net: Network, mode: Mode, i: number, x: number): number {
  const t = linkTime(net, i, x);
  if (mode === 'ue') return t;
  const J = net.akcelikJ?.[i];
  if (J) {
    const c = net.cap[i], r = x / c - 1, root = Math.sqrt(r * r + (8 * J * (r + 1)) / c);
    return t + (x * 900 / c) * (1 + (r + (4 * J) / c) / root);
  }
  return t + net.t0[i] * net.alpha * net.beta * Math.pow(x / net.cap[i], net.beta);
}

export function buildGraph(net: Network, closed: ReadonlySet<number>): DirectedGraph {
  const g = new DirectedGraph();
  for (let n = 0; n < net.numNodes; n++) g.addNode(n);
  for (let i = 0; i < net.from.length; i++) {
    if (!closed.has(i)) g.addEdgeWithKey(i, net.from[i], net.to[i]);
  }
  return g;
}

/** Outgoing open links per node (compressed sparse rows). */
interface Adjacency { start: Int32Array; link: Int32Array }

function buildAdjacency(net: Network, closed: ReadonlySet<number>): Adjacency {
  const n = net.numNodes;
  const start = new Int32Array(n + 1);
  for (let i = 0; i < net.from.length; i++) if (!closed.has(i)) start[net.from[i] + 1]++;
  for (let v = 0; v < n; v++) start[v + 1] += start[v];
  const fill = start.slice(0, n);
  const link = new Int32Array(start[n]);
  for (let i = 0; i < net.from.length; i++) if (!closed.has(i)) link[fill[net.from[i]]++] = i;
  return { start, link };
}

/**
 * All-or-nothing with a turn table: Dijkstra over links (a label per link), so each movement can carry its own
 * delay or be banned. Returns link flows and the total junction delay of the loading (veh·s), which Frank–Wolfe
 * needs because turn delays are part of the path cost but not of any link.
 */
function allOrNothingTurns(net: Network, open: Uint8Array, demand: OriginDemand[], cost: Float64Array,
  aon?: Map<number, number>[]) {
  const T = net.turns!;
  const n = net.numNodes;
  const m = net.from.length;
  const flows = new Float64Array(m);
  const dist = new Float64Array(m);
  const pred = new Int32Array(m);
  const penIn = new Float64Array(m);
  const done = new Uint8Array(m);
  const order = new Int32Array(m);
  const acc = new Float64Array(m);
  const via = new Int32Array(n);  // first settled (= cheapest) link arriving at each node
  const heap = new Heap(m * 4 + 16);
  const outStart = new Int32Array(n + 1);
  for (let i = 0; i < m; i++) outStart[net.from[i] + 1]++;
  for (let v = 0; v < n; v++) outStart[v + 1] += outStart[v];
  const fill = outStart.slice(0, n), outLink = new Int32Array(m);
  for (let i = 0; i < m; i++) outLink[fill[net.from[i]]++] = i;
  let unserved = 0, junctionDelay = 0;

  for (const od of demand) {
    dist.fill(Infinity); pred.fill(-1); done.fill(0); via.fill(-1);
    heap.size = 0;
    let settled = 0;
    for (let k = outStart[od.origin]; k < outStart[od.origin + 1]; k++) {
      const l = outLink[k];
      if (!open[l]) continue;
      dist[l] = cost[l]; penIn[l] = 0;
      heap.push(cost[l], l);
    }
    while (heap.size > 0) {
      const a = heap.pop();
      if (done[a]) continue;
      done[a] = 1;
      order[settled++] = a;
      if (via[net.to[a]] < 0) via[net.to[a]] = a;
      const da = dist[a];
      for (let k = T.start[a]; k < T.start[a + 1]; k++) {
        const b = T.to[k];
        if (!open[b]) continue;
        const db = da + T.pen[k] + cost[b];
        if (db < dist[b]) { dist[b] = db; pred[b] = a; penIn[b] = T.pen[k]; heap.push(db, b); }
      }
    }
    if (aon && od.groups) {
      if (!trackHead || trackHead.length < m) trackHead = new Int32Array(m);
      trackLink.length = 0; trackPrev.length = 0;
      for (let k = 0; k < settled; k++) {
        const a = order[k], parent = pred[a] >= 0 ? trackHead[pred[a]] : -1;
        if (countedLinks!.has(a)) { trackLink.push(a); trackPrev.push(parent); trackHead[a] = trackLink.length - 1; }
        else trackHead[a] = parent;
      }
      for (let k = 0; k < od.dests.length; k++) {
        const d = od.dests[k];
        if (d === od.origin || via[d] < 0) continue;
        const usage = aon[od.groups[k]];
        for (let e = trackHead[via[d]]; e >= 0; e = trackPrev[e]) usage.set(trackLink[e], (usage.get(trackLink[e]) ?? 0) + od.trips[k]);
      }
    }
    for (let k = 0; k < od.dests.length; k++) {
      const d = od.dests[k];
      if (d === od.origin) continue;
      if (via[d] < 0) unserved += od.trips[k];
      else acc[via[d]] += od.trips[k];
    }
    for (let k = settled - 1; k >= 0; k--) {
      const a = order[k], x = acc[a];
      if (!x) continue;
      acc[a] = 0;
      flows[a] += x;
      if (pred[a] >= 0) { acc[pred[a]] += x; junctionDelay += x * penIn[a]; }
    }
  }
  return { flows, unserved, junctionDelay };
}

/** Binary min-heap of (key, id) with lazy deletion. */
class Heap {
  size = 0;
  private key: Float64Array;
  private id: Int32Array;
  constructor(capacity: number) { this.key = new Float64Array(capacity); this.id = new Int32Array(capacity); }
  push(key: number, id: number) {
    if (this.size === this.key.length) {
      const k = new Float64Array(this.size * 2); k.set(this.key); this.key = k;
      const i = new Int32Array(this.size * 2); i.set(this.id); this.id = i;
    }
    let k = this.size++;
    while (k > 0) {
      const parent = (k - 1) >> 1;
      if (this.key[parent] <= key) break;
      this.key[k] = this.key[parent]; this.id[k] = this.id[parent];
      k = parent;
    }
    this.key[k] = key; this.id[k] = id;
  }
  pop(): number {
    const top = this.id[0];
    const key = this.key[--this.size], id = this.id[this.size];
    let k = 0;
    for (;;) {
      let c = 2 * k + 1;
      if (c >= this.size) break;
      if (c + 1 < this.size && this.key[c + 1] < this.key[c]) c++;
      if (this.key[c] >= key) break;
      this.key[k] = this.key[c]; this.id[k] = this.id[c];
      k = c;
    }
    this.key[k] = key; this.id[k] = id;
    return top;
  }
}

/**
 * All-or-nothing: load every trip on its cheapest path under fixed link costs.
 * Dijkstra over typed arrays with a binary heap (lazy deletion).
 */
function allOrNothing(net: Network, adj: Adjacency, demand: OriginDemand[], cost: Float64Array,
  aon?: Map<number, number>[]) {
  const n = net.numNodes;
  const m = net.from.length;
  const flows = new Float64Array(m);
  const dist = new Float64Array(n);
  const pred = new Int32Array(n);
  const done = new Uint8Array(n);
  const order = new Int32Array(n);
  const acc = new Float64Array(n);
  const heapKey = new Float64Array(m + n);
  const heapNode = new Int32Array(m + n);
  let unserved = 0;

  for (const od of demand) {
    dist.fill(Infinity);
    pred.fill(-1);
    done.fill(0);
    let size = 0;
    let settled = 0;
    const push = (key: number, node: number) => {
      let k = size++;
      while (k > 0) {
        const parent = (k - 1) >> 1;
        if (heapKey[parent] <= key) break;
        heapKey[k] = heapKey[parent];
        heapNode[k] = heapNode[parent];
        k = parent;
      }
      heapKey[k] = key;
      heapNode[k] = node;
    };
    const pop = () => {
      const top = heapNode[0];
      const key = heapKey[--size];
      const node = heapNode[size];
      let k = 0;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= size) break;
        if (c + 1 < size && heapKey[c + 1] < heapKey[c]) c++;
        if (heapKey[c] >= key) break;
        heapKey[k] = heapKey[c];
        heapNode[k] = heapNode[c];
        k = c;
      }
      heapKey[k] = key;
      heapNode[k] = node;
      return top;
    };

    dist[od.origin] = 0;
    push(0, od.origin);
    while (size > 0) {
      const u = pop();
      if (done[u]) continue;
      done[u] = 1;
      order[settled++] = u;
      const du = dist[u];
      for (let a = adj.start[u]; a < adj.start[u + 1]; a++) {
        const l = adj.link[a];
        const v = net.to[l];
        const dv = du + cost[l];
        if (dv < dist[v]) {
          dist[v] = dv;
          pred[v] = l;
          push(dv, v);
        }
      }
    }

    if (aon && od.groups) {
      // Counted links on each node's path, as a linked list through the shortest-path tree (parents settle first).
      if (!trackHead || trackHead.length < n) trackHead = new Int32Array(n);
      trackLink.length = 0; trackPrev.length = 0;
      trackHead[od.origin] = -1;
      for (let k = 1; k < settled; k++) {
        const w = order[k], l = pred[w], parent = trackHead[net.from[l]];
        if (countedLinks!.has(l)) { trackLink.push(l); trackPrev.push(parent); trackHead[w] = trackLink.length - 1; }
        else trackHead[w] = parent;
      }
      for (let k = 0; k < od.dests.length; k++) {
        const d = od.dests[k];
        if (d === od.origin || !done[d]) continue;
        const usage = aon[od.groups[k]];
        for (let e = trackHead[d]; e >= 0; e = trackPrev[e]) usage.set(trackLink[e], (usage.get(trackLink[e]) ?? 0) + od.trips[k]);
      }
    }
    for (let k = 0; k < od.dests.length; k++) {
      const d = od.dests[k];
      if (d === od.origin) continue;
      if (!done[d]) unserved += od.trips[k];
      else acc[d] += od.trips[k];
    }
    // Walk the shortest-path tree from the farthest node back to the origin.
    for (let k = settled - 1; k > 0; k--) {
      const w = order[k];
      const x = acc[w];
      if (!x) continue;
      acc[w] = 0;
      const l = pred[w];
      flows[l] += x;
      acc[net.from[l]] += x;
    }
    acc[od.origin] = 0;
  }
  return { flows, unserved };
}

let trackHead: Int32Array | undefined;
const trackLink: number[] = [];
const trackPrev: number[] = [];
let countedLinks: ReadonlySet<number> | undefined;

/**
 * Frank-Wolfe static traffic assignment with BPR link costs. Yields after every iteration
 * so callers can animate convergence or stop early. Closed links carry no traffic; trips
 * with no remaining path are reported as unserved.
 */
export function* frankWolfe(
  net: Network,
  demand: OriginDemand[],
  opts: { mode: Mode; closed?: ReadonlySet<number>; maxIterations?: number; targetGap?: number; track?: Tracker },
): Generator<AssignmentState> {
  const { mode, closed = new Set(), maxIterations = 100, targetGap = 1e-4, track } = opts;
  const groupCount = track?.usage.length ?? 0;
  const freshAon = () => (track ? Array.from({ length: groupCount }, () => new Map<number, number>()) : undefined);
  if (track) { countedLinks = track.counted; track.scale = 1; }
  // usage = scale × stored; stored values are kept in track.usage.
  const mergeAon = (aon: Map<number, number>[] | undefined, theta: number) => {
    if (!track || !aon) return;
    track.scale! *= 1 - theta;
    if (track.scale! < 1e-6) {  // renormalise
      for (const m of track.usage) for (const [k, v] of m) m.set(k, v * track.scale!);
      track.scale = 1;
    }
    const add = theta / track.scale!;
    aon.forEach((m, g) => { const u = track.usage[g]; for (const [k, v] of m) u.set(k, (u.get(k) ?? 0) + v * add); });
  };
  const finishTrack = () => {
    if (!track) return;
    for (const m of track.usage) for (const [k, v] of m) m.set(k, v * track.scale!);
    track.scale = 1;
  };
  const m = net.from.length;
  const adj = buildAdjacency(net, closed);
  const open = new Uint8Array(m).fill(1);
  for (const l of closed) open[l] = 0;
  const load = (c: Float64Array, a?: Map<number, number>[]) =>
    net.turns ? allOrNothingTurns(net, open, demand, c, a) : { ...allOrNothing(net, adj, demand, c, a), junctionDelay: 0 };
  const cost = new Float64Array(m);
  const fillCost = (x: Float64Array) => {
    for (let i = 0; i < m; i++) cost[i] = routingCost(net, mode, i, x[i]);
  };

  const totalTrips = demand.reduce((s, od) => s + od.trips.reduce((a, b) => a + b, 0), 0);
  fillCost(new Float64Array(m));
  const aon0 = freshAon();
  let { flows: x, unserved, junctionDelay: px } = load(cost, aon0);
  if (track) { track.usage.forEach((u, g) => { u.clear(); for (const [k, v] of aon0![g]) u.set(k, v); }); track.scale = 1; }

  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    fillCost(x);
    const aon = freshAon();
    const { flows: y, junctionDelay: py } = load(cost, aon);
    // Fixed turn delays are linear in the turn flows, so they enter the gap and line search as constants.
    let current = px;
    let best = py;
    for (let i = 0; i < m; i++) {
      current += x[i] * cost[i];
      best += y[i] * cost[i];
    }
    const gap = current > 0 ? (current - best) / current : 0;

    // Line search: root of d/dθ objective = Σ (y - x) · cost(x + θ (y - x)) on [0, 1].
    const slope = (theta: number) => {
      let s = py - px;
      for (let i = 0; i < m; i++) {
        const d = y[i] - x[i];
        if (d !== 0) s += d * routingCost(net, mode, i, x[i] + theta * d);
      }
      return s;
    };
    let theta = 1;
    if (slope(1) > 0) {
      let lo = 0;
      let hi = 1;
      for (let k = 0; k < 30; k++) {
        const mid = (lo + hi) / 2;
        if (slope(mid) > 0) hi = mid;
        else lo = mid;
      }
      theta = (lo + hi) / 2;
    }
    const next = new Float64Array(m);
    for (let i = 0; i < m; i++) next[i] = x[i] + theta * (y[i] - x[i]);
    x = next;
    px += theta * (py - px);
    mergeAon(aon, theta);

    const times = new Float64Array(m);
    let vehSeconds = px;
    for (let i = 0; i < m; i++) {
      times[i] = linkTime(net, i, x[i]);
      vehSeconds += x[i] * times[i];
    }
    const done = gap < targetGap || iteration === maxIterations;
    if (done) finishTrack();
    yield {
      iteration, gap, flows: x, times, totalVehHours: vehSeconds / 3600,
      servedTrips: totalTrips - unserved, unservedTrips: unserved,
    };
    if (done) return;
  }
}

/** Run to convergence and return the final state. */
export function solve(...args: Parameters<typeof frankWolfe>): AssignmentState {
  let last: AssignmentState | undefined;
  for (const s of frankWolfe(...args)) last = s;
  return last!;
}
