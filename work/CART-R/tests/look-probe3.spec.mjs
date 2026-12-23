// CART-R look tester: the sticky pay bar when it is really showing, and the pay screen at 768.
import { test, expect } from '@playwright/test';
import { FAKE } from '../../../playwright.config.mjs';

test('sticky bar visible over the form (360)', async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.setViewportSize({ width: 360, height: 640 });
  const pricing = await (await request.get('/pricing.json')).json();
  const av = pricing.products.filter((x) => x.status === 'available');
  const items = [0, 1, 2].map((i) => ({ slug: av[i].slug, name: av[i].name, price: av[i].discountPercent > 0 ? Math.ceil(av[i].price * (1 - av[i].discountPercent / 100)) : av[i].price, qty: 1 }));
  await page.addInitScript((v) => { if (!sessionStorage.getItem('s')) { localStorage.setItem('tk_cart_v1', JSON.stringify(v)); sessionStorage.setItem('s', '1'); } }, items);
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  for (const y of [900, 1200]) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(600);
    const bar = await page.locator('#sticky-pay').boundingBox();
    console.log('PROBE-BAR ' + JSON.stringify({ y, bar }));
    await page.screenshot({ path: `work/CART-R/tests/shots/look-sticky-on-${y}.png` });
  }
  // focus a field that sits under the bar and see where it ends up
  await page.locator('input[name="pincode"]').focus();
  await page.waitForTimeout(400);
  const f = await page.locator('input[name="pincode"]').boundingBox();
  const b = await page.locator('#sticky-pay').boundingBox();
  console.log('PROBE-BAR-FOCUS ' + JSON.stringify({ field: f, bar: b }));
});
