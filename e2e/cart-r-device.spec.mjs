// CART-R device tester: the money on the restyled cart, under real customer conditions.
// For every cart: number shown = number sent to the (fake) Apps Script = UPI link amount = sheet row.
// Run: TK_UAT_SLOT=5 npx playwright test e2e/cart-r-device.spec.mjs --project=android-small
// Lines printed as "MONEY {...}" are the proof for work/CART-R/tests/device.md.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));
// Independent re-derivation from src/config/site.mjs (coupon 20% from 500, ceil) and src/lib/pricing.ts.
const expectedTotal = (sub) => (sub >= 500 ? Math.ceil(sub * 0.8) : sub);
// pricing.json holds the list price; the customer pays ceil(price x (1 - discount%)) (src/lib/pricing.ts).
const unit = (p) => (p.discountPercent > 0 ? Math.ceil(p.price * (1 - p.discountPercent / 100)) : p.price);

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

async function seed(page, request, plan, extra = []) {
  const pricing = await (await request.get('/pricing.json')).json();
  const avail = pricing.products.filter((p) => p.status === 'available');
  const items = plan.map(([idx, qty]) => {
    const p = avail[idx % avail.length];
    return { slug: p.slug, name: p.name || p.slug, price: unit(p), qty };
  });
  const all = [...items, ...extra];
  await page.addInitScript((v) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('tk_cart_v1', JSON.stringify(v));
      sessionStorage.setItem('seeded', '1');
    }
  }, all);
  return { items: all, pricing };
}

async function fillAndSubmit(page) {
  await page.fill('input[name="name"]', 'UAT Tester');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
}

function watchPosts(page) {
  const posts = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().startsWith(FAKE)) {
      let body = {};
      try { body = JSON.parse(r.postData() || '{}'); } catch { /* not JSON */ }
      posts.push(body);
    }
  });
  return posts;
}

async function state(request) {
  return (await (await request.get(`${FAKE}/api/state`)).json());
}

async function readAll(page, request, posts, label, expectSub) {
  const shown = rupees(await page.locator('#total').innerText());
  await fillAndSubmit(page);
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  await expect.poll(async () => (await state(request)).orders.length).toBe(1);
  const row = (await state(request)).orders[0];
  const href = (await page.locator('#upi-btn').getAttribute('href')) || '';
  const upiAm = Number(new URLSearchParams(href.split('?')[1] || '').get('am'));
  const sent = posts.find((p) => p.payable !== undefined) || {};
  const out = {
    label,
    shown,
    sentPayable: sent.payable,
    sentSubtotal: sent.subtotal,
    payScreen: rupees(await page.locator('#pay-amount').innerText()),
    upiLink: upiAm,
    sheet: Number(row['To Pay (client)']),
    match: row['Match?'],
    expected: expectSub === undefined ? undefined : expectedTotal(expectSub),
  };
  console.log('MONEY ' + JSON.stringify(out));
  expect([out.sentPayable, out.payScreen, out.upiLink, out.sheet]).toEqual([shown, shown, shown, shown]);
  expect(out.match).toBe('YES');
  if (out.expected !== undefined) expect(shown).toBe(out.expected);
  return out;
}

const price = (pricing, i) => unit(pricing.products.filter((p) => p.status === 'available')[i]);

test('money: one item', async ({ page, request }) => {
  const posts = watchPosts(page);
  const { pricing } = await seed(page, request, [[0, 1]]);
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  await readAll(page, request, posts, 'one', price(pricing, 0));
});

test('money: three items, first quantity changed to 2', async ({ page, request }) => {
  const posts = watchPosts(page);
  const { pricing } = await seed(page, request, [[0, 1], [1, 1], [2, 1]]);
  await page.goto('/cart/');
  await page.locator('input.qty').first().fill('2');
  await page.locator('input.qty').first().blur();
  await page.waitForTimeout(300);
  await readAll(page, request, posts, 'three-qty2', price(pricing, 0) * 2 + price(pricing, 1) + price(pricing, 2));
});

test('money: coupon cart', async ({ page, request }) => {
  const posts = watchPosts(page);
  const { pricing } = await seed(page, request, [[0, 4], [1, 2]]);
  await page.goto('/cart/');
  await readAll(page, request, posts, 'coupon', price(pricing, 0) * 4 + price(pricing, 1) * 2);
});

