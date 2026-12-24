// L1-1b: shop pages and the filter island, against the built site and whatever is in the product file.
// Every count, type and occasion is worked out here from the file's tags, apart from the site's own filter
// code, so adding, hiding, selling out or re-tagging a piece does not turn this red.
// Run: TK_UAT_SLOT=2 npx playwright test e2e/l1-1b-shop.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';
import taxonomy from '../src/config/taxonomy.mjs';
import { LISTED, ON_SALE, SOLD } from './shop.mjs';

const ALL = LISTED.length;
const isA = (p, type) => p.tags.includes(`type:${type}`);
const anyTime = (p) => p.tags.includes('occasion:any');
const tagged = (p, occasion) => p.tags.includes(`occasion:${occasion}`);
const isFor = (p, occasion) => anyTime(p) || tagged(p, occasion);
const count = (test_) => LISTED.filter(test_).length;
const nType = (t) => count((p) => isA(p, t.slug));
const nOcc = (o) => count((p) => isFor(p, o.slug));
const nBoth = (t, o) => count((p) => isA(p, t.slug) && isFor(p, o.slug));
const plural = (n) => `${n} ${n === 1 ? 'piece' : 'pieces'}`;

const USED = taxonomy.types.filter((t) => nType(t) > 0);
const UNUSED = taxonomy.types.filter((t) => nType(t) === 0);
/** The type with the fewest pieces, so filtering to it shows the most. */
const NARROW = [...USED].sort((a, b) => nType(a) - nType(b))[0];
/** The occasion with the most pieces, and one with none (if there is one). */
const BUSY = [...taxonomy.occasions].sort((a, b) => nOcc(b) - nOcc(a))[0];
const QUIET = taxonomy.occasions.find((o) => nOcc(o) === 0);

const needFilterable = () =>
  test.skip(!NARROW || nType(NARROW) === ALL, 'every piece has the same type, so a type chip cannot change the list');

const hydrated = (page) => page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
async function openBar(page) {
  await hydrated(page);
  await page.getByTestId('filter-toggle').click();
  await expect(page.getByTestId('sort')).toBeVisible(); // the sort box shows only once the island runs
}
const visibleCards = (page) => page.locator('[data-shop-grid] [data-slug]:not([hidden])');
const live = (page) => page.getByTestId('live');
/** The list shows `n` cards and the line above it says the same. */
async function expectShown(page, n) {
  await expect(visibleCards(page)).toHaveCount(n);
  await expect(live(page)).toContainText(`Showing ${plural(n)}`);
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  const pages = [
    ['/shop/', ALL],
    ...USED.map((t) => [`/shop/${t.slug}/`, nType(t)]),
    ...taxonomy.occasions.filter((o) => nOcc(o) > 0).map((o) => [`/occasions/${o.slug}/`, nOcc(o)]),
  ];
  for (const [path, n] of pages) {
    test(`L11B-NOJS ${path} lists every piece that belongs there`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('[data-shop-grid] [data-slug]')).toHaveCount(n);
      await expect(page.getByTestId('live')).toContainText(`Showing ${plural(n)}`);
    });
  }

  test('L11B-NOJS chips are real links to landing pages, and the sort box is hidden', async ({ page }) => {
    await page.goto('/shop/');
    await page.getByTestId('filter-toggle').click(); // native <details>
    await expect(page.getByTestId(`chip-type-${NARROW.slug}`)).toHaveAttribute('href', `/shop/${NARROW.slug}/`);
    await expect(page.getByTestId(`chip-occasion-${BUSY.slug}`)).toHaveAttribute('href', `/occasions/${BUSY.slug}/`);
    await expect(page.getByTestId('sort')).toBeHidden();
    await page.getByTestId(`chip-type-${NARROW.slug}`).click();
    await expect(page).toHaveURL(new RegExp(`/shop/${NARROW.slug}/$`));
    await expect(page.locator('[data-shop-grid] [data-slug]')).toHaveCount(nType(NARROW));
  });

  test('L11B-NOJS a type with no pieces has no page', async ({ request }) => {
    for (const t of UNUSED) expect((await request.get(`/shop/${t.slug}/`)).status(), t.slug).toBe(404);
    // occasions are always built, with or without pieces
    for (const o of taxonomy.occasions) expect((await request.get(`/occasions/${o.slug}/`)).status(), o.slug).toBe(200);
  });
});

