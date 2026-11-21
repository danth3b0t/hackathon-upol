import { expect, test, type Page } from '@playwright/test';
import type { Map as MlMap } from 'maplibre-gl';
import { RUNNER } from '../playwright.config';

test('compare a selected section with the live runner', async ({ page }) => {
  test.skip(!RUNNER, 'no citywide base run yet (npm run sim:base)');
  test.setTimeout(240_000);
  await page.goto('/');
  await expect(page.getByTestId('hour')).toHaveText('07:00–08:00');
  await page.getByRole('searchbox').fill('velkomoravska');
  await page.getByRole('button', { name: /^Velkomoravská ·/ }).first().click();
  await page.getByRole('button', { name: 'Uzavřít úsek' }).click();
  const posted = page.waitForResponse(r => r.url().endsWith('/api/scenario') && r.request().method() === 'POST');
  await page.getByTestId('recompute').click();
  const response = await posted;
  expect(response.request().postDataJSON().window).toEqual([6,9]);
  await expect(page.getByTestId('run-status')).toHaveText('Hotovo', {timeout:210_000});
  const started = await response.json();
  const done = await (await page.request.get('/api/scenario/'+started.id)).json();
  const signed = new Intl.NumberFormat('cs-CZ',{minimumFractionDigits:1,maximumFractionDigits:1,signDisplay:'exceptZero'});
  const r = done.report, whole = new Intl.NumberFormat('cs-CZ');
  if (r.departOnClosed + r.noDetour > 0 || r.teleports.closure > r.teleports.base) {
    await expect(page.getByTestId('kpi-warning')).toContainText('součet času nelze vykládat jako úsporu');
    await expect(page.getByTestId('kpi-vehhours')).toHaveCount(0);
  } else await expect(page.getByTestId('kpi-vehhours')).toHaveText(signed.format(done.delta.vehHours)+' voz·h');
  await expect(page.getByTestId('quality')).toHaveText(`Kvalita výpočtu: teleporty ${whole.format(r.teleports.closure)} (bez uzavírky ${whole.format(r.teleports.base)}) · `
    + `cesty bez objížďky ${whole.format(r.noDetour)} · start na uzavřeném úseku ${whole.format(r.departOnClosed)}`);
  await expect(page.getByTestId('kpi-unfinished')).toHaveText(new Intl.NumberFormat('cs-CZ',{signDisplay:'exceptZero'}).format(done.delta.unfinished));
  await expect(page.getByRole('radio',{name:'Změna'})).toBeChecked();
  await test.info().attach('Vypočtená uzavírka', {body:await page.screenshot(),contentType:'image/png'});
  await page.getByRole('slider').press('End');
  await expect(page.getByText('Mimo vypočtené okno.',{exact:false})).toBeVisible();
  await expect(page.getByRole('radio',{name:'Změna'})).toHaveCount(0);
  await page.getByRole('button',{name:'Nový scénář'}).click();
  await expect(page.getByTestId('closed-list').locator('li')).toHaveCount(0);
});

