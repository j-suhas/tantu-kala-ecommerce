// CART-R look tester: facts the screenshots cannot show. Prints "PROBE {...}" lines.
import { test, expect } from '@playwright/test';
import { FAKE } from '../../../playwright.config.mjs';

const SHOTS = 'work/CART-R/tests/shots';
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const rgb = (s) => (s.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
const ratio = (a, b) => { const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };

async function seed(page, request, plan, extra = []) {
  const pricing = await (await request.get('/pricing.json')).json();
  const avail = pricing.products.filter((p) => p.status === 'available');
  const items = plan.map(([idx, qty]) => {
    const p = avail[idx % avail.length];
    const unit = p.discountPercent > 0 ? Math.ceil(p.price * (1 - p.discountPercent / 100)) : p.price;
    return { slug: p.slug, name: p.name || p.slug, price: unit, qty };
  });
  const all = [...items, ...extra];
  await page.addInitScript((v) => {
    if (!sessionStorage.getItem('seeded')) { localStorage.setItem('tk_cart_v1', JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); }
  }, all);
  return all;
}

test.beforeEach(async ({ request }) => { await request.post(`${FAKE}/__reset`); });

test('placeholder, disabled, ring and banner colours', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await seed(page, request, [[0, 1]]);
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  const rows = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('#checkout-form input, #checkout-form textarea')) {
      if (el.closest('.hidden')) continue;
      const ph = getComputedStyle(el, '::placeholder');
      const cs = getComputedStyle(el);
      let bg = cs.backgroundColor;
      if (bg === 'rgba(0, 0, 0, 0)') bg = getComputedStyle(el.parentElement).backgroundColor;
      out.push({ name: el.name || el.id, placeholder: el.placeholder, phColor: ph.color, phOpacity: ph.opacity, bg, color: cs.color, disabled: el.disabled, fontSize: cs.fontSize });
    }
    const banner = document.querySelector('[class*="banner" i], .cutoff, body > div:first-child');
    const b = banner ? { text: banner.textContent.trim().slice(0, 60), color: getComputedStyle(banner).color, bg: getComputedStyle(banner).backgroundColor } : null;
    return { out, b };
  });
  for (const r of rows.out) console.log('PROBE-PH ' + JSON.stringify({ ...r, ratio: r.placeholder ? ratio(r.phColor, r.bg) : null, textRatio: ratio(r.color, r.bg) }));
  if (rows.b) console.log('PROBE-BANNER ' + JSON.stringify({ ...rows.b, ratio: ratio(rows.b.color, rows.b.bg) }));
});

test('site consistency: header, menu, footer on cart vs shop vs about', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await seed(page, request, [[0, 1]]);
  const grab = async (url) => {
    await page.goto(url);
    return page.evaluate(() => {
      const links = (sel) => [...document.querySelectorAll(sel + ' a')].map((a) => a.textContent.trim().replace(/\s+/g, ' ') + ' -> ' + a.getAttribute('href') + (a.getAttribute('aria-current') ? ' [current]' : ''));
      const head = document.querySelector('header');
      return {
        title: document.title,
        desc: document.querySelector('meta[name=description]')?.content,
        canonical: document.querySelector('link[rel=canonical]')?.href,
        robots: document.querySelector('meta[name=robots]')?.content,
        banner: document.body.firstElementChild?.textContent.trim().slice(0, 80),
        header: links('header'),
        footer: links('footer'),
        crumbs: [...document.querySelectorAll('nav[aria-label*=readcrumb] li')].map((l) => l.textContent.trim()),
        cartLabel: document.querySelector('header [aria-label^=Cart]')?.getAttribute('aria-label'),
        badge: document.querySelector('header .count, header [class*=count]')?.textContent,
        h1: document.querySelector('h1')?.textContent.trim(),
        langAttr: document.documentElement.lang,
        mainCount: document.querySelectorAll('main').length,
        h1Count: document.querySelectorAll('h1').length,
        emptyHref: document.querySelector('#empty a')?.getAttribute('href'),
      };
    });
  };
  const cart = await grab('/cart/');
  const shop = await grab('/shop/');
  const about = await grab('/about/');
  console.log('PROBE-SITE ' + JSON.stringify({ cart, shopTitle: shop.title, shopCanon: shop.canonical, aboutTitle: about.title }, null, 1));
  const norm = (a) => a.map((s) => s.replace(' [current]', ''));
  console.log('PROBE-SITE-HEADER-SAME ' + JSON.stringify({ cartVsShop: JSON.stringify(norm(cart.header)) === JSON.stringify(norm(shop.header)), cartVsAbout: JSON.stringify(norm(cart.header)) === JSON.stringify(norm(about.header)), footerCartShop: JSON.stringify(cart.footer) === JSON.stringify(shop.footer), footerCartAbout: JSON.stringify(cart.footer) === JSON.stringify(about.footer), shopHeader: shop.header }));
});

test('sticky pay bar with the form in view, and what it covers', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await seed(page, request, [[0, 2], [1, 1], [2, 1]]);
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  await page.locator('input[name="phone"]').scrollIntoViewIfNeeded();
  await page.locator('input[name="address"], textarea[name="address"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/look-sticky-form-360.png` });
  const bar = await page.locator('#sticky-pay').boundingBox();
  const header = await page.locator('header').first().boundingBox();
  const hpos = await page.locator('header').first().evaluate((e) => getComputedStyle(e).position + ' / ' + getComputedStyle(e.parentElement).position);
  console.log('PROBE-STICKY ' + JSON.stringify({ bar, header, hpos }));
  // does the bar cover the focused field?
  for (const sel of ['input[name="name"]', 'input[name="phone"]', 'textarea[name="address"]', 'input[name="pincode"]', '#submit-btn']) {
    const loc = page.locator(sel);
    await loc.focus();
    await page.waitForTimeout(200);
    const box = await loc.boundingBox();
    const b = await page.locator('#sticky-pay').boundingBox();
    const hb = await page.locator('header').first().boundingBox();
    console.log('PROBE-FOCUS ' + JSON.stringify({ sel, fieldTop: Math.round(box.y), fieldBottom: Math.round(box.y + box.height), barTop: b && Math.round(b.y), headerBottom: hb && Math.round(hb.y + hb.height), coveredByBar: b ? box.y + box.height > b.y && b.y < 800 : null, coveredByHeader: hb ? box.y < hb.y + hb.height : null }));
  }
});

test('stale cart note and a failed order message, as the customer sees them', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await seed(page, request, [[0, 1]], [{ slug: 'no-such-piece', name: 'Old Piece', price: 1, qty: 1 }]);
  await page.goto('/cart/');
  await expect(page.locator('#cart-note')).toBeVisible();
  await page.locator('#cart-note').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SHOTS}/look-note-360.png` });
  console.log('PROBE-NOTE ' + JSON.stringify(await page.locator('#cart-note').evaluate((e) => ({ text: e.innerText, role: e.getAttribute('role'), bg: getComputedStyle(e).backgroundColor, border: getComputedStyle(e).borderTopWidth }))));
  // failed submit: make the fake script refuse
  await page.route(`${FAKE}/**`, (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
  await page.fill('input[name="name"]', 'UAT Look');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await page.fill('input[name="city"]', 'Pune');
  await page.locator('#submit-btn').click();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${SHOTS}/look-fail-360.png`, fullPage: true });
  console.log('PROBE-FAIL ' + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role=alert],[role=status]')].filter((e) => e.getClientRects().length).map((e) => ({ id: e.id, text: e.innerText.slice(0, 160), color: getComputedStyle(e).color })))));
});
