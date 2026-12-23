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

const PHONE = '90000' + '00001'; // not a real number
const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));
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

// Worked out by hand: price less 10%, rounded up, times pieces; from ₹500 the bag gets 20% off, rounded up.
// Delivery is ₹0 on every order today (site.mjs flat 0), so the ₹599 line of settings.mjs is not live yet;
// the last four bags sit on both sides of it, before and after the offer.
const BAGS = [
  { why: 'one piece', picks: [['flower-rakhi-red-mustard', 72, 1]], sub: 72, total: 72 },
  { why: 'one set, 3 pieces', picks: [['bhaiya-bhabhi-rakhi-set', 288, 3]], sub: 864, total: 692 },
  { why: 'just under the offer', picks: [['moti-bracelet-rakhi-terracotta', 126, 3], ['pastel-rainbow-rakhi', 117, 1]], sub: 495, total: 495 },
  { why: 'just over the offer', picks: [['moti-bracelet-rakhi-terracotta', 126, 4]], sub: 504, total: 404 },
  { why: '594 of goods', picks: [['moti-bracelet-rakhi-terracotta', 126, 2], ['triple-shankh-blossom-rakhi-pink', 171, 2]], sub: 594, total: 476 },
  { why: '603 of goods', picks: [['evil-eye-flower-rakhi-blue', 153, 3], ['shankh-blossom-rakhi-purple-peach', 144, 1]], sub: 603, total: 483 },
  { why: '598 after the offer', picks: [['evil-eye-flower-rakhi-blue', 153, 4], ['shankh-leaf-rakhi-deep-green', 135, 1]], sub: 747, total: 598 },
  { why: '605 after the offer', picks: [['moti-bracelet-rakhi-terracotta', 126, 6]], sub: 756, total: 605 },
];

