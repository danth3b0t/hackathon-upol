import { expect, test } from '@playwright/test';

test('hourly comparison distinguishes a measured mismatch from missing night coverage', async ({page}) => {
  await page.goto('/#porovnani');
  const detail = page.getByRole('region',{name:'Detail sčítače'});
  await expect(detail).toContainText('901,5');
  await expect(detail).toContainText('551');
  await page.getByRole('slider').press('Home');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  await expect(detail).toContainText('27,5');
  await expect(detail).toContainText('20–61 voz/h');
  await page.locator('#map[data-idle=true]').waitFor();
  await page.screenshot({path:'docs/milestone4-hourly-counts.png'});
  await page.getByRole('button',{name:'Peškova · Málo dat',exact:true}).click();
  await expect(detail).toContainText('Málo dat pro porovnání');
  await expect(detail).toContainText('0/15');
  await expect(detail.locator('.kpi-value')).toHaveText(['0','—','—']);
});
