// Device probe 2 (SD-1): layout, big text, keyboard, screen-reader names. Evidence script.
// Needs: TK_UAT_SLOT=4 node scripts/uat/uat.mjs --ci --offline
import { chromium, webkit, devices } from '@playwright/test';

const SITE = 'http://localhost:4361';
const slug = 'flower-rakhi-red-mustard';
const pin = (ctx, ok = true) => ctx.route('https://api.postalpincode.in/**', (r) =>
  ok ? r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }) : r.abort());
const browser = await chromium.launch();

async function ctxAt(viewport, extra = {}, ok = true) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport, ...extra });
  await pin(ctx, ok);
  return ctx;
}
async function toCart(p) {
  await p.goto(`${SITE}/products/${slug}/`, { waitUntil: 'networkidle' });
  await p.locator('#add-btn').click();
  await p.goto(`${SITE}/cart/`, { waitUntil: 'networkidle' });
}
const overflow = (p) => p.evaluate(() => {
  const w = document.documentElement.clientWidth;
  const out = [...document.querySelectorAll('main *, header *')]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > w + 1 && !e.closest('nav.overflow-x-auto'); })
    .slice(0, 4)
    .map((e) => `${e.tagName.toLowerCase()}#${e.id || ''} "${(e.innerText || e.getAttribute('name') || '').slice(0, 25).replace(/\n/g, ' ')}" right=${Math.round(e.getBoundingClientRect().right)}`);
  return { w, scrollW: document.documentElement.scrollWidth, out };
});

// A. widths x text size
for (const width of [320, 360, 412]) {
  for (const scale of [100, 130, 200]) {
    const ctx = await ctxAt({ width, height: 800 }); const p = await ctx.newPage();
    const big = async () => { await p.addStyleTag({ content: `html{font-size:${scale}%}` }); await p.waitForTimeout(200); };
    const res = {};
    await p.goto(`${SITE}/`, { waitUntil: 'networkidle' }); await big(); res.home = await overflow(p);
    await p.goto(`${SITE}/products/${slug}/`, { waitUntil: 'networkidle' }); await big(); res.product = await overflow(p);
    await toCart(p); await big(); res.cart = await overflow(p);
    await p.fill('input[name="name"]', 'UAT Device');
    await p.fill('input[name="phone"]', '9000000001');
    await p.fill('textarea[name="address"]', '12 Test Lane, Kothrud');
    await p.fill('input[name="pincode"]', '411038');
    await p.waitForFunction(() => document.querySelector('#city').value === 'Pune');
    if (scale === 200 && width === 320) await p.screenshot({ path: 'test-results-sd1/cart-320-200.png', fullPage: true });
    await p.locator('#submit-btn').click(); await p.waitForTimeout(800); res.pay = await overflow(p);
    if (scale === 200 && width === 360) await p.screenshot({ path: 'test-results-sd1/pay-360-200.png', fullPage: true });
    for (const [k, v] of Object.entries(res)) if (v.scrollW > v.w + 1 || v.out.length) console.log('OVERFLOW', width, scale + '%', k, JSON.stringify(v));
    await ctx.close();
  }
}
console.log('layout sweep done');

// B. keyboard on cart page, lookup succeeds or fails
for (const ok of [true, false]) {
  const ctx = await ctxAt({ width: 1366, height: 768 }, { isMobile: false, hasTouch: false }, ok); const p = await ctx.newPage();
  await toCart(p);
  await p.locator('input[name="name"]').focus();
  const order = [];
  const who = () => p.evaluate(() => { const a = document.activeElement; return a.getAttribute('name') || a.id || a.textContent.trim().slice(0, 20) || a.tagName; });
  for (const v of ['UAT Device', '9000000001', '12 Test Lane, Kothrud', '411038']) {
    order.push(await who()); await p.keyboard.type(v); await p.keyboard.press('Tab');
  }
  order.push(await who());
  await p.waitForTimeout(800);
  await p.keyboard.press('Tab'); order.push(await who());
  console.log('TAB lookupOk=', ok, order.join(' > '), '| city=', await p.inputValue('#city'));
  await ctx.close();
}

