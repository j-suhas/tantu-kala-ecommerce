// FIX-1 data tester (tk-test-data): the order record, field by field, through the real cart page.
// Characterisation tests pass today; tests named "FIX-1-data-Fn" are findings and fail today.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { FAKE } from '../playwright.config.mjs';

const CATALOG = JSON.parse(readFileSync('src/data/products.json', 'utf8'));
const unit = (slug) => {
  const p = CATALOG.find((x) => x.slug === slug);
  return { slug, name: p.name, price: Math.ceil(p.price * (1 - (p.discountPercent ?? 0) / 100)) };
};
const state = async (request) => (await request.get(`${FAKE}/api/state`)).json();
const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await request.get(`${FAKE}/__delay?ms=0`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

/** Put lines in the bag (once per tab session) and open the cart. */
async function openCart(page, lines) {
  const bag = lines.map(([slug, qty]) => ({ ...unit(slug), qty }));
  await page.addInitScript((b) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('tk_cart_v1', JSON.stringify(b));
      sessionStorage.setItem('seeded', '1');
    }
  }, bag);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await expect(page.locator('#cart-section')).toBeVisible();
}
async function fill(page, { name = 'UAT Tester', phone = '9000000001', address = '12 Test Lane, Kothrud', note = '' } = {}) {
  await page.fill('input[name="name"]', name);
  await page.fill('input[name="phone"]', phone);
  await page.fill('[name="address"]', address);
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  if (note) await page.fill('[name="note"]', note);
}

// ---- coupon and total at the edge of the 500 rupee tier (site tiers: 20 % from 500; shipping free) ----
for (const [what, lines, sub, payable, coupon] of [
  ['just under the tier (495)', [['triple-flower-garland-rakhi', 3], ['vitthal-rakhumai-rakhi-set', 1]], 495, 495, ''],
  ['just over the tier (504)', [['flower-rakhi-red-mustard', 7]], 504, 404, '20% (-100)'],
]) {
  test(`FIX-1-data: ${what}: screen, UPI amount, POST, sheet row and email agree`, async ({ page, request }) => {
    await openCart(page, lines);
    expect(rupees(await page.locator('#subtotal').innerText())).toBe(sub);
    expect(rupees(await page.locator('#total').innerText())).toBe(payable);
    await fill(page);
    await page.locator('#submit-btn').click();
    await expect(page.locator('#pay-section')).toBeVisible();
    expect(Number(new URL(await page.locator('#upi-btn').getAttribute('href')).searchParams.get('am'))).toBe(payable);
    await expect.poll(async () => (await state(request)).orders.length).toBe(1);
    const s = await state(request);
    const row = s.orders[0];
    const sent = JSON.parse(s.requests[0].body);
    expect(sent.payable).toBe(payable);
    expect(Number(row['Subtotal (INR)'])).toBe(sub);
    expect(row.Coupon).toBe(coupon);
    expect(Number(row['To Pay (client)'])).toBe(payable);
    expect(Number(row['Verified Total'])).toBe(payable);
    expect(row['Match?']).toBe('YES');
    expect(Number(row['Item Count'])).toBe(lines.reduce((n, [, q]) => n + q, 0));
    expect(row.Items.split('\n')).toEqual(lines.map(([slug, q]) => `${q}x ${unit(slug).name} @${unit(slug).price}`));
    expect(s.outbox[0].body).toContain(`To pay (browser): Rs.${payable}`);
    expect(s.outbox[0].body).toContain(`Verified total (server): Rs.${payable}`);
    expect(s.outbox[0].subject).toContain(sent.ref);
  });
}

