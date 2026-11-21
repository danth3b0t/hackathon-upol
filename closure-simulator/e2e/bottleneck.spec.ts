import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

// The live readouts must show exactly what the SUMO pipeline wrote.
const data = JSON.parse(readFileSync(new URL('../public/data/bottleneck.json', import.meta.url), 'utf8'));
type Steps = [number, number][];
const stepAt = (s: Steps, t: number) => s.filter(([x]) => x <= t).at(-1)?.[1] ?? 0;
const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

async function mapReady(page: Page) {
  await page.locator('#map[data-idle=true]').waitFor({ timeout: 15_000 }).catch(() => {});
  await expect(page.locator('#map canvas')).toHaveCount(2); // MapLibre + deck.gl overlay
}

test('bottleneck playback on the map matches the SUMO output', async ({ page }) => {
  await page.goto('/#test-zuzeni');
  await expect(page.getByRole('heading', { name: 'Test zúžení' })).toBeVisible();
  await mapReady(page);

  const single = data.scenarios.bottleneck;
  await expect(page.getByTestId('checks-status')).toHaveText(`${single.checks.length} / ${single.checks.length} v toleranci`);
  // opens paused at the largest queue
  await expect(page.getByTestId('live-queue')).toHaveText(`${single.bottleneck.peak} voz.`);

  // scrub: the queue readout follows the pipeline's point queue
  await page.getByTestId('time').fill('3000');
  await expect(page.getByTestId('clock')).toHaveText(clock(3000));
  await expect(page.getByTestId('live-queue')).toHaveText(`${stepAt(single.bottleneck.series, 3000 - single.freeFlowS.bn)} voz.`);
  await expect(page.getByTestId('live-tail')).not.toHaveText('0 m');

  // the finite link fills and holds the upstream queue
  await page.getByRole('radio', { name: 'Vzdutí 196 m' }).check();
  const finite = data.scenarios.spill_finite;
  await expect(page.getByTestId('checks-status')).toHaveText(`${finite.checks.length} / ${finite.checks.length} v toleranci`);
  const peakT = finite.bottleneck.series.find(([, q]: [number, number]) => q === finite.bottleneck.peak)[0];
  await expect(page.getByTestId('live-queue')).toHaveText(`${finite.bottleneck.peak} voz.`);
  await expect(page.getByTestId('live-storage')).toHaveText(`${stepAt(finite.storage.series, peakT)} / ${finite.storage.capacity}`);
  await mapReady(page);
  await page.waitForTimeout(800); // camera move to the scenario
  await page.screenshot({ path: 'docs/milestone2-bottleneck.png' });

  // play advances the clock
  const before = await page.getByTestId('clock').textContent();
  await page.getByTestId('play').click();
  await expect(page.getByTestId('clock')).not.toHaveText(before!);
  await page.getByTestId('play').click();
});
