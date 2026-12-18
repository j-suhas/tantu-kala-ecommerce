// F-3 look: pay and thank-you screens, wildcard rounds. Needs `node scripts/uat/uat.mjs --ci --offline` on slot 6
// (site 4381, fake 8847). TK_UAT_SLOT=6 node work/F-3/tests/look-flow.mjs <outDir>
import { chromium, webkit, devices } from 'playwright';
import fs from 'node:fs';
const BASE = 'http://localhost:4381';
const FAKE = 'http://localhost:8847';
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const stub = (page) => page.route('https://api.postalpincode.in/**', (r) => r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }));
const fill = async (page) => {
  await page.fill('input[name="name"]', 'UAT Look');
  await page.fill('input[name="phone"]', '9000000006');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await page.waitForFunction(() => document.querySelector('input[name="city"]')?.value === 'Pune');
};
const reset = () => fetch(FAKE + '/__reset', { method: 'POST' });

// A. Chromium 360: pay + thank-you screens
{
  await reset();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); await stub(page);
  await page.goto(BASE + '/products/moti-bracelet-rakhi-terracotta/', { waitUntil: 'networkidle' });
  await page.locator('.add-to-cart').first().click();
  await page.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
  await fill(page);
  await page.screenshot({ path: out + '/flow-form-360.png', fullPage: true });
  await page.locator('#submit-btn').click();
  await page.locator('#pay-section').waitFor({ state: 'visible' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: out + '/flow-pay-360.png', fullPage: true });
  const fonts = await page.evaluate(() => ({ h2: getComputedStyle(document.querySelector('#pay-heading')).fontFamily, st: document.fonts.status }));
  console.log('pay', JSON.stringify(fonts), 'amount', await page.locator('#pay-amount').innerText());
  await page.locator('#ive-paid').click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: out + '/flow-after-paid-360.png', fullPage: true });
  console.log('state', JSON.stringify((await (await fetch(FAKE + '/api/state')).json()).orders.map((o) => [o['Order Ref'], o['To Pay (client)'], o['Match?'], o.Status])));
  await b.close();
}

// B. wildcard 1: iPhone WebKit 390x844, offline after submit
{
  await reset();
  const b = await webkit.launch();
  const ctx = await b.newContext({ ...devices['iPhone 14'] });
  const page = await ctx.newPage(); await stub(page);
  await page.goto(BASE + '/products/moti-bracelet-rakhi-terracotta/', { waitUntil: 'networkidle' });
  await page.locator('.add-to-cart').first().click();
  await page.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
  await fill(page);
  const fontsWk = await page.evaluate(() => ({ h1: getComputedStyle(document.querySelector('h1')).fontFamily, loaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family) }));
  console.log('webkit fonts', JSON.stringify(fontsWk));
  await ctx.setOffline(true);
  await page.locator('#submit-btn').click();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: out + '/wild1-offline-ios.png' });
  const vis = await page.evaluate(() => ({ pay: getComputedStyle(document.querySelector('#pay-section')).display, err: (document.querySelector('#form-error, [role=alert]')?.textContent || '').trim().slice(0, 120), btn: document.querySelector('#submit-btn').textContent.trim(), dis: document.querySelector('#submit-btn').disabled }));
  console.log('offline ios', JSON.stringify(vis));
  await b.close();
}

// C. wildcard 2: Android 412x915, fake backend delayed 5 s, double-tap submit
{
  await reset();
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const page = await ctx.newPage(); await stub(page);
  await page.route('https://script.google.com/**', async (r) => { await new Promise((x) => setTimeout(x, 5000)); r.continue(); });
  await page.route(FAKE + '/**', async (r) => { if (r.request().method() === 'POST') await new Promise((x) => setTimeout(x, 5000)); r.continue(); });
  await page.goto(BASE + '/products/moti-bracelet-rakhi-terracotta/', { waitUntil: 'networkidle' });
  await page.locator('.add-to-cart').first().click();
  await page.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
  await fill(page);
  const btn = page.locator('#submit-btn');
  await btn.tap(); await btn.tap({ force: true, timeout: 1500 }).catch(() => {});
  await page.waitForTimeout(1200);
  await page.screenshot({ path: out + '/wild2-delay-android.png' });
  console.log('delay btn', JSON.stringify(await page.evaluate(() => ({ txt: document.querySelector('#submit-btn').textContent.trim(), dis: document.querySelector('#submit-btn').disabled, op: getComputedStyle(document.querySelector('#submit-btn')).opacity }))));
  await page.locator('#pay-section').waitFor({ state: 'visible', timeout: 15000 });
  await page.waitForTimeout(500);
  console.log('orders after double tap', (await (await fetch(FAKE + '/api/state')).json()).orders.length);
  // leave and return
  await page.goto(BASE + '/', { waitUntil: 'networkidle' }); await page.goBack({ waitUntil: 'networkidle' });
  await page.screenshot({ path: out + '/wild2-return-android.png' });
  await b.close();
}
console.log('flows done');
