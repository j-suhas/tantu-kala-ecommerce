// Device tester: bytes loaded by first paint (no scrolling) for the main page types at 360 px
import { chromium, devices } from '@playwright/test';
import { statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
for (const p of ['/', '/shop/', '/shop/jewellery/', '/products/evil-eye-flower-rakhi-blue/', '/about/']) {
  const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  const urls = new Set();
  page.on('response', (r) => urls.add(r.url()));
  await page.goto(base + p, { waitUntil: 'networkidle' });
  let n = 0, bytes = 0;
  for (const u of urls) {
    const f = join(process.cwd(), 'dist', decodeURIComponent(new URL(u).pathname));
    if (/\.(webp|jpe?g|png)$/.test(u) && existsSync(f)) { n++; bytes += statSync(f).size; }
  }
  console.log(`${p} first-screen images: ${n}, ${(bytes / 1024).toFixed(0)} KB`);
  await ctx.close();
}
await b.close();
