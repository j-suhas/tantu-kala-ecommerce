// F-3 look audit (tk-test-look). Run: TK_UAT_SLOT=6 node work/F-3/tests/look-audit.mjs <outDir>
// Needs `astro preview --port 4381` serving dist. Screenshots go to <outDir>; metrics print as JSON.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://localhost:4381';
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const PRODUCT = '/products/moti-bracelet-rakhi-terracotta/';
const PAGES = [
  ['home', '/'],
  ['product', PRODUCT],
  ['cart', '/cart/'],
  ['about', '/about/'],
  ['contact', '/contact/'],
  ['shipping', '/shipping-returns/'],
  ['404', '/404.html'],
];
const VPS = [
  ['360', { width: 360, height: 800 }],
  ['412', { width: 412, height: 915 }],
  ['1366', { width: 1366, height: 768 }],
];
const bag = [{ slug: 'moti-bracelet-rakhi-terracotta', name: 'Moti Crochet Bracelet Rakhi - Terracotta', price: 126, qty: 2, image: 'x' }];

const browser = await chromium.launch();
const results = {};
for (const [vn, vp] of VPS) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: vn !== '1366', hasTouch: vn !== '1366' });
  await ctx.addInitScript((b) => localStorage.setItem('tk_cart_v1', JSON.stringify(b)), bag);
  for (const [pn, url] of PAGES) {
    if (vn === '1366' && !['home', 'product', 'cart'].includes(pn)) continue;
    const page = await ctx.newPage();
    const reqs = [];
    page.on('request', (r) => reqs.push(r.url()));
    await page.goto(BASE + url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => {
      const faces = [...document.fonts].map((f) => `${f.family}|${f.unicodeRange.slice(0, 12)}|${f.status}`);
      const cs = (sel) => { const e = document.querySelector(sel); if (!e) return null; const s = getComputedStyle(e); return { ff: s.fontFamily.split(',')[0], fs: s.fontSize, lh: s.lineHeight, fw: s.fontWeight, color: s.color, bg: s.backgroundColor }; };
      // contrast scan
      const parse = (c) => c.match(/[\d.]+/g).map(Number);
      const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const bgOf = (el) => { let layers = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > 0) { layers.push(c); if ((c[3] ?? 1) >= 1) break; } } let base = [250, 243, 231]; if (layers.length && (layers.at(-1)[3] ?? 1) >= 1) base = layers.pop().slice(0, 3); for (const l of layers.reverse()) { const a = l[3] ?? 1; base = base.map((v, i) => v * (1 - a) + l[i] * a); } return base; };
      const bad = [];
      const seen = new Set();
      document.querySelectorAll('body *').forEach((el) => {
        const direct = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (!direct) return;
        const s = getComputedStyle(el);
        if (s.visibility === 'hidden' || s.display === 'none' || el.getBoundingClientRect().width === 0) return;
        const fg = parse(s.color); const a = fg[3] ?? 1;
        const bg = bgOf(el);
        const fgc = fg.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a));
        const L1 = lum(fgc), L2 = lum(bg);
        const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        const px = parseFloat(s.fontSize); const bold = parseInt(s.fontWeight) >= 700;
        const large = px >= 24 || (px >= 18.66 && bold);
        const need = large ? 3 : 4.5;
        const key = el.tagName + el.className + ratio.toFixed(2);
        if (ratio < need && !seen.has(key)) { seen.add(key); bad.push({ tag: el.tagName, cls: String(el.className).slice(0, 60), text: el.textContent.trim().slice(0, 30), ratio: +ratio.toFixed(2), px, fg: s.color, bg: `rgb(${bg.map(Math.round)})` }); }
      });
      const small = [...document.querySelectorAll('body *')].filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 12).map((e) => e.textContent.trim().slice(0, 25));
      const tap = [...document.querySelectorAll('a,button,summary,input,select,textarea')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 44 || r.width < 44) && getComputedStyle(e).visibility !== 'hidden' && e.type !== 'hidden'; }).map((e) => `${e.tagName}.${String(e.className).slice(0, 25)}:${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}:${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 20)}`);
      return {
        fontsStatus: document.fonts.status, faces,
        scrollW: document.documentElement.scrollWidth, innerW: innerWidth,
        body: cs('body'), h1: cs('h1'), h2: cs('h2'), h3: cs('h3'), p: cs('main p'), a: cs('main a'), btn: cs('.btn-primary') , accent: cs('.btn-accent'),
        bad, small, tap: tap.slice(0, 25), tapCount: tap.length,
        mainLen: (document.querySelector('main p')?.textContent || '').length,
      };
    });
    // rendered platform fonts via CDP
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument');
    const plat = {};
    for (const sel of ['h1', 'body', 'main p', '.btn-primary']) {
      try {
        const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
        if (!nodeId) continue;
        const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
        plat[sel] = fonts.map((f) => `${f.familyName}(${f.isCustomFont ? 'custom' : 'system'}) x${f.glyphCount}`);
      } catch (e) { plat[sel] = 'err ' + e.message.slice(0, 40); }
    }
    m.platform = plat;
    m.fontReqs = reqs.filter((u) => /fonts|\.woff/.test(u)).map((u) => u.replace(BASE, ''));
    m.external = reqs.filter((u) => !u.startsWith(BASE) && !u.startsWith('data:'));
    results[`${pn}@${vn}`] = m;
    await page.screenshot({ path: path.join(out, `${pn}-${vn}.png`), fullPage: true });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(out, 'metrics.json'), JSON.stringify(results, null, 1));
console.log('done', Object.keys(results).length);
