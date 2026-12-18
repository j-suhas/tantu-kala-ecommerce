// Probe: how many ProductCard text parts stick out of the card at various widths and text sizes
import { chromium, devices } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
for (const [w, pct] of [[320, 100], [360, 100], [360, 130], [360, 150], [360, 175], [360, 200], [412, 200], [768, 200]]) {
  const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: w, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(base + '/');
  await page.addStyleTag({ content: `html{font-size:${pct}% !important}` });
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    let n = 0;
    const kinds = new Set();
    document.querySelectorAll('.pcard').forEach((card) => {
      const cb = card.getBoundingClientRect();
      card.querySelectorAll('a, button, .status, .was, .price, span, p, h3').forEach((el) => {
        if (![...el.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim())) return;
        if (el.closest('.sr, .sr-only')) return;
        const cs = getComputedStyle(el);
        if (cs.position === 'absolute' && el.clientWidth <= 1) return;
        const b2 = el.getBoundingClientRect();
        if (b2.width > 1 && b2.right > cb.right + 1) { n++; kinds.add(el.className || el.tagName); }
      });
    });
    return `${n} clipped parts (${[...kinds].join(', ')})`;
  });
  console.log(`${w}px @${pct}%: ${r}`);
  await ctx.close();
}
await b.close();
