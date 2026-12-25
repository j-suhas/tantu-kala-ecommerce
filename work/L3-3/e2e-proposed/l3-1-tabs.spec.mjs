// L3-1 part B, S1: two tabs share one key. An order of another tab is shown as her own only when this tab sent the
// very same message. A tab that sent something else, or was refused, keeps her details and says what happened.
import { test, expect } from '@playwright/test';
import { NO, WHO, answer, closeNetwork, fill, holdAnswer, openBag, saved, storage } from './bag-shop.mjs';

const A = [{ slug: 'full-500', qty: 1 }];
const MORE = [...A, { slug: 'full-200', qty: 2 }];
const OTHER = { ...WHO, address: '99 Other Street, Other Area' };
const id = (page, name) => page.getByTestId(name);
const press = (page) => id(page, 'place-order').click();
const KEY = NO({ code: 'INVALID_FIELD', field: 'key', message: 'x', retryable: false });
const PRICES = NO({
  code: 'PRICE_CHANGED', message: 'x', retryable: false,
  detail: {
    totals: { itemsSubtotal: 1000, discount: 120, delivery: 0, wrapFee: 0, total: 880 },
    lines: [{ index: 0, slug: 'full-500', unitPrice: 600, lineTotal: 600 }, { index: 1, slug: 'full-200', unitPrice: 200, lineTotal: 400 }],
    offerLabel: null, codeStatus: null,
  },
});
const GONE = NO({ code: 'UNAVAILABLE', message: 'x', retryable: false, detail: { slugs: ['full-200'] } });
const second = ({ payload }) => ({ ok: true, data: { ref: 'TK-000000-FAKB', total: payload.clientTotals.total, status: 'Placed', claimToken: 'FAKE-claim-token-00002' } });

/** Two tabs with one bag. The first one is on its way with A when this gives them back, and gets its answer at letA(). */
async function two(page, context, who, bag, ...replies) {
  const hold = holdAnswer();
  const other = await context.newPage();
  await closeNetwork(other);
  const sentA = await answer(page, (b) => ({ ...saved()(b), until: hold.until }));
  const sentB = await answer(other, ...replies);
  for (const [p, w] of [[page, WHO], [other, who]]) {
    await openBag(p, A);
    await fill(p, w);
    await expect(id(p, 'field-city')).toHaveValue('Sample City');
  }
  await press(page);
  await expect(id(page, 'placing')).toBeVisible();
  if (bag) {
    await page.evaluate((l) => localStorage.setItem('tk_cart_v2', JSON.stringify(l)), bag);
    await expect(id(other, 'bag-line')).toHaveCount(bag.length);
    await other.waitForTimeout(800); // a press right after a change does not count
  }
  return { other, sentA, sentB, letA: hold.release };
}
/** The message of the other tab is out, and what comes back at once is there. */
async function sentBy(other, sentB) {
  await expect.poll(() => sentB.length).toBeGreaterThan(0);
  await other.waitForTimeout(300);
}
/** What the other tab must say, and must not. */
async function notHers(other) {
  await expect(id(other, 'placing')).toHaveCount(0, { timeout: 30_000 });
  await expect(other.locator('#co-problem')).toContainText('Another tab placed an order', { timeout: 10_000 });
  await expect(other.locator('#co-problem')).toContainText('TK-000000-FAKA');
  await expect(id(other, 'order-screen')).toHaveCount(0);
}

test.beforeEach(({ page }) => closeNetwork(page));

for (const [name, reply] of [['refused as a known key', KEY], ['no answer', 'offline'], ['new prices', PRICES], ['a piece sold out', GONE]])
  for (const when of ['before the other tab has its order', 'after it'])
    test(`another address and one more piece, ${name} ${when}: her details stay, and it is not "placed"`, async ({ page, context }) => {
      test.setTimeout(90_000);
      const late = when === 'after it';
      const holdB = holdAnswer();
      const first = !late ? reply : { ...(reply === 'offline' ? { ok: false, error: { code: 'x' } } : reply), until: holdB.until };
      const { other, sentA, sentB, letA } = await two(page, context, OTHER, MORE, first);
      await press(other);
      await sentBy(other, sentB);
      letA();
      await expect(id(page, 'order-screen')).toBeVisible({ timeout: 20_000 });
      holdB.release();
      await notHers(other);
      expect(sentB[0].key).toBe(sentA[0].key); // the case is real: one key, two messages
      expect(sentB[0].payload).not.toEqual(sentA[0].payload);
      await expect(id(other, 'field-address')).toHaveValue(OTHER.address);
      await expect(id(other, 'field-name')).toHaveValue(WHO.name);
      await expect(id(other, 'bag-line')).toHaveCount(1); // what the other tab ordered is out of the bag
      expect(await storage(other)).toContain(OTHER.address);
      expect(await storage(page)).not.toContain(WHO.address);
      // She can order it, as a new order.
      if (reply === GONE) return;
      await other.unroute(/exec/);
      const next = await answer(other, second);
      await other.waitForTimeout(800);
      await press(other);
      await expect(id(other, 'order-ref')).toHaveText('TK-000000-FAKB');
      expect(next[0].key).not.toBe(sentA[0].key);
      expect(next[0].payload.customer.address).toBe(OTHER.address);
      expect(next[0].payload.items).toEqual([{ slug: 'full-200', qty: 2 }]);
    });

test('only the address differs: the bag is empty then, the text is still there, and so are her details', async ({ page, context }) => {
  const { other, sentB, letA } = await two(page, context, OTHER, null, KEY);
  await press(other);
  await sentBy(other, sentB);
  letA();
  await expect(id(other, 'place-failed')).toBeVisible();
  await notHers(other);
  await expect(id(other, 'bag-empty')).toBeVisible();
  await page.evaluate((l) => localStorage.setItem('tk_cart_v2', JSON.stringify(l)), A);
  await expect(id(other, 'field-address')).toHaveValue(OTHER.address);
});

test('no answer, then to the shop and back after the other tab has its order: not "placed", details there', async ({ page, context }) => {
  const { other, letA } = await two(page, context, OTHER, MORE, 'offline');
  await press(other);
  await expect(id(other, 'placing')).toBeVisible();
  await other.goto('/shop/');
  letA();
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 20_000 });
  await other.goto('/cart/');
  await notHers(other);
  await expect(id(other, 'field-address')).toHaveValue(OTHER.address);
});

test('the same message, no answer here: the order of the other tab is hers, with its pieces', async ({ page, context }) => {
  const { other, sentA, sentB, letA } = await two(page, context, WHO, null, 'offline');
  await press(other);
  await sentBy(other, sentB);
  letA();
  await expect(id(other, 'order-ref')).toHaveText('TK-000000-FAKA', { timeout: 30_000 });
  expect(sentB[0]).toEqual(sentA[0]);
  await expect(id(other, 'order-total')).toHaveText('₹489'); // 500 less 20% is 400, and 89
  expect(await storage(other)).not.toContain(WHO.address);
});

test('typed but never sent: the other order is not shown as hers, and her text stays', async ({ page, context }) => {
  const { other, letA } = await two(page, context, OTHER, MORE);
  letA();
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 20_000 });
  await notHers(other);
  await expect(id(other, 'field-address')).toHaveValue(OTHER.address);
  await expect(id(other, 'last-order')).toContainText('TK-000000-FAKA');
});
