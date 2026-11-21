import type { ScenarioStatus } from '../types';

/** Local closure runner (npm run serve), proxied by Vite as /api. */
export async function startScenario(closed: string[], window: [number, number]): Promise<ScenarioStatus> {
  const r = await fetch('/api/scenario', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ closed, window }),
  });
  return reply(r);
}

export async function getScenario(id: string): Promise<ScenarioStatus> {
  return reply(await fetch(`/api/scenario/${encodeURIComponent(id)}`));
}

async function reply(r: Response): Promise<ScenarioStatus> {
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new Error(body?.error ?? `HTTP ${r.status}`);
  return body;
}

/** Is the runner reachable? The static build works without it, with recomputation disabled. */
export async function runnerAvailable() {
  try {
    // the runner answers JSON even for an unknown id; a missing runner gives a proxy error page
    const r = await fetch('/api/scenario/ping', { signal: AbortSignal.timeout(1500) });
    return (r.headers.get('content-type') ?? '').includes('json');
  } catch {
    return false;
  }
}
