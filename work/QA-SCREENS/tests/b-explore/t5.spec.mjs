import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag, id, server, settled, SHOTS, claimed, order, record, reopen, useFixture, putBag, HOUR, storage, REF } from './kit.mjs';
const text = async (page, sel = '#checkout') => (await page.locator(sel).innerText()).replace(/\n+/g, ' / ');
test('WhatsApp "Confirm my payment", then a load', async ({ page, context }) => {
  await closeNetwork(page); await context.route(/wa\.me|whatsapp/, (r) => r.fulfill({ body: 'wa' }));
  await server(page, {}); await order(page);
  const [pop] = await Promise.all([page.waitForEvent('popup').catch(() => null), id(page, 'order-whatsapp').click()]);
  console.log('WA href', await id(page, 'order-whatsapp').getAttribute('href'));
  await pop?.close(); await page.reload(); await page.waitForTimeout(1200);
  console.log('AFTER WA + LOAD', (await text(page)).slice(0, 420));
});
test('quantities', async ({ page }) => {
  await closeNetwork(page); await server(page, {});
  await openBag(page, [{ slug: 'full-500', qty: 1 }]);
  for (const v of ['0', '-3', '1.9', '2,000', '5000', '1e3', '२', '٣', '10 ', '25', '26', '200', '1000', '+3', '0x10', '', 'abc', '99999999999999999999']) {
    await page.evaluate(() => { localStorage.setItem('tk_cart_v2', '[{"slug":"full-500","qty":2}]'); });
    await page.goto('/cart/'); await id(page, 'line-qty').waitFor();
    await id(page, 'line-qty').fill(v); await id(page, 'line-qty').press('Tab'); await page.waitForTimeout(150);
    const st = await page.evaluate(() => localStorage.getItem('tk_cart_v2'));
    console.log('QTY', JSON.stringify(v), st, '|', (await page.locator('h1').first().innerText()), '|', await id(page, 'sum-total').innerText({ timeout: 300 }).catch(() => 'no total'), '|', await id(page, 'place-order').innerText({ timeout: 300 }).catch(() => 'no button'));
  }
});
test('pincode answers of every kind', async ({ page }) => {
  const cases = {
    html: { body: '<html>busy</html>', contentType: 'text/html' }, empty: { body: '' }, five00: { status: 500, body: 'x' }, nul: { json: null }, emptyList: { json: [] },
    noOffice: { json: [{ Status: 'Success', PostOffice: [] }] }, nullOffice: { json: [{ Status: 'Success', PostOffice: null }] },
    oneOnly: { json: [{ Status: 'Success', PostOffice: [{ District: 'Pune' }] }] }, number: { json: [{ Status: 'Success', PostOffice: [{ District: 12, State: 4 }] }] },
    formula: { json: [{ Status: 'Success', PostOffice: [{ District: '=IMPORTXML("http://x")', State: '<img src=x onerror=alert(1)>' }] }] },
    error: { json: [{ Status: 'Error', PostOffice: null }] }, notFound404: { status: 404, json: [{ Status: 'Error' }] },
  };
  await closeNetwork(page); const sent = await server(page, {});
  for (const [name, reply] of Object.entries(cases)) {
    await page.unroute('https://api.postalpincode.in/**').catch(() => {});
    await page.route('https://api.postalpincode.in/**', (r) => r.fulfill(reply));
    await openBag(page, [{ slug: 'full-500', qty: 1 }]);
    await page.evaluate(() => sessionStorage.removeItem('tk_checkout_v2')); await page.reload();
    await id(page, 'field-pincode').fill('411038'); await page.waitForTimeout(700);
    console.log('PIN', name, '|', await page.locator('#co-pincode-hint').innerText(), '|', await id(page, 'field-city').inputValue(), '|', await id(page, 'field-state').inputValue());
  }
  // never answers
  await page.unroute('https://api.postalpincode.in/**');
  await page.route('https://api.postalpincode.in/**', () => {});
  await page.evaluate(() => sessionStorage.removeItem('tk_checkout_v2')); await page.reload();
  await fill(page); await page.waitForTimeout(800);
  await id(page, 'place-order').click(); await page.waitForTimeout(1500);
  console.log('PIN never: ordered while it looks up', sent.create.length, JSON.stringify(sent.create[0]?.payload.customer));
});
test('V1 storage: cart, order, both', async ({ page }) => {
  await closeNetwork(page); const sent = await server(page, {});
  const v1 = [{ slug: 'full-500', name: 'Old <b>name</b>', price: 1, qty: 2 }, { slug: 'gone-piece', name: 'x', price: 5, qty: 1 }, { slug: 'sold', name: 'x', price: 5, qty: 1 }, { slug: 'own', name: 'x', price: 5, qty: 1 }];
  await useFixture(page);
  await page.addInitScript((v) => { if (sessionStorage.getItem('t')) return; sessionStorage.setItem('t', '1'); localStorage.setItem('tk_cart_v1', JSON.stringify(v)); localStorage.setItem('tk_last_order_v1', JSON.stringify({ ref: 'TK-3112-0A1F', payable: 338, ts: Date.now() - 3600e3 })); }, v1);
  await page.goto('/cart/'); await page.waitForTimeout(500);
  console.log('V1', await text(page, '#old-order'), '||', (await text(page)).slice(0, 700));
  console.log('V1 kept', await storage(page));
  for (let i = 0; i < 3; i++) { await page.locator('[data-testid="bag-line"]').nth(1).getByTestId('line-remove').click(); await page.waitForTimeout(200); }
  await fill(page); await settled(page); await id(page, 'place-order').click(); await page.waitForTimeout(1200);
  console.log('V1 ordered', JSON.stringify(sent.create.map((b) => [b.payload.items, b.payload.clientTotals.total])), '| old box hidden:', await page.locator('#old-order').isHidden());
  console.log('V1 after', await storage(page));
  await settled(page); await id(page, 'leave-order').click(); await page.waitForTimeout(400);
  console.log('V1 left', await text(page, 'main'));
});
