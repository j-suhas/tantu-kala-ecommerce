// CART-R look tester: screenshots of every cart state at 360 and 768, plus computed contrast and font facts.
// Run (from the repo root): TK_UAT_SLOT=6 npx playwright test --config work/CART-R/tests/pw-look.config.mjs --project=android-small
// Output: work/CART-R/tests/shots/look-*.png and "LOOK {...}" lines.
import { test, expect } from '@playwright/test';
import { FAKE } from '../../../playwright.config.mjs';

const SHOTS = 'work/CART-R/tests/shots';
const WIDTHS = [360, 768];

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) => {
    const pin = route.request().url();
    if (pin.includes('411038')) {
      return route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] });
    }
    return route.fulfill({ json: [{ Status: 'Error', PostOffice: null }] });
  });
});

async function seed(page, request, plan) {
  const pricing = await (await request.get('/pricing.json')).json();
  const avail = pricing.products.filter((p) => p.status === 'available');
  const items = plan.map(([idx, qty]) => {
    const p = avail[idx % avail.length];
    const unit = p.discountPercent > 0 ? Math.ceil(p.price * (1 - p.discountPercent / 100)) : p.price;
    return { slug: p.slug, name: p.name || p.slug, price: unit, qty };
  });
  await page.addInitScript((v) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('tk_cart_v1', JSON.stringify(v));
      sessionStorage.setItem('seeded', '1');
    }
  }, items);
  return items;
}

// WCAG contrast helpers run inside the page: effective background walks up the ancestors and composites alpha.
const AUDIT = () => {
  const parse = (s) => {
    const m = s.match(/[\d.]+/g) || [];
    return { r: +m[0], g: +m[1], b: +m[2], a: m[3] === undefined ? 1 : +m[3] };
  };
  const over = (top, bot) => ({
    r: top.r * top.a + bot.r * (1 - top.a),
    g: top.g * top.a + bot.g * (1 - top.a),
    b: top.b * top.a + bot.b * (1 - top.a),
    a: 1,
  });
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => {
    const chain = [];
    for (let n = el; n; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c.a > 0) chain.push(c);
      if (c.a === 1) break;
    }
    let base = { r: 250, g: 243, b: 231, a: 1 };
    for (let i = chain.length - 1; i >= 0; i--) base = over(chain[i], base);
    return base;
  };
  const out = [];
  const root = document.querySelector('main') || document.body;
  const scope = [root, document.querySelector('footer'), document.querySelector('header')].filter(Boolean);
  const seen = new Set();
  for (const sc of scope) {
    const w = document.createTreeWalker(sc, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      const txt = t.textContent.replace(/\s+/g, ' ').trim();
      if (!txt) continue;
      const el = t.parentElement;
      if (seen.has(el) || !el.getClientRects().length) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      // skip elements inside an ancestor with display none
      let hidden = false;
      for (let n = el; n; n = n.parentElement) if (getComputedStyle(n).display === 'none') { hidden = true; break; }
      if (hidden) continue;
      seen.add(el);
      const bg = bgOf(el);
      let fg = parse(cs.color);
      let op = 1;
      for (let n = el; n; n = n.parentElement) op *= +getComputedStyle(n).opacity;
      fg = over({ ...fg, a: fg.a * op }, bg);
      const size = parseFloat(cs.fontSize);
      const bold = parseInt(cs.fontWeight, 10) >= 700;
      const large = size >= 24 || (size >= 18.66 && bold);
      const r = ratio(fg, bg);
      out.push({
        text: txt.slice(0, 40), tag: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : ''),
        size, weight: cs.fontWeight, ratio: Math.round(r * 100) / 100, need: large ? 3 : 4.5,
        fail: r < (large ? 3 : 4.5), deco: cs.textDecorationLine,
      });
    }
  }
  return out;
};

