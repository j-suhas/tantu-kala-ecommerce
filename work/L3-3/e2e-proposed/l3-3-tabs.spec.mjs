// L3-3 part A: an open order screen stays the order it is, whatever other tabs, Back and a load do (points a to c).
import { test, expect } from '@playwright/test';
import { WHO, closeNetwork, fill, openBag, saved, storage } from '../../L3-1/e2e-proposed/bag-shop.mjs';
import { REF, TOTAL, claimed, id, noWayToPay, order, record, reopen, server, settled } from './pay-shop.mjs';

const B = 'TK-000000-FAKB';
const orderB = ({ payload }) => ({ ok: true, data: { ref: B, total: payload.clientTotals.total, status: 'Placed', claimToken: 'FAKE-claim-token-00002' } });
const newTab = async (context) => {
  const tab = await context.newPage();
  await closeNetwork(tab);
  return tab;
};
/** Another order on a phone that has one that is not paid: that one comes first. */
async function orderAfter(tab) {
  await openBag(tab, [{ slug: 'full-1000', qty: 1 }]);
  await expect(id(tab, 'order-ref')).toHaveText(REF);
  await settled(tab);
  await id(tab, 'leave-order').click();
  await fill(tab);
  await expect(id(tab, 'field-city')).toHaveValue('Sample City');
  await tab.waitForTimeout(750);
  await id(tab, 'place-order').click();
}
test.beforeEach(({ page }) => closeNetwork(page));

test('another tab places an order: this one keeps its order, says so, and "I\'ve paid" is about its own', async ({ page, context }) => {
  const sent = await server(page, { claim: [claimed()] });
  await order(page);
  const other = await newTab(context);
  await server(other, { create: [orderB] });
  await orderAfter(other);
  await expect(id(other, 'order-ref')).toHaveText(B);
  await expect(other.locator('h1')).toHaveText('Your order is placed');
  // The first tab.
  await expect(page.getByText('There is another order from this phone')).toBeVisible();
  await expect(id(page, 'order-screen')).toContainText(B);
  await expect(id(page, 'order-ref')).toHaveText(REF);
  await expect(id(page, 'order-total')).toHaveText(`₹${TOTAL}`);
  expect(new URL(await id(page, 'pay-app').getAttribute('href')).searchParams.get('am')).toBe(`${TOTAL}.00`);
  await settled(page);
  await id(page, 'ive-paid').click();
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed');
  await expect(id(page, 'order-ref')).toHaveText(REF);
  expect(sent.claim[0].payload).toEqual({ ref: REF, claimToken: 'FAKE-claim-token-00001' });
  // The other order is still to be paid.
  await expect(id(other, 'order-screen')).toHaveAttribute('data-view', 'pay');
  expect(JSON.parse(await other.evaluate(() => localStorage.getItem('tk_last_order_v2')))).toMatchObject({ ref: B, status: 'Placed' });
  // After a load this tab shows the last order of the phone, and does not call it "placed".
  await page.reload();
  await expect(id(page, 'order-ref')).toHaveText(B);
  await expect(page.locator('h1')).toHaveText('An order from this phone is not paid yet');
});

test('"I\'ve paid" in one tab: the other tab with the same order follows', async ({ page, context }) => {
  await server(page, {});
  await order(page);
  const other = await newTab(context);
  await server(other, { claim: [claimed()] });
  await other.goto('/cart/');
  await expect(other.locator('h1')).toHaveText('An order from this phone is not paid yet');
  await settled(other);
  await id(other, 'ive-paid').click();
  await expect(id(other, 'order-screen')).toHaveAttribute('data-view', 'claimed');
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed');
  await noWayToPay(page);
});

test('the link to the last order in an open bag goes when that order is claimed in another tab', async ({ page, context }) => {
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  await id(page, 'leave-order').click();
  await expect(id(page, 'last-order')).toBeVisible();
  const other = await newTab(context);
  await server(other, { claim: [claimed()] });
  await other.goto('/cart/');
  await expect(id(other, 'ive-paid')).toBeVisible();
  await settled(other);
  await id(other, 'ive-paid').click();
  await expect(id(other, 'order-screen')).toHaveAttribute('data-view', 'claimed');
  await expect(id(page, 'last-order')).toHaveCount(0);
});

test('Back from another page: still this order, with its details gone, and not "placed" again as a new one', async ({ page }) => {
  await server(page, {});
  await order(page);
  await page.goto('/about/');
  await page.goBack();
  await expect(id(page, 'order-ref')).toHaveText(REF);
  await expect(id(page, 'ive-paid')).toBeVisible();
  const kept = await storage(page);
  for (const v of Object.values(WHO)) expect(kept).not.toContain(v);
});

/** The browser brings a page back from its memory: `pageshow` with `persisted`, as on a phone. */
const fromMemory = (page) => page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
for (const [name, rec, view, newer] of [
  ['the same order, claimed since', record({ status: 'Payment claimed' }), 'claimed', false],
  ['a newer order in storage', record({ ref: B, total: 999 }), 'pay', true],
])
  test(`back from the browser's memory, ${name}: the order on the page stays`, async ({ page }) => {
    await server(page, {});
    await order(page);
    await page.evaluate((r) => localStorage.setItem('tk_last_order_v2', JSON.stringify(r)), rec);
    await fromMemory(page);
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', view);
    await expect(id(page, 'order-ref')).toHaveText(REF);
    await expect(id(page, 'order-screen')).not.toContainText('999');
    await expect(page.getByText('There is another order from this phone')).toHaveCount(newer ? 1 : 0);
  });

test('a new order after the first one, in the same tab: its own number and amount, and the first is not shown', async ({ page }) => {
  await server(page, { create: [saved(), orderB] });
  await order(page);
  await id(page, 'leave-order').click();
  await expect(id(page, 'bag-empty')).toBeVisible();
  await expect(id(page, 'last-order')).toContainText(REF);
  await page.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-1000","qty":1}]'));
  await page.reload();
  // The first order is not paid, so it comes first and says that nothing new is confirmed.
  await expect(page.locator('h1')).toHaveText('An order from this phone is not paid yet');
  await settled(page);
  await id(page, 'leave-order').click();
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.waitForTimeout(750);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-ref')).toHaveText(B);
  await expect(page.locator('h1')).toHaveText('Your order is placed');
  await expect(id(page, 'order-total')).toHaveText('₹800'); // 1,000 less 20%, free delivery
  await expect(id(page, 'order-screen')).not.toContainText(REF);
});

test('an answer to "I\'ve paid" that comes after another tab ordered touches only its own order', async ({ page, context }) => {
  await server(page, { claim: [claimed('Payment claimed', { wait: 9500 })] });
  const other = await newTab(context);
  await server(other, { create: [orderB] });
  await order(page);
  await id(page, 'ive-paid').click();
  await expect(id(page, 'claiming')).toBeVisible();
  await orderAfter(other);
  await expect(id(page, 'claiming')).toBeVisible(); // the case is real: no answer yet
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed', { timeout: 20_000 });
  await expect(id(page, 'order-ref')).toHaveText(REF);
  expect(JSON.parse(await other.evaluate(() => localStorage.getItem('tk_last_order_v2')))).toMatchObject({ ref: B, status: 'Placed' });
  await expect(id(other, 'ive-paid')).toBeVisible();
});
