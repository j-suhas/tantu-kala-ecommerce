// Measure each page: overflow, fonts, tap targets, small text, contrast of every text run, focus rings.
// Run: node work/R1-pages/tests/measure.mjs <width> [pageKey...]
import { chromium } from '@playwright/test';
const BASE = 'http://127.0.0.1:4381';
const PAGES = {
  home: '/', shop: '/shop/', jewellery: '/shop/jewellery/', diwali: '/occasions/diwali/',
  product: '/products/crescent-evil-eye-rakhi-navy/', soldout: '/products/pastel-flower-rakhi-blue/',
  combo: '/products/vitthal-rakhumai-rakhi-set/', about: '/about/', contact: '/contact/', notfound: '/no-such-page/',
  shipping: '/shipping-returns/', cart: '/cart/', rakhis: '/shop/rakhis/', combos: '/shop/gifts-combos/', rb: '/occasions/raksha-bandhan/',
};
const w = Number(process.argv[2] || 360);
const keys = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(PAGES);
const browser = await chromium.launch();

function inPage() {
  const parse = (s) => {
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  function bgOf(el) {
    // returns {color, unknown}
    const chain = [];
    for (let e = el; e; e = e.parentElement) chain.push(e);
    let base = { r: 255, g: 255, b: 255, a: 1 };
    let unknown = false;
    for (let i = chain.length - 1; i >= 0; i--) {
      const cs = getComputedStyle(chain[i]);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') unknown = true;
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) base = over(c, base);
    }
    return { base, unknown };
  }
  const visible = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const sel = (el) => { let s = el.tagName.toLowerCase(); if (el.id) s += '#' + el.id; if (el.className && typeof el.className === 'string') s += '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.'); return s; };
  const out = { contrast: [], small: [], taps: [], widths: [], fonts: {} };
  const doc = document.documentElement;
  out.scrollW = doc.scrollWidth; out.clientW = doc.clientWidth;
  // text runs
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  let n;
  while ((n = walker.nextNode())) {
    const t = n.textContent.trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)) continue;
    if (!visible(el)) continue;
    const key = el;
    if (seen.has(key)) continue; seen.add(key);
    const cs = getComputedStyle(el);
    let fg = parse(cs.color);
    // opacity of ancestors
    let op = 1; for (let e = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
    const { base, unknown } = bgOf(el);
    if (!fg) { out.contrast.push({ sel: sel(el), text: t.slice(0, 30), unparsed: cs.color }); continue; }
    fg = { ...fg, a: fg.a * op };
    const fgc = over(fg, base);
    const r = ratio(fgc, base);
    const px = parseFloat(cs.fontSize); const bold = parseInt(cs.fontWeight) >= 700;
    const large = px >= 24 || (px >= 18.66 && bold);
    out.contrast.push({ sel: sel(el), text: t.slice(0, 32), ratio: Math.round(r * 100) / 100, px, bold, large, need: large ? 3 : 4.5, unknownBg: unknown, fg: cs.color, bg: `rgb(${Math.round(base.r)},${Math.round(base.g)},${Math.round(base.b)})`, deco: cs.textDecorationLine });
    if (px < 12) out.small.push({ sel: sel(el), px, text: t.slice(0, 30) });
  }
  // taps
  document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary,[tabindex]').forEach((el) => {
    if (!visible(el)) return;
    const r = el.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5) out.taps.push({ sel: sel(el), w: Math.round(r.width), h: Math.round(r.height), text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 28), inline: getComputedStyle(el).display === 'inline' });
  });
  // wide elements
  document.querySelectorAll('body *').forEach((el) => { if (!visible(el)) return; const r = el.getBoundingClientRect(); if (r.right > doc.clientWidth + 1 || r.left < -1) out.widths.push({ sel: sel(el), l: Math.round(r.left), r: Math.round(r.right) }); });
  // fonts
  const fam = (el) => el && getComputedStyle(el).fontFamily;
  out.fonts = { h1: fam(document.querySelector('h1')), body: fam(document.body), p: fam(document.querySelector('main p')) };
  out.fontsLoaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight + ' ' + f.style);
  out.fontsAll = [...document.fonts].map((f) => f.family + ':' + f.status);
  out.h1count = document.querySelectorAll('main h1, h1').length;
  return out;
}

for (const k of keys) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
  const page = await ctx.newPage();
  const resp = await page.goto(BASE + PAGES[k], { waitUntil: 'networkidle' });
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.waitForTimeout(400);
  const r = await page.evaluate(inPage);
  const fails = r.contrast.filter((c) => c.ratio !== undefined && c.ratio < c.need);
  const low = r.contrast.filter((c) => c.ratio !== undefined).sort((a, b) => a.ratio - b.ratio).slice(0, 4);
  console.log(`\n== ${k} ${w} status ${resp.status()} scroll ${r.scrollW}/${r.clientW} h1 ${r.h1count}`);
  console.log(' fonts', JSON.stringify(r.fonts), 'loaded', JSON.stringify(r.fontsLoaded), 'all', JSON.stringify(r.fontsAll));
  console.log(' contrast fails', fails.length, JSON.stringify(fails.map((f) => [f.sel, f.text, f.ratio, f.px, f.bg, f.fg])));
  console.log(' lowest', JSON.stringify(low.map((f) => [f.sel, f.text, f.ratio, f.px, f.unknownBg ? 'IMGBG' : ''])));
  console.log(' unknownBg runs', r.contrast.filter((c) => c.unknownBg).map((c) => c.sel + ':' + c.text).join(' | '));
  console.log(' small text', JSON.stringify(r.small));
  console.log(' taps<44', JSON.stringify(r.taps));
  console.log(' wide', JSON.stringify(r.widths.slice(0, 6)));
  await ctx.close();
}
await browser.close();
