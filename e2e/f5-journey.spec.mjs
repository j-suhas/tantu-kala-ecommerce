// F-5 journey tester: product page, bag and pay screen after the rounding change in priceInfo.
// A new customer, a returning customer with an old bag, the edge of the 20% offer, Back, reload,
// remove and add again, very large amounts at 320 px and 200% text, and two wildcard rounds.
//   TK_UAT_SLOT=7 npx playwright test e2e/f5-journey.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const PHONE = '90000' + '00001'; // not a real number
const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));
const text = async (page, sel) => rupees(await page.locator(sel).innerText());
const state = async (request) => (await request.get(`${FAKE}/api/state`)).json();

/** Percent off, rounded up, with whole numbers only. Written apart from the site's own function. */
const up = (amount, percent) => {
  const h = amount * (100 - percent);
  return (h - (h % 100)) / 100 + (h % 100 ? 1 : 0);
};

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (r) =>
    r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

/** Live prices, the offer line, and the total worked out here for a list of [product, qty]. */
async function shop(request) {
  const feed = await (await request.get('/pricing.json')).json();
  const items = feed.products
    .filter((p) => p.status !== 'sold_out')
    .map((p) => ({ slug: p.slug, name: p.name, unit: up(p.price, p.discountPercent) }));
  const tier = [...feed.coupons.autoOrderValue].sort((a, b) => a.minSubtotal - b.minSubtotal)[0];
  const sum = (bag) => bag.reduce((n, [p, q]) => n + p.unit * q, 0);
  const total = (bag) => {
    const sub = sum(bag);
    const free = feed.shipping.freeAbove && sub >= feed.shipping.freeAbove;
    return up(sub, sub >= tier.minSubtotal ? tier.percentOff : 0) + (free ? 0 : feed.shipping.flat);
  };
  return { items, tier, sum, total };
}

/** The two-product bags closest to the offer line: just under, and on it or just over. */
function edges({ items, tier }) {
  let under = null;
  let over = null;
  for (const a of items)
    for (const b of items)
      if (a !== b)
        for (let x = 1; x <= 6; x++)
          for (let y = 1; y <= 6; y++) {
            const s = a.unit * x + b.unit * y;
            if (s < tier.minSubtotal && (!under || s > under.s)) under = { s, bag: [[a, x], [b, y]] };
            if (s >= tier.minSubtotal && (!over || s < over.s)) over = { s, bag: [[a, x], [b, y]] };
          }
  return { under, over };
}

async function addFromPage(page, product, qty) {
  await page.goto(`/products/${product.slug}/`, { waitUntil: 'networkidle' });
  expect(await text(page, '.price.lg .now'), 'price on the product page').toBe(product.unit);
  for (let i = 1; i < qty; i++) await page.locator('#qty-inc').click();
  await expect(page.locator('#qty')).toHaveValue(String(qty));
  await page.locator('#add-btn').click();
}

async function expectBag(page, s, bag, why) {
  const want = { rows: bag.map(([p]) => p.unit), qty: bag.map(([, q]) => String(q)), sub: s.sum(bag), total: s.total(bag) };
  await expect(page.locator('.ct-row'), why).toHaveCount(bag.length);
  await expect.poll(() => text(page, '#total'), why).toBe(want.total);
  expect((await page.locator('.ct-row-price').allInnerTexts()).map(rupees), why).toEqual(want.rows);
  expect(await page.locator('.ct-row input.qty').evaluateAll((els) => els.map((e) => e.value)), why).toEqual(want.qty);
  expect(await text(page, '#subtotal'), why).toBe(want.sub);
  expect(await text(page, '#submit-total'), why).toBe(want.total);
  const offer = want.sub >= s.tier.minSubtotal;
  await expect(page.locator('#coupon-row'), why).toBeVisible({ visible: offer });
  await expect(page.locator('#coupon-nudge'), why).toBeVisible({ visible: !offer });
  if (!offer) expect(rupees((await page.locator('#coupon-nudge').innerText()).split(' more ')[0]), why).toBe(s.tier.minSubtotal - want.sub);
  console.log(`BAG ${why}: ${want.rows.map((r, i) => `${want.qty[i]}x${r}`).join(' + ')} = ${want.sub}, to pay ${want.total}`);
  return want.total;
}

async function fillForm(page) {
  await page.fill('input[name="name"]', 'UAT Journey');
  await page.fill('input[name="phone"]', PHONE);
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
}

