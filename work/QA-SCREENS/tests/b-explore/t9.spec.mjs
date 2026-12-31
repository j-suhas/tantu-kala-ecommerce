// While the page waits for the pay screen (new since C1), and the choice "Back to your cart".
import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag, id, server, settled, claimed, order, record, reopen, storage, REF } from './kit.mjs';
const text = async (page, sel = '#checkout') => (await page.locator(sel).innerText()).replace(/\n+/g, ' / ');
const PAY = /\/_astro\/Placed\..*\.js$/;
const hold = async (page) => { let go; const until = new Promise((r) => (go = r)); await page.route(PAY, async (r) => { await until; await r.fallback().catch(() => {}); }); return go; };
test.beforeEach(({ page }) => closeNetwork(page));
const start = async (page, lines = [{ slug: 'full-500', qty: 1 }]) => { await openBag(page, lines); await fill(page); await settled(page); };
test('waiting, and the cart is emptied in another tab', async ({ page, context }) => {
  const sent = await server(page, {}); const go = await hold(page); await start(page);
  await id(page, 'place-order').click(); await page.waitForTimeout(200);
  const o = await context.newPage(); await o.goto('/about/'); await o.evaluate(() => localStorage.setItem('tk_cart_v2', '[]')); await page.waitForTimeout(300);
  console.log('EMPTIED', (await text(page)).slice(0, 200)); go(); await page.waitForTimeout(1000); console.log('EMPTIED then', sent.create.length, (await text(page)).slice(0, 200));
});
test('waiting, and 30 pieces come in another tab', async ({ page, context }) => {
  const sent = await server(page, {}); const go = await hold(page); await start(page);
  await id(page, 'place-order').click(); await page.waitForTimeout(200);
  const o = await context.newPage(); await o.goto('/about/'); await o.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-500","qty":30}]')); await page.waitForTimeout(300);
  console.log('QUOTE', (await text(page)).slice(0, 200)); go(); await page.waitForTimeout(1000); console.log('QUOTE then', sent.create.length, (await text(page)).slice(0, 200));
});
test('waiting, then a load, then Back', async ({ page }) => {
  const sent = await server(page, {}); await hold(page); await start(page);
  await id(page, 'place-order').click(); await page.waitForTimeout(200); await page.unroute(PAY); await page.reload(); await page.waitForTimeout(700);
  console.log('LOADED', sent.create.length, await id(page, 'field-address').inputValue(), await id(page, 'place-order').innerText());
});
test('waiting, she goes to the shop and comes back', async ({ page }) => {
  const sent = await server(page, {}); await hold(page); await start(page);
  await id(page, 'place-order').click(); await page.waitForTimeout(200); await page.goto('/shop/'); await page.waitForTimeout(500); await page.goBack(); await page.waitForTimeout(12_000);
  console.log('BACK', sent.create.length, (await text(page)).slice(0, 60), await id(page, 'place-order').innerText({ timeout: 300 }).catch(() => 'none'));
});
test('waiting on a slow line: how long and what it says', async ({ page }) => {
  const sent = await server(page, {}); const go = await hold(page); await start(page);
  await id(page, 'place-order').click(); await page.waitForTimeout(400);
  console.log('WAIT', await id(page, 'place-order').innerText(), '|', await id(page, 'placing').innerText(), '| in view', await id(page, 'placing').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
  await page.waitForTimeout(9_900); console.log('10 s', sent.create.length, (await page.locator('#co-problem').innerText({ timeout: 2000 })).replace(/\n+/g, ' / ')); go(); await page.waitForTimeout(500);
  await id(page, 'place-order').click(); await page.waitForTimeout(800); console.log('again', sent.create.length, (await text(page)).slice(0, 60));
});
test('offline at the press with the file there or not', async ({ page, context }, info) => {
  const sent = await server(page, {}); await start(page); await page.unroute(PAY).catch(() => {});
  await context.setOffline(true); await id(page, 'place-order').click(); await page.waitForTimeout(4000); console.log(info.project.name, 'OFFLINE', sent.create.length, (await text(page)).slice(0, 200));
});
test('left order: claimed in another tab, another order, then status changes', async ({ page, context }) => {
  await server(page, { claim: [claimed()] }); await order(page); await id(page, 'leave-order').click(); await page.waitForTimeout(300);
  const o = await context.newPage(); await closeNetwork(o); await server(o, { claim: [claimed()] }); await o.goto('/cart/'); await settled(o);
  await id(o, 'ive-paid').click(); await o.waitForTimeout(700); await page.reload(); await page.waitForTimeout(700);
  console.log('LEFT, CLAIMED ELSEWHERE', (await text(page)).slice(0, 300));
});
test('order, pay with the app, back to the cart, see your order: a doubt?', async ({ page }) => {
  await server(page, {}); await order(page); await page.evaluate(() => document.addEventListener('click', (e) => e.target.closest('[data-testid="pay-app"]') && e.preventDefault()));
  if (await id(page, 'show-app').count()) await id(page, 'show-app').click();
  await id(page, 'pay-app').click(); await page.waitForTimeout(2500); await id(page, 'leave-order').click(); await settled(page); await id(page, 'last-order').click(); await page.waitForTimeout(700);
  console.log('PAID MAYBE, LEFT, SEEN AGAIN', (await text(page)).slice(0, 200));
  await page.reload(); await page.waitForTimeout(700); console.log('AND LOADED', (await text(page)).slice(0, 200));
});
test('two orders in one tab, then Back through the history', async ({ page }) => {
  let n = 0; await server(page, { create: [(b) => ({ ok: true, data: { ref: `TK-000000-FAK${'AB'[n++]}`, total: b.payload.clientTotals.total, status: 'Placed', claimToken: 'FAKE-claim-token-00001' } })] });
  await order(page); await page.goto('/shop/'); await page.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-1000","qty":1}]')); await page.goto('/cart/'); await page.waitForTimeout(800);
  console.log('SECOND VISIT', (await text(page)).slice(0, 420)); await id(page, 'leave-order').click(); await settled(page); await fill(page); await settled(page); await id(page, 'place-order').click(); await page.waitForTimeout(900);
  console.log('SECOND ORDER', (await text(page)).slice(0, 160)); await page.goBack(); await page.goBack().catch(() => {}); await page.waitForTimeout(900); console.log('BACK BACK', page.url(), (await page.locator('main').innerText()).replace(/\n+/g, ' / ').slice(0, 200));
});
