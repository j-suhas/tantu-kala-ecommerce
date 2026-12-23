// L1-1b: shop pages and the filter island, against the built site and the real 26 products.
// Counts from the data (L1-1a handoff): rakhis 26, jewellery 6, gifts-combos 3, raksha-bandhan 26, one sold-out piece.
// Run: TK_UAT_SLOT=2 npx playwright test e2e/l1-1b-shop.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';

const hydrated = (page) => page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
async function openBar(page) {
  await hydrated(page);
  await page.getByTestId('filter-toggle').click();
  await expect(page.getByTestId('sort')).toBeVisible(); // the sort box shows only once the island runs
}
const visibleCards = (page) => page.locator('[data-shop-grid] [data-slug]:not([hidden])');
const live = (page) => page.getByTestId('live');

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const [path, n] of [['/shop/', 26], ['/shop/rakhis/', 26], ['/shop/jewellery/', 6], ['/shop/gifts-combos/', 3], ['/occasions/raksha-bandhan/', 26]]) {
    test(`L11B-NOJS ${path} lists ${n} pieces`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('[data-shop-grid] [data-slug]')).toHaveCount(n);
      await expect(page.getByTestId('live')).toContainText(`${n} pieces`);
    });
  }

  test('L11B-NOJS chips are real links to landing pages, and the sort box is hidden', async ({ page }) => {
    await page.goto('/shop/');
    await page.getByTestId('filter-toggle').click(); // native <details>
    await expect(page.getByTestId('chip-type-jewellery')).toHaveAttribute('href', '/shop/jewellery/');
    await expect(page.getByTestId('chip-occasion-raksha-bandhan')).toHaveAttribute('href', '/occasions/raksha-bandhan/');
    await expect(page.getByTestId('sort')).toBeHidden();
    await page.getByTestId('chip-type-jewellery').click();
    await expect(page).toHaveURL(/\/shop\/jewellery\/$/);
    await expect(page.locator('[data-shop-grid] [data-slug]')).toHaveCount(6);
  });

  test('L11B-NOJS a type with no pieces has no page', async ({ request }) => {
    for (const t of ['home-decor', 'car-decor', 'office-decor']) {
      expect((await request.get(`/shop/${t}/`)).status(), t).toBe(404);
    }
    expect((await request.get('/occasions/diwali/')).status()).toBe(200); // occasions are always built
  });
});

test.describe('CX-4: the six ways a piece can seem to disappear (real 26 products)', () => {
  test('case 1: several occasions are any-of, not AND', async ({ page }) => {
    await page.goto('/shop/?occasion=raksha-bandhan,diwali');
    await hydrated(page);
    await expect(live(page)).toContainText('26 pieces');
    await expect(visibleCards(page)).toHaveCount(26);
  });

  test('case 2: type plus occasion needs both, and the line says so', async ({ page }) => {
    await page.goto('/shop/');
    await openBar(page);
    await page.getByTestId('chip-type-jewellery').click();
    await page.getByTestId('chip-occasion-raksha-bandhan').click();
    await expect(visibleCards(page)).toHaveCount(6);
    await expect(live(page)).toContainText('6 pieces');
    await expect(live(page)).toContainText('Jewellery');
    await expect(live(page)).toContainText('Raksha Bandhan');
    await expect(page.getByTestId('chip-type-rakhis')).toContainText('26'); // what tapping it would give
  });

  test('case 3: every piece carries a type and an occasion, and a wrong value in a link is dropped', async ({ page }) => {
    await page.goto('/shop/?type=not-a-real-type');
    await hydrated(page);
    await expect(visibleCards(page)).toHaveCount(26);
    const bad = await page.locator('[data-shop-grid] [data-slug]').evaluateAll((els) =>
      els.filter((e) => !e.dataset.types || !e.dataset.occasions).map((e) => e.dataset.slug));
    expect(bad, 'pieces without a type or occasion').toEqual([]);
  });

  test('case 4: pieces for any occasion get their own group (none in the data today)', async ({ page }) => {
    await page.goto('/occasions/raksha-bandhan/');
    await expect(page.locator('[data-any="true"]')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /Also good for/ })).toHaveCount(0);
    await expect(page.locator('main h1')).toHaveText('Raksha Bandhan');
    // the grouping rule itself is proven by the L1-1a unit tests (tests/unit/filters.test.ts)
  });

  test('case 5: the sold-out piece stays, labelled, and is last in every sort', async ({ page }) => {
    await page.goto('/shop/');
    await openBar(page);
    for (const sort of ['featured', 'price-asc', 'price-desc']) {
      await page.getByTestId('sort').selectOption(sort);
      const status = await visibleCards(page).evaluateAll((els) => els.map((e) => e.dataset.status));
      expect(status.length, sort).toBe(26);
      expect(status.at(-1), `last card in ${sort}`).toBe('sold-out');
      expect(status.filter((s) => s === 'sold-out').length).toBe(1);
    }
    await expect(page.locator('[data-status="sold-out"] .sh-avail')).toHaveText('Sold out');
  });

  test('case 6: every non-hidden piece in pricing.json is on /shop/', async ({ page, request }) => {
    const { products } = await (await request.get('/pricing.json')).json();
    await page.goto('/shop/');
    const slugs = await page.locator('[data-shop-grid] [data-slug]').evaluateAll((els) => els.map((e) => e.dataset.slug));
    expect(slugs.length).toBe(products.length);
    for (const p of products) expect(slugs, p.slug).toContain(p.slug);
  });
});