async function expectPayScreen(page, total, why) {
  await expect(page.locator('#pay-active'), why).toBeVisible();
  for (const id of ['#pay-amount', '#pay-amount-2']) expect(await text(page, id), `${why} ${id}`).toBe(total);
  expect(rupees(await page.locator('#pay-amount-3').textContent()), why).toBe(total);
  const upi = new URL(await page.locator('#upi-btn').getAttribute('href'));
  expect(Number(upi.searchParams.get('am')), `${why} UPI link`).toBe(total);
}

async function expectOneRow(request, total) {
  await expect.poll(async () => (await state(request)).orders.length).toBe(1);
  const { orders, outbox } = await state(request);
  expect(Number(orders[0]['To Pay (client)'])).toBe(total);
  expect(Number(orders[0]['Verified Total'])).toBe(total);
  expect(orders[0]['Match?']).toBe('YES');
  expect(outbox.length).toBe(1);
  return orders[0];
}

test('new customer: both sides of the offer line, Back, reload, remove and add again, then pay', async ({ page, request }) => {
  test.setTimeout(120_000);
  const s = await shop(request);
  const { under, over } = edges(s);

  // Home, then a card: the card, the page and the bag show one price.
  await page.goto('/', { waitUntil: 'networkidle' });
  const card = page.locator('[data-testid="product-card"]:not([data-status="sold-out"])').first();
  const cardPrice = rupees((await card.locator('.sh-price').innerText()).match(/₹\s?[\d,]+/)[0]);
  await card.locator('a').click();
  await expect(page.locator('#add-btn')).toBeVisible();
  expect(await text(page, '.price.lg .now')).toBe(cardPrice);

  for (const [p, q] of under.bag) await addFromPage(page, p, q);
  await page.locator('.cart-link').click();
  await expectBag(page, s, under.bag, 'just under the offer');

  // Back to the product and forward again; then a reload.
  await page.goBack({ waitUntil: 'networkidle' });
  await expect(page.locator('#add-btn')).toBeVisible();
  await page.goForward({ waitUntil: 'networkidle' });
  await expectBag(page, s, under.bag, 'after Back and forward');
  await page.reload({ waitUntil: 'networkidle' });
  await expectBag(page, s, under.bag, 'after a reload');

  // One more piece crosses the line; one fewer brings the old total back.
  const [[a, x], [b, y]] = under.bag;
  const qtyA = page.locator('.ct-row input.qty').first();
  await qtyA.fill(String(x + 1));
  await expectBag(page, s, [[a, x + 1], [b, y]], 'one more piece');
  await qtyA.fill(String(x));
  await expectBag(page, s, under.bag, 'one fewer again');

  // Remove one line, add it again from its page: same total, and it is one line.
  await page.locator('.ct-row .remove').first().click();
  await expectBag(page, s, [[b, y]], 'after Remove');
  await addFromPage(page, a, x);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  await expectBag(page, s, [[b, y], [a, x]], 'added again');

  // Empty it, then the closest bag on the other side of the line.
  for (let i = 0; i < 2; i++) await page.locator('.ct-row .remove').first().click();
  await expect(page.locator('#empty')).toBeVisible();
  for (const [p, q] of over.bag) await addFromPage(page, p, q);
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  const total = await expectBag(page, s, over.bag, 'on or just over the offer');

  await fillForm(page);
  await page.locator('#submit-btn').click();
  await expectPayScreen(page, total, 'pay screen');
  const row = await expectOneRow(request, total);

  await page.reload({ waitUntil: 'networkidle' });
  await expectPayScreen(page, total, 'pay screen after a reload');
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.goBack({ waitUntil: 'networkidle' });
  await expectPayScreen(page, total, 'pay screen after leaving and Back');
  await expect(page.locator('#ive-paid')).toBeEnabled();
  await page.locator('#ive-paid').click();
  await expect.poll(async () => (await state(request)).orders[0].Status).toBe('CLAIMED PAID');
  expect((await state(request)).orders.length).toBe(1);
  console.log('ORDER', JSON.stringify({ total, toPay: row['To Pay (client)'], verified: row['Verified Total'], match: row['Match?'] }));
});

