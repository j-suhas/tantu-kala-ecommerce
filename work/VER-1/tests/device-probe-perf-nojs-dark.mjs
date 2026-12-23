import { test } from '@playwright/test';
test.use({ baseURL: 'http://127.0.0.1:4352' });

const KEY = ['/', '/shop/', '/products/evil-eye-flower-rakhi-blue/', '/cart/', '/about/', '/contact/', '/shipping-returns/'];

test('prod weight, Fast 3G, CLS with a filled cart', async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  for (const [name, down, lat] of [['fast3g', 1.6 * 1024 * 1024 / 8, 150], ['slow3g', 400 * 1024 / 8, 400]]) {
    for (const p of KEY) {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, baseURL });
      const page = await ctx.newPage();
      if (p === '/cart/') { await page.goto('/products/evil-eye-flower-rakhi-blue/'); await page.locator('#add-btn').click(); await page.waitForTimeout(300); }
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, downloadThroughput: down, uploadThroughput: down / 2, latency: lat });
      const sizes = [];
      page.on('response', async (r) => { try { const b = await r.body(); sizes.push([r.url().replace(baseURL, ''), r.request().resourceType(), b.length]); } catch {} });
      await page.addInitScript(() => {
        window.__cls = 0; window.__lcp = 0;
        new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
        new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      });
      const t0 = Date.now();
      await page.goto(p, { waitUntil: 'load' });
      const load = Date.now() - t0;
      await page.waitForTimeout(800);
      const m = await page.evaluate(() => ({ cls: +window.__cls.toFixed(3), lcp: Math.round(window.__lcp), fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0) }));
      const tot = sizes.reduce((s, x) => s + x[2], 0);
      const by = (t) => sizes.filter((x) => x[1] === t).reduce((s, x) => s + x[2], 0);
      console.log('PERF', name, p, JSON.stringify({ load, ...m, totalK: Math.round(tot / 1024), jsK: Math.round(by('script') / 1024), imgK: Math.round(by('image') / 1024), fontK: Math.round(by('font') / 1024), reqs: sizes.length }));
      await ctx.close();
    }
  }
});

test('JS off: pages render and say what to do', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 360, height: 800 }, baseURL });
  const page = await ctx.newPage();
  for (const p of KEY) {
    await page.goto(p);
    const t = await page.evaluate(() => ({ text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 160), imgs: document.images.length, vis: [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.innerText.trim().slice(0, 20)).slice(0, 5), noscript: document.querySelectorAll('noscript').length }));
    console.log('NOJS', p, JSON.stringify(t));
  }
  await ctx.close();
});

test('dark mode and landscape and reduced motion: nothing unreadable', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 360, height: 800 }, baseURL });
  const page = await ctx.newPage();
  for (const p of ['/', '/shop/', '/products/evil-eye-flower-rakhi-blue/', '/cart/', '/contact/']) {
    await page.goto(p);
    const r = await page.evaluate(() => {
      const cs = getComputedStyle(document.body);
      const f = [...document.querySelectorAll('input:not([type=hidden]), select, textarea')].filter((e) => e.offsetParent).slice(0, 3).map((e) => `${e.name || e.type}: bg ${getComputedStyle(e).backgroundColor} fg ${getComputedStyle(e).color}`);
      return { bg: cs.backgroundColor, fg: cs.color, scheme: getComputedStyle(document.documentElement).colorScheme, f };
    });
    console.log('DARK', p, JSON.stringify(r));
    await page.screenshot({ path: `test-results/dark-${p.replace(/\W/g, '_')}.png` });
  }
  await ctx.close();
});
