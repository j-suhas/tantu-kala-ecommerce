// Probe 7 (tk-test-device, F-3): screenshot after the skip link is used (sticky header vs #main).
import { chromium, devices } from '../../../../node_modules/@playwright/test/index.mjs';
const base = process.argv[2] || 'http://127.0.0.1:4375';
const out = process.argv[3];
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
for (const [name, url] of [['about', '/about/'], ['product', '/products/pastel-rainbow-rakhi/'], ['cart', '/cart/']]) {
  await page.goto(base + url);
  await page.keyboard.press('Tab');
  await page.screenshot({ path: `${out}/skip-focused-${name}.png` });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/skip-after-enter-${name}.png` });
  const r = await page.evaluate(() => {
    const hdr = document.querySelector('header').getBoundingClientRect();
    const h = document.querySelector('main h1, main h2');
    const hb = h && h.getBoundingClientRect();
    return { headerBottom: Math.round(hdr.bottom), headingTop: hb && Math.round(hb.top), headingBottom: hb && Math.round(hb.bottom), heading: h && h.textContent.trim().slice(0, 30) };
  });
  console.log(name, JSON.stringify(r));
}
await browser.close();
