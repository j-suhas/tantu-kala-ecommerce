// look probe 2: pay-screen focus ring, errors in view, stale note after order, bag-changed note position,
// thank-you after reload, toast. Slot 5: site 4371.
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const BASE = 'http://localhost:4371';
const OUT = 'work/FIX-1/tests/shots';
fs.mkdirSync(OUT, { recursive: true });
const HIDE = 'astro-dev-toolbar{display:none!important}';
const stale = [
  { slug: 'flower-rakhi-red-mustard', name: 'Classic Flower Rakhi — Deep Red & Mustard', price: 100, qty: 2, image: 'x' },
  { slug: 'ghost-rakhi', name: 'Ghost Rakhi', price: 50, qty: 1, image: 'x' },
];
const browser = await chromium.launch();
const out = {};

async function newPage(w = 360, h = 800) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.route('https://api.postalpincode.in/**', (r) => r.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }));
  return { ctx, page };
}
async function fill(page, name = 'UAT Look') {
  await page.fill('input[name="name"]', name);
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await page.waitForFunction(() => document.querySelector('input[name="city"]').value === 'Pune');
}

// A. rows at 150% / 200% (element shots) at 360
for (const pct of [100, 150, 200]) {
  const { ctx, page } = await newPage();
  await page.addInitScript((b) => { if (!sessionStorage.getItem('s')) { localStorage.setItem('tk_cart_v1', JSON.stringify(b)); sessionStorage.setItem('s', '1'); } }, [
    { slug: 'moti-bracelet-rakhi-terracotta', name: 'Moti Crochet Bracelet Rakhi — Terracotta & Ivory', price: 126, qty: 3, image: 'x' },
    { slug: 'flower-rakhi-red-mustard', name: 'Classic Flower Rakhi — Deep Red & Mustard', price: 72, qty: 1, image: 'x' },
  ]);
  await page.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: `${HIDE} html{font-size:${pct}%} #sticky-pay{display:none!important}` });
  await page.locator('#cart-items').screenshot({ path: `${OUT}/rows-360-${pct}.png` });
  await ctx.close();
}

// B. errors: empty form, tap Place order, see where focus lands and what is visible
{
  const { ctx, page } = await newPage();
  await page.addInitScript((b) => { localStorage.setItem('tk_cart_v1', JSON.stringify(b)); }, [
    { slug: 'flower-rakhi-red-mustard', name: 'Classic Flower Rakhi — Deep Red & Mustard', price: 72, qty: 1, image: 'x' }]);
  await page.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.fill('input[name="name"]', 'U');
  await page.locator('#submit-btn').scrollIntoViewIfNeeded();
  await page.locator('#submit-btn').tap();
  await page.waitForTimeout(800);
  out.errors = await page.evaluate(() => {
    const a = document.activeElement;
    const r = a.getBoundingClientRect();
    const sticky = document.getElementById('sticky-pay').getBoundingClientRect();
    return { active: a.name || a.id, top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight, stickyTop: Math.round(sticky.top),
      invalid: a.getAttribute('aria-invalid'), describedby: a.getAttribute('aria-describedby'),
      errText: document.getElementById('err-name').innerText, errColor: getComputedStyle(document.getElementById('err-name')).color,
      errs: [...document.querySelectorAll('[id^=err-]')].filter((e) => !e.classList.contains('hidden')).map((e) => e.id + ': ' + e.innerText) };
  });
  await page.screenshot({ path: `${OUT}/errors-360.png` });
  await ctx.close();
}

