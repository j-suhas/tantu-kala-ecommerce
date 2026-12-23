// F-5 breaker wildcards. Persona: a returning customer whose old bag holds yesterday's prices.
// W1 (devices charter): Android Chrome 412x915, order script answering 5 s late.
//   TK_UAT_SLOT=4 npx playwright test e2e/f5-breaker-wild.spec.mjs --project=android
// W2 (regression charter): Android Chrome 360x800, dark mode and reduced motion.
//   TK_UAT_SLOT=4 npx playwright test e2e/f5-breaker-wild.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));
const state = async (request) => (await request.get(`${FAKE}/api/state`)).json();
const up = (amount, percent) => {
  // exact, without a fraction
  const h = amount * (100 - percent);
  return (h - (h % 100)) / 100 + (h % 100 ? 1 : 0);
};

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
    const pricing = await (await request.get('/pricing.json')).json();
    const [a, b] = pricing.products.filter((p) => p.status === 'available');
    const unitA = up(a.price, a.discountPercent);
    const unitB = up(b.price, b.discountPercent);
    const lines = [
      [a, unitA, 3],
      [b, unitB, 1],
    ];
    const sub = lines.reduce((s, [, u, q]) => s + u * q, 0);
    const tier = [...pricing.coupons.autoOrderValue]
      .sort((x, y) => y.minSubtotal - x.minSubtotal)
      .find((t) => sub >= t.minSubtotal);
    const expected =
      up(sub, tier ? tier.percentOff : 0) +
      (pricing.shipping.freeAbove && sub >= pricing.shipping.freeAbove ? 0 : pricing.shipping.flat);

    await page.goto(`/products/${a.slug}/`);
    expect(rupees(await page.locator('.price.lg .now').first().innerText())).toBe(unitA);
    // Yesterday's bag: one piece ₹1 dearer (the old rounding), one almost free.
    await page.evaluate(
      (v) => localStorage.setItem('tk_cart_v1', JSON.stringify(v)),
      [
        { slug: a.slug, name: a.name, price: unitA + 1, qty: 3 },
        { slug: b.slug, name: b.name, price: 1, qty: 1 },
      ],
    );
    await page.goto('/cart/', { waitUntil: 'networkidle' });
    expect(rupees(await page.locator('#total').innerText())).toBe(expected);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);

    await page.fill('input[name="name"]', 'UAT Returning');
    await page.fill('input[name="phone"]', '9000000001');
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
      unitA,
      unitB,
      sub,
      tier: tier?.percentOff,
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
