// Device tester findings, bulk request page (work/L4-2/tests/device.md).
import { expect, test } from '@playwright/test';
import { A, B, id, line, many, open, pretend, send, who } from '../e2e-proposed/help.mjs';

test('finding B1: "One more" after a number in Hindi digits adds one', async ({ context, page }) => {
  await pretend(context);
  await open(page, [{ slug: A.slug, qty: 20 }]);
  const qty = line(page, 0).getByTestId('line-qty');
  await qty.fill('२५'); // २५, which the page counts as 25
  await expect(id(page, 'field-quantity')).toHaveValue('25');
  await line(page, 0).getByRole('button', { name: 'One more' }).click();
  await expect(qty).toHaveValue('26');
});

test('finding B2: 320 px, text twice as large, keyboard open: the field picked in the list is on the screen', async ({ context, page }, info) => {
  test.skip(info.project.name !== 'android-small', 'one engine is enough');
  await pretend(context);
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, [{ slug: A.slug, qty: 20 }]);
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await page.setViewportSize({ width: 320, height: 320 }); // the keyboard
  await send(page);
  await page.locator('#rq-problem a[href="#rq-phone"]').click();
  await expect(page.locator('#rq-phone')).toBeFocused();
  await expect(page.locator('#rq-phone')).toBeInViewport({ ratio: 1 });
});

test('finding B3: one piece is said as one piece', async ({ context, page }) => {
  await pretend(context);
  await open(page, [{ slug: A.slug, qty: 1 }]);
  await expect(page.locator('#request [role="status"]', { hasText: 'in the list' })).toHaveText('1 piece in the list');
});

// Green: kept, the wedding order on one screen. Two kinds, sixty pieces, sent once, also with a second tap.
test('sixty pieces go once, with the numbers as they stand on the page', async ({ context, page }) => {
  const server = await pretend(context, (m) => (m.action === 'request.create' ? 1500 : undefined));
  await open(page, [{ slug: A.slug, qty: 30 }, { slug: B.slug, qty: 30 }]);
  await expect(id(page, 'field-quantity')).toHaveValue('60');
  await who(page);
  await id(page, 'send').dblclick();
  await expect(id(page, 'request-sent')).toBeVisible();
  expect(server.sent.filter((m) => m.action === 'request.create')).toHaveLength(1);
  expect(server.requests[0].payload.cart.map((l) => l.qty)).toEqual([30, 30]);
});

test('finding B4 and B5: the hint is true for a number she typed, and the buttons name the piece', async ({ context, page }) => {
  await pretend(context);
  await open(page, [{ slug: A.slug, qty: 20 }]);
  const all = id(page, 'field-quantity');
  await expect(all).toHaveAccessibleDescription('Filled from your bag. Change it if you like.');
  await all.fill('100');
  await expect(all).toHaveAccessibleDescription('You typed this. The pieces above make 20.');
  await all.fill('');
  await all.blur();
  await expect(all).toHaveAccessibleDescription('Filled from your bag. Change it if you like.');
  for (const label of ['One less', 'One more']) await expect(page.getByRole('button', { name: `${label} of ${A.name}`, exact: true })).toBeVisible();
});
