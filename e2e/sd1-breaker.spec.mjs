// SD-1 breaker: browser-level findings. The two "F2" tests and the two "M2" tests FAIL today
// (see work/SD-1/tests/breaker.md). Fake backend only.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

async function fillAndSubmit(page) {
  await page.fill('input[name="name"]', 'UAT Breaker');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  await page.locator('#submit-btn').click();
}

const orders = async (request) => (await (await request.get(`${FAKE}/api/state`)).json()).orders;

test.describe('SD-1 F2: no pay screen for an order that was never recorded (hard rule 5)', () => {
  for (const [label, handler] of [
    ['the network drops on submit', (route) => route.abort('internetdisconnected')],
    ['the backend answers ok:false', (route) => route.fulfill({ json: { ok: false, error: 'sheet locked' } })],
  ]) {
    test(label, async ({ page, request }) => {
      test.fail(true, 'v1 sends no-cors fire-and-forget and cannot read the reply; reading it is R2 (D-30, D-64). Remove this line when fixed.');
      await page.goto('/products/evil-eye-star-rakhi-yellow/');
      await page.locator('.add-to-cart').first().click();
      await page.goto('/cart/');
      await page.route('**/exec', handler);
      await fillAndSubmit(page);
      await page.waitForTimeout(1500);
      expect(await orders(request)).toHaveLength(0);
      await expect(page.locator('#pay-section')).toBeHidden();
    });
  }
});

test.describe('SD-1 M2: an old bag is re-checked against the current catalogue', () => {
  const seed = (page, line) =>
    page.addInitScript((l) => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem('tk_cart_v1', JSON.stringify([l]));
        sessionStorage.setItem('seeded', '1');
      }
    }, line);

  test('a changed price is shown at today\'s price, not the stored one', async ({ page, request }) => {
    const slug = 'evil-eye-star-rakhi-yellow';
    const p = (await (await request.get('/pricing.json')).json()).products.find((x) => x.slug === slug);
    const today = Math.ceil(p.price * (1 - p.discountPercent / 100));
    await seed(page, { slug, name: 'Evil Eye Star Rakhi', price: today - 50, qty: 1 });
    await page.goto('/cart/');
    await expect(page.locator('#total')).toHaveText(`₹${today}`);
  });

  test('a sold-out piece left in the bag cannot be ordered', async ({ page, request }) => {
    await seed(page, { slug: 'pastel-flower-rakhi-blue', name: 'Pastel Flower Rakhi', price: 99, qty: 1 });
    await page.goto('/cart/');
    // The piece is taken out of the bag with a note, so there is no form left to fill.
    await expect(page.locator('#cart-note')).toContainText('no longer available');
    if (await page.locator('#submit-btn').isVisible()) await fillAndSubmit(page);
    await page.waitForTimeout(1500);
    expect(await orders(request)).toHaveLength(0);
  });
});
