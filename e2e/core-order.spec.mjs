// The core check of the brutal test (charters/core.md) as a permanent test: one real order on every device, from the
// shop to the sheet. The total shown = the UPI amount = the amount in the sheet, and "I've paid" reaches the same row.
// Prices are worked out here from the price list and the settings of the page, not taken from the page's own sum.
import { test, expect } from '@playwright/test';
import { WHO, closeNetwork, fill, id, openPieces, reset, rupees, sheet } from './bag-shop.mjs';
import { amountsOf, settled } from './pay-shop.mjs';

test.beforeEach(async ({ page, request }) => {
  await reset(request);
  await closeNetwork(page);
});

test('one order end to end: total shown = UPI amount = sheet amount, then "I\'ve paid"', async ({ page, request }) => {
  const { pieces, settings } = await openPieces(request);
  const [a, b] = pieces;
  await page.goto('/shop/');
  await page.getByTestId('product-card').locator(`a[href="/products/${a.slug}/"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`/products/${a.slug}/$`));
  await page.locator('#qty-inc').click();
  await page.locator('#add-btn').click();
  await expect(page.locator('#cart-count')).toHaveText('2');
  await page.goto(`/products/${b.slug}/`);
  await page.locator('#add-btn').click();
  await expect(page.locator('#cart-count')).toHaveText('3');
  await page.locator('#cart-link').click();

  const list = (await (await request.get('/pricing.json')).json()).products;
  const unit = (slug) => {
    const { price, discountPercent } = list.find((p) => p.slug === slug);
    return Math.ceil((price * (100 - discountPercent)) / 100);
  };
  const goods = unit(a.slug) * 2 + unit(b.slug);
  await expect(id(page, 'bag-line')).toHaveCount(2);
  expect(rupees(await id(page, 'sum-pieces').innerText())).toBe(goods);
  const offer = (await id(page, 'sum-offer').count()) ? rupees(await id(page, 'sum-offer').innerText()) : 0;
  const { standard, freeAbove } = settings.shipping;
  const delivery = freeAbove && goods - offer >= freeAbove ? 0 : standard;
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  const total = goods - offer + delivery;
  expect(rupees(await id(page, 'sum-total').innerText())).toBe(total);
  expect(rupees(await id(page, 'place-order').innerText())).toBe(total);
  await page.waitForTimeout(750); // a press right after a change does not count
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  await settled(page);

  const { big, button, row, inLink, inCode } = await amountsOf(page);
  expect([big, button, row, inLink, inCode]).toEqual(Array(5).fill(total));
  const state = await sheet(request);
  expect(state.v2.Orders).toHaveLength(1);
  const [order] = state.v2.Orders;
  expect(order).toMatchObject({ total, itemsSubtotal: goods, discount: offer, delivery, status: 'Placed', name: WHO.name, phone: `+91${WHO.phone}` });
  await expect(id(page, 'order-ref')).toHaveText(order.ref);
  // Every piece has its own row, with the price of today.
  expect(state.v2.OrderItems.map((i) => [i.ref, i.slug, i.qty, i.unitPrice, i.lineTotal])).toEqual(
    [[order.ref, a.slug, 2, unit(a.slug), unit(a.slug) * 2], [order.ref, b.slug, 1, unit(b.slug), unit(b.slug)]]);
  // The shop's own email names the order.
  expect(state.outbox.some((m) => `${m.subject} ${m.body}`.includes(order.ref))).toBe(true);

  await id(page, 'ive-paid').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("Thank you. We'll check your payment.");
  const after = (await sheet(request)).v2.Orders;
  expect(after.map((o) => [o.ref, o.status, o.total])).toEqual([[order.ref, 'Payment claimed', total]]);
  await page.goto('/shop/');
  await expect(page.locator('#cart-link')).toHaveAttribute('aria-label', 'Cart');
  await expect(page.locator('#cart-count')).toBeHidden();
});
