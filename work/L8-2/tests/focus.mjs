// L8-2 look: keyboard focus on the links in main, the link preview image and the sitemap.
import { chromium } from '@playwright/test';
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 360, height: 800 } });
await p.goto('http://localhost:4481/terms/');
for (let i = 0; i < 25; i++) {
  await p.keyboard.press('Tab');
  const f = await p.evaluate(() => { const e = document.activeElement; if (!e.closest('main')) return null; const c = getComputedStyle(e); return `${e.textContent.trim()} ${c.outlineStyle} ${c.outlineWidth} ${c.outlineColor}`; });
  if (f) console.log(f);
}
console.log('og image', (await p.request.get('http://localhost:4481/og/default.jpg')).status());
console.log('sitemap', (await (await p.request.get('http://localhost:4481/sitemap-0.xml')).text()).match(/(privacy|terms|shipping-returns)\//g));
await b.close();
