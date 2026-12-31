// L3-3 part A: an open order screen stays the order it is, whatever other tabs, Back and a load do (points a to c).
import { test, expect } from '@playwright/test';
import { NO, WHO, closeNetwork, fill, openBag, saved, storage } from './bag-shop.mjs';
import { REF, TOTAL, claimed, front, id, noWayToPay, order, record, reopen, server, settled, tapNow, tapWhen } from './pay-shop.mjs';

const B = 'TK-000000-FAKB';
const orderB = ({ payload }) => ({ ok: true, data: { ref: B, total: payload.clientTotals.total, status: 'Placed', claimToken: 'FAKE-claim-token-00002' } });
const newTab = async (context) => {
  const tab = await context.newPage();
  await closeNetwork(tab);
  return tab;
};
/** Another order on a phone that has one that is not paid: that one comes first. `then`: what happens before the last tap. */
async function orderAfter(tab, then = async () => {}) {
  await openBag(tab, [{ slug: 'full-1000', qty: 1 }]);
  await expect(id(tab, 'order-ref')).toHaveText(REF);
  await settled(tab);
  await id(tab, 'leave-order').click();
  await fill(tab);
  await expect(id(tab, 'field-city')).toHaveValue('Sample City');
  await tab.waitForTimeout(750);
  await then();
  await id(tab, 'place-order').click();
}
test.beforeEach(({ page }) => {
  test.setTimeout(120_000); // two tabs, one or two orders: WebKit on a busy computer needs more than 45 seconds
  return closeNetwork(page);
});

test('another tab places an order: this one keeps its order, says so, and "I\'ve paid" is about its own', async ({ page, context }) => {
  const sent = await server(page, { claim: [claimed()] });
  await order(page);
  const other = await newTab(context);
  await server(other, { create: [orderB] });
  await front(other, page);
  await orderAfter(other);
  await expect(id(other, 'order-ref')).toHaveText(B);
  await expect(other.getByRole('heading', { level: 1 })).toHaveText('Your order is placed');
  // The first tab.
  await front(page, other);
  await expect(page.getByText('There is another order from this device')).toBeVisible();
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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your last order');
});

test('"I\'ve paid" in one tab: the other tab with the same order follows', async ({ page, context }) => {
  await server(page, {});
  await order(page);
  const other = await newTab(context);
  await server(other, { claim: [claimed()] });
  await other.goto('/cart/');
  await expect(other.getByRole('heading', { level: 1 })).toHaveText('Your last order');
  await front(other, page);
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
  await front(other, page);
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
    await expect(page.getByText('There is another order from this device')).toHaveCount(newer ? 1 : 0);
  });

test('a new order after the first one, in the same tab: its own number and amount, and the first is not shown', async ({ page }) => {
  await server(page, { create: [saved(), orderB] });
  await order(page);
  await id(page, 'leave-order').click();
  await expect(id(page, 'bag-empty')).toBeVisible();
  await expect(id(page, 'last-order')).toContainText(REF);
  await page.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-1000","qty":1}]'));
  await page.reload();
  // She left the first order for the cart, so the cart stays, with a way to that order (PAY-DEVICE).
  await expect(id(page, 'last-order')).toContainText(REF);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.waitForTimeout(750);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-ref')).toHaveText(B);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your order is placed');
  await expect(id(page, 'order-total')).toHaveText('₹800'); // 1,000 less 20%, free delivery
  await expect(id(page, 'order-screen')).not.toContainText(REF);
});

test('an answer to "I\'ve paid" that comes after another tab ordered touches only its own order', async ({ page, context }) => {
  await server(page, { claim: [claimed('Payment claimed', { wait: 9500 })] });
  const other = await newTab(context);
  await server(other, { create: [orderB] });
  await order(page);
  // The form is ready before the claim starts: a slow computer needs longer for it than the 9.5 seconds of the answer.
  await orderAfter(other, async () => {
    await front(page, other);
    await id(page, 'ive-paid').click();
    await expect(id(page, 'claiming')).toBeVisible();
    await front(other, page);
  });
  await expect(id(other, 'order-ref')).toHaveText(B);
  await expect(id(page, 'claiming')).toBeVisible(); // the case is real: no answer yet
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed', { timeout: 20_000 });
  await expect(id(page, 'order-ref')).toHaveText(REF);
  expect(JSON.parse(await other.evaluate(() => localStorage.getItem('tk_last_order_v2')))).toMatchObject({ ref: B, status: 'Placed' });
  await expect(id(other, 'ive-paid')).toBeVisible();
});