for (const bag of BAGS) {
  test(`same rupee everywhere: ${bag.why}`, async ({ page, request }) => {
    for (const [slug, unit, qty] of bag.picks) {
      await page.goto(`/products/${slug}/`);
      expect(await text(page, '.price.lg .now'), 'product page').toBe(unit);
      const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).join('');
      expect(Number(ld.match(/"price":\s*"?(\d+)/)?.[1]), 'price for search engines').toBe(unit);
      await page.fill('#qty', String(qty));
      await page.locator('#add-btn').click();
    }
    await page.goto('/cart/');
    await expect(page.locator('#cart-section')).toBeVisible();
    const each = await page.locator('.ct-row-price').allInnerTexts();
    expect(each.map(rupees)).toEqual(bag.picks.map((p) => p[1]));
    expect(await text(page, '#subtotal')).toBe(bag.sub);
    expect(await text(page, '#total')).toBe(bag.total);
    expect(await text(page, '#submit-total')).toBe(bag.total);
    await expect(page.locator('#shipping')).toContainText('FREE');

    await fillForm(page);
    await page.locator('#submit-btn').click();
    const pay = await payScreenAmounts(page);
    expect(pay).toEqual(Array(4).fill(bag.total));
    expect(await whatsappAmount(page)).toBe(bag.total);

    await expect.poll(async () => (await state(request)).outbox.length).toBe(1);
    const s = await state(request);
    const [row] = s.orders;
    const [mail] = s.outbox;
    console.log(JSON.stringify({ bag: bag.why, each, sub: bag.sub, pay, row, subject: mail.subject }));
    expect(s.orders.length).toBe(1);
    expect(row.Items.split('\n').map((l) => l.replace(/^(\d+)x .* @(\d+)$/, '$1@$2'))).toEqual(
      bag.picks.map((p) => `${p[2]}@${p[1]}`),
    );
    expect(Number(row['Item Count'])).toBe(bag.picks.reduce((n, p) => n + p[2], 0));
    expect(Number(row['Subtotal (INR)'])).toBe(bag.sub);
    expect(row.Coupon).toBe(bag.sub === bag.total ? '' : `20% (-${bag.sub - bag.total})`);
    expect(Number(row['To Pay (client)'])).toBe(bag.total);
    expect(Number(row['Verified Total'])).toBe(bag.total);
    expect(row['Match?']).toBe('YES');
    expect(row.Status).toBe('NEW');
    expect(mail.subject).toContain(row['Order Ref']);
    for (const line of [
      `Subtotal: Rs.${bag.sub}`,
      'Shipping: Free',
      `To pay (browser): Rs.${bag.total}`,
      `Verified total (server): Rs.${bag.total}`,
    ])
      expect(mail.body).toContain(line);
    expect(mail.body).not.toContain('MISMATCH');

    await page.locator('#ive-paid').click();
    await expect.poll(async () => (await state(request)).orders[0].Status).toBe('CLAIMED PAID');
  });
}

test('f5-data-F1: an honest order for a piece at 45% off is not flagged to the owner', async ({ page }) => {
  test.fail(true, 'Code.gs still has the old rounding (F-6). Remove this line when Code.gs multiplies first.');
  // A made-up piece: ₹100 less 45% is exactly ₹55. The site says 55, Code.gs says 56.
  const made = { slug: 'uat-rounding', name: 'UAT rounding piece', price: 100, discountPercent: 45, status: 'available' };
  const dir = mkdtempSync(join(tmpdir(), 'tk-f5-'));
  const feed = createServer((_, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(
      JSON.stringify({
        products: [made],
        coupons: { autoOrderValue: [{ minSubtotal: 500, percentOff: 20 }] },
        shipping: { flat: 0, freeAbove: 0 },
      }),
    );
  });
  await new Promise((ok) => feed.listen(0, '127.0.0.1', ok));
  const fake = createFake({ siteUrl: `http://127.0.0.1:${feed.address().port}`, dataDir: dir, offline: true });
  await fake.listen(0);
  try {
    // Only the browser's copy of the catalogue gets the made-up piece; the file on disk is not touched.
    await page.route('**/src/data/products.json*', async (route) => {
      const res = await route.fetch();
      const body = (await res.text()).replace(
        /export default \[/,
        () => `export default [${JSON.stringify({ ...made, image: 'x.jpg' })},`,
      );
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
    expect(s.orders[0]['Match?']).toBe('YES');
  } finally {
    await fake.close();
    feed.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('wildcard 1: paying less than shown is corrected or flagged, with a 5 s slow script', async ({ page, request }) => {
  await request.get(`${FAKE}/__delay?ms=5000`);
  await page.goto('/products/moti-bracelet-rakhi-terracotta/');
  await page.fill('#qty', '4');
  await page.locator('#add-btn').click();
  // The bag's own price is cut to ₹1 before the cart opens: the cart puts today's price back.
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem('tk_cart_v1'));
    c[0].price = 1;
    localStorage.setItem('tk_cart_v1', JSON.stringify(c));
  });
  await page.goto('/cart/');
  await expect(page.locator('#total')).toHaveText('₹404');
  // Then the request itself is changed on its way out.
  await page.route(`${FAKE}/exec`, async (route) => {
    const o = JSON.parse(route.request().postData());
    if (o.items) {
      o.items[0].price = 1;
      o.subtotal = 4;
      o.payable = 4;
    }
    await route.continue({ postData: JSON.stringify(o) });
  });
  await fillForm(page);
  await page.locator('#submit-btn').click();
  expect(await payScreenAmounts(page)).toEqual(Array(4).fill(404));
  await page.locator('#ive-paid').click(); // claimed while the order is still on its way
  await expect
    .poll(async () => (await state(request)).orders[0]?.Status, { timeout: 20_000 })
    .toBe('CLAIMED PAID');
  const s = await state(request);
  console.log(JSON.stringify({ row: s.orders[0], subject: s.outbox[0].subject }));
  expect(Number(s.orders[0]['Verified Total'])).toBe(404);
  expect(s.orders[0]['Match?']).toBe('MISMATCH');
  expect(s.outbox[0].body).toContain('AMOUNT MISMATCH');
});

test('wildcard 2: double taps, offline after submit, leave and come back: one row, same amount', async ({
  page,
  request,
  context,
}) => {
  await page.goto('/products/evil-eye-flower-rakhi-blue/');
  await page.locator('#add-btn').dblclick();
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  const total = await text(page, '#total');
  const pieces = JSON.parse(await page.evaluate(() => localStorage.getItem('tk_cart_v1')))[0].qty;
  expect(total).toBe(153 * pieces);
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
