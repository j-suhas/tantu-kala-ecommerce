// CART-R measurements: widths, contrast (text 4.5, large 3), focus rings, tap targets, screenshots.
import { test, expect } from '@playwright/test';
import { FAKE } from '../../playwright.config.mjs';

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

const contrastFn = () => {
  const parse = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { let e = el; while (e) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a === 1) return c; if (c.a > 0) return c; e = e.parentElement; } return { r: 255, g: 255, b: 255, a: 1 }; };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const out = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('#cart-section *, #pay-section *, h1')) {
    if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const cs = getComputedStyle(el);
    const fg = parse(cs.color), bg = bgOf(el);
    const r = ratio(fg, bg);
    const px = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700;
    const large = px >= 24 || (px >= 18.66 && bold);
    const need = large ? 3 : 4.5;
    const key = el.tagName + cs.color + JSON.stringify(bg) + px;
    if (seen.has(key)) continue; seen.add(key);
    out.push({ t: (el.id || el.className.toString().split(' ')[0] || el.tagName) + ':' + el.textContent.trim().slice(0, 18), r: Math.round(r * 100) / 100, need, ok: r >= need });
  }
  return out;
};

async function fill(page) {
  await page.fill('input[name="name"]', 'UAT Tester');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
}

async function seed(page, request, qtys) {
  const pricing = await (await request.get('/pricing.json')).json();
  const avail = pricing.products.filter((p) => p.status === 'available');
  const items = qtys.map((q, i) => ({ slug: avail[i].slug, name: avail[i].name || avail[i].slug, price: avail[i].price, qty: q }));
  await page.addInitScript((v) => { if (!sessionStorage.getItem('s')) { localStorage.setItem('tk_cart_v1', JSON.stringify(v)); sessionStorage.setItem('s', '1'); } }, items);
}

for (const w of [320, 360, 412, 768]) {
  test(`width ${w}`, async ({ page, request }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await seed(page, request, [4, 2]);
    await page.goto('/cart/');
    await expect(page.locator('#cart-section')).toBeVisible();
    await page.fill('input[name="name"]', 'A');
    await page.locator('#submit-btn').click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `work/CART-R/shots/cart-${w}.png`, fullPage: true });
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    console.log(`WIDTH ${w} scroll=${sw[0]} client=${sw[1]}`);
    expect(sw[0]).toBeLessThanOrEqual(sw[1]);
    if (w === 360) {
      const c = await page.evaluate(contrastFn);
      console.log('CONTRAST cart ' + JSON.stringify(c.filter((x) => !x.ok)) + ' count=' + c.length + ' min=' + Math.min(...c.map((x) => x.r)));
    }
  });
}

test('pay screen 360 and 200% text with long strings', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await seed(page, request, [1]);
  await page.goto('/cart/');
  await fill(page);
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'work/CART-R/shots/pay-360.png', fullPage: true });
  const c = await page.evaluate(contrastFn);
  console.log('CONTRAST pay ' + JSON.stringify(c.filter((x) => !x.ok)) + ' count=' + c.length + ' min=' + Math.min(...c.map((x) => x.r)));
  await page.addStyleTag({ content: 'html{font-size:200% !important}' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'work/CART-R/shots/pay-360-200.png', fullPage: true });
  const r = await page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll('#pay-section *')) {
      if (el.offsetParent === null) continue;
      const b = el.getBoundingClientRect();
      if (b.right > document.documentElement.clientWidth + 0.5 || b.left < -0.5) bad.push(el.tagName + '#' + el.id + ' ' + Math.round(b.left) + '..' + Math.round(b.right));
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible' && el.tagName !== 'CANVAS') bad.push('clip ' + el.tagName + '.' + el.className);
    }
    const small = [];
    for (const el of document.querySelectorAll('#pay-section button, #pay-section a')) {
      if (el.offsetParent === null) continue;
      const b = el.getBoundingClientRect();
      if (b.height < 43.5 || b.width < 43.5) small.push(el.id + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
    }
    return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, bad, small };
  });
  console.log('PAY200 ' + JSON.stringify(r));
  expect(r.sw).toBeLessThanOrEqual(r.cw);
  expect(r.bad).toEqual([]);
  expect(r.small).toEqual([]);
});

test('200% cart, rows and sticky bar', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await seed(page, request, [4, 2, 1]);
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  await page.addStyleTag({ content: 'html{font-size:200% !important}' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'work/CART-R/shots/cart-360-200.png', fullPage: true });
  const r = await page.evaluate(() => {
    const out = [];
    for (const sel of ['.qty', '.remove', '#submit-btn']) {
      for (const el of document.querySelectorAll(sel)) { const b = el.getBoundingClientRect(); out.push(sel + ' ' + Math.round(b.left) + '..' + Math.round(b.right) + ' h' + Math.round(b.height)); }
    }
    return out;
  });
  console.log('ROWS200 ' + JSON.stringify(r));
  // focus ring: tab to a field and measure outline vs background
  await page.focus('input[name="name"]');
  await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => { const cs = getComputedStyle(document.activeElement); return cs.outlineColor + ' ' + cs.outlineWidth + ' ' + cs.outlineStyle; });
  console.log('RING ' + ring);
});
