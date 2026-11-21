/**
 * Disk cache + HTTP handler for POST /api/detours. Used by the Vite dev-server plugin (vite.config.ts) and by the
 * standalone server (server.ts). Results are written to public/detours/cache/<key>.json – committed, so the app (and
 * the recorded demo) read them as static files without this service.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import { closureKey } from './client.ts';
import { computeDetours } from './core.ts';
import type { ClosureSegment, DetourRequest, DetourResponse } from './types.ts';

export const CACHE_DIR = fileURLToPath(new URL('../public/detours/cache/', import.meta.url));
const inFlight = new Map<string, Promise<DetourResponse>>();
const log = (msg: string) => console.log(`[detours] ${msg}`);

/** Cached result, or compute it (once per key at a time), save it unless something failed, and return it. */
export async function getDetours(segments: ClosureSegment[], opts: { refresh?: boolean } = {}): Promise<DetourResponse> {
  const key = await closureKey(segments);
  const file = `${CACHE_DIR}${key}.json`;
  if (!opts.refresh && existsSync(file)) return { ...JSON.parse(readFileSync(file, 'utf8')), cached: true };
  const running = inFlight.get(key);
  if (running) return running;
  const job = (async () => {
    log(`computing ${key} (${segments.length} piece(s)); ~1 request/s, this takes a while`);
    const t0 = Date.now();
    const res = await computeDetours(segments, log);
    const failed = res.legs.some((l) => Object.values(l.results).some((r) => r.status === 'error'));
    if (!failed) {
      mkdirSync(CACHE_DIR, { recursive: true });
      writeFileSync(file, JSON.stringify(res));
    }
    log(`${key} ${failed ? 'NOT cached (router errors)' : 'cached'} after ${Math.round((Date.now() - t0) / 1000)} s`);
    return res;
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, job);
  return job;
}

/** Validates the request body; returns an error message or null. */
function invalid(body: unknown): string | null {
  const segs = (body as DetourRequest)?.closure?.segments;
  if (!Array.isArray(segs) || !segs.length) return 'closure.segments must be a non-empty array';
  for (const s of segs) {
    if (!Array.isArray(s?.coords) || s.coords.length < 2) return 'each segment needs coords with at least 2 points';
    if (!s.coords.every((p: unknown) => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === 'number' && Number.isFinite(x)))) {
      return 'coords must be [lon, lat] number pairs';
    }
  }
  return null;
}

/** Node / Connect handler: POST { closure: { segments } } → DetourResponse. `?refresh=1` recomputes. */
export async function handleDetours(req: IncomingMessage, res: ServerResponse) {
  const send = (status: number, data: unknown) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end(JSON.stringify(data));
  };
  if (req.method === 'OPTIONS') return send(204, null);
  if (req.method !== 'POST') return send(405, { error: 'POST a DetourRequest' });
  try {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    let body: unknown;
    try { body = JSON.parse(raw || '{}'); } catch { return send(400, { error: 'body must be JSON' }); }
    const problem = invalid(body);
    if (problem) return send(400, { error: problem });
    const refresh = new URL(req.url ?? '', 'http://x').searchParams.has('refresh');
    send(200, await getDetours((body as DetourRequest).closure.segments, { refresh }));
  } catch (err) {
    send(500, { error: String(err) });
  }
}