test.describe('CX-4: the six ways a piece can seem to disappear', () => {
  test('case 1: several occasions are any-of, not AND', async ({ page }) => {
    // The busiest and the emptiest occasion: an AND would show only what carries both.
    const other = [...taxonomy.occasions].filter((o) => o !== BUSY).sort((a, b) => nOcc(a) - nOcc(b))[0];
    await page.goto(`/shop/?occasion=${BUSY.slug},${other.slug}`);
    await hydrated(page);
    await expectShown(page, count((p) => isFor(p, BUSY.slug) || isFor(p, other.slug)));
  });

  test('case 2: type plus occasion needs both, and the line says so', async ({ page }) => {
    const t = NARROW;
    const o = taxonomy.occasions.find((x) => nBoth(t, x) > 0);
    test.skip(!o, `no ${t.label} piece has an occasion`);
    await page.goto('/shop/');
    await openBar(page);
    await page.getByTestId(`chip-type-${t.slug}`).click();
    await page.getByTestId(`chip-occasion-${o.slug}`).click();
    await expectShown(page, nBoth(t, o));
    await expect(live(page)).toContainText(t.label);
    await expect(live(page)).toContainText(o.label);
    // every type chip shows what tapping it would give with this occasion
    for (const x of USED) await expect(page.getByTestId(`chip-type-${x.slug}`).locator('.n')).toHaveText(String(nBoth(x, o)));
  });

  test('case 3: every piece carries a type, and a wrong value in a link is dropped', async ({ page }) => {
    await page.goto('/shop/?type=not-a-real-type');
    await hydrated(page);
    await expect(visibleCards(page)).toHaveCount(ALL);
    const bad = await page.locator('[data-shop-grid] [data-slug]').evaluateAll((els) =>
      els.filter((e) => !e.dataset.types).map((e) => e.dataset.slug));
    expect(bad, 'pieces without a type').toEqual([]);
  });

  test('case 4: pieces for any occasion are shown, the untagged ones in their own group', async ({ page }) => {
    const also = count((p) => anyTime(p) && !tagged(p, BUSY.slug));
    await page.goto(`/occasions/${BUSY.slug}/`);
    await expect(page.locator('[data-any="true"]')).toHaveCount(count(anyTime));
    await expect(page.getByRole('heading', { name: `Also good for ${BUSY.label}` })).toHaveCount(also ? 1 : 0);
    await expect(page.locator('section[aria-labelledby="sh-also-h"] [data-slug]')).toHaveCount(also);
    await expect(page.locator('main h1')).toHaveText(BUSY.label);
    // the grouping rule itself is proven by the L1-1a unit tests (tests/unit/filters.test.ts)
  });

  test('case 5: a sold-out piece stays, labelled, and is last in every sort', async ({ page }) => {
    test.skip(SOLD.length === 0, 'no sold-out piece in the product file today');
    await page.goto('/shop/');
    await openBar(page);
    for (const sort of ['featured', 'price-asc', 'price-desc']) {
      await page.getByTestId('sort').selectOption(sort);
      const status = await visibleCards(page).evaluateAll((els) => els.map((e) => e.dataset.status));
      expect(status.length, sort).toBe(ALL);
      expect(status.slice(-SOLD.length), `last cards in ${sort}`).toEqual(SOLD.map(() => 'sold-out'));
      expect(status.filter((s) => s === 'sold-out').length, sort).toBe(SOLD.length);
    }
    await expect(page.locator('[data-status="sold-out"] .sh-avail')).toHaveText(SOLD.map(() => 'Sold out'));
  });

  test('case 6: every non-hidden piece in pricing.json is on /shop/', async ({ page, request }) => {
    const { products } = await (await request.get('/pricing.json')).json();
    await page.goto('/shop/');
    const slugs = await page.locator('[data-shop-grid] [data-slug]').evaluateAll((els) => els.map((e) => e.dataset.slug));
    expect(slugs.length).toBe(products.length);
    expect(products.length).toBe(ALL);
    for (const p of products) expect(slugs, p.slug).toContain(p.slug);
  });
});

