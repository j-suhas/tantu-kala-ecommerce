// F-5 breaker wildcards. Persona: a returning customer whose old bag holds yesterday's prices.
// W1 (devices charter): Android Chrome 412x915, order script answering 5 s late.
//   TK_UAT_SLOT=4 npx playwright test e2e/f5-breaker-wild.spec.mjs --project=android
// W2 (regression charter): Android Chrome 360x800, dark mode and reduced motion.
//   TK_UAT_SLOT=4 npx playwright test e2e/f5-breaker-wild.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';
import { loadShop, rupees } from './f5-shop.mjs';

const state = async (request) => (await request.get(`${FAKE}/api/state`)).json();

test('an old bag is repriced, and card, page, cart, UPI and sheet agree to the rupee', async ({
  page,
  request,
  context,
}, info) => {
  test.skip(
    !['android', 'android-small'].includes(info.project.name),
    'drawn wildcard devices only',
  );
  const small = info.project.name === 'android-small';
  test.setTimeout(90_000);
  await request.post(`${FAKE}/__reset`);
  await context.route('https://api.postalpincode.in/**', (r) =>
    r.fulfill({
      json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }],
    }),
  );
  if (small) await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  else await request.get(`${FAKE}/__delay?ms=5000`);

  try {
    const shop = await loadShop(request);
    test.skip(shop.items.length < 2, 'needs two pieces on sale');
    const [a, b] = shop.items;
    const { sub, percent, delivery, total: expected } = shop.cost([[a, 3], [b, 1]]);

    await page.goto(`/products/${a.slug}/`);
    expect(rupees(await page.locator('.price.lg .now').first().innerText())).toBe(a.unit);
    // Yesterday's bag: one piece ₹1 dearer (the old rounding), one almost free.
    await page.evaluate(
      (v) => localStorage.setItem('tk_cart_v1', JSON.stringify(v)),
      [
        { slug: a.slug, name: a.name, price: a.unit + 1, qty: 3 },
        { slug: b.slug, name: b.name, price: 1, qty: 1 },
      ],
    );
    await page.goto('/cart/', { waitUntil: 'networkidle' });
    expect(rupees(await page.locator('#total').innerText())).toBe(expected);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);

    await page.fill('input[name="name"]', 'UAT Returning');
    await page.fill('input[name="phone"]', '90000' + '00001');
    await page.fill('[name="address"]', '12 Test Lane, Kothrud');
    await page.fill('input[name="pincode"]', '411038');
    await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
    await page.locator('#submit-btn').click();
    await expect(page.locator('#pay-section')).toBeVisible({ timeout: 15_000 });
    for (const id of ['#pay-amount', '#pay-amount-2'])
      expect(rupees(await page.locator(id).textContent())).toBe(expected);
    await expect
      .poll(async () => (await state(request)).orders.length, { timeout: 15_000 })
      .toBe(1);
    const row = (await state(request)).orders[0];
    console.log(info.project.name, {
      unitA: a.unit,
      unitB: b.unit,
      sub,
      percent,
      delivery,
      expected,
      toPay: row['To Pay (client)'],
      verified: row['Verified Total'],
      match: row['Match?'],
    });
    expect(Number(row['To Pay (client)'])).toBe(expected);
    expect(Number(row['Verified Total'])).toBe(expected);
    expect(row['Match?']).toBe('YES');
  } finally {
    await request.get(`${FAKE}/__delay?ms=0`);
  }
});
