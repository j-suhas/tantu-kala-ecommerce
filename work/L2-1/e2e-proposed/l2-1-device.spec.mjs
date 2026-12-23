// L2-1: festival band, header line, countdown, offer bar, cards and home tiles. The festival tests run
// against their own build with made-up campaigns (l2-1-build.mjs); the last ones run against the site
// as it is, where the campaign list is empty. Run from the repository root.
import { test, expect } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const { createStaticServer } = await import(pathToFileURL(resolve('scripts/uat/static-server.mjs')).href);

const ist = (text) => new Date(`${text}+05:30`);
const BEFORE_START = ist('2025-12-31T23:59');
const DAYS_LEFT = ist('2099-10-17T17:00');
const LAST_DAY = ist('2099-10-20T17:00');
const MINUTE_BEFORE = ist('2099-10-20T23:58');
const AFTER_CUTOFF = ist('2099-10-21T00:00');
const AFTER_END = ist('2099-10-30T00:00');
const PROMISE = /order by|left to order|last hour/i;
const SHOTS = process.env.L2_SHOTS;

let server;
let site;
const outDir = resolve('node_modules/.l2-1-fixture', `${process.env.TK_UAT_SLOT ?? 0}-${process.env.TEST_PARALLEL_INDEX ?? 0}-${process.pid}`);

test.beforeAll(async () => {
  test.setTimeout(240_000);
  const built = spawnSync(process.execPath, [join(HERE, 'l2-1-build.mjs'), outDir], { encoding: 'utf8' });
  expect(built.status, `${built.stdout}\n${built.stderr}`).toBe(0);
  server = createStaticServer(outDir);
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  site = `http://127.0.0.1:${server.address().port}`;
});
test.afterAll(() => {
  server?.closeAllConnections();
  server?.close();
  rmSync(outDir, { recursive: true, force: true });
});

async function open(page, path, now) {
  if (now) await page.clock.setFixedTime(now);
  await page.goto(site + path);
}
const band = (page) => page.getByTestId('fest-band');
const announce = (page) => page.getByTestId('announce').filter({ visible: true });
const count = (page) => page.locator('[data-fest-count]');
const visibleText = (page) => page.locator('body').innerText();

test('a minute before the start nothing of the festival shows', async ({ page }) => {
  await open(page, '/occasions/diwali/', BEFORE_START);
  await expect(band(page)).toBeHidden();
  await expect(announce(page)).toHaveCount(0);
  expect(await visibleText(page)).not.toMatch(PROMISE);
});

test('before the cutoff: banner as typed, countdown and the date in India time', async ({ page }) => {
  await open(page, '/occasions/diwali/', DAYS_LEFT);
  await expect(announce(page)).toHaveText('Fixture <b>banner</b>: order by 20 October');
  await expect(page.locator('[data-testid="announce"] b')).toHaveCount(0);
  await expect(count(page)).toHaveText('3 days 6 hours left to order');
  await expect(band(page)).toContainText('Order by 20 October, 11:59 pm (India time) for Diwali.');
  await expect(page.locator('main h1')).toHaveText('Pieces for Diwali');
  await expect(band(page)).toHaveCSS('background-color', 'rgb(110, 46, 51)');
  await expect(page.getByTestId('fest-closed')).toBeHidden();
});

test('under 24 hours it says the last day', async ({ page }) => {
  await open(page, '/occasions/diwali/', LAST_DAY);
  await expect(count(page)).toHaveText('Last day: 6 hours left to order');
});

test('a minute after the cutoff no text promises, and the pieces stay', async ({ page }) => {
  await open(page, '/occasions/diwali/', AFTER_CUTOFF);
  await expect(page.getByTestId('fest-closed')).toHaveText('Festival orders have closed. You can still order these pieces, but they may reach you after the festival.');
  await expect(announce(page)).toHaveCount(0);
  expect(await visibleText(page)).not.toMatch(PROMISE);
  await expect(page.getByTestId('product-card').first()).toBeVisible();
  await open(page, '/', AFTER_CUTOFF);
  await expect(announce(page)).toHaveCount(0);
});

test('after the end nothing of the festival shows', async ({ page }) => {
  await open(page, '/occasions/diwali/', AFTER_END);
  await expect(band(page)).toBeHidden();
  await expect(announce(page)).toHaveCount(0);
  expect(await visibleText(page)).not.toMatch(PROMISE);
  await expect(page.getByTestId('product-card').first()).toBeVisible();
});

