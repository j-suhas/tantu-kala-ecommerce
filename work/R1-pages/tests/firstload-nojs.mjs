// Device tester: does the island make lazy images load early? /shop/ at 360 px, JS on vs off, time after hydration
import { chromium, devices } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
for (const js of [false, true]) {
  const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 }, javaScriptEnabled: js });
  const page = await ctx.newPage();
  let n = 0;
  const times = [];
  const t0 = Date.now();
  page.on('response', (r) => { if (/\/images\/products\//.test(r.url())) { n++; times.push(Date.now() - t0); } });
  await page.goto(base + '/shop/', { waitUntil: 'networkidle' });
  const imgs = await page.evaluate(() => [...document.querySelectorAll('[data-shop-grid] img')].map((i) => `${i.loading}:${Math.round(i.getBoundingClientRect().top)}`).slice(0, 26));
  console.log(`JS ${js ? 'on' : 'off'}: product images fetched before any scroll = ${n}; tops: ${imgs.slice(8, 14).join(' ')}`);
  await ctx.close();
}
await b.close();
