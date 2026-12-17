// FIX-1 breaker, wildcard rounds (seed FIX-1): iPhone WebKit 390x844, fake backend delayed 5 s.
//  W1 (devices charter): an older relative typing Marathi, address in one long line.
//  W2 (regression charter): a returning customer with an old bag and a different phone.
// Run: TK_UAT_SLOT=1 npx playwright test e2e/fix1-breaker-wild.spec.mjs --project=iphone
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const PRODUCT = '/products/flower-rakhi-red-mustard/';
const state = async (request) => (await request.get(`${FAKE}/api/state`)).json();

test.beforeEach(async ({ request, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'iphone', 'iPhone WebKit only');
  await request.post(`${FAKE}/__reset`);
  await request.get(`${FAKE}/__delay?ms=5000`);
  await context.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'पुणे', State: 'महाराष्ट्र' }] }] }),
  );
});
test.afterEach(async ({ request }) => {
  await request.get(`${FAKE}/__delay?ms=0`);
});

async function toCart(page) {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
}

test('W1: Marathi name, note and one long address line: pay screen at once, row exact after the delay', async ({ page, request }) => {
  await toCart(page);
  const address = 'फ्लॅट क्रमांक १२, गणेश अपार्टमेंट, कर्वे रोड, कोथरूड, पुणे, महाराष्ट्र, ' + 'जवळ मारुती मंदिर, '.repeat(12) + 'पुणे';
  await page.fill('input[name="name"]', 'सुहास जयभाये');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', address);
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('पुणे');
  await page.fill('[name="note"]', '=राखी लवकर पाठवा');
  const t0 = Date.now();
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  expect(Date.now() - t0, 'the pay screen waited for the slow backend').toBeLessThan(3000);
  await expect.poll(async () => (await state(request)).orders.length, { timeout: 15000 }).toBe(1);
  const row = (await state(request)).orders[0];
  expect(row.Name).toBe('सुहास जयभाये');
  expect(row.Address.startsWith(address)).toBe(true);
  expect(row.Note).toBe('=राखी लवकर पाठवा'); // text, not "#FORMULA!"
  expect(row['Match?']).toBe('YES');
});

test('W1b: Devanagari digits in phone and pincode are refused with a visible error and the cursor moves there', async ({ page }) => {
  await toCart(page);
  await page.fill('input[name="name"]', 'सुहास जयभाये');
  await page.fill('input[name="phone"]', '९०००००००००१');
  await page.fill('[name="address"]', 'फ्लॅट १२, गणेश अपार्टमेंट, पुणे');
  await page.fill('input[name="pincode"]', '४११०३८');
  await page.locator('#submit-btn').click();
  await expect(page.locator('#err-phone')).toBeVisible();
  await expect(page.locator('input[name="phone"]')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('input[name="phone"]')).toBeFocused();
});

test('FINDING W1c: "I\'ve paid" tapped while the order is still on its way leaves the row at NEW (claim lost, customer sees thank-you)', async ({ page, request }) => {
  await toCart(page);
  await page.fill('input[name="name"]', 'UAT Early Payer');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).not.toHaveValue('');
  // Only the first POST (the order) is slow, as on a cold Apps Script start; the claim is quick.
  let first = true;
  await page.route('**/exec', async (route) => {
    if (route.request().method() === 'POST' && first) {
      first = false;
      await new Promise((r) => setTimeout(r, 4000));
    }
    await route.continue();
  });
  await page.request.get(`${FAKE}/__delay?ms=0`);
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  await page.locator('#ive-paid').click();
  await expect(page.locator('#placed')).toBeVisible();
  await expect.poll(async () => (await state(request)).orders.length, { timeout: 15000 }).toBe(1);
  await page.waitForTimeout(1500);
  expect((await state(request)).orders[0].Status, 'the customer was told "thank you" but the sheet never saw the claim').toBe('CLAIMED PAID');
});

test('W2: returning customer with an old bag: stale price fixed, sold-out piece removed with a note, nothing of the last visit pre-filled', async ({ page, request }) => {
  const p = (await (await request.get('/pricing.json')).json()).products.find((x) => x.slug === 'evil-eye-star-rakhi-yellow');
  const today = Math.ceil(p.price * (1 - p.discountPercent / 100));
  await page.addInitScript((today) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('tk_cart_v1', JSON.stringify([
      { slug: 'evil-eye-star-rakhi-yellow', name: 'Evil Eye Star Rakhi', price: today + 40, qty: 2 },
      { slug: 'pastel-flower-rakhi-blue', name: 'Pastel Flower Rakhi', price: 99, qty: 1 },
      { slug: 'no-such-thing', name: 'Ghost', price: 1, qty: 1 },
    ]));
  }, today);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await expect(page.locator('#cart-note')).toContainText('no longer available');
  await expect(page.locator('#cart-note')).toContainText('now costs');
  for (const f of ['name', 'phone', 'address']) await expect(page.locator(`[name="${f}"]`)).toHaveValue('');
  await page.fill('input[name="name"]', 'UAT Returning');
  await page.fill('input[name="phone"]', '+91 90000 00001'); // typed with the country code, nothing pre-filled from last time
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).not.toHaveValue('');
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  await expect.poll(async () => (await state(request)).orders.length, { timeout: 15000 }).toBe(1);
  const st = await state(request);
  const row = st.orders[0];
  expect(row['Match?'], 'owner email: ' + (st.outbox[0]?.body || '').split('\n').filter((l) => /CHECK|Items|x /.test(l)).join(' | ')).toBe('YES');
  expect(row.Phone).toBe('+919000000001');
  expect(row.Items).not.toMatch(/Ghost|Pastel/);
});

test('FINDING W2b: an old bag that is emptied by the check shows the previous order\'s payment screen and hides the note', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('tk_cart_v1', JSON.stringify([{ slug: 'pastel-flower-rakhi-blue', name: 'Pastel Flower Rakhi', price: 99, qty: 1 }]));
    localStorage.setItem('tk_last_order_v1', JSON.stringify({ ref: 'TK-0101-ABCD', payable: 285, ts: Date.now() - 3600_000 }));
  });
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  // The customer came to order a piece that is gone. They must be told so; showing "pay ₹285 for
  // #TK-0101-ABCD" and no note leaves them paying for an order they did not just place.
  await expect(page.locator('#cart-note')).toContainText('no longer available');
});
