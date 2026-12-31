// L4-2: a shared phone. What does "Back" bring back, on both request pages? After sending: no name, phone or address.
// In the middle of the form: an unfinished request may come back in its own tab. Each test prints what happened.
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { test, expect, chromium } from '@playwright/test';
import { SITE_URL } from './playwright.config.mjs';
import { A, B, BULK, C, EMAIL, PHONE, URL, WORDS, creates, id, no, open, pause, pretend, send, setBag, who } from './help.mjs';

// Under Playwright "Back" loads the page again. The last test lets Chromium keep it, as a phone does.
const TWO = [{ slug: A.slug, qty: 12 }, { slug: B.slug, qty: 10 }];
const ADDRESS = '1 Sample Street, Sample Area';
const PERSONAL = ['Sample Customer', PHONE, EMAIL, ADDRESS, '110001', 'Sample Company'];
const PAGES = {
  custom: { path: URL, fill: (page) => who(page, { description: WORDS, email: EMAIL }) },
  bulk: { path: BULK, fill: (page) => who(page, { company: 'Sample Company', email: EMAIL, address: ADDRESS, pincode: '110001' }) },
};

/** Everything of the page a person or a script could read: text, fields, links, storage. */
const everything = (page) => page.evaluate(() => [
  document.documentElement.outerHTML,
  ...[...document.querySelectorAll('input, textarea')].map((i) => i.value),
  ...[...document.links].map((a) => { try { return decodeURIComponent(a.href); } catch { return a.href; } }),
  JSON.stringify({ ...sessionStorage }), JSON.stringify({ ...localStorage }),
].join('\n'));
async function nothingPersonal(page) {
  const all = await everything(page);
  for (const s of PERSONAL) expect(all).not.toContain(s);
}
/** Marks the living page, to tell it from one that was loaded again. */
const mark = (page) => page.evaluate(() => {
  window.sameOne = true;
  addEventListener('pageshow', (e) => (window.kept = e.persisted));
});
const living = (page) => page.evaluate(() => !!window.sameOne);

function tests(how) {
  for (const [name, { path, fill }] of Object.entries(PAGES)) {
    const start = async (page, context, plan) => {
      const server = await pretend(context, plan);
      if (name === 'bulk') await setBag(page, TWO);
      await page.goto(path);
      await expect(id(page, 'request-form')).toBeVisible();
      await fill(page);
      await mark(page);
      return server;
    };
    const away = async (page) => {
      await page.goto('/about/');
      await page.goBack();
      await expect(page.locator('#request')).toBeVisible();
      await expect(id(page, 'request-loading')).toHaveCount(0);
    };

    test(`${how}, ${name}: sent, another page, Back: nothing personal`, async ({ page, context }, info) => {
      const server = await start(page, context);
      await send(page);
      await expect(id(page, 'request-sent')).toBeVisible();
      await nothingPersonal(page);
      await away(page);
      console.log(`   ${info.project.name}, ${how}, ${name}, sent: ${(await living(page)) ? 'the same page, with the number only' : 'loaded again, an empty form'}`);
      await nothingPersonal(page);
      expect(creates(server)).toHaveLength(1);
    });

    test(`${how}, ${name}: half filled in, another page, Back: only this tab, and nothing was stored`, async ({ page, context }, info) => {
      const server = await start(page, context);
      expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage }))).not.toContain(PHONE);
      await away(page);
      const same = await living(page);
      console.log(`   ${info.project.name}, ${how}, ${name}, half filled in: ${same ? 'the same page, with what was typed' : 'loaded again, an empty form'}`);
      await expect(id(page, 'field-name')).toHaveValue(same ? 'Sample Customer' : '');
      if (!same) await nothingPersonal(page);
      const other = await context.newPage();
      await other.goto(path);
      await expect(id(other, 'field-name')).toHaveValue('');
      expect(server.sent).toHaveLength(0);
    });

    test(`${how}, ${name}: tried without success, another page, Back: it is still there in this tab, not in another`, async ({ page, context }) => {
      await start(page, context, () => no('RATE_LIMITED'));
      await send(page);
      await expect(id(page, 'request-failed')).toBeVisible();
      await away(page);
      await expect(id(page, 'request-failed')).toBeVisible();
      const other = await context.newPage();
      await other.goto(path);
      await expect(id(other, 'request-form')).toBeVisible();
      await expect(id(other, 'field-name')).toHaveValue('');
      await pause(page);
      await id(page, 'clear').click();
      await away(page);
      await nothingPersonal(page);
    });

    test(`${how}, ${name}: pagehide and pageshow, as a browser sends them for a kept page`, async ({ page, context }) => {
      const server = await start(page, context);
      const turn = () => page.evaluate(() => {
        for (const type of ['pagehide', 'pageshow']) dispatchEvent(new PageTransitionEvent(type, { persisted: true }));
      });
      await turn();
      await expect(id(page, 'field-name')).toHaveValue('Sample Customer'); // unfinished: it stays
      await send(page);
      await expect(id(page, 'request-sent')).toBeVisible();
      await turn();
      await expect(id(page, 'request-sent')).toBeVisible();
      await nothingPersonal(page);
      expect(creates(server)).toHaveLength(1);
    });
  }
}
tests('plain');

