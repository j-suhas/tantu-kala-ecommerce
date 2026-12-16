// Device probe 1 (SD-1). Evidence script, not part of the suite.
// Needs: TK_UAT_SLOT=4 node scripts/uat/uat.mjs --ci --offline
import { chromium, devices } from '@playwright/test';

const SITE = 'http://localhost:4361';
const FAKE = 'http://localhost:8827';
const state = async () => (await fetch(`${FAKE}/api/state`)).json();
const reset = () => fetch(`${FAKE}/__reset`, { method: 'POST' });
const browser = await chromium.launch();
const slug = 'flower-rakhi-red-mustard';

async function phone(viewport = { width: 360, height: 800 }, extra = {}) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport, ...extra });
  await ctx.route('https://api.postalpincode.in/**', (r) =>
    r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }));
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: SITE });
  return ctx;
}
async function toCart(p) {
  await p.goto(`${SITE}/products/${slug}/`, { waitUntil: 'networkidle' });
  await p.locator('#add-btn').click();
  await p.goto(`${SITE}/cart/`, { waitUntil: 'networkidle' });
}
async function fill(p) {
  await p.fill('input[name="name"]', 'UAT Device');
  await p.fill('input[name="phone"]', '9000000001');
  await p.fill('textarea[name="address"]', '12 Test Lane, Kothrud');
  await p.fill('input[name="pincode"]', '411038');
  await p.waitForFunction(() => document.querySelector('#city').value === 'Pune');
}

// 1. product qty: backspace, then type 3
{
  const ctx = await phone(); const p = await ctx.newPage();
  await p.goto(`${SITE}/products/${slug}/`, { waitUntil: 'networkidle' });
  const q = p.locator('#qty');
  await q.click(); await p.keyboard.press('End'); await p.keyboard.press('Backspace');
  const afterBs = await q.inputValue();
  await p.keyboard.type('3');
  const after3 = await q.inputValue();
  await p.locator('#add-btn').click();
  console.log('QTY product:', { afterBs, after3, cart: await p.evaluate(() => localStorage.getItem('tk_cart_v1')) });
  await ctx.close();
}

// 2. phone paste (real Ctrl+V, so maxlength applies)
for (const text of ['+91 90000 00001', '90000 00001', '+91' + '9000000001', '0' + '9000000001', '91' + '9000000001']) {
  await reset();
  const ctx = await phone(); const p = await ctx.newPage();
  await toCart(p);
  await p.evaluate((t) => navigator.clipboard.writeText(t), text);
  await p.locator('input[name="phone"]').click();
  await p.keyboard.press('Control+V');
  const val = await p.inputValue('input[name="phone"]');
  await p.locator('textarea[name="address"]').click();
  const err = await p.locator('#err-phone').isVisible();
  console.log('PASTE', JSON.stringify(text), '-> field', JSON.stringify(val), 'errorShown', err);
  if (!err) {
    await p.fill('input[name="name"]', 'UAT Device');
    await p.fill('textarea[name="address"]', '12 Test Lane, Kothrud');
    await p.fill('input[name="pincode"]', '411038');
    await p.waitForFunction(() => document.querySelector('#city').value === 'Pune');
    await p.locator('#submit-btn').click();
    await p.waitForTimeout(1500);
    console.log('   recorded Phone cell:', (await state()).orders.map((o) => o.Phone));
  }
  await ctx.close();
}

// 3. offline at submit
{
  await reset();
  const ctx = await phone(); const p = await ctx.newPage();
  await toCart(p); await fill(p);
  await p.waitForTimeout(500);
  await ctx.setOffline(true);
  await p.locator('#submit-btn').click();
  await p.waitForTimeout(1500);
  const seen = await p.locator('#pay-active').innerText();
  console.log('OFFLINE pay screen:', JSON.stringify(seen.slice(0, 120)), 'cart', await p.evaluate(() => localStorage.getItem('tk_cart_v1')));
  await p.locator('#ive-paid').click();
  console.log('OFFLINE after I paid:', JSON.stringify((await p.locator('#placed').innerText()).slice(0, 200)));
  await p.screenshot({ path: 'test-results-sd1/offline-placed.png' });
  await ctx.setOffline(false);
  await p.waitForTimeout(3000);
  const s = await state();
  console.log('OFFLINE rows', s.orders.length, 'emails', s.outbox.length);
  await ctx.close();
}

// 4. after "I've paid", open Cart again
{
  await reset();
  const ctx = await phone(); const p = await ctx.newPage();
  await toCart(p); await fill(p);
  await p.locator('#submit-btn').click();
  await p.locator('#ive-paid').click();
  await p.waitForTimeout(800);
  await p.goto(`${SITE}/`); await p.locator('a[aria-label="Cart"]').click();
  await p.waitForURL('**/cart*'); await p.waitForTimeout(800);
  console.log('REOPEN pay-active visible', await p.locator('#pay-active').isVisible(), JSON.stringify((await p.locator('#pay-active').innerText()).slice(0, 110)));
  console.log('REOPEN sheet status', (await state()).orders.map((o) => o.Status));
  await ctx.close();
}

// 5. slow backend 5 s, dark mode + reduced motion: submit then "I've paid" at once
{
  await reset();
  await fetch(`${FAKE}/__delay?ms=5000`);
  const ctx = await phone({ width: 360, height: 800 }, { colorScheme: 'dark', reducedMotion: 'reduce' }); const p = await ctx.newPage();
  await toCart(p); await fill(p);
  const t = Date.now();
  await p.locator('#submit-btn').click();
  await p.locator('#pay-section').waitFor();
  console.log('SLOW pay screen ms', Date.now() - t);
  await p.locator('#ive-paid').click();
  await p.waitForTimeout(12000);
  console.log('SLOW sheet', (await state()).orders.map((o) => o.Status));
  await fetch(`${FAKE}/__delay?ms=0`);
  await ctx.close();
}
await browser.close();
