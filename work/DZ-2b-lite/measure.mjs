// Measures the two mockups at 320, 360, 412 and 768 px. Run: node work/DZ-2b-lite/measure.mjs <path-to-playwright-dir>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const pw = await import(pathToFileURL(path.join(process.argv[2], 'index.mjs')).href);
const chromium = pw.chromium || pw.default.chromium;
let browser;
try { browser = await chromium.launch(); } catch { browser = await chromium.launch({ channel: 'msedge' }); }
const pages = ['homepage', 'product-detail'];
const widths = [320, 360, 412, 768];
for (const p of pages) {
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
    const page = await ctx.newPage();
    await page.goto(pathToFileURL(path.resolve('docs/design/mockups/' + p + '.html')).href);
    await page.waitForLoadState('load');
    const r = await page.evaluate(() => {
      const de = document.documentElement;
      const out = { scrollW: de.scrollWidth, clientW: de.clientWidth, smallTap: [], smallText: [], overflowEls: [], imgBroken: [] };
      const open = document.querySelector('details.menu');
      for (const el of document.querySelectorAll('a, button, input, summary')) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const b = el.getBoundingClientRect();
        if (b.width === 0 || b.height === 0) continue;
        if (el.closest('.menu-panel')) continue;
        if (b.width < 43.5 || b.height < 43.5) out.smallTap.push((el.textContent || el.getAttribute('aria-label') || el.className).trim().slice(0, 30) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
      }
      const seen = new Set();
      for (const el of document.querySelectorAll('body *')) {
        if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (fs < 14) { const k = el.className + '|' + fs; if (!seen.has(k)) { seen.add(k); out.smallText.push(el.tagName + '.' + el.className + ' ' + fs + 'px "' + el.textContent.trim().slice(0, 20) + '"'); } }
      }
      for (const el of document.querySelectorAll('body *')) {
        const b = el.getBoundingClientRect();
        if (b.right > de.clientWidth + 0.5 && !el.closest('.gal-strip')) out.overflowEls.push(el.tagName + '.' + el.className + ' right=' + Math.round(b.right));
      }
      for (const im of document.images) if (!im.complete || im.naturalWidth === 0) out.imgBroken.push(im.getAttribute('src'));
      const hb = document.querySelector('.site-header').getBoundingClientRect();
      const logo = document.querySelector('.logo');
      out.logoClipped = logo.scrollWidth > logo.clientWidth;
      out.headerH = Math.round(hb.height);
      const btn = document.querySelector('.hero .btn, form .btn');
      if (btn) out.firstBtnTop = Math.round(btn.getBoundingClientRect().top + scrollY);
      out.pageH = de.scrollHeight;
      return out;
    });
    console.log(p, w, JSON.stringify(r));
    if (w === 360) await page.screenshot({ path: 'work/DZ-2b-lite/' + p + '-360.png', fullPage: true });
    await ctx.close();
  }
}
// 200% text size at 360: emulate by doubling root font-size is not valid for px; use browser zoom via CSS zoom proxy
await browser.close();
