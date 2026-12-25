// L4-1, fix round 3: what the device tester found beyond work/L4-1/tests/device.spec.mjs, and the reviewer's points.
import { test, expect } from '@playwright/test';
import { FAKE } from './playwright.config.mjs';
import { URL, fill, id, no, pick, picked, picture, pretend, uploads } from './help.mjs';

const isUpload = (m) => m.action === 'request.uploadPhoto';
async function ready(page, n = 0) {
  await page.goto(URL);
  await fill(page);
  if (n) await pick(page, ...(await Promise.all(['#b5603a', '#6b7a5e'].slice(0, n).map((c, i) => picture(`${i}.jpg`, c)))));
  await picked(page, n);
}
/** How far the focused line stands under the header, or over the end of the screen. 0 is right. */
const hidden = (page) => page.evaluate(() => {
  const at = document.activeElement;
  const line = (at.querySelector('strong') ?? at).getBoundingClientRect();
  const head = document.querySelector('header').getBoundingClientRect().bottom;
  return at === document.body ? 'no focus' : Math.round(Math.max(0, head - line.top, line.bottom - innerHeight));
});

for (const size of ['100%', '130%', '200%'])
  test(`1: with text at ${size} the focused line is never under the header`, async ({ page, context }) => {
    const server = await pretend(context, (m) => (isUpload(m) ? no('NOT_FOUND') : no('RATE_LIMITED')));
    await page.addInitScript((s) => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = s)), size);
    await page.goto(URL);
    await id(page, 'send').click();
    await expect(page.locator('#rq-problem')).toBeFocused();
    await expect.poll(() => hidden(page), 'list of mistakes').toBe(0);
    await ready(page, 1);
    await id(page, 'send').click();
    await expect(id(page, 'request-failed')).toBeVisible();
    await expect.poll(() => hidden(page), 'refused').toBe(0);
    await page.waitForTimeout(550); // two clicks at one place within half a second count as one
    server.plan = (m) => (isUpload(m) ? no('NOT_FOUND') : 1500);
    await id(page, 'retry').click();
    await expect(id(page, 'sending-text')).toBeFocused();
    expect(await hidden(page), 'sending').toBe(0);
    await expect(id(page, 'request-photos')).toBeVisible();
    await expect.poll(() => hidden(page), 'saved, photo missing').toBe(0);
    await id(page, 'finish').click();
    await expect(page.locator('#rq-title')).toBeFocused();
    await expect.poll(() => hidden(page), 'sent').toBe(0);
  });

test('3: the list of mistakes is read out once, and its link leaves room for the phone keyboard', async ({ page, context }) => {
  await pretend(context);
  await page.goto(URL);
  await id(page, 'send').click();
  const list = page.locator('#rq-problem');
  await expect(list).toHaveAttribute('role', 'alert');
  await list.getByRole('link', { name: 'Name', exact: true }).click();
  await expect(id(page, 'field-name')).toBeFocused();
  // A keyboard covers about the lower 45 percent.
  const room = () => page.evaluate(() => {
    const field = document.activeElement.closest('.rq-field').getBoundingClientRect();
    return field.top >= document.querySelector('header').getBoundingClientRect().bottom && field.bottom <= innerHeight * 0.55;
  });
  await expect.poll(room).toBe(true);
  await id(page, 'field-name').fill('Sample Customer');
  await expect(list).toContainText('Check 2 details');
  await expect(list).not.toHaveAttribute('role', 'alert');
});

test('5: name keyboard, last field, "Change what you wrote", and the photos on the retry screen', async ({ page, context }) => {
  await pretend(context, () => no('RATE_LIMITED'));
  await ready(page, 2);
  await expect(id(page, 'field-name')).toHaveAttribute('autocapitalize', 'words');
  await expect(id(page, 'field-email')).toHaveAttribute('enterkeyhint', 'done');
  await id(page, 'field-email').press('Enter');
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await id(page, 'send').click();
  await expect(id(page, 'request-failed')).toContainText('What you typed and your 2 photos are still here.');
  await id(page, 'change').click();
  await expect(id(page, 'field-description')).toBeFocused();
  await expect(page.locator('label[for="rq-description"]')).toBeInViewport({ ratio: 1 });
});

test('5: the bar and the spinner show in forced colours', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours');
  await page.emulateMedia({ forcedColors: 'active' });
  await pretend(context, (m) => (isUpload(m) ? 60_000 : undefined));
  await ready(page, 1);
  await id(page, 'send').click();
  await expect(page.locator('.rq-bar i')).toBeVisible();
  const look = await page.evaluate(() => {
    const css = (s) => getComputedStyle(document.querySelector(s));
    return { bar: css('.rq-bar i').backgroundColor, behind: css('.rq-bar').backgroundColor, top: css('.rq-spin').borderTopColor, side: css('.rq-spin').borderLeftColor };
  });
  expect(look.bar).not.toBe(look.behind);
  expect(look.top).not.toBe(look.side);
});

test('8: a fault for a photo: it goes once more by itself, and no Retry is needed', async ({ page, context }) => {
  const server = await pretend(context, (m, n) => (isUpload(m) && n === 1 ? no('SERVER') : undefined));
  await ready(page, 1);
  await id(page, 'send').click();
  await expect(id(page, 'request-sent')).toContainText('1 photo received.');
  expect(uploads(server)).toHaveLength(2);
  expect(new Set(uploads(server).map((m) => JSON.stringify(m.payload))).size).toBe(1);
});

test('8: a fault, then a network that never answers: still about a minute to the way out', async ({ page, context }) => {
  await page.clock.install();
  await pretend(context);
  await ready(page, 2);
  let tries = 0;
  await context.route(`${FAKE}/exec`, (r) => {
    if (!isUpload(JSON.parse(r.request().postData()))) return r.fallback();
    if (++tries === 1) return r.fulfill({ json: { ...no('SERVER'), serverTime: new Date().toISOString() } });
  });
  await id(page, 'send').click();
  await expect.poll(() => tries).toBe(1);
  let s = 0;
  for (; s < 200 && (await id(page, 'request-sending').isVisible()); s += 5) await page.clock.runFor(5000);
  expect(s).toBeLessThanOrEqual(70);
  expect(tries).toBeGreaterThan(1);
  await expect(id(page, 'photo').nth(0)).toContainText('We do not know if this photo arrived.');
  await expect(id(page, 'retry-photo')).toHaveCount(2);
});

// Point 10, a build without the address of the order script, needs a build of its own: see whyNot in
// tests/unit/request-message.test.ts, and TK_NO_ADDRESS=1 in serve.mjs for this test.
if (process.env.TK_NO_ADDRESS)
  test('10: a build without the address of the order script: refused, with WhatsApp', async ({ page, context }) => {
    const server = await pretend(context);
    await ready(page);
    await id(page, 'send').click();
    await expect(id(page, 'request-failed')).toHaveAttribute('data-why', 'refused');
    await expect(id(page, 'whatsapp-request')).toBeVisible();
    await expect(id(page, 'retry')).toHaveCount(0);
    expect(server.sent).toHaveLength(0);
  });
