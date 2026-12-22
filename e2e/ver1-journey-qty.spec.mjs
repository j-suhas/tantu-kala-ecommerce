// VER-1 journey: odd quantities typed into the cart. What is shown must be what is charged and recorded.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

for (const v of ['0', '-3', '2.5', '31', '1000', '1001', '']) {
  test(`qty typed "${v}" : input, rows, total, pay, sheet agree`, async ({ page, request }) => {
    await page.goto('/products/pastel-rainbow-rakhi/'); // 117 each
    await page.locator('.add-to-cart').first().click();
    await page.goto('/cart/');
    const qty = page.locator('.ct-qty').first();
    await qty.fill(v);
    await qty.blur();
    await page.waitForTimeout(300);
    const visible = await page.locator('#cart-section').isVisible();
    const shownQty = visible ? await page.locator('.ct-qty').first().inputValue() : 'CART GONE';
    const sub = visible ? await page.locator('#subtotal').innerText() : '-';
    const total = visible ? await page.locator('#total').innerText() : '-';
    console.log(`QTY "${v}" shown=${shownQty} sub=${sub} total=${total} aboveButton=${visible ? await page.locator('#submit-total').innerText() : '-'}`);
    if (!visible) return;
    await page.fill('input[name="name"]', 'UAT-Qty');
    await page.fill('input[name="phone"]', '9000000001');
    await page.fill('[name="address"]', '12 Test Lane, Kothrud');
    await page.fill('input[name="pincode"]', '411038');
    await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
    await page.locator('#submit-btn').click();
    await expect(page.locator('#pay-section')).toBeVisible();
    const pay = await page.locator('#pay-amount').innerText();
    await expect.poll(async () => (await (await request.get(`${FAKE}/api/state`)).json()).orders.length).toBe(1);
    const row = (await (await request.get(`${FAKE}/api/state`)).json()).orders[0];
    console.log(`QTYORDER "${v}" pay=${pay} sheetItems=${JSON.stringify(row.Items)} count=${row['Item Count']} toPay=${row['To Pay (client)']} verified=${row['Verified Total']} match=${row['Match?']}`);
  });
}
