// R2-HARDEN (#77): a customer taps "I've paid" and, in the same moment, a footer link that has moved
// under the thumb (the thank-you view is shorter). The tap must not leave the page before the claim
// reaches the sheet. The order is found by its reference, never by its place in the sheet.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

test('"I\'ve paid" followed at once by a footer link still marks the order as paid', async ({ page, request }) => {
  const { products } = await (await request.get('/pricing.json')).json();
  const product = products.find((p) => p.status === 'available');
  expect(product, 'no available product').toBeTruthy();

  await page.goto(`/products/${product.slug}/`);
  await page.locator('.add-to-cart').first().click();
  await page.goto('/cart/');
  await page.fill('input[name="name"]', 'UAT Tester');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  const ref = (await page.locator('#pay-ref').innerText()).replace(/^#/, '').trim();
  expect(ref).toMatch(/^TK-/);
  await expect(page.locator('#ive-paid')).toBeEnabled();

  // Both taps in one go, so no machine is ever too slow for the test to mean something.
  const followed = await page.evaluate(() => {
    document.getElementById('ive-paid').click();
    const tap = new MouseEvent('click', { bubbles: true, cancelable: true });
    return document.querySelector('footer a[href^="/"]').dispatchEvent(tap); // false: the page stopped it
  });
  expect(followed, 'the page let the footer tap through').toBe(false);

  const row = async () => {
    const { orders } = await (await request.get(`${FAKE}/api/state`)).json();
    return orders.find((o) => o['Order Ref'] === ref);
  };
  await expect.poll(async () => (await row())?.Status, { message: `order ${ref} in the sheet` }).toBe('CLAIMED PAID');
  expect(new URL(page.url()).pathname, 'the footer tap left the page').toBe('/cart/');
  await expect(page.locator('#placed-summary')).toBeVisible();

  // The guard lasts a moment only: afterwards the same link works.
  const link = page.locator('footer a[href^="/"]').first();
  await expect(async () => {
    await link.click({ timeout: 2000 });
    expect(new URL(page.url()).pathname).not.toBe('/cart/');
  }).toPass({ timeout: 10_000 });
});
