// Probe 5 (tk-test-device, F-3): skip link, #main target, keyboard focus ring (and its contrast on the real
// background just outside the element), per page type.
// Run: node probe-a11y.mjs [baseUrl]
import { chromium, devices } from '../../../../node_modules/@playwright/test/index.mjs';
const base = process.argv[2] || 'http://127.0.0.1:4375';
const pages = ['/', '/products/pastel-rainbow-rakhi/', '/cart/', '/contact/', '/about/', '/shipping-returns/', '/no-such-page/'];
const browser = await chromium.launch();

const helpers = () => {
  window.__h = {
    parse(s) { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; },
    over(f, b) { return { r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 }; },
    lum(c) { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); },
    ratio(a, b) { const x = this.lum(a), y = this.lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); },
    bgOf(el) { const st = []; for (let e = el; e; e = e.parentElement) { const c = this.parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { st.push(c); if (c.a === 1) break; } } let bg = { r: 255, g: 255, b: 255, a: 1 }; for (const c of st.reverse()) bg = this.over(c, bg); return bg; },
  };
};

for (const url of pages) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 412, height: 915 }, hasTouch: false, isMobile: false });
  await ctx.addInitScript(helpers); // addScriptTag would be blocked by the real CSP
  const page = await ctx.newPage();
  if (url === '/cart/') { await page.goto(base + '/products/pastel-rainbow-rakhi/'); await page.locator('.add-to-cart').first().click(); }
  await page.goto(base + url);
  const res = { url, skip: {}, stops: [] };
  await page.keyboard.press('Tab');
  res.skip = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return { is: a.className, text: a.textContent.trim(), top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), outline: getComputedStyle(a).outline }; });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  res.afterEnter = await page.evaluate(() => ({ hash: location.hash, mainTop: Math.round(document.getElementById('main')?.getBoundingClientRect().top ?? -999), scrollY: Math.round(scrollY) }));
  await page.keyboard.press('Tab');
  res.nextAfterSkip = await page.evaluate(() => { const a = document.activeElement; return a.tagName + ' inMain=' + !!a.closest('main') + ' "' + (a.textContent || a.getAttribute('aria-label') || '').trim().slice(0, 30) + '"'; });
  // full Tab sweep from the top
  await page.goto(base + url);
  for (let i = 0; i < 70; i++) {
    await page.keyboard.press('Tab');
    const s = await page.evaluate(() => {
      const a = document.activeElement; if (!a || a === document.body) return { body: true };
      const H = window.__h; const cs = getComputedStyle(a); const r = a.getBoundingClientRect();
      // sample the pixel just outside the element's left edge (where the offset ring is drawn)
      let probe = null;
      const pts = [[r.left - 3, r.top + r.height / 2], [r.right + 3, r.top + r.height / 2], [r.left + r.width / 2, r.top - 3], [r.left + r.width / 2, r.bottom + 3]];
      for (const [x, y] of pts) { if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue; const e = document.elementFromPoint(x, y); if (e && e !== a && !a.contains(e)) { probe = e; break; } }
      const ring = H.parse(cs.outlineColor); const w = parseFloat(cs.outlineWidth);
      const bg = probe ? H.bgOf(probe) : H.bgOf(a.parentElement);
      const cr = ring && cs.outlineStyle !== 'none' ? H.ratio(H.over(ring, bg), bg) : 0;
      return { tag: a.tagName.toLowerCase() + (a.id ? '#' + a.id : ''), text: (a.textContent || a.getAttribute('aria-label') || a.name || '').trim().slice(0, 28), style: cs.outlineStyle, w, color: cs.outlineColor, off: cs.outlineOffset, cr: +cr.toFixed(2), bg: `${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)}`, inFooter: !!a.closest('footer'), cls: String(a.className).slice(0, 40) };
    });
    res.stops.push(s);
    if (s.tag === 'body' || s.body) break;
  }
  const bad = res.stops.filter((s) => !s.body && (s.style === 'none' || s.w < 2 || s.cr < 3));
  console.log(JSON.stringify({ url, skip: res.skip, afterEnter: res.afterEnter, nextAfterSkip: res.nextAfterSkip, stops: res.stops.length, badFocus: bad.map((b) => `${b.tag} "${b.text}" outline=${b.style} ${b.w}px ${b.color} ring-vs-bg ${b.cr}:1 on ${b.bg} footer=${b.inFooter}`) }, null, 1));
  await ctx.close();
}
await browser.close();
