// FIX-1 journey probes (tk-test-journey). Phone sessions: back/forward, refresh, two tabs,
// old bags, returning after a day, the WhatsApp fallback. One 360 px phone.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const PRODUCT = '/products/flower-rakhi-red-mustard/';
const OTHER = '/products/evil-eye-star-rakhi-yellow/';
const CART_KEY = 'tk_cart_v1';
const LAST = 'tk_last_order_v1';
const state = async (request) => (await request.get(`${FAKE}/api/state`)).json();
const cartOf = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]'), CART_KEY);

test.beforeEach(async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', '360 px phone only');
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

async function fillForm(page, { name = 'UAT Tester', phone = '9000000001', address = '12 Test Lane, Kothrud', note = '' } = {}) {
  await page.fill('input[name="name"]', name);
  await page.fill('input[name="phone"]', phone);
  await page.fill('[name="address"]', address);
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  if (note) await page.fill('[name="note"]', note);
}

async function placeOrder(page, opts) {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await fillForm(page, opts);
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-active')).toBeVisible();
}

// J1: the customer types a quantity, leaves the page, comes back with Back. The browser puts the
// number back in the box; the button must add what the box shows.
test('J1: Back to a product page keeps the typed quantity and the Add button agrees with it', async ({ page }) => {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#qty').fill('4');
  await page.locator('a[href="/cart"]').first().click();
  await page.waitForURL(/\/cart/);
  await page.goBack({ waitUntil: 'networkidle' });
  const shown = await page.locator('#qty').inputValue();
  await page.locator('#add-btn').click();
  const qty = (await cartOf(page))[0].qty;
  expect(qty, `box shows ${shown}, cart got ${qty}`).toBe(Number(shown));
});

// J2: same item from the listing and from its page: one line, counts add up, header agrees.
test('J2: the same item added from the listing and the product page is one line with the right count', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  const first = page.locator('.add-to-cart').first();
  const slug = await first.getAttribute('data-slug');
  await first.click();
  await page.goto(`/products/${slug}/`, { waitUntil: 'networkidle' });
  await page.locator('#qty').fill('2');
  await page.locator('#add-btn').click();
  const cart = await cartOf(page);
  expect(cart).toHaveLength(1);
  expect(cart[0].qty).toBe(3);
  await expect(page.locator('#cart-link')).toHaveAttribute('aria-label', 'Cart, 3 items');
});

// J3: removing the last item gives the empty state, the header forgets the count, a reload agrees.
test('J3: removing the last item shows the empty bag and the header count goes', async ({ page }) => {
  test.fail(true, 'Minor finding, see work/FIX-1/tests/journey.md: remove this line when fixed');
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await page.locator('.remove').click();
  await expect(page.locator('#empty')).toBeVisible();
  await expect(page.locator('#cart-count')).toBeHidden();
  await expect(page.locator('#cart-link')).toHaveAttribute('aria-label', 'Cart');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('#empty')).toBeVisible();
});

// J4: two tabs. Tab B changes the bag while tab A is open on the cart.
test('J4: a bag changed in another tab shows up in this tab, total included', async ({ page, context }) => {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  const before = await page.locator('#total').textContent();
  const b = await context.newPage();
  await b.goto(PRODUCT, { waitUntil: 'networkidle' });
  await b.locator('#add-btn').click();
  await expect(page.locator('#cart-items .qty')).toHaveValue('2');
  expect(await page.locator('#total').textContent()).not.toBe(before);
});

// J4b: tab B places the order; tab A (still showing the form) must not stay on a stale form.
test('J4b: an order placed in another tab does not leave this tab on a live form', async ({ page, context }) => {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  const b = await context.newPage();
  await b.route('https://api.postalpincode.in/**', (r) => r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }));
  await b.goto('/cart/', { waitUntil: 'networkidle' });
  await fillForm(b);
  await b.locator('#submit-btn').click();
  await expect(b.locator('#pay-active')).toBeVisible();
  // tab A: the bag is empty now. It should say so, or show the pay screen; never a form that can order nothing.
  await expect(page.locator('#cart-section')).toBeHidden();
  expect((await state(page.request)).orders).toHaveLength(1);
});

// J5: refresh at every step of the order.
test('J5: refresh on the pay screen, after "I have paid", and after Start a new order', async ({ page, request }) => {
  await placeOrder(page);
  const ref = (await page.locator('#pay-ref').textContent()).trim();
  const amt = await page.locator('#pay-amount').textContent();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('#pay-active')).toBeVisible();
  expect((await page.locator('#pay-ref').textContent()).trim()).toBe(ref);
  expect(await page.locator('#pay-amount').textContent()).toBe(amt);
  await page.locator('#ive-paid').click();
  await expect(page.locator('#placed')).toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('#placed')).toBeVisible();
  await expect(page.locator('#pay-active')).toBeHidden();
  const orders = (await state(request)).orders;
  expect(orders).toHaveLength(1);
  expect(orders[0].Status).toBe('CLAIMED PAID');
  await page.locator('#new-order-2').click();
  await page.waitForURL('**/');
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await expect(page.locator('#empty')).toBeVisible();
});

