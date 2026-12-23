// L8-2: policy pages with JavaScript off: order of headings, 320 px, 200% text, tap height.
// Kept in work/L8-2 because tk-frontend may not write to e2e/; the lead moves it there.
import { test, expect } from '@playwright/test';

test.use({ javaScriptEnabled: false });

const PAGES = [
  { path: '/shipping-returns/', h1: 'Shipping and returns' },
  { path: '/privacy/', h1: 'Privacy' },
  { path: '/terms/', h1: 'Terms' },
];
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const p of PAGES) {
  test.describe(p.path, () => {
    test('readable without script, headings in order, current page marked', async ({ page }) => {
      const res = await page.goto(p.path);
      expect(res.status()).toBe(200);
      await expect(page.locator('h1')).toHaveText([p.h1]);
      const levels = await page.locator('main :is(h1,h2,h3,h4)').evaluateAll((els) => els.map((e) => Number(e.tagName[1])));
      expect(levels[0]).toBe(1);
      levels.reduce((prev, l) => { expect(l - prev).toBeLessThanOrEqual(1); return l; });
      await expect(page.locator('main details, main script')).toHaveCount(0);
      await expect(page.getByTestId('policy-nav').locator('[aria-current="page"]')).toHaveText(p.h1);
      await expect(page.getByTestId('seller-details')).toBeVisible();
    });

    for (const width of [320, 360]) {
      test(`no sideways scroll at ${width} px, also at 200% text`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(p.path);
        expect(await overflow(page)).toBeLessThanOrEqual(0);
        await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); // addStyleTag never returns with scripts off
        expect(await page.locator('h1').evaluate((e) => parseFloat(getComputedStyle(e).fontSize)), 'text did grow').toBeGreaterThanOrEqual(60);
        expect(await overflow(page)).toBeLessThanOrEqual(0);
      });
    }

    test('links in main and footer are at least 44 px tall', async ({ page }) => {
      await page.goto(p.path);
      const small = await page.locator('main a, footer a').evaluateAll((els) =>
        els.map((e) => ({ t: e.textContent.trim(), h: e.getBoundingClientRect().height })).filter((r) => r.h < 43.5));
      expect(small).toEqual([]);
    });

    test('screenshot', async ({ page }, info) => {
      await page.goto(p.path);
      await page.screenshot({ path: `work/L8-2/shots/${p.path.replaceAll('/', '')}-${info.project.name}.png`, fullPage: true });
    });
  });
}

test('contact shows the seller details without script', async ({ page }) => {
  await page.goto('/contact/');
  await expect(page.getByTestId('seller-details')).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
