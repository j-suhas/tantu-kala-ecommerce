// FIX-1 breaker: browser-level attacks on the new cart and checkout code (tk-test-breaker).
// Tests named "FINDING" fail today (work/FIX-1/tests/breaker.md); the others are evidence that a
// control holds. Fake backend only. Run: TK_UAT_SLOT=1 npx playwright test e2e/fix1-breaker.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const PRODUCT = '/products/flower-rakhi-red-mustard/';
const PRODUCT_2 = '/products/evil-eye-star-rakhi-yellow/';
const SOLD_OUT = 'pastel-flower-rakhi-blue';
const state = async (request) => (await request.get(`${FAKE}/api/state`)).json();
const cartOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v1') || '[]'));

test.beforeEach(async ({ page, request, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only (iPhone tests carry their own tag)');
  await request.post(`${FAKE}/__reset`);
  await context.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

async function addAndOpenCart(page, product = PRODUCT) {
  await page.goto(product, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
}
async function fillForm(page, over = {}) {
  const v = { name: 'UAT Breaker', phone: '9000000001', address: '12 Test Lane, Kothrud', pincode: '411038', note: '', ...over };
  await page.fill('input[name="name"]', v.name);
  await page.fill('input[name="phone"]', v.phone);
  await page.fill('[name="address"]', v.address);
  await page.fill('input[name="pincode"]', v.pincode);
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  if (v.note) await page.fill('[name="note"]', v.note);
}

test('FINDING E1: "I\'ve paid" in an older tab marks the NEWER order as claimed (wrong ref stored)', async ({ page, context, request }) => {
  await addAndOpenCart(page);
  await fillForm(page, { name: 'UAT Order A' });
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  const refA = (await page.locator('#pay-ref').textContent()).replace('#', '');

  // A second tab places order B while tab 1 still shows the pay screen for A.
  const tab2 = await context.newPage();
  await addAndOpenCart(tab2, PRODUCT_2);
  await fillForm(tab2, { name: 'UAT Order B' });
  await tab2.locator('#submit-btn').click();
  await expect(tab2.locator('#pay-section')).toBeVisible();
  const refB = (await tab2.locator('#pay-ref').textContent()).replace('#', '');
  expect(refB).not.toBe(refA);

  // Customer pays A in tab 1 and taps "I've paid" there.
  await page.locator('#ive-paid').click();
  await expect.poll(async () => (await state(request)).orders.find((o) => o['Order Ref'] === refA)?.Status).toBe('CLAIMED PAID');

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('tk_last_order_v1')));
  expect(stored.ref).toBe(refB);
  expect(stored.claimed, 'order B was never claimed; the flag landed on B').toBeFalsy();
  // And what the customer sees for B after a reload: still the payment screen.
  await tab2.reload({ waitUntil: 'networkidle' });
  await expect(tab2.locator('#pay-active')).toBeVisible();
  expect((await state(request)).orders.find((o) => o['Order Ref'] === refB).Status).toBe('NEW');
});

test('FINDING E2: an old item pushed in from another tab is not re-checked (sold-out piece can be ordered)', async ({ page, context, request }) => {
  await addAndOpenCart(page);
  const tab2 = await context.newPage();
  await tab2.goto('/', { waitUntil: 'networkidle' });
  // Tab 2 is a stale page: it adds a piece that is sold out today, at an old price.
  await tab2.evaluate((slug) => {
    const bag = JSON.parse(localStorage.getItem('tk_cart_v1') || '[]');
    bag.push({ slug, name: 'Pastel Flower Rakhi', price: 99, qty: 1 });
    localStorage.setItem('tk_cart_v1', JSON.stringify(bag));
  }, SOLD_OUT);
  await page.waitForTimeout(500);
  const slugs = (await cartOf(page)).map((i) => i.slug);
  await expect(page.locator('#cart-items')).not.toContainText('Pastel Flower Rakhi');
  expect(slugs, 'the bag in tab 1 still holds a sold-out piece').not.toContain(SOLD_OUT);
});

test('FINDING E3: a half-written "last order" in storage breaks /cart (script stops)', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    localStorage.setItem('tk_last_order_v1', JSON.stringify({ ref: 'TK-0101-ABCD', ts: Date.now() }));
  });
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  expect(errors, 'uncaught error on /cart').toEqual([]);
  // A record that is not whole (no amount) is ignored: the customer sees the empty bag, not a broken page.
  await expect(page.locator('#empty')).toBeVisible();
});

test('FINDING E4: a bag with a quantity of 1e999 (Infinity) shows an infinite total and can be ordered', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('tk_cart_v1', '[{"slug":"flower-rakhi-red-mustard","name":"Flower Rakhi","price":99,"qty":1e999}]');
    }
  });
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  // Seen before the fix: the bag was rewritten with qty null (JSON has no Infinity), the page showed ₹0
  // and an order for ₹0 got a pay screen though the script refuses it ("bad subtotal").
  // Now a line with a quantity that is not a real number is dropped when the bag is read: the
  // customer sees the empty cart, never an infinite or zero total.
  await expect(page.locator('#empty')).toBeVisible();
  await expect(page.locator('#cart-section')).toBeHidden();
  await expect(page.locator('#cart-count')).toBeHidden();
});

