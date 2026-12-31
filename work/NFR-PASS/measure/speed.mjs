// What a Lighthouse mobile score is made of, measured with Chromium and CDP: 412 x 823, CPU 4 times slower,
// 150 ms, 1.6 Mbit/s, empty cache. Three rounds over all pages; the table gives the median (lowest to highest).
// Needs: node work/NFR-PASS/measure/serve.mjs dist:4551 uat/nfr-many-23:4552 uat/nfr-control-23:4557
// An argument picks pages: a comma-separated list of parts of their names.
import { chromium, devices } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';

const SITE = 'http://localhost:4551';
const MANY = 'http://localhost:4552';
const RUNS = 3;
// A page with almost nothing on it (text only), so that the slowness of the computer can be told from the shop's.
const CONTROL = 'http://localhost:4557';
mkdirSync('uat/nfr-control-23', { recursive: true });
writeFileSync('uat/nfr-control-23/index.html', `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>control</title><h1>Control</h1>${'<p>A plain line of text for the control page, with nothing else.</p>'.repeat(30)}`);
const products = JSON.parse(readFileSync('src/data/products.json', 'utf8')).filter((p) => p.status === 'available');
const bag = products.slice(0, 3).map((p) => ({ slug: p.slug, name: p.name, price: p.price, qty: 1 }));
const record = () => ({ ref: 'TK-000000-FAKA', total: 489, status: 'Placed', claimToken: 'FAKE-claim-token-00001', serverTime: new Date().toISOString(), firstSent: Date.now() });

const PAGES = [
  { name: 'control, text only', url: `${CONTROL}/` },
  { name: 'home', url: `${SITE}/` },
  { name: 'shop', url: `${SITE}/shop/` },
  { name: 'type page', url: `${SITE}/shop/rakhis/` },
  { name: 'festival page', url: `${SITE}/occasions/raksha-bandhan/` },
  { name: 'product, 1 photo', url: `${SITE}/products/${products[0].slug}/` },
  { name: 'product, 5 photos', url: `${MANY}/products/${products[0].slug}/` },
  { name: 'cart, empty', url: `${SITE}/cart/`, ready: '#checkout h1' },
  { name: 'cart, 3 pieces', url: `${SITE}/cart/`, store: { tk_cart_v2: bag }, ready: '[data-testid="bag-line"]' },
  { name: 'pay screen', url: `${SITE}/cart/`, store: { tk_cart_v2: [], tk_last_order_v2: record() }, ready: '[data-testid="order-screen"]' },
  { name: 'privacy', url: `${SITE}/privacy/` },
];

function observe() {
  const m = (window.__m = { lcp: 0, el: '', cls: 0, long: [] });
  let session = 0;
  let first = 0;
  let last = 0;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      m.lcp = e.startTime;
      m.el = e.url ? e.url.split('/').pop() : `${e.element?.tagName} ${(e.element?.textContent ?? '').trim().slice(0, 30)}`;
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.hadRecentInput) continue;
      if (e.startTime - last > 1000 || e.startTime - first > 5000) ((session = 0), (first = e.startTime));
      last = e.startTime;
      session += e.value;
      m.cls = Math.max(m.cls, session);
    }
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) m.long.push([e.startTime, e.duration]);
  }).observe({ type: 'longtask', buffered: true });
}

const ticks = () => cpus().reduce((n, c) => ({ idle: n.idle + c.times.idle, all: n.all + Object.values(c.times).reduce((a, b) => a + b, 0) }), { idle: 0, all: 0 });
const busySince = (a) => {
  const b = ticks();
  return Math.round(100 * (1 - (b.idle - a.idle) / (b.all - a.all)));
};

async function measure(browser, p) {
  const context = await browser.newContext({ userAgent: devices['Pixel 7'].userAgent, viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const types = new Map();
  const weight = {};
  const outside = [];
  cdp.on('Network.responseReceived', (e) => types.set(e.requestId, e.type));
  cdp.on('Network.loadingFinished', (e) => {
    const t = types.get(e.requestId) ?? 'Other';
    weight[t] = (weight[t] ?? 0) + e.encodedDataLength;
  });
  page.on('request', (r) => !/^(http:\/\/localhost:455\d|data:)/.test(r.url()) && outside.push(r.url().slice(0, 60)));
  await page.addInitScript(observe);
  if (p.store)
    await page.addInitScript((store) => {
      for (const [k, v] of Object.entries(store)) localStorage.setItem(k, JSON.stringify(v));
    }, p.store);
  const before = ticks();
  await page.goto(p.url, { waitUntil: 'load', timeout: 90_000 });
  if (p.ready) await page.locator(p.ready).first().waitFor({ timeout: 60_000 });
  await page.waitForLoadState('networkidle', { timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  // Quiet: no long task has ended in the last second.
  await page.waitForFunction(() => window.__m.long.every(([s, d]) => performance.now() - s - d > 1000), null, { timeout: 30_000 });
  const busy = busySince(before);
  const m = await page.evaluate(() => ({ ...window.__m, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0 }));
  await context.close();
  const after = m.long.filter(([s, d]) => s + d > m.fcp);
  const kb = (n) => (n ?? 0) / 1000;
  return {
    fcp: m.fcp, lcp: m.lcp, cls: m.cls,
    tbt: after.reduce((n, [, d]) => n + Math.max(0, d - 50), 0),
    total: kb(Object.values(weight).reduce((a, b) => a + b, 0)),
    script: kb(weight.Script), font: kb(weight.Font), image: kb(weight.Image),
    el: m.el, outside, busy,
  };
}

const only = process.argv[2]?.split(',');
const browser = await chromium.launch();
const results = new Map();
for (let run = 1; run <= RUNS; run++)
  for (const p of PAGES) {
    if (only && !only.some((o) => p.name.includes(o))) continue;
    const r = await measure(browser, p);
    (results.get(p.name) ?? results.set(p.name, []).get(p.name)).push(r);
    console.log(`run ${run} ${p.name}: FCP ${Math.round(r.fcp)} LCP ${Math.round(r.lcp)} CLS ${r.cls.toFixed(3)} TBT ${Math.round(r.tbt)} busy ${r.busy}%`);
  }
await browser.close();

const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const cell = (rs, key, fmt) => `${fmt(median(rs.map((r) => r[key])))} (${fmt(Math.min(...rs.map((r) => r[key])))} to ${fmt(Math.max(...rs.map((r) => r[key])))})`;
const s = (v) => (v / 1000).toFixed(2);
const ms = (v) => String(Math.round(v));
const one = (v) => String(Math.round(v));
console.log('\n| Page | First paint s | Largest paint s | Shift | Blocking ms | Page KB | Script KB | Font KB | Picture KB | Largest element |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const [name, rs] of results)
  console.log(`| ${name} | ${cell(rs, 'fcp', s)} | ${cell(rs, 'lcp', s)} | ${cell(rs, 'cls', (v) => v.toFixed(3))} | ${cell(rs, 'tbt', ms)} | ${one(rs[0].total)} | ${one(rs[0].script)} | ${one(rs[0].font)} | ${one(rs[0].image)} | ${rs[0].el} |`);
const all = [...results.values()].flat();
console.log(`\nComputer busy during the measured loads: median ${median(all.map((r) => r.busy))}% (${Math.min(...all.map((r) => r.busy))} to ${Math.max(...all.map((r) => r.busy))}%).`);
console.log('Requests that left the site:', [...new Set(all.flatMap((r) => r.outside))]);
if (!only) writeFileSync('work/NFR-PASS/measure/speed.json', JSON.stringify(Object.fromEntries(results), null, 1));
