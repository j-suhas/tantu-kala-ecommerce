// Probe: which text elements are clipped inside ProductCard at 200% text, 360 px
import { chromium, devices } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
for (const path of ['/', '/shop/', '/products/evil-eye-flower-rakhi-blue/']) {
  const page = await ctx.newPage();
  await page.goto(base + path);
  await page.addStyleTag({ content: 'html{font-size:200% !important}' });
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.pcard').forEach((card, i) => {
      const cb = card.getBoundingClientRect();
      card.querySelectorAll('*').forEach((el) => {
        if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
        const b = el.getBoundingClientRect();
        const clipRight = b.right > cb.right + 1 || el.scrollWidth > el.clientWidth + 1;
        if (clipRight) out.push(`card${i} ${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]} "${el.textContent.trim().slice(0, 18)}" right=${Math.round(b.right)} cardRight=${Math.round(cb.right)} sw=${el.scrollWidth} cw=${el.clientWidth} ov=${getComputedStyle(el).overflow}`);
      });
      const cs = getComputedStyle(card);
      if (i === 0) out.push(`card overflow=${cs.overflow} cls=${card.className}`);
    });
    return out.slice(0, 14);
  });
  console.log(path + '\n  ' + r.join('\n  '));
  await page.close();
}
await b.close();
