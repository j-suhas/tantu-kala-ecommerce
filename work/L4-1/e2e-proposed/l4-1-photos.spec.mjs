// L4-1: what leaves the phone (R-37, R-40), and how the page behaves while it works on photos.
import { writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { URL, WORDS, colourAt, creates, fill, huge, id, look, noisy, notPhotos, pick, picked, picture, pretend, turned, uploads } from './help.mjs';

test('a photo with a place, taken on its side, arrives upright and without any hidden detail', async ({ page, context }) => {
  const server = await pretend(context);
  const photo = await turned();
  // The file itself has what must go: otherwise this test proves nothing.
  const before = await look(photo.buffer.toString('base64')).metadata();
  expect(before).toMatchObject({ width: 600, height: 400, orientation: 6 });
  expect(photo.buffer.includes('Exif\0\0') && photo.buffer.includes('SAMPLECAM')).toBe(true);

  await page.goto(URL);
  await fill(page);
  await pick(page, photo);
  await picked(page, 1);
  await id(page, 'send').click();
  await expect(id(page, 'request-sent')).toBeVisible();

  const [{ payload }] = uploads(server);
  const after = await look(payload.base64).metadata();
  expect(after).toMatchObject({ format: 'jpeg', width: 400, height: 600 });
  expect(after.exif).toBeUndefined();
  expect(after.orientation).toBeUndefined();
  const [r, , b] = await colourAt(payload.base64, 200, 60);
  expect(r > 200 && b < 60, 'red on top').toBe(true);
  const [r2, , b2] = await colourAt(payload.base64, 200, 500);
  expect(b2 > 200 && r2 < 60, 'blue below').toBe(true);
  // Nothing of the file: not its bytes, not its name.
  const all = JSON.stringify(server.sent);
  expect(all).not.toContain('home-sample');
  expect(Buffer.from(payload.base64, 'base64').includes('SAMPLECAM')).toBe(false);
  expect(server.problems).toEqual([]);
  expect(server.outside).toEqual([]);
});

test('a text named .jpg, a HEIC and an empty file give one line, and the good photo stays', async ({ page, context }) => {
  const server = await pretend(context);
  await page.goto(URL);
  await fill(page);
  await pick(page, notPhotos[0], await picture(), notPhotos[1], notPhotos[2]);
  await picked(page, 1);
  await expect(id(page, 'photo-errors')).toHaveText(/^!We cannot read 3 of those files\. Use a JPG or PNG photo, or send it to us on WhatsApp\.$/);
  await expect(id(page, 'photo-status')).toHaveText('1 of 5 added.');
  for (const bad of notPhotos) {
    await pick(page, bad);
    await expect(id(page, 'photo-errors')).toHaveText(/We cannot read one of those files/);
    await picked(page, 1);
  }
  // The line goes with the next choice that is fine.
  await pick(page, await picture('b.jpg', '#6b7a5e'));
  await picked(page, 2);
  await expect(id(page, 'photo-errors')).toHaveText('');
  await id(page, 'send').click();
  await expect(id(page, 'request-sent')).toContainText('2 photos received.');
  expect(uploads(server)).toHaveLength(2);
});

test('six photos: the first five stay, also when one before them cannot be read', async ({ page, context }) => {
  await pretend(context);
  await page.goto(URL);
  const six = await Promise.all(['#111111', '#222222', '#333333', '#444444', '#555555', '#666666'].map((c, i) => picture(`${i}.jpg`, c)));
  await pick(page, notPhotos[0], ...six);
  await picked(page, 5);
  await expect(id(page, 'photo-errors')).toContainText('You can add up to 5 photos. We kept the first 5.');
  await expect(id(page, 'photo-errors')).toContainText('We cannot read one of those files.');
  // "We kept the first 5" is no longer true once one is gone, and the focus stays in the list.
  await id(page, 'remove-photo').nth(4).click();
  await expect(id(page, 'photo-errors')).not.toContainText('up to 5');
  await expect(id(page, 'remove-photo').nth(3)).toBeFocused();
  for (let left = 4; left; left--) {
    await page.waitForTimeout(550); // two clicks at one place within half a second count as one
    await id(page, 'remove-photo').first().click();
    await expect(id(page, 'photo')).toHaveCount(left - 1);
  }
  await expect(id(page, 'photo-input')).toBeFocused();
});

test('the hardest picture is made smaller until it fits', async ({ page, context }) => {
  const server = await pretend(context);
  await page.goto(URL);
  await fill(page);
  await pick(page, await noisy());
  await picked(page, 1);
  await id(page, 'send').click();
  await expect(id(page, 'request-sent')).toBeVisible();
  const { base64 } = uploads(server)[0].payload;
  expect(Buffer.from(base64, 'base64').length).toBeLessThanOrEqual(409_600);
  expect((await look(base64).metadata()).width).toBeLessThan(1600);
});

test('a photo that never gets small enough says so, and the others stay', async ({ page, context }) => {
  await pretend(context);
  // No real picture stays too large, so the browser is told to make large ones: one JPEG with 500,000 bytes behind it.
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (done, ...rest) {
      const wide = this.width > this.height;
      real.call(this, (blob) => done(wide ? new Blob([blob, new Uint8Array(500_000)], { type: 'image/jpeg' }) : blob), ...rest);
    };
  });
  await page.goto(URL);
  await pick(page, await picture('wide.jpg'), await picture('high.jpg', '#6b7a5e', 500, 700));
  await picked(page, 1);
  await expect(id(page, 'photo-errors')).toHaveText(/^!One photo is too large even after shrinking\. Choose another, or send it on WhatsApp\.$/);
  await expect(id(page, 'photo-status')).toHaveText('1 of 5 added.');
});