// A two-way section and a one-way section of the same street.
// These browser checks need neither SUMO nor a published base.
const road = (id: string, name: string | null, a: number[], b: number[]) => ({
  type: 'Feature', properties: {id, name, passenger: true, class: name ? 'primary' : 'motorway_link'},
  geometry: {type:'LineString', coordinates:[a,b]},
});
const west = [17.24,49.60], junction = [17.25,49.60], south = [17.25,49.58];
const features = [
  road('A','Hlavní',west,junction), road('-A','Hlavní',junction,west), road('B','Hlavní',junction,south),
  road('C','Polní',south,[17.245,49.58]),
];
const traffic = (hours: number[]) => ({
  meta:{hours, runId:'test', calibrated:false, demand:'prior'}, edges: features.map(f => f.properties.id),
  freeSpeed:features.map(() => 50), flow:features.map(() => hours.map(() => 80)), speed:features.map(() => hours.map(() => 40)),
});
const done = {
  ...traffic([7,8,9]), window:[7,10], closed:['-A','A','B'], id:'test', status:'done',
  delta: {vehHours:12.5, unfinished:-2, affected:[{edge:'-A',dFlow:-80}], flow:features.map(() => [-80,-80,-80])},
};
async function fixture(page: Page, online = true) {
  await page.route('https://tiles.openfreemap.org/**', r => r.abort());
  await page.route('**/data/traffic/base.json', r => r.fulfill({json:traffic(Array.from({length:24},(_,i) => i))}));
  await page.route('**/data/network.geojson', r => r.fulfill({json:{type:'FeatureCollection',features}}));
  await page.route('**/api/scenario/ping', r => online ? r.fulfill({status:404,json:{error:'unknown'}}) : r.abort());
}
async function visitEvidence(page: Page, name: string) {
  await page.getByText('Podklady',{exact:true}).click();
  await page.getByRole('link',{name}).click();
  await expect(page.getByRole('link',{name:'Doprava'})).toBeVisible();
}
test('keyboard selects exact sections; evidence links and Back preserve draft, hour and computed result', async ({ page }) => {
  await fixture(page);
  // A short phone viewport also exercises the scrollable search/confirmation path.
  await page.setViewportSize({width:390,height:520});
  const posts: unknown[] = [];
  await page.route('**/api/scenario', r => { posts.push(r.request().postDataJSON()); return r.fulfill({json:{id:'test',status:'queued'}}); });
  await page.route('**/api/scenario/test', r => r.fulfill({json:done}));
  await page.goto('/');
  await page.getByRole('slider').press('ArrowRight');
  const search = page.getByRole('searchbox');
  for (const [i, expected] of ['oba směry','směr jih'].entries()) {
    await search.fill('hlavni');
    await search.press('ArrowDown');
    if (i) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.locator('.pick-card')).toContainText(expected);
    if (i) await expect(page.locator('.pick-card')).toContainText('u Polní');
    else await expect(page.locator('.pick-card')).toContainText('17.24000° E');
    await expect(page.getByRole('button',{name:'Uzavřít úsek'})).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await page.unroute('**/data/network.geojson');
  await visitEvidence(page, 'Síť a senzory');
  await page.getByRole('link',{name:'Doprava'}).click();
  await expect(page.getByTestId('hour')).toHaveText('08:00–09:00');
  await expect(page.getByTestId('closed-list').locator('li')).toHaveCount(2);
  await expect(page.getByRole('heading',{name:'Návrh uzavírky'})).toBeVisible();
  await page.getByTestId('recompute').click();
  await expect(page.getByTestId('kpi-vehhours')).toHaveText('+12,5 voz·h');
  await page.getByRole('radio',{name:'Provoz',exact:true}).check();
  // One map for the page: the planner's viewport survives the evidence screens.
  const camera = () => page.evaluate(() => {
    const m = (document.querySelector('#map') as HTMLElement & {__map:MlMap}).__map;
    return {same: m === (window as {first?: MlMap}).first, center: m.getCenter().toArray(), zoom: m.getZoom()};
  });
  await page.waitForFunction(() => {
    const m = (document.querySelector('#map') as HTMLElement & {__map:MlMap}).__map;
    (window as {first?: MlMap}).first = m;
    return !m.isMoving();
  });
  const before = await camera();
  await visitEvidence(page, 'Měření 2025');
  await page.goBack();
  await expect(page.getByRole('radio',{name:'Provoz',exact:true})).toBeChecked();
  expect(await camera()).toEqual({...before, same:true});
  await expect(page.getByRole('button',{name:'Přiblížit'})).toBeVisible();
  await expect(page.getByTestId('kpi-unfinished')).toHaveText('-2');
  await expect(page.getByRole('heading',{name:'Dopad uzavírky · 07:00–10:00'})).toBeVisible();
  await page.getByText('Největší změny intenzity').click();
  await expect(page.getByTestId('affected')).toContainText('směr západ');
  expect(posts).toEqual([{closed:['-A','A','B'],window:[7,10]}]);
});

async function closeAndRun(page: Page, result: object) {
  await page.route('**/api/scenario', r => r.fulfill({json:{id:'test',status:'queued'}}));
  await page.route('**/api/scenario/test', r => r.fulfill({json:result}));
  await page.goto('/');
  await page.getByRole('searchbox').fill('hlavni');
  await page.getByRole('searchbox').press('Enter');
  await page.getByRole('button',{name:'Uzavřít úsek'}).click();
  await page.getByTestId('recompute').click();
  await expect(page.getByTestId('run-status')).toHaveText('Hotovo');
}
const report = (lost: [number, number], teleports: [number, number], exposure: number) => ({
  vehicles:9000, departOnClosed:lost[0], noDetour:lost[1], teleports:{closure:teleports[0],base:teleports[1]},
  closedEdgeFlow:{A:[0,0,0],'-A':[0,0,0]}, exposure:{A:[exposure,0,0],'-A':[0,0,0]},
});

