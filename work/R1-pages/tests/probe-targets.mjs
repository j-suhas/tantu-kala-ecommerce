// Sanity probe: smallest interactive elements per page (proves the measure script sees them)
import { chromium, devices } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
for (const p of ['/', '/shop/', '/products/evil-eye-flower-rakhi-blue/', '/contact/', '/about/']) {
  const page = await ctx.newPage();
  await page.goto(base + p);
  await page.waitForTimeout(600);
  const r = await page.evaluate(() => {
    const els = [...document.querySelectorAll('a[href], button, input, select, summary')].filter((e) => {
      const d = e.closest('details:not([open])');
      if (d && !(e.tagName === 'SUMMARY' && e.parentElement === d)) return false;
      const b = e.getBoundingClientRect();
      return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden';
    });
    const rows = els.map((e) => { const b = e.getBoundingClientRect(); return { t: `${e.tagName.toLowerCase()} ${(e.textContent || '').trim().slice(0, 20)}`, w: Math.round(b.width), h: Math.round(b.height) }; });
    rows.sort((a, b) => a.h - b.h);
    return { n: rows.length, min: rows.slice(0, 4) };
  });
  console.log(p, JSON.stringify(r));
  await page.close();
}
await b.close();