// C. bag changed under the page (same-tab write: no storage event), customer at the bottom of the form
{
  const { ctx, page } = await newPage();
  await page.addInitScript((b) => { if (!sessionStorage.getItem('s')) { localStorage.setItem('tk_cart_v1', JSON.stringify(b)); sessionStorage.setItem('s', '1'); } }, [
    { slug: 'flower-rakhi-red-mustard', name: 'Classic Flower Rakhi — Deep Red & Mustard', price: 72, qty: 1, image: 'x' }]);
  await page.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await fill(page);
  await page.evaluate(() => { const c = JSON.parse(localStorage.getItem('tk_cart_v1')); c[0].qty = 4; localStorage.setItem('tk_cart_v1', JSON.stringify(c)); });
  await page.locator('#submit-btn').scrollIntoViewIfNeeded();
  await page.locator('#submit-btn').tap();
  await page.waitForTimeout(800);
  out.changed = await page.evaluate(() => {
    const n = document.getElementById('cart-note').getBoundingClientRect();
    return { noteText: document.getElementById('cart-note').innerText, noteTop: Math.round(n.top), noteBottom: Math.round(n.bottom), scrollY: Math.round(scrollY), vh: innerHeight, total: document.getElementById('total').innerText, rows: document.querySelectorAll('#cart-items li').length, qty: document.querySelector('.qty')?.value, paySectionHidden: document.getElementById('pay-section').classList.contains('hidden') };
  });
  await page.screenshot({ path: `${OUT}/bag-changed-360.png` });
  await ctx.close();
}

// D. order with a stale note, keyboard submit (ring) and tap submit (ring?), stale note on pay screen, reload thank-you
for (const mode of ['keyboard', 'tap']) {
  const { ctx, page } = await newPage();
  await page.addInitScript((b) => { if (!sessionStorage.getItem('s')) { localStorage.setItem('tk_cart_v1', JSON.stringify(b)); sessionStorage.setItem('s', '1'); } }, stale);
  await page.goto(BASE + '/cart/', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await fill(page);
  if (mode === 'keyboard') { await page.locator('#submit-btn').focus(); await page.keyboard.press('Enter'); }
  else await page.locator('#submit-btn').tap();
  await page.waitForSelector('#pay-section:not(.hidden)');
  await page.waitForTimeout(800);
  out['pay_' + mode] = await page.evaluate(() => {
    const a = document.activeElement;
    const cs = getComputedStyle(a);
    const h = a.getBoundingClientRect();
    const n = document.getElementById('cart-note');
    return { active: a.id || a.tagName, focusVisible: a.matches(':focus-visible'), outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor, rect: [Math.round(h.left), Math.round(h.top), Math.round(h.width), Math.round(h.height)], scrollY: Math.round(scrollY), vh: innerHeight,
      noteVisible: !n.classList.contains('hidden'), noteText: n.innerText };
  });
  await page.screenshot({ path: `${OUT}/pay-${mode}-360.png` });
  if (mode === 'tap') {
    await page.locator('#ive-paid').tap();
    await page.waitForTimeout(500);
    out.thanks_note = await page.evaluate(() => ({ noteVisible: !document.getElementById('cart-note').classList.contains('hidden') }));
    await page.reload({ waitUntil: 'networkidle' });
    await page.addStyleTag({ content: HIDE });
    await page.waitForTimeout(500);
    out.reload = await page.evaluate(() => ({ placed: !document.getElementById('placed').classList.contains('hidden'), payActive: !document.getElementById('pay-active').classList.contains('hidden'), scrollY: Math.round(scrollY), active: document.activeElement.id || document.activeElement.tagName, summary: document.getElementById('placed-summary').innerText }));
    await page.screenshot({ path: `${OUT}/thanks-reload-360.png` });
  }
  await ctx.close();
}

// E. toast on a product page, long name
{
  const { ctx, page } = await newPage();
  await page.goto(BASE + '/products/moti-bracelet-rakhi-terracotta/', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE });
  await page.locator('#add-btn').tap();
  await page.waitForTimeout(500);
  out.toast = await page.evaluate(() => { const t = document.getElementById('toast'); const r = t.getBoundingClientRect(); const cs = getComputedStyle(t); return { text: t.innerText, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], vw: innerWidth, vh: innerHeight, color: cs.color, bg: cs.backgroundColor, radius: cs.borderRadius, role: t.getAttribute('role') }; });
  await page.screenshot({ path: `${OUT}/toast-360.png` });
  await page.waitForTimeout(2500);
  out.toastAfter = await page.evaluate(() => ({ text: document.getElementById('toast').innerText, opacity: getComputedStyle(document.getElementById('toast')).opacity }));
  const link = await page.evaluate(() => document.getElementById('cart-link').getAttribute('aria-label'));
  out.cartLabel = link;
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/probe2.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
