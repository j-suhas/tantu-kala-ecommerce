// look probe 6 (wildcard 1, edge, 412 px): does an honest bag trigger the note? odd saved values in the note wording.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const BASE = 'http://localhost:4371';
const prods = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8')).filter((p) => p.status !== 'sold_out' && p.price);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const falseNotes = [];
for (const p of prods) {
  await page.goto(`${BASE}/products/${p.slug}/`, { waitUntil: 'domcontentloaded' });
  await page.locator('#add-btn').tap();
  await page.waitForTimeout(120);
}
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v1')));
await page.goto(`${BASE}/cart/`, { waitUntil: 'networkidle' });
const honest = await page.evaluate(() => ({ note: document.getElementById('cart-note').innerText, hidden: document.getElementById('cart-note').classList.contains('hidden'), rows: document.querySelectorAll('#cart-items li').length }));
console.log('added', saved.length, 'honest note:', JSON.stringify(honest));

// card quick-add buttons on the home page
const ctx2 = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
const p2 = await ctx2.newPage();
await p2.goto(`${BASE}/`, { waitUntil: 'networkidle' });
const n = await p2.locator('[data-add], .add-to-cart, button[data-slug]').count();
console.log('home add buttons found:', n);
for (let i = 0; i < Math.min(n, 30); i++) { await p2.locator('[data-add], .add-to-cart, button[data-slug]').nth(i).scrollIntoViewIfNeeded().catch(() => {}); await p2.locator('[data-add], .add-to-cart, button[data-slug]').nth(i).click({ force: true }).catch(() => {}); }
await p2.goto(`${BASE}/cart/`, { waitUntil: 'networkidle' });
console.log('after home quick-add:', JSON.stringify(await p2.evaluate(() => ({ note: document.getElementById('cart-note').innerText, rows: document.querySelectorAll('#cart-items li').length }))));

// odd saved values
const odd = [
  { slug: 'flower-rakhi-red-mustard', name: 'Classic Flower Rakhi', qty: 1 },                      // no price
  { slug: 'moti-bracelet-rakhi-terracotta', price: 'abc', qty: 1, name: 'Moti Terracotta' },
  { slug: 'warkari-tilak-rakhi-yellow', price: 1, qty: 1 },                                         // no name, tampered price
  { slug: 'shankh-leaf-rakhi-deep-green', price: 1, qty: 1, name: '<b>Leaf</b> <img src=x onerror=alert(1)>' },
];
const ctx3 = await browser.newContext({ viewport: { width: 412, height: 915 } });
const p3 = await ctx3.newPage();
await p3.addInitScript((b) => localStorage.setItem('tk_cart_v1', JSON.stringify(b)), odd);
await p3.goto(`${BASE}/cart/`, { waitUntil: 'networkidle' });
console.log('odd bag note:\n' + (await p3.evaluate(() => document.getElementById('cart-note').innerText)));
await browser.close();
