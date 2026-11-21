/**
 * Client for the detour recommender. The UI only needs fetchDetours(): it first looks for a precomputed result among
 * the committed cache files (public/detours/cache/<key>.json, served as static files, so the recorded demo needs no
 * server and no network), and otherwise asks the detour service (POST /api/detours), which computes, caches and returns
 * it. Works in the browser and in Node.
 */
import { PROFILE_VERSION, type ClosureSegment, type DetourRequest, type DetourResponse } from './types.ts';

/**
 * Stable key of a closure: SHA-256 of its coordinates rounded to 6 decimals (as in public/data/olomouc.json), each
 * piece in a fixed direction (so both directions of a two-way road give the same key), duplicates removed, sorted,
 * plus PROFILE_VERSION. 16 hex characters.
 */
export async function closureKey(segments: ClosureSegment[]): Promise<string> {
  const pieces = segments.map((s) => {
    const pts = s.coords.map(([lon, lat]) => `${lon.toFixed(6)},${lat.toFixed(6)}`);
    const forward = pts.join(';'), backward = [...pts].reverse().join(';');
    return forward < backward ? forward : backward;
  });
  const text = `v${PROFILE_VERSION}|${[...new Set(pieces)].sort().join('|')}`;
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...hash.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Detours for a closure, per direction and category. `base` is the app's base URL (default: Vite's BASE_URL).
 * Throws when the result is neither cached nor obtainable from the service.
 */
export async function fetchDetours(request: DetourRequest, opts: { base?: string; signal?: AbortSignal } = {}): Promise<DetourResponse> {
  const base = opts.base ?? import.meta.env?.BASE_URL ?? '/';
  const key = await closureKey(request.closure.segments);
  // The Vite dev server answers unknown paths with index.html, so check that the cache hit really is JSON.
  const hit = await fetch(`${base}detours/cache/${key}.json`, { signal: opts.signal }).catch(() => null);
  if (hit?.ok && hit.headers.get('content-type')?.includes('json')) return { ...(await hit.json()), cached: true };

  const res = await fetch(`${base}api/detours`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal: opts.signal,
  });
  if (!res.ok) throw new Error(`Detour service: HTTP ${res.status} for closure ${key}`);
  return res.json();
}
