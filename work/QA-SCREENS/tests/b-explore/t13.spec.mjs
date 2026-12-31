import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag, id, server, settled, claimed, order, record, reopen, NO, saved, rupees, SHOTS, storage } from './kit.mjs';
const text = async (page, sel = '#checkout') => (await page.locator(sel).innerText()).replace(/\n+/g, ' / ');
const changed = (lines, totals, more = {}) => NO({ code: 'PRICE_CHANGED', message: 'x', retryable: false, detail: { totals, lines, offerLabel: null, codeStatus: null, ...more } });
test('price up, down, delivery up, twice in a row; then change the quantity', async ({ page }) => {
  await closeNetwork(page); let n = 0;
  const sent = await server(page, { create: [(b) => { n++; if (n === 1) return changed([{ index: 0, slug: 'full-200', unitPrice: 250, lineTotal: 500 }], { itemsSubtotal: 500, discount: 100, delivery: 99, wrapFee: 0, total: 499 }, { offerLabel: '20% off full-price pieces, on orders of ₹500 or more' }); if (n === 2) return changed([{ index: 0, slug: 'full-200', unitPrice: 150, lineTotal: 300 }], { itemsSubtotal: 300, discount: 0, delivery: 99, wrapFee: 0, total: 399 }); return saved()(b); }] });
  await openBag(page, [{ slug: 'full-200', qty: 2 }]); await fill(page); await settled(page);
  for (let i = 0; i < 2; i++) { await id(page, 'place-order').click(); await page.waitForTimeout(900); console.log('NOTICE', (await page.locator('#co-problem').innerText()).replace(/\n+/g, ' '), '| button', await id(page, 'place-order').innerText(), '| sum', (await id(page, 'summary').innerText()).replace(/\n+/g, ' '), '| line', await id(page, 'line-price').innerText()); }
  await page.getByRole('button', { name: 'One more' }).click(); await settled(page); console.log('3 pieces', await id(page, 'place-order').innerText(), (await id(page, 'summary').innerText()).replace(/\n+/g, ' '));
  await id(page, 'place-order').click(); await page.waitForTimeout(800); console.log('SENT', JSON.stringify(sent.create.map((b) => b.payload.clientTotals.total)), (await text(page)).slice(0, 130));
});
test('after "Prices were updated" she loads the page: old HTML from a cache', async ({ page }) => {
  await closeNetwork(page); const sent = await server(page, { create: [() => changed([{ index: 0, slug: 'full-500', unitPrice: 600, lineTotal: 600 }], { itemsSubtotal: 600, discount: 120, delivery: 89, wrapFee: 0, total: 569 }, { offerLabel: 'x' })] });
  await openBag(page, [{ slug: 'full-500', qty: 1 }]); await fill(page); await settled(page); await id(page, 'place-order').click(); await page.waitForTimeout(800);
  await page.reload(); await settled(page); console.log('LOAD', await id(page, 'place-order').innerText(), await id(page, 'field-address').inputValue());
});
test('offers: codes, all kinds, with a sale piece, below the minimum, spaces, small letters, HTML', async ({ page }) => {
  await closeNetwork(page); await server(page, {}); await openBag(page, [{ slug: 'full-200', qty: 1 }, { slug: 'sale-200', qty: 1 }]);
  for (const c of ['sample30', ' SAMPLE30 ', 'SAMPLE5', 'SAMPLESHIP', 'SAMPLEBIG', 'SAMPLEOLD', '<b>x</b>', "' OR 1", 'SAMPLE 30', 'ＳＡＭＰＬＥ３０', 'सैंपल', 'x'.repeat(300), '']) { await id(page, 'code').fill(c); await id(page, 'code-apply').click(); await page.waitForTimeout(120); console.log('CODE', JSON.stringify(c.slice(0, 20)), '|', (await id(page, 'code-said').innerText()).replace(/\n/g, ' '), '|', await id(page, 'sum-total').innerText()); }
});
test('"I\'ve paid": early, twice, lost, then a load', async ({ page }) => {
  await closeNetwork(page); const sent = await server(page, { claim: ['offline'] }); await order(page);
  await id(page, 'ive-paid').dblclick(); await page.waitForTimeout(4500); console.log('LOST', sent.claim.length, (await text(page)).slice(0, 330)); await page.reload(); await page.waitForTimeout(900); console.log('LOAD', (await text(page)).slice(0, 330));
  await page.goto('/shop/'); await page.waitForTimeout(500); console.log('icon', await page.locator('#cart-link').getAttribute('aria-label'));
});
test('the gift: 500 signs, emoji, new lines, over the limit', async ({ page }) => {
  await closeNetwork(page); const sent = await server(page, {}); await openBag(page, [{ slug: 'full-500', qty: 1 }]); await fill(page);
  await id(page, 'field-giftMessage').evaluate((e) => { const v = '👩‍👩‍👧 शुभ रक्षाबंधन\n'.repeat(60); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })); }); await settled(page);
  await id(page, 'place-order').click(); await page.waitForTimeout(700); console.log('LONG', sent.create.length, (await page.locator('#co-problem').innerText()).replace(/\n+/g, ' '), '|', (await page.locator('.co-err').allInnerTexts()).join('|').replace(/\n/g, ' '));
  await id(page, 'field-giftMessage').fill('👩‍👩‍👧 शुभ\nरक्षाबंधन'); await settled(page); await id(page, 'place-order').click(); await page.waitForTimeout(700); console.log('SENT', JSON.stringify(sent.create[0]?.payload.giftMessage));
});
