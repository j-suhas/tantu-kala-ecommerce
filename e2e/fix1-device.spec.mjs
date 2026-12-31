// FIX-1 device tester: no page is wider than a 320 px screen at 200% text. The tests of the old cart that stood here
// are listed in work/L3-3/old-tests.md.
import { test, expect } from '@playwright/test';

const PRODUCT = '/products/flower-rakhi-red-mustard/';

// At 200% text on a 320 px phone no page may be wider than the screen (it was the footer link; fixed in CART-R).
for (const url of ['/', PRODUCT, '/cart/']) {
  test(`DEV-3 200% text at 320px: ${url} does not scroll sideways (header)`, async ({ page }) => {
    // All pages pass since the footer link wraps (CART-R device pass found the footer, not the header, was the cause).
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: 'html{font-size:200%}' });
    const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    expect(o.sw).toBeLessThanOrEqual(o.cw + 1);
  });
}
