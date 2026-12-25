// Device tester findings, order status page (work/L5-1/tests/device.md).
import { expect, test } from '@playwright/test';
import { id, is, look, open, PHONE, pretend, REF, shipped, URL } from '../e2e-proposed/help.mjs';

test('finding D1: an error that appears under the focused phone field is announced', async ({ context, page }) => {
  await pretend(context, () => is('Paid'));
  await open(page);
  await id(page, 'field-ref').fill(REF);
  await id(page, 'field-phone').fill('12345');
  await id(page, 'field-phone').focus();
  await page.evaluate(() => {
    window.heard = [];
    document.addEventListener('focusin', () => window.heard.push('focus'));
    new MutationObserver((changes) => {
      for (const c of changes) {
        const el = c.target.nodeType === 1 ? c.target : c.target.parentElement;
        const live = el.closest('[role="alert"], [role="status"], [aria-live]');
        if (live?.textContent.trim()) window.heard.push(live.textContent);
      }
    }).observe(document.querySelector('main'), { subtree: true, childList: true, characterData: true });
  });
  await page.keyboard.press('Enter'); // the "Go" key of the phone keyboard
  await expect(page.locator('#os-phone-err')).toBeVisible();
  // Either the focus moves (the field is read with its error) or a live region says it.
  expect(await page.evaluate(() => window.heard.length)).toBeGreaterThan(0);
});

// Accepted by the lead: nothing tells her typing from what the browser filled in, which on a shared phone can be a stranger's.
test.fixme('finding D2: what is typed while the script loads stays, also after a reload', async ({ context, page }) => {
  await pretend(context, () => is('Paid'));
  await open(page);
  await context.route(/\.js(\?|$)/, async (route) => {
    await new Promise((done) => setTimeout(done, 2500));
    await route.continue().catch(() => {});
  });
  await page.reload({ waitUntil: 'commit' });
  await page.locator('#os-ref').pressSequentially(REF);
  await page.locator('#os-phone').pressSequentially(PHONE.slice(0, 5));
  await page.locator('[data-testid="check"]:not([disabled])').waitFor();
  await expect(page.locator('#os-ref')).toHaveValue(REF);
  await expect(page.locator('#os-phone')).toHaveValue(PHONE.slice(0, 5));
});

test('finding D3: 320 px, text twice as large, keyboard open: the field in error stays on the screen', async ({ context, page }, info) => {
  test.skip(info.project.name !== 'android-small', 'one engine is enough');
  await pretend(context, () => is('Paid'));
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await id(page, 'field-ref').fill(REF);
  await id(page, 'field-phone').fill('12345');
  await page.setViewportSize({ width: 320, height: 320 }); // the keyboard
  await id(page, 'field-phone').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#os-phone-err')).toBeVisible();
  await expect(page.locator('#os-phone')).toBeInViewport({ ratio: 1 });
});

// Green: kept, because no other test has a courier name and a number at their longest.
test('longest courier and number: nothing sideways at 320 px and text twice as large', async ({ context, page }) => {
  await pretend(context, () => shipped({ courier: 'ShreeMarutiIntegratedLogisticsAndSpeedCourierServicesPvtLtd', trackingNumber: 'ABCDEFGHIJ1234567890KLMNOPQRIN' }));
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(URL);
  await page.locator('[data-testid="check"]:not([disabled])').waitFor();
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await look(page);
  await expect(id(page, 'tracking-number')).toHaveText('ABCDEFGHIJ1234567890KLMNOPQRIN');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
