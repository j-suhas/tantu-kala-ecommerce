// Device probe 5 (SD-1): core check (2 pieces), wildcard 2 (25 pieces, dark, reduced motion, 5 s
// backend), wildcard 1 (desktop gift sender, offline after submit, SEO basics). Evidence script.
// Needs: TK_UAT_SLOT=4 node scripts/uat/uat.mjs --ci --offline
import { chromium, devices } from '@playwright/test';

const SITE = 'http://localhost:4361';
const FAKE = 'http://localhost:8827';
const state = async () => (await fetch(`${FAKE}/api/state`)).json();
const reset = () => fetch(`${FAKE}/__reset`, { method: 'POST' });
const browser = await chromium.launch();
const slug = 'flower-rakhi-red-mustard';
const pricing = await (await fetch(`${SITE}/pricing.json`)).json();

async function order(label, ctxOpts, qty, delay) {
  await reset();
  await fetch(`${FAKE}/__delay?ms=${delay}`);
  const ctx = await browser.newContext(ctxOpts);
  await ctx.route('https://api.postalpincode.in/**', (r) =>
    r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }));
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${SITE}/`, { waitUntil: 'networkidle' });
  await p.goto(`${SITE}/products/${slug}/`, { waitUntil: 'networkidle' });
  await p.locator('#qty').press('Control+A'); await p.keyboard.type(String(qty));
  await p.locator('#add-btn').click();
  await p.goto(`${SITE}/cart/`, { waitUntil: 'networkidle' });
  const shown = {};
  for (const id of ['subtotal', 'coupon-amount', 'shipping', 'total']) shown[id] = (await p.locator(`#${id}`).innerText()).replace(/\s+/g, ' ');
  await p.fill('input[name="name"]', 'UAT Device');
  await p.fill('input[name="phone"]', '9000000001');
  await p.fill('textarea[name="address"]', '12 Test Lane, Kothrud');
  await p.fill('input[name="pincode"]', '411038');
  await p.fill('textarea[name="note"]', 'custom colour: pastel pink; gift for my brother');
  await p.waitForFunction(() => document.querySelector('#city').value === 'Pune');
  await p.locator('#submit-btn').click();
  await p.locator('#pay-section').waitFor();
  shown.pay = await p.locator('#pay-amount').innerText();
  shown.uri = new URLSearchParams((await p.locator('#upi-btn').getAttribute('href')).split('?')[1]).get('am');
  await p.locator('#ive-paid').click();
  await p.waitForTimeout(delay * 2 + 2000);
  const s = await state();
  const row = s.orders[0] || {};
  console.log(label, 'shown', JSON.stringify(shown));
  console.log(label, 'row', JSON.stringify({ rows: s.orders.length, toPay: row['To Pay (client)'], match: row['Match?'], status: row.Status }), 'outbox', s.outbox.map((m) => m.subject), 'errors', errs);
  await fetch(`${FAKE}/__delay?ms=0`);
  await ctx.close();
}

const item = pricing.products.find((x) => x.slug === slug);
console.log('pricing.json product', JSON.stringify(item), 'coupons', JSON.stringify(pricing.coupons), 'shipping', JSON.stringify(pricing.shipping));
await order('CORE', { ...devices['Pixel 7'] }, 2, 0);
await order('BULK', { ...devices['Pixel 7'], viewport: { width: 360, height: 800 }, colorScheme: 'dark', reducedMotion: 'reduce' }, 25, 5000);

// gift sender on desktop, offline after the pay screen appears vs at submit
{
  await reset();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await ctx.route('https://api.postalpincode.in/**', (r) => r.abort());
  const p = await ctx.newPage();
  await p.goto(`${SITE}/products/${slug}/`, { waitUntil: 'networkidle' });
  await p.locator('#add-btn').click();
  await p.goto(`${SITE}/cart/`, { waitUntil: 'networkidle' });
  await p.fill('input[name="name"]', 'UAT Device');
  await p.fill('input[name="phone"]', '9000000001');
  await p.fill('textarea[name="address"]', '7 Test Road, Indiranagar');
  await p.fill('input[name="pincode"]', '560038');
  await p.locator('input[name="city"]:not([disabled])').waitFor();
  await p.fill('input[name="city"]', 'Bengaluru');
  await p.waitForTimeout(500);
  await ctx.setOffline(true);
  await p.locator('#submit-btn').click();
  await p.waitForTimeout(1500);
  console.log('GIFT desktop offline: pay view', await p.locator('#pay-active').isVisible(), 'QR', await p.locator('#upi-qr').isVisible(), 'rows', (await state()).orders.length);
  await ctx.close();
}

// SEO basics and every sitemap-like path on the pages this run touched
for (const path of ['/', `/products/${slug}/`, '/cart/']) {
  const html = await (await fetch(`${SITE}${path}`)).text();
  console.log('SEO', path, 'h1', (html.match(/<h1[\s>]/g) || []).length, 'title', (html.match(/<title>([^<]*)/) || [])[1], 'canonical', /rel="canonical"/.test(html));
}
const bad = [];
for (const path of ['/', '/about', '/contact', '/shipping-returns', '/cart', ...pricing.products.map((x) => `/products/${x.slug}`)]) {
  const r = await fetch(`${SITE}${path}`, { redirect: 'manual' });
  if (r.status !== 200) bad.push(`${path} ${r.status}`);
}
console.log('URLS non-200:', bad.length ? bad : 'none', 'of', pricing.products.length + 5);
await browser.close();
