// Probe 6+7+8 (tk-test-device, F-4): footer links resolve, footer contact vs site.mjs, requests and console
// errors on 7 page types, fonts host, Slow 3G render, offline reload.
// Run: node probe-footer-net.mjs [baseUrl]
import { chromium, devices } from '../../../../node_modules/@playwright/test/index.mjs';
import fs from 'node:fs';
// site.mjs uses import.meta.env (Astro only), so read the plain values from its text
const txt = fs.readFileSync(new URL('../../../../src/config/site.mjs', import.meta.url), 'utf8');
const g = (k) => txt.match(new RegExp(k + ':\\s*"([^"]*)"'))[1];
const SITE = { whatsapp: g('whatsapp'), instagram: g('instagram'), facebook: g('facebook'), email: g('email') };
const base = process.argv[2] || 'http://127.0.0.1:4379';
const pages = ['/', '/products/pastel-rainbow-rakhi/', '/about/', '/cart/', '/contact/', '/shipping-returns/', '/no-such-page/'];
const browser = await chromium.launch();
const out = { footer: {}, net: [], slow: [], offline: {} };

// 6. footer links on every page, same set?
const sets = new Set();
let links = [];
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  for (const url of pages) {
    await page.goto(base + url);
    const l = await page.evaluate(() => [...document.querySelectorAll('footer a')].map((a) => ({ t: a.textContent.trim(), h: a.getAttribute('href') })));
    sets.add(JSON.stringify(l)); links = l;
  }
  out.footer.sameOnAllPages = sets.size === 1;
  out.footer.links = links;
  out.footer.text = await page.evaluate(() => document.querySelector('footer').innerText);
  out.footer.statuses = [];
  for (const l of links) {
    if (l.h.startsWith('/')) { const r = await page.request.get(base + l.h); out.footer.statuses.push(`${l.h} ${r.status()}`); } else out.footer.statuses.push(`${l.h} external (not fetched)`);
  }
  const allowed = [`https://wa.me/${SITE.whatsapp}`, SITE.instagram, SITE.facebook, `mailto:${SITE.email}`];
  out.footer.notInSiteMjs = links.filter((l) => !l.h.startsWith('/') && !allowed.includes(l.h)).map((l) => l.h);
  // any digits/phone-like or address text in the footer not from site.mjs?
  out.footer.phoneLike = (out.footer.text.match(/\+?\d[\d\s-]{8,}/g) || []);
  await ctx.close();
}

// 7. requests + console on each page, Pixel-class phone
for (const url of pages) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  const page = await ctx.newPage();
  const errs = [], reqs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('response', async (r) => { let b = 0; try { b = (await r.body()).length; } catch {} reqs.push({ u: new URL(r.url()), s: r.status(), b }); });
  await page.goto(base + url, { waitUntil: 'networkidle' });
  const ext = reqs.filter((r) => r.u.host !== new URL(base).host).map((r) => r.u.href);
  const by = (f) => reqs.filter(f).reduce((a, r) => a + r.b, 0);
  out.net.push({ url, requests: reqs.length, external: ext, errors: errs, fonts: by((r) => r.u.pathname.includes('/fonts/')), css: by((r) => r.u.pathname.endsWith('.css')), js: by((r) => r.u.pathname.endsWith('.js')), html: by((r) => r.u.pathname === new URL(base + url).pathname || r.u.pathname.endsWith('.html')), total: by(() => true), jsFiles: reqs.filter((r) => r.u.pathname.endsWith('.js')).map((r) => r.u.pathname.split('/').pop()) });
  await ctx.close();
}

// 8. Slow 3G: time to header+footer visible, fonts late
for (const url of ['/about/', '/products/pastel-rainbow-rakhi/']) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 });
  const t0 = Date.now();
  await page.goto(base + url, { waitUntil: 'commit' });
  await page.locator('header .logo').waitFor();
  const tHeader = Date.now() - t0;
  await page.locator('footer').waitFor({ state: 'attached' });
  const tFooter = Date.now() - t0;
  await page.waitForLoadState('load');
  const tLoad = Date.now() - t0;
  // header usable before load? open the menu with JS finished or not
  out.slow.push({ url, headerMs: tHeader, footerMs: tFooter, loadMs: tLoad });
  await ctx.close();
}

// offline reload: no service worker in src (Grep), so the reload hits the browser cache only
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(base + '/about/', { waitUntil: 'networkidle' });
  out.offline.serviceWorkers = await page.evaluate(async () => (await navigator.serviceWorker?.getRegistrations())?.length ?? 'api absent');
  await ctx.setOffline(true);
  let err = null;
  try { await page.reload({ timeout: 8000 }); } catch (e) { err = e.message.split('\n')[0]; }
  out.offline.reloadError = err;
  out.offline.headerVisibleAfter = await page.locator('header .logo').isVisible().catch(() => false);
  out.offline.footerVisibleAfter = await page.locator('footer').isVisible().catch(() => false);
  // already-loaded page keeps working offline: menu + cart badge
  await ctx.setOffline(false);
  await page.goto(base + '/about/', { waitUntil: 'networkidle' });
  await ctx.setOffline(true);
  await page.locator('summary').first().click();
  out.offline.menuOpensOfflineOnLoadedPage = await page.evaluate(() => document.querySelector('details.menu').open);
  await ctx.close();
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
