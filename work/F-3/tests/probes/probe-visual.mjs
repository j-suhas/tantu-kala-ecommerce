// Probe 9 (tk-test-device, F-3): wildcard visual round. Screenshots + tap-target sizes (Floor: < 44 px) + text cut/overflow.
import { chromium, devices } from '../../../../node_modules/@playwright/test/index.mjs';
const base = process.argv[2] || 'http://127.0.0.1:4375';
const out = process.argv[3];
const browser = await chromium.launch();
for (const [label, vp] of [['412', { width: 412, height: 915 }], ['360', { width: 360, height: 800 }]]) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: vp });
  const page = await ctx.newPage();
  for (const [name, url] of [['home', '/'], ['product', '/products/pastel-rainbow-rakhi/'], ['cart', '/cart/'], ['contact', '/contact/']]) {
    if (name === 'cart') { await page.goto(base + '/products/pastel-rainbow-rakhi/'); await page.locator('.add-to-cart').first().click(); }
    await page.goto(base + url);
    await page.waitForTimeout(600);
    if (label === '412') await page.screenshot({ path: `${out}/vis-${label}-${name}.png`, fullPage: name === 'cart' });
    const r = await page.evaluate(() => {
      const small = [];
      for (const e of document.querySelectorAll('a, button, input, select, textarea, summary')) {
        const b = e.getBoundingClientRect(); const cs = getComputedStyle(e);
        if (b.width === 0 || b.height === 0 || cs.visibility === 'hidden' || e.closest('.hidden')) continue;
        if (e.type === 'hidden' || e.type === 'radio' || e.type === 'checkbox') continue;
        if (b.height < 44 || b.width < 44) small.push(`${e.tagName.toLowerCase()} "${(e.textContent || e.getAttribute('aria-label') || e.name || '').trim().slice(0, 22)}" ${Math.round(b.width)}x${Math.round(b.height)}`);
      }
      const clipped = [];
      for (const e of document.querySelectorAll('h1,h2,h3,p,span,a,button,label')) { if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') clipped.push(e.tagName + ' ' + e.textContent.trim().slice(0, 25)); }
      return { small: small.slice(0, 12), nSmall: small.length, clipped };
    });
    console.log(label, name, JSON.stringify(r));
  }
  await ctx.close();
}
await browser.close();
