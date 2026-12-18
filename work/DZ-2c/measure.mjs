// Measures the four DZ-2c mockups at 320, 360, 412, 768 and with all text doubled (200% emulation).
// Run from the worktree root: node work/DZ-2c/measure.mjs ../../../node_modules/playwright [shots]
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const pw = await import(pathToFileURL(path.join(process.argv[2], 'index.mjs')).href);
const chromium = pw.chromium || pw.default.chromium;
const shots = process.argv[3] === 'shots';
let browser;
try { browser = await chromium.launch(); } catch { browser = await chromium.launch({ channel: 'msedge' }); }
const pages = ['catalog-nav', 'about', 'contact', '404', 'patterns'];
const widths = [320, 360, 412, 768];

const probe = () => {
  const de = document.documentElement;
  const out = { scrollW: de.scrollWidth, clientW: de.clientWidth, smallTap: [], under12: [], px14: 0, overflowEls: [], imgBroken: [], imgCount: document.images.length };
  for (const el of document.querySelectorAll('a, button, input, select, summary')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (el.closest('.menu-panel') || el.closest('.phone, .frame, .spec')) continue;
    const b = el.getBoundingClientRect();
    if (b.width === 0 || b.height === 0) continue;
    if (b.width < 43.5 || b.height < 43.5) out.smallTap.push((el.textContent || el.getAttribute('aria-label') || el.className).trim().slice(0, 28) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
  }
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.spec')) continue;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < 12) out.under12.push(el.tagName + ' ' + fs);
    if (fs < 16) out.px14++;
  }
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.spec')) continue;
    const b = el.getBoundingClientRect();
    if (b.right > de.clientWidth + 0.5) out.overflowEls.push(el.tagName + '.' + el.className + ' right=' + Math.round(b.right));
  }
  for (const im of document.images) if (!im.complete || im.naturalWidth === 0) out.imgBroken.push(im.getAttribute('src'));
  const logo = document.querySelector('.site-header .logo');
  const act = document.querySelector('.site-header .hdr-actions');
  if (logo && act) {
    const a = logo.getBoundingClientRect(), b = act.getBoundingClientRect();
    out.headerH = Math.round(document.querySelector('.site-header').getBoundingClientRect().height);
    out.logoCut = logo.scrollWidth > logo.clientWidth + 1;
    out.logoOverlapsButtons = !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);
    out.logoLines = Math.round(a.height / parseFloat(getComputedStyle(logo).fontSize) / 1.1);
    out.actionsOffRight = b.right > de.clientWidth + 0.5;
  }
  const crumbs = [...document.querySelectorAll('.crumbs li')];
  out.crumbStartsWithSlash = false;
  if (crumbs.length > 1) {
    // a separator is an ::after on the item before; "alone" would mean an item with only the slash on its own line. Items are nowrap flex boxes, so check each non-last item height equals the link height.
    out.crumbRows = new Set(crumbs.map((li) => Math.round(li.getBoundingClientRect().top))).size;
  }
  return out;
};

for (const p of pages) {
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
    const page = await ctx.newPage();
    await page.goto(pathToFileURL(path.resolve('docs/design/mockups/' + p + '.html')).href);
    await page.evaluate(() => document.querySelectorAll('img[loading=lazy]').forEach((i) => (i.loading = 'eager')));
    await page.waitForLoadState('load');
    await page.waitForTimeout(400);
    const r = await page.evaluate(probe);
    console.log(p, w, JSON.stringify({ ...r, smallTap: r.smallTap.slice(0, 6), overflowEls: r.overflowEls.slice(0, 4) }));
    if (shots && w === 360) await page.screenshot({ path: 'work/DZ-2c/' + p + '-360.png', fullPage: true });
    if (shots && w === 768) await page.screenshot({ path: 'work/DZ-2c/' + p + '-768.png', fullPage: true });
    await ctx.close();
  }
  // 200% text: double every element's computed font-size, at 320 and 360
  for (const w of [320, 360]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
    const page = await ctx.newPage();
    await page.goto(pathToFileURL(path.resolve('docs/design/mockups/' + p + '.html')).href);
    await page.evaluate(() => {
      document.querySelectorAll('img[loading=lazy]').forEach((i) => (i.loading = 'eager'));
      const els = [...document.querySelectorAll('body, body *')];
      const sizes = els.map((e) => parseFloat(getComputedStyle(e).fontSize));
      els.forEach((e, i) => (e.style.fontSize = sizes[i] * 2 + 'px'));
    });
    await page.waitForTimeout(300);
    const r = await page.evaluate(probe);
    console.log(p, w + ' @200%', JSON.stringify({ scrollW: r.scrollW, clientW: r.clientW, headerH: r.headerH, logoCut: r.logoCut, logoOverlapsButtons: r.logoOverlapsButtons, logoLines: r.logoLines, actionsOffRight: r.actionsOffRight, overflowEls: r.overflowEls.slice(0, 4) }));
    if (shots && w === 360) await page.screenshot({ path: 'work/DZ-2c/' + p + '-360-200pct-top.png', clip: { x: 0, y: 0, width: 360, height: 600 } });
    await ctx.close();
  }
}
await browser.close();
