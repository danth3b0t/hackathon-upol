/// <reference lib="webworker" />
import { frankWolfe, type AssignmentState, type Mode } from './assignment';
import { demandForHour, toNetwork, type CityData } from './data';

export type WorkerRequest =
  | { type: 'init'; data: CityData }
  | { type: 'solve'; id: number; mode: Mode; hour: number; scale: number; closed: number[] };

export interface Snapshot {
  iteration: number; gap: number; flows: Float64Array;
  totalVehHours: number; servedTrips: number; unservedTrips: number;
}
export type WorkerResponse =
  | { type: 'progress'; id: number; phase: 'baseline' | 'scenario'; state: Snapshot; done: boolean }
  | { type: 'error'; message: string };

const MAX_ITERATIONS = 60;
const TARGET_GAP = 5e-4;

let data: CityData | undefined;
let latest = 0;
const baselines = new Map<string, AssignmentState>();

const snapshot = (s: AssignmentState): Snapshot => ({
  iteration: s.iteration, gap: s.gap, flows: s.flows.slice(), totalVehHours: s.totalVehHours,
  servedTrips: s.servedTrips, unservedTrips: s.unservedTrips,
});
const yieldToEvents = () => new Promise((r) => setTimeout(r, 0));

/** Run Frank-Wolfe, posting each iteration; returns undefined if a newer request superseded it. */
async function run(id: number, phase: 'baseline' | 'scenario', mode: Mode, hour: number, scale: number, closed: number[]) {
  const net = toNetwork(data!);
  const gen = frankWolfe(net, demandForHour(data!, hour, scale), {
    mode, closed: new Set(closed), maxIterations: MAX_ITERATIONS, targetGap: TARGET_GAP,
  });
  let last: AssignmentState | undefined;
  for (const state of gen) {
    last = state;
    const done = state.gap < TARGET_GAP || state.iteration >= MAX_ITERATIONS;
    const snap = snapshot(state);
    postMessage({ type: 'progress', id, phase, state: snap, done } satisfies WorkerResponse, [snap.flows.buffer]);
    await yieldToEvents();
    if (id !== latest) return undefined;
  }
  return last;
}

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data;
  try {
    if (msg.type === 'init') { data = msg.data; return; }
    latest = msg.id;
    const key = msg.mode + ':' + msg.hour + ':' + msg.scale;
    if (!baselines.has(key)) {
      const base = await run(msg.id, 'baseline', msg.mode, msg.hour, msg.scale, []);
      if (!base) return;
      baselines.set(key, base);
    } else {
      postMessage({ type: 'progress', id: msg.id, phase: 'baseline', state: snapshot(baselines.get(key)!), done: true } satisfies WorkerResponse);
    }
    if (msg.closed.length) await run(msg.id, 'scenario', msg.mode, msg.hour, msg.scale, msg.closed);
  } catch (err) {
    postMessage({ type: 'error', message: String(err) } satisfies WorkerResponse);
  }
};
