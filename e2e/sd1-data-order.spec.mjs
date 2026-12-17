// SD-1 data tester: the order record, field by field, on the real cart page and the local fake.
// The first test passes today. The "sd1-data-F1" test fails today and passes once fixed.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));
const state = async (request) => (await request.get(`${FAKE}/api/state`)).json();

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

/** Home catalogue -> product -> add 2 -> cart -> fill the form. Returns what the screen showed. */
async function fillCart(page, request) {
  const pricing = await (await request.get('/pricing.json')).json();
  const product = pricing.products.find((p) => p.status === 'available' && p.price * 2 >= 500);
  await page.goto(`/products/${product.slug}/`);
  await page.fill('#qty', '2');
  await page.locator('#add-btn').click();
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  const shown = {
    slug: product.slug,
    subtotal: rupees(await page.locator('#subtotal').innerText()),
    coupon: await page.locator('#coupon-amount').innerText(),
    total: rupees(await page.locator('#total').innerText()),
  };
  await page.fill('input[name="name"]', 'UAT Data-Tester');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', 'Flat 4, UAT Test Lane\nKothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  await page.fill('[name="note"]', 'UAT note line one\nline two, "quoted"');
  return { pricing, product, shown };
}

test('every typed field lands once, in the right column, with the right total', async ({ page, request }) => {
  const { product, shown } = await fillCart(page, request);
  const unit = Math.ceil(product.price * (1 - product.discountPercent / 100));
  const sub = unit * 2;
  const total = sub >= 500 ? Math.ceil(sub * 0.8) : sub;
  expect(shown.subtotal).toBe(sub);
  expect(shown.total).toBe(total);

  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  expect(rupees(await page.locator('#pay-amount').innerText())).toBe(total);
  const upi = await page.locator('#upi-btn').getAttribute('href');
  expect(Number(new URL(upi).searchParams.get('am'))).toBe(total);

  await expect.poll(async () => (await state(request)).orders.length).toBe(1);
  const s = await state(request);
  const sent = JSON.parse(s.requests[0].body);
  const row = s.orders[0];
  const mail = s.outbox[0];
  console.log(JSON.stringify({ shown, unit, total, headers: s.headers, row, subject: mail.subject }));

  expect(s.headers).toEqual([
    'Timestamp', 'Order Ref', 'Items', 'Item Count', 'Subtotal (INR)', 'Coupon', 'To Pay (client)',
    'Verified Total', 'Match?', 'Name', 'Phone', 'Address', 'Pincode', 'Note', 'Status',
  ]);
  expect(row['Order Ref']).toBe(sent.ref);
  expect(row.Items).toBe(`2x ${sent.items[0].name} @${unit}`);
  expect(Number(row['Item Count'])).toBe(2);
  expect(Number(row['Subtotal (INR)'])).toBe(sub);
  expect(row.Coupon).toBe(`20% (-${sub - total})`);
  expect(Number(row['To Pay (client)'])).toBe(total);
  expect(Number(row['Verified Total'])).toBe(total);
  expect(row['Match?']).toBe('YES');
  expect(row.Name).toBe('UAT Data-Tester');
  expect(row.Phone).toBe('+919000000001');
  expect(row.Address).toBe('Flat 4, UAT Test Lane\nKothrud, Pune, Maharashtra');
  expect(row.Pincode).toBe('411038');
  expect(row.Note).toBe('UAT note line one\nline two, "quoted"');
  expect(row.Status).toBe('NEW');
  expect(row.Timestamp).toMatch(/^\d{2} \w{3,4} \d{4}, \d{2}:\d{2} (AM|PM)$/);
  expect(s.outbox.length).toBe(1);
  for (const part of [sent.ref, 'UAT Data-Tester', '+919000000001', 'Kothrud, Pune, Maharashtra', 'Pincode: 411038',
    'line two, "quoted"', `Subtotal: Rs.${sub}`, `To pay (browser): Rs.${total}`, `Verified total (server): Rs.${total}`])
    expect(mail.body).toContain(part);

  await page.locator('#ive-paid').dblclick();
  await expect.poll(async () => (await state(request)).orders[0].Status).toBe('CLAIMED PAID');
  const after = await state(request);
  expect(after.orders.length).toBe(1);
  expect(after.outbox.length).toBe(1);
});

test('sd1-data-F1: no pay screen when the order was never recorded', async ({ page, request }) => {
  test.fail(true, 'v1 sends no-cors fire-and-forget and cannot read the reply; reading it is R2 (D-30, D-64). Remove this line when fixed.');
  await fillCart(page, request);
  await page.route(`${FAKE}/exec`, (route) => route.abort('internetdisconnected'));
  await page.locator('#submit-btn').click();
  await page.waitForTimeout(3000); // give any failure handling time to appear
  const payShown = await page.locator('#pay-section').isVisible();
  const amount = payShown ? await page.locator('#pay-amount').innerText() : '';
  const cart = await page.evaluate(() => localStorage.getItem('tk_cart_v1'));
  console.log(JSON.stringify({ payShown, amount, cart, rows: (await state(request)).orders.length }));
  expect((await state(request)).orders.length).toBe(0);
  expect(payShown, 'customer is asked to pay for an order that was never recorded').toBe(false);
});
