// Findings from the R1 verification fixes. VFB-1 (the offer bar's words) is now held by
// tests/unit/promo-and-tiles.test.ts (the exact words) and l2-1-device.spec.mjs (on the built page).
import { test, expect } from '@playwright/test';

test('VFB-3 product pages do not scroll sideways at 320 px with 200% text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const slug of ['vitthal-rakhumai-rakhi-set', 'moti-bracelet-rakhi-terracotta']) {
    await page.goto(`/products/${slug}/`);
    await page.addStyleTag({ content: 'html{font-size:200% !important}' });
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, `${slug} sideways overflow in px`).toBeLessThanOrEqual(0);
  }
});

test('VFB-4 Escape closes the open menu and returns focus to the Menu button', async ({ page }) => {
  await page.goto('/about/');
  const menu = page.locator('details.menu');
  const button = page.getByTestId('menu-button');
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toHaveJSProperty('open', true);
  await page.locator('.menu-panel a').first().focus();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveJSProperty('open', false);
  await expect(button).toBeFocused();
});

test('VFB-5 the WhatsApp link on Shipping & Returns is at least 44 px tall', async ({ page }) => {
  await page.goto('/shipping-returns/');
  const box = await page.locator('main a', { hasText: 'WhatsApp' }).last().boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
});

test('VFB-6 the sold-out product page shows "Sold out" and no "Price soon"', async ({ page }) => {
  await page.goto('/products/pastel-flower-rakhi-blue/');
  const text = await page.locator('main').innerText();
  expect(text).toMatch(/Sold out/i);
  expect(text).not.toMatch(/Price soon/i);
});

test('VFB-7 the cart note placeholder uses "customisation", not "customization"', async ({ page }) => {
  await page.goto('/cart/');
  const holders = (await page.locator('textarea, input').evaluateAll((els) => els.map((e) => e.getAttribute('placeholder') ?? ''))).join(' ');
  expect(holders).toMatch(/customisation/);
  expect(holders).not.toMatch(/customization/);
});
