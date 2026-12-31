// L3-3 part A, tk-test-breaker. A name says what must be true. F: fails at f084ab5, that is the finding. H: held.
// Major: F1 (ruling 1), F2 (CX-5, mockup state 9). Minor: F3, F4, F5, F6, F8 (LLD-05 §2). Nit: F7.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';
import { NO, WHO, closeNetwork, fill, openPieces, putBag, reset, sheet, storage, useFixture } from './bag-shop.mjs';
import { REF, TOTAL, amountsOf, claimed, id, noWayToPay, order, record, reopen, saysThanks, server, settled } from './pay-shop.mjs';

const B = 'TK-000000-FAKB';
const recB = { ref: B, total: 800, claimToken: 'FAKE-claim-token-00002' };
const DONT = /already paid|if you have paid|don't pay again/i;
let errors;
test.beforeEach(async ({ page, request }) => {
  await reset(request);
  await closeNetwork(page);
  errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
});
test.afterEach(() => expect(errors).toEqual([]));
const viewIs = (page, v, o) => expect(id(page, 'order-screen')).toHaveAttribute('data-view', v, o);
const newTab = async (context) => {
  const tab = await context.newPage();
  await closeNetwork(tab);
  return tab;
};
/** Two tabs, each with an order of its own that is not paid. */
async function twoOrders(page, context, first, second) {
  const a = await server(page, first);
  await order(page);
  const other = await newTab(context);
  const b = await server(other, second);
  await other.goto('/robots.txt');
  await other.evaluate((r) => localStorage.setItem('tk_last_order_v2', JSON.stringify(r)), record(recB));
  await other.goto('/cart/');
  await expect(id(other, 'order-ref')).toHaveText(B);
  await settled(other);
  return { other, a, b };
}

// ---- FINDING 1 ----
test('F1a: "I\'ve paid" failed for order A; then order B is claimed in another tab: A does not go back to its pay button', async ({ page, context }) => {
  const { other } = await twoOrders(page, context, { claim: [NO({ code: 'SERVER', message: 'x', retryable: true })] }, { claim: [claimed()] });
  await id(page, 'ive-paid').click();
  await viewIs(page, 'unsaved');
  await noWayToPay(page);
  await id(other, 'ive-paid').click();
  await viewIs(other, 'claimed');
  await page.bringToFront();
  await page.waitForTimeout(500);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `test-results/l3-3-f1a-${test.info().project.name}.png`, fullPage: true });
  await viewIs(page, 'unsaved');
  await noWayToPay(page);
});
test('F1b: both orders are claimed at the same time and A fails: A does not go back to its pay button', async ({ page, context }) => {
  const { other } = await twoOrders(page, context, { claim: [{ ...NO({ code: 'SERVER', message: 'x', retryable: true }), wait: 3000 }] }, { claim: [{ ...claimed(), wait: 6000 }] });
  await id(page, 'ive-paid').click();
  await viewIs(page, 'claiming');
  await id(other, 'ive-paid').click();
  await page.waitForTimeout(3500);
  await viewIs(page, 'unsaved');
  await noWayToPay(page);
});
test('F1c: the browser data is cleared while "We could not save this" stands there: no pay button by itself', async ({ page, context }) => {
  await server(page, { claim: [NO({ code: 'SERVER', message: 'x', retryable: true })] });
  await order(page);
  await id(page, 'ive-paid').click();
  await viewIs(page, 'unsaved');
  const other = await newTab(context);
  await other.goto('/robots.txt');
  await other.evaluate(() => localStorage.clear());
  await page.waitForTimeout(500);
  await viewIs(page, 'unsaved');
});

