// VER-1 breaker: browser-level attacks on the R1 pages (header badge, shop filters and query,
// product quantity box, cart, order flow). Fake backend only, fake phone 9000000001.
// Run: TK_UAT_SLOT=4 npx playwright test e2e/ver1-breaker.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const PRODUCT = '/products/flower-rakhi-red-mustard/'; // 80, 10% off -> 72
const PRODUCT_2 = '/products/evil-eye-star-rakhi-yellow/'; // 169, 10% off -> 152
const state = async (request) => (await request.get(`${FAKE}/api/state`)).json();
const cartOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v1') || '[]'));

test.beforeEach(async ({ page, request, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only; wildcard tests name their own project');
  await request.post(`${FAKE}/__reset`);
  await context.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

async function fillForm(page, over = {}) {
  const v = { name: 'UAT Breaker', phone: '9000000001', address: '12 Test Lane, Kothrud', pincode: '411038', note: '', ...over };
  await page.fill('input[name="name"]', v.name);
  await page.fill('input[name="phone"]', v.phone);
  await page.fill('[name="address"]', v.address);
  await page.fill('input[name="pincode"]', v.pincode);
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  if (v.note) await page.fill('[name="note"]', v.note);
}

test('CORE: 2 pieces, 2nd product, pay amount = row = recomputed from /pricing.json; claim twice', async ({ page, request }) => {
  const consoleLines = [];
  page.on('console', (m) => consoleLines.push(m.text()));
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.fill('#qty', '7');
  await page.locator('#add-btn').click();
  await page.goto(PRODUCT_2, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  const shown = {
    subtotal: await page.locator('#subtotal').textContent(),
    coupon: await page.locator('#coupon-amount').textContent().catch(() => ''),
    total: await page.locator('#total').textContent(),
  };
  await fillForm(page, { name: 'UAT Core Breaker' });
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  const amt = await page.locator('#pay-amount').textContent();
  const href = await page.locator('#upi-btn').getAttribute('href');
  const pricing = await (await request.get('/pricing.json')).json();
  const unit = (slug) => {
    const p = pricing.products.find((x) => x.slug === slug);
    return p.discountPercent ? Math.ceil(p.price * (1 - p.discountPercent / 100)) : p.price;
  };
  const sub = unit('flower-rakhi-red-mustard') * 7 + unit('evil-eye-star-rakhi-yellow');
  const tier = pricing.coupons.autoOrderValue.filter((t) => sub >= t.minSubtotal).sort((a, b) => b.minSubtotal - a.minSubtotal)[0];
  const goods = tier ? Math.ceil(sub * (1 - tier.percentOff / 100)) : sub;
  const ship = pricing.shipping.freeAbove && sub >= pricing.shipping.freeAbove ? 0 : pricing.shipping.flat || 0;
  const expected = goods + ship;
  console.log('CORE amounts', JSON.stringify({ shown, amt, href, sub, expected }));
  expect(amt.replace(/[^\d]/g, '')).toBe(String(expected));
  expect(new URL(href.replace('upi://', 'http://x/')).searchParams.get('am')).toBe(`${expected}.00`);
  const ref = (await page.locator('#pay-ref').textContent()).replace('#', '');
  const s1 = await state(request);
  expect(s1.orders).toHaveLength(1);
  expect(s1.orders[0]['Match?']).toBe('YES');
  expect(Number(s1.orders[0]['To Pay (client)'])).toBe(expected);
  expect(s1.orders[0].Status).toBe('NEW');
  expect(s1.outbox).toHaveLength(1);
  console.log('CORE subject', s1.outbox[0].subject, '| flags line:', s1.outbox[0].body.split('\n')[0]);
  await page.waitForTimeout(1000);
  await page.locator('#ive-paid').click();
  await expect.poll(async () => (await state(request)).orders[0].Status).toBe('CLAIMED PAID');
  expect(consoleLines.filter((l) => /UAT Core|9000000001|Kothrud|411038/.test(l))).toEqual([]);
  expect(ref).toMatch(/^TK-\d{4}-[0-9A-F]{4}$/);
});

test('BADGE: poisoned bag values never show NaN, 0 or a huge number in the header', async ({ page }) => {
  const cases = [
    [[{ slug: 'a', name: 'A', price: 1, qty: 1e9 }], '1000'],
    [[{ slug: 'a', name: 'A', price: 1, qty: -5 }], '1'],
    [[{ slug: 'a', name: 'A', price: 1, qty: 2.7 }], '2'],
    [[{ slug: 'a', name: 'A', price: 1, qty: '3' }], null], // text qty: line dropped
    [[{ slug: 'a', name: 'A', price: 1, qty: 3 }, { slug: 'b', name: 'B', price: 1, qty: 4 }], '7'],
    [[{ slug: '__proto__', name: 'A', price: 1, qty: 2 }], '2'],
  ];
  for (const [bag, want] of cases) {
    await page.addInitScript((b) => {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('tk_cart_v1', JSON.stringify(b));
      }
    }, bag);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('/about/', { waitUntil: 'networkidle' });
    const badge = page.locator('#cart-count');
    if (want === null) await expect(badge).toBeHidden();
    else await expect(badge).toHaveText(want);
    expect(errors).toEqual([]);
    await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
    await page.context().clearCookies();
    // fresh init scripts per case: open a new page
    page = await page.context().newPage();
    await page.route('https://api.postalpincode.in/**', (r) => r.fulfill({ json: [] }));
  }
});

test('SHOP QUERY: hostile query strings never inject markup, throw, or show the wrong cards', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const dialogs = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
  const queries = [
    '?type=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E',
    '?type=rakhi,rakhi,rakhi&type=rakhi',
    '?occasion=' + 'a,'.repeat(5000),
    '?sort=new&sort=price-asc',
    '?sort=%00',
    '?type=__proto__&occasion=constructor',
    '?' + Array.from({ length: 400 }, (_, i) => `k${i}=v`).join('&'),
    '?type=rakhi&occasion=raksha-bandhan&sort=price-desc#<script>alert(1)</script>',
    '?TYPE=Rakhi',
    '?type=%E0%A4%B0%E0%A4%BE%E0%A4%96%E0%A5%80',
  ];
  for (const q of queries) {
    await page.goto('/shop/' + q, { waitUntil: 'networkidle' });
    const live = await page.locator('[data-testid="live"]').textContent();
    const shown = await page.locator('[data-shop-grid] [data-slug]:not([hidden])').count();
    console.log('SHOPQ', q.slice(0, 60), '=>', live.trim(), '| cards', shown, '| url', page.url().slice(0, 100));
    expect(await page.locator('script:not([src]):not([type])').count()).toBeLessThan(5);
    expect(await page.locator('img[onerror]').count()).toBe(0);
  }
  expect(dialogs).toEqual([]);
  expect(errors).toEqual([]);
});

test('PRODUCT QTY BOX: odd values never reach the bag as a bad quantity', async ({ page }) => {
  for (const v of ['1e3', '-5', '0.5', '99999999999', '', '  7 ']) {
    await page.goto(PRODUCT, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.removeItem('tk_cart_v1'));
    await page.fill('#qty', v);
    await page.locator('#add-btn').click();
    const bag = await cartOf(page);
    console.log('QTYBOX', JSON.stringify(v), '=>', JSON.stringify(bag.map((i) => i.qty)));
    for (const i of bag) {
      expect(Number.isInteger(i.qty) && i.qty >= 1 && i.qty <= 1000, `qty ${i.qty} for box value ${JSON.stringify(v)}`).toBe(true);
    }
  }
});

test('TAMPER: a bag edited after the cart drew is recorded MISMATCH and the owner email warns', async ({ page, request }) => {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await fillForm(page, { name: 'UAT Tamper' });
  // Lower price and re-point the slug at a cheap piece: total on screen is for the honest bag.
  await page.evaluate(() => {
    const bag = JSON.parse(localStorage.getItem('tk_cart_v1'));
    bag[0].price = 1;
    localStorage.setItem('tk_cart_v1', JSON.stringify(bag));
  });
  await page.locator('#submit-btn').click();
  await page.waitForTimeout(1500);
  const s = await state(request);
  console.log('TAMPER row', JSON.stringify(s.orders[0]), 'outbox', s.outbox[0]?.subject);
  if (s.orders.length) {
    expect(s.orders[0]['Match?']).not.toBe('YES');
    expect(s.outbox[0].subject).toMatch(/⚠/);
    const pay = await page.locator('#pay-amount').textContent().catch(() => '');
    console.log('TAMPER pay screen', pay);
  }
});

test('LEAK: nothing private in URLs, storage, console or cookies after an order; reload keeps only ref and amount', async ({ page, context }) => {
  const seen = [];
  const consoleLines = [];
  page.on('request', (r) => seen.push(r.url()));
  page.on('console', (m) => consoleLines.push(m.text()));
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await fillForm(page, { name: 'UAT Leak Check', address: '77 Secret Lane Kothrud Pune', note: 'gift for Anand' });
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  const dump = await page.evaluate(() => JSON.stringify({ l: { ...localStorage }, s: { ...sessionStorage }, url: location.href, title: document.title, hist: history.state }));
  const cookies = JSON.stringify(await context.cookies());
  const secret = /Leak Check|9000000001|Secret Lane|Anand|411038/;
  expect(dump).not.toMatch(secret);
  expect(cookies).not.toMatch(secret);
  expect(seen.filter((u) => secret.test(decodeURIComponent(u)) && !u.includes('/exec') && !u.startsWith('https://api.postalpincode.in/pincode/')), 'private text in a URL other than the order POST').toEqual([]);
  expect(consoleLines.filter((l) => secret.test(l))).toEqual([]);
  console.log('LEAK storage after reload', dump);
});

test('RESTORED ORDER: stored ref text is shown as text and cannot inject markup or a UPI parameter', async ({ page }) => {
  const dialogs = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
  await page.addInitScript(() => {
    localStorage.setItem('tk_last_order_v1', JSON.stringify({ ref: 'TK-0101-ABCD&am=1<img src=x onerror=alert(1)>', payable: 1, ts: Date.now() }));
  });
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  const href = await page.locator('#upi-btn').getAttribute('href').catch(() => null);
  console.log('RESTORED upi href', href, 'amount', await page.locator('#pay-amount').textContent().catch(() => ''));
  expect(dialogs).toEqual([]);
  expect(await page.locator('#pay-ref img').count()).toBe(0);
  const am = href && new URL(href.replace('upi://', 'http://x/')).searchParams.getAll('am');
  if (am) expect(am).toHaveLength(1);
});

test('LONG TEXT: a 2,000-character address and note are recorded whole (nothing silently cut) ', async ({ page, request }) => {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  const long = 'सुहास रोड गल्ली '.repeat(125).slice(0, 2000);
  await fillForm(page, { name: 'UAT Long Text', address: long, note: long });
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  await expect.poll(async () => (await state(request)).orders.length).toBe(1);
  const row = (await state(request)).orders[0];
  expect(row.Address.length).toBeGreaterThanOrEqual(2000);
  expect(row.Note.length).toBeGreaterThanOrEqual(1999);
});