async function shoot(page, name, opts = {}) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${SHOTS}/look-${name}.png`, fullPage: true, ...opts });
}

async function audit(page, label) {
  const rows = await page.evaluate(AUDIT);
  const fails = rows.filter((r) => r.fail);
  const min = rows.reduce((m, r) => (r.ratio / r.need < m.ratio / m.need ? r : m), rows[0]);
  console.log('LOOK-AUDIT ' + JSON.stringify({ label, runs: rows.length, fails, tightest: min }));
  return rows;
}

for (const w of WIDTHS) {
  test.describe(`width ${w}`, () => {
    test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: w, height: w === 360 ? 800 : 1024 }); });

    test('empty cart', async ({ page }) => {
      await page.goto('/cart/');
      await expect(page.locator('#empty')).toBeVisible();
      await shoot(page, `empty-${w}`);
      await audit(page, `empty-${w}`);
    });

    test('one item', async ({ page, request }) => {
      await seed(page, request, [[0, 1]]);
      await page.goto('/cart/');
      await expect(page.locator('#cart-section')).toBeVisible();
      await shoot(page, `one-${w}`);
      await audit(page, `one-${w}`);
    });

    test('three items with coupon, plus validation errors', async ({ page, request }) => {
      await seed(page, request, [[0, 2], [1, 1], [2, 1]]);
      await page.goto('/cart/');
      await expect(page.locator('#coupon-row')).toBeVisible();
      await shoot(page, `three-${w}`);
      await audit(page, `three-${w}`);
      await page.locator('#submit-btn').click();
      await expect(page.locator('#err-name')).toBeVisible();
      await shoot(page, `errors-${w}`);
      await audit(page, `errors-${w}`);
    });

    test('pin hints found and not found', async ({ page, request }) => {
      await seed(page, request, [[0, 1]]);
      await page.goto('/cart/');
      await page.fill('input[name="pincode"]', '411038');
      await expect(page.locator('#pin-hint')).toBeVisible();
      await page.locator('#pin-hint').scrollIntoViewIfNeeded();
      await page.locator('#checkout-form').screenshot({ path: `${SHOTS}/look-pin-found-${w}.png` });
      await audit(page, `pin-found-${w}`);
      await page.fill('input[name="pincode"]', '999999');
      await expect(page.locator('#pin-hint')).toBeVisible();
      await page.waitForTimeout(800);
      await page.locator('#checkout-form').screenshot({ path: `${SHOTS}/look-pin-notfound-${w}.png` });
      await audit(page, `pin-notfound-${w}`);
      console.log('LOOK-HINT ' + JSON.stringify({ w, text: await page.locator('#pin-hint').innerText(), color: await page.locator('#pin-hint').evaluate((e) => getComputedStyle(e).color) }));
    });

    test('pay screen and thank-you', async ({ page, request }) => {
      await seed(page, request, [[0, 2], [1, 1], [2, 1]]);
      await page.goto('/cart/');
      await page.fill('input[name="name"]', 'UAT Look');
      await page.fill('input[name="phone"]', '9000000001');
      await page.fill('[name="address"]', '12 Test Lane, Kothrud');
      await page.fill('input[name="pincode"]', '411038');
      await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
      await page.locator('#submit-btn').click();
      await expect(page.locator('#pay-section')).toBeVisible();
      await page.waitForTimeout(800);
      await shoot(page, `pay-${w}`);
      await audit(page, `pay-${w}`);
      await page.locator('#ive-paid').click();
      await expect(page.locator('#placed')).toBeVisible();
      await shoot(page, `thanks-${w}`);
      await audit(page, `thanks-${w}`);
    });
  });
}

test('sticky pay bar on a phone (viewport shot, not full page)', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await seed(page, request, [[0, 2], [1, 1], [2, 1]]);
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/look-sticky-360.png` });
  const bar = await page.locator('#sticky-pay').boundingBox();
  console.log('LOOK-STICKY ' + JSON.stringify(bar));
  await audit(page, 'sticky-360');
});

test('family: fonts and tokens on cart vs shop vs product', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const pricing = await (await request.get('/pricing.json')).json();
  const slug = pricing.products.find((p) => p.status === 'available').slug;
  await seed(page, request, [[0, 1]]);
  const facts = {};
  for (const [name, url] of [['cart', '/cart/'], ['shop', '/shop/'], ['product', `/product/${slug}/`], ['home', '/']]) {
    const res = await page.goto(url);
    await page.waitForLoadState('networkidle');
    facts[name] = await page.evaluate(() => {
      const h1 = document.querySelector('h1');
      const loaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '') + ' ' + f.weight);
      const btn = document.querySelector('main a[class], main button');
      return {
        h1Font: h1 && getComputedStyle(h1).fontFamily, h1Size: h1 && getComputedStyle(h1).fontSize, h1Color: h1 && getComputedStyle(h1).color,
        bodyFont: getComputedStyle(document.body).fontFamily, bodyBg: getComputedStyle(document.body).backgroundColor, bodyColor: getComputedStyle(document.body).color,
        loaded, headerHtml: document.querySelector('header')?.outerHTML.length, footerHtml: document.querySelector('footer')?.outerHTML.length,
        sw: document.documentElement.scrollWidth,
      };
    });
    facts[name].status = res.status();
    if (name !== 'cart') await page.screenshot({ path: `${SHOTS}/look-family-${name}-360.png` });
  }
  console.log('LOOK-FAMILY ' + JSON.stringify(facts, null, 1));
});
