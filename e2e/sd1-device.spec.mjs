// SD-1 device findings (work/SD-1/tests/device.md). One 360 px phone is enough to show each one.
// "Expected failure" tests cover the cart and pay screens, which R2 rebuilds (L3-1, L3-3).
// The other two (product page, base layout) are R1 work and stay red until fixed.
// SD1_SHOW_FAILS=1 lifts the expected-failure markers so the real assertion errors print.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const PHONE = '9000000001';
const PRODUCT = '/products/flower-rakhi-red-mustard/';

const laterInR2 = (why) => {
  if (!process.env.SD1_SHOW_FAILS) test.fail(true, why);
};

test.beforeEach(async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({
      json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }],
    }),
  );
});

async function toCart(page) {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
}

async function fillForm(page, name = 'UAT Device') {
  await page.fill('input[name="name"]', name);
  await page.fill('input[name="phone"]', PHONE);
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
}

test('SD1-D1 offline at submit: no "Order placed" when nothing was recorded', async ({ page, context, request }) => {
  laterInR2('v1 sends no-cors fire-and-forget (LLD-04 §1); K-1 fixes it in R2');
  await toCart(page);
  await fillForm(page);
  await context.setOffline(true);
  await page.locator('#submit-btn').click();
  await page.waitForTimeout(1500);
  await context.setOffline(false);
  const state = await (await request.get(`${FAKE}/api/state`)).json();
  expect(state.orders.length).toBe(0);
  await expect(page.getByText('Order placed')).toBeHidden();
});

test('SD1-D2 product page: clearing the quantity and typing 3 gives 3, not 13', async ({ page }) => {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#qty').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('3');
  await expect(page.locator('#qty')).toHaveValue('3');
});

test('SD1-D3 cart at 150% text: Remove stays on screen', async ({ page }) => {
  laterInR2('cart layout is rebuilt in R2 (L3-1)');
  await toCart(page);
  await page.addStyleTag({ content: 'html{font-size:150%}' });
  const visible = await page.evaluate(() => {
    const el = document.querySelector('.remove');
    const r = el.getBoundingClientRect();
    const card = el.closest('.card').getBoundingClientRect();
    return Math.max(0, Math.min(r.right, card.right, document.documentElement.clientWidth) - r.left) / r.width;
  });
  expect(visible).toBeGreaterThan(0.99);
});

test('SD1-D4 Place order with one bad field brings the error into view', async ({ page }) => {
  laterInR2('checkout form is rebuilt in R2 (L3-1)');
  await page.setViewportSize({ width: 360, height: 640 });
  await toCart(page);
  await fillForm(page, 'U');
  await page.locator('#submit-btn').tap();
  await expect(page.locator('#err-name')).not.toHaveClass(/hidden/);
  await expect(page.locator('#err-name')).toBeInViewport({ timeout: 2000 });
});

test('SD1-D5 after "I\'ve paid", a reload does not ask for payment again', async ({ page }) => {
  laterInR2('order-placed and UPI screen is rebuilt in R2 (L3-3)');
  await toCart(page);
  await fillForm(page);
  await page.locator('#submit-btn').click();
  await page.locator('#ive-paid').click();
  await expect(page.locator('#placed')).toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('#pay-active')).toBeHidden({ timeout: 2000 });
});

test('SD1-D6 pasting a number with country code keeps the right number', async ({ page }) => {
  laterInR2('maxlength="10" cuts the paste; checkout form is rebuilt in R2 (L3-1)');
  await toCart(page);
  const phone = page.locator('input[name="phone"]');
  for (const pasted of ['+91 90000 00001', '91' + PHONE]) {
    await phone.fill('');
    await phone.focus();
    await page.keyboard.insertText(pasted);
    const digits = (await phone.inputValue()).replace(/\D/g, '');
    expect.soft(digits.slice(-10), `after pasting "${pasted.slice(0, 3)}..."`).toBe(PHONE);
  }
});

test('SD1-D7a screen reader hears that "Add to cart" worked', async ({ page }) => {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await expect(page.getByRole('status').filter({ hasText: 'added' })).toHaveCount(1, { timeout: 2000 });
});

test('SD1-D7b cart quantity has a name and focus is not dropped after Place order', async ({ page }) => {
  laterInR2('cart and pay screens are rebuilt in R2 (L3-1, L3-3)');
  await toCart(page);
  await expect.soft(page.locator('#cart-items .qty')).toHaveAccessibleName(/\S/, { timeout: 2000 });
  await fillForm(page);
  await page.locator('#submit-btn').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#pay-section')).toBeVisible();
  expect.soft(await page.evaluate(() => document.activeElement.tagName)).not.toBe('BODY');
});
