// L3-3 part B, tk-test-breaker, seed L3-3-b: a phone in the middle of the change from the old cart to the new one.
// A name says what must be true. F: fails at 780f0b6, that is the finding (work/L3-3/tests/breaker-b.md). H: held. W: wildcard rounds.
import { test, expect } from '@playwright/test';
import { NO, answer, closeNetwork, fill, holdAnswer, id, openPieces, reset, saved, sheet, useFixture } from './bag-shop.mjs';
import { noWayToPay, settled } from './pay-shop.mjs';

const v1 = (...lines) => JSON.stringify(lines.map(([slug, qty]) => ({ slug, name: 'Old name', price: 162, qty })));
const cart = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v2') ?? '[]'));
const OLD = { ref: 'TK-2612-ABCD', payable: 162 };
/** Before the first page of this tab. */
const phone = (page, stored) =>
  page.addInitScript((s) => {
    if (sessionStorage.getItem('test-old')) return;
    sessionStorage.setItem('test-old', '1');
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
  }, stored);
const oldOrder = () => JSON.stringify({ ...OLD, ts: Date.now() - 3_600_000 });
let slug;
test.beforeEach(async ({ page, request }) => {
  await reset(request);
  await closeNetwork(page);
  slug = (await openPieces(request)).pieces[0].slug;
});

test('F1: a page of the new site is open, the old tab adds 2 pieces, the cart opens in another tab: 2 pieces, not 4', async ({ page, context }) => {
  const old = await context.newPage();
  await old.goto('/robots.txt'); // stands for the page of version 1: it only writes to its own place
  await page.goto('/about/');
  await old.evaluate((v) => localStorage.setItem('tk_cart_v1', v), v1([slug, 2]));
  const second = await context.newPage();
  await closeNetwork(second);
  await second.goto('/cart/');
  await expect(id(second, 'bag-line')).toHaveCount(1);
  await second.waitForTimeout(500);
  expect(await cart(second)).toEqual([{ slug, qty: 2 }]);
  await expect(id(second, 'line-qty')).toHaveValue('2');
});

test('F2: an unpaid order of version 1 does not push the pay button of the new order off the first screen (ruling 30)', async ({ page }, info) => {
  test.skip(info.project.name !== 'android-small', 'measured at 360 x 640');
  await page.setViewportSize({ width: 360, height: 640 });
  await answer(page, saved());
  await useFixture(page);
  await phone(page, { tk_last_order_v1: oldOrder(), tk_cart_v2: '[{"slug":"full-500","qty":1}]' });
  await page.goto('/cart/');
  await fill(page);
  await settled(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  await settled(page);
  const { y, height } = await id(page, 'pay-app').boundingBox();
  expect(y + height).toBeLessThanOrEqual(640);
});

test('H: the old tab adds a piece while the new cart stands there: nothing is ordered for a total she did not see, then all of it once', async ({ page, context, request }) => {
  await phone(page, { tk_cart_v1: v1([slug, 1]) });
  await page.goto('/cart/');
  await fill(page);
  const before = await id(page, 'sum-total').innerText();
  const old = await context.newPage();
  await old.goto('/robots.txt');
  await old.evaluate((v) => localStorage.setItem('tk_cart_v1', v), v1([slug, 1]));
  await page.bringToFront();
  await settled(page);
  await id(page, 'place-order').click();
  await expect(page.locator('#checkout')).toContainText('Nothing has been ordered yet');
  await expect(id(page, 'sum-total')).not.toHaveText(before);
  expect((await sheet(request)).v2).toBeNull();
  await settled(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  const { v2 } = await sheet(request);
  expect(v2.Orders).toHaveLength(1);
  expect(v2.OrderItems.map((i) => [i.slug, i.qty])).toEqual([[slug, 2]]);
  await page.goto('/about/');
  await expect(page.locator('#cart-count')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('tk_cart_v1'))).toBeNull();
});

test('W1: impatient, dark, less motion: double tap, no signal, old order above: no way to pay, then one order', async ({ page, context }, info) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  const hold = holdAnswer();
  const sent = await answer(page, 'offline', 'offline', { ...NO({ code: 'BUSY' }), until: hold.until }, saved());
  await useFixture(page);
  await phone(page, { tk_last_order_v1: oldOrder(), tk_cart_v1: v1(['full-500', 1]) });
  await page.goto('/cart/');
  await expect(id(page, 'old-order')).toContainText('₹162');
  await fill(page);
  await settled(page);
  await id(page, 'place-order').dblclick();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your order is not confirmed', { timeout: 20_000 });
  await noWayToPay(page);
  await expect(page.locator('a[href^="upi:"]')).toHaveCount(0);
  hold.release();
  // She leaves and comes back, and an old tab writes the same piece again.
  const old = await context.newPage();
  await old.goto('/robots.txt');
  await old.evaluate((v) => localStorage.setItem('tk_cart_v1', v), v1(['full-200', 1]));
  await old.close();
  await page.goto('/about/');
  await page.goBack();
  // By role: until the cart has started, the page also holds the hidden title of "Your cart did not load".
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your order is not confirmed');
  await page.screenshot({ path: `test-results/l3-3-w1-${info.project.name}.png` });
  await page.unroute(/\/exec$/);
  expect(new Set(sent.map((b) => b.key)).size).toBe(1);
  await answer(page, saved());
  await settled(page);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(id(page, 'order-screen')).toBeVisible();
  await expect(id(page, 'order-total')).toContainText('489'); // the order that was sent
  expect(await cart(page)).toEqual([{ slug: 'full-200', qty: 1 }]); // the later piece waits, the ordered one is gone
});

test('W2: 25 pieces from the old cart at 320 px and 200% text: nothing is cut, 25 is paid, 26 is a quote', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'a small phone');
  await page.setViewportSize({ width: 320, height: 640 });
  if (info.project.name !== 'iphone') { // as Fast 3G; only Chromium can be slowed down
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 });
  }
  await useFixture(page);
  await phone(page, { tk_last_order_v1: JSON.stringify({ ref: 'TK-2612-ABCD', payable: 1234567, ts: Date.now() }), tk_cart_v1: v1(['own', 12], ['full-1000', 13]) });
  await page.goto('/cart/');
  await page.addStyleTag({ content: 'html{font-size:200%}' });
  await expect(id(page, 'bag-line')).toHaveCount(2);
  await expect(id(page, 'place-order')).toBeDisabled(); // the choices of the piece are missing in an old cart
  await expect(page.locator('[data-slug="own"]')).toContainText(/choose|enter|choice|pick/i);
  await id(page, 'old-order').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `test-results/l3-3-w2-${info.project.name}.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const small = await id(page, 'old-order').locator('a').boundingBox();
  expect(small.height).toBeGreaterThanOrEqual(44);
  await page.locator('[data-slug="own"]').getByTestId('line-remove').click();
  await id(page, 'line-qty').fill('25');
  await id(page, 'line-qty').press('Enter');
  await expect(id(page, 'place-order')).toBeEnabled();
  await id(page, 'line-qty').fill('26');
  await id(page, 'line-qty').press('Enter');
  await expect(id(page, 'quote-only')).toBeVisible();
  await noWayToPay(page);
});
