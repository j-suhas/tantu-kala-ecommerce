// look tester's own measurement for DZ-2c (independent of work/DZ-2c/measure.mjs).
// Run: TK_UAT_SLOT=4 node work/DZ-2c/tests/look-measure.mjs <playwright-dir> <widths> [shotdir]
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const pw = await import(pathToFileURL(path.join(process.argv[2], 'index.mjs')).href);
const chromium = pw.chromium || pw.default.chromium;
const widths = (process.argv[3] || '320,412').split(',').map(Number);
const shotDir = process.argv[4];
let browser;
try { browser = await chromium.launch(); } catch { browser = await chromium.launch({ channel: 'msedge' }); }
const pages = ['catalog-nav', 'about', 'contact', '404', 'patterns'];
for (const p of pages) for (const w of widths) for (const pass of ['closed', 'open']) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(pathToFileURL(path.resolve('docs/design/mockups/' + p + '.html')).href);
  await page.waitForLoadState('load');
  if (pass === 'open') await page.evaluate(() => document.querySelectorAll('details').forEach((d) => d.setAttribute('open', '')));
  const r = await page.evaluate(() => {
    const de = document.documentElement;
    const o = { scrollW: de.scrollWidth, clientW: de.clientWidth, bodyScrollW: document.body.scrollWidth, pageH: de.scrollHeight, tapSmall: [], tapGap: [], sizes: {}, contrast: [], clipped: [], wide: [] };
    const bgOf = (el) => { let e = el; while (e) { const b = getComputedStyle(e).backgroundColor; if (b && b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') return b; e = e.parentElement; } return 'rgb(250, 243, 231)'; };
    const num = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);
    const taps = [];
    for (const el of document.querySelectorAll('a, button, input, select, summary')) {
      const b = el.getBoundingClientRect(); if (!b.width || !b.height) continue;
      const lbl = (el.textContent || el.getAttribute('aria-label') || el.className).trim().replace(/\s+/g, ' ').slice(0, 30);
      taps.push({ lbl, x: b.left, y: b.top + scrollY, w: b.width, h: b.height });
      if (b.width < 43.5 || b.height < 43.5) o.tapSmall.push(lbl + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
    }
    for (let i = 0; i < taps.length; i++) for (let j = i + 1; j < taps.length; j++) { const a = taps[i], c = taps[j];
      const dx = Math.max(a.x - (c.x + c.w), c.x - (a.x + a.w), 0), dy = Math.max(a.y - (c.y + c.h), c.y - (a.y + a.h), 0);
      const d = Math.hypot(dx, dy); if (d < 8 && !(dx === 0 && dy === 0)) o.tapGap.push(a.lbl + ' | ' + c.lbl + ' gap ' + Math.round(d)); }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n; while ((n = walker.nextNode())) { const t = n.textContent.trim(); if (!t) continue; const el = n.parentElement; const cs = getComputedStyle(el);
      const rr = el.getBoundingClientRect(); if (cs.display === 'none' || (!rr.width && !rr.height)) continue;
      if (el.closest('[data-mockup-only]') && !el.classList.contains('state-label')) { /* still counted */ }
      const fs = parseFloat(cs.fontSize); (o.sizes[fs] ||= []).push(t.slice(0, 40));
      o.contrast.push({ t: t.slice(0, 40), fs, bold: parseInt(cs.fontWeight) >= 700, fg: num(cs.color), bg: num(bgOf(el)), op: cs.opacity, cls: el.className || el.tagName });
      if (el.scrollWidth > el.clientWidth + 1 && cs.overflow !== 'visible') o.clipped.push(el.className + ' ' + t.slice(0, 20)); }
    for (const el of document.querySelectorAll('body *')) { const b = el.getBoundingClientRect(); if (b.right > de.clientWidth + 1 && b.width) o.wide.push((el.className || el.tagName) + ' ' + Math.round(b.right)); }
    o.imgs = [...document.images].map((i) => ({ src: i.getAttribute('src').split('/').pop(), ok: i.naturalWidth > 0 }));
    return o;
  });
  const lum = (c) => { const [r1, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r1 + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p1, q) => q - p1); return (x + 0.05) / (y + 0.05); };
  const fails = []; let minR = 99, minT = '';
  for (const c of r.contrast) { const need = c.fs >= 24 || (c.bold && c.fs >= 18.66) ? 3 : 4.5; const rt = ratio(c.fg, c.bg); if (rt < minR) { minR = rt; minT = c.t + ' ' + c.fs + 'px ' + c.cls; } if (rt < need) fails.push(c.t + ' ' + c.fs + 'px ' + rt.toFixed(2)); }
  const under12 = Object.entries(r.sizes).filter(([k]) => +k < 12).map(([k, v]) => k + ':' + v.length);
  const sizeList = Object.entries(r.sizes).map(([k, v]) => k + 'px x' + v.length).join(', ');
  const longUnder16 = Object.entries(r.sizes).filter(([k]) => +k < 16).flatMap(([k, v]) => v.filter((t) => t.split(/\s+/).length >= 7).map((t) => k + 'px "' + t + '"'));
  const broken = r.imgs.filter((i) => !i.ok).map((i) => i.src);
  console.log(`\n=== ${p} @${w} ${pass} | scrollW ${r.scrollW}/${r.clientW} body ${r.bodyScrollW} H ${r.pageH} | imgs ${r.imgs.length} broken ${broken.length}`);
  console.log(' tapSmall', JSON.stringify(r.tapSmall), '| gap<8', JSON.stringify([...new Set(r.tapGap)].slice(0, 6)), '| wide', JSON.stringify(r.wide.slice(0, 4)), '| clipped', JSON.stringify(r.clipped));
  console.log(' under12', JSON.stringify(under12), '| sizes', sizeList);
  console.log(' contrast fails', JSON.stringify(fails), '| lowest', minR.toFixed(2), minT);
  if (pass === 'open') console.log(' sentences under 16px', JSON.stringify(longUnder16.slice(0, 8)));
  await ctx.close();
}
await browser.close();
