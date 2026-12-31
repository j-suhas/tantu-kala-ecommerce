// Pages that stand open while the owner publishes: a form, a product page, the cart just before the press, the saved order.
import { join } from 'node:path';
import { test, expect, id, rupees } from './kit.mjs';
import { open } from './open-bag.mjs';
import { picture, pick, picked } from './photos.mjs';
const T = process.env.TK_SHOP; const A = join(T, 'uat/A'), B = join(T, 'uat/B');
test('a form that was open', async ({ page, s, web }) => {
  web.use(A); await page.goto('/custom-order/'); await expect(id(page, 'field-name')).toBeVisible(); web.use(B);
  for (const [k, v] of Object.entries({ description: 'x', name: 'Asha Sample', phone: '9000000001' })) await id(page, `field-${k}`).fill(v);
  await pick(page, await picture()); await picked(page, 1); await id(page, 'send').click(); await expect(id(page, 'request-sent')).toBeVisible(); web.use(A);
});
test('a product page that was open', async ({ page, s, web }) => {
  web.use(A); const p = web.feed().products[5]; await page.goto(`/products/${p.slug}/`); await page.waitForTimeout(500); web.use(B);
  await page.getByRole('button', { name: /add to cart/i }).first().click(); await page.waitForTimeout(500); await page.goto('/cart/'); await page.waitForTimeout(500);
  console.log(await id(page, 'place-order').innerText()); expect(rupees(await id(page, 'place-order').innerText())).toBe(270 + 99); web.use(A);
});
// The pay screen is a file of its own with a new name in every build. Expected: she sees how to pay without another step.
test('F1: the order is saved right after a publish, and the pay screen comes', async ({ page, s, web }) => {
  web.use(A); await open(page, [{ slug: web.feed().products[13].slug, qty: 3 }]);
  const before = rupees(await id(page, 'place-order').innerText()); web.use(B); s.g.props.x = '';
  for (let i = 0; i < 2 && !s.rows('Orders').length; i++) { await id(page, 'place-order').click(); await page.waitForTimeout(1500); }
  console.log(before, s.rows('Orders').map((o) => o.total), (await page.locator('#checkout').innerText()).replace(/\n+/g, ' | ').slice(0, 200)); web.use(A);
  await expect(id(page, 'ive-paid')).toBeVisible({ timeout: 2000 });
});
test('F2: the price of the gift wrap is the same in both places', async ({ page, s, web }) => {
  web.use(A); await open(page, [{ slug: web.feed().products[0].slug, qty: 1 }], { wrap: true }); web.use(B);
  await id(page, 'place-order').click(); await expect(page.getByText('Prices were updated')).toBeVisible();
  const label = /Gift wrap the order, ₹(\d+)/.exec(await page.locator('#checkout').innerText())[1]; const sum = rupees(await id(page, 'sum-wrap').innerText()); web.use(A); expect(Number(label)).toBe(sum);
});
