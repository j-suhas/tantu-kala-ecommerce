// QA-SCREENS part A (31 Dec 2026): what the deep test of the shop pages found and wants to keep. Numbers: work/QA-SCREENS/tests/a.md.
// A test marked `test.fail` shows a fault that is still there. When it is repaired the test says "expected to fail":
// then take the mark away. "-device" in the name lets the file run on android-small, iphone and desktop.
import { test, expect } from '@playwright/test';
import taxonomy from '../src/config/taxonomy.mjs';
import { groupForOccasion, sortProducts } from '../src/lib/filters.ts';
import { LISTED, onSale, path } from './shop.mjs';

const ready = (page) => page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
const label = (slug) => [...taxonomy.types, ...taxonomy.occasions].find((o) => o.slug === slug).label;

test('a random walk over the filters: cards, count, chips, sort and heading always say what the address says', async ({ page }) => {
  let seed = 20261231;
  const pick = (n) => ((seed = (seed * 1103515245 + 12345) % 2147483648), Math.floor(seed / 65536) % n);
  await page.goto('/shop/');
  await ready(page);
  const trail = [];
  for (let i = 0; i < 24; i++) {
    const toggle = page.getByTestId('filter-toggle');
    if ((await toggle.count()) && !(await page.locator('.sh-filters').evaluate((d) => d.open))) await toggle.click();
    const chips = page.locator('.sh-chip:not(.off)');
    const what = ['chip', 'chip', 'chip', 'sort', 'back', 'forward', 'reload'][pick(7)];
    trail.push(what);
    if (what === 'chip' && (await chips.count())) await chips.nth(pick(await chips.count())).click();
    if (what === 'sort' && (await toggle.count())) await page.getByTestId('sort').selectOption({ index: pick(3) });
    if (what === 'back' && i > 4) await page.goBack();
    if (what === 'forward') await page.goForward();
    if (what === 'reload') await page.reload();
    if (!/\/(shop|occasions)\//.test(page.url())) await page.goto('/shop/');
    await ready(page);
    // The page may load anew for the new address, so the comparison is tried again for a moment.
    await expect(async () => {
      const url = new URL(page.url());
      const [, kind, one] = url.pathname.match(/^\/(shop|occasions)\/(?:([a-z-]+)\/)?$/);
      const list = (name) => (url.searchParams.get(name) ?? '').split(',').filter(Boolean);
      const types = one && kind === 'shop' ? [one] : list('type');
      const occasions = one && kind === 'occasions' ? [one] : list('occasion');
      const wanted = LISTED.filter(
        (p) => (!types.length || types.some((t) => p.tags.includes(`type:${t}`))) && (!occasions.length || p.tags.includes('occasion:any') || occasions.some((o) => p.tags.includes(`occasion:${o}`))),
      ).map((p) => p.slug);
      const seen = await page.evaluate(() => ({
        slugs: [...document.querySelectorAll('[data-shop-grid] [data-slug]')].filter((e) => e.offsetParent).map((e) => e.dataset.slug),
        heading: document.querySelector('main h1').textContent,
        count: document.querySelector('[data-testid="live"]')?.textContent,
        sort: document.querySelector('[data-testid="sort"]')?.value,
      }));
      const at = `${trail.join(', ')} -> ${url.pathname}${url.search}`;
      expect([...seen.slugs].sort(), at).toEqual([...wanted].sort());
      if (seen.count) expect(seen.count, at).toContain(`${wanted.length} ${wanted.length === 1 ? 'piece' : 'pieces'}`);
      if (seen.sort) expect(seen.sort, at).toBe(url.searchParams.get('sort') ?? 'featured');
      expect(['Shop', ...[...types, ...occasions].flatMap((s) => [label(s), `Pieces for ${label(s)}`])], at).toContain(seen.heading);
    }).toPass({ timeout: 8000 });
  }
});

test.describe('faults that are still there', () => {
  test('A1: going back with the keyboard, the focused control is not wholly under the header (WCAG 2.2, 2.4.11)', async ({ page, isMobile, browserName }) => {
    test.fail();
    test.skip(browserName === 'webkit' && isMobile, 'an iPhone has no Tab order over links here');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/contact/');
    const under = [];
    await page.locator('.site-footer a').last().focus();
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Shift+Tab');
      const hidden = await page.evaluate(() => {
        const [e, header] = [document.activeElement, document.querySelector('.site-header')];
        return !header.contains(e) && e.matches('main *, footer *') && e.getBoundingClientRect().bottom <= header.getBoundingClientRect().bottom ? e.textContent.trim() : '';
      });
      if (hidden) under.push(hidden);
    }
    expect(under).toEqual([]);
  });

  test('A2: another quantity chosen, "Add to cart" pressed again at once: those pieces are in the cart', async ({ page }) => {
    test.fail();
    const [p] = onSale();
    await page.goto(path(p));
    await expect(page.locator('#add-btn')).toBeEnabled();
    await page.evaluate(() => {
      const press = (id) => document.getElementById(id).click();
      press('add-btn');
      setTimeout(() => (press('qty-inc'), press('qty-inc')), 250);
      setTimeout(() => press('add-btn'), 500);
    });
    await expect(page.locator('#qty')).toHaveValue('3');
    await expect(page.locator('#add-btn')).toHaveText('Add to cart');
    await expect(page.locator('#cart-count')).toHaveText('4');
  });

  test('A3: "Price, low to high" with an occasion chosen, and pieces for any occasion: the prices go up', () => {
    test.fail();
    const piece = (slug, payable, own) => ({ slug, payable, featured: 0, status: 'available', types: ['rakhis'], occasions: own ? ['diwali'] : [], anyOccasion: !own });
    const state = { types: [], occasions: ['diwali'], sort: 'price-asc' };
    const { main, also } = groupForOccasion(sortProducts([piece('a', 100, true), piece('b', 900, true), piece('c', 90, false)], 'price-asc'), state);
    // /shop/?occasion=diwali&sort=price-asc puts both groups into one list without a heading between them.
    const prices = [...main, ...also].map((x) => x.payable);
    expect(prices).toEqual([...prices].sort((x, y) => x - y));
  });

  test('A4: /contact/#custom with large text: its heading is not under the header', async ({ page }) => {
    test.fail();
    await page.setViewportSize({ width: 360, height: 800 });
    await page.addInitScript(() =>
      addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: 'html { font-size: 32px !important; scroll-behavior: auto !important; }' }))),
    );
    await page.goto('/contact/#custom');
    await page.waitForTimeout(500);
    const [header, heading] = await page.evaluate(() => [document.querySelector('.site-header').getBoundingClientRect().bottom, document.querySelector('#custom h2').getBoundingClientRect().top]);
    expect(heading).toBeGreaterThanOrEqual(header);
  });
});
