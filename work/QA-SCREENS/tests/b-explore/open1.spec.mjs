// Payment link and order status pages in the throwaway build, against the real script code of the fake.
import { expect, test } from '@playwright/test';
import { createHmac } from 'node:crypto';
import { FAKE } from '../../../../playwright.config.mjs';
import { closeNetwork, fill, id, settled, reset, sheet, openPieces, putBag, rupees, storage, translate, SHOTS } from './kit.mjs';
const text = async (page, sel = 'main') => (await page.locator(sel).innerText()).replace(/\n+/g, ' / ');
const tokenOf = async (ref) => (await import('./token.mjs')).payToken(ref);
async function one(page, request) {
  const { pieces } = await openPieces(request); await putBag(page, [{ slug: pieces[0].slug, qty: 1 }]); await page.goto('/cart/'); await fill(page); await settled(page);
  await id(page, 'place-order').click(); await id(page, 'ive-paid').waitFor(); const ref = await id(page, 'order-ref').innerText(); return { ref, total: rupees(await id(page, 'pay-total').innerText()) };
}
test.beforeEach(async ({ page, request }) => { await reset(request); await closeNetwork(page); });
test('payment link: amount, attacks, claimed after', async ({ page, request }, info) => {
  const { ref, total } = await one(page, request); const t = await tokenOf(ref); const p = info.project.name;
  const open = async (what, url) => { await page.goto('/about/'); await page.goto(url); await page.waitForTimeout(1300); console.log(p, what, '|', page.url(), '|', (await text(page)).slice(0, 330)); };
  await open('GOOD', `/pay/#ref=${ref}&t=${t}`); const href = await id(page, 'pay-app').getAttribute('href'); console.log('am', new URL(href).searchParams.get('am'), 'total', total, 'order tn', new URL(href).searchParams.get('tn'));
  console.log('left behind', (await storage(page)).includes(t), 'history', await page.evaluate(() => history.length));
  await page.screenshot({ path: `${SHOTS}/paylink-${p}.png` });
  await page.reload(); await page.waitForTimeout(700); console.log('RELOAD', (await text(page)).slice(0, 200)); await page.goBack(); await page.goForward(); await page.waitForTimeout(700); console.log('BACK+FWD', page.url(), (await text(page)).slice(0, 120));
  await open('AMOUNT IN ADDRESS', `/pay/?am=1&amount=1#ref=${ref}&t=${t}&am=1&amount=1&pa=evil${'@'}upi`); console.log('am', new URL(await id(page, 'pay-app').getAttribute('href')).search);
  await open('OLD QUERY FORM', `/pay/?ref=${ref}&t=${t}`); await open('WRONG TOKEN', `/pay/#ref=${ref}&t=${'x'.repeat(22)}`); await open('HTML', `/pay/#ref=<img src=x onerror=alert(1)>&t=1`); await open('NOTHING', '/pay/');
  await open('TWICE REF', `/pay/#ref=${ref}&ref=TK-000000-AAAA&t=${t}`); await open('ENCODED', `/pay/#ref%3D${ref}%26t%3D${t}`);
  await page.goto('/cart/'); await settled(page); if (await id(page, 'ive-paid').count()) { await id(page, 'ive-paid').click(); await page.waitForTimeout(900); }
  await open('AFTER CLAIM', `/pay/#ref=${ref}&t=${t}`);
});
test('order status: right, wrong, back, what stays', async ({ page, request }, info) => {
  const { ref } = await one(page, request); const p = info.project.name;
  await page.goto('/order-status/'); await page.waitForTimeout(600); console.log(p, 'PREFILLED', await id(page, 'field-ref').inputValue(), '|', await id(page, 'field-phone').inputValue());
  const ask = async (what, r, ph) => { await page.goto('/about/'); await page.goto('/order-status/'); await settled(page); await id(page, 'field-ref').fill(r); await id(page, 'field-phone').fill(ph); await id(page, 'check').click(); await page.waitForTimeout(900); console.log(p, what, '|', page.url(), '|', (await text(page)).slice(0, 230)); };
  await ask('RIGHT', ref.toLowerCase().replaceAll('-', ' '), '+91 90000 00001'); await page.screenshot({ path: `${SHOTS}/status-${p}.png` });
  console.log('PHONE KEPT', (await storage(page)).includes('9' + '1'.padStart(9, '0'))); await page.goto('/shop/'); await page.goBack(); await page.waitForTimeout(600); console.log('BACK', (await text(page)).slice(0, 160), await id(page, 'field-phone').inputValue({ timeout: 300 }).catch(() => 'no field'));
  await ask('WRONG PHONE', ref, '9' + '2'.padStart(9, '0')); await ask('OTHER REF', 'TK-261231-AAAA', '9' + '1'.padStart(9, '0')); await ask('FORMULA', '=1+1', "' OR 1=1");
  for (let i = 0; i < 5; i++) await ask('TRY', ref, '9' + '3'.padStart(9, '0'));
});
