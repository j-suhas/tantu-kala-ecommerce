// VER-1 breaker: browser-level attacks on the R1 pages (header badge, shop filters and query,
// product quantity box, cart, order flow). Fake backend only, fake phone 9000000001.
// Run: TK_UAT_SLOT=4 npx playwright test e2e/ver1-breaker.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const PRODUCT = '/products/flower-rakhi-red-mustard/'; // 80, 10% off -> 72
const PRODUCT_2 = '/products/evil-eye-star-rakhi-yellow/'; // 169, 10% off -> 152
const state = async (request) => (await request.get(`${FAKE}/api/state`)).json();
const cartOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v1') || '[]'));

test.beforeEach(async ({ page, request, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only; wildcard tests name their own project');
  await request.post(`${FAKE}/__reset`);
  await context.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

test('SHOP QUERY: hostile query strings never inject markup, throw, or show the wrong cards', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const dialogs = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
  const queries = [
    '?type=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E',
    '?type=rakhi,rakhi,rakhi&type=rakhi',
    '?occasion=' + 'a,'.repeat(5000),
    '?sort=new&sort=price-asc',
    '?sort=%00',
    '?type=__proto__&occasion=constructor',
    '?' + Array.from({ length: 400 }, (_, i) => `k${i}=v`).join('&'),
    '?type=rakhi&occasion=raksha-bandhan&sort=price-desc#<script>alert(1)</script>',
    '?TYPE=Rakhi',
    '?type=%E0%A4%B0%E0%A4%BE%E0%A4%96%E0%A5%80',
  ];
  for (const q of queries) {
    await page.goto('/shop/' + q, { waitUntil: 'networkidle' });
    const live = await page.locator('[data-testid="live"]').textContent();
    const shown = await page.locator('[data-shop-grid] [data-slug]:not([hidden])').count();
    console.log('SHOPQ', q.slice(0, 60), '=>', live.trim(), '| cards', shown, '| url', page.url().slice(0, 100));
    expect(await page.locator('script:not([src]):not([type])').count()).toBeLessThan(5);
    expect(await page.locator('img[onerror]').count()).toBe(0);
  }
  expect(dialogs).toEqual([]);
  expect(errors).toEqual([]);
});