// C. focus + announcements
{
  const ctx = await ctxAt({ width: 360, height: 800 }); const p = await ctx.newPage();
  await p.goto(`${SITE}/products/${slug}/`, { waitUntil: 'networkidle' });
  console.log('TOAST attrs', await p.evaluate(() => { const t = document.getElementById('toast'); return { role: t.getAttribute('role'), live: t.getAttribute('aria-live') }; }));
  console.log('STICKY hidden-state', await p.evaluate(() => {
    const b = document.getElementById('sticky-bar'); const r = b.getBoundingClientRect();
    return { top: r.top, vh: innerHeight, translated: b.classList.contains('translate-y-full'), btnTabIndex: document.getElementById('sticky-add').tabIndex, visibility: getComputedStyle(b).visibility, ariaHidden: b.getAttribute('aria-hidden') };
  }));
  await toCart(p);
  console.log('CART ARIA\n' + (await p.locator('#cart-items').ariaSnapshot()));
  await p.locator('#submit-btn').click(); await p.waitForTimeout(500);
  console.log('INVALID submit', await p.evaluate(() => ({
    focused: document.activeElement.id || document.activeElement.getAttribute('name') || document.activeElement.tagName,
    ariaInvalid: document.querySelectorAll('[aria-invalid]').length, describedby: document.querySelectorAll('input[aria-describedby]').length,
    firstErrTop: Math.round(document.getElementById('err-name').getBoundingClientRect().top), vh: innerHeight,
  })));
  console.log('FORM ARIA\n' + (await p.locator('#checkout-form').ariaSnapshot()));
  await p.fill('input[name="name"]', 'UAT Device');
  await p.fill('input[name="phone"]', '9000000001');
  await p.fill('textarea[name="address"]', '12 Test Lane, Kothrud');
  await p.fill('input[name="pincode"]', '411038');
  await p.waitForFunction(() => document.querySelector('#city').value === 'Pune');
  await p.locator('#submit-btn').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(800);
  console.log('AFTER submit focus', await p.evaluate(() => document.activeElement.tagName + '#' + document.activeElement.id), 'live regions in pay-section', await p.evaluate(() => document.querySelectorAll('#pay-section [aria-live], #pay-section [role=status], #pay-section [role=alert]').length));
  await ctx.close();
}

// D. landscape phone
{
  const ctx = await ctxAt({ width: 800, height: 360 }); const p = await ctx.newPage();
  await toCart(p);
  console.log('LANDSCAPE header px', await p.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().bottom)), 'of 360');
  await p.fill('input[name="name"]', 'UAT Device');
  await p.fill('input[name="phone"]', '9000000001');
  await p.fill('textarea[name="address"]', '12 Test Lane, Kothrud');
  await p.fill('input[name="pincode"]', '411038');
  await p.waitForFunction(() => document.querySelector('#city').value === 'Pune');
  await p.locator('#submit-btn').click(); await p.waitForTimeout(800);
  console.log('LANDSCAPE phone pay: tap-to-pay visible', await p.locator('#upi-btn').isVisible(), 'qr', await p.locator('#upi-qr').isVisible(), (await p.locator('#upi-btn').getAttribute('href')).replace(/pa=[^&]+/, 'pa=(vpa)'));
  await ctx.close();
}
await browser.close();

// E. iPhone WebKit + Samsung Internet UA smoke
const wk = await webkit.launch();
for (const [label, engine, opts] of [
  ['iphone', wk, { ...devices['iPhone 14'] }],
]) {
  const ctx = await engine.newContext(opts); await pin(ctx); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await toCart(p);
  console.log(label, 'sizes of inputs (px font):', await p.evaluate(() => [...new Set([...document.querySelectorAll('#checkout-form input, #checkout-form textarea, .qty')].map((e) => getComputedStyle(e).fontSize))]), 'errors', errs);
  await ctx.close();
}
await wk.close();