// ---- What she said about paying belongs to its order (fix round 1, point 1) ----
const LOST = NO({ code: 'SERVER', message: 'x', retryable: true });
const claimedIn = (tab) => tab.evaluate(() => JSON.parse(localStorage.getItem('tk_last_order_v2'))?.claimed);

test('one order in two tabs: "I have not paid yet" in one asks to pay there, and never in the other', async ({ page, context }) => {
  await server(page, { claim: [LOST] });
  await order(page);
  const other = await newTab(context);
  await server(other, {});
  await other.goto('/cart/');
  await expect(id(other, 'ive-paid')).toBeVisible();
  await front(page, other);
  await settled(page);
  await id(page, 'ive-paid').click();
  for (const tab of [page, other]) {
    await expect(id(tab, 'order-screen')).toHaveAttribute('data-view', 'unsaved');
    await noWayToPay(tab);
  }
  await front(other, page);
  await settled(other);
  await id(other, 'not-paid').click();
  await expect(id(other, 'ive-paid')).toBeVisible();
  // Each looks again, also after a visit to the bag.
  for (const tab of [page, other]) await tab.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForTimeout(300);
  await expect(id(other, 'ive-paid')).toBeVisible();
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'unsaved');
  await front(page, other);
  await settled(page);
  await id(page, 'leave-order').click();
  await id(page, 'last-order').click();
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'unsaved');
  await noWayToPay(page);
});

test('while the message of one tab waits, the other cannot take it back', async ({ page, context }) => {
  await server(page, { claim: [{ ...LOST, wait: 7000 }] });
  await order(page);
  const other = await newTab(context);
  await other.goto('/cart/');
  await expect(id(other, 'ive-paid')).toBeVisible();
  await front(page, other);
  await settled(page);
  await id(page, 'ive-paid').click();
  await expect(id(other, 'order-screen')).toHaveAttribute('data-view', 'unsaved');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Please wait a moment');
  await expect(id(other, 'claim-retry')).toBeVisible();
  await expect(id(other, 'not-paid')).toHaveCount(0);
  await noWayToPay(other);
  // The answer is there: now she may say it.
  await expect(id(page, 'not-paid')).toBeVisible({ timeout: 15_000 });
  await expect(id(other, 'not-paid')).toBeVisible();
});

for (const [name, reply, view] of [['Expired', claimed('Expired'), 'expired'], ['Cancelled', claimed('Cancelled'), 'cancelled']])
  test(`"I've paid" is answered with ${name}: after a load WhatsApp still says that she paid`, async ({ page }) => {
    await server(page, { claim: [reply] });
    await order(page);
    await id(page, 'ive-paid').click();
    for (const load of [false, true]) {
      if (load) await page.reload();
      await expect(id(page, 'order-screen')).toHaveAttribute('data-view', view);
      expect(new URL(await id(page, 'order-whatsapp').getAttribute('href')).searchParams.get('text')).toContain(`I paid ₹${TOTAL}.`);
    }
  });

test('the claim failed and 3 days pass: the page still knows that she said it, and "I have not paid yet" leads to the closed screen', async ({ page }) => {
  await server(page, {});
  await reopen(page, record({ hours: 73, claimed: 0 }));
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'unsaved');
  await noWayToPay(page);
  await settled(page);
  await id(page, 'not-paid').click();
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'late');
  await noWayToPay(page, { amount: false });
  expect(await claimedIn(page)).toBeUndefined();
});