test('returning customer: an old bag is repriced, says so, and is charged at today\'s price', async ({ page, request }) => {
  const s = await shop(request);
  const { over } = edges(s);
  const [[a, x], [b, y]] = over.bag;
  await page.goto('/about/');
  // ₹1 too high (the old rounding), ₹1 too low (a bag that would sit under the line), and a piece that is gone.
  await page.evaluate(
    (v) => localStorage.setItem('tk_cart_v1', JSON.stringify(v)),
    [
      { slug: a.slug, name: a.name, price: a.unit + 1, qty: x },
      { slug: b.slug, name: b.name, price: b.unit - 1, qty: y },
      { slug: 'uat-piece-that-is-gone', name: 'UAT gone piece', price: 150, qty: 2 },
    ],
  );
  await page.goto('/cart/', { waitUntil: 'networkidle' });
  const total = await expectBag(page, s, over.bag, 'old bag');
  const note = await page.locator('#cart-note').innerText();
  console.log('NOTE', note.replace(/\s+/g, ' '));
  expect(note).toContain(`${a.name} now costs ₹${a.unit} each (it was ₹${a.unit + 1}).`);
  expect(note).toContain(`${b.name} now costs ₹${b.unit} each (it was ₹${b.unit - 1}).`);
  expect(note).toContain('UAT gone piece is no longer available');
  await page.reload({ waitUntil: 'networkidle' });
  await expectBag(page, s, over.bag, 'old bag after a reload');
  await fillForm(page);
  await page.locator('#submit-btn').click();
  await expectPayScreen(page, total, 'old bag');
  await expectOneRow(request, total);
});

/** Amounts that run past the screen, are cut by a box, or a number box too narrow for its number. */
function cutAmounts(ids) {
  const out = [];
  const w = document.documentElement.clientWidth;
  const footer = document.querySelector('.site-footer'); // known: CART-R-DEV-1
  if (footer) footer.style.display = 'none';
  if (document.documentElement.scrollWidth > w) out.push(`page is ${document.documentElement.scrollWidth} wide on a ${w} screen`);
  const els = ids.flatMap((s) => [...document.querySelectorAll(s)]).filter((e) => e.getClientRects().length);
  if (!els.length) out.push('no amounts found');
  for (const el of els) {
    const what = `${el.id || el.className} "${(el.value ?? el.textContent).trim().slice(0, 40)}"`;
    if (el.tagName === 'INPUT') {
      const cs = getComputedStyle(el);
      const c = document.createElement('canvas').getContext('2d');
      c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      // offsetWidth, because clientWidth leaves out the up and down arrows that phones don't draw
      const room = el.offsetWidth - ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((n, k) => n + parseFloat(cs[k]), 0);
      const need = c.measureText(el.value).width;
      if (need > room + 1) out.push(`${what} needs ${Math.ceil(need)} px, has ${Math.floor(room)}`);
      continue;
    }
    const range = document.createRange();
    range.selectNodeContents(el);
    for (const r of range.getClientRects()) {
      if (r.right > w + 1 || r.left < -1) out.push(`${what} runs past the screen`);
      for (let a = el; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
        const b = a.getBoundingClientRect();
        if (r.right > b.right + 1 || r.left < b.left - 1 || r.bottom > b.bottom + 1 || r.top < b.top - 1) out.push(`${what} is cut by ${a.className}`);
      }
    }
  }
  if (footer) footer.style.display = '';
  return [...new Set(out)];
}
const BAG_AMOUNTS = ['.ct-row-price', '.ct-row input.qty', '#subtotal', '#coupon-label', '#coupon-amount', '#shipping', '#total', '#submit-total', '#coupon-nudge'];
const PAY_AMOUNTS = ['#pay-amount', '#pay-amount-2', '#pay-amount-3', '#pay-ref'];

