// Duplicate ids, heading order, label targets, focus ring and border contrast, 200% header. Run: node look-extra.mjs <pw-dir>
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const pw = await import(pathToFileURL(path.join(process.argv[2], 'index.mjs')).href);
const chromium = pw.chromium || pw.default.chromium;
let browser;
try { browser = await chromium.launch(); } catch { browser = await chromium.launch({ channel: 'msedge' }); }
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(hex(a)), lum(hex(b))].sort((p, q) => q - p); return ((x + 0.05) / (y + 0.05)).toFixed(2); };
console.log('focus ring umber on ivory', ratio('#4D3126', '#FAF3E7'), 'on sand', ratio('#4D3126', '#EDE1CC'));
console.log('muted border on ivory', ratio('#6F6053', '#FAF3E7'), 'on sand', ratio('#6F6053', '#EDE1CC'));
console.log('dimmed chip text muted on sand', ratio('#6F6053', '#EDE1CC'), '| selected chip ivory on umber', ratio('#FAF3E7', '#4D3126'));
console.log('terracotta text on sand', ratio('#9A4D2C', '#EDE1CC'), 'on ivory', ratio('#9A4D2C', '#FAF3E7'));
for (const p of ['catalog-nav', 'about', 'contact', '404']) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(pathToFileURL(path.resolve('docs/design/mockups/' + p + '.html')).href);
  const r = await page.evaluate(() => {
    const ids = {}; document.querySelectorAll('[id]').forEach((e) => { ids[e.id] = (ids[e.id] || 0) + 1; });
    const dup = Object.entries(ids).filter(([, n]) => n > 1).map(([k, n]) => k + 'x' + n);
    const heads = [...document.querySelectorAll('h1,h2,h3')].map((h) => h.tagName + ':' + h.textContent.trim().slice(0, 20));
    const sels = document.querySelectorAll('select').length;
    const aria = [...document.querySelectorAll('[aria-disabled]')].map((e) => e.tagName + (e.getAttribute('href') ? '[href]' : '')).join(',');
    const sticky = [...document.querySelectorAll('*')].filter((e) => ['sticky', 'fixed'].includes(getComputedStyle(e).position)).length;
    const lang = document.documentElement.lang;
    const skip = !!document.querySelector('a[href="#main"]');
    return { dup, heads, sels, aria, sticky, lang, skip };
  });
  console.log(p, JSON.stringify(r));
  await ctx.close();
}
await browser.close();
