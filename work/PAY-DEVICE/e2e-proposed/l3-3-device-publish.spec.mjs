// PAY-DEVICE: the owner publishes while a cart is open. The files of the page before are gone from the shop then, and prices
// can be new. She must see how to pay, or learn before anything is sent that the page has to be loaded again.
import { expect, test } from '@playwright/test';
import { closeNetwork, fill, NO, openBag, saved, useFixture, WHO } from '../../../e2e/bag-shop.mjs';
import { id, order, record, REF, reopen, server, settled } from '../../../e2e/pay-shop.mjs';

const ONE = [{ slug: 'full-500', qty: 1 }];
const FILES = /\/_astro\/.*\.js$/;
/** What Cloudflare answers for a file of the build before. */
const published = (page, files = FILES) => page.route(files, (r) => r.fulfill({ status: 404, contentType: 'text/html', body: '<h1>Not found</h1>' }));
const PAY_SCREEN = /\/_astro\/Placed\..*\.js$/;
const ready = async (page, lines = ONE) => {
  await openBag(page, lines);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await settled(page);
};
/** Nothing was sent, and she knows it. */
const loadAgain = async (page, words = 'Nothing has been ordered yet') => {
  const notice = page.locator('#co-problem', { hasText: 'This page did not load completely' });
  await expect(notice).toContainText(words, { timeout: 15_000 });
  await expect(notice).toBeFocused();
  return notice.getByRole('link', { name: 'Load the page again' });
};
test.beforeEach(({ page }) => closeNetwork(page));