test('12 megapixels on a slow phone: a sign of work at once, and no long freeze', async ({ page, context, browserName }, info) => {
  test.setTimeout(120_000);
  const server = await pretend(context);
  await page.goto(URL);
  await fill(page);
  // From the disk: Playwright would unpack a buffer inside the page, and that alone stops it for seconds.
  const photo = await huge();
  const path = info.outputPath('huge.jpg');
  await writeFile(path, photo.buffer);
  if (browserName === 'chromium') await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 6 });
  // The longest time between two ticks of the page is the longest freeze.
  await page.evaluate(() => {
    window.gap = 0;
    let last = performance.now();
    // A tap on Send meanwhile must not send the request without the photo.
    document.querySelector('[data-testid="photo-input"]').addEventListener('change', () => requestAnimationFrame(() => {
      const button = document.querySelector('[data-testid="send"]');
      window.tapped = button.getAttribute('aria-busy');
      button.click();
    }));
    setInterval(() => { const now = performance.now(); window.gap = Math.max(window.gap, now - last); last = now; }, 20);
  });
  const from = Date.now();
  await id(page, 'photo-input').setInputFiles(path);
  if (browserName === 'chromium') await expect(id(page, 'photo-status')).toContainText('Getting photo 1 ready'); // WebKit has no brake here and is too fast to look
  await picked(page, 1);
  const gap = await page.evaluate(() => window.gap);
  console.log(`   12 MP, ${Math.round(photo.buffer.length / 1e5) / 10} MB: ready after ${Date.now() - from} ms, longest freeze ${Math.round(gap)} ms`);
  expect(gap).toBeLessThan(3000);
  expect(await page.evaluate(() => window.tapped)).toBe('true');
  expect(creates(server)).toHaveLength(0);
  await id(page, 'send').click();
  await expect(id(page, 'request-sent')).toBeVisible({ timeout: 60_000 });
  const { payload } = uploads(server)[0];
  expect(await look(payload.base64).metadata()).toMatchObject({ width: 1600, height: 1200 });
  expect(payload.base64.length).toBeLessThanOrEqual(546_136);
});

test('a small photo is not blown up, and a see-through one turns white', async ({ page, context }) => {
  const server = await pretend(context);
  await page.goto(URL);
  await fill(page);
  const { default: sharp } = await import('sharp');
  const buffer = await sharp({ create: { width: 120, height: 80, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
  await pick(page, { name: 'x.png', mimeType: 'image/png', buffer });
  await picked(page, 1);
  await id(page, 'send').click();
  await expect(id(page, 'request-sent')).toBeVisible();
  const { base64 } = uploads(server)[0].payload;
  expect(await look(base64).metadata()).toMatchObject({ width: 120, height: 80 });
  expect(Math.min(...(await colourAt(base64, 60, 40)))).toBeGreaterThan(250);
});

test('the words typed while a photo is worked on stay', async ({ page, context }) => {
  await pretend(context);
  await page.goto(URL);
  await pick(page, await huge());
  await id(page, 'field-description').fill(WORDS);
  await picked(page, 1);
  await expect(id(page, 'field-description')).toHaveValue(WORDS);
});
