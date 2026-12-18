// L1-2: the product page in the new design. Runs at 360 and 412 px wide on whichever project is chosen.
// Lives in work/L1-2/ because the guard hook blocks tk-frontend from writing in e2e/. The lead moves it
// to e2e/l1-2-product.spec.mjs (then change the catalog path below to ../src/data/products.json).
// Run from work/L1-2/pw.config.mjs:
//   TK_UAT_SLOT=1 npx playwright test -c work/L1-2/pw.config.mjs --project=android-small
// Products used are real catalog entries; the three-image case has no catalog data yet and is
// proven with a throwaway data edit (see handoff).
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const catalog = JSON.parse(readFileSync(new URL('../../src/data/products.json', import.meta.url), 'utf8'));
const available = catalog.find((p) => p.status === 'available' && p.price > 0 && !p.pieces);
// The catalog entry for the sold-out product has price null, which the loader turns into sold out.
const soldOut = catalog.find((p) => !(p.price > 0));
const combo = catalog.find((p) => p.pieces > 1 && p.price > 0);

for (const width of [360, 412]) {
  test.describe(`${width} px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
    });

    test('renders with JavaScript off; one image shows no hint', async ({ browser, baseURL }) => {
      const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width, height: 800 } });
      const page = await ctx.newPage();
      await page.goto(`${baseURL}/products/${available.slug}/`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(available.name);
      const gallery = page.getByTestId('gallery');
      const n = 1 + (available.images?.length ?? 0);
      await expect(gallery.locator('li[id^="p"]')).toHaveCount(n);
      if (n === 1) {
        await expect(gallery.locator('.thumbs')).toHaveCount(0);
        await expect(gallery.locator('[tabindex]')).toHaveCount(0);
        await expect(gallery).not.toContainText(/photo \d+ of/i);
        await expect(gallery).not.toContainText(/swipe/i);
      }
      await expect(page.locator('#add-btn')).toBeVisible();
      await expect(page.getByText('You see the final total before you place the order.')).toBeVisible();
      await expect(page.locator('#qty-dec')).toBeHidden(); // plus and minus appear only with JavaScript
      await ctx.close();
    });

    test('sold-out product: notify link, no Add to cart', async ({ page }) => {
      await page.goto(`/products/${soldOut.slug}/`);
      await expect(page.getByTestId('sold-out')).toBeVisible();
      const notify = page.getByTestId('notify-me');
      await expect(notify).toBeVisible();
      const href = await notify.getAttribute('href');
      expect(href).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
      expect(decodeURIComponent(href)).toContain(soldOut.name);
      await expect(page.getByTestId('product-page').locator('.add-to-cart')).toHaveCount(0);
      await expect(page.locator('#add-btn')).toHaveCount(0);
    });

    test('combo shows its size; chips link to type and occasion pages', async ({ page }) => {
      await page.goto(`/products/${combo.slug}/`);
      await expect(page.getByTestId('combo')).toContainText(`${combo.pieces} pieces`);
      const hrefs = await page.getByTestId('chips').locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      expect(hrefs).toContain('/shop/rakhis/');
      expect(hrefs).toContain('/occasions/raksha-bandhan/');
    });

    test('Add to cart puts the right line in the cart; stepper works', async ({ page }) => {
      await page.goto(`/products/${available.slug}/`);
      await page.locator('#qty-inc').click();
      await page.locator('#qty-inc').click();
      await expect(page.locator('#qty')).toHaveValue('3');
      await page.locator('#add-btn').click();
      const lines = await page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v1') || '[]'));
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatchObject({ slug: available.slug, name: available.name, qty: 3 });
      expect(lines[0].price).toBeGreaterThan(0);
    });

    test('no sideways scroll; every tap target at least 44 px; four related products', async ({ page }) => {
      for (const p of [available, soldOut, combo]) {
        await page.goto(`/products/${p.slug}/`);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(wide, `${p.slug} overflows by ${wide}px`).toBeLessThanOrEqual(0);
        const small = await page.evaluate(() => {
          const out = [];
          for (const el of document.querySelectorAll('a[href], button, input, summary, [tabindex="0"]')) {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            if (cs.visibility === 'hidden' || cs.display === 'none' || r.width < 2 || r.height < 2) continue;
            if (el.classList.contains('skip-link')) continue;
            if (r.width < 43.5 || r.height < 43.5) out.push(`${el.tagName} ${el.textContent.trim().slice(0, 20)} ${Math.round(r.width)}x${Math.round(r.height)}`);
          }
          return out;
        });
        expect(small, `${p.slug} small targets`).toEqual([]);
        await expect(page.getByTestId('related').locator('article')).toHaveCount(4);
      }
    });
  });
}
