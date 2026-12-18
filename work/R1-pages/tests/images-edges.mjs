// Broken images, alt text, left edges, menu items. Run: node work/R1-pages/tests/images-edges.mjs
import { chromium } from '@playwright/test';
const BASE = 'http://127.0.0.1:4381';
const sitemap = await (await fetch(BASE + '/sitemap-0.xml')).text();
const pages = [...new Set([...[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname), '/no-such-page/'])];
const browser = await chromium.launch();
for (const w of [360, 768]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
  const page = await ctx.newPage();
  let broken = 0, noAlt = [], total = 0;
  const edges = {};
  for (const u of pages) {
    await page.goto(BASE + u, { waitUntil: 'load' });
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < h; y += 600) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(40); }
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const imgs = [...document.images];
      return {
        n: imgs.length,
        broken: imgs.filter((i) => i.complete && !i.naturalWidth).map((i) => i.src),
        noAlt: imgs.filter((i) => i.getAttribute('alt') === null).map((i) => i.src),
        emptyAlt: imgs.filter((i) => i.getAttribute('alt') === '' && !(i.closest('a[aria-hidden=true]') || i.getAttribute('role') === 'presentation')).map((i) => i.src),
        h1x: Math.round(document.querySelector('h1')?.getBoundingClientRect().left ?? -1),
        logox: Math.round(document.querySelector('header a')?.getBoundingClientRect().left ?? -1),
        footx: Math.round(document.querySelector('footer h2, footer p, footer a')?.getBoundingClientRect().left ?? -1),
        crumbx: Math.round(document.querySelector('.crumbs a')?.getBoundingClientRect().left ?? -1),
      };
    });
    total += r.n; broken += r.broken.length;
    if (r.broken.length) console.log(w, u, 'BROKEN', r.broken);
    if (r.noAlt.length) console.log(w, u, 'NO ALT ATTR', r.noAlt);
    if (r.emptyAlt.length) console.log(w, u, 'EMPTY ALT not decorative', r.emptyAlt.length, r.emptyAlt.slice(0, 2));
    if (!u.startsWith('/products/') || u.includes('crescent')) edges[u] = `h1 ${r.h1x} logo ${r.logox} crumb ${r.crumbx} footer ${r.footx}`;
  }
  console.log(w, 'images', total, 'broken', broken);
  console.log(w, 'left edges:'); for (const [u, e] of Object.entries(edges)) console.log('  ', u, e);
  await ctx.close();
}
// menu
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.click('summary:has-text("Menu"), button:has-text("Menu")');
await page.waitForTimeout(300);
console.log('menu links:', JSON.stringify(await page.$$eval('header nav a, header details a', (a) => a.map((x) => x.textContent.trim() + '>' + x.getAttribute('href')))));
await page.screenshot({ path: 'work/R1-pages/tests/shots/menu-open-360.png' });
await browser.close();