// J6: back and forward around the pay screen.
test('J6: Back out of the pay screen and forward again does not lose the order or record it twice', async ({ page, request }) => {
  await placeOrder(page);
  await page.goBack({ waitUntil: 'networkidle' }); // leaves /cart/ (the pay screen has no history entry)
  await page.goForward({ waitUntil: 'networkidle' });
  await expect(page.locator('#pay-active')).toBeVisible();
  expect((await state(request)).orders).toHaveLength(1);
});

// J7: back after the order, add a second item, return to the cart: customer is not told about
// the unpaid order they just left.
test('J7: an unpaid order is still findable when the customer adds another item', async ({ page }) => {
  test.fail(true, 'Minor finding, see work/FIX-1/tests/journey.md: remove this line when fixed');
  await placeOrder(page);
  await page.goto(OTHER, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  // honest expectation: either the pay screen of the unpaid order stays reachable or the cart says it is a new order
  const pay = await page.locator('#pay-active').isVisible();
  const text = (await page.locator('#cart-section').innerText()).toLowerCase();
  expect(pay || /earlier order|unpaid|already placed/.test(text), 'cart page silently drops the unpaid order').toBe(true);
});

// J8: returning after a day.
test('J8: after 23 h the pay screen is back, after 25 h the customer is told something plain', async ({ page }) => {
  test.fail(true, 'Minor finding, see work/FIX-1/tests/journey.md: remove this line when fixed');
  await placeOrder(page);
  await page.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k)); v.ts = Date.now() - 23 * 3600e3; localStorage.setItem(k, JSON.stringify(v)); }, LAST);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await expect(page.locator('#pay-active')).toBeVisible();
  await page.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k)); v.ts = Date.now() - 25 * 3600e3; localStorage.setItem(k, JSON.stringify(v)); }, LAST);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('#empty')).toBeVisible();
  const text = (await page.locator('#empty').innerText()).toLowerCase();
  expect(text, 'empty bag with no word about an order placed yesterday').toMatch(/order|whatsapp|paid/);
});

// J9: WhatsApp fallback text, Devanagari name, fresh and after a reload.
test('J9: the WhatsApp message carries the ref and the exact total, before and after a reload', async ({ page }) => {
  await placeOrder(page, { name: 'सुहास जयभाये' });
  const total = (await page.locator('#pay-amount').textContent()).replace(/\D/g, '');
  const ref = (await page.locator('#pay-ref').textContent()).trim().replace('#', '');
  const read = async () => decodeURIComponent((await page.locator('#wa-confirm').getAttribute('href')).split('?text=')[1]);
  let msg = await read();
  expect(msg).toContain(ref);
  expect(msg).toContain('सुहास जयभाये');
  expect(msg.replace(/\D/g, '')).toContain(total);
  await page.reload({ waitUntil: 'networkidle' });
  msg = await read();
  expect(msg).toContain(ref);
  expect(msg.replace(/[^\d]/g, '')).toContain(total);
  expect(await page.locator('#wa-confirm').getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
});

// J10: old bag: a sold-out item plus a good one. Note names the item, bag keeps the good one.
test('J10: an old bag with a sold-out item says so by name and keeps the rest', async ({ page }) => {
  await page.addInitScript((k) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem(k, JSON.stringify([
        { slug: 'pastel-flower-rakhi-blue', name: 'Pastel Flower Rakhi Blue', price: 100, qty: 1 },
        { slug: 'flower-rakhi-red-mustard', name: 'Flower Rakhi', price: 1, qty: 2 },
      ]));
      sessionStorage.setItem('seeded', '1');
    }
  }, CART_KEY);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  const note = (await page.locator('#cart-note').innerText());
  expect(note).toContain('Pastel Flower Rakhi Blue');
  expect(note).toMatch(/no longer available/);
  const cart = await cartOf(page);
  expect(cart.map((c) => c.slug)).toEqual(['flower-rakhi-red-mustard']);
  expect(cart[0].qty).toBe(2);
  // the price that was in the old bag (1) is not today's; a note must say it
  expect(note).toMatch(/now costs/);
});