// ---- FINDING 2: she paid in the app and did not tap "I've paid" ----
const appOpens = (page) => page.evaluate(() => {
  document.addEventListener('click', (e) => e.target.closest('a[href^="upi:"]') && e.preventDefault());
  window.show = (state) => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    if (state === 'visible') window.dispatchEvent(new Event('focus'));
  };
});
async function toTheApp(page, wait) {
  if (await id(page, 'show-app').count()) await id(page, 'show-app').click();
  await appOpens(page);
  await id(page, 'pay-app').click();
  await page.waitForTimeout(wait);
  await page.evaluate(() => window.show('hidden'));
  await page.waitForTimeout(500);
  await page.evaluate(() => window.show('visible'));
  await page.waitForTimeout(300);
}
test('F2a: back from the UPI app: the page warns somebody who has paid before it offers to pay once more', async ({ page }) => {
  await server(page, {});
  await order(page);
  await toTheApp(page, 400);
  await page.screenshot({ path: `test-results/l3-3-f2a-${test.info().project.name}.png`, fullPage: true });
  expect(await page.locator('#checkout').innerText()).toMatch(DONT);
});
test('F2b: paid in the app, page closed, second visit: the page does not say "not paid yet" without a warning', async ({ page }) => {
  await server(page, {});
  await order(page);
  await toTheApp(page, 400);
  await page.reload();
  await expect(id(page, 'ive-paid')).toBeVisible();
  await page.screenshot({ path: `test-results/l3-3-f2b-${test.info().project.name}.png`, fullPage: true });
  expect(await page.locator('#checkout').innerText()).toMatch(DONT);
});
test('F2c: a slow phone, the UPI app comes after 2 seconds: "Did no UPI app open? Copy the UPI ID" is gone when she comes back', async ({ page }) => {
  await server(page, {});
  await order(page);
  await toTheApp(page, 2000);
  await page.screenshot({ path: `test-results/l3-3-f2c-${test.info().project.name}.png`, fullPage: true });
  await expect(id(page, 'pay-ways')).not.toContainText('Did no UPI app open?');
});

// ---- FINDING 3 ----
test('F3: the claim failed, she goes to her bag: the bag does not say that this order is "not paid yet"', async ({ page }) => {
  await server(page, { claim: ['offline'] });
  await order(page);
  await id(page, 'ive-paid').click();
  await viewIs(page, 'unsaved', { timeout: 20_000 });
  await settled(page);
  await id(page, 'leave-order').click();
  await expect(id(page, 'last-order')).toBeVisible();
  const text = await id(page, 'last-order').innerText();
  await page.waitForTimeout(800);
  await id(page, 'last-order').click();
  await viewIs(page, 'unsaved'); // no pay button behind it
  expect(text).not.toContain('not paid yet');
});

// ---- FINDING 4 ----
test('F4: the storage is full when she taps "I\'ve paid", no answer, then a load: no pay button without a warning', async ({ page }) => {
  await server(page, { claim: ['offline'] });
  await order(page);
  const left = await page.evaluate(() => {
    let size = 1 << 20;
    let text = '';
    while (size >= 1) {
      try { localStorage.setItem('filler', text + 'x'.repeat(size)); text += 'x'.repeat(size); } catch { size = Math.floor(size / 2); }
    }
    return text.length;
  });
  expect(left).toBeGreaterThan(1000);
  await id(page, 'ive-paid').click();
  await viewIs(page, 'unsaved', { timeout: 20_000 });
  await page.reload();
  await expect(id(page, 'order-screen').or(id(page, 'bag-empty'))).toBeVisible();
  await expect(id(page, 'pay-app').or(id(page, 'qr'))).toHaveCount(0);
});

// ---- FINDING 5 ----
test('F5: the record cannot be read and the pay screen does not load: the page does not say "Your order is saved"', async ({ page }) => {
  await page.route('**/_astro/Placed.*.js', (r) => r.abort());
  await reopen(page, '{"ref":"broken"}');
  await expect(id(page, 'order-loading')).toContainText('did not load completely');
  await expect(id(page, 'order-loading')).not.toContainText('Your order is saved');
});
test('F5b: a cancelled order whose screen does not load is not called "saved"', async ({ page }) => {
  await page.route('**/_astro/Placed.*.js', (r) => r.abort());
  await reopen(page, record({ status: 'Cancelled' }));
  await expect(id(page, 'order-loading')).toContainText('did not load completely');
  await expect(id(page, 'order-loading')).not.toContainText('Your order is saved');
});

// ---- FINDING 6 ----
test('F6: a copy that never ends (a browser that asks and gets no answer): the page says something', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => new Promise(() => {}) }, configurable: true }));
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  await id(page, 'copy-upi').click();
  await expect(page.getByText(/✓ Copied|We marked the text for you/)).toHaveCount(1, { timeout: 6000 });
});
test('F7: a right click while the claim is on its way, then much later Enter on "Try again": the first press counts', async ({ page }) => {
  const sent = await server(page, { claim: [{ ...NO({ code: 'SERVER', message: 'x', retryable: true }), wait: 2000 }, claimed()] });
  await order(page);
  await id(page, 'ive-paid').click();
  await viewIs(page, 'claiming');
  await page.getByRole('heading', { level: 1 }).click({ button: 'right' });
  await viewIs(page, 'unsaved');
  await page.waitForTimeout(2000);
  await id(page, 'claim-retry').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  expect(sent.claim).toHaveLength(2);
});

