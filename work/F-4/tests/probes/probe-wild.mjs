// Wildcards (tk-test-device, F-4). Round 1 attack: returning customer, old/odd cart in localStorage, Android 360x800, Fast 3G.
// Round 2 explorer: first-time buyer on iPhone WebKit 390x844 (WebKit has no CDP throttling: not throttled).
import { chromium, webkit, devices } from '../../../../node_modules/@playwright/test/index.mjs';
const base = process.argv[2] || 'http://127.0.0.1:4379';
const out = { attack: [], explorer: {} };

const carts = {
  old99: [{ slug: 'pastel-rainbow-rakhi', name: 'Pastel Rainbow Rakhi', price: 80, qty: 99 }],
  manyLines: Array.from({ length: 30 }, (_, i) => ({ slug: 's' + i, name: 'x' + i, price: 80, qty: 1000 })), // 30,000 pieces
  htmlName: [{ slug: 'a', name: '<img src=x onerror=alert(1)>', price: 80, qty: 1 }],
  junk: '{not json', notArray: '{"a":1}', negative: [{ slug: 'a', name: 'n', price: 80, qty: -5 }],
  stringQty: [{ slug: 'a', name: 'n', price: 80, qty: '3' }], zero: [{ slug: 'a', name: 'n', price: 80, qty: 0 }], fractional: [{ slug: 'a', name: 'n', price: 80, qty: 2.5 }],
};
{
  const b = await chromium.launch();
  for (const [k, v] of Object.entries(carts)) {
    const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
    await ctx.addInitScript(([key, val]) => localStorage.setItem('tk_cart_v1', typeof val === 'string' ? val : JSON.stringify(val)), [k, v]);
    // set the real key
    await ctx.addInitScript(([val]) => localStorage.setItem('tk_cart_v1', typeof val === 'string' ? val : JSON.stringify(val)), [v]);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
    await page.goto(base + '/about/');
    const r = await page.evaluate(() => { const bd = document.getElementById('cart-count'); const l = document.getElementById('cart-link'); const rect = bd.getBoundingClientRect(); return { hidden: bd.hidden, text: bd.textContent, aria: l.getAttribute('aria-label'), badgeRight: +rect.right.toFixed(1), badgeLeft: +rect.left.toFixed(1), vw: innerWidth, overflow: document.documentElement.scrollWidth - innerWidth, injected: !!document.querySelector('header img, footer img') }; });
    out.attack.push({ cart: k, ...r, errs });
    await ctx.close();
  }
  // Fast 3G (1.6 Mbit, 150 ms): returning customer with an old cart; header badge before load; back from cart after clearing
  const ctx = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 800 } });
  await ctx.addInitScript((c) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('tk_cart_v1', JSON.stringify(c)); sessionStorage.setItem('seeded', '1'); } }, carts.old99);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  const t0 = Date.now();
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await page.locator('#cart-count:not([hidden])').waitFor();
  out.attack.push({ fast3g: 'badge shows old cart count', ms: Date.now() - t0, text: await page.locator('#cart-count').textContent() });
  // menu usable while the page is still loading images?
  await page.locator('summary').click();
  out.attack.push({ fast3g: 'menu open before load finished', open: await page.evaluate(() => document.querySelector('details.menu').open), loadedYet: await page.evaluate(() => document.readyState) });
  await page.locator('.menu-panel a', { hasText: 'About' }).click();
  await page.waitForURL('**/about');
  // clear in another tab (different phone is not possible; another tab is the closest) and the badge syncs
  const tab2 = await ctx.newPage();
  await tab2.goto(base + '/contact/');
  await tab2.evaluate(() => localStorage.removeItem('tk_cart_v1'));
  await page.waitForTimeout(500);
  out.attack.push({ crossTabBadgeAfterClearInOtherTab: await page.evaluate(() => ({ hidden: document.getElementById('cart-count').hidden, aria: document.getElementById('cart-link').getAttribute('aria-label') })) });
  await tab2.close();
  // bfcache: add then go to cart then back
  await page.goto(base + '/');
  await page.evaluate(() => localStorage.setItem('tk_cart_v1', JSON.stringify([{ slug: 'p', name: 'p', price: 80, qty: 2 }])));
  await page.goto(base + '/cart/');
  await page.evaluate(() => localStorage.setItem('tk_cart_v1', '[]'));
  await page.goBack();
  await page.waitForTimeout(600);
  out.attack.push({ afterBackWithClearedCart: await page.evaluate(() => ({ hidden: document.getElementById('cart-count').hidden, text: document.getElementById('cart-count').textContent })) });
  await ctx.close();
  await b.close();
}

// Round 2 explorer on WebKit
{
  const b = await webkit.launch();
  const ctx = await b.newContext({ ...devices['iPhone 14'] });
  const page = await ctx.newPage();
  const errs = []; page.on('console', (m) => m.type() === 'error' && errs.push(m.text())); page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  const e = out.explorer;
  e.header = await page.evaluate(() => { const r = document.querySelector('header').getBoundingClientRect(); const s = document.querySelector('summary'); const m = getComputedStyle(s, '::marker'); return { h: r.height, pos: getComputedStyle(document.querySelector('header')).position, summaryDisplay: getComputedStyle(s).display, marker: getComputedStyle(s).listStyleType, w: innerWidth, ov: document.documentElement.scrollWidth - innerWidth }; });
  await page.locator('summary').tap();
  e.menuOpenedByTap = await page.evaluate(() => document.querySelector('details.menu').open);
  e.panel = await page.evaluate(() => [...document.querySelectorAll('.menu-panel a')].map((a) => { const r = a.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return `${a.textContent} ${Math.round(r.width)}x${Math.round(r.height)} reach=${hit === a}`; }));
  e.summaryLabelWhenOpen = await page.locator('summary').innerText();
  // tap About, then footer Contact
  await page.locator('.menu-panel a', { hasText: 'About' }).tap();
  await page.waitForURL('**/about');
  e.afterAbout = await page.evaluate(() => ({ menuOpen: document.querySelector('details.menu').open, crumbs: !!document.querySelector('nav[aria-label*=readcrumb i]') }));
  await page.locator('footer a', { hasText: 'Shipping' }).tap();
  await page.waitForURL('**/shipping-returns');
  e.footerTapWorked = page.url();
  // product page: add to cart then badge
  await page.goto(base + '/products/pastel-rainbow-rakhi/');
  await page.locator('.add-to-cart').first().tap();
  await page.waitForTimeout(300);
  e.badgeAfterAdd = await page.evaluate(() => ({ hidden: document.getElementById('cart-count').hidden, text: document.getElementById('cart-count').textContent }));
  // sticky: scroll and read header top; menu panel over product content
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(300);
  await page.locator('summary').tap();
  e.stickyMenu = await page.evaluate(() => ({ hdrTop: document.querySelector('header').getBoundingClientRect().top, open: document.querySelector('details.menu').open, panelTop: document.querySelector('.menu-panel').getBoundingClientRect().top }));
  e.errors = errs;
  await ctx.close();
  await b.close();
}
console.log(JSON.stringify(out, null, 1));
