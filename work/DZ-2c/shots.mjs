// Clipped screenshots for reading. Run: node work/DZ-2c/shots.mjs ../../../node_modules/playwright
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const pw = await import(pathToFileURL(path.join(process.argv[2], 'index.mjs')).href);
const chromium = pw.chromium || pw.default.chromium;
let browser;
try { browser = await chromium.launch(); } catch { browser = await chromium.launch({ channel: 'msedge' }); }
const jobs = [
  ['catalog-nav', 360, 'shop-a', { y: 0, h: 900 }, false],
  ['catalog-nav', 360, 'shop-open', { sel: '.state-label', h: 1000 }, false],
  ['catalog-nav', 360, 'shop-states', { sel: '.also', h: 1200 }, false],
  ['about', 360, 'about-a', { y: 0, h: 1300 }, false],
  ['about', 360, 'about-b', { y: 1300, h: 1400 }, false],
  ['contact', 360, 'contact-a', { y: 0, h: 1300 }, false],
  ['404', 360, 'nf', { y: 0, h: 900 }, false],
  ['catalog-nav', 768, 'shop-768', { y: 0, h: 1000 }, false],
  ['about', 768, 'about-768', { y: 0, h: 1400 }, false],
];
for (const [p, w, name, c] of jobs) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(pathToFileURL(path.resolve('docs/design/mockups/' + p + '.html')).href);
  await page.evaluate(() => document.querySelectorAll('img[loading=lazy]').forEach((i) => (i.loading = 'eager')));
  await page.waitForTimeout(500);
  let y = c.y ?? 0;
  if (c.sel) y = await page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + scrollY, c.sel);
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.screenshot({ path: 'work/DZ-2c/' + name + '.png', fullPage: true, clip: { x: 0, y, width: w, height: Math.min(c.h, total - y) } });
  await ctx.close();
}
await browser.close();
