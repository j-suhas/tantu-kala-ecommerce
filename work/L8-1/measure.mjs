// Measures the four pages at 320/360/412/768 and at 200% text (html font-size 200% at 360 px: every size is rem, so this is what
// the browser text-size setting does). Usage: node work/L8-1/measure.mjs http://localhost:4363
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4363';
const pages = [['home', '/'], ['about', '/about/'], ['contact', '/contact/'], ['404', '/__nope__/']];
const widths = [320, 360, 412, 768];
mkdirSync('work/L8-1/shots', { recursive: true });

const probe = () => {
  const parse = (s) => { const p = s.match(/[\d.]+/g).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a === 1) return c; } return { r: 250, g: 243, b: 231 }; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const worst = { text: 99, name: '' };
  const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim() || !n.parentElement.getClientRects().length) continue;
    const cs = getComputedStyle(n.parentElement);
    const r = ratio(parse(cs.color), bgOf(n.parentElement));
    if (r < worst.text) { worst.text = Math.round(r * 100) / 100; worst.name = n.textContent.trim().slice(0, 30); }
  }
  const small = [...document.querySelectorAll('main a, main button:not(.add-to-cart)')]
    .filter((e) => !e.hidden && e.getClientRects().length)
    .map((e) => { const r = e.getBoundingClientRect(); return { t: (e.textContent || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; })
    .filter((r) => r.w < 44 || r.h < 44);
  const minFont = Math.min(...[...document.querySelectorAll('main *')].filter((e) => e.childNodes.length && [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && e.getClientRects().length).map((e) => parseFloat(getComputedStyle(e).fontSize)));
  const left = (s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().left) : null; };
  return {
    h1: document.querySelectorAll('h1').length,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    worstText: worst, smallTargets: small, minFontPx: minFont,
    leftEdges: { header: left('header'), logo: left('header a'), h1: left('h1'), footer: left('footer .groups') },
  };
};

const browser = await chromium.launch();
for (const [name, path] of pages) {
  for (const w of [...widths, '360@200%']) {
    const [width, zoom] = String(w).split('@');
    const ctx = await browser.newContext({ viewport: { width: Number(width), height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(base + path);
    if (zoom) await page.addStyleTag({ content: 'html{font-size:200% !important}' });
    // scroll through the page so lazy images load before the full-page screenshot
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
    await page.waitForTimeout(400);
    const m = await page.evaluate(probe);
    if (name !== '404' || width === '360') await page.screenshot({ path: `work/L8-1/shots/${name}-${String(w).replace('@', '-')}.png`, fullPage: true });
    console.log(name.padEnd(8), String(w).padEnd(9), JSON.stringify(m));
    await ctx.close();
  }
}
await browser.close();