test('trips the model never started replace the time total with a warning', async ({ page }) => {
  await fixture(page);
  await closeAndRun(page, {...done, delta:{...done.delta, vehHours:-48.9}, report:report([278,0],[3,0],150)});
  await expect(page.getByTestId('kpi-warning')).toHaveText(
    '278 cest v modelu vůbec nezačalo a model přesunul 3 vozidla přes zablokované místo (teleport) – součet času nelze vykládat jako úsporu.');
  await expect(page.getByTestId('kpi-vehhours')).toHaveCount(0);
  await expect(page.getByTestId('kpi-unfinished')).toHaveText('-2');
  await expect(page.getByTestId('quality')).toHaveText('Kvalita výpočtu: teleporty 3 (bez uzavírky 0) · cesty bez objížďky 0 · start na uzavřeném úseku 278');
  await expect(page.getByTestId('exposure')).toHaveCount(0);
  await test.info().attach('Ztracené cesty', {body:await page.screenshot(),contentType:'image/png'});
});

test('a closure nobody used says so, keeps the time total and frames only the closure', async ({ page }) => {
  await fixture(page);
  // 'C' changed, far from the closure; equal teleports in both runs are no warning
  await closeAndRun(page, {...done, delta:{...done.delta, vehHours:0, affected:[{edge:'C',dFlow:3}]}, report:report([0,0],[2,2],0)});
  await expect(page.getByTestId('exposure')).toHaveText('Na uzavřených úsecích v modelu v tomto okně nic nejelo.');
  await expect(page.getByTestId('kpi-vehhours')).toHaveText('0,0 voz·h');
  await expect(page.getByTestId('kpi-warning')).toHaveCount(0);
  const map = page.getByTestId('traffic-map');
  await expect.poll(() => map.evaluate(el => {
    const b = (el as HTMLElement & {__map:MlMap}).__map.getBounds();
    return [b.contains([17.245,49.60]), b.contains([17.245,49.58])];
  })).toEqual([true,false]);
});

test('editing a submitted plan discards its late reply, not the current hour', async ({ page }) => {
  await fixture(page);
  await page.route('**/api/scenario', r => r.fulfill({json:{id:'old',status:'queued'}}));
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/scenario/old', async r => { await wait; await r.fulfill({json:done}); });
  await page.goto('/');
  const search = page.getByRole('searchbox');
  await search.fill('Polni');
  await search.press('Enter');
  await page.getByRole('button',{name:'Uzavřít úsek'}).click();
  const request = page.waitForRequest('**/api/scenario/old');
  await page.getByTestId('recompute').click();
  await request;
  await page.getByRole('slider').press('End');
  await expect(page.getByTestId('run-status')).toHaveText('Ve frontě · 06:00–09:00');
  await page.getByRole('button',{name:/^Otevřít Polní/}).click();
  await expect(page.getByRole('heading',{name:'Kde bude uzavírka?'})).toBeFocused();
  const completed = page.waitForResponse('**/api/scenario/old');
  release();
  await (await completed).finished();
  await expect(page.getByTestId('hour')).toHaveText('23:00–24:00');
  await expect(page.getByTestId('run-status')).toBeEmpty();
  await expect(page.getByTestId('kpi-vehhours')).toHaveCount(0);
});

