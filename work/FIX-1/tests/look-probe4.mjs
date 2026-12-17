// look probe 4: is any row text cut off at the card edge at large text? (all names in the catalogue, 360 and 412)
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const BASE = 'http://localhost:4371';
const OUT = 'work/FIX-1/tests/shots';
const prods = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8')).filter((p) => p.status !== 'sold_out' && p.price);
const browser = await chromium.launch();
const bad = [];
for (const [w, h] of [[360, 800], [412, 915]]) {
  for (const pct of [150, 200]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const items = prods.map((p) => ({ slug: p.slug, name: p.name, price: p.price, qty: 1, image: 'x' }));
    await page.addInitScript((b) => { localStorage.setItem('tk_cart_v1', JSON.stringify(b)); }, items);
    await page.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: `astro-dev-toolbar{display:none!important} html{font-size:${pct}%}` });
    const r = await page.evaluate(() => [...document.querySelectorAll('#cart-items li')].map((li) => {
      const card = li.getBoundingClientRect();
      const out = [];
      for (const el of li.querySelectorAll('p,input,button,img')) {
        const range = document.createRange(); range.selectNodeContents(el);
        const rects = el.tagName === 'P' ? [...range.getClientRects()] : [el.getBoundingClientRect()];
        const right = Math.max(...rects.map((x) => x.right)); const left = Math.min(...rects.map((x) => x.left));
        if (right > card.right - 1 || left < card.left + 1) out.push(el.tagName + ':' + (el.textContent || el.className).slice(0, 30) + ' right ' + Math.round(right) + ' card ' + Math.round(card.right));
      }
      return { name: li.querySelector('p').textContent, out };
    }).filter((x) => x.out.length));
    if (r.length) bad.push({ w, pct, r });
    if (w === 360 && pct === 200) await page.screenshot({ path: `${OUT}/rows-all-360-200.png`, fullPage: false });
    await ctx.close();
  }
}
await browser.close();
console.log(JSON.stringify(bad, null, 1) || 'none');
fs.writeFileSync(`${OUT}/probe4.json`, JSON.stringify(bad, null, 1));
