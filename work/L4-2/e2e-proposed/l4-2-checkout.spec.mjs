// L4-2: the way from the bag to the bulk form. For the checkout with patches/checkout.patch in it, built with
// TK_ORDERING=site. While an order is on its way nothing leads away from the page.
import { test, expect } from '@playwright/test';
import { closeNetwork, fill, putBag, useFixture } from '../../L3-1/e2e-proposed/bag-shop.mjs';
import { FAKE } from './playwright.config.mjs';
import { id } from './help.mjs';

if (process.env.TK_ORDERING === 'site')
  test('ten pieces: a link to the form, and no link while the order is being placed', async ({ page }) => {
    await closeNetwork(page);
    await useFixture(page);
    await page.route(`${FAKE}/exec`, () => {}); // no answer yet
    await putBag(page, [{ slug: 'full-200', qty: 10 }]);
    await page.goto('/cart/');
    const link = id(page, 'bulk-form-link');
    await expect(link).toHaveAttribute('href', '/bulk-order/');
    await fill(page);
    await page.waitForTimeout(800); // a press right after a change does not count
    await id(page, 'place-order').click();
    await expect(id(page, 'place-order')).toHaveAttribute('aria-busy', 'true');
    await expect(link).not.toHaveAttribute('href');
    await expect(link).toHaveAttribute('aria-disabled', 'true');
    await link.click({ force: true });
    await link.press('Enter').catch(() => {});
    await page.waitForTimeout(500);
    expect(page.url()).toMatch(/\/cart\/$/);
    await expect(id(page, 'place-order')).toHaveAttribute('aria-busy', 'true');
  });
