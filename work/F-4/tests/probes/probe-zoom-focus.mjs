// Probe 2+5 (tk-test-device, F-4): text scale (CSS zoom 2, root font 150 % / 200 %), cart badge visible with a
// count, focus ring contrast on header / menu / footer links, skip link and title under the header.
// Run: node probe-zoom-focus.mjs [baseUrl]
import { chromium } from '../../../../node_modules/@playwright/test/index.mjs';
const base = process.argv[2] || 'http://127.0.0.1:4379';
const pages = ['/', '/products/pastel-rainbow-rakhi/', '/about/', '/cart/', '/contact/', '/shipping-returns/', '/no-such-page/'];
const browser = await chromium.launch();
const out = { scale: [], focus: [], skip: [] };
const cartItem = [{ slug: 'pastel-rainbow-rakhi', name: 'Pastel Rainbow Rakhi', price: 80, qty: 12 }]; // 2-digit count

const measure = () => {
  const r = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
  const hdr = document.querySelector('header');
  const logo = hdr.querySelector('.logo'), sum = hdr.querySelector('summary'), cart = hdr.querySelector('#cart-link'), badge = hdr.querySelector('#cart-count');
  const L = r(logo), S = r(sum), C = r(cart), B = badge && !badge.hidden ? r(badge) : null;
  const ov = (a, b) => a && b && a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
  const rows = new Set([L.t, S.t, C.t].map((v) => Math.round(v))).size;
  return {
    hdrH: +r(hdr).h.toFixed(1), docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    logoCut: logo.scrollWidth > logo.clientWidth + 1, logoWrapped: L.h > parseFloat(getComputedStyle(logo).fontSize) * 1.6,
    overlap: [ov(L, S) && 'logo/menu', ov(L, C) && 'logo/cart', ov(S, C) && 'menu/cart'].filter(Boolean),
    badge: B ? { text: badge.textContent, inView: B.r <= innerWidth && B.l >= 0 && B.t >= 0, w: +B.w.toFixed(1), clippedByHeader: B.t < r(hdr).t } : 'hidden',
    cartInView: C.r <= innerWidth, rows, headerBottom: +r(hdr).b.toFixed(1),
  };
};