test.describe('the filter island', () => {
  test('chips filter, counts update, the URL changes, Back and Forward restore, the live region speaks', async ({ page }) => {
    await page.goto('/shop/');
    await openBar(page);
    await expect(live(page)).toHaveAttribute('aria-live', 'polite');
    await page.getByTestId('chip-type-jewellery').click();
    await expect(page).toHaveURL(/\/shop\/jewellery\/$/);
    await expect(visibleCards(page)).toHaveCount(6);
    await expect(live(page)).toContainText('6 pieces');
    await expect(page.getByTestId('chip-type-jewellery')).toHaveAttribute('aria-current', 'true');
    await page.goBack();
    await expect(page).toHaveURL(/\/shop\/$/);
    await expect(visibleCards(page)).toHaveCount(26);
    await expect(live(page)).toContainText('26 pieces');
    await page.goForward();
    await expect(visibleCards(page)).toHaveCount(6);
    await page.getByTestId('clear-all').click();
    await expect(visibleCards(page)).toHaveCount(26);
  });

  test('sorting re-orders the real DOM nodes and keeps featured as a way back', async ({ page }) => {
    await page.goto('/shop/');
    await openBar(page);
    await expect(page.getByTestId('sort').locator('option')).toHaveCount(3); // no "Newest": no piece has a date
    await page.getByTestId('sort').selectOption('price-asc');
    await expect(page).toHaveURL(/sort=price-asc/);
    // The address changes a moment before the cards move, so wait for the order instead of reading it once.
    const read = (key) => visibleCards(page).evaluateAll((els, k) => els.map((e) => Number(e.dataset[k])), key);
    const rising = (list) => list.length > 1 && list.every((n, i) => !i || list[i - 1] <= n);
    await expect.poll(async () => rising((await read('payable')).filter((n) => n > 0)), 'cheapest first').toBe(true);
    await expect.poll(async () => rising((await read('featured')).slice(0, -1)), 'not the featured order now').toBe(false);
    await page.goBack();
    await expect.poll(async () => rising((await read('featured')).slice(0, -1)), 'featured order is back').toBe(true);
  });

  test('a dimmed chip explains itself on tap and does not filter', async ({ page }) => {
    await page.goto('/shop/');
    await openBar(page);
    const chip = page.getByTestId('chip-occasion-diwali');
    await expect(chip).toHaveAttribute('aria-disabled', 'true');
    await chip.click({ force: true }); // Playwright treats aria-disabled as "not enabled"; a real finger can tap it
    await expect(page.locator('#fb-why [role="status"]')).toContainText('Nothing for Diwali yet');
    await expect(visibleCards(page)).toHaveCount(26);
    await expect(page).toHaveURL(/\/shop\/$/);
  });

  test('an old link with an impossible mix shows the empty state, and its buttons work', async ({ page }) => {
    await page.goto('/shop/?type=jewellery&occasion=diwali');
    await hydrated(page);
    const empty = page.getByTestId('empty-state');
    await expect(empty).toBeVisible();
    await expect(visibleCards(page)).toHaveCount(0);
    await expect(live(page)).toContainText('0 pieces');
    await expect(empty.getByRole('link', { name: /Remove Jewellery/ })).toHaveCount(0); // would give 0 pieces
    await expect(empty.getByRole('link', { name: 'Clear all: 26 pieces' })).toBeVisible();
    await empty.getByRole('link', { name: 'Remove Diwali: 6 pieces' }).click();
    await expect(visibleCards(page)).toHaveCount(6);
    await expect(empty).toHaveCount(0);
  });

  test('a choice outside the page goes to the right URL (scope)', async ({ page }) => {
    await page.goto('/shop/jewellery/');
    await openBar(page);
    await page.getByTestId('chip-type-rakhis').click();
    await expect(page).toHaveURL(/\/shop\/\?type=jewellery(%2C|,)rakhis/);
    await hydrated(page);
    await expect(visibleCards(page)).toHaveCount(26);
  });

  test('an in-scope choice on a type page stays in place', async ({ page }) => {
    await page.goto('/shop/jewellery/');
    await openBar(page);
    await page.getByTestId('chip-occasion-raksha-bandhan').click();
    await expect(visibleCards(page)).toHaveCount(6);
    await expect(page.locator('main h1')).toHaveCount(1); // (the dev toolbar adds its own headings outside main)
  });

  test('keyboard: chips can be reached and used with Enter', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Tab does not focus links in WebKit');
    await page.goto('/shop/');
    await openBar(page);
    await page.getByTestId('chip-type-gifts-combos').focus();
    await page.keyboard.press('Enter');
    await expect(visibleCards(page)).toHaveCount(3);
  });
});

