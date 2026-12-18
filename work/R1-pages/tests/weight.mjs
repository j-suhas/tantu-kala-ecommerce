// Device tester: JS and image bytes per page (from dist/), layout shift, slow-3G run of /shop/.
// Usage: node work/R1-pages/tests/weight.mjs <baseURL>      (preview of the built dist/)
import { chromium, devices } from '@playwright/test';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const base = process.argv[2] ?? 'http://localhost:4375';
const dist = join(process.cwd(), 'dist');
const pages = ['/', '/shop/', '/shop/rakhis/', '/shop/jewellery/', '/occasions/diwali/', '/products/evil-eye-flower-rakhi-blue/', '/products/pastel-flower-rakhi-blue/', '/about/', '/contact/', '/cart/', '/this-page-does-not-exist/'];
const b = await chromium.launch();
const kb = (n) => (n / 1024).toFixed(1);
const fileOf = (u) => { const p = new URL(u).pathname; const f = join(dist, decodeURIComponent(p)); return existsSync(f) && statSync(f).isFile() ? f : null; };

console.log('page | html raw/gz KB | JS files (n) raw/gz KB | images (n) KB | CLS (load+scroll)');
for (const p of pages) {
  const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  const urls = new Set();
  page.on('response', (r) => urls.add(r.url()));
  await page.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto(base + p, { waitUntil: 'networkidle' });
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } });
  await page.waitForTimeout(800);
  const cls = await page.evaluate(() => window.__cls);
  const htmlFile = p.endsWith('/') && !p.includes('does-not') ? join(dist, p, 'index.html') : join(dist, '404.html');
  const html = readFileSync(htmlFile);
  let js = [], img = [];
  for (const u of urls) {
    if (!u.startsWith(base)) continue;
    const f = fileOf(u);
    if (!f) continue;
    if (/\.m?js$/.test(f)) { const d = readFileSync(f); js.push({ f, raw: d.length, gz: gzipSync(d).length }); }
    else if (/\.(webp|jpe?g|png|avif|svg)$/.test(f)) img.push({ f, raw: statSync(f).size });
  }
  const jr = js.reduce((a, x) => a + x.raw, 0), jg = js.reduce((a, x) => a + x.gz, 0), ir = img.reduce((a, x) => a + x.raw, 0);
  console.log(`${p} | ${kb(html.length)}/${kb(gzipSync(html).length)} | ${js.length} ${kb(jr)}/${kb(jg)} | ${img.length} ${kb(ir)} | ${cls.toFixed(4)}`);
  if (process.argv[3] === 'v') console.log('    JS:', js.map((x) => x.f.split('_astro').pop() + ' ' + kb(x.gz)).join(', '));
  await ctx.close();
}

console.log('\n=== slow 3G /shop/ (500 kbit/s down, 400 ms RTT, CPU x4)');
{
  const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: (500 * 1024) / 8, uploadThroughput: (500 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const t0 = Date.now();
  const marks = {};
  page.on('response', (r) => { const u = r.url(); if (/\/_astro\/.*\.js/.test(u) && !marks.firstJs) marks.firstJs = Date.now() - t0; });
  await page.addInitScript(() => {
    window.__paint = {};
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__paint[e.name] = Math.round(e.startTime); }).observe({ type: 'paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__paint.lcp = Math.round(e.startTime); window.__paint.lcpEl = (l.getEntries().pop().element || {}).tagName; }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  await page.goto(base + '/shop/', { waitUntil: 'commit' });
  const seen = {};
  const poll = async () => {
    const s = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll('[data-shop-grid] img')];
      return { cards: document.querySelectorAll('[data-shop-grid] [data-slug]').length, imgsLoaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, firstImg: !!(imgs[0] && imgs[0].complete && imgs[0].naturalWidth > 0), hydrated: !document.querySelector('astro-island[ssr]') && !!document.querySelector('astro-island'), h1: !!document.querySelector('main h1') };
    }).catch(() => null);
    return s;
  };
  const start = Date.now();
  while (Date.now() - start < 60000) {
    const s = await poll();
    const t = Date.now() - t0;
    if (s) {
      if (s.h1 && !seen.h1) seen.h1 = t;
      if (s.cards && !seen.cards) seen.cards = t;
      if (s.firstImg && !seen.firstImg) seen.firstImg = t;
      if (s.imgsLoaded >= 6 && !seen.six) seen.six = t;
      if (s.hydrated && !seen.hydrated) seen.hydrated = t;
      if (seen.hydrated && seen.six) break;
    }
    await page.waitForTimeout(100);
  }
  const paint = await page.evaluate(() => window.__paint).catch(() => ({}));
  console.log('ms since navigation start:', JSON.stringify({ ...seen, firstJsResponse: marks.firstJs, paint }));
  await page.screenshot({ path: 'work/R1-pages/tests/shots/shop-slow3g-end.png' });
  await ctx.close();
}
await b.close();
