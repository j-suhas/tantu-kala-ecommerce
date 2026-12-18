import { chromium, devices } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
await page.goto(base + '/shop/');
await page.waitForTimeout(800);
const r = await page.evaluate(() => {
  const chip = [...document.querySelectorAll('a')].find((a) => /^Rakhis\s*26/.test(a.textContent.trim()));
  const chain = [];
  for (let e = chip; e && e !== document.body; e = e.parentElement) {
    const cs = getComputedStyle(e);
    const bb = e.getBoundingClientRect();
    chain.push(`${e.tagName.toLowerCase()}.${(e.className || '').toString().slice(0, 30)} h=${Math.round(bb.height)} y=${Math.round(bb.top + scrollY)} disp=${cs.display} vis=${cs.visibility} ov=${cs.overflow} cv=${cs.contentVisibility} cp=${cs.clipPath} op=${cs.opacity} hidden=${e.hidden}`);
  }
  return chain;
});
console.log(r.join('\n'));
await page.screenshot({ path: 'work/R1-pages/tests/shots/shop-360-top.png' });
await b.close();
