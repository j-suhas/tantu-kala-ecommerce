// Device tester: statuses, sold-out handling, accessibility names on the new pages
import { chromium, devices } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
const log = console.log;

for (const p of ['/this-page-does-not-exist/', '/shop/nonexistent/', '/occasions/holi/', '/shop/home-decor/', '/products/nope/']) {
  const r = await page.goto(base + p);
  log(`${p} -> HTTP ${r.status()} title="${await page.title()}" h1=${JSON.stringify(await page.locator('main h1').allInnerTexts())} links=${JSON.stringify(await page.locator('main a').evaluateAll((as) => as.map((a) => a.getAttribute('href'))))}`);
}

log('=== sold-out piece on /shop/');
await page.goto(base + '/shop/');
const sold = page.locator('[data-slug="pastel-flower-rakhi-blue"]');
log('card text:', JSON.stringify((await sold.innerText()).replace(/\s+/g, ' ')), 'position:', await page.locator('[data-shop-grid] [data-slug]').evaluateAll((els) => els.findIndex((e) => e.dataset.slug === 'pastel-flower-rakhi-blue') + 1), 'of', await page.locator('[data-shop-grid] [data-slug]').count());
log('sold-out card a11y:', (await sold.ariaSnapshot()).replace(/\n\s+/g, ' | '));

log('=== sold-out product page a11y');
await page.goto(base + '/products/pastel-flower-rakhi-blue/');
log((await page.locator('main').ariaSnapshot()).split('\n').slice(0, 45).join('\n'));

log('=== home a11y (landmarks and headings)');
await page.goto(base + '/');
log(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4')].map((h) => `${h.tagName}:${h.textContent.trim().slice(0, 30)}`))));
log('landmarks:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('header,nav,main,footer,aside,section[aria-label],section[aria-labelledby]')].map((e) => `${e.tagName.toLowerCase()}${e.getAttribute('aria-label') ? '[' + e.getAttribute('aria-label') + ']' : ''}`))));
log('imgs without alt attr:', await page.evaluate(() => [...document.images].filter((i) => !i.hasAttribute('alt')).length), ' empty alt:', await page.evaluate(() => [...document.images].filter((i) => i.getAttribute('alt') === '').length), ' [OWNER] visible:', await page.getByText('[OWNER').count());
log('card button names:', JSON.stringify(await page.locator('.pcard button').evaluateAll((bs) => bs.slice(0, 3).map((b2) => b2.getAttribute('aria-label') || b2.textContent.trim()))));
log('card link names:', JSON.stringify(await page.locator('.pcard a').evaluateAll((as) => as.slice(0, 3).map((a) => (a.getAttribute('aria-label') || a.textContent.trim()).replace(/\s+/g, ' ')))));
await b.close();
