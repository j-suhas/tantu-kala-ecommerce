import { join } from 'node:path';
import { test, expect, id, mails } from './kit.mjs';
import { mine } from './sums.mjs';
import { open, day } from './open-bag.mjs';
const T = process.env.TK_SHOP; const A = join(T, 'uat/A'), B = join(T, 'uat/B');
const co = async (page) => (await page.locator('#checkout').innerText()).replace(/\n+/g, ' | ');
test('delivery and wrap, all words', async ({ page, s, web }) => {
  web.use(A); const bag = [{ slug: web.feed().products[0].slug, qty: 1 }];
  await open(page, bag, { wrap: true });
  web.use(B); await id(page, 'place-order').click(); await page.waitForTimeout(1800);
  await page.screenshot({ path: 'test-results/c-changed-top.png' }); await page.screenshot({ path: 'test-results/c-changed.png', fullPage: true });
  console.log('AFTER ' + await co(page)); console.log('focus', await page.evaluate(() => document.activeElement?.innerText?.slice(0, 200)));
  await id(page, 'place-order').click(); await page.waitForTimeout(1800); await page.screenshot({ path: 'test-results/c-notload.png' });
  console.log('THEN ' + await co(page)); await page.getByRole('button', { name: /load the page/i }).or(page.getByRole('link', { name: /load the page/i })).first().click(); await page.waitForTimeout(2500);
  console.log('RELOADED ' + await co(page));
});
test('code taken away', async ({ page, s, web }) => {
  web.use(A); const bag = [{ slug: web.feed().products[6].slug, qty: 2 }];
  await open(page, bag, { code: 'newyear' }); console.log('BEFORE ' + await co(page));
  console.log('mine', mine(web.feed(), bag, { code: 'NEWYEAR', day: day() }).total);
  web.use(B); await id(page, 'place-order').click(); await page.waitForTimeout(1800); console.log('AFTER ' + await co(page)); console.log('mine', mine(web.feed(), bag, { code: 'NEWYEAR', day: day() }).total);
  await page.waitForTimeout(700); await id(page, 'place-order').click(); await page.waitForTimeout(1800); console.log('THEN ' + await co(page)); console.log(s.rows('Orders').map((o) => [o.total, o.offerLabel]));
});
