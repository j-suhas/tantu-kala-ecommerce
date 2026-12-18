// Probe: ProductCard "product" look in a 2-up grid at 200% text, 360 px
import { chromium, devices } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
await page.goto(base + '/');
await page.addStyleTag({ content: 'html{font-size:200% !important}' });
await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } });
await page.waitForTimeout(400);
const r = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('article, .card, [data-product-card], li')].filter((e) => e.querySelector('img') && e.querySelector('a') && /Add/.test(e.textContent));
  return cards.slice(0, 4).map((c) => { const b = c.getBoundingClientRect(); const p = c.parentElement; const pb = p.getBoundingClientRect(); return `${c.tagName}.${(c.className || '').toString().slice(0, 25)} x=${Math.round(b.left)} w=${Math.round(b.width)} right=${Math.round(b.right)} | parent ${p.tagName}.${(p.className || '').toString().slice(0, 25)} x=${Math.round(pb.left)} w=${Math.round(pb.width)} gridcols=${getComputedStyle(p).gridTemplateColumns}`; });
});
console.log(r.join('\n'));
const grid = page.locator('text=Add').first();
await grid.scrollIntoViewIfNeeded();
await page.screenshot({ path: 'work/R1-pages/tests/shots/home-360-200pct-cards.png' });
await b.close();
