// Device tester: do card links carry the trailing slash, and what does a link without it cost?
import { chromium } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
const page = await b.newPage();
for (const p of ['/', '/shop/', '/products/evil-eye-flower-rakhi-blue/', '/about/', '/occasions/raksha-bandhan/']) {
  await page.goto(base + p);
  const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')));
  const noSlash = [...new Set(hrefs.filter((h) => !h.endsWith('/') && !h.includes('#') && !h.includes('?') && !/\.\w+$/.test(h)))];
  console.log(`${p}: ${hrefs.length} internal links, without trailing slash: ${noSlash.length} ${noSlash.slice(0, 6).join(' ')}`);
}
const r = await fetch(base + '/products/pastel-rainbow-rakhi-set', { redirect: 'manual' });
console.log('GET /products/pastel-rainbow-rakhi-set ->', r.status, r.headers.get('location'));
const r2 = await fetch(base + '/cart', { redirect: 'manual' });
console.log('GET /cart ->', r2.status, r2.headers.get('location'));
await b.close();
