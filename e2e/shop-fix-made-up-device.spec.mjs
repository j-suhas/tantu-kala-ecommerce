// SHOP-FIX round 2: faults that need pieces the shop does not have today (a stock of 3, choices, four photos, a piece
// for any occasion, a running festival). Built once with made-up pieces by l2-1-build.mjs. "-device" in the name lets
// the file run on android-small, iphone and desktop. Numbers A2 to A11: work/QA-SCREENS/tests/a.md.
import { test, expect } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createStaticServer } from '../scripts/uat/static-server.mjs';
import { LISTED } from './shop.mjs';

const photo = (i) => LISTED[i % LISTED.length].image;
const piece = (slug, price, tags, more = {}) => ({
  slug, name: `Made-up ${slug}`, price, image: photo(0), shortDescription: 'Made-up.', description: 'Made-up.', status: 'made_to_order', tags, ...more,
});
const NAVRATRI = ['type:jewellery', 'occasion:navratri'];
const products = [
  piece('three', 300, NAVRATRI, { status: 'available', stock: 3 }),
  piece('plain', 700, NAVRATRI, { addedOn: '2026-12-01' }),
  piece('photos', 500, NAVRATRI, { images: [photo(1), photo(2), photo(3)] }),
  piece('any-cheap', 100, ['type:jewellery', 'occasion:any'], { addedOn: '2026-12-02' }),
  piece('any-middle', 400, ['type:jewellery', 'occasion:any']),
  piece('gone', 200, ['type:rakhis', 'occasion:diwali'], { status: 'sold_out' }),
  piece('letters', 600, ['type:rakhis', 'occasion:diwali'], { status: 'available', stock: 3, personalisation: [{ id: 'colour', label: 'Colour', type: 'choice', options: ['Red', 'Blue'] }] }),
];
const campaigns = [
  { id: 'd', name: 'd', occasionTag: 'occasion:diwali', startISO: '2026-01-01T00:00+05:30', cutoffISO: '2099-10-20T23:59+05:30', endISO: '2099-10-29T23:59+05:30', bannerText: 'Made-up line' },
];

let site, server, dir;
test.beforeAll(async () => {
  test.setTimeout(240_000);
  dir = resolve('node_modules/.shop-fix-fixture', `${process.env.TK_UAT_SLOT ?? 0}-${process.env.TEST_PARALLEL_INDEX ?? 0}-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}.json`, JSON.stringify({ campaigns, products }));
  const run = spawnSync(process.execPath, ['e2e/l2-1-build.mjs', dir, `${dir}.json`], { encoding: 'utf8' });
  expect(run.status, `${run.stdout}\n${run.stderr}`).toBe(0);
  server = createStaticServer(dir);
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  site = `http://127.0.0.1:${server.address().port}`;
});
test.afterAll(() => {
  server?.closeAllConnections();
  server?.close();
  rmSync(dir, { recursive: true, force: true });
  rmSync(`${dir}.json`, { force: true });
});

const ready = (page) => page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
const add = (page) => page.locator('#add-btn');
const toast = (page) => page.locator('#toast');
const number = (page) => page.locator('#cart-count');
async function openPiece(page, slug) {
  await page.goto(`${site}/products/${slug}/`);
  await expect(add(page)).toBeEnabled();
}
const shown = (page) => page.evaluate(() => [...document.querySelectorAll('[data-shop-grid] [data-slug]')].filter((e) => e.offsetParent).map((e) => e.dataset.slug));

test('A3: one list by price, also with pieces for any occasion', async ({ page }) => {
  const at = (sort) => `${site}/shop/?type=jewellery&occasion=navratri${sort}`;
  await page.goto(at('&sort=price-asc'));
  await expect.poll(() => shown(page)).toEqual(['any-cheap', 'three', 'any-middle', 'photos', 'plain']);
  await page.goto(at('&sort=price-desc'));
  await expect.poll(() => shown(page)).toEqual(['plain', 'photos', 'any-middle', 'three', 'any-cheap']);
  await page.goto(at('&sort=new'));
  await expect.poll(() => shown(page)).toEqual(['any-cheap', 'plain', 'three', 'photos', 'any-middle']);
  // No price order promised: the pieces of the occasion come first.
  await page.goto(at(''));
  await expect.poll(() => shown(page)).toEqual(['three', 'plain', 'photos', 'any-cheap', 'any-middle']);
});

test('A3: the page of an occasion keeps its two groups with a heading, each by price', async ({ page }) => {
  await page.goto(`${site}/occasions/navratri/`);
  await ready(page);
  await page.getByTestId('filter-toggle').click();
  await page.getByTestId('sort').selectOption('price-asc');
  await expect.poll(() => shown(page)).toEqual(['three', 'photos', 'plain', 'any-cheap', 'any-middle']);
  await expect(page.getByRole('heading', { name: 'Also good for Navratri' })).toBeVisible();
});

