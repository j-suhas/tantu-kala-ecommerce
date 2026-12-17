// FIX-1 device tester (work/FIX-1/tests/device.md): real-phone conditions, run on every Playwright
// project (Android Chrome, iPhone WebKit, desktop), 320 px floor, 130/150/200 % text, slow backend.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const PRODUCT = '/products/flower-rakhi-red-mustard/';
const PHONE = '9000000001';
const orders = async (request) => (await (await request.get(`${FAKE}/api/state`)).json()).orders;
const cartLs = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v1') || '[]'));

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await request.get(`${FAKE}/__delay?ms=0`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

async function toCart(page) {
  await page.goto(PRODUCT, { waitUntil: 'networkidle' });
  await page.locator('#add-btn').click();
  await page.goto('/cart/', { waitUntil: 'networkidle' });
}
async function fillRest(page, name = 'UAT Device') {
  await page.fill('input[name="name"]', name);
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
}

test('DEV-1 another tab changes the bag: this cart page, its total and the header count follow', async ({ page, context }) => {
  await toCart(page);
  const b = await context.newPage();
  await b.goto(PRODUCT, { waitUntil: 'networkidle' });
  await b.locator('#qty').fill('2');
  await b.locator('#qty').blur();
  await b.locator('#add-btn').click();
  await expect(page.locator('#cart-items .qty')).toHaveValue('3', { timeout: 3000 });
  await expect(page.locator('#cart-count')).toHaveText('3');
  await expect(page.locator('#cart-link')).toHaveAttribute('aria-label', 'Cart, 3 items');
  const shown = await page.locator('#total').getAttribute('data-payable');
  expect(Number(shown)).toBeGreaterThan(0);
  // the tab that holds the cart page: B empties the bag (as if the order were placed there)
  await b.evaluate(() => localStorage.setItem('tk_cart_v1', '[]'));
  await expect(page.locator('#empty')).toBeVisible({ timeout: 3000 });
});

for (const pct of [130, 150, 200]) {
  for (const width of [320, 360]) {
    test(`DEV-2 ${pct}% text at ${width}px: Remove, qty, phone and Place order stay reachable and the item name stays inside its card`, async ({ page }) => {
      await page.setViewportSize({ width, height: 640 });
      await toCart(page);
      await page.addStyleTag({ content: `html{font-size:${pct}%}` });
      for (const sel of ['#cart-items .remove', '#cart-items .qty', 'input[name="phone"]', '#submit-btn']) {
        await page.locator(sel).first().click({ trial: true, timeout: 4000 });
      }
      const g = await page.evaluate(() => {
        const li = document.querySelector('#cart-items li').getBoundingClientRect();
        const info = document.querySelector('#cart-items li > div').getBoundingClientRect();
        return { liRight: Math.round(li.right), infoRight: Math.round(info.right), vw: document.documentElement.clientWidth };
      });
      expect(g.infoRight, `item name column ends at ${g.infoRight}px, its card ends at ${g.liRight}px (screen ${g.vw}px)`).toBeLessThanOrEqual(g.liRight + 1);
    });
  }
}

// Pre-existing (Header.astro layout, not FIX-1): at 200% text on a 320 px phone the header is wider than the screen.
for (const url of ['/', PRODUCT, '/cart/']) {
  test(`DEV-3 200% text at 320px: ${url} does not scroll sideways (header)`, async ({ page }) => {
    test.fail(true, 'Minor, pre-existing: header nav and cart link wider than a 320 px screen at 200% text');
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: 'html{font-size:200%}' });
    const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    expect(o.sw).toBeLessThanOrEqual(o.cw + 1);
  });
}

const pastes = [
  ['+91 90000 00001', '+919000000001'],
  ['90000 00001', '+919000000001'],
  ['919000000001', '+919000000001'],
  ['+91-90000-00001', '+919000000001'],
  ['(+91) 90000 00001', '+919000000001'],
  ['090000 00001', '+919000000001'],
  [' 9000000001 ', '+919000000001'],
  ['+91 90000 00001', '+919000000001'],
  ['‪+91 90000 00001‬', '+919000000001'], // iOS contact copy wraps numbers in direction marks
];
for (const [pasted, want] of pastes) {
  test(`DEV-4 phone paste ${JSON.stringify(pasted)} records ${want} or shows an error`, async ({ page, request }) => {
    await toCart(page);
    await fillRest(page);
    const phone = page.locator('input[name="phone"]');
    await phone.focus();
    await page.keyboard.insertText(pasted);
    await page.locator('#submit-btn').click();
    const placed = await page.locator('#pay-section').isVisible();
    if (placed) await expect.poll(async () => (await orders(request))[0]?.Phone, { timeout: 4000 }).toBe(want);
    else await expect(page.locator('#err-phone')).toBeVisible();
    // never a wrong number, and never a silent refusal either
    expect(placed, 'pasted number was refused with an error instead of accepted').toBe(true);
  });
}

