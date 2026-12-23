// Screenshots of the built site in slices. Run: node work/R1-pages/tests/shots.mjs <width> [pageKey...]
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const BASE = 'http://127.0.0.1:4381';
const PAGES = {
  home: '/',
  shop: '/shop/',
  jewellery: '/shop/jewellery/',
  diwali: '/occasions/diwali/',
  product: '/products/crescent-evil-eye-rakhi-navy/',
  soldout: '/products/pastel-flower-rakhi-blue/',
  about: '/about/',
  contact: '/contact/',
  notfound: '/no-such-page/',
};
const w = Number(process.argv[2] || 360);
const keys = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(PAGES);
const out = 'work/R1-pages/tests/shots';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const k of keys) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(BASE + PAGES[k], { waitUntil: 'load' });
  // scroll to load lazy images
  const h0 = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h0; y += 500) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(60); }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))); });
  await page.waitForTimeout(300);
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  const slice = w >= 700 ? 1500 : 1400;
  let n = 0;
  for (let y = 0; y < h; y += slice) {
    await page.screenshot({ path: `${out}/${k}-${w}-${n++}.png`, fullPage: true, clip: { x: 0, y, width: w, height: Math.min(slice, h - y) } });
  }
  console.log(k, w, 'height', h, 'slices', n);
  await ctx.close();
}
await browser.close();
