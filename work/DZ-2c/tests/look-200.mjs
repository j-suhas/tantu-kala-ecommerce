// 200% text emulation (every element font-size x2, as in DZ-2b-lite look-extra). Run: node look-200.mjs <pw-dir> <outdir>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const pw = await import(pathToFileURL(path.join(process.argv[2], 'index.mjs')).href);
const chromium = pw.chromium || pw.default.chromium;
let browser;
try { browser = await chromium.launch(); } catch { browser = await chromium.launch({ channel: 'msedge' }); }
for (const w of [320, 360]) for (const p of ['catalog-nav', 'about', 'contact', '404']) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(pathToFileURL(path.resolve('docs/design/mockups/' + p + '.html')).href);
  const r = await page.evaluate(() => {
    const els = [...document.querySelectorAll('body *')];
    const sizes = els.map((e) => parseFloat(getComputedStyle(e).fontSize));
    els.forEach((e, i) => { e.style.fontSize = sizes[i] * 2 + 'px'; });
    const de = document.documentElement;
    const logo = document.querySelector('.logo'); const lb = logo.getBoundingClientRect();
    const act = document.querySelector('.hdr-actions').getBoundingClientRect();
    const overlap = !(lb.right <= act.left + 0.5 || act.right <= lb.left + 0.5 || lb.bottom <= act.top + 0.5 || act.bottom <= lb.top + 0.5);
    const hdr = document.querySelector('.site-header').getBoundingClientRect();
    // breadcrumb lone slash: a li (not last) whose top is below the previous li's top and that is the only thing on its row
    const lis = [...document.querySelectorAll('.crumbs li')].map((l) => Math.round(l.getBoundingClientRect().top));
    const over = els.filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.right > de.clientWidth + 1 && !e.closest('.menu-panel'); }).map((e) => (e.className || e.tagName)).slice(0, 4);
    return { scrollW: de.scrollWidth, clientW: de.clientWidth, logoClipped: logo.scrollWidth > logo.clientWidth + 1, overlap, hdrH: Math.round(hdr.height), crumbRows: [...new Set(lis)].length, over };
  });
  console.log(p, w, JSON.stringify(r));
  if (p === 'catalog-nav') await page.screenshot({ path: `${process.argv[3]}/shop-${w}-200.png`, clip: { x: 0, y: 0, width: w, height: 700 } });
  await ctx.close();
}
await browser.close();
