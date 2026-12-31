// Ways of using it: keyboard only, turning, autofill, forced colours, dark, reduced motion, JavaScript off, in-app browsers, Firefox-like odd devices.
import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag, id, server, settled, SHOTS, claimed, order, record, reopen, WHO, useFixture, putBag } from './kit.mjs';
const text = async (page, sel = '#checkout') => (await page.locator(sel).innerText()).replace(/\n+/g, ' / ');
test('keyboard only: from the cart to "I\'ve paid"', async ({ page }, info) => {
  test.skip(info.project.name === 'iphone');
  await closeNetwork(page); const sent = await server(page, { claim: [claimed()] }); await openBag(page, [{ slug: 'full-500', qty: 1 }]);
  const now = () => page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return { t: e.dataset.testid ?? e.id ?? e.textContent.slice(0, 20), tag: e.tagName, seen: r.top >= 0 && r.bottom <= innerHeight, out: getComputedStyle(e).outlineStyle }; });
  const to = async (n) => { for (let i = 0; i < 60; i++) { await page.keyboard.press('Tab'); const a = await now(); if (!a.seen) console.log('NOT SEEN', JSON.stringify(a)); if (a.out === 'none') console.log('NO RING', JSON.stringify(a)); if (a.t === n) return; } throw new Error(`no way to ${n}`); };
  for (const [f, v] of [['name', WHO.name], ['phone', WHO.phone], ['address', WHO.address], ['pincode', WHO.pincode]]) { await to(`field-${f}`); await page.keyboard.type(v); }
  await to('place-order'); await page.waitForTimeout(700); await page.keyboard.press('Enter'); await id(page, 'ive-paid').waitFor(); console.log('focus after order', JSON.stringify(await now())); await to('ive-paid'); await page.keyboard.press('Space'); await page.waitForTimeout(900);
  console.log(info.project.name, 'KEYBOARD', sent.create.length, sent.claim.length, (await text(page)).slice(0, 60), JSON.stringify(await now()));
});
test('turned half way, at each step', async ({ page }) => {
  await closeNetwork(page); const sent = await server(page, { claim: [claimed()] }); await openBag(page, [{ slug: 'full-500', qty: 1 }]); const { width: w, height: h } = page.viewportSize();
  await fill(page); await page.setViewportSize({ width: h, height: w }); await settled(page); console.log('form kept', await id(page, 'field-address').inputValue()); await id(page, 'place-order').click(); await page.setViewportSize({ width: w, height: h }); await id(page, 'ive-paid').waitFor(); await settled(page);
  if (await id(page, 'show-qr').count()) { await id(page, 'show-qr').click(); await page.setViewportSize({ width: h, height: w }); await page.waitForTimeout(300); console.log('qr after turn', await id(page, 'qr').isVisible()); }
  await id(page, 'ive-paid').click(); await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(800); console.log('TURNED', sent.create.length, sent.claim.length, (await text(page)).slice(0, 50));
});
test('in-app browsers and odd devices: which way comes first', async ({ browser }, info) => {
  const A = 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) ';
  const uas = { samsung: `${A}SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36`, instagram: `${A}Version/4.0 Chrome/121.0 Mobile Safari/537.36 Instagram 320.0.0 Android`, facebook: `${A}Version/4.0 Chrome/121.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/450.0]`, whatsapp: `${A}Version/4.0 Chrome/121.0 Mobile Safari/537.36 WhatsApp/2.24`, instagramIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 320.0', androidTablet: 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36', windowsTouch: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' };
  for (const [n, userAgent] of Object.entries(uas)) { const c = await browser.newContext({ ...info.project.use, userAgent }); const p = await c.newPage(); await closeNetwork(p); await reopen(p, record()); await p.waitForTimeout(700); console.log(info.project.name, n, await id(p, 'show-qr').count() ? 'app first' : 'QR first'); await c.close(); }
});
test('forced colours, dark, less motion, JavaScript off', async ({ browser }, info) => {
  for (const [n, o] of Object.entries({ forced: { forcedColors: 'active' }, dark: { colorScheme: 'dark' } })) { const c = await browser.newContext({ ...info.project.use, ...o }); const p = await c.newPage(); await closeNetwork(p); await server(p, {}); await order(p); await p.screenshot({ path: `${SHOTS}/${n}-${info.project.name}.png` }); await c.close(); }
  const c = await browser.newContext({ ...info.project.use, javaScriptEnabled: false }); const p = await c.newPage(); await p.goto('/cart/'); console.log('NO JS', (await p.locator('main').innerText()).replace(/\n+/g, ' / ')); await c.close();
});
test('autofill of a browser: every field at once, also the hidden one, +91 and spaces', async ({ page }) => {
  await closeNetwork(page); const sent = await server(page, {}); await openBag(page, [{ slug: 'full-500', qty: 1 }]);
  await page.evaluate(() => { for (const [n, v] of Object.entries({ name: '  Sample   Customer ', phone: '+91 90000-00001', address: '12 Sample Lane\r\nSample Area', pincode: '411 038', city: 'Pune ', state: 'MH' })) { const e = document.querySelector(`#co-${n}`); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } });
  await settled(page); await id(page, 'place-order').click(); await page.waitForTimeout(700); console.log('AUTOFILL', JSON.stringify(sent.create[0]?.payload.customer), (await text(page)).slice(0, 40));
});
