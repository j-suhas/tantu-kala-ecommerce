// breaker, L3-1 B: the real back/forward memory of Chromium. Playwright switches it off, and so do the "no-store"
// of the local server and intercepted requests. So: full Chromium, a small proxy without that header, real pieces,
// the real order script behind the fake, and every address outside this computer blocked by the browser.
import http from 'node:http';
import { test as base, expect, chromium } from '@playwright/test';
import { FAKE, SITE_URL } from '../playwright.config.mjs';
import { WHO, fill, openPieces, reset, sheet } from './bag-shop.mjs';

const SITE = new URL(SITE_URL).port;
const PORT = Number(SITE) + 3;
const HOME = `http://localhost:${PORT}`;
const id = (page, name) => page.getByTestId(name);
let proxy;
const test = base.extend({
  page: async ({}, use) => {
    const b = await chromium.launch({ channel: 'chromium', ignoreDefaultArgs: ['--disable-back-forward-cache'], args: ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost'] });
    const page = await b.newPage({ viewport: { width: 412, height: 915 } });
    await page.addInitScript(() => {
      const real = window.fetch;
      window.fetch = (url, o) => String(url).includes('postalpincode') ? Promise.resolve(new Response(JSON.stringify([{ Status: 'Success', PostOffice: [{ District: 'Sample City', State: 'Sample State' }] }]))) : real(url, o);
      addEventListener('pageshow', (e) => { window.back = e.persisted; });
    });
    await use(page);
    await b.close();
  },
});
test.beforeAll(async () => {
  proxy = http.createServer((q, r) => http.request({ host: '127.0.0.1', port: SITE, path: q.url, method: q.method, headers: { ...q.headers, host: `localhost:${SITE}` } }, (a) => {
    const h = { ...a.headers };
    delete h['cache-control'];
    r.writeHead(a.statusCode, h);
    a.pipe(r);
  }).end());
  await new Promise((ok) => proxy.listen(PORT, '127.0.0.1', ok));
});
test.afterAll(() => proxy.close());

async function open(page, request) {
  await reset(request);
  const { pieces } = await openPieces(request);
  await page.goto(`${HOME}/404-none`).catch(() => {});
  await page.evaluate((s) => localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: s, qty: 1 }])), pieces[0].slug);
  await page.goto(`${HOME}/cart/`);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
}
const go = async (page, path) => {
  await page.waitForTimeout(1500);
  await page.evaluate((p) => { setTimeout(() => { location.href = p; }); }, path);
  await page.waitForURL(`**${path}`);
  await page.waitForTimeout(2500);
};
const back = async (page, n = 1) => {
  await page.evaluate((k) => { setTimeout(() => history.go(-k)); }, n);
  await page.waitForTimeout(1200);
};
const text = async (page) => (await page.locator('#checkout').innerText()).replace(/\s+/g, ' ').slice(0, 130);
const orders = async (request) => (await sheet(request)).v2?.Orders ?? [];

test('fake: an old bag page comes back from memory after its order was placed on a later page', async ({ page, request }) => {
  await open(page, request);
  await go(page, '/shop/');
  await go(page, '/cart/');
  await expect(id(page, 'field-name')).toHaveValue(WHO.name);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  await back(page, 2);
  console.log('persisted', await page.evaluate(() => [window.back, JSON.stringify(performance.getEntriesByType('navigation')[0].notRestoredReasons?.reasons ?? null)]), await text(page));
  // Chromium did not use its memory here (reason hidden); privacy.spec.mjs has this case with a made-up event.
  const all = await page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }, document.documentElement.innerHTML, [...document.querySelectorAll('input,textarea')].map((i) => i.value)]));
  for (const s of [WHO.name, WHO.phone, 'Sample Lane', WHO.note, WHO.giftMessage]) expect(all).not.toContain(s);
  await expect(id(page, 'place-order')).toHaveCount(0);
  expect(await orders(request)).toHaveLength(1);
});

test('fake: goes away while the order is on its way and comes back from memory: one order, and she sees its number', async ({ page, request }) => {
  await open(page, request);
  await request.get(`${FAKE}/__delay?ms=1500`);
  await id(page, 'place-order').click();
  await expect(id(page, 'placing')).toBeVisible();
  await go(page, '/shop/');
  await page.waitForTimeout(2500);
  await back(page);
  console.log('persisted', await page.evaluate(() => [window.back, JSON.stringify(performance.getEntriesByType('navigation')[0].notRestoredReasons?.reasons ?? null)]), await text(page));
  await page.waitForTimeout(3500);
  console.log('3.5 s later:', await text(page));
  if (await id(page, 'retry').isVisible()) await id(page, 'retry').click();
  await expect(id(page, 'order-ref')).toBeVisible({ timeout: 30_000 });
  await request.get(`${FAKE}/__delay?ms=0`);
  const rows = await orders(request);
  expect(rows).toHaveLength(1);
  await expect(id(page, 'order-ref')).toHaveText(rows[0].ref);
});

test('fake: typed details, away, the bag changed on the product page, back from memory: bag, button and form are of now', async ({ page, request }) => {
  await open(page, request);
  const before = await id(page, 'place-order').innerText();
  const { pieces } = await openPieces(request);
  await go(page, `/products/${pieces[0].slug}/`);
  await page.evaluate((s) => localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: s, qty: 2 }])), pieces[0].slug);
  await back(page);
  console.log('persisted', await page.evaluate(() => [window.back, JSON.stringify(performance.getEntriesByType('navigation')[0].notRestoredReasons?.reasons ?? null)]), before, '->', await id(page, 'place-order').innerText());
  await expect(id(page, 'line-qty')).toHaveValue('2');
  await expect(id(page, 'field-address')).toHaveValue(WHO.address);
  expect(await id(page, 'place-order').innerText()).not.toBe(before);
});
