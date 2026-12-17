// FIX-1: one test per acceptance criterion that the testers' SD-1 tests do not cover.
// AC1 form accepts a Devanagari name · AC7 whole pieces · AC9 old-bag note · AC11 pasted phones
// · AC12 field errors · AC13 large text · AC14 screen-reader label. One 360 px phone is enough.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const PRODUCT = '/products/flower-rakhi-red-mustard/';
const orders = async (request) => (await (await request.get(`${FAKE}/api/state`)).json()).orders;

test.beforeEach(async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

async function toCart(page) {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
}

async function fillRest(page, name = 'UAT Tester') {
  await page.fill('input[name="name"]', name);
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
}

test('FIX-1 AC1: the form accepts a Devanagari name and the sheet keeps it', async ({ page, request }) => {
  await toCart(page);
  await fillRest(page, 'सुहास जयभाये');
  await page.fill('input[name="phone"]', '9000000001');
  await page.locator('#submit-btn').click();
  await expect.poll(async () => (await orders(request))[0]?.Name).toBe('सुहास जयभाये');
});

test('FIX-1 AC7: quantity is whole pieces on the cart page and the product page', async ({ page }) => {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#qty').fill('2.5');
  await page.locator('#add-btn').click();
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v1'))))[0].qty).toBe(2);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  const box = page.locator('#cart-items .qty');
  await box.fill('1.5');
  await box.blur();
  await expect(box).toHaveValue('1');
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v1'))))[0].qty).toBe(1);
});

test('FIX-1 AC9: a changed price in an old bag is updated, with a note', async ({ page, request }) => {
  const slug = 'evil-eye-star-rakhi-yellow';
  const p = (await (await request.get('/pricing.json')).json()).products.find((x) => x.slug === slug);
  const today = Math.ceil(p.price * (1 - p.discountPercent / 100));
  await page.addInitScript((l) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('tk_cart_v1', JSON.stringify([l]));
      sessionStorage.setItem('seeded', '1');
    }
  }, { slug, name: 'Evil Eye Star Rakhi', price: today - 50, qty: 1 });
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await expect(page.locator('#cart-note')).toContainText('now costs');
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v1'))))[0].price).toBe(today);
});

for (const pasted of ['+91 90000 00001', '919000000001', '90000 00001']) {
  test(`FIX-1 AC11: pasting "${pasted}" records the ten-digit number`, async ({ page, request }) => {
    await toCart(page);
    await fillRest(page);
    await page.locator('input[name="phone"]').focus();
    await page.keyboard.insertText(pasted);
    await page.locator('#submit-btn').click();
    await expect.poll(async () => (await orders(request))[0]?.Phone).toBe('+919000000001');
  });
}

test('FIX-1 AC12: a bad field takes the focus, is marked invalid, and is cleared once fixed', async ({ page }) => {
  await toCart(page);
  await fillRest(page, 'U');
  await page.fill('input[name="phone"]', '9000000001');
  await page.locator('#submit-btn').click();
  const name = page.locator('input[name="name"]');
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await name.fill('UAT Fixed');
  await name.blur();
  await expect(name).not.toHaveAttribute('aria-invalid', 'true');
});

for (const size of ['150%', '200%']) {
  test(`FIX-1 AC13: at ${size} text, Remove and the quantity box stay on the card`, async ({ page }) => {
    await toCart(page);
    await page.addStyleTag({ content: `html{font-size:${size}}` });
    const shown = await page.evaluate(() => {
      const card = document.querySelector('#cart-items .card').getBoundingClientRect();
      const share = (sel) => {
        const r = document.querySelector(sel).getBoundingClientRect();
        return Math.max(0, Math.min(r.right, card.right, document.documentElement.clientWidth) - Math.max(r.left, 0)) / r.width;
      };
      return { remove: share('.remove'), qty: share('.qty') };
    });
    expect(shown.remove).toBeGreaterThan(0.99);
    expect(shown.qty).toBeGreaterThan(0.99);
  });
}

test('FIX-1 AC14: the header cart link tells a screen reader how many items', async ({ page }) => {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await expect(page.locator('#cart-link')).toHaveAttribute('aria-label', 'Cart, 1 item');
  await page.locator('#add-btn').click();
  await expect(page.locator('#cart-link')).toHaveAttribute('aria-label', 'Cart, 2 items');
});