test('a tab left open over the cutoff stops promising by itself', async ({ page }) => {
  await page.clock.install({ time: MINUTE_BEFORE });
  await page.goto(`${site}/occasions/diwali/`);
  await expect(count(page)).toHaveText('Last hour to order');
  await page.clock.fastForward('03:00');
  await expect(page.getByTestId('fest-closed')).toBeVisible();
  await expect(announce(page)).toHaveCount(0);
  expect(await visibleText(page)).not.toMatch(PROMISE);
});

test('a festival published ahead of time starts on its own, with its own header line', async ({ page }) => {
  await open(page, '/occasions/navratri/', DAYS_LEFT);
  await expect(band(page)).toBeHidden();
  await open(page, '/occasions/navratri/', ist('2098-09-15T12:00'));
  await expect(band(page)).toBeVisible();
  // the nearer cutoff wins the one line at the top
  await expect(announce(page)).toHaveText('Fixture Navratri line');
});

test('a phone set to another time zone changes at the same moment', async ({ browser, contextOptions }) => {
  for (const timezoneId of ['America/Los_Angeles', 'Pacific/Auckland']) {
    const context = await browser.newContext({ ...contextOptions, timezoneId });
    const page = await context.newPage();
    await open(page, '/occasions/diwali/', MINUTE_BEFORE);
    await expect(count(page), timezoneId).toHaveText('Last hour to order');
    await expect(band(page)).toContainText('20 October, 11:59 pm (India time)');
    await open(page, '/occasions/diwali/', AFTER_CUTOFF);
    await expect(page.getByTestId('fest-closed'), timezoneId).toBeVisible();
    await context.close();
  }
});

test('without script there is no countdown and the date stays', async ({ browser, contextOptions }) => {
  const context = await browser.newContext({ ...contextOptions, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${site}/occasions/diwali/`);
  await expect(band(page)).toBeVisible();
  await expect(count(page)).toBeHidden();
  await expect(band(page)).toContainText('Order by 20 October, 11:59 pm (India time) for Diwali.');
  await expect(announce(page)).toHaveCount(1);
  await context.close();
});

test('home: offer bar, tiles and cards follow the data', async ({ page }) => {
  await open(page, '/', DAYS_LEFT);
  await expect(page.getByTestId('promo-bar')).toHaveText(/Extra 20% OFF on ₹500 or more/);
  for (const type of ['rakhis', 'gifts-combos', 'jewellery', 'home-decor']) await expect(page.getByTestId(`tile-${type}`)).toBeVisible();
  await expect(page.getByTestId('product-card').first()).toBeVisible();
  for (const text of await page.getByTestId('product-card').allInnerTexts()) expect(text).not.toMatch(/% off/i);
});

test('no sideways scroll from 320 to 1280 px, and the link in the band is 44 px', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 360, 412, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const [name, path] of [['home', '/'], ['festival', '/occasions/diwali/']]) {
      await open(page, path, DAYS_LEFT);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(extra, `${name} at ${width}`).toBeLessThanOrEqual(0);
      if (name === 'festival') {
        const box = await page.locator('.fest-more').boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
      }
      if (SHOTS && info.project.name === 'android-small' && [360, 1280].includes(width)) {
        await page.screenshot({ path: `${SHOTS}/${name}-${width}.jpg`, type: 'jpeg', quality: 70, fullPage: name === 'home' });
      }
    }
  }
  if (SHOTS && info.project.name === 'android-small') {
    await page.setViewportSize({ width: 360, height: 800 });
    await open(page, '/occasions/diwali/', AFTER_CUTOFF);
    await page.screenshot({ path: `${SHOTS}/festival-closed-360.jpg`, type: 'jpeg', quality: 70 });
  }
});

test('with the list empty the site loads nothing of the festival frameworks', async ({ page, request }) => {
  const asked = [];
  page.on('request', (r) => asked.push(r.url()));
  for (const path of ['/', '/occasions/diwali/']) {
    await page.goto(path);
    await expect(page.getByTestId('announce')).toHaveCount(0);
    await expect(page.getByTestId('fest-band')).toHaveCount(0);
  }
  await expect(page.locator('main h1')).toHaveText('Diwali');
  expect(asked.filter((url) => /\/festival\/|countdown/.test(url))).toEqual([]);
  expect((await request.get('/festival/countdown.js')).status()).toBe(404);
});

test("with today's products there is no offer bar, and no card carries a percentage", async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('promo-bar')).toHaveCount(0);
  await expect(page.getByTestId('tile-gifts-combos')).toHaveCount(0);
  for (const text of await page.getByTestId('product-card').allInnerTexts()) expect(text).not.toMatch(/% off/i);
});
