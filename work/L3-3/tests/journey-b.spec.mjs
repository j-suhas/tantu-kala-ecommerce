// Journey finding J1 (L3-3 part B): "Add ₹X more for free delivery" names more than is needed, or is missing.
// The product page says delivery is free "when your pieces come to ₹599 or more after any offer". Every piece on sale
// today already carries its own discount, so no further offer comes off it: X is 599 less the pieces in the cart.
// Run: TK_UAT_SLOT=18 npx playwright test -c work/L3-3/tests/journey-b.config.mjs
import { expect, test } from '@playwright/test';

for (const slug of ['triple-flower-garland-rakhi', 'ocean-waves-shankh-rakhi-blue']) {
  test(`J1: the free delivery line of one ${slug} names what is really missing`, async ({ page, request }) => {
    const { settings: { shipping } } = await (await request.get('/pricing.json')).json();
    await page.addInitScript((s) => localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: s, qty: 1 }])), slug);
    await page.goto('/cart/');
    await expect(page.getByTestId('checkout')).toBeVisible();
    const pieces = Number((await page.locator('main').innerText()).match(/Pieces\s+₹(\d+)/)[1]);
    await expect(page.getByTestId('free-delivery')).toContainText(`Add ₹${shipping.freeAbove - pieces} more for free delivery`);
  });
}
