import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag, id, server, settled, SHOTS, claimed, order, record, reopen, useFixture, putBag, HOUR, storage, REF, NO } from './kit.mjs';
const text = async (page, sel = '#checkout') => (await page.locator(sel).innerText()).replace(/\n+/g, ' / ');
test('pay screen left open: phone asleep for 1 hour, 3 days, clock back and forth', async ({ page }) => {
  await closeNetwork(page); await page.clock.install({ time: new Date() });
  await server(page, { claim: [claimed()] });
  await openBag(page, [{ slug: 'full-500', qty: 1 }]); await fill(page); await page.clock.runFor(1500); await page.waitForTimeout(300);
  await id(page, 'place-order').click(); await id(page, 'ive-paid').waitFor(); await page.clock.runFor(1500);
  const wake = async (what) => { await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }); await page.clock.runFor(1000); console.log(what, (await text(page)).slice(0, 260)); };
  await page.clock.fastForward(HOUR); await wake('1 h');
  await page.clock.fastForward(23 * HOUR); await wake('24 h');
  await page.clock.fastForward(47 * HOUR); await wake('71 h');
  await page.reload(); await page.clock.runFor(1500); console.log('71 h load', (await text(page)).slice(0, 260));
  await page.clock.fastForward(2 * HOUR); await wake('73 h');
  await page.reload(); await page.clock.runFor(1500); console.log('73 h load', (await text(page)).slice(0, 260));
});
test('asleep with the form open 3 days: the festival, the code, then order', async ({ page }) => {
  await closeNetwork(page); await page.clock.install({ time: new Date() });
  const sent = await server(page, {});
  await openBag(page, [{ slug: 'full-500', qty: 1 }], (s) => ({ ...s, settings: { ...s.settings, offers: { ...s.settings.offers, codes: [{ code: 'SOON', percentOff: 50, validUntil: new Date(Date.now() + 864e5).toISOString().slice(0, 10) }] } } }));
  await fill(page); await id(page, 'code').fill('SOON'); await id(page, 'code-apply').click(); await page.clock.runFor(1500);
  console.log('before', await id(page, 'place-order').innerText());
  await page.clock.fastForward(72 * HOUR); await page.clock.runFor(1500);
  console.log('after 3 days', await id(page, 'place-order').innerText());
  await id(page, 'place-order').click(); await page.clock.runFor(1500); await page.waitForTimeout(500);
  console.log('press', sent.create.length, (await page.locator('#co-problem').innerText({ timeout: 500 }).catch(() => 'no notice')), await id(page, 'code-said').innerText({ timeout: 500 }).catch(() => ''));
  await page.clock.runFor(1500);
  await id(page, 'place-order').click(); await page.waitForTimeout(700);
  console.log('press 2', JSON.stringify(sent.create.map((b) => [b.payload.offerCode, b.payload.clientTotals.total])));
});
test('phone clock 4 days ahead at the order, then right again', async ({ page }) => {
  await closeNetwork(page); await server(page, {});
  await reopen(page, record({ hours: -96 })); await page.waitForTimeout(900);
  console.log('clock ahead', (await text(page)).slice(0, 400));
});
test('left order, next day in the same tab and in a new one; the cart icon', async ({ page, context }) => {
  await closeNetwork(page); await server(page, {});
  await order(page); await id(page, 'leave-order').click(); await page.waitForTimeout(300);
  await page.goto('/shop/'); await page.waitForTimeout(700);
  console.log('icon', await page.locator('#cart-link').getAttribute('aria-label'), 'dot hidden', await page.locator('#cart-unpaid').getAttribute('hidden'));
  await page.evaluate(() => { const o = JSON.parse(localStorage.tk_last_order_v2); o.firstSent -= 26 * 3600e3; localStorage.tk_last_order_v2 = JSON.stringify(o); });
  await page.reload(); await page.waitForTimeout(700);
  console.log('icon next day', await page.locator('#cart-link').getAttribute('aria-label'));
  await page.locator('#cart-link').click(); await page.waitForTimeout(900);
  console.log('SAME TAB after pressing the icon', (await text(page)).slice(0, 300));
  const two = await context.newPage(); await closeNetwork(two); await two.goto('/cart/'); await two.waitForTimeout(900);
  console.log('NEW TAB', (await text(two)).slice(0, 200));
});
test('attacks on storage and address', async ({ page }) => {
  await closeNetwork(page); const sent = await server(page, {});
  const tries = {
    'price in the cart': '[{"slug":"full-500","qty":1,"price":1,"unitPrice":1,"total":1}]', 'half piece': '[{"slug":"full-500","qty":0.5}]', 'negative': '[{"slug":"full-500","qty":-5}]', 'text qty': '[{"slug":"full-500","qty":"5"}]',
    'proto': '[{"slug":"constructor","qty":1},{"slug":"__proto__","qty":1},{"slug":"full-500","qty":1,"personalisation":{"__proto__":"x","constructor":"y"}}]', 'huge': JSON.stringify(Array.from({ length: 5000 }, (_, i) => ({ slug: `p-${i}`, qty: 1 }))),
    'NaN': '[{"slug":"full-500","qty":1e999}]', 'object': '{"slug":"full-500"}',
  };
  await useFixture(page);
  for (const [name, cart] of Object.entries(tries)) {
    await page.goto('/about/'); await page.evaluate((c) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('tk_cart_v2', c); }, cart);
    const t = Date.now(); await page.goto(`/cart/?total=1&am=1&ref=TK-000000-FAKB&pa=evil${'@'}upi#total=1`); await page.locator('h1').first().waitFor(); await page.waitForTimeout(400);
    console.log('STORE', name, Date.now() - t, 'ms |', await page.locator('h1').first().innerText(), '|', await id(page, 'place-order').innerText({ timeout: 300 }).catch(() => 'no button'), '| lines', await id(page, 'bag-line').count());
  }
});
