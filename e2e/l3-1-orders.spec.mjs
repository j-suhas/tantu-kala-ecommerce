// breaker, L3-1 B, question 1: one wish, one order. The real order script behind the local fake.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';
import { NO, WHO, answer, closeNetwork, fill, openPieces, putBag, reset, rupees, sheet, storage } from './bag-shop.mjs';


const id = (page, name) => page.getByTestId(name);
const orders = async (request) => (await sheet(request)).v2?.Orders ?? [];
let piece;

test.beforeEach(async ({ page, request }) => {
  await reset(request);
  await request.get(`${FAKE}/__delay?ms=0`);
  await closeNetwork(page);
  piece = (await openPieces(request)).pieces[0].slug;
});
async function open(page, who = WHO, bag = [{ slug: piece, qty: 1 }]) {
  await putBag(page, bag);
  await page.goto('/cart/');
  await fill(page, who);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
}

test('one order: button, sheet and screen say one amount', async ({ page, request }) => {
  await open(page);
  const seen = rupees(await id(page, 'place-order').innerText());
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  const [row, ...more] = await orders(request);
  expect(more).toHaveLength(0);
  expect([row.total, rupees(await id(page, 'order-total').innerText())]).toEqual([seen, seen]);
  await expect(id(page, 'order-ref')).toHaveText(row.ref);
});

test('hammering: 6 clicks, Enter held on the button, and submit from a script', async ({ page, request }) => {
  await request.get(`${FAKE}/__delay?ms=1200`);
  await open(page);
  const b = id(page, 'place-order');
  await b.focus();
  await Promise.all([b.click({ clickCount: 3, force: true }), page.keyboard.press('Enter'), page.keyboard.press('Enter'),
    page.evaluate(() => { const f = document.querySelector('form'); for (let i = 0; i < 5; i++) f.requestSubmit(); })]);
  await page.keyboard.press('Enter');
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1500);
  expect(await orders(request)).toHaveLength(1);
});

test('the tab closes while sending, a new tab with the same details: one order', async ({ page, context, request }) => {
  await request.get(`${FAKE}/__delay?ms=1500`);
  await open(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'placing')).toBeVisible();
  await page.waitForTimeout(300);
  await page.close();
  await expect.poll(async () => (await orders(request)).length).toBe(1);
  const next = await context.newPage();
  await closeNetwork(next);
  await next.goto('/cart/');
  console.log('new tab shows:', (await next.locator('#checkout').innerText()).replace(/\s+/g, ' ').slice(0, 160));
  await fill(next);
  await expect(id(next, 'field-city')).toHaveValue('Sample City');
  await id(next, 'place-order').click();
  await expect(id(next, 'order-screen')).toBeVisible({ timeout: 20_000 });
  expect(await orders(request)).toHaveLength(1);
});

test('the same, but she writes her address a little differently: no second order without a question', async ({ page, context, request }) => {
  await request.get(`${FAKE}/__delay?ms=1500`);
  await open(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'placing')).toBeVisible();
  await page.waitForTimeout(300);
  await page.close();
  const next = await context.newPage();
  await closeNetwork(next);
  await next.goto('/cart/');
  await fill(next, { ...WHO, address: '12, Sample Lane, Sample Area' });
  await expect(id(next, 'field-city')).toHaveValue('Sample City');
  await id(next, 'place-order').click();
  await expect(id(next, 'place-failed')).toContainText('may already have this order', { timeout: 20_000 });
  expect(await orders(request)).toHaveLength(1);
});

test('two tabs press together and one never gets its answer: it does not say "not confirmed" for an order that is there', async ({ page, context, request }) => {
  test.setTimeout(100_000);
  const other = await context.newPage();
  await closeNetwork(other);
  await other.route(`${FAKE}/exec`, (r) => r.abort());
  await open(page);
  await open(other);
  // Slow, so that both have pressed before the first has its order: from then on the other shows that order.
  await request.get(`${FAKE}/__delay?ms=2000`);
  await Promise.all([id(page, 'place-order').click(), id(other, 'place-order').click()]);
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 20_000 });
  const ref = await id(page, 'order-ref').innerText();
  await expect(id(other, 'placing')).toBeHidden({ timeout: 30_000 });
  expect(await orders(request)).toHaveLength(1);
  await expect(id(other, 'order-ref')).toHaveText(ref);
});