for (const [size, qty] of [['small', 2], ['large', 1000]]) {
  test(`a ${size} amount is never cut off: own width and 320 px, 100% and 200% text`, async ({ page, request }) => {
    const s = await shop(request);
    const dear = [...s.items].sort((a, b) => b.unit - a.unit).slice(0, 2);
    const bag = [[dear[0], qty], [dear[1], qty]];
    await page.goto('/about/');
    await page.evaluate(
      (v) => localStorage.setItem('tk_cart_v1', JSON.stringify(v)),
      bag.map(([p, q]) => ({ slug: p.slug, name: p.name, price: p.unit, qty: q })),
    );
    await page.goto('/cart/', { waitUntil: 'networkidle' });
    const total = await expectBag(page, s, bag, size);
    const own = page.viewportSize();
    const found = {};
    const look = async (screen, ids) => {
      for (const width of [own.width, 320])
        for (const zoom of [100, 200]) {
          await page.setViewportSize({ width, height: own.height });
          await page.evaluate((z) => (document.documentElement.style.fontSize = `${z}%`), zoom);
          await page.waitForTimeout(150);
          const cut = await page.evaluate(cutAmounts, ids);
          if (cut.length) found[`${screen} ${width}px ${zoom}%`] = cut;
        }
      await page.setViewportSize(own);
      await page.evaluate(() => (document.documentElement.style.fontSize = ''));
    };
    await look('bag', BAG_AMOUNTS);
    await fillForm(page);
    await page.locator('#submit-btn').click();
    await expectPayScreen(page, total, size);
    await look('pay', PAY_AMOUNTS);
    console.log('CUT', size, JSON.stringify(found));
    expect(found).toEqual({});
  });
}

test.describe('wildcards: Samsung Internet user agent, 360x780, offline after submit', () => {
  test.use({
    viewport: { width: 360, height: 780 },
    userAgent:
      'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36',
  });
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'android-small', 'the drawn device only');
  });

  test('attack, first-time buyer from a reel: a cheaper price on the button is put right, and one in storage stops the order', async ({ page, request, context }) => {
    const s = await shop(request);
    const p = s.items[0];
    await page.goto(`/products/${p.slug}/?utm_source=instagram&utm_medium=reel`, { waitUntil: 'networkidle' });
    await page.evaluate(() => (document.getElementById('add-btn').dataset.price = '1'));
    await page.locator('#add-btn').dblclick();
    await page.goto('/cart/', { waitUntil: 'networkidle' });
    let total = await expectBag(page, s, [[p, 2]], 'button price changed to 1, double tap');
    // Storage is changed under the open page, without an event: the order must not go out at the old or a false total.
    await fillForm(page);
    await page.evaluate(() => {
      const v = JSON.parse(localStorage.getItem('tk_cart_v1'));
      v[0].price = 1;
      localStorage.setItem('tk_cart_v1', JSON.stringify(v));
    });
    await page.locator('#submit-btn').click();
    await expect(page.locator('#cart-note')).toContainText('Your cart changed');
    await expect(page.locator('#pay-section')).toBeHidden();
    console.log('TAMPER shown', await page.locator('#total').innerText());
    await page.reload({ waitUntil: 'networkidle' });
    total = await expectBag(page, s, [[p, 2]], 'after a reload');
    await fillForm(page);
    await page.locator('#submit-btn').click();
    await expectPayScreen(page, total, 'attack');
    await expectOneRow(request, total);
    await context.setOffline(true);
    await expect(page.locator('#ive-paid')).toBeEnabled();
    await page.locator('#ive-paid').click();
    await expect(page.locator('#placed')).toBeVisible();
    expect(await page.locator('#placed-summary').innerText()).toContain(`₹${total}`);
    await context.setOffline(false);
    await page.waitForTimeout(1500);
    console.log('OFFLINE CLAIM status', (await state(request)).orders[0].Status);
  });

  test('devices, bulk buyer: 25 pieces, slow phone, landscape, then offline', async ({ page, request, context }) => {
    test.setTimeout(90_000);
    const s = await shop(request);
    const p = s.items[1];
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(`/products/${p.slug}/`, { waitUntil: 'networkidle' });
    await page.fill('#qty', '25');
    await page.locator('#add-btn').click();
    await page.goto('/cart/', { waitUntil: 'networkidle' });
    const total = await expectBag(page, s, [[p, 25]], '25 pieces');
    await page.setViewportSize({ width: 780, height: 360 });
    expect(await page.evaluate(cutAmounts, BAG_AMOUNTS)).toEqual([]);
    await page.setViewportSize({ width: 360, height: 780 });
    await fillForm(page);
    await page.fill('[name="address"]', '१२ टेस्ट लेन, कोथरूड');
    await page.locator('#submit-btn').click();
    await expectPayScreen(page, total, '25 pieces');
    const row = await expectOneRow(request, total);
    expect(Number(row['Item Count'])).toBe(25);
    await context.setOffline(true);
    await expectPayScreen(page, total, 'offline');
    await context.setOffline(false);
    await page.reload({ waitUntil: 'networkidle' });
    await expectPayScreen(page, total, 'back online, reloaded');
    expect((await state(request)).orders.length).toBe(1);
  });
});