test('published while the cart was open: "Place order" leads to the number, the amount and every first way to pay', async ({ page }) => {
  const sent = await server(page, {});
  await ready(page);
  await published(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-ref')).toHaveText(REF);
  await expect(id(page, 'pay-total')).toHaveText('₹489');
  await expect(id(page, 'ive-paid')).toBeVisible();
  await expect(id(page, 'copy-upi')).toBeVisible();
  // On a phone the app comes first, on a computer the code: its maker has to be here too.
  await expect(id(page, (await id(page, 'show-qr').count()) ? 'pay-app' : 'qr')).toBeVisible();
  expect(sent.create).toHaveLength(1);
});

test('the file of the pay screen is lost before the press: nothing is sent, she hears it, and after the load her details are there', async ({ page }) => {
  const sent = await server(page, {});
  await published(page, PAY_SCREEN);
  await ready(page);
  await id(page, 'place-order').click();
  const link = await loadAgain(page);
  await page.waitForTimeout(500);
  expect(sent.create).toHaveLength(0);
  await expect(id(page, 'place-order')).toBeEnabled();
  await page.unroute(PAY_SCREEN);
  await link.click();
  await expect(id(page, 'field-address')).toHaveValue(WHO.address);
  await settled(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible();
  expect(sent.create).toHaveLength(1);
});

test('the file does not come: nothing is sent, a second press neither, and when it does come the next press orders once', async ({ page }) => {
  const sent = await server(page, {});
  let release;
  const held = new Promise((r) => (release = r));
  await page.route(PAY_SCREEN, async (r) => { await held; await r.fallback(); });
  await ready(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'placing')).toBeFocused();
  await expect(id(page, 'field-name')).toBeDisabled(); // what was checked is what goes
  await settled(page);
  await id(page, 'place-order').click({ force: true });
  await loadAgain(page);
  expect(sent.create).toHaveLength(0);
  release();
  await settled(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible();
  expect(sent.create).toHaveLength(1);
});

test('the cart changes in another tab while the file is on its way: nothing is sent, the new total is shown', async ({ page, context }) => {
  const sent = await server(page, {});
  let release;
  const held = new Promise((r) => (release = r));
  await page.route(PAY_SCREEN, async (r) => { await held; await r.fallback(); });
  await ready(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'placing')).toBeVisible();
  const other = await context.newPage();
  await other.goto('/about/');
  await other.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-1000","qty":1}]'));
  await other.close();
  release();
  await expect(page.locator('#co-problem')).toContainText('Your total is now ₹800');
  await settled(page);
  expect(sent.create).toHaveLength(0);
});

test('"Try again" for an order without an answer: without the pay screen nothing goes out, and it never says that nothing was ordered', async ({ page: first, browser }) => {
  await server(first, { create: ['offline'] });
  await ready(first);
  await id(first, 'place-order').click();
  await expect(id(first, 'retry')).toBeVisible({ timeout: 20_000 });
  const kept = await first.evaluate(() => [{ ...localStorage }, { ...sessionStorage }]);
  // The same tab in a browser that does not have the file: iPhone would take it from its cache, and may.
  const page = await (await browser.newContext()).newPage();
  await closeNetwork(page);
  const create = ['offline'];
  const sent = await server(page, { create });
  await published(page, PAY_SCREEN);
  await useFixture(page);
  await page.addInitScript((areas) => {
    if (sessionStorage.length) return;
    [localStorage, sessionStorage].forEach((area, i) => Object.entries(areas[i]).forEach(([k, v]) => area.setItem(k, v)));
  }, kept);
  await page.goto('/cart/');
  await expect(id(page, 'retry')).toBeVisible();
  await settled(page);
  await id(page, 'retry').click();
  const link = await loadAgain(page, "We don't know yet if your order reached us");
  await expect(page.locator('#checkout')).not.toContainText('Nothing has been ordered');
  expect(sent.create).toHaveLength(0);
  await page.unroute(PAY_SCREEN);
  create[0] = saved();
  await link.click();
  await expect(id(page, 'retry')).toBeVisible();
  await settled(page);
  await id(page, 'retry').click();
  await expect(id(page, 'ive-paid')).toBeVisible();
  expect(sent.create).toHaveLength(1);
  expect(kept[1].tk_checkout_v2).toContain(sent.create[0].key); // the same order, not a second one
  await page.context().close();
});

// ---- After a load ----
const CANT_TELL = "We can't tell from this page if you have paid";
const NOT_CONFIRMED = 'If you just tried to place another order, that one is not confirmed.';
/** The QR code stands open: she can have scanned it, and nothing on this page tells. */
const isComputer = async (page) => !(await id(page, 'show-qr').count());
test('loaded again just after the order: how to pay is in sight, and on a computer the page says first that she can have paid', async ({ page }) => {
  await server(page, {});
  await order(page, ONE);
  for (let i = 0; i < 2; i++) {
    await page.reload();
    await expect(id(page, 'order-ref')).toHaveText(REF);
    const computer = await isComputer(page);
    await expect(page.locator('h1')).toHaveText(computer ? 'Your last order' : 'Your order is placed');
    if (computer) await expect(page.locator('#checkout')).toContainText(CANT_TELL);
    else await expect(page.locator('#checkout')).not.toContainText(CANT_TELL);
    await expect(id(page, 'pay-total')).toHaveText('₹489');
    await expect(id(page, 'pay-total')).toBeInViewport({ ratio: 1 });
    await expect(id(page, computer ? 'qr' : 'pay-app')).toBeInViewport();
    await expect(id(page, 'ive-paid')).toBeVisible();
    await expect(id(page, 'pay')).toContainText("Already paid? Don't pay again.");
  }
});
test('WhatsApp opened to confirm the payment, then a load: the page no longer says that nobody has paid', async ({ page, context }) => {
  await server(page, {});
  await order(page, ONE);
  await context.route('https://wa.me/**', (r) => r.fulfill({ body: 'x' }));
  const opened = context.waitForEvent('page');
  await id(page, 'order-whatsapp').click();
  await (await opened).close();
  await page.reload();
  await expect(page.locator('#checkout')).toContainText(CANT_TELL);
  await expect(id(page, 'ive-paid')).toBeVisible();
});
test('a second order was refused after the first one of this tab, then a load: the page says that it is not confirmed', async ({ page }) => {
  await server(page, { create: [saved(), 'offline'] });
  await order(page, ONE);
  await page.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-200","qty":1}]'));
  await id(page, 'leave-order').click();
  await fill(page);
  await settled(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'place-failed')).toBeVisible({ timeout: 20_000 });
  await page.reload();
  await settled(page);
  if (await id(page, 'back-to-details').count()) await id(page, 'back-to-details').click();
  if (await id(page, 'last-order').count()) await id(page, 'last-order').click();
  await expect(id(page, 'order-ref')).toHaveText(REF);
  await expect(id(page, 'order-screen')).toContainText(NOT_CONFIRMED);
});
for (const [name, act] of [
  ['she had opened a way to pay', (page) => page.locator('[data-testid="show-qr"], [data-testid="show-app"]').click()],
  ['half an hour has gone by', (page) => page.evaluate(() => {
    const o = JSON.parse(localStorage.getItem('tk_last_order_v2'));
    localStorage.setItem('tk_last_order_v2', JSON.stringify({ ...o, firstSent: o.firstSent - 31 * 60_000 }));
  })],
])
  test(`loaded again after ${name}: then she can have paid, and the page says so first`, async ({ page }) => {
    await server(page, {});
    await order(page, ONE);
    await act(page);
    await page.reload();
    await expect(page.locator('#checkout')).toContainText(CANT_TELL);
    await expect(id(page, 'ive-paid')).toBeVisible();
  });
