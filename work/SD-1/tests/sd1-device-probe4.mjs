// Device probe 4 (SD-1): what of the cart can a finger reach at big text sizes. Evidence script.
// scrollIntoView would also scroll the clipping card, which a user cannot, so only the page scrolls.
import { chromium, devices } from '@playwright/test';

const SITE = 'http://localhost:4361';
const browser = await chromium.launch();
for (const [width, scale] of [[360, 100], [360, 130], [360, 150], [360, 200], [412, 200]]) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width, height: 800 } });
  const p = await ctx.newPage();
  await p.goto(`${SITE}/products/flower-rakhi-red-mustard/`, { waitUntil: 'networkidle' });
  await p.locator('#add-btn').click();
  await p.goto(`${SITE}/cart/`, { waitUntil: 'networkidle' });
  await p.addStyleTag({ content: `html{font-size:${scale}%;scroll-behavior:auto}` });
  await p.waitForTimeout(300);
  const out = [];
  for (const s of ['.qty', '.remove', 'input[name="name"]', 'input[name="phone"]']) {
    out.push(await p.evaluate((s) => {
      const e = document.querySelector(s);
      window.scrollTo(0, e.getBoundingClientRect().top + scrollY - innerHeight / 2);
      const r = e.getBoundingClientRect();
      const c = e.closest('.card').getBoundingClientRect();
      const seen = Math.max(0, Math.min(r.right, c.right, document.documentElement.clientWidth) - r.left);
      return `${s} ${Math.round((100 * seen) / r.width)}%`;
    }, s));
  }
  console.log('REACH', width, `${scale}%`, out.join(', '));
  if (width === 360 && scale === 200) {
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.screenshot({ path: 'test-results-sd1/cart-360-200-viewport.png' });
  }
  await ctx.close();
}
await browser.close();
