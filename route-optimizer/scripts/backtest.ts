/**
 * Closure backtest: the Velkomoravská 1+1 lane regime (ŘSD, 3 Nov – 19 Dec 2025; one lane each way on the
 * Velkomoravská mainline). Every hour is assigned with and without the regime (mainline capacity halved) and the
 * modelled daily / 07–08 change at each EnCLOD station is compared with the change it measured (clean weekdays of
 * the regime vs the baseline, written by scripts/sources_counts.py). Nothing here is fitted: the scenario definition
 * was fixed before the first run. Not modelled: the closed Zora exits (exact ramps unknown), peak spreading.
 * Run after calibration: node scripts/backtest.ts
 */
import { readFileSync } from 'node:fs';
import { solve } from '../src/assignment.ts';
import { demandForHour, modelled, toNetwork, type CityData } from '../src/data.ts';

const data: CityData = JSON.parse(readFileSync(new URL('../public/data/olomouc.json', import.meta.url), 'utf8'));
// Mainline links of Velkomoravská between Jižní spojka and the Rooseveltova junction (both directions).
const regime = data.edges.flatMap((e, i) => (e.name === 'Velkomoravská' && e.hwy === 'secondary'
  && e.coords.every(([x]) => x >= 17.24 && x <= 17.26125) ? [i] : []));
const base = toNetwork(data);
const reduced = { ...base, cap: base.cap.map((c, i) => (regime.includes(i) ? c / 2 : c)) };
const enclod = data.stations.map((s, k) => [s, k] as const)
  .filter(([s]) => s.source === 'enclod' && s.role === 'calibration' && (s as { velkomoravska1p1?: unknown }).velkomoravska1p1);
const opts = { mode: 'ue' as const, maxIterations: 60, targetGap: 5e-4 };
const daily = new Map<number, [number, number]>(), peak = new Map<number, [number, number]>();
let vhBase = 0, vhReg = 0;
for (let h = 0; h < 24; h++) {
  const demand = demandForHour(data, h);
  const a = solve(base, demand, opts), b = solve(reduced, demand, opts);
  vhBase += a.totalVehHours; vhReg += b.totalVehHours;
  for (const [s, k] of enclod) {
    const [x, y] = daily.get(k) ?? [0, 0];
    daily.set(k, [x + modelled(s, a.flows), y + modelled(s, b.flows)]);
    if (h === 7) peak.set(k, [modelled(s, a.flows), modelled(s, b.flows)]);
  }
}
const pct = (x: number) => (x >= 0 ? '+' : '') + (100 * x).toFixed(1) + ' %';
console.log(`regime links: ${regime.length}; vehicle-hours per day ${vhBase.toFixed(0)} → ${vhReg.toFixed(0)} (${pct(vhReg / vhBase - 1)})`);
console.log('station'.padEnd(28), 'daily: measured  model   |  07–08: measured  model');
const rows: { name: string; obs: number; mod: number }[] = [];
for (const [s, k] of enclod) {
  const obs = (s as unknown as { velkomoravska1p1: { daily: number; h7: number } }).velkomoravska1p1;
  const [a, b] = daily.get(k)!, [pa, pb] = peak.get(k)!;
  rows.push({ name: s.name, obs: obs.daily, mod: b / a - 1 });
  console.log(s.name.padEnd(28), pct(obs.daily).padStart(9), pct(b / a - 1).padStart(9), '  |', pct(obs.h7).padStart(9), pct(pb / pa - 1).padStart(9));
}
const big = rows.filter((r) => Math.abs(r.obs) >= 0.05);
console.log(`sign agrees where |measured| ≥ 5 %: ${big.filter((r) => Math.sign(r.obs) === Math.sign(r.mod)).length} / ${big.length}`);
