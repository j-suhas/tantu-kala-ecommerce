// tk-test-breaker, L4-1 part A: the living page that Back brings out of the browser's memory (bfcache). Playwright turns it off by default.
import { chromium, expect, test } from '@playwright/test';
import { PHONE, URL, WORDS, creates, fill, id, pick, picked, picture, pretend, uploads } from './help.mjs';
import { SITE_URL } from './playwright.config.mjs';
import { createServer, request as ask } from 'node:http';

// The local server says "no-store", which keeps a page out of that memory. Cloudflare's answer for static pages does not.
const SITE = Number(SITE_URL.split(':').at(-1));
const PORT = SITE + 2;
const front = createServer((q, s) => q.pipe(ask({ host: '127.0.0.1', port: SITE, path: q.url, method: q.method, headers: q.headers }, (r) => {
  s.writeHead(r.statusCode, { ...r.headers, 'cache-control': 'public, max-age=0, must-revalidate' });
  r.pipe(s);
})));
test.beforeAll(() => new Promise((done) => front.listen(PORT, '127.0.0.1', done)));
test.afterAll(() => { front.closeAllConnections(); front.close(); });

test.skip(({ browserName }) => browserName !== 'chromium', 'Chromium only: WebKit in Playwright has no switch for it');

async function open() {
  const browser = await chromium.launch({ channel: 'chromium', ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  const context = await browser.newContext({ baseURL: `http://localhost:${PORT}`, viewport: { width: 360, height: 800 } });
  const page = await context.newPage();
  await page.addInitScript(() => addEventListener('pageshow', (e) => (window.fromMemory = e.persisted)));
  return { browser, context, page };
}
const send = (page) => id(page, 'send').click();
/** A page from memory has no "load", so Playwright's own goBack waits for ever. */
const back = async (page) => {
  await page.goBack({ waitUntil: 'commit', timeout: 1500 }).catch(() => {});
  await page.waitForTimeout(500);
};
const fromMemory = (page) => page.evaluate(() => window.fromMemory);

test('an old page from memory after the same request was finished in a newer one: still one request, one set of photos', async () => {
  const { browser, context, page } = await open();
  const server = await pretend(context, () => 'lost');
  await page.goto(URL);
  await fill(page);
  await pick(page, await picture(), await picture('b.jpg', '#6b7a5e'));
  await picked(page, 2);
  await send(page);
  await expect(id(page, 'request-failed')).toBeVisible({ timeout: 20_000 });
  await page.goto('/about/');
  server.plan = () => undefined;
  await page.goto(URL); // a new page of the same tab
  await expect(id(page, 'request-failed')).toBeVisible();
  await id(page, 'retry').click();
  await expect(id(page, 'request-photos')).toBeVisible({ timeout: 20_000 });
  await id(page, 'finish').click();
  await expect(id(page, 'request-sent')).toBeVisible();
  await back(page);
  await back(page);
  console.log('   from memory:', await fromMemory(page));
  await expect(id(page, 'request-failed')).toBeVisible();
  await id(page, 'retry').click();
  await expect(id(page, 'request-sent')).toContainText('2 photos received.', { timeout: 20_000 });
  expect(server.requests).toHaveLength(1);
  expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage }))).not.toContain(PHONE);
  await browser.close();
});

for (const [name, when] of [['words', 'request.create'], ['photo', 'request.uploadPhoto']])
  test(`left while the ${name} went out, back from memory: one request, and it ends truthfully`, async () => {
    const { browser, context, page } = await open();
    const server = await pretend(context, (m) => (m.action === when ? 1500 : undefined));
    await page.goto(URL);
    await fill(page);
    await pick(page, await picture(), await picture('b.jpg', '#6b7a5e'));
    await picked(page, 2);
    await send(page);
    await expect.poll(() => server.sent.filter((m) => m.action === when).length, { timeout: 15_000 }).toBeGreaterThan(0);
    await page.goto('/about/');
    await page.waitForTimeout(2500);
    await back(page);
    console.log('   from memory:', await fromMemory(page));
    await expect(id(page, 'request-sending')).toHaveCount(0, { timeout: 40_000 });
    const text = await page.locator('#request').innerText();
    console.log('   ends with:', text.replace(/\s+/g, ' ').slice(0, 170));
    if (await id(page, 'request-failed').isVisible()) {
      await id(page, 'retry').click();
      await expect(id(page, 'request-sending')).toHaveCount(0, { timeout: 40_000 });
    }
    expect(server.requests).toHaveLength(1);
    const claimed = Number(/(\d) photos? received/.exec(await page.locator('#request').innerText())?.[1] ?? 0);
    expect(claimed).toBeLessThanOrEqual(server.requests[0].photos.filter(Boolean).length);
    await browser.close();
  });

// Since fix round 1 the Terms open in a tab of their own, so there is no way back to test.
test('Terms beside Send, then closing them: what was typed stays', async () => {
  const { browser, context, page } = await open();
  await pretend(context);
  await page.goto(URL);
  await fill(page);
  const popup = context.waitForEvent('page');
  await page.getByRole('link', { name: 'Read the Terms' }).click();
  const terms = await popup;
  await terms.waitForURL(/terms/);
  await terms.close();
  const kept = await id(page, 'field-description').inputValue();
  expect(kept).toBe(WORDS);
  await browser.close();
});
