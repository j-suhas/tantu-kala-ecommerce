// Screenshots of home, a product page and the cart at 360 px. Usage: node work/F-3/shots.mjs <baseUrl>
import { chromium } from 'playwright';
const base = process.argv[2] ?? 'http://localhost:4331';
const BAG = [{ slug: 'moti-bracelet-rakhi-terracotta', name: 'Moti Crochet Bracelet Rakhi', price: 126, qty: 2, image: 'x' }];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 1 });
await ctx.addInitScript((bag) => localStorage.setItem('tk_cart_v1', JSON.stringify(bag)), BAG);
const p = await ctx.newPage();
for (const [n, u] of [['home', '/'], ['product', '/products/moti-bracelet-rakhi-terracotta/'], ['cart', '/cart/']]) {
  await p.goto(base + u, { waitUntil: 'networkidle' });
  await p.screenshot({ path: `work/F-3/shots/${n}-360.png`, fullPage: false });
  console.log(n, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
}
await b.close();
