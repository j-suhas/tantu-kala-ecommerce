// Focus ring: tab through each page, measure outline colour against the background around the focused element.
// Run: node work/R1-pages/tests/focus.mjs <width>
import { chromium } from '@playwright/test';
const BASE = 'http://127.0.0.1:4381';
const w = Number(process.argv[2] || 360);
const PAGES = ['/', '/shop/', '/occasions/diwali/', '/products/crescent-evil-eye-rakhi-navy/', '/products/pastel-flower-rakhi-blue/', '/about/', '/contact/', '/no-such-page/'];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
const page = await ctx.newPage();
function probe() {
  const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const cs = getComputedStyle(el);
  // background behind the ring: nearest ancestor with opaque-ish background (parent of el, since ring sits outside)
  let base = { r: 255, g: 255, b: 255, a: 1 };
  const chain = []; for (let e = el.parentElement; e; e = e.parentElement) chain.push(e);
  for (let i = chain.length - 1; i >= 0; i--) { const c = parse(getComputedStyle(chain[i]).backgroundColor); if (c && c.a > 0) base = over(c, base); }
  const oc = parse(cs.outlineColor);
  const r = el.getBoundingClientRect();
  const sel = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : '');
  const hasRing = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
  const shadow = cs.boxShadow !== 'none' ? cs.boxShadow : '';
  return { sel, text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} off ${cs.outlineOffset}`, ratio: oc ? Math.round(ratio(oc, base) * 100) / 100 : null, hasRing, shadow: shadow.slice(0, 60), inview: r.bottom > 0 && r.top < innerHeight };
}
for (const u of PAGES) {
  await page.goto(BASE + u, { waitUntil: 'networkidle' });
  const rows = [];
  for (let i = 0; i < 70; i++) {
    await page.keyboard.press('Tab');
    const p = await page.evaluate(probe);
    if (!p) continue;
    rows.push(p);
  }
  const bad = rows.filter((r) => !r.hasRing && !r.shadow);
  const low = rows.filter((r) => r.hasRing && r.ratio !== null && r.ratio < 3);
  const kinds = new Set(rows.map((r) => r.outline.replace(/off .*/, '') + '→' + r.ratio));
  console.log(`\n${u} tabs ${rows.length} noRing ${bad.length} ringBelow3 ${low.length}`);
  console.log(' ring kinds', JSON.stringify([...kinds]).slice(0, 400));
  bad.slice(0, 4).forEach((b) => console.log('  NO RING', JSON.stringify(b)));
  low.slice(0, 4).forEach((b) => console.log('  LOW', JSON.stringify(b)));
}
await browser.close();