test.describe('the filter island', () => {
  test('chips filter, counts update, the URL changes, Back and Forward restore, the live region speaks', async ({ page }) => {
    needFilterable();
    const chip = page.getByTestId(`chip-type-${NARROW.slug}`);
    await page.goto('/shop/');
    await openBar(page);
    await expect(live(page)).toHaveAttribute('aria-live', 'polite');
    await chip.click();
    await expect(page).toHaveURL(new RegExp(`/shop/${NARROW.slug}/$`));
    await expectShown(page, nType(NARROW));
    await expect(chip).toHaveAttribute('aria-current', 'true');
    await page.goBack();
    await expect(page).toHaveURL(/\/shop\/$/);
    await expectShown(page, ALL);
    await page.goForward();
    await expect(visibleCards(page)).toHaveCount(nType(NARROW));
    await page.getByTestId('clear-all').click();
    await expect(visibleCards(page)).toHaveCount(ALL);
  });

  test('sorting re-orders the real DOM nodes and keeps featured as a way back', async ({ page }) => {
    await page.goto('/shop/');
    await openBar(page);
    // "Newest" is offered only when a piece has a date
    await expect(page.getByTestId('sort').locator('option')).toHaveCount(LISTED.some((p) => p.addedOn) ? 4 : 3);
    // Cards on sale, in the order they stand. Featured is the order of the file; a sort that ties keeps it.
    const order = () => visibleCards(page).evaluateAll((els) =>
      els.filter((e) => e.dataset.status !== 'sold-out').map((e) => e.dataset.slug));
    const featured = ON_SALE.map((p) => p.slug);
    const cheapestFirst = [...ON_SALE].sort((a, b) => a.unit - b.unit).map((p) => p.slug);
    await page.getByTestId('sort').selectOption('price-asc');
    await expect(page).toHaveURL(/sort=price-asc/);
    // The address changes a moment before the cards move, so wait for the order instead of reading it once.
    await expect.poll(order, 'cheapest first').toEqual(cheapestFirst);
    await page.goBack();
    await expect.poll(order, 'featured order is back').toEqual(featured);
  });

  test('a dimmed chip explains itself on tap and does not filter', async ({ page }) => {
    test.skip(!QUIET, 'every occasion has pieces, so no chip is dimmed on the whole shop');
    await page.goto('/shop/');
    await openBar(page);
    const chip = page.getByTestId(`chip-occasion-${QUIET.slug}`);
    await expect(chip).toHaveAttribute('aria-disabled', 'true');
    await chip.click({ force: true }); // Playwright treats aria-disabled as "not enabled"; a real finger can tap it
    await expect(page.locator('#fb-why [role="status"]')).toContainText(`Nothing for ${QUIET.label} yet`);
    await expect(visibleCards(page)).toHaveCount(ALL);
    await expect(page).toHaveURL(/\/shop\/$/);
  });

  test('an old link with an impossible mix shows the empty state, and its buttons work', async ({ page }) => {
    // A type and an occasion that no piece has together; an occasion with no pieces at all first.
    const mixes = [...(QUIET ? [[NARROW, QUIET]] : []), ...USED.flatMap((t) => taxonomy.occasions.map((o) => [t, o]))];
    const mix = mixes.find(([t, o]) => nBoth(t, o) === 0);
    test.skip(!mix, 'every type has a piece for every occasion');
    const [t, o] = mix;
    await page.goto(`/shop/?type=${t.slug}&occasion=${o.slug}`);
    await hydrated(page);
    const empty = page.getByTestId('empty-state');
    await expect(empty).toBeVisible();
    await expectShown(page, 0);
    // "Remove <type>" is offered only when it would show something
    const removeType = empty.getByRole('link', { name: `Remove ${t.label}: ${plural(nOcc(o))}`, exact: true });
    await expect(removeType).toHaveCount(nOcc(o) > 0 ? 1 : 0);
    if (nOcc(o) === 0) await expect(empty.getByRole('link', { name: `Remove ${t.label}` })).toHaveCount(0);
    await expect(empty.getByRole('link', { name: `Clear all: ${plural(ALL)}`, exact: true })).toBeVisible();
    await empty.getByRole('link', { name: `Remove ${o.label}: ${plural(nType(t))}`, exact: true }).click();
    await expect(visibleCards(page)).toHaveCount(nType(t));
    await expect(empty).toHaveCount(0);
  });

  test('a choice outside the page goes to the right URL (scope)', async ({ page }) => {
    // Start on one type's page and add a type that has a piece this page does not hold.
    const pair = USED.flatMap((a) => USED.map((b) => [a, b])).find(([a, b]) => count((p) => isA(p, b.slug) && !isA(p, a.slug)) > 0);
    test.skip(!pair, 'no two types with different pieces');
    const [a, b] = pair;
    await page.goto(`/shop/${a.slug}/`);
    await openBar(page);
    await page.getByTestId(`chip-type-${b.slug}`).click();
    await expect(page).toHaveURL(new RegExp(`/shop/\\?type=(${a.slug}(%2C|,)${b.slug}|${b.slug}(%2C|,)${a.slug})`));
    await hydrated(page);
    await expect(visibleCards(page)).toHaveCount(count((p) => isA(p, a.slug) || isA(p, b.slug)));
  });

  test('an in-scope choice on a type page stays in place', async ({ page }) => {
    const o = taxonomy.occasions.find((x) => nBoth(NARROW, x) > 0);
    test.skip(!o, `no ${NARROW.label} piece has an occasion`);
    await page.goto(`/shop/${NARROW.slug}/`);
    await openBar(page);
    await page.getByTestId(`chip-occasion-${o.slug}`).click();
    await expect(visibleCards(page)).toHaveCount(nBoth(NARROW, o));
    await expect(page.locator('main h1')).toHaveCount(1); // (the dev toolbar adds its own headings outside main)
  });

  test('keyboard: chips can be reached and used with Enter', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Tab does not focus links in WebKit');
    await page.goto('/shop/');
    await openBar(page);
    await page.getByTestId(`chip-type-${NARROW.slug}`).focus();
    await page.keyboard.press('Enter');
    await expect(visibleCards(page)).toHaveCount(nType(NARROW));
  });
});

test.describe('layout', () => {
  for (const path of ['/shop/', `/shop/${NARROW.slug}/`, `/occasions/${(QUIET ?? BUSY).slug}/`]) {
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
