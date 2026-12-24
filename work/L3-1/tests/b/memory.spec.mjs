// breaker, L3-1 B: the real back/forward memory of Chromium, which Playwright switches off by itself.
import { test, expect } from '@playwright/test';
import { answer, closeNetwork, fill, openBag, saved } from './shop.mjs';

test.use({ launchOptions: { ignoreDefaultArgs: ['--disable-back-forward-cache'] } });
const id = (page, name) => page.getByTestId(name);
const AB = [{ slug: 'full-500', qty: 1 }, { slug: 'full-200', qty: 1 }];

test('an old bag page comes back from memory after its order was placed on a later page: no form, no details, no second order', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium');
  await closeNetwork(page);
  const sent = await answer(page, saved());
  await page.addInitScript(() => addEventListener('pageshow', (e) => { window.shown = [...(window.shown ?? []), e.persisted]; }));
  await openBag(page, AB);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.evaluate(() => { location.href = '/shop/'; });
  await page.waitForURL('**/shop/');
  await page.evaluate(() => { location.href = '/cart/'; });
  await page.waitForURL('**/cart/');
  await expect(id(page, 'field-name')).toHaveValue('Sample Customer');
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  await page.evaluate(() => history.go(-2));
  await page.waitForTimeout(1500);
  console.log('from memory:', await page.evaluate(() => window.shown), page.url(), (await page.locator('#checkout').innerText()).replace(/\s+/g, ' ').slice(0, 100));
  const all = await page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }, document.body.innerText, [...document.querySelectorAll('input,textarea')].map((i) => i.value)]));
  for (const s of ['Sample Customer', '9000000001', 'Sample Lane', 'Sample note', 'Sample gift']) expect(all).not.toContain(s);
  await expect(id(page, 'place-order')).toHaveCount(0);
  expect(sent).toHaveLength(1);
});

test('goes away while the order is on its way and comes back from memory: one order and its number', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium');
  await closeNetwork(page);
  const sent = await answer(page, (b) => ({ ...saved()(b), wait: 1500 }));
  await page.addInitScript(() => addEventListener('pageshow', (e) => { window.shown = [...(window.shown ?? []), e.persisted]; }));
  await openBag(page, AB);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await id(page, 'place-order').click();
  await expect(id(page, 'placing')).toBeVisible();
  await page.evaluate(() => { location.href = '/shop/'; });
  await page.waitForURL('**/shop/');
  await page.waitForTimeout(2500);
  await page.evaluate(() => history.back());
  await page.waitForURL('**/cart/');
  await page.waitForTimeout(1500);
  console.log('from memory:', await page.evaluate(() => window.shown), (await page.locator('#checkout').innerText()).replace(/\s+/g, ' ').slice(0, 100));
  for (let i = 0; i < 3 && (await id(page, 'retry').isVisible()); i++) { await id(page, 'retry').click(); await page.waitForTimeout(4000); }
  await expect(id(page, 'order-ref')).toHaveText('TK-000000-FAKA', { timeout: 20_000 });
  expect(new Set(sent.map((b) => b.key)).size).toBe(1);
  expect(new Set(sent.map((b) => JSON.stringify(b.payload))).size).toBe(1);
});
