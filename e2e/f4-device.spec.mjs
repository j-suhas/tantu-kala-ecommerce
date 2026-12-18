// F-4 device tester (tk-test-device). See work/F-4/tests/device.md.
// F4-DEV-1 fails on task/F-4-lead (Major) and should pass once the footer focus ring is fixed.
// F4-DEV-2 is a guard that passes today: the cart badge across Add to cart, reload and a second page.
import { test, expect } from '@playwright/test';

// F4-DEV-1: the F-3 fix for finding "ring invisible on the footer" kept the ivory ring for `footer a`
// (global.css, --focus-on-dark) but F-4 painted the footer sand, so the ring is now ivory on sand,
// 1.17:1 on every footer link. WCAG 2.4.7 and 1.4.11 need 3:1 (design-gates Floor: focus ring visible).
test('F4-DEV-1 keyboard focus ring is visible (3:1) on every footer link', async ({ page, browserName }) => {
  // WebKit's Tab key skips links unless the OS option is on (Playwright iphone project reached 0 of 8), so
  // the keyboard ring is measured in Chromium; the CSS rule is the same in every browser.
  test.skip(browserName === 'webkit', 'Tab does not focus links in WebKit');
  await page.goto('/about/');
  const total = await page.locator('footer a').count();
  expect(total).toBeGreaterThan(0);
  const seen = [];
  for (let i = 0; i < 60 && seen.length < total; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => {
      const a = document.activeElement;
      if (!a || !a.closest('footer')) return null;
      const parse = (s) => { const p = s.match(/[\d.]+/g).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
      const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      let bg = null;
      for (let e = a.parentElement; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a === 1) { bg = c; break; } }
      const cs = getComputedStyle(a);
      const [x, y] = [lum(parse(cs.outlineColor)), lum(bg)];
      return { text: a.textContent.trim().slice(0, 24), style: cs.outlineStyle, cr: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) };
    });
    if (r) seen.push(r);
  }
  expect(seen.length, 'footer links reached by Tab').toBe(total);
  for (const r of seen) {
    expect(r.style, `outline style on footer link "${r.text}"`).not.toBe('none');
    expect(r.cr, `focus ring on footer link "${r.text}" vs footer background`).toBeGreaterThanOrEqual(3);
  }
});

// F4-DEV-2: header cart badge (guard). Add to cart shows the count, a reload keeps it, another page shows it,
// and the link's accessible name carries it. core-order.spec.mjs does not look at the badge.
test('F4-DEV-2 cart badge updates after Add to cart, survives reload, shows on another page', async ({ page, request }) => {
  const pricing = await (await request.get('/pricing.json')).json();
  const product = pricing.products.find((p) => p.status === 'available');
  test.skip(!product, 'no available product');
  await page.goto(`/products/${product.slug}/`);
  const badge = page.locator('#cart-count');
  await expect(badge).toBeHidden();
  await page.locator('.add-to-cart').first().click();
  await expect(badge).toBeVisible();
  await expect(badge).toHaveText('1');
  await expect(page.locator('#cart-link')).toHaveAttribute('aria-label', 'Cart, 1 item');
  await page.reload();
  await expect(badge).toHaveText('1');
  await page.goto('/about/');
  await expect(page.locator('#cart-count')).toHaveText('1');
  const box = await page.locator('#cart-count').boundingBox();
  const vw = page.viewportSize().width;
  expect(box.x + box.width, 'badge inside the viewport').toBeLessThanOrEqual(vw);
  expect(box.y, 'badge not above the screen').toBeGreaterThanOrEqual(0);
});
