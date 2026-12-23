// Core check (brutal-test charters/core.md) as a permanent test — kit v4.
// One real order end to end on every device project: the amount on the pay screen equals the
// total shown, the local fake sheet records the same amount with "Match? = YES", the owner email
// is sent, and "I've paid" flips the row to CLAIMED PAID (hard rule 5).
// Selectors follow the v1 cart page (ids in src/pages/cart.astro). Written without a browser in
// the build sandbox: its first run is by tk-qa, who adjusts selectors if R1 changes them.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  // The cart page asks India Post for city/state from the browser. Stub it: the test must not
  // depend on a public API, and City stays disabled until the lookup settles.
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({
      json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }],
    }),
  );
});

test('one order end to end: total shown = UPI amount = sheet amount', async ({ page, request }) => {
  const pricing = await (await request.get('/pricing.json')).json();
  const product = pricing.products.find((p) => p.status === 'available');
  test.skip(!product, 'no available product in products.json');

  await page.goto(`/products/${product.slug}/`);
  await page.locator('.add-to-cart').first().click();
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();

  const shownTotal = rupees(await page.locator('#total').innerText());
  expect(shownTotal).toBeGreaterThan(0);

  await page.fill('input[name="name"]', 'UAT Tester');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  await page.locator('#submit-btn').click();

  await expect(page.locator('#pay-section')).toBeVisible();
  expect(rupees(await page.locator('#pay-amount').innerText())).toBe(shownTotal);

  await expect.poll(async () => (await (await request.get(`${FAKE}/api/state`)).json()).orders.length).toBe(1);
  const state = await (await request.get(`${FAKE}/api/state`)).json();
  const row = state.orders[0];
  expect(Number(row['To Pay (client)'])).toBe(shownTotal);
  expect(row['Match?']).toBe('YES');
  expect(row.Status).toBe('NEW');
  expect(state.outbox.length).toBe(1);
  expect(state.outbox[0].subject).toContain(row['Order Ref']);

  await page.locator('#ive-paid').click();
  await expect
    .poll(async () => (await (await request.get(`${FAKE}/api/state`)).json()).orders[0].Status)
    .toBe('CLAIMED PAID');
});
