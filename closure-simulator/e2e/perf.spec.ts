import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import type { Map as MlMap } from 'maplibre-gl';

// Budgets for the planner on a slow phone, with margin over the values measured after the map platform change
// (before → after: search-ready 4.8 → 1.3 s, pick-ready 5.4 → 1.9 s, hour switch 290 → 50 ms, main JS 646 → 368 kB gzip).
const BUDGET = { searchReadyMs: 2500, pickReadyMs: 3500, hourSwitchMs: 80, mainJsGzipKb: 420 };

const base = JSON.parse(readFileSync(new URL('../public/data/traffic/base.json', import.meta.url), 'utf8'));
const hours = [8, 9, 10, 11, 12];
// The busiest edge at 07:00 whose flow differs in every switched hour: the map must show the new hour.
const sample = base.edges.map((id: string, i: number) => ({ id, flow: base.flow[i] as number[] }))
  .filter((e: { flow: number[] }) => hours.every(h => e.flow[h] !== e.flow[h - 1]))
  .sort((a: { flow: number[] }, b: { flow: number[] }) => b.flow[7] - a.flow[7])[0];

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

test('planner meets its load and hour-switch budgets on a throttled phone', async ({ page }) => {
  test.setTimeout(120_000);
  const cdp = await page.context().newCDPSession(page);
  // Fresh profile: 10 Mbit/s down, 90 ms latency (research/07), 4x slower CPU.
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 90, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  // The basemap is optional and external; keep the run independent of the runner.
  await page.route('https://tiles.openfreemap.org/**', r => r.abort());
  await page.route('**/api/scenario/ping', r => r.fulfill({ status: 404, json: { error: 'unknown' } }));

  await page.goto('/');
  const searchReady = await (await page.waitForFunction(() => !!document.querySelector('input[type=search]') && performance.now(),
    null, { polling: 'raf', timeout: 60_000 })).jsonValue() as number;
  const pickReady = await (await page.waitForFunction(() => {
    const map = (document.querySelector('#map') as (HTMLElement & { __map?: MlMap }) | null)?.__map;
    return !!map?.getLayer('roads-hit') && map.queryRenderedFeatures({ layers: ['roads-hit'] }).length > 0 && performance.now();
  }, null, { polling: 'raf', timeout: 60_000 })).jsonValue() as number;

  const switches: number[] = [];
  const slider = page.getByRole('slider');
  await slider.focus();
  for (const h of hours) {
    const measured = page.evaluate(({ edge, flow }) => new Promise<number>(resolve => {
      const map = (document.querySelector('#map') as HTMLElement & { __map: MlMap }).__map;
      const input = document.querySelector('#sim-hour')!;
      input.addEventListener('keydown', () => {
        const t0 = performance.now();
        // From the key press until the map has drawn a frame with the new hour's state.
        const poll = () => map.getFeatureState({ source: 'roads', id: edge }).flow === flow
          ? map.once('render', () => resolve(performance.now() - t0)) : requestAnimationFrame(poll);
        requestAnimationFrame(poll);
      }, { once: true, capture: true });
    }), { edge: sample.id, flow: sample.flow[h] });
    await slider.press('ArrowRight');
    switches.push(await measured);
  }
  await expect(page.getByTestId('hour')).toHaveText('12:00–13:00');

  const transfer = await page.evaluate(() => Object.fromEntries(performance.getEntriesByType('resource')
    .filter(r => /network\.geojson|base\.json|\/assets\/index-.*\.js$/.test(r.name))
    .map(r => [r.name.replace(/.*\//, ''), Math.round((r as PerformanceResourceTiming).transferSize / 1024)])));
  const html = readFileSync('dist/index.html', 'utf8');
  const main = 'dist' + html.match(/<script type="module" crossorigin src="([^"]+)"/)![1];
  const mainJsGzipKb = Math.round(gzipSync(readFileSync(main)).length / 1024);
  const sorted = [...switches].sort((a, b) => a - b);
  const metrics = {
    searchReadyMs: Math.round(searchReady), pickReadyMs: Math.round(pickReady),
    hourSwitchMs: Math.round(sorted[Math.floor(sorted.length / 2)]), hourSwitchMaxMs: Math.round(sorted.at(-1)!),
    mainJsKb: Math.round(statSync(main).size / 1024), mainJsGzipKb, transferKb: transfer,
  };
  console.log('perf', JSON.stringify(metrics));
  await test.info().attach('metrics', { body: JSON.stringify(metrics, null, 2), contentType: 'application/json' });
  expect.soft(metrics.searchReadyMs).toBeLessThan(BUDGET.searchReadyMs);
  expect.soft(metrics.pickReadyMs).toBeLessThan(BUDGET.pickReadyMs);
  expect.soft(metrics.hourSwitchMs).toBeLessThan(BUDGET.hourSwitchMs);
  expect.soft(metrics.mainJsGzipKb).toBeLessThan(BUDGET.mainJsGzipKb);
});
