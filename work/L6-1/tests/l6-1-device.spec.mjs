// Findings of tk-test-device for L6-1 part B. Each test fails until its finding is repaired.
import { expect, test } from '@playwright/test';
import { LINK, PAY, id, open, pass, pretend, show, tap, view } from '../e2e-proposed/help.mjs';

/** She leaves for another app and is back after `ms`. */
async function away(page, ms) {
  await show(page, 'hidden');
  await page.clock.fastForward(ms);
  await show(page, 'visible');
  await pass(page, 800);
}

async function ready(page, context) {
  await pretend(context, PAY);
  await open(page, LINK);
  await view(page, 'pay');
}

// Major 1. The page itself sends her this way: "Copy the UPI ID and the amount into your UPI app, or scan the QR code".
test('Major 1: she copies the UPI ID, pays in her app and is back within a minute: "do not pay again" is in sight', async ({ page, context }) => {
  await ready(page, context);
  await tap(page, 'copy-upi');
  await away(page, 30_000);
  await expect(id(page, 'again')).toBeInViewport();
});

test('Major 1: she opens the QR code to save it, pays in her app and is back within a minute: "do not pay again" shows', async ({ page, context, isMobile }) => {
  test.skip(!isMobile, 'on a computer the phone scans the code and the page is not left');
  await ready(page, context);
  await tap(page, 'show-qr');
  await away(page, 30_000);
  await expect(id(page, 'again')).toContainText('Do not pay again');
});

test('Minor 1: at 320 px the "Message us" link stays inside the warning box', async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await ready(page, context);
  await pass(page, 61_000);
  // A new check with the same amount brings the box.
  await show(page, 'hidden');
  await show(page, 'visible');
  await expect(id(page, 'again')).toContainText('Do not pay again');
  const box = await id(page, 'again').boundingBox();
  const link = await id(page, 'again').getByRole('link', { name: 'Message us' }).boundingBox();
  expect(link.x).toBeGreaterThanOrEqual(box.x);
});