// ---- text in every shape lands unchanged ----
const LONG = 'लांब टीप '.repeat(300).trim(); // 2699 characters
for (const [what, input] of [
  ['curly apostrophe', { name: 'D’Souza', note: 'it’s “fine” ‘ok’' }],
  ['Marathi with a zero-width joiner', { name: 'सूर्‍यवंशी', note: 'हो 🧶 रंग: लाल' }],
  ['Tamil name, emoji address', { name: 'கார்த்திக்', address: '4/12 Mill Road 🏠, Kothrud\nNear the temple' }],
  ['a long note (2.7k characters)', { note: LONG }],
  ['a note that starts like a formula', { note: '=HYPERLINK("https://example.invalid","x")' }],
  ['an address that starts with a plus', { address: '+4 Test Lane, Kothrud, Pune' }],
]) {
  test(`FIX-1-data: ${what} is stored exactly and appears in the owner's email`, async ({ page, request }) => {
    await openCart(page, [['flower-rakhi-red-mustard', 2]]);
    const typed = { name: 'UAT Tester', address: '12 Test Lane, Kothrud', note: '', ...input };
    await fill(page, typed);
    await page.locator('#submit-btn').click();
    await expect.poll(async () => (await state(request)).orders.length).toBe(1);
    const s = await state(request);
    const row = s.orders[0];
    expect(row.Name).toBe(typed.name);
    expect(row.Address).toBe(`${typed.address}, Pune, Maharashtra`);
    expect(row.Note).toBe(typed.note);
    expect(s.outbox[0].body).toContain(`Name:    ${typed.name}`);
    if (typed.note) expect(s.outbox[0].body).toContain(`Note:    ${typed.note}`);
    for (const v of Object.values(row)) expect(String(v)).not.toMatch(/^#FORMULA!/);
  });
}

// ---- phones, every way a customer pastes one ----
for (const [pasted, ok] of [
  ['+91-90000-00001', true],
  ['(+91) 90000 00001', true],
  ['090000 00001', true],
  ['+91 90000 00001 ', true],
  ['Phone: 90000 00001', true],
  ['+91‏ 90000 00001', true], // a stray right-to-left mark from a contacts app
  ['0091 90000 00001', true], // international dialling prefix
  ['+91 (0) 90000 00001', true], // "(0)" trunk digit as written on some cards
  ['९०००००००००१', true], // Devanagari digits
]) {
  test(`FIX-1-data: a pasted phone ${JSON.stringify(pasted)} ${ok ? 'is read as 9000000001' : 'is refused'}`, async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
    if (['0091 90000 00001', '+91 (0) 90000 00001', '९०००००००००१'].includes(pasted))
      test.fail(true, 'Minor finding FIX-1-data-M1: the form says "Enter a valid 10-digit Indian mobile number" instead of reading this form. Remove this line when fixed.');
    await openCart(page, [['flower-rakhi-red-mustard', 2]]);
    await fill(page, { phone: '' });
    await page.locator('input[name="phone"]').focus();
    await page.keyboard.insertText(pasted);
    await page.locator('#submit-btn').click();
    await expect.poll(async () => (await state(request)).orders[0]?.Phone ?? (await page.locator('#err-phone').isVisible() ? 'ERROR SHOWN' : ''), { timeout: 5000 }).toBe('+919000000001');
  });
}

// ---- "I've paid" belongs to the order on the screen, not to the newest one in storage ----
test('FIX-1-data-F1: tapping "I\'ve paid" in one tab must not mark another tab\'s order as claimed', async ({ browser, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
  const ctx = await browser.newContext({ ...testInfo.project.use });
  const route = (p) => p.route('https://api.postalpincode.in/**', (r) => r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }));
  const one = await ctx.newPage();
  await route(one);
  await openCart(one, [['flower-rakhi-red-mustard', 2]]);
  await fill(one, { name: 'UAT Order One' });
  await one.locator('#submit-btn').click();
  await expect(one.locator('#pay-section')).toBeVisible();

  const two = await ctx.newPage(); // same browser, second tab: a second order while the first is open
  await route(two);
  await openCart(two, [['flower-rakhi-red-mustard', 3]]);
  await fill(two, { name: 'UAT Order Two' });
  await two.locator('#submit-btn').click();
  await expect(two.locator('#pay-section')).toBeVisible();
  await expect.poll(async () => (await state(request)).orders.length).toBe(2);

  await one.locator('#ive-paid').click(); // tab one claims order ONE
  await expect.poll(async () => (await state(request)).orders.find((r) => r.Name === 'UAT Order One').Status).toBe('CLAIMED PAID');
  const rows = (await state(request)).orders;
  expect(rows.find((r) => r.Name === 'UAT Order Two').Status).toBe('NEW'); // the server is right

  const three = await ctx.newPage(); // the customer reopens the shop: what does the device say about order TWO?
  await three.goto('/cart/', { waitUntil: 'networkidle' });
  const thankYouShownForUnclaimedOrder = await three.locator('#placed').isVisible();
  expect(thankYouShownForUnclaimedOrder, 'order Two was never claimed, yet the device shows its thank-you screen and hides the pay button').toBe(false);
  await ctx.close();
});

// ---- wildcard round 1 (flows): big bag, same item twice, pincode lookup down, dark + reduced motion + slow network ----
test('FIX-1-data: a bag with every product in it (25 lines) is recorded line by line with the right total', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
  const live = CATALOG.filter((p) => p.status !== 'sold_out' && Number.isFinite(p.price));
  const lines = live.map((p, i) => [p.slug, 1 + (i % 3)]);
  await openCart(page, lines);
  const sub = lines.reduce((s, [slug, q]) => s + unit(slug).price * q, 0);
  const payable = Math.ceil(sub * 0.8);
  expect(rupees(await page.locator('#total').innerText())).toBe(payable);
  await fill(page);
  await page.locator('#submit-btn').click();
  await expect.poll(async () => (await state(request)).orders.length).toBe(1);
  const s = await state(request);
  const row = s.orders[0];
  expect(row.Items.split('\n').length).toBe(lines.length);
  expect(Number(row['Item Count'])).toBe(lines.reduce((n, [, q]) => n + q, 0));
  expect(Number(row['Subtotal (INR)'])).toBe(sub);
  expect(Number(row['Verified Total'])).toBe(payable);
  expect(row['Match?']).toBe('YES');
  expect(s.outbox[0].body.split('\n').filter((l) => /^ {2}\d+x /.test(l)).length).toBe(lines.length);
});