test('bulk: a piece added on another page shows after a real Back', async ({ page, context }) => {
  await pretend(context);
  await open(page, TWO);
  await mark(page);
  await page.goto('/about/');
  await page.evaluate((v) => localStorage.setItem('tk_cart_v2', v), JSON.stringify([...TWO, { slug: C.slug, qty: 3 }]));
  await page.goBack();
  await expect(id(page, 'request-form')).toBeVisible();
  if (await living(page)) {
    // Kept page: the list stays, and a line says that the bag is another one now.
    await expect(id(page, 'bag-changed')).toHaveText('Your cart has changed since this list was made.');
    await id(page, 'fill-again').click();
  }
  await expect(id(page, 'bulk-line')).toHaveCount(3);
  await expect(id(page, 'bulk-line').nth(2)).toContainText(C.name);
  await expect(id(page, 'field-quantity')).toHaveValue('25');
});

/** The test build as the real site sends it. The test server says "no-store" and Playwright steps in between: both forbid a kept page. */
function plainSite() {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain' };
  const root = `uat/l4-1-${(Number(new globalThis.URL(SITE_URL).port) - 4321) / 10}`;
  const server = createServer((q, r) => {
    let file = join(root, new globalThis.URL(q.url, 'http://x').pathname);
    if (!extname(file)) file = join(file, 'index.html');
    if (!existsSync(file)) return r.writeHead(404).end();
    r.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'public, max-age=0, must-revalidate' }).end(readFileSync(file));
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

test('a page that Chromium really kept: after sending nothing personal; half filled in it is as it was', async ({ browserName, contextOptions }, info) => {
  test.skip(browserName !== 'chromium', 'only Chromium has a switch for it');
  test.setTimeout(90_000);
  const site = await plainSite();
  const at = `http://localhost:${site.address().port}`;
  const browser = await chromium.launch({ channel: 'chromium', ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  try {
    for (const [name, { path, fill }] of Object.entries(PAGES))
      for (const sent of [false, true]) {
        // Chromium lets a page go that is left while the cursor stands in a filled field (IgnoreEventAndEvict). Who presses
        // a link has left the field, so the test does too. Five tries for a busy computer, then the test fails.
        for (let left = 5; ; left--) {
        const context = await browser.newContext({ ...contextOptions });
        const page = await context.newPage();
        // The page itself is told only "masked"; the browser says it in full to its own tools.
        const tools = await context.newCDPSession(page);
        await tools.send('Page.enable');
        let reasons = '';
        tools.on('Page.backForwardCacheNotUsed', (e) => (reasons = e.notRestoredExplanations.map((x) => x.reason).join()));
        const go = (to) => page.goto(at + to);
        if (name === 'bulk') {
          await go('/robots.txt');
          await page.evaluate((v) => localStorage.setItem('tk_cart_v2', v), JSON.stringify(TWO));
        }
        await go(path);
        await expect(id(page, 'request-form')).toBeVisible();
        await fill(page);
        if (sent) {
          await send(page); // to the local fake order script
          await expect(id(page, 'request-sent')).toBeVisible({ timeout: 30_000 });
        }
        await mark(page);
        await page.evaluate(() => document.activeElement.blur());
        await go('/about/');
        if (name === 'bulk') await page.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"sample-other","qty":1}]'));
        await page.evaluate(() => void history.back());
        await page.waitForURL(`**${path}`, { waitUntil: 'commit' });
        await page.waitForTimeout(500);
        const kept = await page.evaluate(() => window.kept ?? (performance.getEntriesByType('navigation')[0].notRestoredReasons?.reasons ?? []).map((r) => r.reason).join());
        if (kept === 'masked') {
          await context.close();
          console.log(`   not kept (${name}, ${sent ? 'sent' : 'half filled in'}): ${reasons}`);
          if (left === 1) throw new Error(`Chromium kept no page in five tries: ${reasons}`);
          continue;
        }
        expect(kept, `${name}, ${sent}`).toBe(true);
        console.log(`   ${info.project.name}, a kept page, ${name}, ${sent ? 'sent: the number only' : 'half filled in: as it was'}`);
        if (sent) {
          await expect(id(page, 'request-sent')).toBeVisible();
          await nothingPersonal(page);
        } else {
          await expect(id(page, 'field-name')).toHaveValue('Sample Customer');
          // What changed in the bag in the meantime is noticed.
          if (name === 'bulk') await expect(id(page, 'bag-changed')).toHaveText('Your cart has changed since this list was made.');
        }
        await context.close();
        break;
        }
      }
  } finally {
    await browser.close();
    site.close();
  }
});
