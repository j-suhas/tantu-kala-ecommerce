// Release test (REL, tk-test-breaker, seed REL): the two wildcard rounds, on the shop's real pieces and the real script of the fake Sheet.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';
import { closeNetwork, fill, id, openPieces, reset, rupees, sheet, storage, WHO } from './bag-shop.mjs';
import { amountsOf, noWayToPay, settled } from './pay-shop.mjs';

test.setTimeout(120_000);
const OTHER = { ...WHO, name: 'Sample Second', phone: ['9', '000000002'].join('') };
/** Only Chromium can be slowed down. */
async function slow(page, latency, bytes) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency, downloadThroughput: bytes, uploadThroughput: bytes / 2 });
}
const total = async (page) => rupees(await id(page, 'sum-total').innerText());
let pieces;
test.beforeEach(async ({ page, request }) => {
  await reset(request);
  await closeNetwork(page);
  ({ pieces } = await openPieces(request));
});

test('W1: a returning customer, another phone, a piece in the bag that is gone; back, refresh and a new tab at every step', async ({ page, context, request }, info) => {
  test.skip(info.project.name !== 'desktop', 'drawn for a desktop on Fast 3G');
  await slow(page, 150, 200_000);
  await page.goto('/shop/');
  await page.evaluate((lines) => localStorage.setItem('tk_cart_v2', JSON.stringify(lines)), [{ slug: pieces[0].slug, qty: 1 }]);
  await page.goto('/cart/');
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  const first = await total(page);
  await settled(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 30_000 });
  await settled(page);
  expect((await amountsOf(page)).inCode).toBe(first);
  // Refresh and back on the pay screen: the same order, the same amount, no second row.
  await page.reload();
  await expect(id(page, 'pay-total').or(id(page, 'last-order')).first()).toBeVisible();
  await page.goBack();
  await page.goForward();
  let state = await sheet(request);
  expect(state.v2.Orders.map((o) => o.total)).toEqual([first]);
  expect(page.url()).not.toMatch(/9000000|Sample|TK-/);

  // Days later: a bag with a piece that the shop does not know any more, and she types another phone.
  await page.goto('/shop/');
  await page.evaluate((lines) => localStorage.setItem('tk_cart_v2', JSON.stringify(lines)), [{ slug: 'gone-since-last-year', qty: 1 }, { slug: pieces[1].slug, qty: 2 }]);
  await page.goto('/cart/');
  // The unpaid order comes first, and says that the bag is not part of it.
  await expect(id(page, 'still-in-bag')).toBeVisible();
  // The way back to it stands above the order, not under the whole pay screen (J-3).
  const top = async (name) => (await id(page, name).boundingBox()).y;
  expect(await top('leave-order')).toBeLessThan(await top('order-ref'));
  await expect(id(page, 'order-total')).toContainText(String(first));
  await settled(page);
  await id(page, 'leave-order').click();
  await expect(id(page, 'bag-line').first()).toBeVisible();
  await page.screenshot({ path: 'test-results/rel-w1-return.png', fullPage: true });
  const gone = page.locator('[data-slug="gone-since-last-year"]');
  if (await gone.count()) {
    await expect(id(page, 'place-order')).toBeDisabled();
    await gone.getByTestId('line-remove').click();
  }
  await fill(page, OTHER);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.reload();
  // REL-D, repaired by PAY-DEVICE: she chose her cart a moment ago, so it stays, with a way to the older order. What she typed is still there.
  await expect(id(page, 'last-order')).toBeVisible();
  await expect(id(page, 'order-screen')).toHaveCount(0);
  const second = await total(page);
  for (const field of ['name', 'phone', 'address', 'pincode']) await expect(id(page, `field-${field}`)).toHaveValue(OTHER[field]);
  await settled(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 30_000 });
  await settled(page);
  const seen = await amountsOf(page);
  expect([seen.big, seen.row, seen.inLink, seen.inCode]).toEqual(Array(4).fill(second));
  state = await sheet(request);
  expect(state.v2.Orders.map((o) => [o.phone, o.total])).toEqual([[`+91${WHO.phone}`, first], [`+91${OTHER.phone}`, second]]);
  await expect(id(page, 'order-ref')).toHaveText(state.v2.Orders[1].ref);

  // The claim in a new tab reaches the second order, not the first.
  const tab = await context.newPage();
  await closeNetwork(tab);
  await tab.goto('/cart/');
  await expect(id(tab, 'ive-paid')).toBeVisible();
  await settled(tab);
  await id(tab, 'ive-paid').click();
  await expect(tab.getByRole('heading', { level: 1 })).toContainText('Thank you');
  state = await sheet(request);
  expect(state.v2.Orders.map((o) => o.status)).toEqual(['Placed', 'Payment claimed']);
  expect(await storage(tab)).not.toContain(WHO.address);
});

test('W2: 320 px, text at 200%, Slow 3G: she checks the total twice, the answer gets lost once, and she pays what she saw', async ({ page, request }, info) => {
  test.skip(info.project.name !== 'android-small', 'sets its own width');
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = '200%')));
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await page.goto('/shop/');
  await slow(page, 400, 50_000);
  await page.evaluate((lines) => localStorage.setItem('tk_cart_v2', JSON.stringify(lines)), [{ slug: pieces[0].slug, qty: 1 }, { slug: pieces[2].slug, qty: 1 }]);
  await page.goto('/cart/');
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  const before = await total(page);
  expect(await wide()).toBeLessThanOrEqual(0);
  // More, wrap, and back again: the first total returns.
  await id(page, 'line-qty').first().fill('3');
  await id(page, 'line-qty').first().press('Enter');
  await id(page, 'gift-wrap').click();
  expect(await total(page)).not.toBe(before);
  await id(page, 'line-qty').first().fill('1');
  await id(page, 'line-qty').first().press('Enter');
  await id(page, 'gift-wrap').click();
  await expect.poll(() => total(page)).toBe(before);
  expect(rupees(await id(page, 'place-order').innerText())).toBe(before);

  // The script saves the order, and its first answer never arrives.
  let sent = 0;
  await page.route(`${FAKE}/exec`, async (route) => {
    if (++sent > 1) return route.continue();
    await route.fetch();
    await route.abort();
  });
  await settled(page);
  await id(page, 'place-order').click();
  const again = page.getByRole('button', { name: 'Try again' });
  await expect(id(page, 'order-screen').or(again).first()).toBeVisible({ timeout: 40_000 });
  if (await again.count()) {
    await noWayToPay(page);
    expect(await wide()).toBeLessThanOrEqual(0);
    await again.click();
  }
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 40_000 });
  await settled(page);
  expect(await wide()).toBeLessThanOrEqual(0);
  await page.screenshot({ path: 'test-results/rel-w2-pay.png', fullPage: true });
  const seen = await amountsOf(page);
  expect([seen.big, seen.button, seen.row, seen.inLink, seen.inCode]).toEqual(Array(5).fill(before));
  expect(sent).toBeGreaterThan(1);
  expect((await sheet(request)).v2.Orders.map((o) => o.total)).toEqual([before]);
});
