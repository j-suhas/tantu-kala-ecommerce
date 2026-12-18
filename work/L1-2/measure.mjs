// Measures the product page: overflow, tap targets, font sizes, contrast, 200% text. Takes screenshots.
// Run: node work/L1-2/measure.mjs http://localhost:4401 <slug> <outDir> [soldOutSlug]
import { chromium } from '@playwright/test';

const [base, slug, outDir, soldSlug] = process.argv.slice(2);
const lum = (c) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const inPage = () => {
  const parse = (s) => { const m = s.match(/[\d.]+/g).map(Number); return { rgb: m.slice(0, 3), a: m.length > 3 ? m[3] : 1 }; };
  const bgOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor);
      if (c.a > 0.99) return c.rgb;
    }
    return [255, 255, 255];
  };
  const res = { small: [], sizes: {}, text: [], ring: null };
  for (const el of document.querySelectorAll('a[href], button, input, summary, [tabindex="0"]')) {
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || r.width < 2 || r.height < 2 || el.classList.contains('skip-link')) continue;
    if (r.width < 43.5 || r.height < 43.5) res.small.push(`${el.tagName} "${el.textContent.trim().slice(0, 18)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode()); ) {
    const t = n.textContent.trim(); if (!t) continue;
    const el = n.parentElement; const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('script,style,noscript')) continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const px = parseFloat(cs.fontSize); const key = Math.round(px * 10) / 10;
    res.sizes[key] = (res.sizes[key] || 0) + 1;
    const fg = parse(cs.color);
    res.text.push({ t: t.slice(0, 24), px, bold: Number(cs.fontWeight) >= 700, fg: fg.rgb, bg: bgOf(el) });
  }
  return res;
};

const browser = await chromium.launch();
const out = [];
for (const [label, w, zoom] of [['320', 320, 0], ['360', 360, 0], ['412', 412, 0], ['768', 768, 0], ['360-200pct', 360, 1]]) {
  for (const s of [slug, soldSlug].filter(Boolean)) {
    const page = await browser.newPage({ viewport: { width: w, height: 800 } });
    await page.goto(`${base}/products/${s}/`);
    await page.waitForLoadState('networkidle');
    // 200% text: the page sizes type in rem, so doubling the root font size is what a browser text-size setting does.
    if (zoom) await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const r = await page.evaluate(inPage);
    const fails = r.text.filter((x) => {
      const need = x.px >= 24 || (x.bold && x.px >= 18.66) ? 3 : 4.5;
      return ratio(x.fg, x.bg) < need;
    }).map((x) => `${x.t} ${ratio(x.fg, x.bg).toFixed(2)}`);
    const crumb = await page.evaluate(() => {
      const lis = [...document.querySelectorAll('.crumbs li')];
      return lis.map((l) => Math.round(l.getBoundingClientRect().top)).join(',');
    });
    out.push({ label, slug: s.slice(0, 18), overflow: over, small: r.small, sizes: r.sizes, contrastFails: fails, crumbTops: crumb });
    if (outDir && (label === '360' || label === '360-200pct' || label === '768')) {
      // lazy images only load when scrolled to: scroll through the page first
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 80)); } window.scrollTo(0, 0); });
      await page.waitForLoadState('networkidle');
      await page.screenshot({ path: `${outDir}/${s.slice(0, 14)}-${label}.png`, fullPage: true });
    }
    await page.close();
  }
}
// focus ring contrast: umber ring on ivory and on sand
const ring = (bg) => ratio([77, 49, 38], bg).toFixed(2);
out.push({ focusRingUmberOnIvory: ring([250, 243, 231]), onSand: ring([237, 225, 204]) });
console.log(JSON.stringify(out, null, 1));
await browser.close();
