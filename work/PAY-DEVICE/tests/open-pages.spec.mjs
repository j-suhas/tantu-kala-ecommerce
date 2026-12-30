// Fault 6 on the two pages that are closed in the normal build, and issue 127 on the payment link page.
import { expect, test } from '@playwright/test';
import { FAKE } from './playwright.config.mjs';

const REF = 'TK-000000-FAKA';
const LINK = `/pay/#ref=${REF}&t=FAKE-pay-token-0000001`;
const id = (page, name) => page.getByTestId(name);
const FILES = /_astro\/.*\.js$/;

test.beforeEach(async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await page.route(`${FAKE}/exec`, (r) => r.fulfill({ json: { ok: true, serverTime: new Date().toISOString(), data: { ref: REF, amount: 489 } } }));
});
/** Files of the page that wait until the test lets them go. */
async function hold(page) {
  let go;
  const until = new Promise((r) => (go = r));
  await page.route(FILES, async (r) => { await until; await r.continue().catch(() => {}); });
  return go;
}

for (const [name, path, app] of [['the payment link', LINK, 'paylink'], ['the order status', '/order-status/', 'status']]) {
  for (const [what, files] of [['every script', FILES], ['only the second file', /_astro\/mount.*\.js$/]])
    test(`${name}: ${what} is lost: a next step at once, and a clean address`, async ({ page }) => {
      await page.route(files, (r) => r.abort());
      await page.goto(path);
      const box = page.locator(`#${app}-failed`);
      await expect(box).toBeVisible({ timeout: 3000 });
      await expect(box.getByRole('link', { name: /WhatsApp/ })).toBeVisible();
      await expect(page.locator(`#${app}`)).toBeHidden();
      expect(new URL(page.url()).hash).toBe('');
    });
  test(`${name}: the scripts never answer: said after 15 seconds; when they come after all, the page goes on`, async ({ page }) => {
    await page.clock.install();
    const go = await hold(page);
    await page.goto(path, { waitUntil: 'commit' });
    await expect(page.locator(`#${app}`)).toBeVisible();
    await page.clock.runFor(14_000);
    await expect(page.locator(`#${app}-failed`)).toBeHidden();
    await page.clock.runFor(1500);
    await expect(page.locator(`#${app}-failed`)).toBeVisible();
    expect(new URL(page.url()).hash).toBe('');
    go();
    await expect(page.locator(`#${app}`)).toBeVisible();
    await expect(page.locator(`#${app}-failed`)).toBeHidden();
    if (app === 'paylink') await expect(id(page, 'pay-total')).toHaveText('₹489'); // the link was kept for the late script
    else await expect(id(page, 'check')).toBeEnabled();
    expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).not.toContain('FAKE-pay');
  });
}

test('the same link opened again in the tab that failed loads the page anew', async ({ page }) => {
  await page.route(FILES, (r) => r.abort());
  await page.goto(LINK);
  await expect(page.locator('#paylink-failed')).toBeVisible();
  await page.unroute(FILES);
  await page.evaluate((l) => void (location.href = l), LINK);
  await expect(id(page, 'pay-total')).toHaveText('₹489');
});
test('the order status button says what it waits for, from the first moment', async ({ page }) => {
  const go = await hold(page);
  await page.goto('/order-status/', { waitUntil: 'commit' });
  await expect(id(page, 'check')).toHaveText('Loading the form');
  await expect(id(page, 'check')).toBeDisabled();
  const before = await id(page, 'check').boundingBox();
  go();
  await expect(id(page, 'check')).toHaveText('Check status');
  const after = await id(page, 'check').boundingBox();
  expect([after.width, after.height]).toEqual([before.width, before.height]);
});

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
for (const [width, height] of [[820, 1180], [1180, 820]])
  test(`iPad ${width} x ${height}: the app button first, both ways above WhatsApp`, async ({ browser, baseURL }, info) => {
    test.skip(info.project.name !== 'iphone', 'Safari only');
    const context = await browser.newContext({ baseURL, userAgent: MAC, hasTouch: true, isMobile: true, viewport: { width, height } });
    const page = await context.newPage();
    await page.route(`${FAKE}/exec`, (r) => r.fulfill({ json: { ok: true, serverTime: new Date().toISOString(), data: { ref: REF, amount: 489 } } }));
    await page.goto(LINK);
    const y = (name) => id(page, name).evaluate((e) => e.getBoundingClientRect().top);
    await expect(id(page, 'pay-app')).toBeVisible();
    expect(await y('pay-app')).toBeLessThan(await y('show-qr'));
    expect(await y('show-qr')).toBeLessThan(await y('whatsapp'));
    await context.close();
  });