test('exactly coincident lines use a stable section ID and toggle both model directions together', async ({ page }) => {
  await fixture(page,false);
  const duplicate = road('Z','Souběžná',west,junction);
  await page.route('**/data/network.geojson', r => r.fulfill({json:{type:'FeatureCollection',features:[...features,duplicate]}}));
  await page.goto('/');
  const map = page.getByTestId('traffic-map');
  await expect(map).toHaveAttribute('data-ready','true');
  await page.waitForFunction(() => (document.querySelector('#map') as HTMLElement & {__map:MlMap}).__map.loaded());
  const point = await map.evaluate(el => {
    const m = (el as HTMLElement & {__map:MlMap}).__map, pt = m.project([17.245,49.60]);
    const box = el.getBoundingClientRect();
    return {x:pt.x+box.left,y:pt.y+box.top,ids:m.queryRenderedFeatures(pt,{layers:['roads-hit']}).map(f => f.properties.id)};
  });
  expect(point.ids).toEqual(expect.arrayContaining(['A','-A','Z']));
  await page.mouse.move(point.x,point.y);
  await expect(page.locator('.street-tip')).toContainText('uzavřít oba směry');
  await page.mouse.click(point.x,point.y);
  await expect(page.getByTestId('closed-list')).toContainText('Hlavní · oba směry');
  await expect.poll(() => map.evaluate(el => {
    const m = (el as HTMLElement & {__map:MlMap}).__map;
    return ['A','-A','Z'].filter(id => m.getFeatureState({source:'roads',id}).closed);
  })).toEqual(['A','-A']);
});

test.describe('on a phone', () => {
  test.use({ viewport:{width:390,height:844}, hasTouch:true });
  test('hover and tap resolve the actual Velkomoravská fork without leaving the map', async ({ page }) => {
    await fixture(page,false);
    // Use the published road geometries; keep /api and the model data isolated.
    await page.unroute('**/data/network.geojson');
    await page.goto('/');
    const map = page.getByTestId('traffic-map');
    await expect(map).toHaveAttribute('data-ready','true');
    await map.evaluate(el => { (el as HTMLElement & {__map:MlMap}).__map.jumpTo({center:[17.2561,49.58095],zoom:16}); });
    await page.waitForFunction(() => (document.querySelector('#map') as HTMLElement & {__map:MlMap}).__map.loaded());

    // The through road and exit split from one node. At these pixels both lines
    // are hit. Each must win on its own side regardless of their drawing order.
    const list = page.getByTestId('closed-list');
    for (const [lat, label, edge] of [[49.580968,'Velkomoravská','1344780851#0'],[49.580936,'Spojovací větev','4554443#0']] as const) {
      const p = await map.evaluate((el, y) => {
        const m = (el as HTMLElement & {__map:MlMap}).__map, box = el.getBoundingClientRect();
        const pt = m.project([17.25610,y]).round();
        return { x:box.left+pt.x, y:box.top+pt.y, hits:m.queryRenderedFeatures(pt,{layers:['roads-hit']}).map(f => f.properties.id) };
      },lat);
      expect(p.hits).toEqual(expect.arrayContaining(['1344780851#0','4554443#0']));
      await page.mouse.move(p.x,p.y);
      await expect(page.locator('.street-tip')).toContainText(label);
      await page.touchscreen.tap(p.x,p.y);
      await expect(list.locator('li')).toHaveCount(1);
      await expect(list).toContainText(label);
      await expect.poll(() => map.evaluate((el,id) => (el as HTMLElement & {__map:MlMap}).__map.getFeatureState({source:'roads',id}).closed,edge)).toBe(true);
      await expect(page.locator('.pick-card,.search-hits')).toHaveCount(0);
      expect(await page.locator('#panel').evaluate(el => el.contains(document.activeElement))).toBe(false);
      await expect(page.getByTestId('recompute')).toBeDisabled();
      if (edge === '4554443#0') {
        // The service can come back without asking the planner to reload and lose the draft.
        await page.route('**/api/scenario/ping', r => r.fulfill({status:404,json:{error:'unknown'}}));
        await page.getByRole('button',{name:'Znovu ověřit dostupnost'}).tap();
        await expect(page.getByTestId('recompute')).toBeEnabled();
        await expect(list).toContainText(label);
      }
      await page.touchscreen.tap(p.x,p.y);
      await expect(list.locator('li')).toHaveCount(0);
    }
    expect((await map.boundingBox())!.height).toBeGreaterThan(400);
    await page.getByRole('button',{name:'Pohyb proudu'}).tap();
    await expect(page.locator('.flow-motion')).toBeVisible();
    await page.getByRole('button',{name:'Pohyb proudu'}).tap();
    await expect(page.locator('.flow-motion')).toHaveCount(0);
  });
});
