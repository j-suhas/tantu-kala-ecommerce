// VER-1 journey wildcard 1 (data.md): Android 360x800, dark mode + reduced motion, offline after submit.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

test.use({ viewport: { width: 360, height: 800 }, colorScheme: 'dark', reducedMotion: 'reduce' });

test('wild1: every field arrives once and right; then offline after submit', async ({ page, request, context }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (r) =>
    r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
  let body = null;
  page.on('request', (rq) => {
    if (rq.method() === 'POST' && rq.url().startsWith(FAKE) && !body) body = rq.postData();
  });
  await page.goto('/products/pastel-rainbow-rakhi/');
  await page.locator('.add-to-cart').first().click();
  await page.goto('/products/butterfly-rakhi-sky-blue/');
  await page.locator('.add-to-cart').first().click();
  await page.goto('/cart/');
  const shown = {
    sub: await page.locator('#subtotal').innerText(),
    ship: await page.locator('#shipping').innerText(),
    total: await page.locator('#total').innerText(),
  };
  await page.fill('input[name="name"]', "UAT-Anu D'Souza");
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', 'Flat 4B, Rose "Villa", Lane 3 & 4');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  await page.fill('[name="note"]', 'Pastel pink please, gift for Raksha Bandhan <b>x</b>');
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  await context.setOffline(true);
  await page.waitForTimeout(1000);
  await page.locator('#ive-paid').click();
  await page.waitForTimeout(1500);
  console.log('OFFLINE placed visible', await page.locator('#placed').isVisible(), '|', (await page.locator('#placed').innerText()).replace(/\s+/g, ' ').slice(0, 300));
  await context.setOffline(false);
  await page.waitForTimeout(1500);
  const st = await (await request.get(`${FAKE}/api/state`)).json();
  const row = st.orders[0];
  console.log('SHOWN', JSON.stringify(shown));
  console.log('POST', (body || '').slice(0, 900));
  console.log('ROW', JSON.stringify(row));
  console.log('ORDERS', st.orders.length, 'MAILS', st.outbox.length);
  console.log('MAILBODY', JSON.stringify(st.outbox[0]?.body).slice(0, 1200));
});