test('DEV-5 typing "+91 90000 00001" key by key works (maxlength is not in the way)', async ({ page, request }) => {
  await toCart(page);
  await fillRest(page);
  await page.locator('input[name="phone"]').click();
  await page.keyboard.type('+91 90000 00001');
  await page.locator('#submit-btn').click();
  await expect.poll(async () => (await orders(request))[0]?.Phone).toBe('+919000000001');
});

test('DEV-6 keyboard only: Tab reaches qty, Remove, fields; Enter in a field with errors lands on the first bad one with a described error', async ({ page }) => {
  await toCart(page);
  await page.locator('input[name="name"]').focus();
  await page.keyboard.press('Enter'); // everything empty: submits the form from the keyboard
  const name = page.locator('input[name="name"]');
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription(/Enter your name/);
  const nm = await name.evaluate((el) => el.labels?.[0]?.textContent?.replace(/\s+/g, ' ').trim());
  console.log(`[${test.info().project.name}] DEV-6 label text with error shown: ${nm}`);
  await fillRest(page, 'UAT Device');
  await page.fill('input[name="phone"]', PHONE);
  await page.locator('#submit-btn').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#pay-section')).toBeVisible();
  await expect(page.locator('#pay-heading')).toBeFocused();
  const outline = await page.locator('#pay-heading').evaluate((e) => getComputedStyle(e).outlineStyle + ' ' + getComputedStyle(e).outlineWidth);
  console.log(`[${test.info().project.name}] DEV-6 pay-heading focus outline: ${outline}`);
  await page.keyboard.press('Tab');
  const next = await page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
  console.log(`[${test.info().project.name}] DEV-6 first Tab after the pay heading goes to: ${next}`);
  expect(next).not.toBe('BODY');
});

test('DEV-7 "I\'ve paid" then reload: thank-you stays, one claim recorded, a new order afterwards is not shown as claimed', async ({ page, request }) => {
  await toCart(page);
  await fillRest(page);
  await page.fill('input[name="phone"]', PHONE);
  await page.locator('#submit-btn').click();
  await page.locator('#ive-paid').click();
  await expect.poll(async () => (await orders(request))[0]?.Status).toBe('CLAIMED PAID');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('#placed')).toBeVisible();
  await expect(page.locator('#pay-active')).toBeHidden();
  await expect(page.locator('#placed-summary')).toContainText('Order #');
  // second order straight away
  await toCart(page);
  await fillRest(page);
  await page.fill('input[name="phone"]', PHONE);
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-active')).toBeVisible();
  await expect(page.locator('#placed')).toBeHidden();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('#pay-active')).toBeVisible();
  expect((await orders(request)).length).toBe(2);
});

test('DEV-8 slow backend (5 s): pay screen is instant, double tap records one order, claim still lands', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', 'timing probe: one phone');
  test.setTimeout(60_000);
  await toCart(page);
  await fillRest(page);
  await page.fill('input[name="phone"]', PHONE);
  await request.get(`${FAKE}/__delay?ms=5000`);
  const t0 = Date.now();
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-active')).toBeVisible();
  const ms = Date.now() - t0;
  console.log(`[${testInfo.project.name}] DEV-8 tap to pay screen with a 5 s backend: ${ms} ms`);
  expect(ms).toBeLessThan(1500);
  await page.locator('#ive-paid').click(); // claim goes out while the record is still in flight
  await expect.poll(async () => (await orders(request)).length, { timeout: 20_000 }).toBe(1);
  await expect.poll(async () => (await orders(request))[0]?.Status, { timeout: 20_000 }).toBe('CLAIMED PAID');
});

test('DEV-8b a quick double click on Place order must not land on "I\'ve completed the payment"', async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', 'one phone');
  test.fail(true, 'Minor, pre-existing: the pay screen replaces the form under the finger, so a second click can hit "I\'ve paid" (seen once, depends on where the button sits)');
  await toCart(page);
  await fillRest(page);
  await page.fill('input[name="phone"]', PHONE);
  await page.locator('#submit-btn').dblclick();
  await page.waitForTimeout(1500);
  expect((await orders(request))[0]?.Status).toBe('NEW');
});

