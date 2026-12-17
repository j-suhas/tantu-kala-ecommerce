// look probe 7: odd saved bag values (tampered localStorage), what the customer sees
import { chromium } from '@playwright/test';
const BASE = 'http://localhost:4371';
const browser = await chromium.launch();
const odd = [
  { slug: 'flower-rakhi-red-mustard', name: 'Classic Flower Rakhi', qty: 1 },
  { slug: 'moti-bracelet-rakhi-terracotta', price: 'abc', qty: 1, name: 'Moti Terracotta' },
  { slug: 'warkari-tilak-rakhi-yellow', price: 1, qty: 1 },
  { slug: 'shankh-leaf-rakhi-deep-green', price: 1, qty: 1, name: '<b>Leaf</b> <img src=x onerror=alert(1)>' },
];
for (const [label, bag] of [['odd', odd], ['one-missing-price', [odd[0]]], ['no-name', [odd[2]]]]) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.addInitScript((b) => { if (!sessionStorage.getItem('s')) { localStorage.setItem('tk_cart_v1', JSON.stringify(b)); sessionStorage.setItem('s', '1'); } }, bag);
  await page.goto(`${BASE}/cart/`, { waitUntil: 'networkidle' });
  const r = await page.evaluate(() => ({ note: document.getElementById('cart-note').textContent, hidden: document.getElementById('cart-note').className, rows: document.querySelectorAll('#cart-items li').length, empty: !document.getElementById('empty').classList.contains('hidden'), stored: localStorage.getItem('tk_cart_v1') }));
  console.log(label, JSON.stringify(r), 'errors:', JSON.stringify(errs));
  await ctx.close();
}
await browser.close();
