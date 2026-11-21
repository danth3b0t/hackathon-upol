import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Map as MlMap } from 'maplibre-gl';

// The screen must show what the network, sensor and registry pipelines wrote.
const read = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf8'));
const audit = read('network-audit.json');
const sensors = read('sensors.json');
const events = read('events.json');
const whole = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });
const passed = (checks: { pass: boolean }[]) => `${checks.filter((c) => c.pass).length} / ${checks.length}`;

test('network and sensor audit matches the pipeline output', async ({ page }) => {
  await page.goto('/#sit');
  await expect(page.getByRole('heading', { name: 'Síť a senzory' })).toBeVisible();

  await expect(page.getByTestId('net-checks-status')).toHaveText(passed(audit.checks));
  await expect(page.getByTestId('sensor-checks-status')).toHaveText(passed(sensors.checks));
  await expect(page.getByText('nejde o přesnost modelu')).toBeVisible();
  await expect(page.getByTestId('layer-roads')).toHaveText(whole.format(audit.counts.passengerEdges));
  await expect(page.getByTestId('layer-problems')).toHaveText(whole.format(audit.problems.length));
  for (const source of ['enclod', 'invipo', 'telraam', 'rsd']) {
    const all = sensors.sensors.filter((s: { source: string }) => s.source === source);
    const ok = all.filter((s: { status: string }) => s.status === 'matched');
    await expect(page.getByTestId(`layer-${source}`)).toHaveText(`${ok.length} / ${all.length}`);
  }
  await expect(page.getByTestId('layer-events')).toHaveText(String(events.events.length));

  // the held-out closure opens its detail from the list
  const held = events.events.find((e: { role: string }) => e.role === 'heldout');
  await page.getByRole('button', { name: new RegExp(`^${held.id}`) }).click();
  await expect(page.getByTestId('detail')).toContainText(held.title);
  await expect(page.getByTestId('detail')).toContainText('test');

  await page.locator('#map[data-ready=true]').waitFor({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Zavřít' }).click();
  await page.locator('#panel').evaluate((el) => el.scrollTo(0, 0));
  await page.waitForTimeout(900); // fly-to settles
  await page.screenshot({ path: 'docs/milestone3-network.png' });
});

test('a sensor input that fails to load is a failure, not a smaller green total', async ({ page }) => {
  let fail = true;
  await page.route('**/data/sensors.json*', (r) => (fail ? r.fulfill({ status: 500, body: 'boom' }) : r.fallback()));
  await page.goto('/#sit');
  await expect(page.getByTestId('sensor-checks-status')).toHaveText('nelze načíst');
  await expect(page.getByTestId('sensor-checks-status')).toHaveAttribute('data-state', 'error');
  await expect(page.getByRole('alert')).toContainText('Kontroly senzorů nelze načíst (HTTP 500)');
  await expect(page.getByTestId('layer-enclod')).toHaveText('–');
  // the network's own checks keep their separate count
  await expect(page.getByTestId('net-checks-status')).toHaveText(passed(audit.checks));
  fail = false;
  await page.getByRole('button', { name: 'Zkusit znovu' }).click();
  await expect(page.getByTestId('sensor-checks-status')).toHaveText(passed(sensors.checks));
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('a click on a sensor drawn over its road opens the sensor, not the road', async ({ page }) => {
  // A matched sensor right on its road and at least 150 m from any other point on the map.
  const points = [...sensors.sensors, ...sensors.controllers, ...events.events, ...audit.problems] as { id: string; lon: number; lat: number }[];
  const metres = (a: { lon: number; lat: number }, b: { lon: number; lat: number }) => Math.hypot((a.lon - b.lon) * 72200, (a.lat - b.lat) * 111200);
  const sensor = sensors.sensors.find((s: { id: string; lon: number; lat: number; status: string; snap: { distanceM: number } | null }) =>
    s.status === 'matched' && s.snap!.distanceM < 2 && points.every((p) => p.id === s.id || metres(p, s) > 150));
  await page.goto('/#sit');
  const map = page.getByTestId('network-map');
  await expect(map).toHaveAttribute('data-ready', 'true');
  await map.evaluate((el, at) => (el as HTMLElement & { __map: MlMap }).__map.jumpTo({ center: at, zoom: 17 }), [sensor.lon, sensor.lat]);
  await page.waitForFunction(() => (document.querySelector('#map') as HTMLElement & { __map: MlMap }).__map.loaded());
  const p = await map.evaluate((el, at) => {
    const m = (el as HTMLElement & { __map: MlMap }).__map, box = el.getBoundingClientRect(), pt = m.project(at);
    return { x: box.left + pt.x, y: box.top + pt.y, layers: m.queryRenderedFeatures(pt).map((f) => f.layer.id) };
  }, [sensor.lon, sensor.lat] as [number, number]);
  expect(p.layers).toEqual(expect.arrayContaining(['sensors', 'net-roads']));
  await page.mouse.click(p.x, p.y);
  await expect(page.getByTestId('detail')).toContainText(sensor.name);
});
