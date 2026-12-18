// Probe 1 (tk-test-device, F-3): requests, bytes, Google hosts, CSP violations, per page type.
// Run: node probe-net.mjs [baseUrl]   (server.mjs must be running; default http://127.0.0.1:4375)
import { chromium, devices } from '../../../../node_modules/@playwright/test/index.mjs';

const base = process.argv[2] || 'http://127.0.0.1:4375';
const slow = process.argv.includes('--slow3g');
const pages = ['/', '/products/pastel-rainbow-rakhi/', '/cart/', '/contact/', '/about/', '/shipping-returns/', '/no-such-page/'];

const browser = await chromium.launch();
const out = [];
for (const url of pages) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  if (slow) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 });
  }
  const reqs = [];
  const consoleMsgs = [];
  const violations = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) consoleMsgs.push(`${m.type()}: ${m.text()}`.slice(0, 300)); });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => { (window.__csp ||= []).push(`${e.violatedDirective} ${e.blockedURI}`); });
  });
  page.on('response', async (r) => {
    let size = Number(r.headers()['content-length'] || 0);
    reqs.push({ url: r.url().replace(base, ''), status: r.status(), type: r.request().resourceType(), size });
  });
  const t0 = Date.now();
  await page.goto(base + url, { waitUntil: 'load', timeout: 120000 });
  const tLoad = Date.now() - t0;
  await page.waitForTimeout(1500);
  const csp = await page.evaluate(() => window.__csp || []);
  const fontsLoaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.status));
  const hasMain = await page.evaluate(() => !!document.querySelector('main#main'));
  const hasSkip = await page.evaluate(() => document.querySelector('a.skip-link')?.getAttribute('href'));
  const ext = reqs.filter((r) => !r.url.startsWith('/') || /google|gstatic/.test(r.url));
  const sum = (f) => reqs.filter(f).reduce((a, r) => a + r.size, 0);
  out.push({
    page: url, loadMs: tLoad, status: reqs[0]?.status, requests: reqs.length,
    fontFiles: reqs.filter((r) => r.url.includes('/fonts/')).map((r) => `${r.url} ${r.size}`),
    fontBytes: sum((r) => r.url.includes('/fonts/')),
    cssBytes: sum((r) => r.type === 'stylesheet'), jsBytes: sum((r) => r.type === 'script'),
    imgBytes: sum((r) => r.type === 'image'), htmlBytes: sum((r) => r.type === 'document'), totalBytes: sum(() => true),
    nonLocalRequests: ext.map((r) => r.url), cspViolations: csp, consoleMsgs, fontsLoaded, hasMain, skipHref: hasSkip,
  });
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify(out, null, 1));