test('an order of another tab is still not called hers', async ({ page }) => {
  await reopen(page, record());
  await expect(page.locator('#checkout')).toContainText(CANT_TELL);
});

// ---- One price for the gift wrap ----
test('the gift wrap costs more since a publish: the tick box and the sum name one price, also after taking it off', async ({ page }) => {
  const label = page.locator('label', { has: id(page, 'gift-wrap') });
  const sent = await server(page, { create: [({ payload }) => {
    const { clientTotals: t } = payload;
    if (t.wrapFee === 45) return saved()({ payload });
    return NO({ code: 'PRICE_CHANGED', message: 'x', retryable: false, detail: {
      totals: { ...t, wrapFee: 45, total: t.total + 15 }, lines: [{ index: 0, slug: 'full-500', unitPrice: 500, lineTotal: 500 }], offerLabel: '20% off full-price pieces, on orders of ₹500 or more', codeStatus: null } });
  }] });
  await ready(page);
  await expect(label).toHaveText('Gift wrap the order, ₹30');
  await id(page, 'gift-wrap').check();
  await expect(id(page, 'sum-wrap')).toHaveText('₹30');
  await settled(page);
  await id(page, 'place-order').click();
  await expect(page.locator('#co-problem')).toContainText('Your new total is ₹534 (it was ₹519).');
  await expect(id(page, 'sum-wrap')).toHaveText('₹45');
  await expect(label).toHaveText('Gift wrap the order, ₹45');
  await id(page, 'gift-wrap').uncheck();
  await expect(id(page, 'place-order')).toHaveText('Place order for ₹489');
  await expect(label).toHaveText('Gift wrap the order, ₹45');
  await id(page, 'gift-wrap').check();
  await settled(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-total')).toHaveText('₹534');
  expect(sent.create).toHaveLength(2);
});

// ---- The page cannot be drawn, or nothing can be kept ----
test('the first drawing of the cart breaks: a message and WhatsApp in its place at once, not a blank page', async ({ page }) => {
  await page.addInitScript(() => {
    const make = Document.prototype.createElementNS; // Preact's way to make an element
    Document.prototype.createElementNS = function (space, tag, ...more) {
      if (tag === 'fieldset') throw new Error('broken on purpose');
      return make.call(this, space, tag, ...more);
    };
  });
  await openBag(page, ONE);
  await expect(page.locator('#checkout-failed')).toBeVisible();
  await expect(page.locator('#checkout')).toBeHidden();
  await expect(page.locator('main h1:visible')).toHaveText('Your cart did not load');
  await expect(page.locator('#checkout-failed').getByRole('link', { name: 'Order on WhatsApp' })).toBeVisible();
});
test('the pay screen is lost and the browser keeps nothing: WhatsApp, and no word that her cart stays', async ({ page }) => {
  const sent = await server(page, {});
  await published(page, PAY_SCREEN);
  await ready(page);
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await id(page, 'place-order').click();
  const notice = page.locator('#co-problem');
  await expect(notice).toContainText('Nothing has been ordered yet. Send it to us on WhatsApp.');
  await expect(notice).not.toContainText('stay');
  await expect(notice.getByRole('link')).toHaveCount(0);
  await expect(id(page, 'whatsapp-bag')).toBeVisible();
  expect(sent.create).toHaveLength(0);
});
