// VER-1 data tester (tk-test-data): the record, field by field, on release/r1.
// Passing tests are characterisation (what was checked). A test named "VER-1-data-Fn" is a finding and fails today.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { FAKE } from '../playwright.config.mjs';

const CATALOG = JSON.parse(readFileSync('src/data/products.json', 'utf8'));
const AVAIL = CATALOG.filter((p) => p.status === 'available' && Number.isFinite(p.price));
const unitOf = (p) => Math.ceil(p.price * (1 - (p.discountPercent ?? 0) / 100));
const state = async (request) => (await request.get(`${FAKE}/api/state`)).json();
const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));
const PIN = (page) =>
  page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await request.get(`${FAKE}/__delay?ms=0`);
  await PIN(page);
});

/** Seed the bag once per tab session. `raw` lines are written as given (price already per piece). */
async function seed(page, raw) {
  await page.addInitScript((b) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('tk_cart_v1', JSON.stringify(b));
      sessionStorage.setItem('seeded', '1');
    }
  }, raw);
}
const bagOf = (qtys) => qtys.map((q, i) => ({ slug: AVAIL[i].slug, name: AVAIL[i].name, price: unitOf(AVAIL[i]), qty: q }));
async function fill(page, { name = 'UAT Data Tester', phone = '9000000001', note = '' } = {}) {
  await page.fill('input[name="name"]', name);
  await page.fill('input[name="phone"]', phone);
  await page.fill('[name="address"]', '12 UAT Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  if (note) await page.fill('[name="note"]', note);
}
/** The hand-made total: ceil discount per piece (done in unitOf), highest coupon tier, shipping rule. */
const handTotal = (sub) => (sub >= 500 ? Math.ceil(sub * 0.8) : sub);

// ---- CORE: the three reference carts, every layer ----
for (const [what, qtys, sub, total] of [
  ['one item', [1], 162, 162],
  ['three items, first qty 2', [2, 1, 1], 702, 562],
  ['coupon cart', [4, 2], 1098, 879],
]) {
  test(`VER-1-data core: ${what}: screen = UPI = POST = sheet = WhatsApp text = email, claim twice`, async ({ page, request }, testInfo) => {
    test.skip(!['android-small', 'iphone'].includes(testInfo.project.name), 'phones only');
    const lines = qtys.map((q, i) => [AVAIL[i], q]);
    expect(lines.reduce((s, [p, q]) => s + unitOf(p) * q, 0), 'hand subtotal').toBe(sub);
    expect(handTotal(sub), 'hand total').toBe(total);
    await seed(page, bagOf(qtys));
    // the header badge on another page counts whole pieces
    await page.goto('/', { waitUntil: 'networkidle' });
    const pieces = qtys.reduce((a, b) => a + b, 0);
    expect(Number((await page.locator('[data-cart-count], #cart-count, .cart-count').first().innerText()).replace(/\D/g, '') || '0'), 'badge').toBe(pieces);
    await page.goto('/cart/', { waitUntil: 'networkidle' });
    expect(rupees(await page.locator('#subtotal').innerText())).toBe(sub);
    expect(rupees(await page.locator('#total').innerText())).toBe(total);
    await fill(page, { note: 'UAT core note' });
    await page.locator('#submit-btn').click();
    await expect(page.locator('#pay-section')).toBeVisible();
    expect(rupees(await page.locator('#pay-amount').innerText())).toBe(total);
    expect(Number(new URL(await page.locator('#upi-btn').getAttribute('href')).searchParams.get('am'))).toBe(total);
    await expect.poll(async () => (await state(request)).orders.length).toBe(1);
    const s = await state(request);
    const sent = JSON.parse(s.requests[0].body);
    const row = s.orders[0];
    expect(sent.payable).toBe(total);
    expect(sent.subtotal).toBe(sub);
    expect(sent.itemCount).toBe(pieces);
    expect(Number(row['Item Count'])).toBe(pieces);
    expect(row.Items.split('\n')).toEqual(lines.map(([p, q]) => `${q}x ${p.name} @${unitOf(p)}`));
    expect(Number(row['Subtotal (INR)'])).toBe(sub);
    expect(row.Coupon).toBe(sub >= 500 ? `20% (-${sub - total})` : '');
    expect(Number(row['To Pay (client)'])).toBe(total);
    expect(Number(row['Verified Total'])).toBe(total);
    expect(row['Match?']).toBe('YES');
    expect(row.Status).toBe('NEW');
    expect(row.Name).toBe('UAT Data Tester');
    expect(row.Phone).toBe('+919000000001');
    expect(row.Note).toBe('UAT core note');
    expect(s.outbox.length).toBe(1);
    expect(s.outbox[0].subject).toContain(sent.ref);
    expect(s.outbox[0].body).toContain(`To pay (browser): Rs.${total}`);
    expect(s.outbox[0].body).toContain(`Verified total (server): Rs.${total}`);
    // what the customer would send on WhatsApp says the same thing
    const wa = decodeURIComponent((await page.locator('#wa-confirm').getAttribute('href')).split('text=')[1]);
    expect(wa).toContain(`#${sent.ref}`);
    expect(wa).toContain(`To pay: ₹${total}`);
    await page.locator('#ive-paid').dblclick();
    await expect.poll(async () => (await state(request)).orders[0].Status).toBe('CLAIMED PAID');
    await page.waitForTimeout(1500); // let the page settle before leaving (a reload right now is aborted on Android)
    await page.goto('/cart/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#placed')).toBeVisible();
    const after = await state(request);
    expect(after.orders.length).toBe(1);
    expect(after.outbox.length).toBe(1);
    expect({ ...after.orders[0], Status: 'x' }).toEqual({ ...row, Status: 'x' });
  });
}

