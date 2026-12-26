// L1-2: the product page in the new design. Runs at 360 and 412 px wide on whichever project is chosen.
// Run: TK_UAT_SLOT=1 npx playwright test e2e/l1-2-product.spec.mjs --project=android-small
// Products used are real catalog entries, picked by what they are, never by name; the three-image case has
// no catalog data yet and is proven with a throwaway data edit (see handoff).
import { test, expect } from '@playwright/test';
import taxonomy from '../src/config/taxonomy.mjs';
import { ON_SALE, PLAIN, SOLD } from './shop.mjs';

const available = PLAIN.find((p) => !(p.pieces > 1));
const soldOut = SOLD[0];
const combo = ON_SALE.find((p) => p.pieces > 1);
const needs = (piece, what) => test.skip(!piece, `no ${what} in the product file today`);
/** The page's chips: one for each type and occasion tag, in tag order. */
const chipLinks = (p) => p.tags.flatMap((tag) => {
  const [kind, slug] = tag.split(':');
  if (kind === 'type' && taxonomy.types.some((t) => t.slug === slug)) return [`/shop/${slug}/`];
  if (kind === 'occasion' && taxonomy.occasions.some((o) => o.slug === slug)) return [`/occasions/${slug}/`];
  return [];
});

for (const width of [360, 412]) {
  test.describe(`${width} px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
    });

    test('renders with JavaScript off; one image shows no hint', async ({ browser, baseURL }) => {
      needs(available, 'single piece on sale without a stock limit');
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
      await expect(page.locator('#add-btn')).toBeDisabled();
      const help = page.locator('.buy noscript p'); // asked for by itself: Playwright leaves noscript out of the text around it
      await expect(help).toBeVisible();
      await expect(help).toHaveText('Adding to the cart needs JavaScript. Message us on WhatsApp to order.');
      await expect(page.getByText('You see the final total before you place the order.')).toBeVisible();
      await expect(page.locator('#qty-dec')).toBeHidden(); // plus and minus appear only with JavaScript
      await ctx.close();
    });

    test('Add to cart is off until its script is there, and nothing moves when it comes on', async ({ page }) => {
      needs(available, 'single piece on sale without a stock limit');
      let go;
      const wait = new Promise((r) => (go = r));
      await page.route('**/_astro/*.js', async (route) => { await wait; await route.continue(); });
      await page.goto(`/products/${available.slug}/`, { waitUntil: 'commit' });
      const add = page.locator('#add-btn');
      await expect(add).toBeDisabled();
      expect(await add.evaluate((b) => getComputedStyle(b).borderStyle)).toBe('dashed');
      const before = await add.evaluate((b) => b.offsetHeight);
      go();
      await expect(add).toBeEnabled();
      expect(await add.evaluate((b) => b.offsetHeight)).toBe(before);
      await add.click();
      await expect(page.locator('#cart-count')).toHaveText('1');
    });

    test('sold-out product: notify link, no Add to cart', async ({ page }) => {
      needs(soldOut, 'sold-out piece');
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
      needs(combo, 'set on sale');
      await page.goto(`/products/${combo.slug}/`);
      await expect(page.getByTestId('combo')).toContainText(`${combo.pieces} pieces`);
      const hrefs = await page.getByTestId('chips').locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      expect(hrefs).toEqual(chipLinks(combo));
    });

    test('Add to cart puts the right line in the cart; stepper works', async ({ page }) => {
      needs(available, 'single piece on sale without a stock limit');
      await page.goto(`/products/${available.slug}/`);
      await page.locator('#qty-inc').click();
      await page.locator('#qty-inc').click();
      await expect(page.locator('#qty')).toHaveValue('3');
      await page.locator('#add-btn').click();
      // Names and prices are not kept: the cart reads them from the product data.
      await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v2') || '[]'))).toEqual([{ slug: available.slug, qty: 3 }]);
    });

    test('no sideways scroll; every tap target at least 44 px; four related products', async ({ page }) => {
      for (const p of [available, soldOut, combo].filter(Boolean)) {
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
        const others = ON_SALE.filter((x) => x.slug !== p.slug).length;
        await expect(page.getByTestId('related').getByTestId('product-card')).toHaveCount(Math.min(4, others));
      }
    });
  });
}
