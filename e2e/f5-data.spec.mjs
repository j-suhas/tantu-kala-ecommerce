// F-5 data tester: the same rupee on the product page, in the bag, on the pay screen, in the Sheet row and
// in the owner's email, for a spread of real pieces. Then what happens if a price rounds differently in
// Code.gs (a made-up piece, never product data), and two wildcard rounds.
import { test, expect } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FAKE } from '../playwright.config.mjs';
import { createFake } from '../scripts/uat/fake-apps-script.mjs';
import { loadShop, money, rupees } from './f5-shop.mjs';

const PHONE = '90000' + '00001'; // not a real number
const state = async (request) => (await request.get(`${FAKE}/api/state`)).json();
const text = async (page, sel) => rupees(await page.locator(sel).innerText());

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await request.get(`${FAKE}/__delay?ms=0`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});
test.afterEach(async ({ request }) => {
  await request.get(`${FAKE}/__delay?ms=0`);
});

async function fillForm(page) {
  await page.fill('input[name="name"]', 'UAT Data');
  await page.fill('input[name="phone"]', PHONE);
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
}

/** Every place the pay screen names the amount: three texts, the UPI link, the WhatsApp message. */
async function payScreenAmounts(page) {
  await expect(page.locator('#pay-section')).toBeVisible();
  const upi = new URL(await page.locator('#upi-btn').getAttribute('href'));
  return [
    await text(page, '#pay-amount'),
    await text(page, '#pay-amount-2'),
    await text(page, '#pay-amount-3'),
    Number(upi.searchParams.get('am')),
  ];
}
const whatsappAmount = async (page) =>
  Number(decodeURIComponent(await page.locator('#wa-confirm').getAttribute('href')).match(/To pay: ₹(\d+)/)?.[1]);

// The pieces are picked by rule from the live feed, and every expected amount is worked out from it.
const BAGS = [
  { why: 'one piece', pick: (s) => s.cheapest && [[s.cheapest, 1]] },
  { why: 'two different pieces, just under the offer', pick: (s) => s.pairNear('under'), offer: false },
  { why: 'enough of one piece to reach the offer', pick: (s) => s.singleOver(), offer: true },
];