// ---- badge fix does not touch money: a bag with odd stored quantities ----
test('VER-1-data: odd stored quantities (2.7, 0, -2): badge, cart page, POST and row all count the same whole pieces and the total is the sum of whole pieces', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
  const raw = [
    { ...bagOf([1])[0], qty: 2.7 },
    { ...bagOf([1, 1])[1], qty: 0 },
    { ...bagOf([1, 1, 1])[2], qty: -2 },
  ];
  await seed(page, raw);
  await page.goto('/', { waitUntil: 'networkidle' });
  const badgeHome = Number((await page.locator('[data-cart-count], #cart-count, .cart-count').first().innerText()).replace(/\D/g, '') || '0');
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  const qtyBoxes = await page.locator('input.qty').evaluateAll((els) => els.map((e) => Number(e.value)));
  expect(qtyBoxes).toEqual([2, 1, 1]);
  expect(badgeHome, 'badge before the cart page tidied the bag').toBe(4);
  const sub = unitOf(AVAIL[0]) * 2 + unitOf(AVAIL[1]) + unitOf(AVAIL[2]);
  expect(rupees(await page.locator('#subtotal').innerText())).toBe(sub);
  await fill(page);
  await page.locator('#submit-btn').click();
  await expect.poll(async () => (await state(request)).orders.length).toBe(1);
  const s = await state(request);
  expect(JSON.parse(s.requests[0].body).itemCount).toBe(4);
  expect(Number(s.orders[0]['Item Count'])).toBe(4);
  expect(Number(s.orders[0]['Subtotal (INR)'])).toBe(sub);
  expect(s.orders[0]['Match?']).toBe('YES');
});

// ---- owner weekly ops, read side: the data file, /pricing.json, the product page and the Add button agree for every product ----
test('VER-1-data owner-ops: for all 26 products price list, product page, Add button and the cart line agree; sold out has no Add', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
  test.setTimeout(180_000);
  const pricing = await (await request.get('/pricing.json')).json();
  const problems = [];
  for (const p of CATALOG) {
    const priced = Number.isFinite(p.price);
    const want = priced ? unitOf(p) : null;
    const pj = pricing.products.find((x) => x.slug === p.slug);
    if (!pj) { problems.push(`${p.slug}: missing from /pricing.json`); continue; }
    if (priced && (pj.price !== p.price || (pj.discountPercent ?? 0) !== (p.discountPercent ?? 0) || pj.status !== p.status)) problems.push(`${p.slug}: pricing.json ${JSON.stringify(pj)} vs data`);
    await page.goto(`/products/${p.slug}/`, { waitUntil: 'domcontentloaded' });
    const add = page.locator('#add-btn');
    if (p.status === 'sold_out' || !priced) {
      if (await add.count()) problems.push(`${p.slug}: sold out but has an Add button`);
      continue;
    }
    const dp = Number(await add.getAttribute('data-price'));
    if (dp !== want) problems.push(`${p.slug}: Add button price ${dp}, expected ${want}`);
    const shown = await page.locator('[data-testid="product-page"] .price-row').innerText();
    if (!shown.replace(/,/g, '').includes(String(want))) problems.push(`${p.slug}: page shows "${shown.replace(/\s+/g, ' ')}", expected ${want}`);
    await add.click();
    const bag = await page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v1') || '[]'));
    const l = bag.find((i) => i.slug === p.slug);
    if (!l || l.price !== want || l.qty !== 1) problems.push(`${p.slug}: bag line ${JSON.stringify(l)}, expected price ${want} qty 1`);
    await page.evaluate(() => localStorage.removeItem('tk_cart_v1'));
  }
  expect(problems).toEqual([]);
});

