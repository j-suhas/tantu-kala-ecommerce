// Why a number is over its target: the pictures of a listing (size on screen, size of file, when they arrived) and
// the long tasks of a page (how much script, style and layout stands in them, and which functions).
// node work/NFR-PASS/measure/why.mjs pictures shop/rakhis/
// node work/NFR-PASS/measure/why.mjs tasks "pay"
import { chromium, devices } from '@playwright/test';
import { readFileSync } from 'node:fs';

const SITE = 'http://localhost:4551';
const [mode, arg] = process.argv.slice(2);
const what = mode === 'pictures' ? `/${arg}` : arg; // no leading slash on the command line: Git Bash would rewrite it
const products = JSON.parse(readFileSync('src/data/products.json', 'utf8')).filter((p) => p.status === 'available');
const bag = products.slice(0, 3).map((p) => ({ slug: p.slug, name: p.name, price: p.price, qty: 1 }));
const record = { ref: 'TK-000000-FAKA', total: 489, status: 'Placed', claimToken: 'FAKE-claim-token-00001', serverTime: new Date().toISOString(), firstSent: Date.now() };

const browser = await chromium.launch();
const context = await browser.newContext({ userAgent: devices['Pixel 7'].userAgent, viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send('Network.enable');
const throttle = async () => {
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
};

if (mode === 'pictures') {
  await throttle();
  const sizes = {};
  page.on('response', async (r) => {
    if (r.request().resourceType() === 'image') sizes[r.url().split('/').pop()] = (await r.body().catch(() => Buffer.alloc(0))).length;
  });
  await page.goto(SITE + what);
  await page.waitForLoadState('networkidle');
  const rows = await page.evaluate(() =>
    [...document.images].slice(0, 8).map((i) => {
      const b = i.getBoundingClientRect();
      const file = i.currentSrc.split('/').pop();
      const t = performance.getEntriesByName(i.currentSrc)[0];
      return { file, loading: i.loading, shown: `${Math.round(b.width)}x${Math.round(b.height)}`, top: Math.round(b.top), natural: `${i.naturalWidth}x${i.naturalHeight}`, arrivedMs: t ? Math.round(t.responseEnd) : null };
    }),
  );
  console.log(what);
  console.table(rows.map((r) => ({ ...r, fileKB: r.file ? Math.round(sizes[r.file] / 1000) : 0 })));
  console.log('pictures asked for:', Object.keys(sizes).length, 'KB:', Math.round(Object.values(sizes).reduce((a, b) => a + b, 0) / 1000));
} else {
  const store = what === 'pay' ? { tk_cart_v2: [], tk_last_order_v2: record } : what === 'cart' ? { tk_cart_v2: bag } : {};
  const url = { pay: '/cart/', cart: '/cart/', privacy: '/privacy/', home: '/' }[what];
  await page.addInitScript((s) => {
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v));
  }, store);
  await throttle();
  const events = [];
  cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
  await cdp.send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline,v8.execute', transferMode: 'ReportEvents' });
  await page.goto(SITE + url);
  await page.waitForLoadState('networkidle');
  if (what === 'pay') await page.locator('[data-testid="order-screen"]').waitFor();
  if (what === 'cart') await page.locator('[data-testid="bag-line"]').first().waitFor();
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.end');
  await done;
  const main = events.find((e) => e.name === 'thread_name' && e.args.name === 'CrRendererMain');
  const mine = events.filter((e) => e.pid === main.pid && e.tid === main.tid && e.ph === 'X' && e.dur);
  const tasks = mine.filter((e) => e.name === 'RunTask' && e.dur > 50_000);
  console.log(what, 'long tasks:');
  for (const t of tasks) {
    const inside = mine.filter((e) => e !== t && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur);
    const by = {};
    for (const e of inside) if (['EvaluateScript', 'v8.compile', 'v8.evaluateModule', 'FunctionCall', 'Layout', 'UpdateLayoutTree', 'ParseHTML', 'Paint', 'TimerFire', 'FireAnimationFrame', 'EventDispatch', 'V8.DeserializeContext', 'MajorGC', 'MinorGC', 'Decode Image'].includes(e.name)) {
      const where = e.args?.data?.url ?? e.args?.data?.scriptName ?? e.args?.url ?? '';
      const key = `${e.name} ${String(where).split('/').pop()} ${e.args?.data?.functionName ?? ''}`.trim();
      by[key] = (by[key] ?? 0) + e.dur / 1000;
    }
    console.log(`  ${Math.round(t.dur / 1000)} ms:`, Object.entries(by).filter(([, v]) => v > 8).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v)}`).join('; '));
  }
}
await browser.close();
