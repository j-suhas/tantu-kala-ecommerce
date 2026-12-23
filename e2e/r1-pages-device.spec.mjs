// R1-pages device tester (tk-test-device): customer conditions on the combined page pass.
// Findings are named R1D-n; R1D-1 and R1D-2 fail until fixed. R1D-MONEY is the core order path
// through the new pages (home card, shop card, product page, cart) and should pass.
// Run: TK_UAT_SLOT=5 npx playwright test e2e/r1-pages-device.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));

// R1D-1 (Major): at 200% text ProductCard (home grid, "More rakhis")
// pushes its text and list price past the card edge, where the card cuts them off.
// Expected: WCAG 2.1 1.4.4 Resize text (no loss of content at 200%); docs/design/DESIGN-SYSTEM.md
// and the L8-1 / L1-2 handoffs claim "nothing cut off at 200%".
for (const [width, path] of [
  [360, '/'],
  [412, '/'],
  [360, '/products/evil-eye-flower-rakhi-blue/'],
]) {
  test(`R1D-1 ProductCard text stays inside the card at 200% text (${width} px, ${path})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(path);
    await page.addStyleTag({ content: 'html{font-size:200% !important}' });
    await page.waitForTimeout(200);
    const out = await page.evaluate(() => {
      const bad = [];
      document.querySelectorAll('.sh-card').forEach((card, i) => {
        const cb = card.getBoundingClientRect();
        card.querySelectorAll('a, button, span, p, h3').forEach((el) => {
          if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
          if (el.closest('.sr, .sr-only')) return;
          const b = el.getBoundingClientRect();
          if (b.width > 1 && b.right > cb.right + 1) bad.push(`card ${i}: ${el.className || el.tagName} "${el.textContent.trim().slice(0, 20)}" right ${Math.round(b.right)} > card ${Math.round(cb.right)}`);
        });
      });
      return bad;
    });
    expect(out, out.slice(0, 5).join('\n')).toEqual([]);
  });
}

// R1D-2 (Minor): with prefers-reduced-motion: reduce the toast (BaseLayout) and the cart sticky bar
// still run a 0.3 s transition. Expected: CLAUDE.md hard rule 4 "respect reduced motion".
test('R1D-2 no moving transition of 0.2 s or more is left under prefers-reduced-motion: reduce', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 360, height: 800 }, baseURL });
  const page = await ctx.newPage();
  for (const path of ['/', '/shop/', '/cart/']) {
    await page.goto(path);
    const slow = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('*').forEach((e) => {
        const cs = getComputedStyle(e);
        // Colour-only fades are not motion; anything that can move or resize is.
        const durations = cs.transitionDuration.split(',').map((d) => parseFloat(d));
        const props = cs.transitionProperty.split(',').map((s) => s.trim());
        const moves = props.some((pr, i) => /^(all|transform|translate|scale|rotate|top|left|right|bottom|margin.*|width|height|inset.*)$/.test(pr) && (durations[i % durations.length] ?? 0) > 0.2);
        if (moves) out.push(`${e.tagName.toLowerCase()}.${(e.className || '').toString().slice(0, 40)} ${cs.transitionProperty} ${cs.transitionDuration}`);
      });
      return out;
    });
    expect(slow, `${path}: ${slow.join(' | ')}`).toEqual([]);
  }
  await ctx.close();
});

// R1D-MONEY: home card to product page and Add, shop card to product page, quantity 2, cart quantity change, order;
// badge equals the cart contents at each step and the UPI amount equals the sheet row (hard rule 5).
test.describe('R1D-MONEY', () => {
  test.beforeEach(async ({ page, request }) => {
    await request.post(`${FAKE}/__reset`);
    await page.route('https://api.postalpincode.in/**', (route) =>
      route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
    );
  });

  test('R1D-MONEY badge, quantities and total across home, shop, product and cart', async ({ page, request }) => {
    const lines = () => page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v1') || '[]'));
    const badge = async () => (await page.locator('#cart-count').isVisible() ? Number(await page.locator('#cart-count').innerText()) : 0);

    // 1. Home: a card opens its product page (cards have no Add button, R1-PARITY item 6)
    await page.goto('/');
    await page.locator('[data-testid="featured-grid"] a').first().click();
    await page.locator('#add-btn').click();
    await expect.poll(badge).toBe(1);
    await expect(page.getByTestId('cart-link')).toHaveAttribute('aria-label', 'Cart, 1 item');

    // 2. Shop list: open the second card (a different piece), add two
    await page.goto('/shop/');
    await page.locator('[data-shop-grid] [data-slug]:not([hidden]) a').nth(1).click();
    await expect(page.locator('#add-btn')).toBeVisible();
    await page.locator('#qty-inc').click();
    await expect(page.locator('#qty')).toHaveValue('2');
    await page.locator('#add-btn').click();
    await expect.poll(badge).toBe(3);
    const l1 = await lines();
    expect(l1.reduce((s, l) => s + l.qty, 0)).toBe(3);

    // 3. Cart: change the first line's quantity to 3, the badge follows
    await page.goto('/cart/');
    await expect(page.locator('#cart-section')).toBeVisible();
    const firstQty = page.locator('#cart-items input.qty').first();
    await firstQty.fill('3');
    await firstQty.blur();
    await expect.poll(async () => (await lines()).reduce((s, l) => s + l.qty, 0)).toBe(5);
    await expect.poll(badge).toBe(5);

    // 4. Order, paying the shown total
    const shownTotal = rupees(await page.locator('#total').innerText());
    expect(shownTotal).toBeGreaterThan(0);
    await page.fill('input[name="name"]', 'UAT-Device Tester');
    await page.fill('input[name="phone"]', '9000000001');
    await page.fill('[name="address"]', '12 Test Lane, Kothrud');
    await page.fill('input[name="pincode"]', '411038');
    await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
    await page.locator('#submit-btn').click();
    await expect(page.locator('#pay-section')).toBeVisible();
    expect(rupees(await page.locator('#pay-amount').innerText())).toBe(shownTotal);
    await expect.poll(async () => (await (await request.get(`${FAKE}/api/state`)).json()).orders.length).toBe(1);
    const row = (await (await request.get(`${FAKE}/api/state`)).json()).orders[0];
    expect(Number(row['To Pay (client)'])).toBe(shownTotal);
    expect(row['Match?']).toBe('YES');
  });
});