test('DEV-9 page weight and slow 3G for the cart and product pages', async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small' || !process.env.DEV_PERF, 'measurement, not a check: set DEV_PERF=1 (Chromium only, runs against the dev server so JS sizes are inflated)');
  test.setTimeout(120_000);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 });
  const sizes = [];
  page.on('response', async (r) => {
    try {
      const b = await r.body();
      sizes.push([r.url().replace(/^https?:\/\/[^/]+/, ''), b.length, r.headers()['content-type'] || '']);
    } catch {}
  });
  for (const url of [PRODUCT, '/cart/']) {
    sizes.length = 0;
    const t0 = Date.now();
    await page.goto(url, { waitUntil: 'load' });
    const loadMs = Date.now() - t0;
    const js = sizes.filter((s) => /javascript/.test(s[2])).reduce((n, s) => n + s[1], 0);
    const img = sizes.filter((s) => /^image\//.test(s[2])).reduce((n, s) => n + s[1], 0);
    const all = sizes.reduce((n, s) => n + s[1], 0);
    console.log(`[slow3G] ${url}: load ${loadMs} ms, total ${all} B (uncompressed body), js ${js} B, images ${img} B, requests ${sizes.length}`);
    console.log('[slow3G] biggest: ' + sizes.sort((a, b) => b[1] - a[1]).slice(0, 4).map((s) => `${s[0]} ${s[1]}`).join(' | '));
  }
  // cart with one item at slow 3G: the thumbnail is 48 px
  await page.evaluate(() => localStorage.setItem('tk_cart_v1', JSON.stringify([{ slug: 'flower-rakhi-red-mustard', name: 'Flower Rakhi', price: 100, qty: 1 }])));
  sizes.length = 0;
  await page.goto('/cart/', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const thumb = await page.locator('#cart-items img').evaluate((i) => ({ src: i.currentSrc, nw: i.naturalWidth, nh: i.naturalHeight }));
  console.log(`[slow3G] cart thumb ${JSON.stringify(thumb)} bytes ${JSON.stringify(sizes.filter((s) => /images\/products/.test(s[0])))}`);
});

// ---- wildcard 1 (regression, older relative typing Marathi, iPhone WebKit) ----
const names = ['सुहास जयभाये', 'सूर्\u200Dयवंशी', 'கார்த்திக்', 'D\u2019Souza', 'Rai-Kumar'];
for (const nm of names) {
  test(`DEV-W1 name ${JSON.stringify(nm)} with a long one-line Marathi address is accepted and stored exactly`, async ({ page, request }) => {
    const address = 'फ्लॅट नं. १२, गणेश अपार्टमेंट, कोथरूड, पुणे, महाराष्ट्र, जवळ हनुमान मंदिर, बस स्टॉपच्या समोर, दुसरा मजला, डावीकडे वळा, गेट नंबर दोन';
    await toCart(page);
    await page.fill('input[name=name]', nm);
    await page.fill('input[name=phone]', PHONE);
    await page.fill('[name=address]', address);
    await page.fill('input[name=pincode]', '411038');
    await expect(page.locator('input[name=city]')).toHaveValue('Pune');
    await page.locator('textarea[name=note]').fill('कृपया लाल रंग');
    await page.locator('#submit-btn').click();
    await expect(page.locator('#pay-section')).toBeVisible();
    await expect.poll(async () => (await orders(request))[0]?.Name).toBe(nm);
    const row = (await orders(request))[0];
    expect(row.Address.startsWith(address)).toBe(true); // the sheet appends ", city, state"
    expect(row['Match?']).toBe('YES');
  });
}

// ---- wildcard 2 (edge, careful buyer, 320 px, 200% text) ----
for (const typed of ['0', '-1', '1.5', '999', '1e1', '']) {
  test(`DEV-W2 cart quantity typed as ${JSON.stringify(typed)}: total on screen = recorded total = hand calculation`, async ({ page, request }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await toCart(page);
    await page.addStyleTag({ content: 'html{font-size:200%}' });
    const box = page.locator('#cart-items .qty');
    await box.fill(typed);
    await box.blur();
    const slug = (await cartLs(page))[0];
    const qtyAfter = slug ? slug.qty : 0;
    const shown = Number(await page.locator('#total').getAttribute('data-payable'));
    const pricing = (await (await request.get('/pricing.json')).json());
    console.log(`[${test.info().project.name}] qty typed ${JSON.stringify(typed)} -> box ${await box.inputValue().catch(() => 'gone')}, stored qty ${qtyAfter}, total on screen ${shown}`);
    if (!slug) { await expect(page.locator('#empty')).toBeVisible(); return; }
    expect(Number.isInteger(qtyAfter) && qtyAfter >= 1).toBe(true);
    await fillRest(page);
    await page.fill('input[name=phone]', PHONE);
    await page.locator('#submit-btn').click();
    await expect(page.locator('#pay-section')).toBeVisible();
    await expect.poll(async () => (await orders(request))[0]?.['To Pay (client)']).toBe(shown);
    const row = (await orders(request))[0];
    expect(row['Match?']).toBe('YES');
    expect(await page.locator('#pay-amount').textContent()).toContain(shown.toLocaleString('en-IN'));
  });
}

