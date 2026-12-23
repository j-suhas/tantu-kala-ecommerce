// Device tester: Back/Forward (fixed loop) and dimmed-chip explanation. Usage: node behave3.mjs <baseURL>
import { chromium, devices } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
const log = console.log;
const ready = () => page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
const snap = async (tag, wait = 700) => {
  await page.waitForTimeout(wait);
  const cards = await page.locator('[data-shop-grid] [data-slug]:not([hidden])').count();
  const live = await page.getByTestId('live').innerText();
  const sel = await page.locator('.sh-chip[aria-current], .sh-chip[aria-pressed=true]').evaluateAll((as) => as.map((a) => a.textContent.trim()));
  const counts = await page.locator('.sh-chip').evaluateAll((as) => as.map((a) => a.textContent.trim().replace(/\s+/g, ' ')).join(','));
  log(`${tag}: url=${page.url().replace(base, '')} cards=${cards} live="${live}" sel=${JSON.stringify(sel)}\n     chips=${counts}`);
};
await page.goto(base + '/shop/'); await ready();
await page.getByTestId('filter-toggle').click();
await page.getByTestId('chip-type-jewellery').click(); await snap('J');
await page.getByTestId('chip-type-gifts-combos').click(); await snap('J+G');
await page.getByTestId('chip-occasion-raksha-bandhan').click(); await snap('J+G+R');
await page.goBack(); await snap('back1');
await page.goBack(); await snap('back2');
await page.goBack(); await snap('back3 (should be /shop/)');
await page.goForward(); await snap('fwd1');
await page.goForward(); await snap('fwd2');

log('=== dimmed chip');
await page.goto(base + '/shop/'); await ready();
await page.getByTestId('filter-toggle').click();
const why = page.locator('#fb-why');
log('why visible before tap:', await why.isVisible(), JSON.stringify(await why.innerText()), 'role status text:', JSON.stringify(await why.locator('[role=status]').innerText()));
await page.getByTestId('chip-occasion-diwali').click({ force: true });
await page.waitForTimeout(300);
log('after tap: url', page.url().replace(base, ''), 'why text:', JSON.stringify(await why.innerText()), 'focus:', await page.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim().slice(0, 20)));
await page.screenshot({ path: 'work/R1-pages/tests/shots/shop-360-dimmed-tap.png' });
await b.close();