test('F8: the second copy of the claim carries no cookies of the visitor, like the first one (LLD-05 §2)', async ({ page, context }) => {
  const cookies = {};
  await context.addCookies([{ name: 'google_account', value: '1', domain: 'localhost', path: '/' }]);
  page.on('request', async (r) => {
    if (r.url().endsWith('/exec') && r.postData()?.includes('"action":"order.claimPaid"')) cookies[Object.keys(cookies).length || 'fetch'] = (await r.allHeaders()).cookie ?? 'none';
  });
  const { pieces } = await openPieces(page.request);
  await putBag(page, [{ slug: pieces[0].slug, qty: 1 }]);
  await page.goto('/cart/');
  await fill(page);
  await page.waitForTimeout(750);
  await id(page, 'place-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  await page.request.get(`${FAKE}/__delay?ms=800`); // the first message is still on its way
  await page.evaluate(() => (window.show = (state) => { Object.defineProperty(document, 'visibilityState', { value: state, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }));
  await id(page, 'ive-paid').click();
  await page.evaluate(() => window.show('hidden'));
  await page.waitForTimeout(1500);
  console.log('F8', JSON.stringify(cookies));
  expect(cookies.fetch).toBe('none');
  expect(Object.values(cookies)).toEqual(Object.values(cookies).map(() => 'none'));
  expect(Object.keys(cookies).length).toBe(2);
});

// ---- What must hold ----
test('H1: prices and offers changed after the order: the amount stays that of the order, also after a load and Back', async ({ page }) => {
  await server(page, {});
  await order(page);
  await page.unroute('**/cart/');
  await useFixture(page, (s) => ({ ...s, products: s.products.map((p) => ({ ...p, price: p.price * 3 })), settings: { ...s.settings, shipping: { standard: 200, freeAbove: 9999 }, offers: { auto: [], codes: [] } } }));
  for (const step of ['reload', 'back']) {
    if (step === 'reload') await page.reload();
    else { await page.goto('/about/'); await page.goBack(); }
    await expect(id(page, 'ive-paid')).toBeVisible();
    await settled(page);
    const a = await amountsOf(page);
    expect([a.total, a.big, a.button, a.row, a.inLink, a.inCode]).toEqual(Array(6).fill(TOTAL));
    expect(a.code).toBe(a.link);
  }
});
test('H2: storage changes under an open page (total, token, number, garbage): the page keeps what the server answered', async ({ page, context }) => {
  const sent = await server(page, { claim: [claimed()] });
  await order(page);
  const other = await newTab(context);
  await other.goto('/robots.txt');
  const put = (v) => other.evaluate((r) => localStorage.setItem('tk_last_order_v2', r), typeof v === 'string' ? v : JSON.stringify(v));
  for (const v of [record({ total: 1 }), record({ claimToken: 'EVIL-claim-token-00001' }), record({ total: 1, ref: B }), '{{{', '[]', '7', 'null', record({ status: 'Open' })]) {
    await put(v);
    await page.waitForTimeout(150);
    const a = await amountsOf(page);
    expect([a.total, a.big, a.button, a.row, a.inLink, a.inCode]).toEqual(Array(6).fill(TOTAL));
    expect(new URL(a.link).searchParams.get('tn')).toBe(`Tantu Kala ${REF}`);
  }
  await settled(page);
  await id(page, 'ive-paid').click();
  await viewIs(page, 'claimed');
  expect(sent.claim[0].payload).toEqual({ ref: REF, claimToken: 'FAKE-claim-token-00001' });
});
const junk = [
  ['empty data', { ok: true, data: {} }], ['no data', { ok: true }], ['status in capitals', claimed('PAID')], ['a list', { ok: true, data: ['Paid'] }],
  ['an old time', { ...claimed(), serverTime: 'yesterday' }], ['ok as text', { ok: 'true', data: { status: 'Paid' } }], ['HTML in the error', NO({ code: 'SERVER', message: '<img src=x onerror="window.hit=1"><a href="https://evil.example">pay</a>', retryable: true })],
  ['ALREADY_PAID, not a code of this action', NO({ code: 'ALREADY_PAID', message: 'x', retryable: false })], ['status with HTML', claimed('Paid<script>window.hit=1</script>')],
];
for (const [name, reply] of junk)
  test(`H3: "I've paid" answered with ${name}: no thank-you, no pay button`, async ({ page }) => {
    await server(page, { claim: [reply] });
    await order(page);
    await id(page, 'ive-paid').click();
    await viewIs(page, 'unsaved', { timeout: 20_000 });
    expect(await saysThanks(page)).toBe(false);
    await noWayToPay(page);
    expect(await page.evaluate(() => window.hit)).toBeUndefined();
    await expect(page.locator('#checkout')).not.toContainText('evil');
    await page.reload();
    await viewIs(page, 'unsaved');
    await noWayToPay(page);
  });
test('H4: more numbers for the server: odd totals never give a pay button', async ({ page }) => {
  test.setTimeout(120_000);
  let data = {};
  await server(page, { create: [({ payload }) => ({ ok: true, data: { ref: REF, total: payload.clientTotals.total, status: 'Placed', claimToken: 'FAKE-claim-token-00001', ...data } })] });
  for (const d of [{ total: '489' }, { total: 489.5 }, { total: -489 }, { total: 488 }, { total: null }, { ref: '<b>TK-000000-FAKA</b>' }, { claimToken: '' }]) {
    data = d;
    await page.context().clearCookies();
    await page.goto('/robots.txt');
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await useFixture(page);
    await page.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-500","qty":1}]'));
    await page.goto('/cart/');
    await fill(page, WHO);
    await expect(id(page, 'field-city')).toHaveValue('Sample City');
    await page.waitForTimeout(750);
    await id(page, 'place-order').click();
    await expect(id(page, 'place-failed'), JSON.stringify(d)).toBeVisible({ timeout: 25_000 });
    await noWayToPay(page);
  }
});
test('H5: beacon and button: the answer of the first try is lost, the beacon got through, then the button: one row, claimed once, thanks', async ({ page, request }) => {
  const { pieces } = await openPieces(request);
  await putBag(page, [{ slug: pieces[0].slug, qty: 1 }]);
  await page.goto('/cart/');
  await fill(page);
  await page.waitForTimeout(750);
  await id(page, 'place-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  await page.evaluate(() => {
    const real = window.fetch;
    window.sends = [];
    const beacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (u, b) => { const ok = beacon(u, b); window.sends.push(['beacon', ok, String(b).includes('claimPaid'), Date.now() % 1e6]); return ok; };
    window.lose = true; // only the normal message; the one that outlives the page gets through
    window.fetch = (url, o) => (window.sends.push(['fetch', JSON.parse(o?.body ?? '{}').action, Date.now() % 1e6]), window.lose && !o?.keepalive && String(o?.body).includes('order.claimPaid') ? new Promise((_, no) => setTimeout(() => no(new TypeError('gone')), 1500)) : real(url, o));
    window.show = (state) => { Object.defineProperty(document, 'visibilityState', { value: state, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
  });
  await id(page, 'ive-paid').click();
  await viewIs(page, 'claiming');
  await page.evaluate(() => { window.show('hidden'); window.show('visible'); window.show('hidden'); window.show('visible'); });
  await viewIs(page, 'unsaved', { timeout: 20_000 });
  expect(await saysThanks(page)).toBe(false);
  await noWayToPay(page);
  const first = (await sheet(request)).v2.Orders;
  expect(first).toHaveLength(1);
  expect(first[0].status).toBe('Payment claimed');
  await page.evaluate(() => (window.lose = false));
  await settled(page);
  await id(page, 'claim-retry').click();
  await viewIs(page, 'claimed');
  const s = await sheet(request);
  expect(s.v2.Orders).toHaveLength(1);
  expect(s.v2.Orders[0].claimedAt).toEqual(first[0].claimedAt);
  expect(s.requests.filter((r) => JSON.parse(r.body).action === 'order.claimPaid')).toHaveLength(2);
});
test('H6: what stays for the next person: storage, address, history, console, WhatsApp text', async ({ page }) => {
  const said = [];
  page.on('console', (m) => said.push(m.text()));
  await server(page, {});
  await order(page);
  const kept = await page.evaluate(() => ({ l: { ...localStorage }, s: { ...sessionStorage }, url: location.href, state: JSON.stringify(history.state), title: document.title, cookie: document.cookie }));
  console.log('KEPT', JSON.stringify({ local: Object.keys(kept.l), session: Object.keys(kept.s), url: kept.url, state: kept.state, title: kept.title }));
  const href = decodeURIComponent(await id(page, 'order-whatsapp').getAttribute('href'));
  for (const v of [...Object.values(WHO), 'Sample City', 'Sample State']) expect(JSON.stringify(kept) + href + said.join() + (await page.content())).not.toContain(v);
  expect(href + kept.url + kept.state + said.join() + (await page.content())).not.toContain('claim-token');
  await page.goto('/about/');
  await page.goBack();
  await page.waitForTimeout(800);
  for (const v of Object.values(WHO)) expect(await page.content() + (await storage(page))).not.toContain(v);
});
for (const kind of ['refuses to write', 'does not exist'])
  test(`H7: storage ${kind} from the start: the bag page stands, without an error`, async ({ page }) => {
    await page.addInitScript((k) => {
      if (k === 'does not exist') for (const a of ['localStorage', 'sessionStorage']) Object.defineProperty(window, a, { get() { throw new DOMException('no', 'SecurityError'); } });
      else Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
    }, kind);
    await server(page, { claim: [claimed()] });
    await useFixture(page);
    await page.goto('/cart/');
    // Without storage there is no bag to order from. Ordering with a storage that fails later is H8.
    await expect(id(page, 'bag-empty')).toBeVisible();
  });
test('H8: storage stops working after the bag: order, amounts, a failed claim and a good one', async ({ page }) => {
  await server(page, { claim: [NO({ code: 'SERVER', message: 'x', retryable: true }), claimed()] });
  await useFixture(page);
  await putBag(page, [{ slug: 'full-500', qty: 1 }]);
  await page.goto('/cart/');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await fill(page, WHO);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.waitForTimeout(750);
  await id(page, 'place-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible({ timeout: 20_000 });
  await settled(page);
  const a = await amountsOf(page);
  expect([a.total, a.inLink, a.inCode]).toEqual([TOTAL, TOTAL, TOTAL]);
  await id(page, 'ive-paid').click();
  await viewIs(page, 'unsaved');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await noWayToPay(page);
  await settled(page);
  await id(page, 'claim-retry').click();
  await viewIs(page, 'claimed');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await noWayToPay(page);
});
test('H9: the QR maker does not load: the page says so, the rows and the button stay', async ({ page }) => {
  await page.route('**/_astro/browser.*.js', (r) => r.abort());
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  if (await id(page, 'show-qr').count()) await id(page, 'show-qr').click();
  await expect(id(page, 'qr-text')).toContainText('The QR code did not load');
  await expect(id(page, 'copy-upi')).toBeVisible();
});
test('H10: a stream of fast taps on every place of the screen after "Place order": no app opened, nothing claimed, still on the pay screen', async ({ page }) => {
  const sent = await server(page, { claim: [claimed()] });
  await page.addInitScript(() => {
    // The page ignores a press for 700 ms after a new screen. The clock is the page's own: on a slow computer a tap of this
    // test comes later than that, and then it may count.
    Object.assign(window, { hits: [], early: 0 });
    let shown = Infinity;
    let down = 0;
    new MutationObserver(() => { if (shown === Infinity && document.querySelector('[data-testid=order-screen]')) shown = performance.now(); }).observe(document, { childList: true, subtree: true });
    window.addEventListener('pointerdown', () => { down = performance.now(); if (down > shown && down < shown + 650) window.early += 1; }, true);
    window.addEventListener('click', (e) => { const a = e.target.closest?.('a,button,summary'); if (a && !e.defaultPrevented && down > shown && down < shown + 650) window.hits.push(a.dataset.testid ?? a.href); });
  });
  await useFixture(page);
  await putBag(page, [{ slug: 'full-500', qty: 1 }]);
  await page.goto('/cart/');
  await fill(page, WHO);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.waitForTimeout(750);
  await id(page, 'place-order').click();
  await id(page, 'order-screen').waitFor();
  const { width, height } = page.viewportSize();
  const t = Date.now();
  for (let y = 40; y < height && Date.now() - t < 550; y += 60) await page.mouse.click(width / 2, y);
  expect(await page.evaluate(() => window.early), 'taps inside the 700 ms').toBeGreaterThan(2);
  expect(await page.evaluate(() => window.hits)).toEqual([]);
  await expect(id(page, 'order-ref')).toHaveText(REF);
  expect(sent.claim).toEqual([]);
});
test('H11: the order ends (72 hours) while "I\'ve paid" is on its way: the answer decides, no pay button', async ({ page }) => {
  await server(page, { claim: [{ ...claimed('Expired'), wait: 2500 }] });
  await page.addInitScript(() => { const real = Date.now; window.later = (ms) => (Date.now = () => real() + ms); });
  await reopen(page, record({ hours: 71.9 }));
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  await id(page, 'ive-paid').click();
  await viewIs(page, 'claiming');
  await page.evaluate(() => { window.later(3_600_000); window.dispatchEvent(new Event('focus')); });
  await noWayToPay(page);
  console.log('H11 during', await id(page, 'order-screen').getAttribute('data-view'));
  await viewIs(page, 'expired', { timeout: 8000 });
  await noWayToPay(page);
});