for (const { why, pick, offer } of BAGS) {
  test(`same rupee everywhere: ${why}`, async ({ page, request }) => {
    const shop = await loadShop(request);
    const bag = pick(shop);
    test.skip(!bag, shop.offer ? 'no pieces on sale make this bag' : 'the price feed has no offer');
    const want = shop.cost(bag);
    if (offer !== undefined) expect(want.percent > 0, 'the bag is on the right side of the offer').toBe(offer);
    for (const [p, qty] of bag) {
      await page.goto(`/products/${p.slug}/`);
      expect(await text(page, '.price.lg .now'), 'product page').toBe(p.unit);
      const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).join('');
      expect(Number(ld.match(/"price":\s*"?(\d+)/)?.[1]), 'price for search engines').toBe(p.unit);
      await page.fill('#qty', String(qty));
      await page.locator('#add-btn').click();
    }
    await page.goto('/cart/');
    await expect(page.locator('#cart-section')).toBeVisible();
    const each = await page.locator('.ct-row-price').allInnerTexts();
    expect(each.map(rupees)).toEqual(bag.map(([p]) => p.unit));
    expect(await text(page, '#subtotal')).toBe(want.sub);
    expect(await text(page, '#total')).toBe(want.total);
    expect(await text(page, '#submit-total')).toBe(want.total);
    if (want.delivery) expect(await text(page, '#shipping')).toBe(want.delivery);
    else await expect(page.locator('#shipping')).toContainText('FREE');

    await fillForm(page);
    await page.locator('#submit-btn').click();
    const pay = await payScreenAmounts(page);
    expect(pay).toEqual(Array(4).fill(want.total));
    expect(await whatsappAmount(page)).toBe(want.total);

    await expect.poll(async () => (await state(request)).outbox.length).toBe(1);
    const s = await state(request);
    const [row] = s.orders;
    const [mail] = s.outbox;
    console.log(JSON.stringify({ bag: why, each, want, pay, row, subject: mail.subject }));
    expect(s.orders.length).toBe(1);
    expect(row.Items.split('\n').map((l) => l.replace(/^(\d+)x .* @(\d+)$/, '$1@$2'))).toEqual(
      bag.map(([p, qty]) => `${qty}@${p.unit}`),
    );
    expect(Number(row['Item Count'])).toBe(bag.reduce((n, [, qty]) => n + qty, 0));
    expect(Number(row['Subtotal (INR)'])).toBe(want.sub);
    expect(row.Coupon).toBe(want.percent ? `${want.percent}% (-${want.discount})` : '');
    expect(Number(row['To Pay (client)'])).toBe(want.total);
    expect(Number(row['Verified Total'])).toBe(want.total);
    expect(row['Match?']).toBe('YES');
    expect(row.Status).toBe('NEW');
    expect(mail.subject).toContain(row['Order Ref']);
    for (const line of [
      `Subtotal: Rs.${want.sub}`,
      `Shipping: ${want.delivery ? `Rs.${want.delivery}` : 'Free'}`,
      `To pay (browser): Rs.${want.total}`,
      `Verified total (server): Rs.${want.total}`,
    ])
      expect(mail.body).toContain(line);
    expect(mail.body).not.toContain('MISMATCH');

    await page.locator('#ive-paid').click();
    await expect.poll(async () => (await state(request)).orders[0].Status).toBe('CLAIMED PAID');
  });
}

test('f5-data-F1: an honest order for a piece at 45% off is not flagged to the owner', async ({ page, request }) => {
  // A made-up piece: ₹100 less 45% is exactly ₹55. The site says 55, Code.gs says 56.
  const made = { slug: 'uat-rounding', name: 'UAT rounding piece', price: 100, discountPercent: 45, status: 'available' };
  // The offer and delivery rules are the live ones, so both sides differ in the rounding only.
  const { coupons, shipping } = await (await request.get('/pricing.json')).json();
  const dir = mkdtempSync(join(tmpdir(), 'tk-f5-'));
  const feed = createServer((_, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(
      JSON.stringify({
        products: [made],
        coupons,
        shipping,
      }),
    );
  });
  await new Promise((ok) => feed.listen(0, '127.0.0.1', ok));
  const fake = createFake({ siteUrl: `http://127.0.0.1:${feed.address().port}`, dataDir: dir, offline: true });
  await fake.listen(0);
  try {
    // Only the browser's copy of the catalogue gets the made-up piece; the file on disk is not touched.
    // The development server has the catalogue as a module of its own; the built site (CI) has it inside a script.
    let added = 0;
    const entry = JSON.stringify({ ...made, image: 'x.jpg' });
    for (const [url, start] of [
      ['**/src/data/products.json*', /export default \[/],
      ['**/_astro/*.js', /=\[(?=\{"?slug"?:)/],
    ])
      await page.route(url, async (route) => {
        const res = await route.fetch();
        const body = (await res.text()).replace(start, (found) => (added++, `${found}${entry},`));
        await route.fulfill({ response: res, body });
      });
    await page.route(`${FAKE}/exec`, async (route) => {
      const res = await fetch(`http://127.0.0.1:${fake.server.address().port}/exec`, {
        method: 'POST',
        body: route.request().postData(),
      });
      await route.fulfill({ status: 200, body: await res.text() });
    });
    await page.goto('/about/');
    await page.evaluate(
      (p) => localStorage.setItem('tk_cart_v1', JSON.stringify([{ slug: p.slug, name: p.name, price: 1, qty: 9 }])),
      made,
    );
    await page.goto('/cart/');
    expect(added, 'the made-up piece got into the catalogue').toBeGreaterThan(0);
    await expect(page.locator('.ct-row-price')).toHaveText('₹55 each');
    await fillForm(page);
    await page.locator('#submit-btn').click();
    const pay = await payScreenAmounts(page);
    await expect.poll(() => fake.snapshot().outbox.length).toBe(1);
    const s = fake.snapshot();
    console.log(
      JSON.stringify({
        customerPays: pay,
        row: s.orders[0],
        subject: s.outbox[0].subject,
        warning: s.outbox[0].body.match(/\*\*\*.*\*\*\*/g),
      }),
    );
    // Marked here, not at the top, so a broken setup above still turns the test red.
    test.fail(true, 'Code.gs still has the old rounding (F-6). Remove this line when Code.gs multiplies first.');
    expect(s.orders[0]['Match?']).toBe('YES');
  } finally {
    await fake.close();
    feed.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('wildcard 1: paying less than shown is corrected or flagged, with a 5 s slow script', async ({ page, request }) => {
  await request.get(`${FAKE}/__delay?ms=5000`);
  const shop = await loadShop(request);
  const bag = shop.singleOver() ?? [[shop.items[0], 4]];
  const [[piece, qty]] = bag;
  const { total } = shop.cost(bag);
  await page.goto(`/products/${piece.slug}/`);
  await page.fill('#qty', String(qty));
  await page.locator('#add-btn').click();
  // The bag's own price is cut to ₹1 before the cart opens: the cart puts today's price back.
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem('tk_cart_v1'));
    c[0].price = 1;
    localStorage.setItem('tk_cart_v1', JSON.stringify(c));
  });
  await page.goto('/cart/');
  await expect(page.locator('#total')).toHaveText(money(total));
  // Then the request itself is changed on its way out.
  await page.route(`${FAKE}/exec`, async (route) => {
    const o = JSON.parse(route.request().postData());
    if (o.items) {
      o.items[0].price = 1;
      o.subtotal = qty;
      o.payable = qty;
    }
    await route.continue({ postData: JSON.stringify(o) });
  });
  await fillForm(page);
  await page.locator('#submit-btn').click();
  expect(await payScreenAmounts(page)).toEqual(Array(4).fill(total));
  await page.locator('#ive-paid').click(); // claimed while the order is still on its way
  await expect
    .poll(async () => (await state(request)).orders[0]?.Status, { timeout: 20_000 })
    .toBe('CLAIMED PAID');
  const s = await state(request);
  console.log(JSON.stringify({ row: s.orders[0], subject: s.outbox[0].subject }));
  expect(Number(s.orders[0]['Verified Total'])).toBe(total);
  expect(s.orders[0]['Match?']).toBe('MISMATCH');
  expect(s.outbox[0].body).toContain('AMOUNT MISMATCH');
});

test('wildcard 2: double taps, offline after submit, leave and come back: one row, same amount', async ({
  page,
  request,
  context,
}) => {
  const shop = await loadShop(request);
  const piece = shop.items[0];
  await page.goto(`/products/${piece.slug}/`);
  await page.locator('#add-btn').dblclick();
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  const total = await text(page, '#total');
  const pieces = JSON.parse(await page.evaluate(() => localStorage.getItem('tk_cart_v1')))[0].qty;
  expect(total).toBe(shop.cost([[piece, pieces]]).total);
  await fillForm(page);
  await page.locator('#submit-btn').dblclick();
  expect(await payScreenAmounts(page)).toEqual(Array(4).fill(total));
  await expect.poll(async () => (await state(request)).orders.length).toBe(1);
  await context.setOffline(true);
  await page.waitForTimeout(1500);
  await context.setOffline(false);
  await page.goto('/about/');
  await page.goto('/cart/');
  expect(await payScreenAmounts(page)).toEqual(Array(4).fill(total));
  await page.locator('#ive-paid').dblclick();
  await expect.poll(async () => (await state(request)).orders[0].Status).toBe('CLAIMED PAID');
  const s = await state(request);
  console.log(JSON.stringify({ pieces, total, rows: s.orders.length, mails: s.outbox.length, row: s.orders[0] }));
  expect([s.orders.length, s.outbox.length]).toEqual([1, 1]);
  expect(Number(s.orders[0]['To Pay (client)'])).toBe(total);
});
