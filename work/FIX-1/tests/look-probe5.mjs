// look probe 5: picture of a clipped row (360 px, 200% text) and the "0" badge
import { chromium } from '@playwright/test';
const BASE = 'http://localhost:4371';
const OUT = 'work/FIX-1/tests/shots';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
await page.addInitScript((b) => { localStorage.setItem('tk_cart_v1', JSON.stringify(b)); }, [
  { slug: 'triple-flower-garland-rakhi', name: 'Flower Garland Rakhi — Maroon & Yellow', price: 179, qty: 1, image: 'x' },
]);
await page.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
await page.addStyleTag({ content: 'astro-dev-toolbar{display:none!important} html{font-size:200%} #sticky-pay{display:none!important}' });
const slug = await page.evaluate(() => document.querySelector('#cart-items li .qty')?.dataset.slug ?? null);
console.log('row present, slug:', slug);
await page.locator('#cart-items li').first().screenshot({ path: `${OUT}/clipped-row-360-200.png` });
await browser.close();
