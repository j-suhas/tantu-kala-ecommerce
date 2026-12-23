// Device probe 3 (SD-1): 200% reachability, invalid submit on a short screen, reload after claim,
// page weight on a slow link. Evidence script.
// Needs: the dev server on slot 4 and `astro preview --port 4363` of a build made with
// PUBLIC_ORDER_WEBHOOK_URL=http://localhost:8827/exec (never the production URL).
import { chromium, devices } from '@playwright/test';

const SITE = 'http://localhost:4361';
const BUILT = 'http://localhost:4363';
const slug = 'flower-rakhi-red-mustard';
const browser = await chromium.launch();
async function ctxAt(viewport, extra = {}) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport, ...extra });
  await ctx.route('https://api.postalpincode.in/**', (r) =>
    r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }));
  return ctx;
}
async function toCart(p) {
  await p.goto(`${SITE}/products/${slug}/`, { waitUntil: 'networkidle' });
  await p.locator('#add-btn').click();
  await p.goto(`${SITE}/cart/`, { waitUntil: 'networkidle' });
}
async function fill(p, name = 'UAT Device') {
  await p.fill('input[name="name"]', name);
  await p.fill('input[name="phone"]', '9000000001');
  await p.fill('textarea[name="address"]', '12 Test Lane, Kothrud');
  await p.fill('input[name="pincode"]', '411038');
  await p.waitForFunction(() => document.querySelector('#city').value === 'Pune');
}

for (const [width, scale] of [[360, 100], [360, 130], [360, 200], [412, 200]]) {
  const ctx = await ctxAt({ width, height: 800 }); const p = await ctx.newPage();
  await toCart(p);
  await p.addStyleTag({ content: `html{font-size:${scale}%}` }); await p.waitForTimeout(300);
  console.log('REACH', width, scale + '%', await p.evaluate(() => ['.qty', '.remove', 'input[name="name"]', 'input[name="phone"]'].map((s) => {
    const e = document.querySelector(s); e.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = e.getBoundingClientRect(); const c = e.closest('.card').getBoundingClientRect();
    const seen = Math.max(0, Math.min(r.right, c.right, innerWidth) - r.left);
    return `${s}: ${Math.round((100 * seen) / r.width)}% visible`;
  }).join(', ')));
  await ctx.close();
}

{
  const ctx = await ctxAt({ width: 360, height: 640 }); const p = await ctx.newPage();
  await toCart(p); await fill(p, 'U');
  await p.locator('#submit-btn').scrollIntoViewIfNeeded(); await p.waitForTimeout(600);
  await p.locator('#submit-btn').tap(); await p.waitForTimeout(800);
  console.log('SHORT invalid name', await p.evaluate(() => {
    const e = document.getElementById('err-name').getBoundingClientRect();
    const anyVisible = [...document.querySelectorAll('[id^=err-]:not(.hidden)')].some((x) => { const r = x.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
    return { errNameTop: Math.round(e.top), anyErrorOnScreen: anyVisible, buttonStill: document.getElementById('submit-btn').textContent };
  }));
  await p.screenshot({ path: 'test-results-sd1/invalid-submit.png' });
  await ctx.close();
}

{
  const ctx = await ctxAt({ width: 360, height: 800 }); const p = await ctx.newPage();
  await toCart(p); await fill(p);
  await p.locator('#submit-btn').click(); await p.locator('#ive-paid').click(); await p.waitForTimeout(800);
  await p.reload({ waitUntil: 'networkidle' });
  console.log('RELOAD after claim: pay view', await p.locator('#pay-active').isVisible(), 'thank-you view', await p.locator('#placed').isVisible(), 'amount', await p.locator('#pay-amount').innerText());
  await p.screenshot({ path: 'test-results-sd1/reload-after-claim.png' });
  await ctx.close();
}

// weight and time on a slow link (built site; preview server does not compress text)
for (const [label, down, latency] of [['Slow 3G', (400 * 1024) / 8, 2000], ['Fast 3G', (1.6 * 1024 * 1024) / 8, 560]]) {
  for (const path of ['/', `/products/${slug}/`]) {
    const ctx = await ctxAt({ width: 360, height: 800 }); const p = await ctx.newPage();
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency, downloadThroughput: down, uploadThroughput: down / 2 });
    const bytes = {}; const types = {};
    cdp.on('Network.responseReceived', (e) => (types[e.requestId] = e.type));
    cdp.on('Network.loadingFinished', (e) => (bytes[types[e.requestId]] = (bytes[types[e.requestId]] || 0) + e.encodedDataLength));
    await p.addInitScript(() => {
      new PerformanceObserver((l) => l.getEntries().forEach((x) => (window.__lcp = x.startTime))).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((x) => { if (!x.hadRecentInput) window.__cls = (window.__cls || 0) + x.value; })).observe({ type: 'layout-shift', buffered: true });
    });
    await p.goto(`${BUILT}${path}`, { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(1500);
    const m = await p.evaluate(() => ({ lcp: Math.round(window.__lcp || 0), cls: +(window.__cls || 0).toFixed(3), fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0), load: Math.round(performance.timing.loadEventEnd - performance.timing.navigationStart),
      img: [...document.images].slice(0, 2).map((i) => `${i.currentSrc.split('/').pop()} ${i.naturalWidth}px shown ${Math.round(i.width)}px`) }));
    console.log(label, path, JSON.stringify(m), 'KB', Object.fromEntries(Object.entries(bytes).map(([k, v]) => [k, Math.round(v / 1024)])));
    await ctx.close();
  }
}
await browser.close();