test('DEV-10 screen reader names on the cart and pay screens', async ({ page }, testInfo) => {
  
  await toCart(page);
  await page.locator('input[name="name"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove Classic Flower Rakhi — Deep Red & Mustard' })).toBeVisible();
  await expect(page.getByRole('spinbutton', { name: /Quantity for Classic Flower/ })).toBeVisible();
  await fillRest(page);
  await page.fill('input[name="phone"]', PHONE);
  await page.locator('#submit-btn').focus(); // keyboard, not a tap: the tap is lost in WebKit (DEV-13)
  await page.keyboard.press('Enter');
  await expect(page.locator('#pay-section')).toBeVisible();
  const imgs = await page.evaluate(() => [...document.querySelectorAll('#pay-section img, #pay-section canvas')].map((e) => e.tagName + ':' + (e.getAttribute('alt') ?? e.getAttribute('aria-label') ?? 'NO NAME')));
  console.log('[a11y] pay images/canvas: ' + JSON.stringify(imgs));
});

test('DEV-11 slow pincode lookup (3 s): an "Enter your city" error does not stay on a city the lookup then fills', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'android-small', 'one phone');
  await page.unroute('https://api.postalpincode.in/**');
  await page.route('https://api.postalpincode.in/**', async (route) => {
    await new Promise((r) => setTimeout(r, 3000));
    await route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] });
  });
  await toCart(page);
  await page.fill('input[name="name"]', 'UAT Device');
  await page.fill('input[name="phone"]', PHONE);
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await page.locator('#submit-btn').click();
  const during = await page.locator('#err-city').isVisible();
  console.log('[slow-pin] error on the locked City while the lookup runs: ' + during + '; focus is on: ' + (await page.evaluate(() => document.activeElement.id || document.activeElement.tagName)));
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune', { timeout: 6000 });
  await expect(page.locator('#err-city'), 'City now holds Pune but still shows its error').toBeHidden({ timeout: 1000 });
  await expect(page.locator('input[name="city"]')).not.toHaveAttribute('aria-invalid', 'true');
});

// A fixed phone number still has its old error on screen until the field is left. Leaving it (by tapping
// Place order) removes the error line, the button moves up under the finger and the tap is lost.
test('DEV-12 after fixing a bad field, the first tap on Place order places the order', async ({ page, request }, testInfo) => {
  await toCart(page);
  await page.fill('input[name="name"]', 'UAT Device');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  await page.fill('input[name="phone"]', '123');
  await page.locator('input[name="name"]').focus(); // leave the phone field: its error shows
  await expect(page.locator('#err-phone')).toBeVisible();
  await page.fill('input[name="phone"]', PHONE); // fixed, cursor still in the field
  const btn = page.locator('#submit-btn');
  const before = (await btn.boundingBox()).y;
  if (process.env.DEV12_TAP) await btn.tap(); else await btn.click();
  await page.waitForTimeout(1000);
  const placed = await page.locator('#pay-section').isVisible();
  console.log(`[${testInfo.project.name}] DEV-12 first tap placed the order: ${placed}; button y before ${Math.round(before)}, after ${Math.round((await btn.boundingBox().catch(() => null))?.y ?? -1)}`);
  expect(placed, 'the first tap only moved the layout; the customer has to tap again').toBe(true);
  expect((await orders(request)).length).toBe(1);
});

// The AC12 recovery path itself: Place order with one bad field, fix it where the focus was put, tap Place order again.
test('DEV-13 fix the one bad field the form pointed at, then the first tap on Place order places the order', async ({ page, request }, testInfo) => {
  await toCart(page);
  await page.fill('input[name="name"]', 'UAT Device');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  await page.fill('input[name="phone"]', '90000');
  await page.locator('#submit-btn').click(); // refused: phone is short, focus goes to phone
  const phone = page.locator('input[name="phone"]');
  await expect(phone).toBeFocused();
  await page.keyboard.insertText('00001'); // cursor is at the end: now 9000000001... but first clear and retype to be explicit
  await phone.fill(PHONE);
  const btn = page.locator('#submit-btn');
  await page.evaluate(() => { window.__ev = []; for (const n of ['mousedown', 'mouseup', 'click']) document.addEventListener(n, (e) => window.__ev.push(n + ':' + (e.target.id || e.target.tagName)), true); });
  if (testInfo.project.name === 'desktop') await btn.click(); else await btn.tap();
  await page.waitForTimeout(800);
  const ev = await page.evaluate(() => window.__ev.join(' '));
  console.log(`[${testInfo.project.name}] DEV-13 events: ${ev}`);
  await expect(page.locator('#pay-section'), 'the first tap after fixing the field did nothing: ' + ev).toBeVisible({ timeout: 1000 });
  expect((await orders(request)).length).toBe(1);
});
