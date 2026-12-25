// CART-R device tester: the footer at 200% text. The layout of the cart and pay screens is in l3-1-look and l3-3-look.
// Run: TK_UAT_SLOT=5 npx playwright test e2e/cart-r-device-layout.spec.mjs --project=android
import { test, expect } from '@playwright/test';

// CART-R-DEV-1 (Minor, shared footer, not the cart): at 200% text the footer is wider than the screen on every page,
// so the page scrolls sideways (320 px: the contact e-mail link is 332 px wide in a 288 px column; 412 px: 550 px page).
// fix1-device DEV-3 hides this: its `/` and product cases are marked test.fail(), so they "pass" while failing.
// Kept as test.fail() so it goes red the day the footer is fixed, which is the cue to delete the annotation.
for (const w of [320, 412]) {
  test(`CART-R-DEV-1 footer at 200% text, ${w}px: page does not scroll sideways`, async ({ page }, info) => {
    test.skip(info.project.name !== 'android', 'one Chromium project');
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/cart/');
    await page.addStyleTag({ content: 'html{font-size:200% !important}' });
    const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    expect(o.sw).toBeLessThanOrEqual(o.cw + 1);
  });
}
