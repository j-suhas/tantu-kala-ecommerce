// Device tester: longest transition / animation duration left under prefers-reduced-motion: reduce
import { chromium, devices } from '@playwright/test';
const base = process.argv[2] ?? 'http://localhost:4375';
const b = await chromium.launch();
for (const rm of ['no-preference', 'reduce']) {
  const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 }, reducedMotion: rm });
  for (const p of ['/', '/shop/', '/products/evil-eye-flower-rakhi-blue/', '/contact/']) {
    const page = await ctx.newPage();
    await page.goto(base + p);
    const r = await page.evaluate(() => {
      let maxT = 0, maxA = 0, who = '';
      document.querySelectorAll('*').forEach((e) => {
        const cs = getComputedStyle(e);
        for (const d of cs.transitionDuration.split(',')) { const v = parseFloat(d); if (v > maxT) { maxT = v; who = `${e.tagName.toLowerCase()}.${(e.className || '').toString().split(' ')[0]} ${cs.transitionProperty.slice(0, 30)}`; } }
        for (const d of cs.animationDuration.split(',')) { const v = parseFloat(d); if (v > maxA && cs.animationName !== 'none') maxA = v; }
      });
      return `maxTransition=${maxT}s (${who}) maxAnimation=${maxA}s`;
    });
    console.log(rm, p, r);
    await page.close();
  }
  await ctx.close();
}
await b.close();
