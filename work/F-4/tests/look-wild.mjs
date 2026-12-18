// F-4 wildcard probes. Run: TK_UAT_SLOT=6 node work/F-4/tests/look-wild.mjs   (preview on 4391)
// Round 1 (perf, Android 360x800, slow link): header layout shift and font swap, bytes, JS off paint.
// Round 2 (regression, Android 412x915): cart badge states, aria-label, back/forward cache, 100+ items.
import { chromium, devices } from 'playwright';
const BASE = 'http://localhost:4391';
const browser = await chromium.launch();

// ---- round 1
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 });
  await p.addInitScript(() => {
    window.__cls = 0; window.__shifts = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; window.__shifts.push([Math.round(e.startTime), +e.value.toFixed(4), (e.sources || []).map((s) => s.node && (s.node.className || s.node.nodeName)).join(',')]); } }).observe({ type: 'layout-shift', buffered: true });
  });
  const bytes = {};
  p.on('response', async (r) => { const u = r.url().replace(BASE, ''); const h = r.headers()['content-length']; bytes[u] = h ? +h : -1; });
  const t0 = Date.now();
  await p.goto(BASE + '/about/', { waitUntil: 'load' });
  const tLoad = Date.now() - t0;
  const first = await p.evaluate(() => ({ logoFont: getComputedStyle(document.querySelector('.logo')).fontFamily.split(',')[0], fontsStatus: document.fonts.status }));
  await p.waitForTimeout(2500);
  const m = await p.evaluate(() => ({ cls: window.__cls, shifts: window.__shifts, hdrH: Math.round(document.querySelector('header.site-header').getBoundingClientRect().height), fonts: document.fonts.status }));
  console.log('R1 slow 400kbps/400ms: load ms', tLoad, JSON.stringify(first), JSON.stringify(m));
  console.log('R1 requests', Object.entries(bytes).filter(([u]) => /fonts|\.js/.test(u)).map(([u, b]) => u + ' ' + b).join(' | '));
  await ctx.close();
  // JS off: header, menu and footer exist in the raw HTML
  const c2 = await browser.newContext({ viewport: { width: 360, height: 800 }, javaScriptEnabled: false });
  const q = await c2.newPage();
  await q.goto(BASE + '/about/');
  await q.locator('details.menu > summary').click();
  console.log('R1 JS off: menu open', await q.evaluate(() => document.querySelector('details.menu').open), 'links visible', await q.locator('.menu-panel a:visible').count());
  await c2.close();
}

// ---- round 2
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  const state = () => p.evaluate(() => { const b = document.getElementById('cart-count'); const l = document.getElementById('cart-link'); const r = b.getBoundingClientRect(); return { text: b.textContent, hidden: b.hidden, shown: getComputedStyle(b).display !== 'none', label: l.getAttribute('aria-label'), badge: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], vw: innerWidth, right: Math.round(r.right), ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
  await p.goto(BASE + '/about/', { waitUntil: 'networkidle' });
  console.log('R2 empty', JSON.stringify(await state()));
  for (const n of [1, 9, 10, 99, 100, 1234]) {
    await p.evaluate((n) => localStorage.setItem('tk_cart_v1', JSON.stringify([{ slug: 'x', name: 'x', price: 126, qty: n, image: 'x' }])), n);
    await p.reload({ waitUntil: 'networkidle' });
    console.log('R2 qty', n, JSON.stringify(await state()));
    if (n === 1234 || n === 100) await p.screenshot({ path: `work/F-4/tests/shots/badge-${n}-412.png`, clip: { x: 200, y: 0, width: 212, height: 130 } });
  }
  // back/forward cache: change the cart on another page, go back
  await p.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
  await p.evaluate(() => localStorage.setItem('tk_cart_v1', '[]'));
  await p.goBack({ waitUntil: 'networkidle' });
  console.log('R2 after cart emptied elsewhere and Back', JSON.stringify(await state()));
  await ctx.close();
}
await browser.close();