test('A5: a sold-out piece has no "before you order"', async ({ page }) => {
  await page.goto(`${site}/products/gone/`);
  await expect(page.getByTestId('tweak-or-custom')).toContainText('Want something made new?');
  await expect(page.locator('main')).not.toContainText(/before you order/i);
  await page.goto(`${site}/products/plain/`);
  await expect(page.getByTestId('tweak-or-custom')).toContainText('before you order');
});

test('A6: at the end of the stock the press says so, and adds nothing', async ({ page }) => {
  await openPiece(page, 'three');
  await page.locator('#qty').fill('2');
  await add(page).click();
  await expect(toast(page)).toContainText('added to cart');
  await expect(number(page)).toHaveText('2');
  await expect(add(page)).toHaveText('Add to cart');
  await add(page).click(); // 2 more, only 1 is left
  await expect(toast(page)).toHaveText('Only 3 of these. 2 are in your cart.');
  await expect(add(page)).toHaveText('Add to cart');
  await expect(number(page)).toHaveText('2');
  await page.locator('#qty').fill('1');
  await add(page).click();
  await expect(toast(page)).toContainText('added to cart');
  await expect(number(page)).toHaveText('3');
  await expect(add(page)).toHaveText('Add to cart');
  await add(page).click();
  await expect(toast(page)).toHaveText('Only 3 of these. They are all in your cart.');
  await expect(number(page)).toHaveText('3');
});

test('A6: the stock counts for all choices of a piece together', async ({ page }) => {
  await openPiece(page, 'letters');
  await page.getByLabel('Colour').selectOption('Red');
  await page.locator('#qty').fill('3');
  await add(page).click();
  await expect(number(page)).toHaveText('3');
  await page.getByLabel('Colour').selectOption('Blue');
  await page.locator('#qty').fill('1');
  await add(page).click();
  await expect(toast(page)).toHaveText('Only 3 of these. They are all in your cart.');
  await expect(number(page)).toHaveText('3');
});

test('A6: no stock number: at most 1000 of one piece', async ({ page }) => {
  await page.goto(site);
  await page.evaluate(() => localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: 'plain', qty: 1000 }])));
  await openPiece(page, 'plain');
  await add(page).click();
  await expect(toast(page)).toHaveText('At most 1000 of one piece. They are all in your cart.');
  await expect(add(page)).toHaveText('Add to cart');
  // Nothing in the cart yet: no second sentence. The quantity box cannot ask for that many, so the number goes to the button.
  await page.evaluate(() => localStorage.clear());
  await openPiece(page, 'plain');
  await add(page).evaluate((b) => { b.dataset.qty = '1001'; b.click(); });
  await expect(toast(page)).toHaveText('At most 1000 of one piece.');
  expect(await page.evaluate(() => localStorage.getItem('tk_cart_v2'))).toBeNull();
});

test('A2: another choice pressed at once is added, the same press twice is not', async ({ page }) => {
  await openPiece(page, 'letters');
  // In the page, so that the presses are within 0.6 seconds also on a slow machine.
  const words = await page.evaluate(async () => {
    const [button, colour] = [document.getElementById('add-btn'), document.querySelector('[name=colour]')];
    const moment = () => new Promise((r) => setTimeout(r, 100));
    colour.value = 'Red';
    button.click();
    button.click();
    await moment();
    const first = button.textContent;
    colour.value = 'Blue';
    button.click();
    await moment();
    button.click();
    await moment();
    return [first, button.textContent];
  });
  expect(words).toEqual(['Added', 'Added']);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v2')))).toEqual([
    { slug: 'letters', qty: 1, personalisation: { colour: 'Red' } },
    { slug: 'letters', qty: 1, personalisation: { colour: 'Blue' } },
  ]);
  await expect(add(page)).toHaveText('Add to cart');
});

test('A7: a running festival: the first heading is the one of the page', async ({ page }) => {
  await page.goto(`${site}/occasions/diwali/`);
  await expect(page.getByTestId('fest-band')).toBeVisible();
  await expect(page.getByTestId('fest-band')).toContainText('Diwali, made by hand');
  const levels = await page.locator('main :is(h1,h2,h3,h4)').evaluateAll((all) => all.filter((e) => e.offsetParent).map((e) => Number(e.tagName[1])));
  expect(levels[0]).toBe(1);
  levels.forEach((level, i) => expect(level, levels.join()).toBeLessThanOrEqual((levels[i - 1] ?? 0) + 1));
});

