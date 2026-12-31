// PAY-DEVICE, F1 of the buying test: beside e2e/qa-buy-device.spec.mjs, the other texts of a translated page and the last guard.
import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag } from './bag-shop.mjs';
import { id, order, server, settled } from './pay-shop.mjs';

const ONE = [{ slug: 'full-500', qty: 1 }];
/** As Chrome does: every text goes into elements of its own, and the text the page made is no longer in it. */
const translate = (page) => page.evaluate(() => {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walk.nextNode()) if (walk.currentNode.data.trim() && !walk.currentNode.parentElement.closest('script, style, noscript, textarea, font')) texts.push(walk.currentNode);
  for (const n of texts) {
    const font = document.createElement('font');
    font.textContent = n.data;
    n.replaceWith(font);
  }
});
const errors = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  return closeNetwork(page);
});
test.afterEach(() => expect(errors).toEqual([]));

test('translated: every line of the cart says what is true now, and the way to an empty cart works', async ({ page }) => {
  await openBag(page, [...ONE, { slug: 'two-left', qty: 1 }]);
  await fill(page, { giftMessage: 'abc' });
  await translate(page);
  await id(page, 'bag-line').nth(1).getByRole('button', { name: 'One more' }).click();
  await expect(id(page, 'line-price').nth(1)).toHaveText('₹200');
  await expect(id(page, 'sum-pieces')).toHaveText('₹700');
  await expect(id(page, 'free-delivery')).toHaveText('Add ₹48 more for free delivery');
  await expect(page.locator('.co-good').first()).toContainText('You save ₹140.');
  await id(page, 'field-giftMessage').fill('abcdef');
  await expect(page.locator('.co-count').first()).toContainText('6 / 500');
  await translate(page);
  await id(page, 'line-qty').nth(1).fill('5');
  await id(page, 'line-qty').nth(1).press('Enter');
  await expect(id(page, 'fix-bag')).toHaveCount(1);
  await expect(page.locator('.co-sum')).not.toContainText('Next you get an order number');
  await expect(id(page, 'place-order')).toHaveText('Place order');
  await translate(page);
  for (const left of [1, 0]) {
    await id(page, 'line-remove').first().click();
    await expect(id(page, 'bag-line')).toHaveCount(left);
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your cart is empty');
});
test('translated: from the wrong fields to the order, each message is the right one', async ({ page }) => {
  const sent = await server(page, {});
  await openBag(page, ONE);
  await settled(page);
  await id(page, 'place-order').click();
  await expect(page.locator('#co-problem strong')).toHaveText('Check 4 details');
  await translate(page);
  await id(page, 'field-name').fill('Asha Sample');
  await expect(page.locator('#co-problem strong')).toHaveText('Check 3 details');
  await fill(page);
  await expect(page.locator('#co-problem')).toHaveCount(0);
  await translate(page);
  await settled(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  expect(sent.create).toHaveLength(1);
});
test('translated: "Copied" comes and goes on the pay screen', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} }, configurable: true }));
  await server(page, {});
  await order(page, ONE);
  await translate(page);
  await id(page, 'copy-amount').click();
  await expect(id(page, 'copy-amount')).toHaveText('✓ Copied');
  await translate(page);
  await expect(id(page, 'copy-amount')).toHaveText('Copy amount', { timeout: 6000 });
});

// ---- Whatever a browser puts on the button ----
const onButton = (page, text) => id(page, 'place-order').evaluate((b, t) => (b.textContent = t), text);
const ready = async (page) => {
  await openBag(page, ONE);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await settled(page);
};
test('another amount on the button: nothing is ordered, the right total is said and drawn, and the next press orders it', async ({ page }) => {
  const sent = await server(page, {});
  await ready(page);
  await onButton(page, 'Place order for ₹389');
  await id(page, 'place-order').click();
  await expect(page.locator('#co-problem')).toContainText('Please check your total');
  await expect(page.locator('#co-problem')).toContainText('It is ₹489.');
  await expect(page.locator('#co-problem')).toBeFocused();
  await expect(id(page, 'place-order')).toHaveText('Place order for ₹489');
  await expect(id(page, 'field-name')).toHaveValue('Sample Customer');
  await settled(page);
  expect(sent.create).toHaveLength(0);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-total')).toHaveText('₹489');
  expect(sent.create).toHaveLength(1);
});
test('the right amount in other digits: the first press orders', async ({ page }) => {
  const sent = await server(page, {});
  await ready(page);
  await onButton(page, '₹४८९ का ऑर्डर दें');
  await id(page, 'place-order').click();
  await expect(id(page, 'order-total')).toHaveText('₹489');
  expect(sent.create).toHaveLength(1);
});
test('no amount that can be read: one more press, and never more than one', async ({ page }) => {
  const sent = await server(page, {});
  await ready(page);
  await onButton(page, 'Order now');
  await id(page, 'place-order').click();
  await expect(page.locator('#co-problem')).toContainText('It is ₹489.');
  await settled(page);
  expect(sent.create).toHaveLength(0);
  await onButton(page, 'Order now');
  await id(page, 'place-order').click();
  await expect(id(page, 'order-total')).toHaveText('₹489');
  expect(sent.create).toHaveLength(1);
});
test('no amount that can be read, and a second tap right after the first: nothing is ordered before she can read the message', async ({ page }) => {
  const sent = await server(page, {});
  await ready(page);
  await onButton(page, 'Order now');
  // Two taps of a finger, 200 ms apart, each on what is the button then.
  await page.evaluate(async () => {
    const tap = async () => {
      const b = document.querySelector('[data-testid="place-order"]');
      const send = (type) => b.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, detail: Number(type === 'click') }));
      send('pointerdown');
      await new Promise((r) => setTimeout(r, 30));
      send('pointerup');
      send('click');
    };
    await tap();
    await new Promise((r) => setTimeout(r, 200));
    document.querySelector('[data-testid="place-order"]').textContent = 'Order now';
    await tap();
  });
  await expect(page.locator('#co-problem')).toContainText('It is ₹489.');
  await page.waitForTimeout(500);
  expect(sent.create).toHaveLength(0);
  await expect(id(page, 'place-order')).toBeEnabled();
});
test('no text inside something to press takes the press for itself', async ({ page }) => {
  const taken = () => page.evaluate(() => [...document.querySelectorAll('tk-t')].filter((t) => t.closest('button, label, a, summary') && getComputedStyle(t).pointerEvents !== 'none').map((t) => t.textContent));
  await server(page, {});
  await ready(page);
  expect(await page.locator('label tk-t').count()).toBeGreaterThan(5);
  expect(await taken()).toEqual([]);
  await id(page, 'place-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible();
  expect(await page.locator('button tk-t').count()).toBeGreaterThan(4);
  expect(await taken()).toEqual([]);
});
test('the order left and opened again without a load: on a computer the page says that she can have paid', async ({ page }) => {
  await server(page, {});
  await order(page, ONE);
  const computer = !(await id(page, 'show-qr').count());
  await expect(page.locator('#checkout')).not.toContainText("We can't tell from this page");
  await id(page, 'leave-order').click();
  await settled(page);
  await id(page, 'last-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible();
  if (computer) await expect(page.locator('#checkout')).toContainText("We can't tell from this page if you have paid");
  else await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your order is placed');
});
