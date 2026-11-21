/// <reference lib="webworker" />
// Runs closure searches and road-works planning off the main thread, separately from the
// interactive simulation worker so the map stays responsive. A newer request cancels the old one.
import { solve, type AssignmentState, type OriginDemand } from './assignment.ts';
import { demandForHour, toNetwork, type CityData } from './data.ts';
import { braessScores, closureCost, EVAL, planCost, planPhases, segmentEdges, solveClosed } from './optimizer.ts';

export type OptimizerRequest =
  | { type: 'init'; data: CityData }
  | { type: 'search'; id: number; hour: number; scale: number; topK: number }
  | { type: 'plan'; id: number; hour: number; scale: number; works: number[]; phases: number }
  | { type: 'cancel'; id: number };

export interface Candidate { segment: number; score: number; cost: number; deltaUnserved: number }
export interface Phase { works: number[]; predicted: number; actual: number; deltaUnserved: number }
export interface PlanResult {
  phases: Phase[];
  inOrder: Phase[];
  allAtOnce: Phase;
  single: number[];
  /** Extra cost when two works run together, beyond the sum of each alone ([a][b], symmetric). */
  pair: number[][];
}
export type OptimizerResponse =
  | { type: 'progress'; id: number; done: number; total: number; label: string }
  | { type: 'search'; id: number; final: boolean; baseVehHours: number; ueSoGap: number; candidates: Candidate[]; available: number }
  | { type: 'plan'; id: number; result: PlanResult }
  | { type: 'error'; id: number; message: string };

let data: CityData | undefined;
let latest = 0;
const baselines = new Map<string, AssignmentState>();

const tick = () => new Promise((r) => setTimeout(r, 0));
class Cancelled extends Error {}
const post = (msg: OptimizerResponse) => postMessage(msg);

async function step(id: number) {
  await tick();
  if (id !== latest) throw new Cancelled();
}

function baseline(demand: OriginDemand[], hour: number, scale: number, mode: 'ue' | 'so') {
  const key = mode + ':' + hour + ':' + scale;
  let b = baselines.get(key);
  if (!b) {
    b = solve(toNetwork(data!), demand, { ...EVAL, mode });
    baselines.set(key, b);
  }
  return b;
}

async function search(id: number, hour: number, scale: number, topK: number) {
  const net = toNetwork(data!);
  const demand = demandForHour(data!, hour, scale);
  const { segmentOf, edgesOf } = segmentEdges(data!.edges);
  post({ type: 'progress', id, done: 0, total: topK, label: 'Výchozí stav (uživatelská rovnováha)…' });
  await step(id);
  const ue = baseline(demand, hour, scale, 'ue');
  post({ type: 'progress', id, done: 0, total: topK, label: 'Výchozí stav (systémové optimum)…' });
  await step(id);
  const so = baseline(demand, hour, scale, 'so');

  const segs = [...new Set(data!.edges.map((_, i) => segmentOf(i)))];
  const scores = braessScores(net, ue.flows, so.flows, segs.map(edgesOf));
  const ranked = segs.map((segment, k) => ({ segment, score: scores[k] }))
    .filter((c) => c.score > 0.5)
    .sort((a, b) => b.score - a.score);
  const queue = ranked.slice(0, topK);
  const ueSoGap = ue.totalVehHours - so.totalVehHours;
  const candidates: Candidate[] = [];
  const report = (final: boolean) => post({
    type: 'search', id, final, baseVehHours: ue.totalVehHours, ueSoGap, available: ranked.length,
    candidates: [...candidates].sort((a, b) => a.cost - b.cost),
  });

  for (const [k, c] of queue.entries()) {
    post({ type: 'progress', id, done: k, total: queue.length, label: `Testuji uzavírku ${k + 1} z ${queue.length}…` });
    await step(id);
    const s = solveClosed(net, demand, edgesOf(c.segment));
    candidates.push({ ...c, cost: closureCost(ue, s), deltaUnserved: s.unservedTrips - ue.unservedTrips });
    if (k % 5 === 4) report(false);
  }
  report(true);
}

async function plan(id: number, hour: number, scale: number, works: number[], phases: number) {
  const net = toNetwork(data!);
  const demand = demandForHour(data!, hour, scale);
  const { edgesOf } = segmentEdges(data!.edges);
  const n = works.length;
  const k = Math.max(1, Math.min(phases, n));
  const total = n + (n * (n - 1)) / 2 + 2 * k + 1;
  let done = 0;
  const run = async (label: string, idx: number[]) => {
    post({ type: 'progress', id, done: done++, total, label });
    await step(id);
    const s = solveClosed(net, demand, idx.flatMap((a) => edgesOf(works[a])));
    return { cost: closureCost(base, s), deltaUnserved: s.unservedTrips - base.unservedTrips };
  };

  post({ type: 'progress', id, done, total, label: 'Výchozí stav (uživatelská rovnováha)…' });
  await step(id);
  const base = baseline(demand, hour, scale, 'ue');

  const single: number[] = [];
  for (let a = 0; a < n; a++) single.push((await run(`Testuji práci ${a + 1} z ${n} samostatně…`, [a])).cost);
  const pair = works.map(() => new Array<number>(n).fill(0));
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      const both = (await run(`Testuji dvojice prací (${done - n + 1} z ${(n * (n - 1)) / 2})…`, [a, b])).cost;
      pair[a][b] = pair[b][a] = both - single[a] - single[b];
    }
  }

  const evaluate = async (assign: number[], label: string) => {
    const out: Phase[] = [];
    for (let p = 0; p < k; p++) {
      const idx = assign.flatMap((q, a) => (q === p ? [a] : []));
      if (!idx.length) continue;
      const r = await run(`${label}: etapa ${p + 1}…`, idx);
      const predicted = planCost(idx.map(() => 0), idx.map((a) => single[a]), idx.map((a) => idx.map((b) => pair[a][b])));
      out.push({ works: idx.map((a) => works[a]), predicted, actual: r.cost, deltaUnserved: r.deltaUnserved });
    }
    return out;
  };
  const best = await evaluate(planPhases(single, pair, k), 'Ověřuji plán');
  const inOrder = await evaluate(works.map((_, a) => Math.floor((a * k) / n)), 'Ověřuji rozdělení podle pořadí');
  const all = await run('Ověřuji všechny práce najednou…', works.map((_, a) => a));
  post({
    type: 'plan', id,
    result: {
      phases: best, inOrder, single, pair,
      allAtOnce: { works, predicted: planCost(works.map(() => 0), single, pair), actual: all.cost, deltaUnserved: all.deltaUnserved },
    },
  });
}

self.onmessage = async (e: MessageEvent<OptimizerRequest>) => {
  const msg = e.data;
  if (msg.type === 'init') { data = msg.data; baselines.clear(); return; }
  latest = msg.id;
  if (msg.type === 'cancel') return;
  try {
    if (msg.type === 'search') await search(msg.id, msg.hour, msg.scale, msg.topK);
    else await plan(msg.id, msg.hour, msg.scale, msg.works, msg.phases);
  } catch (err) {
    if (!(err instanceof Cancelled)) post({ type: 'error', id: msg.id, message: String(err) });
  }
};
