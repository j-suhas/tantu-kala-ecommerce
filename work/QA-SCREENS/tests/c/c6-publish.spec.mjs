// The owner publishes between opening the cart and "Place order". First: node work/QA-SCREENS/tests/c/publish-chain.mjs <throwaway shop>
import { join } from 'node:path';
import { test, expect, id, menu, mails, rupees } from './kit.mjs';
import { mine } from './sums.mjs';
import { open, day } from './open-bag.mjs';
const T = process.env.TK_SHOP; const A = join(T, 'uat/A'), B = join(T, 'uat/B');
const P = (web) => web.feed().products.map((p) => p.slug);
const co = async (page) => (await page.locator('#checkout').innerText()).replace(/\n+/g, ' | ');
const say = (...a) => console.log(...a);
const CASES = [
  ['price up', [[5, 2]], {}], ['price down', [[8, 2]], {}], ['sold out', [[10, 1], [0, 1]], {}], ['own discount', [[12, 3]], {}],
  ['delivery and wrap', [[0, 1]], { wrap: true }], ['code taken away', [[6, 2]], { code: 'NEWYEAR' }], ['offer raised', [[7, 5]], {}], ['nothing about it changed but free delivery', [[9, 6]], {}],
];
for (const warm of [false, true]) for (const [name, lines, more] of CASES)
  test(`${name}, ${warm ? 'price list kept' : 'price list not kept'}`, async ({ page, s, web }) => {
    web.use(A); const slugs = P(web); const bag = lines.map(([i, qty]) => ({ slug: slugs[i], qty })); const feedA = web.feed();
    if (warm) s.ctx.doPost({ postData: { contents: JSON.stringify({ v: 1, action: 'order.create' }) } });
    await open(page, bag, more);
    if (warm) { const c = page.context(); }
    const shownA = await co(page);
    web.use(B); const feedB = web.feed();
    await id(page, 'place-order').click(); await page.waitForTimeout(1800);
    const after = await co(page);
    const a = mine(feedA, bag, { ...more, day: day() }); let b = null; try { b = mine(feedB, bag, { ...more, day: day() }); } catch {}
    say(`\n== ${test.info().title}: mine before ${a.total}, after ${b?.total}; orders ${JSON.stringify(s.rows('Orders').map((o) => [o.total, o.itemsSubtotal, o.discount, o.delivery, o.wrapFee, o.status]))}`);
    say('   before: ' + (/(Total.{0,40})/.exec(shownA)?.[1] ?? '?')); say('   after:  ' + after.slice(0, 380));
    if (!s.rows('Orders').length && (await id(page, 'place-order').count())) {
      await page.waitForTimeout(700); await id(page, 'place-order').click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(1800);
      say('   second press: ' + (await co(page)).slice(0, 260)); say('   orders ' + JSON.stringify(s.rows('Orders').map((o) => [o.total, o.itemsSubtotal, o.discount, o.delivery, o.wrapFee, o.offerLabel])));
    }
    web.use(A); expect(s.broken).toEqual([]);
  });
