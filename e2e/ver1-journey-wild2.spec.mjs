// VER-1 journey wildcard 2 (perf.md): returning customer with an old cart, backend delayed 5 s.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));

test('wild2: stale cart lines (old price, gone product, sold-out) and a 5 s slow backend', async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (r) =>
    r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
  await page.goto('/about/');
  await page.evaluate(() =>
    localStorage.setItem(
      'tk_cart_v1',
      JSON.stringify([
        { slug: 'pastel-rainbow-rakhi', name: 'Pastel Rainbow Rakhi', price: 100, qty: 2 }, // stale price (now 117)
        { slug: 'old-v1-product-gone', name: 'Gone Rakhi', price: 150, qty: 1 },
        { slug: 'pastel-flower-rakhi-blue', name: 'Pastel Flower Rakhi', price: 120, qty: 1 }, // sold out now
      ]),
    ),
  );
  await page.goto('/cart/');
  await page.waitForTimeout(800);
  console.log('STALE note:', (await page.locator('#cart-note').innerText()).replace(/\s+/g, ' '));
  console.log('STALE rows:', JSON.stringify(await page.locator('.ct-row').allInnerTexts()));
  const total = await page.locator('#total').innerText();
  console.log('STALE sub/total', await page.locator('#subtotal').innerText(), total);

  await request.get(`${FAKE}/__delay?ms=5000`);
  await page.fill('input[name="name"]', 'UAT-Returning');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  const t0 = Date.now();
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  console.log('SLOW pay screen after ms', Date.now() - t0, 'amount', await page.locator('#pay-amount').innerText());
  await page.waitForTimeout(1200);
  await page.locator('#ive-paid').click(); // before the 5 s order lands
  console.log('SLOW claimed screen visible', await page.locator('#placed').isVisible());
  await page.waitForTimeout(13000);
  const st = await (await request.get(`${FAKE}/api/state`)).json();
  console.log('SLOW orders', st.orders.length, 'status', st.orders[0]?.Status, 'toPay', st.orders[0]?.['To Pay (client)'], 'verified', st.orders[0]?.['Verified Total'], 'match', st.orders[0]?.['Match?'], 'items', JSON.stringify(st.orders[0]?.Items), 'mails', st.outbox.length);
  console.log('SLOW subject', st.outbox[0]?.subject);
  expect(rupees(await page.locator('#placed-summary').innerText().then((s) => s.split('·').pop()))).toBe(Number(st.orders[0]?.['To Pay (client)']));
});
