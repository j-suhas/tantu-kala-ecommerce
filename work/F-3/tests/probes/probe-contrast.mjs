// Probe 4 (tk-test-device, F-3): real contrast of every visible text node (alpha composited on the real
// ancestor backgrounds), grouped by Tailwind colour class. WCAG AA: 4.5:1 small, 3:1 large (>=24px, or >=18.66px bold).
// Run: node probe-contrast.mjs [baseUrl]
import { chromium, devices } from '../../../../node_modules/@playwright/test/index.mjs';
const base = process.argv[2] || 'http://127.0.0.1:4375';
const pages = ['/', '/products/pastel-rainbow-rakhi/', '/cart/', '/contact/', '/about/', '/shipping-returns/', '/no-such-page/'];
const browser = await chromium.launch();
const all = {};
for (const url of pages) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  if (url === '/cart/') {
    await page.goto(base + '/products/pastel-rainbow-rakhi/');
    await page.locator('.add-to-cart').first().click();
  }
  await page.goto(base + url);
  await page.waitForTimeout(800);
  const rows = await page.evaluate(() => {
    const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
    const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const bgOf = (el) => { const stack = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a === 1) break; } } let bg = { r: 255, g: 255, b: 255, a: 1 }; for (const c of stack.reverse()) bg = over(c, bg); return bg; };
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (w.nextNode()) {
      const n = w.currentNode; const t = n.textContent.trim(); const el = n.parentElement;
      if (!t || !el || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)) continue;
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const r = el.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
      const cs = getComputedStyle(el);
      let fg = parse(cs.color); if (!fg) continue;
      const bg = bgOf(el); fg = over(fg, bg);
      const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight) >= 700;
      const large = size >= 24 || (size >= 18.66 && bold);
      const cr = ratio(fg, bg);
      const cls = [...el.classList].filter((c) => /^(text|bg)-/.test(c)).join(' ');
      const key = cls + '|' + t.slice(0, 30);
      if (seen.has(key)) continue; seen.add(key);
      out.push({ text: t.slice(0, 40), cls, size, bold, large, cr: +cr.toFixed(2), fg: `${Math.round(fg.r)},${Math.round(fg.g)},${Math.round(fg.b)}`, bg: `${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)}`, tag: el.tagName.toLowerCase() });
    }
    return out;
  });
  for (const r of rows) {
    const need = r.large ? 3 : 4.5;
    if (r.cr < need) (all[url] ||= []).push(r);
  }
  await ctx.close();
}
await browser.close();
let n = 0;
for (const [u, rows] of Object.entries(all)) {
  console.log('\n' + u);
  for (const r of rows) { n++; console.log(`  ${r.cr}:1 need ${r.large ? 3 : 4.5}  ${r.size}px${r.bold ? ' bold' : ''}  [${r.cls}] <${r.tag}> "${r.text}"  fg ${r.fg} on ${r.bg}`); }
}
console.log('\nfailing text nodes:', n);
