import { expect, test } from '@playwright/test';
import { closeNetwork, id, server, settled, order, SHOTS } from './kit.mjs';
test('order, one more piece from the shop within 30 minutes, cart icon', async ({ page, request }, info) => {
  await closeNetwork(page); await server(page, {}); await order(page);
  await page.goto('/shop/'); const href = await page.getByTestId('product-card').first().locator('a').first().getAttribute('href');
  await page.goto(href); await page.locator('#add-btn').click(); await page.waitForTimeout(400);
  console.log('icon', await page.locator('#cart-link').getAttribute('aria-label'));
  await page.locator('#cart-link').click(); await id(page, 'order-screen').waitFor(); await page.waitForTimeout(700);
  const at = (n) => id(page, n).evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY));
  console.log(info.project.name, 'h1:', await page.locator('h1').innerText(), '| "still in your cart" at', await at('still-in-bag'), '| back to cart at', await at('leave-order'), '| screen', await page.evaluate(() => innerHeight), '| items named', await id(page, 'order-items').count());
  await page.screenshot({ path: `${SHOTS}/second-piece-${info.project.name}.png` });
});
