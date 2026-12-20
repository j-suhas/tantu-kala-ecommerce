// VER-1 journey tester: core charter with 2 units and a hand-recomputed total.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

async function fill(page) {
  await page.fill('input[name="name"]', 'UAT-Journey');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
}

test('core: 2 units, two products, hand-computed total equals shown, pay, sheet', async ({ page, request }) => {
  const pricing = await (await request.get('/pricing.json')).json();
  const p = pricing.products.filter((x) => x.status === 'available');
  const a = p[0];
  const b = p[1];
  await page.goto(`/products/${a.slug}/`);
  await page.locator('.add-to-cart').first().click();
  await page.locator('.add-to-cart').first().click();
  await page.goto(`/products/${b.slug}/`);
  await page.locator('.add-to-cart').first().click();
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  const unit = (x) => Math.ceil(x.price * (1 - x.discountPercent / 100));
  const sub = unit(a) * 2 + unit(b);
  const expected = sub >= 500 ? Math.ceil(sub * 0.8) : sub;
  const off = sub - expected;
  const shown = {
    subtotal: await page.locator('#subtotal').innerText(),
    coupon: await page.locator('#coupon-amount').innerText().catch(() => ''),
    shipping: await page.locator('#shipping').innerText(),
    total: await page.locator('#total').innerText(),
  };
  console.log('SHOWN', JSON.stringify(shown), 'expected sub', sub, 'off', off, 'total', expected);
  await fill(page);
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  const payAmt = rupees(await page.locator('#pay-amount').innerText());
  console.log('PAY', payAmt, await page.locator('#upi-btn').getAttribute('href'));
  await expect.poll(async () => (await (await request.get(`${FAKE}/api/state`)).json()).orders.length).toBe(1);
  const st = await (await request.get(`${FAKE}/api/state`)).json();
  console.log('ROW', JSON.stringify(st.orders[0]));
  console.log('MAIL', st.outbox[0].subject, JSON.stringify(st.outbox[0]).slice(0, 1800));
  expect(rupees(shown.total)).toBe(expected);
  expect(payAmt).toBe(expected);
  expect(Number(st.orders[0]['To Pay (client)'])).toBe(expected);
  await page.locator('#ive-paid').click();
  await page.locator('#ive-paid').click({ timeout: 2000 }).catch(() => {});
  await expect.poll(async () => (await (await request.get(`${FAKE}/api/state`)).json()).orders[0].Status).toBe('CLAIMED PAID');
  const st2 = await (await request.get(`${FAKE}/api/state`)).json();
  console.log('ROW2', JSON.stringify(st2.orders[0]), 'orders', st2.orders.length, 'mails', st2.outbox.length);
});
