/**
 * Valhalla client with the public server's rules built in: one request at a time, ≥ 1.1 s apart, a generic app
 * User-Agent (no personal data). VALHALLA_URL switches to a self-hosted server (then set VALHALLA_GAP_MS=0).
 */
import type { Category } from './types.ts';

const URL_ = process.env.VALHALLA_URL ?? 'https://valhalla1.openstreetmap.de';
const GAP_MS = Number(process.env.VALHALLA_GAP_MS ?? 1100);
const USER_AGENT = 'olomouc-detour-hackathon/0.1';

/** Valhalla costing and vehicle preset per category (docs/detour-recommender.md §1). Change → bump PROFILE_VERSION. */
export const COSTING: Record<Category, { costing: string; options: Record<string, number> }> = {
  car: { costing: 'auto', options: {} },
  // Valhalla's default articulated truck, sent explicitly so a server default change can't alter results.
  truck: { costing: 'truck', options: { weight: 21.77, height: 4.11, width: 2.6, length: 21.64, axle_load: 9.07 } },
  // 12 m solo city bus; without sizes Valhalla routes buses with car dimensions (e.g. through a 2.2 m underpass).
  mhd: { costing: 'bus', options: { height: 3.2, width: 2.55, length: 12, weight: 18 } },
};

export type RouteResult = { ok: true; trip: ValhallaTrip } | { ok: false; code?: number; error: string };
export interface ValhallaTrip {
  summary: { length: number; time: number };
  legs: { shape: string; maneuvers?: { street_names?: string[] }[] }[];
}

let queue: Promise<unknown> = Promise.resolve();
let last = 0;
export let requestCount = 0;

/** POST /route, serialised through the queue. Error 442 = no route between the locations. */
export function route(body: object): Promise<RouteResult> {
  const run = async (): Promise<RouteResult> => {
    const wait = last + GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    requestCount++;
    try {
      const res = await fetch(`${URL_}/route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': USER_AGENT },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
      const json = await res.json();
      return res.ok ? { ok: true, trip: json.trip } : { ok: false, code: json.error_code, error: json.error ?? `HTTP ${res.status}` };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  };
  const p = queue.then(run, run);
  queue = p;
  return p;
}
