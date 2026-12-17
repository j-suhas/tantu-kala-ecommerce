// SD-1 journey findings. Each test states the wanted behaviour and fails on today's site.
// J1 order not recorded but customer asked to pay; J2 stale cart never re-checked;
// J3 amount charged differs from amount shown (second tab); J4 product-page quantity 3 becomes 13;
// J6 pay screen comes back after "I've completed the payment".
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const PRODUCT = 'vitthal-rakhumai-rakhi-set';
const SECOND = 'bhaiya-bhabhi-rakhi-set';
const rupees = (s) => Number(String(s).replace(/[^\d.]/g, ''));
const orders = async (request) => (await (await request.get(`${FAKE}/api/state`)).json()).orders;

test.beforeEach(async ({ context, request }) => {
  await request.post(`${FAKE}/__reset`);
  await context.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({
      json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }],
    }),
  );
});

// networkidle: the add-to-cart and cart scripts must be attached before we tap.
async function open(page, path) {
  await page.goto(path, { waitUntil: 'networkidle' });
}

async function addOne(page, slug) {
  await open(page, `/products/${slug}/`);
  await page.locator('#add-btn').click();
}

async function fillForm(page) {
  await page.fill('input[name="name"]', 'UAT Tester');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
}

test('sd1-journey J1: order not recorded, so no pay screen and the cart is kept', async ({ page, request }) => {
  test.fail(true, 'v1 sends no-cors fire-and-forget and cannot read the reply; reading it is R2 (D-30, D-64). Remove this line when fixed.');
  await addOne(page, PRODUCT);
  await open(page, '/cart/');
  await fillForm(page);
  await page.route(`${FAKE}/**`, (route) => route.abort());
  await page.locator('#submit-btn').click();
  await page.waitForTimeout(2000);
  expect(await orders(request)).toHaveLength(0); // the order really was not recorded
  await expect(page.locator('#pay-section')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('tk_cart_v1'))).toContain(PRODUCT);
});

test('sd1-journey J2: an old cart cannot order a sold-out item at an old price', async ({ page, request }) => {
  const pricing = await (await request.get('/pricing.json')).json();
  const gone = pricing.products.find((p) => p.status === 'sold_out')?.slug ?? 'sd1-removed-item';
  await open(page, '/about/');
  await page.evaluate(
    (slug) => localStorage.setItem('tk_cart_v1', JSON.stringify([{ slug, name: 'UAT stale item', price: 100, qty: 1 }])),
    gone,
  );
  await open(page, '/cart/');
  if (await page.locator('#submit-btn').isVisible()) {
    await fillForm(page);
    await page.locator('#submit-btn').click();
    await page.waitForTimeout(2000);
  }
  expect(await orders(request)).toHaveLength(0);
});

test('sd1-journey J3: the amount charged is the amount that was shown', async ({ context, page, request }) => {
  await addOne(page, PRODUCT);
  await open(page, '/cart/');
  await fillForm(page);
  const second = await context.newPage();
  await addOne(second, SECOND);
  await page.bringToFront();
  const shown = rupees(await page.locator('#total').innerText());
  await page.locator('#submit-btn').click();
  await page.waitForTimeout(2000);
  // Either the page refuses and shows the new total, or it charges what it showed.
  for (const row of await orders(request)) expect(Number(row['To Pay (client)'])).toBe(shown);
});

test('sd1-journey J4: replacing quantity 1 with 3 on the product page adds 3', async ({ page }) => {
  await open(page, `/products/${PRODUCT}/`);
  await page.locator('#qty').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('3');
  await page.locator('#add-btn').click();
  const cart = await page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v1')));
  expect(cart[0].qty).toBe(3);
});

test('sd1-journey J6: after "I\'ve completed the payment", a reload does not ask to pay again', async ({ page, request }) => {
  await addOne(page, PRODUCT);
  await open(page, '/cart/');
  await fillForm(page);
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  await page.locator('#ive-paid').click();
  await expect.poll(async () => (await orders(request))[0]?.Status).toBe('CLAIMED PAID');
  await open(page, '/cart/');
  await page.waitForTimeout(500);
  await expect(page.locator('#ive-paid')).toBeHidden();
});