// J11: the note is the only explanation. Reload and it is gone while the bag is different.
test('J11: after a reload the customer still knows why the bag changed', async ({ page }) => {
  test.fail(true, 'Minor finding, see work/FIX-1/tests/journey.md: remove this line when fixed');
  await page.addInitScript((k) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem(k, JSON.stringify([
        { slug: 'flower-rakhi-red-mustard', name: 'Flower Rakhi', price: 1, qty: 1 },
      ]));
      sessionStorage.setItem('seeded', '1');
    }
  }, CART_KEY);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await expect(page.locator('#cart-note')).toContainText('now costs');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('#cart-note'), 'price note vanished on reload; the bag is still the changed one').toContainText('now costs');
});

// J12: an old bag with only a sold-out item AND an unpaid order from earlier today.
test('J12: a bag emptied by the sold-out check still tells the customer why', async ({ page }) => {
  test.fail(true, 'Minor finding, see work/FIX-1/tests/journey.md: remove this line when fixed');
  await page.addInitScript(([k, l]) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem(k, JSON.stringify([{ slug: 'pastel-flower-rakhi-blue', name: 'Pastel Flower Rakhi Blue', price: 100, qty: 1 }]));
      localStorage.setItem(l, JSON.stringify({ ref: 'TK-1712-ABCD', payable: 499, ts: Date.now() - 3600e3 }));
      sessionStorage.setItem('seeded', '1');
    }
  }, [CART_KEY, LAST]);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await expect(page.locator('#cart-note')).toContainText('no longer available');
});

// J13: names. The ones in the brief go through the form; the refusal message is plain.
for (const name of ['கார்த்திக்', 'सूर्‍यवंशी', 'D’Souza', "D'Souza"]) {
  test(`J13: name "${name}" is accepted and recorded as typed`, async ({ page, request }) => {
    await placeOrder(page, { name });
    await expect.poll(async () => (await state(request)).orders[0]?.Name).toBe(name);
  });
}
test('J13b: a name with a comma gets a message that does not blame the letters', async ({ page }) => {
  test.fail(true, 'Minor finding, see work/FIX-1/tests/journey.md: remove this line when fixed');
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await page.fill('input[name="name"]', 'Jaybhaye, Suhas');
  await page.locator('input[name="phone"]').focus();
  const msg = await page.locator('#err-name').innerText();
  expect(msg, 'comma in a name is refused with "letters" wording').not.toMatch(/letters/i);
});

// J14: text a customer might honestly start with a symbol.
test('J14: notes and addresses that start with a symbol are recorded as typed', async ({ page, request }) => {
  await placeOrder(page, { address: '+ 12 Test Lane, Kothrud', note: '- no plastic wrap please' });
  const o = (await state(request)).orders[0];
  expect(o.Address).toContain('+ 12 Test Lane');
  expect(o.Note).toBe('- no plastic wrap please');
  expect(o.Phone).toBe('+919000000001');
});
test('J14b: a note that starts with a quote mark is recorded as typed', async ({ page, request }) => {
  test.fail(true, 'Minor finding, see work/FIX-1/tests/journey.md: remove this line when fixed');
  await placeOrder(page, { note: "'Pastel pink' if possible" });
  const o = (await state(request)).orders[0];
  expect(o.Note).toBe("'Pastel pink' if possible");
});

// J15: impatient double tap on Place order and on I've paid, slow fake.
test('J15: double-tapping Place order on a slow connection records one order', async ({ page, request }) => {
  await request.get(`${FAKE}/__delay?ms=4000`);
  try {
    await page.goto(PRODUCT, { waitUntil: 'networkidle' });
    await page.locator('#add-btn').click();
    await page.goto('/cart/', { waitUntil: 'networkidle' });
    await fillForm(page);
    await page.locator('#submit-btn').dblclick();
    await page.waitForTimeout(1500);
    // the second tap lands on whatever the pay screen puts under the thumb. It must not be a button
    // that says money was paid or that throws the order away.
    const seen = {
      payScreen: await page.locator('#pay-active').isVisible(),
      thankYou: await page.locator('#placed').isVisible(),
      url: page.url(),
      stored: await page.evaluate((k) => localStorage.getItem(k), LAST),
      status: (await state(request)).orders[0]?.Status,
    };
    console.log('J15 after dblclick:', JSON.stringify(seen));
    expect(seen.thankYou, 'thank-you screen shown although nothing was paid').toBe(false);
    await expect(page.locator('#pay-active')).toBeVisible();
    await page.locator('#ive-paid').dblclick();
    await expect.poll(async () => (await state(request)).orders.length, { timeout: 15000 }).toBe(1);
    await expect.poll(async () => (await state(request)).orders[0]?.Status, { timeout: 15000 }).toBe('CLAIMED PAID');
  } finally {
    await request.get(`${FAKE}/__delay?ms=0`);
  }
});

