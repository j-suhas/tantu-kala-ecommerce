// Screenshots + eager image check. Run: node work/DZ-2c/tests/look-shots.mjs <playwright-dir> <outdir>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const pw = await import(pathToFileURL(path.join(process.argv[2], 'index.mjs')).href);
const chromium = pw.chromium || pw.default.chromium;
const out = process.argv[3];
let browser;
try { browser = await chromium.launch(); } catch { browser = await chromium.launch({ channel: 'msedge' }); }
for (const w of [320, 360, 412, 768]) for (const p of ['catalog-nav', 'about', 'contact', '404']) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(pathToFileURL(path.resolve('docs/design/mockups/' + p + '.html')).href);
  await page.evaluate(() => document.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; }));
  await page.waitForTimeout(600);
  const imgs = await page.evaluate(async () => {
    await Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })));
    return { n: document.images.length, broken: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src.split('/').pop()) };
  });
  console.log(p, w, 'images', imgs.n, 'broken', imgs.broken.length, JSON.stringify(imgs.broken));
  if (w === 360 || w === 768) {
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    const slice = w === 360 ? 1500 : 2000;
    // cap shop page to top + states
    const marks = await page.evaluate(() => { const s = document.querySelector('.state-label'); return s ? Math.round(s.getBoundingClientRect().top + scrollY) : null; });
    const parts = [];
    if (p === 'catalog-nav') { parts.push([0, slice]); parts.push([marks - 40, h - (marks - 40)]); }
    else for (let y = 0; y < h; y += slice) parts.push([y, Math.min(slice, h - y)]);
    let k = 0;
    for (const [y, hh] of parts) { await page.screenshot({ path: `${out}/${p}-${w}-${k++}.png`, fullPage: true, clip: { x: 0, y, width: w, height: hh } }); }
    if (p === 'catalog-nav') {
      await page.evaluate(() => document.querySelector('details.filters').setAttribute('open', ''));
      await page.screenshot({ path: `${out}/${p}-${w}-openfilter.png`, fullPage: true, clip: { x: 0, y: 0, width: w, height: w === 360 ? 1500 : 1200 } });
    }
    console.log(p, w, 'height', h, 'shots', k);
  }
  await ctx.close();
}
await browser.close();
