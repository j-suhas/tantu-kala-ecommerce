// Device tester: odd shop URLs (old links, typos, hostile text) with JavaScript on
import { chromium, devices } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
let dialogs = 0;
page.on('dialog', (d) => { dialogs++; d.dismiss(); });
const cases = [
  '/shop/jewellery/?type=rakhis',
  '/shop/jewellery/?occasion=raksha-bandhan',
  '/shop/?type=JEWELLERY',
  '/shop/?type=jewellery&type=rakhis',
  '/shop/?type=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E',
  '/shop/?type=jewellery&occasion=diwali&sort=price-asc',
  '/shop/?sort=price-desc&utm_source=ig&fbclid=abc',
  '/shop/?type=' + 'a'.repeat(300),
  '/shop/?type=,,,&occasion=',
  '/shop/#something',
  '/shop?type=jewellery',
];
for (const c of cases) {
  await page.goto(base + c);
  await page.waitForFunction(() => !document.querySelector('astro-island[ssr]')).catch(() => {});
  await page.waitForTimeout(250);
  const cards = await page.locator('[data-shop-grid] [data-slug]:not([hidden])').count();
  const live = await page.getByTestId('live').innerText().catch(() => '(no live)');
  const main = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  const note = (main.match(/(ignored|didn.t recognise|not recognised|couldn.t use|dropped)[^.]*\./i) ?? [''])[0];
  const inj = await page.evaluate(() => !!document.querySelector('main img[src="x"]'));
  console.log(`${c.slice(0, 70)} -> url=${page.url().replace(base, '').slice(0, 60)} cards=${cards} live="${live}" note="${note}" injectedImg=${inj}`);
}
console.log('alert dialogs fired:', dialogs);
await b.close();
