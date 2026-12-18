// Scroll-then-shoot check of lower shop rows (lazy images) and the 360 sold-out card. Run: node look-mid.mjs <pw-dir> <outdir>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const pw = await import(pathToFileURL(path.join(process.argv[2], 'index.mjs')).href);
const chromium = pw.chromium || pw.default.chromium;
const out = process.argv[3];
let browser;
try { browser = await chromium.launch(); } catch { browser = await chromium.launch({ channel: 'msedge' }); }
for (const w of [360, 768]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(pathToFileURL(path.resolve('docs/design/mockups/catalog-nav.html')).href);
  const y = await page.evaluate(() => { const c = document.querySelector('.card.out'); return Math.round(c.getBoundingClientRect().top + scrollY) - 350; });
  await page.evaluate((yy) => window.scrollTo(0, yy), y);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/shop-soldout-${w}.png` });
  console.log(w, 'scrolled to', y);
  await ctx.close();
}
await browser.close();
