// R-43: a preview says on every page that it is not the shop, and once more above the way to pay. The live shop says nothing.
// The build with a word nobody knows at the switch is also built as a preview (mode-server.mjs).
import { test, expect } from '@playwright/test';
import { TYPO_URL } from '../playwright.config.mjs';
import { closeNetwork, id, openPieces } from './bag-shop.mjs';
import { record } from './pay-shop.mjs';

const LINE = "Test shop. Orders here are not real, so please don't pay.";
const kept = (page) => page.addInitScript((r) => localStorage.setItem('tk_last_order_v2', JSON.stringify(r)), record());

test('every page of a preview starts with the line, and no page of the shop has it', async ({ request }) => {
  const { pieces } = await openPieces(request);
  for (const path of ['/', '/shop/', `/products/${pieces[0].slug}/`, '/cart/', '/about/', '/contact/', '/privacy/', '/terms/', '/shipping-returns/', '/404.html']) {
    const html = async (url) => (await request.get(url)).text();
    expect((await html(TYPO_URL + path)).split('<header')[0], path).toContain('data-testid="test-shop"');
    expect(await html(path), path).not.toMatch(/test shop|test-shop/i);
  }
});

test('the pay screen of a preview says it above the way to pay, at the top too, and nothing closes it', async ({ page }) => {
  await closeNetwork(page);
  await kept(page);
  await page.goto(`${TYPO_URL}/cart/`);
  const top = id(page, 'test-shop');
  await expect(top).toHaveText(LINE);
  await expect(top.locator('a, button')).toHaveCount(0);
  const near = id(page, 'pay').getByRole('note').filter({ hasText: 'Test shop' });
  await expect(near).toContainText("Orders here are not real, so please don't pay.");
  const way = (await id(page, 'show-qr').count()) ? 'pay-app' : 'pay-ways';
  const [a, b] = [await near.boundingBox(), await id(page, way).boundingBox()];
  expect(a.y + a.height).toBeLessThanOrEqual(b.y);
  expect(b.y - a.y - a.height).toBeLessThan(40);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('the pay screen of the shop does not have it', async ({ page }) => {
  await closeNetwork(page);
  await kept(page);
  await page.goto('/cart/');
  await expect(id(page, 'pay')).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/test shop/i);
});
