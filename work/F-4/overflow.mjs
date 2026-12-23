import { chromium } from '@playwright/test';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 320, height: 640 } });
for (const u of ['/', '/products/flower-rakhi-red-mustard/']) {
  await p.goto('http://127.0.0.1:4391' + u);
  await p.addStyleTag({ content: 'html{font-size:200%}' });
  console.log(u, await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > 321).slice(0, 6).map((e) => e.tagName + '.' + String(e.className).slice(0, 40) + ' right=' + Math.round(e.getBoundingClientRect().right) + ' inHeader=' + !!e.closest('header,footer'))));
}
await b.close();
