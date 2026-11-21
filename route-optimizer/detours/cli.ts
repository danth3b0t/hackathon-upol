/**
 * Fill the detour cache without the UI.
 *   npm run detours:compute -- request.json [--refresh]   # a DetourRequest, or an array of them
 *   npm run detours:compute -- --examples [--refresh]     # recompute public/detours/examples/*
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getDetours } from './service.ts';
import { requestCount } from './valhalla.ts';
import type { DetourRequest } from './types.ts';

const args = process.argv.slice(2);
const refresh = args.includes('--refresh');
const EXAMPLES = fileURLToPath(new URL('../public/detours/examples/', import.meta.url));

if (args.includes('--examples')) {
  const index: { slug: string; key: string; request: DetourRequest }[] = JSON.parse(readFileSync(`${EXAMPLES}index.json`, 'utf8'));
  for (const ex of index) {
    const res = await getDetours(ex.request.closure.segments, { refresh });
    writeFileSync(`${EXAMPLES}${ex.slug}.json`, JSON.stringify(res, null, 1));
    ex.key = res.key;
  }
  writeFileSync(`${EXAMPLES}index.json`, JSON.stringify(index, null, 1));
} else {
  const file = args.find((a) => !a.startsWith('--'));
  if (!file) {
    console.error('usage: npm run detours:compute -- <request.json> [--refresh] | --examples [--refresh]');
    process.exit(1);
  }
  const data = JSON.parse(readFileSync(file, 'utf8'));
  for (const req of (Array.isArray(data) ? data : [data]) as DetourRequest[]) {
    const res = await getDetours(req.closure.segments, { refresh });
    console.log(`${res.key}${res.cached ? ' (from cache)' : ''}: ` + res.legs.map((l) =>
      `${l.road || 'unnamed'} → ${l.direction}: ` + Object.entries(l.results).map(([c, r]) => `${c} ${r.status}${r.detour ? ` +${r.deltaKm} km` : ''}`).join(', ')).join(' | '));
  }
}
console.log(`[detours] ${requestCount} Valhalla request(s)`);
