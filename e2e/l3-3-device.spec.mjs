// Findings of tk-test-device for L3-3 part A. Both fail on f084ab5 and pass once repaired.
import { test, expect } from '@playwright/test';
import { id, record, reopen, settled } from './pay-shop.mjs';
import { readQr } from './qr-read.mjs';

// 360 x 640 is the cheap Android phone of the brief.
test.use({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 }); // with 1 pixel per point the reader miscounts

const open = async (page) => {
  await reopen(page, record());
  await expect(id(page, 'order-screen')).toBeVisible();
  await settled(page);
  await page.evaluate(() => document.fonts.ready);
};

test('copying the UPI ID moves no other button under the finger', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} }, configurable: true }));
  await open(page);
  // As she sees it: the UPI ID row in the upper half of the screen, the other rows under it.
  await id(page, 'copy-upi').evaluate((e) => scrollBy({ top: e.getBoundingClientRect().top - 200, behavior: 'instant' }));
  const box = await id(page, 'copy-note').boundingBox();
  const at = [box.x + box.width / 2, box.y + box.height / 2];
  const under = () => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-testid]')?.getAttribute('data-testid'), at);
  expect(await under()).toBe('copy-note');
  const upi = await id(page, 'copy-upi').boundingBox();
  await page.mouse.click(upi.x + upi.width / 2, upi.y + upi.height / 2); // no scrolling by the test
  await expect(id(page, 'copy-upi')).toHaveText('✓ Copied');
  // Before the repair: "I've paid" slides up to this point, so a tap for "Copy note" claims a payment.
  expect(await under()).toBe('copy-note');
});

test('the QR code can still be read when the browser darkens the page', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chrome darkens a page by itself');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setAutoDarkModeOverride', { enabled: true }); // Chrome's "darken websites"
  await open(page);
  if (!(await id(page, 'qr').isVisible())) await id(page, 'show-qr').click(); // a computer shows it at once
  await expect(id(page, 'qr')).toBeVisible();
  const shot = await id(page, 'qr').screenshot({ animations: 'disabled' });
  expect(() => readQr(shot), 'the code is dark on dark').not.toThrow();
});
