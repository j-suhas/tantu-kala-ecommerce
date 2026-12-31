// L8-1: home, about, contact and 404.
// Run: TK_UAT_SLOT=3 npx playwright test e2e/l8-1-pages.spec.mjs --project=android-small
// JavaScript is off for every check, so these pages must work without script.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { taxonomy } from '../src/config/taxonomy.mjs';

const CATALOG = JSON.parse(readFileSync('src/data/products.json', 'utf8')).filter((p) => p.status !== 'hidden');
/** D-139: a type has a tile when a shown piece of it has a photo; gifts also needs a piece with `includes`. */
const hasTile = (type) =>
  CATALOG.some((p) => p.image && p.tags?.includes(`type:${type}`)) &&
  (type !== 'gifts-combos' || CATALOG.some((p) => p.includes?.length > 0));

test.use({ javaScriptEnabled: false });

const PAGES = [
  { name: 'home', path: '/' },
  { name: 'about', path: '/about/' },
  { name: 'contact', path: '/contact/' },
  { name: '404', path: '/__no-such-page__/', status: 404 },
];
// /shop/ is created by L1-1b; until that merges the link may 404. Remove this line then.
const PENDING = new Set(['/shop/']);

for (const p of PAGES) {
  test.describe(p.name, () => {
    test.beforeEach(async ({ page }) => {
      const res = await page.goto(p.path);
      expect(res.status()).toBe(p.status ?? 200);
    });

    test('one h1, no horizontal scroll', async ({ page }) => {
      await expect(page.locator('h1')).toHaveCount(1);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, 'horizontal overflow in px').toBeLessThanOrEqual(0);
    });

    test('tap targets in main are at least 44 px', async ({ page }) => {
      const small = await page.evaluate(() =>
        [...document.querySelectorAll('main a, main button')]
          .filter((e) => !e.hidden && e.getClientRects().length)
          .map((e) => { const r = e.getBoundingClientRect(); return { t: (e.textContent || '').trim().slice(0, 30), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 }; })
          .filter((r) => r.w < 43.5 || r.h < 43.5));
      expect(small).toEqual([]);
    });

    test('internal links resolve', async ({ page, request }) => {
      const hrefs = await page.evaluate(() =>
        [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')))].filter((h) => h.startsWith('/') && !h.startsWith('//')));
      for (const h of hrefs) {
        const path = h.split('#')[0].split('?')[0];
        if (PENDING.has(path)) continue;
        const res = await request.get(path);
        expect(res.status(), `link ${h}`).toBeLessThan(400);
      }
    });
  });
}

test('home: tiles only show real photos, hero has one button, images have alt', async ({ page }) => {
  await page.goto('/');
  for (const { slug } of taxonomy.types) await expect(page.getByTestId(`tile-${slug}`), slug).toHaveCount(hasTile(slug) ? 1 : 0);
  // "Real photos": every tile's picture is a file the site serves.
  for (const src of await page.locator('[data-testid^="tile-"] img').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('src')))) {
    expect((await page.request.get(src)).status(), src).toBe(200);
  }
  await expect(page.getByTestId('hero-shop')).toBeVisible();
  // Product-card photos are decorative on purpose (the name in the same link says the same thing, L1-2), so they keep alt="".
  const noAlt = await page.locator('main img').evaluateAll((imgs) => imgs.filter((i) => !i.closest('.sh-card') && !i.getAttribute('alt')).length);
  expect(noAlt).toBe(0);
});

test('page head keeps title, description, canonical and Open Graph', async ({ page }) => {
  for (const p of PAGES.filter((x) => !x.status)) {
    await page.goto(p.path);
    expect((await page.title()).length, `${p.name} title`).toBeGreaterThan(3);
    for (const sel of ['meta[name="description"]', 'link[rel="canonical"]', 'meta[property="og:title"]']) {
      await expect(page.locator(sel), `${p.name} ${sel}`).toHaveCount(1);
    }
  }
});

test('home keeps its Organization JSON-LD', async ({ page }) => {
  await page.goto('/');
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.join(' ')).toContain('"Organization"');
});
