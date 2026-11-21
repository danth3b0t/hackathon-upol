/**
 * Closure optimisation on top of the static assignment:
 *  - Braess search: rank roads by how much selfish routing overloads them compared with the system
 *    optimum, then re-solve the network with each top candidate closed and keep the ones that help.
 *  - Construction planning: split a pool of road works into phases so that works which hurt each
 *    other (pairwise interaction) do not run at the same time.
 */
import { solve, type AssignmentState, type Mode, type Network, type OriginDemand } from './assignment.ts';

/** Selfish routing, solved tighter than the interactive view so small differences are not noise. */
export const EVAL = { mode: 'ue' as Mode, maxIterations: 150, targetGap: 1e-4 };
/** A trip left with no route at all counts as this many lost vehicle-hours. */
export const UNSERVED_PENALTY_H = 1;

/** Two-way roads are two directed edges; a segment closes both. Returns edges per segment id (lowest edge id). */
export function segmentEdges(edges: { u: number; v: number }[]) {
  const byEnds = new Map(edges.map((e, i) => [e.u + '-' + e.v, i]));
  const twin = edges.map((e) => byEnds.get(e.v + '-' + e.u) ?? -1);
  const segmentOf = (i: number) => (twin[i] >= 0 ? Math.min(i, twin[i]) : i);
  const edgesOf = (s: number) => (twin[s] >= 0 ? [s, twin[s]] : [s]);
  return { twin, segmentOf, edgesOf };
}

/** Extra veh-hours (plus penalty for stranded trips) of a scenario against the all-open baseline. */
export function closureCost(base: AssignmentState, s: AssignmentState) {
  return s.totalVehHours - base.totalVehHours + UNSERVED_PENALTY_H * (s.unservedTrips - base.unservedTrips);
}

/**
 * Braess screening score per segment (veh/h): traffic that selfish routing puts on the road beyond the
 * system optimum, weighted by the share of the road's traffic that is excess. Roads the coordinated
 * solution largely abandons (Braess shortcuts) score high; busy roads that are merely a bit fuller
 * than optimal score low. Zero when selfish and coordinated routing agree, i.e. no closure can help.
 * It is only a ranking: every candidate is then verified by re-solving the network with it closed.
 */
export function braessScores(_net: Network, ue: Float64Array, so: Float64Array, segments: number[][]) {
  return segments.map((edges) => {
    let score = 0;
    for (const i of edges) {
      const excess = ue[i] - so[i];
      if (excess > 0) score += (excess * excess) / ue[i];
    }
    return score;
  });
}

export function solveClosed(net: Network, demand: OriginDemand[], closed: number[]) {
  return solve(net, demand, { ...EVAL, closed: new Set(closed) });
}

/** Cost of a phase assignment under the pairwise model: singles plus interactions of works sharing a phase. */
export function planCost(assign: number[], single: number[], pair: number[][]) {
  let c = 0;
  for (let a = 0; a < assign.length; a++) {
    c += single[a];
    for (let b = a + 1; b < assign.length; b++) if (assign[a] === assign[b]) c += pair[a][b];
  }
  return c;
}

/**
 * Assign n works to `phases` phases minimising the pairwise cost. Exhaustive for small problems
 * (with phase-label symmetry broken), otherwise greedy start + move/swap local search.
 */
export function planPhases(single: number[], pair: number[][], phases: number): number[] {
  const n = single.length;
  const k = Math.max(1, Math.min(phases, n));
  if (n === 0) return [];

  // Exhaustive: restricted growth strings (work a may open at most one new phase) avoid relabelled duplicates.
  if (Math.pow(k, n) <= 2e6) {
    let best: number[] = [];
    let bestCost = Infinity;
    const assign = new Array<number>(n).fill(0);
    // Lower bound on what works a..n-1 can still add: their singles plus every negative interaction.
    const minRest = new Array<number>(n + 1).fill(0);
    for (let a = n - 1; a >= 0; a--) {
      let lb = single[a];
      for (let b = 0; b < a; b++) lb += Math.min(0, pair[a][b]);
      minRest[a] = minRest[a + 1] + lb;
    }
    const rec = (a: number, used: number, cost: number) => {
      if (cost + minRest[a] >= bestCost - 1e-12) return;
      if (a === n) {
        if (cost < bestCost) { bestCost = cost; best = assign.slice(); }
        return;
      }
      for (let p = 0; p < Math.min(used + 1, k); p++) {
        let add = single[a];
        for (let b = 0; b < a; b++) if (assign[b] === p) add += pair[a][b];
        assign[a] = p;
        rec(a + 1, Math.max(used, p + 1), cost + add);
      }
    };
    rec(0, 0, 0);
    return best;
  }

  // Greedy: place works in order of total interaction, each into the cheapest phase.
  const weight = single.map((_, a) => pair[a].reduce((s, v) => s + Math.abs(v), 0));
  const orderIdx = [...single.keys()].sort((a, b) => weight[b] - weight[a]);
  const assign = new Array<number>(n).fill(-1);
  for (const a of orderIdx) {
    let bestP = 0, bestAdd = Infinity;
    for (let p = 0; p < k; p++) {
      let add = 0;
      for (let b = 0; b < n; b++) if (assign[b] === p) add += pair[a][b];
      if (add < bestAdd) { bestAdd = add; bestP = p; }
    }
    assign[a] = bestP;
  }
  // Local search: single moves and swaps until no improvement.
  let cost = planCost(assign, single, pair);
  for (let improved = true; improved;) {
    improved = false;
    for (let a = 0; a < n; a++) {
      for (let p = 0; p < k; p++) {
        if (p === assign[a]) continue;
        const old = assign[a];
        assign[a] = p;
        const c = planCost(assign, single, pair);
        if (c < cost - 1e-9) { cost = c; improved = true; } else assign[a] = old;
      }
      for (let b = a + 1; b < n; b++) {
        if (assign[a] === assign[b]) continue;
        [assign[a], assign[b]] = [assign[b], assign[a]];
        const c = planCost(assign, single, pair);
        if (c < cost - 1e-9) { cost = c; improved = true; } else [assign[a], assign[b]] = [assign[b], assign[a]];
      }
    }
  }
  return assign;
}