// J16: tap Remove then Place order focus; keyboard.
test('J16: after Remove, focus is not lost to the page top for a keyboard user', async ({ page }) => {
  test.fail(true, 'Minor finding, see work/FIX-1/tests/journey.md: remove this line when fixed');
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto(OTHER, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await page.locator('.remove').first().focus();
  await page.keyboard.press('Enter');
  const tag = await page.evaluate(() => document.activeElement?.tagName);
  expect(tag, 'focus fell back to <body> after Remove').not.toBe('BODY');
});

// J1b: the same, with a plain reload of the product page (the browser puts the typed number back).
test('J1b: reloading a product page does not leave a number in the box that the Add button ignores', async ({ page }) => {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#qty').fill('4');
  await page.reload({ waitUntil: 'networkidle' });
  const shown = await page.locator('#qty').inputValue();
  await page.locator('#add-btn').click();
  const qty = (await cartOf(page))[0].qty;
  expect(qty, `box shows ${shown}, cart got ${qty}`).toBe(Number(shown));
});

// ---- Wildcard 1: perf charter, older relative, Samsung Internet 360x780, long one-line Marathi address ----
test.describe('wildcard 1', () => {
  test.use({
    userAgent: 'Mozilla/5.0 (Linux; Android 13; SAMSUNG SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36',
    viewport: { width: 360, height: 780 },
  });
  test('J17: a Devanagari name and a 260-character one-line Devanagari address arrive whole in the sheet and the email', async ({ page, request }) => {
    const name = 'श्रीमती सुनंदाबाई रामचंद्र कुलकर्णी';
    const address = 'फ्लॅट क्रमांक १२ श्रीगणेश अपार्टमेंट '.repeat(7).trim();
    await page.goto(PRODUCT, { waitUntil: 'networkidle' });
    await page.locator('#qty').fill('3');
    await page.locator('#add-btn').click();
    await page.goto('/cart/', { waitUntil: 'networkidle' });
    await fillForm(page, { name, address });
    await page.locator('#submit-btn').click();
    await expect(page.locator('#pay-active')).toBeVisible();
    await expect.poll(async () => (await state(request)).orders.length).toBe(1);
    const s = await state(request);
    const o = s.orders[0];
    expect(o.Name).toBe(name);
    expect(o.Address).toContain(address);
    expect(o['Match?']).toBe('YES');
    const mail = s.outbox[0];
    expect(mail.body).toContain(name);
    expect(mail.body).toContain(address);
  });

  test('J18: slow recording (5 s) plus a reload and "I have paid" still ends as one CLAIMED PAID row', async ({ page, request }) => {
    await request.get(`${FAKE}/__delay?ms=5000`);
    try {
      await placeOrder(page);
      await page.reload({ waitUntil: 'networkidle' });
      await expect(page.locator('#pay-active')).toBeVisible();
      await page.locator('#ive-paid').click();
      await expect.poll(async () => (await state(request)).orders[0]?.Status, { timeout: 30000 }).toBe('CLAIMED PAID');
      expect((await state(request)).orders).toHaveLength(1);
    } finally {
      await request.get(`${FAKE}/__delay?ms=0`);
    }
  });
});

// ---- Wildcard 2: owner-ops charter, careful buyer, dark mode + reduced motion, 360x800 ----
test.describe('wildcard 2', () => {
  test.use({ colorScheme: 'dark', reducedMotion: 'reduce' });
  test('J19: dark mode and reduced motion: no confetti, text readable, total on the pay screen equals the cart total', async ({ page }) => {
    await page.goto(PRODUCT, { waitUntil: 'networkidle' });
    await page.locator('#qty').fill('2');
    await page.locator('#add-btn').click();
    await page.goto('/cart/', { waitUntil: 'networkidle' });
    const cartTotal = (await page.locator('#total').textContent()).trim();
    await fillForm(page);
    await page.locator('#submit-btn').click();
    await expect(page.locator('#pay-active')).toBeVisible();
    expect((await page.locator('#pay-amount').textContent()).trim()).toBe(cartTotal);
    expect((await page.locator('#pay-amount-2').textContent()).trim()).toBe(cartTotal);
    expect((await page.locator('#pay-amount-3').textContent()).trim()).toBe(cartTotal);
    await page.locator('#ive-paid').click();
    await expect(page.locator('#placed')).toBeVisible();
    const confetti = await page.evaluate(() => [...document.body.children].filter((e) => e.style.position === 'fixed' && e.style.top === '-12px').length);
    expect(confetti).toBe(0);
    await page.screenshot({ path: 'work/FIX-1/tests/shots/j19-dark-thankyou.png' });
  });
});
