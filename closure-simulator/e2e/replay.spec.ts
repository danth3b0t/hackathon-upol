import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

// The screen must show exactly what the aggregation wrote.
const data = JSON.parse(readFileSync(new URL('../public/data/replay.json', import.meta.url), 'utf8'));
const one = new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const site = (short: string) => data.sites.find((s: { short: string }) => s.short === short);

async function expectSummary(page: Page, short: string, windowId: string, rule: string) {
  const r = data.summary[site(short).id][windowId][rule];
  await expect(page.getByTestId(`station-${short}`).getByRole('radio')).toBeChecked();
  await expect(page.getByTestId('pre-mean')).toHaveText(one.format(r.pre.mean));
  await expect(page.getByTestId('works-mean')).toHaveText(one.format(r.works.mean));
  await expect(page.getByTestId('pre-n')).toHaveText(String(r.pre.n));
  await expect(page.getByTestId('works-n')).toHaveText(String(r.works.n));
  await expect(page.getByTestId('abs-change')).toHaveText(`${signed.format(r.abs)} voz.`);
  await expect(page.getByTestId('pct-change')).toHaveText(`${signed.format(r.pct)} %`);
  // the map marker carries the same change
  await expect(page.getByTestId(`map-counter-${short}`)).toContainText(`${signed.format(r.pct)} %`);
}

// Wait for basemap tiles when they are reachable; the screen works without them.
async function shoot(page: Page, path: string) {
  await page.locator('#map[data-idle=true]').waitFor({ timeout: 15_000 }).catch(() => {});
  await page.screenshot({ path });
}

test('switch site, window and rule; the display matches the aggregation output', async ({ page }) => {
  await page.goto('/#mereni');
  // opens with complete windows only; a missing quarter-hour is not a zero
  await expectSummary(page, 'JIH', 'am', 'complete');
  await expect(page.getByTestId('pct-change')).toHaveText('+13,1 %');
  // the October baseline carried the signed Pasteurova detour
  await expect(page.getByTestId('confounder')).toHaveText('Základ ovlivněn: Pasteurova, objížďka po 17. listopadu, 1. 10.–28. 10.');
  const card = page.getByTestId('day-detail');
  await expect(card.getByTestId('day-status')).toHaveText('neúplné okno');
  await shoot(page, 'docs/milestone1-replay.png');

  // the legacy rule stays selectable
  await page.getByRole('radio', { name: 'Chybějící čtvrthodiny jako nuly' }).check();
  await expectSummary(page, 'JIH', 'am', 'legacy');
  // review anchor from the measurement ticket, independent of the pipeline
  await expect(page.getByTestId('pct-change')).toHaveText('+3,7 %');

  // the first works day is selected in the coverage strip: counted, yet no record in 07-08
  await expect(card.getByTestId('day-status')).toHaveText('započten');
  await expect(card.getByTestId('window-row-am').locator('td').first()).toHaveText('0 / 4');
  await expect(card.getByTestId('window-row-mid').locator('td').first()).toHaveText('10 / 12');
  await expect(card.getByTestId('gap')).toHaveText('Chybí 02:00–09:30 · 30 čtvrthodin');
  await expect(card.getByTestId('burst').first()).toContainText('09:30 · 2 285 voz.');

  // click the counter on the map
  await page.getByTestId('map-counter-Sever').click();
  await expectSummary(page, 'Sever', 'am', 'legacy');
  await expect(card.getByTestId('window-row-am').locator('td').first()).toHaveText('0 / 4');

  await page.getByRole('radio', { name: '09–12' }).check();
  await expectSummary(page, 'Sever', 'mid', 'legacy');

  await page.getByRole('radio', { name: 'Jen úplná okna' }).check();
  await expectSummary(page, 'Sever', 'mid', 'complete');
  await expect(page.getByTestId('pct-change')).toHaveText('+14,3 %');
  await expect(page.getByTestId('denominator')).toContainText('Vyřazeno 0 / 1');
  await expect(card.getByTestId('day-status')).toHaveText('neúplné okno');

  // panel control as the alternative to the map
  await page.getByTestId('station-JIH').getByRole('radio').check();
  await expectSummary(page, 'JIH', 'mid', 'complete');
  await expect(page.getByTestId('pct-change')).toHaveText('+13,5 %');

  // another day from the strip
  await page.getByTestId('strip-row-2025-10-20').click();
  await expect(card.getByTestId('window-row-am').locator('td').first()).toHaveText('3 / 4');

  await page.getByRole('radio', { name: '07–08' }).check();
  await expectSummary(page, 'JIH', 'am', 'complete');
  await page.getByTestId('strip-row-2025-11-03').click();
  await card.scrollIntoViewIfNeeded();
  await shoot(page, 'docs/milestone1-coverage.png');
});

test('zero eligible days show unavailable', async ({ page }) => {
  await page.route('**/data/replay.json', async (route) => {
    const copy = structuredClone(data);
    copy.summary[site('JIH').id].am.complete = {
      ...copy.summary[site('JIH').id].am.complete,
      works: { mean: null, n: 0, dates: [] },
      abs: null,
      pct: null,
    };
    await route.fulfill({ json: copy });
  });
  await page.goto('/#mereni');
  await page.getByRole('radio', { name: 'Jen úplná okna' }).check();
  await expect(page.getByTestId('works-mean')).toHaveText('nedostupné');
  await expect(page.getByTestId('works-n')).toHaveText('0');
  await expect(page.getByTestId('pct-change')).toHaveText('nedostupné');
  await expect(page.getByTestId('abs-change')).toHaveText('nedostupné');
});
