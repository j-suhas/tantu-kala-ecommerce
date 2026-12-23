// Shop filter states. Run: node work/R1-pages/tests/shop-states.mjs <width>
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const BASE = 'http://127.0.0.1:4381';
const w = Number(process.argv[2] || 360);
const out = 'work/R1-pages/tests/shots';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto(BASE + '/shop/', { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await page.click('[data-testid=filter-toggle]');
await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/shop-open-${w}.png`, clip: { x: 0, y: 0, width: w, height: 900 } });
// dimmed chips
const chips = await page.$$eval('.sh-chip', (els) => els.map((e) => ({ t: e.textContent.trim(), off: e.classList.contains('off'), cur: e.getAttribute('aria-current') })));
console.log('chips', JSON.stringify(chips));
// tap a dimmed chip
const off = await page.$('.sh-chip.off');
if (off) { await off.click({ force: true }); await page.waitForTimeout(200); console.log('why:', await page.textContent('#fb-why')); await page.screenshot({ path: `${out}/shop-dimmed-tap-${w}.png`, clip: { x: 0, y: 0, width: w, height: 900 } }); }
// select jewellery
await page.click('[data-testid=chip-type-jewellery]');
await page.waitForTimeout(300);
console.log('url', page.url(), 'live', (await page.textContent('[data-testid=live]')).trim());
await page.screenshot({ path: `${out}/shop-jewellery-chip-${w}.png`, clip: { x: 0, y: 0, width: w, height: 1100 } });
// add diwali: empty
await page.goto(BASE + '/shop/?type=jewellery&occasion=diwali', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.click('[data-testid=filter-toggle]');
await page.waitForTimeout(200);
console.log('url', page.url(), 'live', (await page.textContent('[data-testid=live]')).trim());
const es = await page.$('[data-testid=empty-state]');
console.log('empty state:', es ? (await es.innerText()).replace(/\n/g, ' | ') : 'none');
await page.screenshot({ path: `${out}/shop-empty-${w}.png`, clip: { x: 0, y: 0, width: w, height: 900 } });
await page.click('[data-testid=filter-toggle]');
await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/shop-empty-closed-${w}.png`, fullPage: true, clip: { x: 0, y: 0, width: w, height: 1000 } });
await browser.close();
