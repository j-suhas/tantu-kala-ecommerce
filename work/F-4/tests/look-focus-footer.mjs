// Tab backwards through the footer: outline colour vs footer fill. Run: TK_UAT_SLOT=6 node work/F-4/tests/look-focus-footer.mjs
import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 360, height: 800 } })).newPage();
await p.goto('http://localhost:4391/about/', { waitUntil: 'networkidle' });
for (let i = 0; i < 8; i++) {
  await p.keyboard.press('Shift+Tab');
  console.log(await p.evaluate(() => {
    const e = document.activeElement; const c = getComputedStyle(e);
    const f = getComputedStyle(document.querySelector('footer.site-footer')).backgroundColor;
    return `${e.textContent.trim().slice(0, 20)} | ${c.outlineWidth} ${c.outlineColor} on ${f}`;
  }));
}
await b.close();