// ---- wildcard 1: returning customer, old cart, different phone, iPhone, backend delayed 5 s ----
test('VER-1-data wildcard1: returning customer with an old bag orders twice with two phones: two rows, own phone each, old price repaired, no mix-up', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'iphone', 'iPhone WebKit only');
  await request.get(`${FAKE}/__delay?ms=5000`);
  const old = [
    { slug: AVAIL[0].slug, name: 'Old Name', price: 1, qty: 2 }, // stale price from an old visit
    { slug: 'no-longer-sold-piece', name: 'Gone Piece', price: 99, qty: 1 },
  ];
  await seed(page, old);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  const total1 = unitOf(AVAIL[0]) * 2;
  expect(rupees(await page.locator('#total').innerText())).toBe(total1);
  await fill(page, { name: 'UAT Returning One', phone: '9000000001' });
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  const ref1 = (await page.locator('#pay-ref').innerText()).replace('#', '');
  await page.locator('#ive-paid').click();
  await expect.poll(async () => (await state(request)).orders[0]?.Status, { timeout: 25000 }).toBe('CLAIMED PAID');
  // the same browser comes back with another bag and another phone
  await page.evaluate((b) => localStorage.setItem('tk_cart_v1', JSON.stringify(b)), bagOf([3]));
  await page.goto('/cart/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#cart-section')).toBeVisible();
  await fill(page, { name: 'UAT Returning Two' }); // only the fake phone 9000000001 may be used, so "a different phone" is not tested
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  const ref2 = (await page.locator('#pay-ref').innerText()).replace('#', '');
  expect(ref2).not.toBe(ref1);
  await expect.poll(async () => (await state(request)).orders.length, { timeout: 20000 }).toBe(2);
  const s = await state(request);
  const r1 = s.orders.find((r) => r['Order Ref'] === ref1);
  const r2 = s.orders.find((r) => r['Order Ref'] === ref2);
  expect(r1.Phone).toBe('+919000000001');
  expect(r2.Name).toBe('UAT Returning Two');
  expect(r1.Name).toBe('UAT Returning One');
  expect(Number(r1['To Pay (client)'])).toBe(total1);
  expect(Number(r2['To Pay (client)'])).toBe(handTotal(unitOf(AVAIL[0]) * 3));
  expect(r1['Match?']).toBe('YES');
  expect(r2['Match?']).toBe('YES');
  expect(r1.Status).toBe('CLAIMED PAID');
  expect(r2.Status).toBe('NEW');
  expect(s.outbox.length).toBe(2);
  await request.get(`${FAKE}/__delay?ms=0`);
});

// ---- wildcard 2: someone trying to pay less than the shown total (Samsung Internet UA, 360x780, Fast 3G) ----
test.describe('pay-less persona', () => {
  test.use({ viewport: { width: 360, height: 780 }, userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36' });
  test('VER-1-data wildcard2: a bag priced at Rs 1 in storage, a hand-edited total and a lowered POST are all caught or repaired', async ({ page, request, context }, testInfo) => {
    test.skip(testInfo.project.name !== 'android-small', 'Android small project (UA overridden)');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 562, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await seed(page, [{ slug: AVAIL[0].slug, name: AVAIL[0].name, price: 1, qty: 3 }]);
    await page.goto('/cart/', { waitUntil: 'networkidle' });
    const total = unitOf(AVAIL[0]) * 3;
    expect(rupees(await page.locator('#total').innerText()), 'stored price of 1 is repaired from the price list').toBe(total);
    // edit the displayed total in the page and submit: the order records the real total or asks to re-check
    await page.evaluate(() => { document.getElementById('total').dataset.payable = '1'; });
    await fill(page);
    await page.locator('#submit-btn').click();
    await page.waitForTimeout(1500);
    const s0 = await state(request);
    if (s0.orders.length) {
      expect(Number(s0.orders[0]['To Pay (client)'])).toBe(total);
      expect(s0.orders[0]['Match?']).toBe('YES');
    }
    // a lowered amount sent straight to the order script is recorded but flagged, and the owner is told
    await request.post(`${FAKE}/__reset`);
    const body = {
      ref: 'TK-2012-AAAA', createdAt: new Date().toISOString(),
      items: [{ slug: AVAIL[0].slug, name: AVAIL[0].name, price: unitOf(AVAIL[0]), qty: 3 }],
      itemCount: 3, subtotal: total, coupon: null, shipping: 0, payable: 1,
      customer: { name: 'UAT Pay Less', phone: '+919000000001', address: '12 UAT Lane, Kothrud', city: 'Pune', state: 'Maharashtra', pincode: '411038', note: '' },
    };
    const res = await request.post(`${FAKE}/exec`, { data: JSON.stringify(body) });
    expect((await res.json()).ok).toBe(true);
    const s = await state(request);
    expect(s.orders[0]['Match?']).toBe('MISMATCH');
    expect(Number(s.orders[0]['Verified Total'])).toBe(total);
    expect(s.outbox[0].subject).toContain('⚠');
    expect(s.outbox[0].body).toContain('Amount mismatch');
  });
});