for (const mode of ['zoom2', 'font150', 'font200']) {
  for (const w of [320, 360, 412]) {
    // zoom 2 means a layout width of w/2 CSS px, which is what a 200 % browser zoom gives
    const vw = mode === 'zoom2' ? Math.round(w / 2) : w;
    const ctx = await browser.newContext({ viewport: { width: vw, height: 800 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript((c) => { localStorage.setItem('tk_cart_v1', JSON.stringify(c)); }, cartItem);
    const page = await ctx.newPage();
    for (const url of pages) {
      await page.goto(base + url);
      if (mode === 'font150') await page.addStyleTag({ content: 'html{font-size:150% !important}' });
      if (mode === 'font200') await page.addStyleTag({ content: 'html{font-size:200% !important}' });
      const m = await page.evaluate(measure);
      const open = await (async () => { await page.locator('summary').first().click(); return page.evaluate(() => { const d = document.querySelector('details.menu'); const p = d.querySelector('.menu-panel'); const r = p.getBoundingClientRect(); return { panelInView: r.left >= -0.5 && r.right <= innerWidth + 0.5, panelH: +r.height.toFixed(1), panelBottomVsViewport: +(innerHeight - r.bottom).toFixed(1), docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }; }); })();
      out.scale.push({ mode, layoutW: vw, forWidth: w, url, ...m, menuOpen: open });
    }
    await ctx.close();
  }
}

// Focus ring contrast: Tab through whole page at 360, menu open, report every header/menu/footer stop
const helpers = () => {
  window.__h = {
    parse(s) { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; },
    over(f, b) { return { r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 }; },
    lum(c) { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); },
    ratio(a, b) { const x = this.lum(a), y = this.lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); },
    bgOf(el) { const st = []; for (let e = el; e; e = e.parentElement) { const c = this.parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { st.push(c); if (c.a === 1) break; } } let bg = { r: 255, g: 255, b: 255, a: 1 }; for (const c of st.reverse()) bg = this.over(c, bg); return bg; },
  };
};
for (const w of [360, 1366]) {
  for (const url of ['/about/', '/']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
    await ctx.addInitScript(helpers);
    const page = await ctx.newPage();
    await page.goto(base + url);
    // open the menu first so its links are in the Tab order: Tab x3 to summary, Enter
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
    await page.goto(base + url); // reset
    const stops = [];
    for (let i = 0; i < 90; i++) {
      await page.keyboard.press('Tab');
      if (i === 2) await page.keyboard.press('Enter'); // open menu at summary
      const s = await page.evaluate(() => {
        const a = document.activeElement; if (!a || a === document.body) return { body: true };
        const H = window.__h; const cs = getComputedStyle(a); const r = a.getBoundingClientRect();
        let probe = null;
        const off = parseFloat(cs.outlineOffset) + parseFloat(cs.outlineWidth) / 2 || 3;
        const pts = [[r.left - off, r.top + r.height / 2], [r.right + off, r.top + r.height / 2], [r.left + r.width / 2, r.top - off], [r.left + r.width / 2, r.bottom + off]];
        const crs = [];
        for (const [x, y] of pts) { if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue; const e = document.elementFromPoint(x, y); if (e && e !== a && !a.contains(e)) { const bg = H.bgOf(e); const ring = H.parse(cs.outlineColor); crs.push(+H.ratio(H.over(ring, bg), bg).toFixed(2)); } }
        const ring = H.parse(cs.outlineColor);
        const own = H.bgOf(a);
        const area = a.closest('footer') ? 'footer' : a.closest('header') ? (a.closest('.menu-panel') ? 'menu' : 'header') : a.closest('main') ? 'main' : a.className.includes('skip') ? 'skip' : 'other';
        return { area, text: (a.textContent || a.getAttribute('aria-label') || '').trim().slice(0, 24), style: cs.outlineStyle, w: parseFloat(cs.outlineWidth), color: cs.outlineColor, minCr: crs.length ? Math.min(...crs) : null, ringVsOwnBg: +H.ratio(H.over(ring, own), own).toFixed(2), crs };
      });
      stops.push(s);
      if (s.body) break;
    }
    const chrome = stops.filter((s) => ['header', 'menu', 'footer', 'skip'].includes(s.area));
    out.focus.push({ w, url, totalStops: stops.length, chromeStops: chrome.length, areas: [...new Set(chrome.map((s) => s.area))], weak: chrome.filter((s) => s.style === 'none' || s.w < 2 || (s.minCr !== null && s.minCr < 3)).map((s) => `${s.area} "${s.text}" ${s.style} ${s.w}px ${s.color} outside-bg ${s.minCr}:1 vs-own-bg ${s.ringVsOwnBg}`), sample: chrome.slice(0, 3).concat(chrome.slice(-3)).map((s) => `${s.area} "${s.text}" ${s.minCr}`) });
    await ctx.close();
  }
}

// Skip link + title not under the 64 px header, every page, 360 and 1366
for (const w of [360, 1366]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
  const page = await ctx.newPage();
  for (const url of pages) {
    await page.goto(base + url);
    await page.keyboard.press('Tab');
    const skip = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return { cls: a.className, text: a.textContent.trim(), top: r.top, onScreen: r.bottom > 0 && r.top >= 0 }; });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    const pos = await page.evaluate(() => { const h = document.querySelector('main h1, main h2'); const hd = document.querySelector('header'); return { hash: location.hash, h: h ? h.textContent.trim().slice(0, 24) : null, headingTop: h ? +h.getBoundingClientRect().top.toFixed(1) : null, headerBottom: +hd.getBoundingClientRect().bottom.toFixed(1), hdrPos: getComputedStyle(hd).position, scrollY }; });
    out.skip.push({ w, url, skip, ...pos, ok: pos.headingTop === null || pos.headingTop >= pos.headerBottom });
  }
  await ctx.close();
}
const badScale = out.scale.filter((s) => s.docOverflow > 0 || s.logoCut || s.logoWrapped || s.overlap.length || !s.cartInView || s.menuOpen.docOverflow > 0 || !s.menuOpen.panelInView || (s.badge !== 'hidden' && (!s.badge.inView || s.badge.clippedByHeader)));
console.log(JSON.stringify({ scaleRuns: out.scale.length, scaleBad: badScale.map((s) => ({ mode: s.mode, forWidth: s.forWidth, url: s.url, hdrH: s.hdrH, docOverflow: s.docOverflow, logoCut: s.logoCut, logoWrapped: s.logoWrapped, overlap: s.overlap, cartInView: s.cartInView, rows: s.rows, badge: s.badge, menu: s.menuOpen })), scaleSample: out.scale.filter((s) => s.url === '/about/').map((s) => `${s.mode} ${s.forWidth}: hdrH ${s.hdrH} rows ${s.rows} badge ${JSON.stringify(s.badge)}`), focus: out.focus, skip: out.skip.map((s) => `${s.w} ${s.url} skip="${s.skip.text}" onScreen=${s.skip.onScreen} hash=${s.hash} h1top=${s.headingTop} hdrBottom=${s.headerBottom} ok=${s.ok}`) }, null, 1));
await browser.close();