test('FINDING E4b: the same bag lets the customer place a ₹0 order: pay screen for ₹0, nothing recorded', async ({ page, request }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('tk_cart_v1', '[{"slug":"flower-rakhi-red-mustard","name":"Flower Rakhi","price":99,"qty":1e999}]');
    }
  });
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  // The unreal line is dropped, so there is no form to fill and no way to reach a ₹0 pay screen.
  await expect(page.locator('#empty')).toBeVisible();
  await expect(page.locator('#pay-section')).toBeHidden();
  expect((await state(request)).orders.length).toBe(0);
  if (!(await page.locator('#cart-section').isVisible())) return;
  await fillForm(page);
  await page.locator('#submit-btn').click();
  await page.waitForTimeout(1500);
  const shown = (await page.locator('#pay-section').isVisible()) ? await page.locator('#pay-amount').textContent() : 'no pay screen';
  const recorded = (await state(request)).orders.length;
  expect(`${shown} / ${recorded} rows`, 'a pay screen must come with a recorded, non-zero order').not.toMatch(/^₹0 \/ 0 rows$/);
});

test('FINDING E5: the shop lets a customer order any quantity; the script then calls it MISMATCH (cap is 1000)', async ({ page, request }) => {
  await addAndOpenCart(page);
  const box = page.locator('#cart-items .qty');
  await box.fill('2500');
  await box.blur();
  // Expected: the cart stops at a sensible number, or says so. Today it shows an order for 2,500 pieces.
  expect(Number(await box.inputValue()), 'quantity box accepts more than the order script allows (1000)').toBeLessThanOrEqual(1000);
});

test('evidence: a price lowered in storage after the page loaded is recorded as MISMATCH and the owner email warns', async ({ page, request }) => {
  await addAndOpenCart(page);
  await page.evaluate(() => {
    const bag = JSON.parse(localStorage.getItem('tk_cart_v1'));
    bag[0].price = 1;
    localStorage.setItem('tk_cart_v1', JSON.stringify(bag));
  });
  await page.locator('#cart-items .qty').fill('2'); // any edit redraws the totals from the poisoned bag
  await fillForm(page);
  await page.locator('#submit-btn').click();
  await expect.poll(async () => (await state(request)).orders[0]?.['Match?']).toBe('MISMATCH');
  const s = await state(request);
  expect(s.outbox[0].body).toContain('AMOUNT MISMATCH');
  expect(s.outbox[0].subject).toContain('⚠');
});

test('evidence: double-click on Place order records one row', async ({ page, request }) => {
  await addAndOpenCart(page);
  await fillForm(page);
  await page.locator('#submit-btn').dblclick();
  await page.waitForTimeout(1500);
  expect((await state(request)).orders).toHaveLength(1);
});

test('evidence: a second tab with the same bag cannot record the same order again', async ({ page, context, request }) => {
  await addAndOpenCart(page);
  const tab2 = await context.newPage();
  await tab2.goto('/cart/', { waitUntil: 'networkidle' });
  await fillForm(page);
  await fillForm(tab2);
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  await tab2.waitForTimeout(500);
  // Tab 2 followed the clear; whatever it shows, a submit must not create a second order.
  if (await tab2.locator('#submit-btn').isVisible()) await tab2.locator('#submit-btn').click();
  await page.waitForTimeout(1500);
  expect((await state(request)).orders).toHaveLength(1);
});

test('evidence: formulas typed into address and note stay text; nothing private in URLs or storage', async ({ page, context, request }) => {
  const urls = [];
  const logs = [];
  page.on('request', (r) => urls.push(r.url()));
  page.on('console', (m) => logs.push(m.text()));
  await addAndOpenCart(page);
  await fillForm(page, {
    name: 'UAT Leak Check',
    phone: '9000000001',
    address: '=HYPERLINK("http://evil.test","Pune lane 12")',
    note: '@SUM(1+1)',
  });
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  await expect.poll(async () => (await state(request)).orders.length).toBe(1);
  const row = (await state(request)).orders[0];
  for (const [k, v] of Object.entries(row)) expect(String(v), k).not.toContain('#FORMULA!');
  expect(row.Address).toContain('=HYPERLINK');
  expect(row.Note).toBe('@SUM(1+1)');

  const pii = ['UAT Leak', 'UAT%20Leak', '9000000001', 'HYPERLINK', 'Test%20Lane'];
  for (const u of urls.filter((u) => !u.startsWith(FAKE))) for (const p of pii) expect(u, `PII in a URL: ${u}`).not.toContain(p);
  for (const l of logs) for (const p of pii) expect(l).not.toContain(p);
  const keys = await page.evaluate(() => ({
    local: Object.entries(localStorage).map(([k, v]) => `${k}=${v}`).join('\n'),
    session: Object.entries(sessionStorage).map(([k, v]) => `${k}=${v}`).join('\n'),
    cookie: document.cookie,
    url: location.href,
  }));
  for (const where of Object.values(keys)) for (const p of pii) expect(where).not.toContain(p);
});

test('FINDING E6: empty the quantity box and tap Place order: the total on screen is not the total recorded', async ({ page, request }) => {
  await addAndOpenCart(page);
  const box = page.locator('#cart-items .qty');
  await box.fill('3');
  await fillForm(page);
  const before = (await page.locator('#total').textContent()).replace(/\D/g, '');
  await box.fill(''); // customer is retyping; the total still shows the 3-piece amount
  const stillShown = (await page.locator('#total').textContent()).replace(/\D/g, '');
  expect(stillShown).toBe(before);
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  const paid = (await page.locator('#pay-amount').textContent()).replace(/\D/g, '');
  expect(paid, `screen said ₹${before} when the button was tapped; the order is for ₹${paid}`).toBe(before);
});
