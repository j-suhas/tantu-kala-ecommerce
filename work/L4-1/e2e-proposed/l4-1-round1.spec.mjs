// L4-1, fix round 1: points of the attack tester that work/L4-1/tests/ only prints, or that need more than its test.
import { test, expect } from '@playwright/test';
import { FAKE } from './playwright.config.mjs';
import { PHONE, URL, WORDS, creates, fill, huge, id, no, pick, picked, picture, pretend, uploads } from './help.mjs';

const isUpload = (m) => m.action === 'request.uploadPhoto';
async function ready(page, n = 0) {
  await page.goto(URL);
  await fill(page);
  if (n) await pick(page, ...(await Promise.all(['#b5603a', '#6b7a5e', '#3a5fb5'].slice(0, n).map((c, i) => picture(`${i}.jpg`, c)))));
  await picked(page, n);
}

test('2: a photo without a clear answer: we do not know, and the same photo goes again', async ({ page, context }) => {
  const server = await pretend(context, (m, n) => (isUpload(m) ? (n === 1 ? 'lost' : no('SERVER')) : undefined));
  await ready(page, 1);
  await id(page, 'send').click();
  const screen = id(page, 'request-photos');
  await expect(screen).toContainText('We have no confirmation for 1 photo.', { timeout: 20_000 });
  await expect(id(page, 'photo')).toContainText('We do not know if this photo arrived.');
  await expect(screen).not.toContainText('did not go through');
  server.plan = () => undefined;
  await id(page, 'retry-photo').click();
  await expect(id(page, 'request-sent')).toContainText('1 photo received.');
  expect(new Set(uploads(server).map((m) => JSON.stringify(m.payload))).size).toBe(1);
  expect(server.requests[0].photos).toHaveLength(1);
});

test('4: a network that never answers: after the first photo there is a way out, within about a minute', async ({ page, context }) => {
  await page.clock.install();
  const server = await pretend(context);
  await ready(page, 3);
  let tries = 0;
  await context.route(`${FAKE}/exec`, (r) => (isUpload(JSON.parse(r.request().postData())) ? void tries++ : r.fallback()));
  await id(page, 'send').click();
  await expect(id(page, 'sending-text')).toContainText('Sending photo 1 of 3');
  let s = 0;
  for (; s < 200 && (await id(page, 'request-sending').isVisible()); s += 5) await page.clock.runFor(5000);
  expect(s).toBeLessThanOrEqual(70);
  expect(tries).toBe(2); // the first photo with its own second try, and no other
  await expect(id(page, 'finish')).toHaveText('Finish without these photos');
  await expect(id(page, 'whatsapp-photos')).toBeVisible();
  await expect(id(page, 'photo').nth(0)).toContainText('We do not know if this photo arrived.');
  await expect(id(page, 'photo').nth(1)).toContainText('This photo did not go through.');
  await expect(id(page, 'retry-photo')).toHaveCount(3);
  expect(server.requests).toHaveLength(1);
});

test('6: "Clear this page" is there without WhatsApp, and nothing comes back', async ({ page, context }) => {
  await pretend(context, () => 'offline');
  await ready(page);
  await id(page, 'send').click();
  await id(page, 'clear').click({ timeout: 20_000 });
  await expect(id(page, 'field-phone')).toHaveValue('');
  await page.reload();
  await expect(id(page, 'request-form')).toBeVisible();
  await expect(id(page, 'field-description')).toHaveValue('');
  expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage }))).not.toContain(PHONE);
});

test('6: a field emptied after "Change" does not come back, and the same key still goes with the next try', async ({ page, context }) => {
  const server = await pretend(context, () => 'offline');
  await ready(page);
  await id(page, 'send').click();
  await id(page, 'change').click({ timeout: 20_000 });
  await id(page, 'field-phone').fill('');
  expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage }))).not.toContain(PHONE);
  await id(page, 'field-phone').fill(PHONE);
  server.plan = () => undefined;
  await id(page, 'send').click();
  await expect(id(page, 'request-sent')).toBeVisible();
  expect(new Set(creates(server).map((m) => m.key)).size).toBe(1);
});

for (const name of ['Terms', 'Privacy notice'])
  test(`8: "Read the ${name}" opens a new tab and says so`, async ({ page, context }) => {
    await pretend(context);
    await ready(page, 1);
    const popup = context.waitForEvent('page');
    await page.getByRole('link', { name: `Read the ${name} (opens in a new tab)` }).click();
    await (await popup).waitForURL(/terms|privacy/);
    await expect(id(page, 'field-description')).toHaveValue(WORDS);
    await expect(id(page, 'photo')).toHaveCount(1);
  });

for (const full of [true, false])
  test(`9: storage ${full ? 'full: the page says that it must stay open' : 'works: no such line'}`, async ({ page, context }) => {
    if (full) await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
    const server = await pretend(context, () => 'lost');
    await ready(page, 1);
    await id(page, 'send').click();
    await expect(id(page, 'request-failed')).toBeVisible({ timeout: 20_000 });
    await expect(id(page, 'keep-open')).toHaveCount(full ? 1 : 0);
    if (full) await expect(id(page, 'keep-open')).toContainText('Keep this page open.');
    server.plan = (m) => (isUpload(m) ? no('SERVER') : undefined);
    await id(page, 'retry').click();
    await expect(id(page, 'request-photos')).toBeVisible();
    await expect(id(page, 'keep-open')).toHaveCount(full ? 1 : 0);
    expect(server.requests).toHaveLength(1);
  });

test('10: the sign of work is on the screen before a photo is drawn', async ({ page, context }, info) => {
  await pretend(context);
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    let frames = 0; // since the words are there
    const look = () => { frames = document.querySelector('[data-testid="photo-status"]')?.textContent.startsWith('Getting photo') ? frames + 1 : 0; requestAnimationFrame(look); };
    requestAnimationFrame(look);
    CanvasRenderingContext2D.prototype.drawImage = function (...a) { (window.atDraw ??= []).push(frames); return draw.apply(this, a); };
    // The quickest file there is: no time to draw the page while it is read.
    HTMLImageElement.prototype.decode = () => Promise.resolve();
  });
  await page.goto(URL);
  await pick(page, await picture('small.jpg', '#b5603a', 8, 8));
  await picked(page, 1);
  expect(await page.evaluate(() => window.atDraw[0]), info.project.name).toBeGreaterThanOrEqual(2);
});

test('round 2: the privacy page tells about requests, and a day later the tab has forgotten them', async ({ page, context }) => {
  await pretend(context, () => 'offline');
  await page.goto('/privacy/');
  for (const s of ['For a custom request:', 'private Google Drive', 'you clear the page or close the tab', 'Its photos are not deleted automatically']) await expect(page.locator('main')).toContainText(s);
  await ready(page);
  await expect(id(page, 'field-phone')).toHaveAccessibleDescription(/We use it for this request and the order that may follow\./);
  await id(page, 'send').click();
  await expect(id(page, 'request-failed')).toBeVisible({ timeout: 20_000 });
  await page.reload();
  await expect(id(page, 'request-failed')).toBeVisible();
  await page.clock.setFixedTime(Date.now() + 25 * 3_600_000);
  await page.reload();
  await expect(id(page, 'request-form')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('tk_request_v1'))).toBeNull();
});
