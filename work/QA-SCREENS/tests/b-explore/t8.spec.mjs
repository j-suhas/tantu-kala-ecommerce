// With the local fake of the order script (the real .gs files): amounts, the request changed, formulas, tab closed, two tabs.
import { expect, test } from '@playwright/test';
import { FAKE } from '../../../../playwright.config.mjs';
import { closeNetwork, fill, id, settled, reset, sheet, openPieces, putBag, amountsOf, rupees, storage, WHO } from './kit.mjs';
const text = async (page, sel = '#checkout') => (await page.locator(sel).innerText()).replace(/\n+/g, ' / ');
const rows = async (request) => (await sheet(request)).v2?.Orders ?? [];
test.beforeEach(async ({ page, request }) => { await reset(request); await closeNetwork(page); });
test('amounts: cart = button = pay = link = code = sheet, eight carts', async ({ browser, request }, info) => {
  test.setTimeout(150_000);
  const { pieces } = await openPieces(request);
  const by = [...pieces].sort((a, b) => a.price - b.price); const lo = by[0], hi = by.at(-1), mid = by[Math.floor(by.length / 2)];
  const carts = [[[lo, 1]], [[lo, 25]], [[hi, 1]], [[hi, 25]], [[mid, 3], [lo, 2]], pieces.slice(0, 20).map((p) => [p, 1]), [[mid, 1], [hi, 1]], [[lo, 3]]];
  for (const [i, cart] of carts.entries()) {
    const c = await browser.newContext({ ...info.project.use }); const page = await c.newPage(); await closeNetwork(page);
    await putBag(page, cart.map(([p, qty]) => ({ slug: p.slug, qty }))); await page.goto('/cart/'); await fill(page);
    if (i % 2) await id(page, 'gift-wrap').check();
    await settled(page); const total = rupees(await id(page, 'sum-total').innerText()), button = rupees(await id(page, 'place-order').innerText());
    await id(page, 'place-order').click(); await id(page, 'ive-paid').waitFor(); await settled(page);
    const a = await amountsOf(page); const ref = await id(page, 'order-ref').innerText(); const row = (await rows(request)).find((r) => r.ref === ref);
    const all = [total, button, a.total, a.big, a.button, a.row, a.inLink, a.inCode, row?.total];
    console.log(info.project.name, i, new Set(all).size === 1 ? 'SAME' : 'DIFFERENT', all.join(), new URL(a.link).searchParams.get('am'), new URL(a.link).searchParams.get('tn'), a.link === a.code);
    await c.close();
  }
});
test('the request changed on its way', async ({ page, request }) => {
  const { pieces } = await openPieces(request); const p = pieces[0];
  await putBag(page, [{ slug: p.slug, qty: 2 }]); await page.goto('/cart/'); await fill(page); await settled(page);
  let body; await page.route(`${FAKE}/exec`, (r) => { body = JSON.parse(r.request().postData()); return r.abort(); });
  await id(page, 'place-order').click(); await id(page, 'retry').waitFor({ timeout: 15000 });
  const send = async (name, change, key) => {
    const b = structuredClone(body); b.key = key ?? Array.from({ length: 22 }, () => 'abcdefghijkmnpqrstuv'[Math.floor(Math.random() * 20)]).join(''); change(b.payload, b);
    const res = await request.post(`${FAKE}/exec`, { headers: { 'content-type': 'text/plain' }, data: JSON.stringify(b) }); const j = await res.json();
    console.log('ATTACK', name, JSON.stringify(j).slice(0, 170), '| rows', (await rows(request)).length); return j;
  };
  await send('total 1', (o) => { o.clientTotals.total = 1; });
  await send('all totals 1', (o) => { o.clientTotals = { itemsSubtotal: 1, discount: 0, delivery: 0, wrapFee: 0, total: 1 }; });
  await send('discount up', (o) => { o.clientTotals.discount += 50; o.clientTotals.total -= 50; });
  await send('delivery 0', (o) => { o.clientTotals.total -= o.clientTotals.delivery; o.clientTotals.delivery = 0; });
  await send('wrap free', (o) => { o.giftWrap = true; });
  await send('qty -1', (o) => { o.items[0].qty = -1; }); await send('qty 0.5', (o) => { o.items[0].qty = 0.5; }); await send('qty text', (o) => { o.items[0].qty = '2'; });
  await send('two lines over 25', (o) => { o.items = [{ slug: p.slug, qty: 13 }, { slug: p.slug, qty: 13 }]; });
  await send('unknown slug', (o) => { o.items[0].slug = 'nothing'; }); await send('extra field', (o) => { o.items[0].price = 1; o.price = 1; o.status = 'Paid'; });
  await send('unknown code', (o) => { o.offerCode = 'FREE100'; }); await send('no items', (o) => { o.items = []; });
  await send('unknown action field', (o, b) => { b.action = 'order.create '; });
  const good = await send('good', () => {}, 'AAAAAAAAAAAAAAAAAAAAAA'); await send('same key, other phone', (o) => { o.customer.phone = '9' + '2'.padStart(9, '0'); }, 'AAAAAAAAAAAAAAAAAAAAAA');
  await send('same again', () => {}, 'AAAAAAAAAAAAAAAAAAAAAA');
  const claim = async (name, payload) => { const r = await request.post(`${FAKE}/exec`, { headers: { 'content-type': 'text/plain' }, data: JSON.stringify({ v: 1, action: 'order.claimPaid', buildId: 'x', hp: '', payload }) }); console.log('CLAIM', name, JSON.stringify(await r.json()).slice(0, 200), (await rows(request)).map((x) => x.status).join()); };
  await claim('no token', { ref: good.data.ref }); await claim('wrong token', { ref: good.data.ref, claimToken: 'x'.repeat(22) }); await claim('other ref', { ref: 'TK-000000-AAAA', claimToken: good.data.claimToken });
  await claim('right', { ref: good.data.ref, claimToken: good.data.claimToken }); await claim('twice', { ref: good.data.ref, claimToken: good.data.claimToken });
});
test('formulas and HTML in every field reach the sheet as text', async ({ page, request }) => {
  const { pieces } = await openPieces(request);
  await putBag(page, [{ slug: pieces[0].slug, qty: 1 }]); await page.goto('/cart/');
  const bad = ['=HYPERLINK("http://x.example","y")', '+1+1', '-2+3', '@SUM(1+1)', '\t=1+1', "'=1+1", '<img src=x onerror=alert(1)>', '＝1+1', ' =1+1', '\n=1+1'];
  for (const [i, b] of bad.entries()) {
    await reset(request); await page.evaluate((s) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: s, qty: 1 }])); }, pieces[0].slug); await page.goto('/cart/');
    await fill(page, { ...WHO, address: `${b} House 1, Lane`, note: b, giftMessage: b }); await page.waitForTimeout(700); await id(page, 'field-city').fill(b); await id(page, 'field-state').fill(b); await settled(page);
    await id(page, 'place-order').click(); await page.waitForTimeout(700);
    const s = JSON.stringify((await sheet(request)).v2 ?? {}); const raw = await (await request.get(`${FAKE}/api/state`)).text();
    console.log('FORMULA', JSON.stringify(b), await page.locator('h1').first().innerText(), '| run as formula:', /#FORMULA!/.test(s + raw), '|', JSON.stringify(((await sheet(request)).v2?.Orders ?? []).map((r) => [r.address, r.city, r.note, r.giftMessage])));
  }
});
test('the tab closes after the order was saved and before the answer; a new tab', async ({ page, context, request }) => {
  const { pieces } = await openPieces(request);
  await putBag(page, [{ slug: pieces[0].slug, qty: 1 }]); await page.goto('/cart/'); await fill(page); await settled(page);
  await page.route(`${FAKE}/exec`, async (r) => { await r.fetch(); }); // saved, never answered
  await id(page, 'place-order').click(); await page.waitForTimeout(1200); await page.close();
  console.log('rows after close', (await rows(request)).length);
  const two = await context.newPage(); await closeNetwork(two); await two.goto('/cart/'); await two.waitForTimeout(700);
  console.log('NEW TAB', (await text(two)).slice(0, 260));
  await two.goto('/shop/'); await two.waitForTimeout(500); console.log('icon', await two.locator('#cart-link').getAttribute('aria-label'));
  await two.goto('/cart/'); await fill(two); await settled(two); await id(two, 'place-order').click(); await two.waitForTimeout(1500);
  console.log('SAME DETAILS AGAIN', (await text(two)).slice(0, 200), '| rows', (await rows(request)).length);
});
test('the same, but the second time with another piece in the cart', async ({ page, context, request }) => {
  const { pieces } = await openPieces(request);
  await putBag(page, [{ slug: pieces[0].slug, qty: 1 }]); await page.goto('/cart/'); await fill(page); await settled(page);
  await page.route(`${FAKE}/exec`, async (r) => { await r.fetch(); });
  await id(page, 'place-order').click(); await page.waitForTimeout(1200); await page.close();
  const two = await context.newPage(); await closeNetwork(two); await two.goto('/about/'); await two.evaluate((s) => localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: s[0], qty: 1 }, { slug: s[1], qty: 1 }])), [pieces[0].slug, pieces[1].slug]);
  await two.goto('/cart/'); await fill(two); await settled(two); await id(two, 'place-order').click(); await two.waitForTimeout(1500);
  console.log('OTHER CART', (await text(two)).slice(0, 700), '| rows', (await rows(request)).length);
  if (await id(two, 'another-order').count()) { await id(two, 'another-order').click(); await settled(two); await id(two, 'place-order').click(); await two.waitForTimeout(1500); console.log('YES ANOTHER', (await text(two)).slice(0, 200), '| rows', (await rows(request)).length); }
});
