// R1-pages look findings (work/R1-pages/tests/look.md). Each test fails today and passes once the finding is fixed.
// R1P-LOOK-1 and R1P-LOOK-2 are Majors. R1P-LOOK-3 is a Minor included so the lead can promote it cheaply.
import { test, expect } from '@playwright/test';

test('R1P-LOOK-1 (Major) the header "Shop" and the footer "All pieces" links open the shop, not the home page', async ({ page }) => {
  await page.goto('/about/');
  const links = await page.evaluate(() => {
    const pick = (root, label) => [...root.querySelectorAll('a')].filter((a) => a.textContent.trim() === label).map((a) => a.getAttribute('href'));
    return { header: pick(document.querySelector('header'), 'Shop'), footer: pick(document.querySelector('footer'), 'All pieces') };
  });
  expect(links.header, 'header menu has a Shop link').toHaveLength(1);
  expect(links.footer, 'footer has an All pieces link').toHaveLength(1);
  expect(links.header[0], 'header Shop link').toBe('/shop/');
  expect(links.footer[0], 'footer All pieces link').toBe('/shop/');
});

test('R1P-LOOK-1b the menu marks Shop as the current page on /shop/ and not on the home page', async ({ page }) => {
  await page.goto('/shop/');
  await expect(page.locator('header a[aria-current="page"]')).toHaveText('Shop');
  await page.goto('/');
  await expect(page.locator('header a[aria-current="page"]')).toHaveCount(0);
});

test('R1P-LOOK-2 (Major) home collection tiles open their own type page, not the whole shop', async ({ page }) => {
  await page.goto('/');
  // Whichever tiles the catalogue gives (D-139), each one opens the page of its own type.
  const tiles = await page.locator('main a[data-testid^="tile-"]').evaluateAll((links) =>
    links.map((a) => ({ type: a.dataset.testid.slice('tile-'.length), href: a.getAttribute('href') })));
  expect(tiles.length, 'home has collection tiles').toBeGreaterThan(0);
  for (const { type, href } of tiles) {
    expect(href, `${type} tile`).toBe(`/shop/${type}/`);
    expect((await page.request.get(href)).status(), `${type} page`).toBe(200);
  }
});

// Carried (ticket 67): needs two-filter pages that exist without JavaScript.
test.fixme('R1P-LOOK-3 (Minor) with JavaScript off, a chip that adds a second filter still lands on a filtered list', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/shop/jewellery/');
  const href = await page.locator('[data-testid="chip-occasion-raksha-bandhan"]').getAttribute('href');
  await page.goto(href);
  const shown = await page.locator('[data-testid="product-card"]:not([hidden])').count();
  expect(shown, `${href} shows every piece instead of the 6 jewellery pieces`).toBe(6);
  await ctx.close();
});
