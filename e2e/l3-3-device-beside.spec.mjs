// PAY-DEVICE, F2, F5 and F6 of the buying test (work/QA-SCREENS/tests/b.md). F4 is in l3-3-device-publish.
import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag } from './bag-shop.mjs';
import { id, record, REF, reopen, settled } from './pay-shop.mjs';

const ONE = [{ slug: 'full-500', qty: 1 }];
test.beforeEach(({ page }) => closeNetwork(page));

// ---- F2. The last two are 1366 x 768 with a zoom of 125 and 150 % ----
for (const [width, height] of [[1366, 768], [1366, 641], [1280, 600], [1180, 820], [768, 1024], [1093, 614], [911, 512]])
  test(`F2: ${width} x ${height}, with every message there is: "Place order" stays in sight beside the form`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openBag(page, ONE);
    await id(page, 'field-phone').fill('12');
    await id(page, 'field-city').fill('<b>');
    await id(page, 'field-state').fill('<b>');
    await settled(page);
    await id(page, 'place-order').click();
    await expect(page.locator('#co-problem')).toBeFocused();
    await expect(page.locator('#co-problem strong')).toBeInViewport({ ratio: 1 });
    for (const field of ['field-giftMessage', 'field-name', 'field-pincode', 'field-note']) {
      await id(page, field).evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await expect(id(page, 'place-order'), field).toBeInViewport({ ratio: 1 });
      // Nothing lies over it.
      expect(await id(page, 'place-order').evaluate((b) => {
        const r = b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }), field).toBe(true);
    }
    // Each link of the message comes into sight when it has the focus.
    const links = page.locator('#co-problem a');
    await expect(links).toHaveCount(4); // name, phone, address, pincode
    for (const link of await links.all()) {
      await link.focus();
      await expect(link).toBeInViewport({ ratio: 1 });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await fill(page);
    await expect(page.locator('#co-problem')).toHaveCount(0);
  });

// ---- F5 ----
test('F5: 5000 of one piece: the line says what the most is and where to ask, and it goes with a smaller number', async ({ page }) => {
  await openBag(page, ONE);
  await id(page, 'line-qty').fill('5000');
  await id(page, 'line-qty').press('Enter');
  await expect(id(page, 'line-qty')).toHaveValue('1000');
  await expect(id(page, 'bag-line')).toContainText(/At most 1000 of one piece here\. For more, .*WhatsApp\./);
  await expect(id(page, 'line-qty')).toHaveAccessibleDescription(/At most 1000/);
  await id(page, 'line-qty').fill('20');
  await id(page, 'line-qty').press('Enter');
  await expect(id(page, 'bag-line')).not.toContainText('At most');
});
test('F5: exactly 1000 is no reason for a word, one more is', async ({ page }) => {
  await openBag(page, [{ slug: 'full-500', qty: 999 }]);
  await page.getByRole('button', { name: 'One more' }).click();
  await expect(id(page, 'line-qty')).toHaveValue('1000');
  await expect(id(page, 'bag-line')).not.toContainText('At most');
  await page.getByRole('button', { name: 'One more' }).click();
  await expect(id(page, 'bag-line')).toContainText('At most 1000');
});

// ---- F6 ----
test('F6: "Start a new order" holds for a day, then the unpaid order comes first again', async ({ page }) => {
  await reopen(page, record({ hours: 1 }));
  await settled(page);
  await id(page, 'leave-order').click();
  await expect(id(page, 'bag-empty')).toBeVisible();
  const ago = (hours) => page.evaluate((h) => {
    const now = Date.now;
    Date.now = () => now() - h * 3_600_000;
    const it = JSON.parse(sessionStorage.getItem('tk_left_order_v2'));
    sessionStorage.setItem('tk_left_order_v2', JSON.stringify({ ...it, at: Date.now() }));
  }, hours);
  await ago(23);
  await page.reload();
  await expect(id(page, 'bag-empty')).toBeVisible();
  await ago(25);
  await page.reload();
  await expect(id(page, 'order-ref')).toHaveText(REF);
  await expect(id(page, 'ive-paid')).toBeVisible();
});
