// FIX-1 look findings (work/FIX-1/tests/look.md). Each test fails today and passes once the finding is fixed.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const MOTI = { slug: 'moti-bracelet-rakhi-terracotta', name: 'Moti Crochet Bracelet Rakhi — Terracotta & Ivory', price: 126, qty: 1, image: 'x' };
const GARLAND = { slug: 'triple-flower-garland-rakhi', name: 'Flower Garland Rakhi — Maroon & Yellow', price: 179, qty: 1, image: 'x' };
const OLD_BAG = [
  { slug: 'flower-rakhi-red-mustard', name: 'Classic Flower Rakhi — Deep Red & Mustard', price: 100, qty: 2, image: 'x' },
  { slug: 'ghost-rakhi', name: 'Ghost Rakhi', price: 50, qty: 1, image: 'x' },
];

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

const seed = (page, bag) =>
  page.addInitScript((b) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('tk_cart_v1', JSON.stringify(b));
      sessionStorage.setItem('seeded', '1');
    }
  }, bag);

const lum = (c) => {
  const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

test('LOOK-1 cart row at 200% text on a 360 px phone: no product name is cut off at the card edge', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
  await seed(page, [GARLAND, MOTI]);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'html{font-size:200%}' });
  const cut = await page.evaluate(() =>
    [...document.querySelectorAll('#cart-items li')].flatMap((li) => {
      const card = li.getBoundingClientRect();
      return [...li.querySelectorAll('p')].filter((p) => {
        const range = document.createRange();
        range.selectNodeContents(p);
        return Math.max(...[...range.getClientRects()].map((r) => r.right)) > card.right - 1;
      }).map((p) => p.textContent);
    }),
  );
  expect(cut, 'names that run past the right edge of their card').toEqual([]);
});

test('LOOK-2 after Place order, the old-bag note is gone from the payment screen', async ({ page }) => {
  await seed(page, OLD_BAG);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await expect(page.locator('#cart-note')).toContainText('no longer available');
  await page.fill('input[name="name"]', 'UAT Look');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  await expect(page.locator('#cart-note')).toBeHidden();
});

test('LOOK-3 error text and the Remove link reach 4.5:1 contrast on their card (WCAG AA, 14 px text)', async ({ page }) => {
  await seed(page, [MOTI]);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await page.locator('#submit-btn').click();
  const ratios = await page.evaluate(() => {
    const parse = (s) => s.match(/[\d.]+/g).map(Number);
    const body = parse(getComputedStyle(document.body).backgroundColor);
    const over = (fg, bg) => [0, 1, 2].map((i) => Math.round(fg[i] * (fg[3] ?? 1) + bg[i] * (1 - (fg[3] ?? 1))));
    const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if ((c[3] ?? 1) > 0.01) return over(c, body); } return body; };
    const err = document.querySelector('#err-name');
    const rm = document.querySelector('.remove');
    return { err: [parse(getComputedStyle(err).color), bgOf(err)], remove: [parse(getComputedStyle(rm).color), bgOf(rm)] };
  });
  expect.soft(contrast(ratios.err[0], ratios.err[1]), 'field error text').toBeGreaterThanOrEqual(4.5);
  expect.soft(contrast(ratios.remove[0], ratios.remove[1]), 'Remove link').toBeGreaterThanOrEqual(4.5);
});

test('LOOK-4 tap targets on the cart page and the header Cart link are at least 44 px (Floor, D-91)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
  await seed(page, [MOTI]);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  const size = (sel) => page.locator(sel).first().evaluate((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  for (const [label, sel] of [['Remove', '.remove'], ['quantity box', '.qty'], ['header Cart link', '#cart-link']]) {
    const [w, h] = await size(sel);
    expect.soft(Math.min(w, h), `${label} is ${w}x${h}`).toBeGreaterThanOrEqual(44);
  }
});
