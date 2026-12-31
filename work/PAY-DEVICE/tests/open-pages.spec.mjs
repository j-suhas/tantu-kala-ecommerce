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

/** The clock of the stylesheet: as if the page stood there for so many seconds. */
const stoodFor = (page, s) => page.evaluate((ms) => document.getAnimations().forEach((a) => (a.currentTime = ms)), s * 1000);

for (const [name, path, app] of [['the payment link', LINK, 'paylink'], ['the order status', '/order-status/', 'status']]) {
  for (const [what, files] of [['every script', FILES], ['only the second file', /_astro\/mount.*\.js$/]])
    test(`${name}: ${what} is lost: after 15 seconds a next step`, async ({ page }) => {
      await page.route(files, (r) => r.abort());
      await page.goto(path);
      const box = page.locator(`#${app}-failed`);
      // The script of the site itself knows at once that the page behind the link is lost.
      if (app === 'status' || files === FILES) {
        await stoodFor(page, 14);
        await expect(box).toBeHidden();
        await expect(page.locator(`#${app}`)).toBeVisible();
        await stoodFor(page, 15.1);
      } else expect(new URL(page.url()).hash).toBe('');
      await expect(box).toBeVisible();
      await expect(box.getByRole('link', { name: /WhatsApp/ })).toBeVisible();
      await expect(page.locator(`#${app}`)).toBeHidden();
    });
  test(`${name}: the scripts come after the message: the page goes on`, async ({ page }) => {
    const go = await hold(page);
    await page.goto(path, { waitUntil: 'commit' });
    await expect(page.locator(`#${app}`)).toBeVisible();
    await stoodFor(page, 15.1);
    await expect(page.locator(`#${app}-failed`)).toBeVisible();
    go();
    await expect(page.locator(`#${app}`)).toBeVisible();
    await expect(page.locator(`#${app}-failed`)).toBeHidden();
    if (app === 'paylink') await expect(id(page, 'pay-total')).toHaveText('₹489');
    else await expect(id(page, 'check')).toBeEnabled();
    expect(new URL(page.url()).hash).toBe('');
    expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).not.toContain('FAKE-pay');
  });
}
test('in real time: nothing after 13 seconds, the message after 17', async ({ page }) => {
  await page.route(FILES, (r) => r.abort());
  await page.goto('/order-status/');
  await page.waitForTimeout(13_000);
  await expect(page.locator('#status-failed')).toBeHidden();
  await page.waitForTimeout(4000);
  await expect(page.locator('#status-failed')).toBeVisible();
});
test('without JavaScript the message never comes beside the one that is there', async ({ browser, baseURL }) => {
  const page = await (await browser.newContext({ baseURL, javaScriptEnabled: false })).newPage();
  for (const path of ['/pay/', '/order-status/', '/cart/']) {
    await page.goto(path);
    await expect(page.locator('main h1:visible')).toHaveCount(1);
  }
  await page.waitForTimeout(16_000); // the last one, /cart/, whose words stand inside the part that waits
  await expect(page.locator('main h1:visible')).toHaveText('Your cart needs JavaScript');
});

test('the same link opened again in the tab that failed loads the page anew', async ({ page }) => {
  const second = /_astro\/mount.*\.js$/;
  await page.route(second, (r) => r.abort());
  await page.goto(LINK);
  await expect(page.locator('#paylink-failed')).toBeVisible();
  await page.unroute(second);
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

for (const [name, path, app] of [['the payment link', LINK, 'paylink'], ['the order status', '/order-status/', 'status']])
  test(`${name}: its first drawing breaks: the message and WhatsApp at once`, async ({ page }) => {
    // Preact makes elements with one of these two, the page that the shop sends needs neither.
    await page.addInitScript(() => {
      const broken = () => { throw new Error('broken on purpose'); };
      Element.prototype.insertBefore = broken;
      Node.prototype.insertBefore = broken;
      Object.defineProperty(CharacterData.prototype, 'data', { get: () => '', set: broken });
    });
    await page.goto(path);
    await expect(page.locator(`#${app}-failed`)).toBeVisible();
    await expect(page.locator(`#${app}`)).toBeHidden();
    await expect(page.locator(`#${app}-failed`).getByRole('link', { name: /WhatsApp/ })).toBeVisible();
    if (app === 'paylink') await expect(page.locator('#paylink-failed p')).toHaveText(/^Message us on WhatsApp/);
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