test('a press that began before the order screen came does nothing on it, however late the finger goes up', async ({ page }) => {
  await server(page, { create: [{ ...saved()({ payload: { clientTotals: { total: TOTAL } } }), wait: 1500 }] });
  await openBag(page, [{ slug: 'full-500', qty: 1 }]);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.waitForTimeout(750);
  await id(page, 'place-order').click();
  // The page still deals with the press before it when this finger goes down. It must not forget the finger for that.
  await page.evaluate(() => {
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', isPrimary: true }));
  });
  await expect(id(page, 'ive-paid')).toBeVisible();
  await page.waitForTimeout(1200); // longer than the 0.7 seconds
  const press = () => id(page, 'ive-paid').evaluate((b) => b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })));
  await press();
  await page.waitForTimeout(200);
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'pay');
  await id(page, 'ive-paid').click(); // the next one counts
  await expect(id(page, 'order-screen')).not.toHaveAttribute('data-view', 'pay');
});

// ---- Fix round 2 ----
for (const [name, reply] of [['is saved', claimed()], ['gets no answer', LOST]])
  test(`hidden tab: another tab claims this order (the claim ${name}) and then places a new one: this one never asks to pay again`, async ({ page, context }) => {
    await server(page, {});
    await order(page);
    const other = await newTab(context);
    await server(other, { create: [orderB], claim: [reply] });
    await other.goto('/cart/');
    await expect(id(other, 'ive-paid')).toBeVisible();
    await front(other, page);
    await settled(other);
    await id(other, 'ive-paid').click();
    await expect(id(other, 'order-screen')).toHaveAttribute('data-view', /claimed|unsaved/);
    await openBag(other, [{ slug: 'full-1000', qty: 1 }]);
    if (reply === LOST) {
      await expect(id(other, 'order-screen')).toHaveAttribute('data-view', 'unsaved');
      await settled(other);
      await id(other, 'leave-order').click();
    }
    await fill(other);
    await expect(id(other, 'field-city')).toHaveValue('Sample City');
    await other.waitForTimeout(750);
    await id(other, 'place-order').click();
    await expect(id(other, 'order-ref')).toHaveText(B);
    await front(page, other);
    await expect(id(page, 'order-ref')).toHaveText(REF);
    await expect(id(page, 'order-screen')).toContainText(B); // the notice
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', /claimed|unsaved/);
    await noWayToPay(page);
  });

test('the news of a claim comes only when the record is already of the next order: it still counts, also from the bag', async ({ page }) => {
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await page.evaluate(([a, b]) => {
    localStorage.setItem('tk_last_order_v2', JSON.stringify(b));
    window.dispatchEvent(new StorageEvent('storage', { key: 'tk_last_order_v2', newValue: JSON.stringify(a), storageArea: localStorage }));
  }, [record({ claimed: 0 }), record({ ref: B })]);
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'unsaved');
  await expect(id(page, 'order-ref')).toHaveText(REF);
  await noWayToPay(page);
});

test('a notice about another order pushes the page down: a tap in that moment does not count', async ({ page }) => {
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  await page.evaluate((b) => {
    localStorage.setItem('tk_last_order_v2', JSON.stringify(b));
    window.dispatchEvent(new StorageEvent('storage', { key: 'tk_last_order_v2', newValue: JSON.stringify(b), storageArea: localStorage }));
  }, record({ ref: B }));
  await tapWhen(page, 'ive-paid', 'There is another order from this device');
  await page.waitForTimeout(200);
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'pay');
  await settled(page);
  await tapNow(page, 'ive-paid');
  await expect(id(page, 'order-screen')).not.toHaveAttribute('data-view', 'pay');
});

test('a press that became a scroll is forgotten: the next tap without a known start counts', async ({ page }) => {
  await reopen(page, record());
  await page.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', isPrimary: true })));
  await expect(id(page, 'ive-paid')).toBeVisible();
  await page.evaluate(() => {
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', isPrimary: true }));
    document.body.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerType: 'touch', isPrimary: true }));
    localStorage.setItem('tk_last_order_v2', JSON.stringify({ ...JSON.parse(localStorage.getItem('tk_last_order_v2')), claimed: 0 }));
    window.dispatchEvent(new Event('focus'));
  });
  await expect(id(page, 'not-paid')).toBeVisible();
  await page.waitForTimeout(900);
  await tapNow(page, 'not-paid');
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'pay');
});
