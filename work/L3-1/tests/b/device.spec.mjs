// L3-1 part B, device tester. These tests FAIL on 11f872f and pass once the findings in device.md are fixed.
//   npx playwright test -c work/L3-1/tests/b/pw.config.mjs
import { test, expect } from '@playwright/test';
import { closeNetwork, fill, putBag, reset, sheet, id, inView, rupees, FAKE } from './help.mjs';

const RAKHI = 'crescent-evil-eye-rakhi-navy';

test.beforeEach(async ({ page, request }) => {
  await reset(request);
  await closeNetwork(page);
});

async function open(page, qty = 1) {
  await putBag(page, [{ slug: RAKHI, qty }]);
  await page.goto('/cart/');
  await fill(page);
}

// D1 (CHK-1: "Recorded amount = UPI amount = displayed total"; hard rule 5). The quantity box is saved only when
// it loses the focus. On a phone the tap that takes the focus away is the tap on "Place order".
test('D1: a typed quantity is never ordered at a total that was not shown', async ({ page, request }, info) => {
  await open(page);
  const qty = id(page, 'line-qty');
  await qty.click();
  await qty.fill('3'); // the box keeps the focus, as after closing the Android keyboard with Back
  const button = id(page, 'place-order');
  await button.scrollIntoViewIfNeeded();
  await expect(qty).toBeFocused();
  const shown = rupees(await button.innerText()); // what she reads when she taps
  if (process.env.TK_SHOTS && info.project.name === 'android-small') await page.screenshot({ path: 'work/L3-1/tests/b/d1-shown-before-tap.jpg', type: 'jpeg', quality: 60, scale: 'css' });
  if (info.project.name === 'desktop') await button.click();
  else await button.tap();
  await page.waitForTimeout(2500);
  const rows = (await sheet(request)).v2?.Orders ?? [];
  // Either nothing is ordered yet (she is shown the new total first), or the order is at the total she saw.
  for (const row of rows) expect(row.total, `the button said ${shown} when it was tapped`).toBe(shown);
});

// D2 (brief: what is seen when the connection drops; LLD-04 section 2: "placing disables the button and shows
// progress"; WCAG 2.4.3). After "Try again" the whole form comes back and the progress is far below the screen.
test('D2: after "Try again" the sending state is on the screen and keeps the focus', async ({ page }) => {
  let drop = true;
  await page.route(`${FAKE}/exec`, async (route) => {
    if (drop) return route.abort();
    await new Promise((done) => setTimeout(done, 6000));
    await route.abort().catch(() => {});
  });
  await open(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'place-failed')).toBeVisible({ timeout: 30_000 });
  drop = false;
  await id(page, 'retry').click();
  await page.waitForTimeout(1500);
  const seen = await inView(id(page, 'placing').or(id(page, 'retry')).first());
  expect(seen.seen, `the sending text is at ${seen.top}px on a ${seen.vh}px screen`).toBe(true);
  expect(await page.evaluate(() => document.activeElement.tagName)).not.toBe('BODY');
});

// D3 (LLD-04 section 2 errors; WCAG 3.3.1). The red summary stays after every field it names is put right.
test('D3: "Check N details" goes away once the details are right', async ({ page }) => {
  await putBag(page, [{ slug: RAKHI, qty: 1 }]);
  await page.goto('/cart/');
  await id(page, 'place-order').click();
  await expect(page.locator('#co-problem')).toBeVisible();
  await fill(page);
  await id(page, 'field-state').blur();
  await expect(page.locator('.co-err')).toHaveCount(0);
  await expect(page.locator('#co-problem')).toHaveCount(0);
});