test('A8: a small photo changes the photo, the page stays', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openPiece(page, 'photos');
  const small = page.locator('.thumbs a');
  await small.nth(2).evaluate((a) => a.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const before = await page.evaluate(() => scrollY);
  expect(before).toBeGreaterThan(0);
  await small.nth(2).click();
  await expect.poll(() => page.locator('.strip').evaluate((s) => Math.round(s.scrollLeft / s.clientWidth))).toBe(2);
  expect(await page.evaluate(() => scrollY)).toBe(before);
  await small.nth(0).click();
  await expect.poll(() => page.locator('.strip').evaluate((s) => s.scrollLeft)).toBe(0);
  expect(await page.evaluate(() => scrollY)).toBe(before);
});

test('A10: a quantity typed with Devanagari digits', async ({ page, browserName }) => {
  await openPiece(page, 'plain');
  const box = page.locator('#qty');
  await box.selectText();
  // WebKit names such a digit only in the key event, which Playwright does not send for it.
  const type = (d) =>
    browserName === 'webkit' ? box.evaluate((e, key) => e.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })), d) : page.keyboard.insertText(d);
  await type('१');
  await type('२');
  await expect(box).toHaveValue('12');
  if (browserName === 'webkit') {
    // Without the key event the digit cannot be read: the box keeps the number that will be added.
    await page.keyboard.insertText('५');
    await expect(box).toHaveValue('12');
  }
  await add(page).click();
  await expect(number(page)).toHaveText('12');
  await expect(add(page)).toHaveText('Add to cart');
  // The usual keys still work.
  await box.selectText();
  await page.keyboard.type('34');
  await page.keyboard.press('Backspace');
  await expect(box).toHaveValue('3');
  await page.keyboard.press('ArrowUp');
  await expect(box).toHaveValue('4');
});

test('A11: the filter did not load: a plain line says that the address is not applied', async ({ page }) => {
  const line = page.getByTestId('no-filter');
  await page.goto(`${site}/shop/?type=rakhis`);
  await ready(page);
  await expect(line).toBeHidden();
  await page.route(/FilterBar[^/]*\.js/, (route) => route.abort());
  await page.goto(`${site}/shop/?type=rakhis`);
  await expect(line).toBeVisible({ timeout: 9000 });
  await expect(line).toHaveText('The filter is not here yet, so this list is not filtered or sorted. If it does not come, load the page again.');
  await page.goto(`${site}/shop/`);
  await page.waitForTimeout(6000);
  await expect(line).toBeHidden();
});

const textSize = (page, px) =>
  page.addInitScript((size) => addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: `html { font-size: ${size}px !important; scroll-behavior: auto !important; }` }))), px);

test('A4: the room kept above an anchor is the real height of the header, for every width and text size', async ({ page }) => {
  await page.goto(`${site}/contact/`);
  for (const width of [320, 339, 340, 360, 390, 430, 540, 700, 768, 1024, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    const seen = await page.evaluate(() => {
      const [header, main] = [document.querySelector('.site-header'), document.querySelector('main')];
      const sizes = [];
      for (let px = 14; px <= 48; px++) {
        document.documentElement.style.fontSize = `${px}px`;
        sizes.push([px, header.offsetHeight, parseFloat(getComputedStyle(main).scrollMarginTop)]);
      }
      document.documentElement.style.fontSize = '';
      return sizes;
    });
    for (const [px, header, room] of seen) expect(room, `${width} px, text ${px}`).toBeGreaterThanOrEqual(header);
    // Not far more either: one line of a large header at most, seen just before the second line comes.
    for (const [px, header, room] of seen) expect(room - header, `${width} px, text ${px}, too much room`).toBeLessThan(80);
    expect(seen.find(([px]) => px === 16)[2], `${width} px, normal text`).toBe(64);
  }
});

for (const [width, height, px] of [[360, 800, 16], [844, 390, 16], [320, 480, 16], [360, 640, 32]])
  test(`A1: the focus is never under the header, ${width}x${height}, text ${px}`, async ({ page }) => {
    await textSize(page, px);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    for (const at of ['/', '/contact/', '/shop/', '/products/photos/']) {
      await page.goto(site + at);
      await page.waitForTimeout(400);
      const under = await page.evaluate(() => {
        const header = document.querySelector('.site-header');
        const stops = [...document.querySelectorAll(':is(main, footer) :is(a[href], button, input, select, textarea, summary, [tabindex="0"])')].filter((e) => e.checkVisibility() && !e.disabled);
        const bad = [];
        const go = (e, way) => {
          e.focus();
          const box = e.getBoundingClientRect();
          if (document.activeElement === e && box.top < header.getBoundingClientRect().bottom - 1 && box.height < innerHeight - header.offsetHeight - 16) bad.push(`${way} ${e.textContent.trim().slice(0, 30)} ${Math.round(box.top)}`);
        };
        stops.forEach((e) => go(e, 'down'));
        stops.reverse().forEach((e) => go(e, 'up'));
        return [stops.length > 5, ...bad];
      });
      expect(under, at).toEqual([true]);
    }
  });