test('the server saved it, the answer got lost, Retry by itself and by hand: one order, same number', async ({ page, request }) => {
  let n = 0;
  await page.route(`${FAKE}/exec`, async (route) => {
    const res = await route.fetch();
    if (JSON.parse(route.request().postData()).action === 'order.create' && n++ < 3) return route.abort();
    return route.fulfill({ response: res });
  });
  await open(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'retry')).toBeVisible({ timeout: 20_000 });
  await id(page, 'retry').click();
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 20_000 });
  const rows = await orders(request);
  expect(rows).toHaveLength(1);
  await expect(id(page, 'order-ref')).toHaveText(rows[0].ref);
});

test('offline, then online: one order', async ({ page, context, request }) => {
  await open(page);
  await context.setOffline(true);
  await id(page, 'place-order').click();
  await expect(id(page, 'retry')).toBeVisible({ timeout: 20_000 });
  expect(await orders(request)).toHaveLength(0);
  await context.setOffline(false);
  await id(page, 'retry').click();
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 20_000 });
  expect(await orders(request)).toHaveLength(1);
});

test('leaves for the shop while sending, then Back: one order, and she learns its number', async ({ page, request }) => {
  await request.get(`${FAKE}/__delay?ms=1500`);
  await open(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'placing')).toBeVisible();
  await page.waitForTimeout(300);
  await page.goto('/shop/');
  await page.goBack();
  await expect(id(page, 'place-failed').or(id(page, 'order-screen'))).toBeVisible({ timeout: 20_000 });
  if (await id(page, 'retry').isVisible()) await id(page, 'retry').click();
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 20_000 });
  expect(await orders(request)).toHaveLength(1);
});

test('a second order after the first is a second order, also for the same piece', async ({ page, request }) => {
  await open(page);
  await id(page, 'place-order').click();
  const first = await id(page, 'order-ref').innerText();
  await page.waitForTimeout(800); // a tap right after the screen came does not count
  await id(page, 'leave-order').click();
  await page.evaluate((s) => localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: s, qty: 1 }])), piece);
  await page.reload();
  await expect(id(page, 'order-ref')).toHaveText(first); // the unpaid one first
  await page.waitForTimeout(800); // a tap right after the screen came does not count
  await id(page, 'leave-order').click();
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.waitForTimeout(800); // a press right after a change does not count (S3)
  await id(page, 'place-order').click();
  await expect(id(page, 'order-ref')).not.toHaveText(first, { timeout: 20_000 });
  expect(await orders(request)).toHaveLength(2);
});

test('three tabs with one bag, one after the other', async ({ page, context, request }) => {
  const tabs = [page, await context.newPage(), await context.newPage()];
  for (const t of tabs.slice(1)) await closeNetwork(t);
  for (const t of tabs) await open(t);
  // Slow enough that all three are pressed before the first answer comes: after it the other tabs show the order.
  await request.get(`${FAKE}/__delay?ms=2000`);
  await Promise.all(tabs.map((t) => id(t, 'place-order').click()));
  for (const t of tabs) await expect(id(t, 'order-screen')).toBeVisible({ timeout: 20_000 });
  const rows = await orders(request);
  expect(rows).toHaveLength(1);
  for (const t of tabs) await expect(id(t, 'order-ref')).toHaveText(rows[0].ref);
});

test('corrects the address after a lost answer: never "placed" with the old address', async ({ page, request }) => {
  let n = 0;
  await page.route(`${FAKE}/exec`, async (route) => {
    const res = await route.fetch();
    if (JSON.parse(route.request().postData()).action === 'order.create' && n++ < 2) return route.abort();
    return route.fulfill({ response: res });
  });
  await open(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'retry')).toBeVisible({ timeout: 20_000 });
  await id(page, 'back-to-details').click();
  await id(page, 'field-address').fill('99 Other Lane, Other Area');
  await page.waitForTimeout(800); // a press right after a change does not count (S3)
  await id(page, 'place-order').click();
  await expect(id(page, 'place-failed')).toContainText('may already have this order', { timeout: 20_000 });
  expect(await orders(request)).toHaveLength(1);
  // Reload on that screen: what does she learn?
  await page.reload();
  console.log('after a reload:', (await page.locator('#checkout').innerText()).replace(/\s+/g, ' ').slice(0, 200));
});
