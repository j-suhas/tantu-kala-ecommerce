// F-4 look pass (tk-test-look). Run: TK_UAT_SLOT=6 node work/F-4/tests/look-shots.mjs
// Needs `astro preview --port 4391` serving dist. Writes shots to work/F-4/tests/shots and prints metrics JSON.
import { chromium } from 'playwright';
import fs from 'node:fs';
import crypto from 'node:crypto';

const BASE = 'http://localhost:4391';
const OUT = 'work/F-4/tests/shots';
fs.mkdirSync(OUT, { recursive: true });
const PAGES = [
  ['home', '/'],
  ['product', '/products/moti-bracelet-rakhi-terracotta/'],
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

const measure = () => {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = (el) => {
    const chain = [];
    for (let e = el; e; e = e.parentElement) chain.push(e);
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    for (const e of chain.reverse()) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0) bg = over(c, bg); }
    return bg;
  };
  const rows = [];
  const scope = document.querySelectorAll('header.site-header, header.site-header *, footer.site-footer, footer.site-footer *');
  for (const el of scope) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
    if (!own) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const bg = bgOf(el);
    const fg0 = parse(cs.color);
    const fg = over({ ...fg0, a: fg0.a * parseFloat(cs.opacity) }, bg);
    const L1 = lum(fg), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    rows.push({ text: own.slice(0, 30), tag: el.tagName.toLowerCase() + '.' + (el.className || ''), size: parseFloat(cs.fontSize), weight: cs.fontWeight, fam: cs.fontFamily.split(',')[0], ratio: +ratio.toFixed(2), fg: cs.color, bg: `rgb(${bg.r | 0},${bg.g | 0},${bg.b | 0})` });
  }
  const targets = [];
  for (const el of document.querySelectorAll('header.site-header a, header.site-header summary, footer.site-footer a')) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height) targets.push({ t: (el.textContent.trim() || el.getAttribute('aria-label') || '').slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) });
  }
  const hdr = document.querySelector('header.site-header').getBoundingClientRect();
  const ftr = document.querySelector('footer.site-footer');
  return {
    rows, targets, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    hdr: { h: Math.round(hdr.height), top: Math.round(hdr.top) },
    nHeaders: document.querySelectorAll('header.site-header').length, nFooters: document.querySelectorAll('footer.site-footer').length,
    footerText: ftr.innerText.replace(/\s+/g, ' '),
    footerLinks: [...ftr.querySelectorAll('a')].map((a) => a.textContent.trim() + ' -> ' + a.getAttribute('href')),
    footerBg: getComputedStyle(ftr).backgroundColor, footerBorder: getComputedStyle(ftr).borderTop,
    logoFont: getComputedStyle(document.querySelector('.logo')).font,
    fontsLoaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight).join('; '),
  };
};

const browser = await chromium.launch();
const results = {};
const hashes = {};
const bag = [{ slug: 'moti-bracelet-rakhi-terracotta', name: 'Moti Crochet Bracelet Rakhi - Terracotta', price: 126, qty: 2, image: 'x' }];
for (const [vn, vp] of VPS) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: vn !== '1366', hasTouch: vn !== '1366' });
  await ctx.addInitScript((b) => localStorage.setItem('tk_cart_v1', JSON.stringify(b)), bag);
  for (const [pn, url] of PAGES) {
    if (vn === '1366' && !['home', 'product'].includes(pn)) continue;
    const page = await ctx.newPage();
    await page.goto(BASE + url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const closed = await page.evaluate(measure);
    const h = await page.evaluate(() => {
      const n = (el) => el.outerHTML.replace(/ aria-current="page"/g, '').replace(/ astro-[a-z0-9]+/g, '').replace(/aria-label="Cart, \d+ items?"/, 'aria-label="Cart"').replace(/(id="cart-count"[^>]*>)\d+/, '$1N').replace(/ hidden=""/g, '').replace(/ hidden/g, '');
      return { header: n(document.querySelector('header.site-header')), footer: n(document.querySelector('footer.site-footer')) };
    });
    hashes[`${pn}@${vn}`] = { header: crypto.createHash('md5').update(h.header).digest('hex').slice(0, 8), footer: crypto.createHash('md5').update(h.footer).digest('hex').slice(0, 8) };
    await page.screenshot({ path: `${OUT}/${pn}-${vn}-closed.png`, fullPage: pn === 'home' || pn === '404' || pn === 'about' });
    await page.locator('details.menu > summary').click();
    const open = await page.evaluate(measure);
    await page.screenshot({ path: `${OUT}/${pn}-${vn}-open.png` });
    const panel = await page.evaluate(() => { const r = document.querySelector('.menu-panel').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vh: innerHeight }; });
    results[`${pn}@${vn}`] = { closed: { ...closed, rows: undefined, targets: undefined, lowRows: closed.rows.filter((r) => r.ratio < 4.5), minRatio: Math.min(...closed.rows.map((r) => r.ratio)), nRows: closed.rows.length, minTarget: Math.min(...closed.targets.map((t) => t.h)) }, openRows: open.rows.filter((r) => r.ratio < 4.5), openMin: Math.min(...open.rows.map((r) => r.ratio)), openRowsAll: pn === 'home' ? open.rows : undefined, panel, overflowOpen: open.overflow };
    await page.close();
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync('work/F-4/tests/look-metrics.json', JSON.stringify({ results, hashes }, null, 1));
console.log(JSON.stringify({ hashes }, null, 1));
for (const [k, v] of Object.entries(results)) console.log(k, 'hdr', JSON.stringify(v.closed.hdr), 'ovf', v.closed.overflow, v.overflowOpen, 'n', v.closed.nHeaders, v.closed.nFooters, 'minRatio', v.closed.minRatio, 'openMin', v.openMin, 'minTarget', v.closed.minTarget, 'panel', JSON.stringify(v.panel));
const home = results['home@360'];
console.log('FOOTER', home.closed.footerText, '|', home.closed.footerLinks.join(' ; '), '|', home.closed.footerBg, home.closed.footerBorder);
console.log('LOGO', home.closed.logoFont, '|', home.closed.fontsLoaded);
console.log('LOW closed 360', JSON.stringify(home.closed.lowRows));
console.log('ROWS home open', JSON.stringify(home.openRowsAll.map((r) => [r.text, r.size, r.weight, r.fam, r.ratio])));
