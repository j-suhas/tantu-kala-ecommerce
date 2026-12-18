// CART-R look tester: the busy ("Placing order…") button while the order is on its way.
import { test, expect } from '@playwright/test';
import { FAKE } from '../../../playwright.config.mjs';

test('busy button contrast', async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.setViewportSize({ width: 360, height: 800 });
  const pricing = await (await request.get('/pricing.json')).json();
  const p = pricing.products.find((x) => x.status === 'available');
  const unit = p.discountPercent > 0 ? Math.ceil(p.price * (1 - p.discountPercent / 100)) : p.price;
  await page.addInitScript((v) => { if (!sessionStorage.getItem('s')) { localStorage.setItem('tk_cart_v1', JSON.stringify(v)); sessionStorage.setItem('s', '1'); } }, [{ slug: p.slug, name: p.name, price: unit, qty: 1 }]);
  await page.route('https://api.postalpincode.in/**', (route) => route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }));
  await page.route(`${FAKE}/**`, async (r) => { if (r.request().method() === 'POST') await new Promise((s) => setTimeout(s, 5000)); await r.continue(); });
  await page.goto('/cart/');
  await page.fill('input[name="name"]', 'UAT Look');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  await page.locator('#submit-btn').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'work/CART-R/tests/shots/look-busy-360.png' });
  const s = await page.locator('#submit-btn').evaluate((e) => {
    const cs = getComputedStyle(e);
    return { text: e.textContent.trim(), disabled: e.disabled, ariaBusy: e.getAttribute('aria-busy'), opacity: cs.opacity, color: cs.color, bg: cs.backgroundColor, cardBg: getComputedStyle(e.parentElement).backgroundColor };
  });
  const L = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const n = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
  const o = Number(s.opacity);
  const card = n(s.cardBg);
  const mix = (c) => n(c).map((v, i) => v * o + card[i] * (1 - o));
  const fg = mix(s.color), bg = mix(s.bg);
  const [x, y] = [L(fg), L(bg)].sort((a, b) => b - a);
  console.log('PROBE-BUSY ' + JSON.stringify({ ...s, ratio: Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100 }));
});
