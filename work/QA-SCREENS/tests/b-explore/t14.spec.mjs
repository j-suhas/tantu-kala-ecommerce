// What the device gives away after an order; the shape of the choice "left order"; two orders open; F1 on the product page.
import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag, id, server, settled, claimed, order, record, reopen, storage, translate, rupees, WHO, SHOTS } from './kit.mjs';
const text = async (page, sel = '#checkout') => (await page.locator(sel).innerText()).replace(/\n+/g, ' / ');
test('left behind after order and "I\'ve paid"', async ({ page }) => {
  const out = await closeNetwork(page); await server(page, { claim: [claimed()] }); await order(page); const urls = [page.url()];
  await id(page, 'ive-paid').click(); await page.waitForTimeout(600); urls.push(page.url());
  const kept = await storage(page); console.log('KEPT', kept); for (const v of Object.values(WHO)) if (kept.includes(v)) console.log('LEAK', v);
  console.log('URLS', urls, 'title', await page.title(), 'outside', [...new Set(out)], 'cookies', (await page.context().cookies()).length, 'idb', await page.evaluate(async () => (await indexedDB.databases?.())?.length), 'caches', await page.evaluate(async () => (await caches.keys()).length));
});
test('details typed, not ordered: tab closed, new tab; and after 72 h the record', async ({ page, context }) => {
  await closeNetwork(page); await server(page, {}); await openBag(page, [{ slug: 'full-500', qty: 1 }]); await fill(page); await page.waitForTimeout(700); await page.close();
  const two = await context.newPage(); await closeNetwork(two); await two.goto('/cart/'); await two.waitForTimeout(500); const k = await storage(two); console.log('NEW TAB KEEPS', k.slice(0, 300), Object.values(WHO).some((v) => k.includes(v)) ? 'LEAK' : 'nothing of her');
});
test('product page translated, then "Add to cart"', async ({ page }) => {
  await closeNetwork(page); await page.goto('/shop/'); const href = await page.getByTestId('product-card').first().locator('a').first().getAttribute('href'); await page.goto(href); await page.waitForTimeout(400); await translate(page);
  await page.locator('#qty-inc').click(); await page.locator('#add-btn').click(); await page.waitForTimeout(500); console.log('BUTTON', await page.locator('#add-btn').innerText(), '| count', await page.locator('#cart-count').innerText());
  await page.locator('#cart-link').click(); await page.waitForTimeout(600); await translate(page); const before = await id(page, 'line-price').innerText(); await page.getByRole('button', { name: 'One more' }).click(); await settled(page);
  console.log('LINE', before, '->', await id(page, 'line-price').innerText(), '| qty', await id(page, 'line-qty').inputValue(), '| button', await id(page, 'place-order').innerText()); await page.screenshot({ path: `${SHOTS}/translated-line.png` });
});
test('translated pay screen: a claim that another tab made, the copy buttons', async ({ page, context }) => {
  await closeNetwork(page); await server(page, { claim: [claimed()] }); await order(page); await translate(page); await id(page, 'copy-amount').click(); await page.waitForTimeout(300); console.log('COPY says', await id(page, 'copy-amount').innerText());
  await page.evaluate(() => { const o = JSON.parse(localStorage.tk_last_order_v2); o.status = 'Payment claimed'; localStorage.tk_last_order_v2 = JSON.stringify(o); window.dispatchEvent(new Event('focus')); }); await page.waitForTimeout(500); console.log('VIEW', (await text(page)).slice(0, 80));
});