test('money: just under and just over the coupon line, and a big cart (shipping is free in site.mjs at every size)', async ({ page, request }) => {
  const { pricing } = await seed(page, request, [[0, 3]]); // 3 x 162 = 486, under 500
  await page.goto('/cart/');
  const sub = price(pricing, 0) * 3;
  const shown = rupees(await page.locator('#total').innerText());
  console.log('MONEY ' + JSON.stringify({ label: 'under-line', sub, shown, shipping: (await page.locator('#shipping').innerText()).replace(/\s+/g, ' '), couponRow: await page.locator('#coupon-row').isVisible() }));
  expect(shown).toBe(expectedTotal(sub));
  await page.locator('input.qty').first().fill('4'); // 648: over
  await page.waitForTimeout(200);
  const shown2 = rupees(await page.locator('#total').innerText());
  console.log('MONEY ' + JSON.stringify({ label: 'over-line', sub: price(pricing, 0) * 4, shown: shown2, shipping: (await page.locator('#shipping').innerText()).replace(/\s+/g, ' ') }));
  expect(shown2).toBe(expectedTotal(price(pricing, 0) * 4));
  await page.locator('input.qty').first().fill('900');
  await page.waitForTimeout(200);
  expect(rupees(await page.locator('#total').innerText())).toBe(expectedTotal(price(pricing, 0) * 900));
});

test('money: quantity typed as 3 stays 3; 0 and negative never become a charge', async ({ page, request }) => {
  const { pricing } = await seed(page, request, [[0, 1]]);
  await page.goto('/cart/');
  const q = page.locator('input.qty').first();
  await q.click();
  await q.fill('');
  await page.keyboard.type('3');
  await q.blur();
  await expect(q).toHaveValue('3');
  expect(rupees(await page.locator('#total').innerText())).toBe(expectedTotal(price(pricing, 0) * 3));
  for (const v of ['0', '-2', '-0', '2.7', '1e2']) {
    await q.fill(v);
    await q.blur();
    const val = await q.inputValue();
    const total = rupees(await page.locator('#total').innerText());
    const sub = rupees(await page.locator('#subtotal').innerText());
    console.log('MONEY ' + JSON.stringify({ label: 'qty-typed ' + v, boxAfterBlur: val, subtotal: sub, total, itemsLeft: await page.locator('input.qty').count() }));
    // the box and the total must tell the same story
    expect(sub).toBe(price(pricing, 0) * Number(val || 1));
  }
});

test('money: stale cart with a sold-out item and an old price', async ({ page, request }) => {
  const posts = watchPosts(page);
  const { pricing } = await seed(page, request, [[0, 1]], [
    { slug: 'pastel-flower-rakhi-blue', name: 'Pastel flower rakhi blue', price: 100, qty: 1 },
  ]);
  // an old price on a real item
  await page.addInitScript(() => {
    const v = JSON.parse(localStorage.getItem('tk_cart_v1') || '[]');
    if (v[0] && !sessionStorage.getItem('stale')) { v[0].price = 1; sessionStorage.setItem('stale', '1'); localStorage.setItem('tk_cart_v1', JSON.stringify(v)); }
  });
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  console.log('MONEY ' + JSON.stringify({ label: 'stale-note', note: (await page.locator('#cart-note').innerText()).replace(/\s+/g, ' '), rows: await page.locator('#cart-items li').count() }));
  await readAll(page, request, posts, 'stale', price(pricing, 0));
});

test('money: double tap on Place order and Enter twice record one order; reload on the pay screen keeps one', async ({ page, request }) => {
  await seed(page, request, [[0, 1]]);
  await page.goto('/cart/');
  await fillAndSubmit(page);
  await page.locator('#submit-btn').dblclick();
  await page.evaluate(() => { const f = document.getElementById('checkout-form'); f.requestSubmit(); f.requestSubmit(); });
  await expect(page.locator('#pay-section')).toBeVisible();
  await page.waitForTimeout(800);
  expect((await state(request)).orders.length).toBe(1);
  const before = rupees(await page.locator('#pay-amount').innerText());
  await page.reload();
  await expect(page.locator('#pay-section')).toBeVisible();
  const after = rupees(await page.locator('#pay-amount').innerText());
  await page.waitForTimeout(500);
  const s = await state(request);
  console.log('MONEY ' + JSON.stringify({ label: 'dbl+reload', orders: s.orders.length, before, after, outbox: s.outbox.length }));
  expect(s.orders.length).toBe(1);
  expect(after).toBe(before);
  expect(s.outbox.length).toBe(1);
});
