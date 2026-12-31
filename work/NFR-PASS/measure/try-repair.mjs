// Tries the repairs of the slow listing on the built pages. Its own server changes the answer in memory, so the
// slowed line carries the changed bytes; nothing on disk changes.
//   eager:  the first four pictures of the listing are not lazy
//   small:  every picture is 400 px wide (a card of 184 px needs about 320 px at this pixel density)
// node work/NFR-PASS/measure/try-repair.mjs
import { chromium, devices } from '@playwright/test';
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { brotliCompressSync } from 'node:zlib';
import sharp from 'sharp';

const PAGES = ['/shop/rakhis/', '/occasions/raksha-bandhan/', '/shop/'];
const VARIANTS = ['as built', 'eager', 'small', 'eager small'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const cache = new Map();
let variant = 'as built';

async function answer(path) {
  let file = join('dist', path);
  if (statSync(file).isDirectory()) file = join(file, 'index.html');
  const ext = extname(file);
  const key = `${variant}|${file}`;
  if (!cache.has(key)) {
    let body = readFileSync(file);
    if (ext === '.webp' && variant.includes('small')) body = await sharp(body).resize({ width: 400, withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
    if (ext === '.html' && variant.includes('eager')) {
      let n = 0;
      body = Buffer.from(body.toString('utf8').replace(/loading="(eager|lazy)"/g, (m) => (n++ < 4 ? 'loading="eager"' : m)));
    }
    const zip = ['.html', '.js', '.css', '.json', '.svg'].includes(ext);
    cache.set(key, { body: zip ? brotliCompressSync(body) : body, type: TYPES[ext] ?? 'application/octet-stream', zip });
  }
  return cache.get(key);
}
const server = createServer(async (req, res) => {
  try {
    const a = await answer(decodeURIComponent(req.url.split('?')[0]));
    res.writeHead(200, { 'content-type': a.type, 'content-length': a.body.length, 'cache-control': 'no-store', ...(a.zip ? { 'content-encoding': 'br' } : {}) });
    res.end(a.body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(4556, '127.0.0.1', ok));

async function run(browser, path) {
  const context = await browser.newContext({ userAgent: devices['Pixel 7'].userAgent, viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.addInitScript(() => {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  await page.goto(`http://localhost:4556${path}`);
  await page.waitForLoadState('networkidle', { timeout: 60_000 });
  const lcp = await page.evaluate(() => window.__lcp);
  await context.close();
  return lcp;
}

const browser = await chromium.launch();
for (const path of PAGES)
  for (const v of VARIANTS) {
    variant = v;
    const all = [];
    for (let i = 0; i < 3; i++) all.push(await run(browser, path));
    all.sort((a, b) => a - b);
    console.log(`${path} ${v}: largest paint ${(all[1] / 1000).toFixed(2)} s (${(all[0] / 1000).toFixed(2)} to ${(all[2] / 1000).toFixed(2)})`);
  }
await browser.close();
server.close();