test('FIX-1-data: the same product added twice is one line with the summed quantity', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
  await page.goto('/products/flower-rakhi-red-mustard/', { waitUntil: 'networkidle' });
  await page.fill('#qty', '2');
  await page.locator('#add-btn').click();
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await fill(page);
  await page.locator('#submit-btn').click();
  await expect.poll(async () => (await state(request)).orders.length).toBe(1);
  const row = (await state(request)).orders[0];
  expect(row.Items).toBe(`4x ${unit('flower-rakhi-red-mustard').name} @72`);
  expect(Number(row['Item Count'])).toBe(4);
});

test('FIX-1-data: pincode lookup down: a typed Devanagari city is recorded, no state, nothing breaks', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
  await page.unroute('https://api.postalpincode.in/**');
  await page.route('https://api.postalpincode.in/**', (route) => route.abort('internetdisconnected'));
  await openCart(page, [['flower-rakhi-red-mustard', 2]]);
  await page.fill('input[name="name"]', 'UAT Tester');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toBeEnabled({ timeout: 8000 });
  await page.fill('input[name="city"]', 'पुणे');
  await page.locator('#submit-btn').click();
  await expect.poll(async () => (await state(request)).orders.length).toBe(1);
  const s = await state(request);
  expect(s.orders[0].Address).toBe('12 Test Lane, Kothrud, पुणे');
  expect(s.outbox[0].body).toContain('Address: 12 Test Lane, Kothrud, पुणे');
});

test.describe('dark mode, reduced motion, Fast 3G', () => {
  test.use({ colorScheme: 'dark', reducedMotion: 'reduce' });
  test('FIX-1-data: one honest order still lands once and "I\'ve paid" hits the same row', async ({ page, request, context }, testInfo) => {
    test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 562, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await openCart(page, [['flower-rakhi-red-mustard', 7]]);
    await fill(page, { name: 'सुहास जयभाये', note: 'लाल रंग 🧶' });
    await page.locator('#submit-btn').click();
    await expect(page.locator('#pay-section')).toBeVisible({ timeout: 30000 });
    await expect.poll(async () => (await state(request)).orders.length, { timeout: 30000 }).toBe(1);
    await page.locator('#ive-paid').click();
    await expect.poll(async () => (await state(request)).orders[0].Status, { timeout: 30000 }).toBe('CLAIMED PAID');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#placed')).toBeVisible();
    const s = await state(request);
    expect(s.orders.length).toBe(1);
    expect(s.outbox.length).toBe(1);
    expect(s.orders[0]['Match?']).toBe('YES');
    expect(Number(s.orders[0]['To Pay (client)'])).toBe(404);
  });
});

test('FIX-1-data: a quantity of 1000 is a normal order, a bag holding 1001 is cut to 1000 before ordering', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
  // The order script flags 1001 (tests/uat/fix1-breaker-server.test.mjs); the page no longer lets it through.
  for (const [seeded, qty, match] of [[1000, 1000, 'YES'], [1001, 1000, 'YES']]) {
    await request.post(`${FAKE}/__reset`);
    await page.evaluate(() => sessionStorage.clear()).catch(() => {});
    const p = await page.context().newPage();
    await p.route('https://api.postalpincode.in/**', (r) => r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }));
    await openCart(p, [['flower-rakhi-red-mustard', seeded]]);
    const payable = Math.ceil(72 * qty * 0.8);
    expect(rupees(await p.locator('#total').innerText())).toBe(payable);
    await fill(p);
    await p.locator('#submit-btn').click();
    await expect.poll(async () => (await state(request)).orders.length).toBe(1);
    const s = await state(request);
    expect(s.orders[0]['Match?']).toBe(match);
    expect(Number(s.orders[0]['To Pay (client)'])).toBe(payable);
    await p.close();
  }
});

// ---- impatient buyer on iPhone, slow backend: one tap, one order ----
test('FIX-1-data: double tap on Place order and an early reload record exactly one order', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'iphone', 'iPhone WebKit only');
  await request.get(`${FAKE}/__delay?ms=5000`);
  await openCart(page, [['flower-rakhi-red-mustard', 2]]);
  await fill(page);
  await page.locator('#submit-btn').dblclick();
  await expect(page.locator('#pay-section')).toBeVisible();
  const ref = (await page.locator('#pay-ref').innerText()).replace('#', '');
  await page.reload({ waitUntil: 'networkidle' }); // leaves mid-payment and comes back
  await expect(page.locator('#pay-section')).toBeVisible();
  expect((await page.locator('#pay-ref').innerText()).replace('#', '')).toBe(ref);
  await page.locator('#ive-paid').dblclick();
  await expect.poll(async () => (await state(request)).orders[0]?.Status, { timeout: 15000 }).toBe('CLAIMED PAID');
  const s = await state(request);
  expect(s.orders.length).toBe(1);
  expect(s.orders[0]['Order Ref']).toBe(ref);
  expect(s.outbox.length).toBe(1);
  await request.get(`${FAKE}/__delay?ms=0`);
});
