// Shop with JavaScript off. Run: node work/R1-pages/tests/nojs.mjs
import { chromium } from '@playwright/test';
const BASE = 'http://127.0.0.1:4381';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, javaScriptEnabled: false });
const page = await ctx.newPage();
await page.goto(BASE + '/shop/jewellery/', { waitUntil: 'load' });
const hrefs = await page.$$eval('.sh-chip', (a) => a.map((x) => x.textContent.trim() + ' -> ' + x.getAttribute('href') + (x.classList.contains('off') ? ' (dimmed)' : '') + (x.getAttribute('aria-current') ? ' (current)' : '')));
console.log('chips on /shop/jewellery/ (JS off):\n ' + hrefs.join('\n '));
console.log('live text:', (await page.textContent('[data-testid=live]')).trim(), '| cards visible', await page.$$eval('[data-testid=product-card]:not([hidden])', (e) => e.length));
// follow the Raksha Bandhan chip as a visitor with JS off
await page.goto(BASE + '/shop/?type=jewellery&occasion=raksha-bandhan', { waitUntil: 'load' });
console.log('after chip /shop/?type=jewellery&occasion=raksha-bandhan:', (await page.textContent('[data-testid=live]')).trim(), '| h1', await page.textContent('h1'), '| cards visible', await page.$$eval('[data-testid=product-card]:not([hidden])', (e) => e.length));
console.log('selected chips:', await page.$$eval('.sh-chip[aria-current]', (a) => a.map((x) => x.textContent.trim())));
const sortHidden = await page.$eval('#fb-sort', (e) => getComputedStyle(e.closest('.sh-group')).display).catch((e) => 'n/a');
console.log('sort group display (JS off):', sortHidden);
// open details by default? summary visible
console.log('filter toggle text:', (await page.textContent('[data-testid=filter-toggle]')).trim());
await page.goto(BASE + '/shop/?type=gifts-combos', { waitUntil: 'load' });
console.log('/shop/?type=gifts-combos JS off:', (await page.textContent('[data-testid=live]')).trim(), '| cards visible', await page.$$eval('[data-testid=product-card]:not([hidden])', (e) => e.length));
await ctx.close();
// JS on: same URL
const ctx2 = await browser.newContext({ viewport: { width: 360, height: 800 } });
const p2 = await ctx2.newPage();
await p2.goto(BASE + '/shop/?type=jewellery&occasion=raksha-bandhan', { waitUntil: 'networkidle' });
await p2.waitForTimeout(600);
console.log('JS on same URL:', (await p2.textContent('[data-testid=live]')).trim(), '| cards visible', await p2.$$eval('[data-testid=product-card]:not([hidden])', (e) => e.length));
await browser.close();