test.describe('layout', () => {
  for (const path of ['/shop/', '/shop/jewellery/', '/occasions/diwali/']) {
    test(`L11B-LAYOUT ${path}: no sideways scroll at 320, 360, 412, 768; ids unique; heading order; tap targets`, async ({ page }) => {
      const report = {};
      for (const w of [320, 360, 412, 768]) {
        await page.setViewportSize({ width: w, height: 800 });
        await page.goto(path);
        await openBar(page);
        report[w] = await page.evaluate(() => ({
          scrollW: document.documentElement.scrollWidth,
          clientW: document.documentElement.clientWidth,
          minChip: Math.min(...[...document.querySelectorAll('.sh-chip')].map((e) => Math.round(e.getBoundingClientRect().height))),
          summaryH: Math.round(document.querySelector('.sh-filters > summary').getBoundingClientRect().height),
          selectH: Math.round(document.querySelector('#fb-sort').getBoundingClientRect().height),
        }));
        expect(report[w].scrollW, `sideways scroll at ${w}`).toBeLessThanOrEqual(report[w].clientW);
        expect(report[w].minChip, `chip height at ${w}`).toBeGreaterThanOrEqual(44);
      }
      const dom = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
        const levels = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => Number(h.tagName[1]));
        return { dupes: ids.filter((id, i) => ids.indexOf(id) !== i), levels };
      });
      expect(dom.dupes).toEqual([]);
      dom.levels.forEach((l, i) => { if (i) expect(l - dom.levels[i - 1], `heading jump in ${dom.levels}`).toBeLessThanOrEqual(1); });
      console.log(`MEASURE ${path} ${JSON.stringify(report)}`);
    });
  }

  test('L11B-LAYOUT 200% text at 360 px: nothing is cut off', async ({ page }) => {
    // Emulation: the root font size is doubled (32px), the same effect as the browser's text-size setting
    // because every size on these pages is in rem.
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/shop/');
    await page.addStyleTag({ content: 'html { font-size: 32px !important; }' });
    await openBar(page);
    const r = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }));
    console.log(`MEASURE 200% text 360px ${JSON.stringify(r)}`);
    expect(r.scrollW).toBeLessThanOrEqual(r.clientW);
  });
});
