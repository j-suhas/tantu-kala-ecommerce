// CART-R: the cart page restyle must not change any number. Three carts, numbers printed as
// "CARTNUM {...}" so a before run (release/r1 code) and an after run can be compared line by line.
// Also: no sideways scroll, tap targets >= 44 px, no clipped text at 200% text size.
// Lives in work/CART-R/ because the guard hook blocks tk-frontend from writing e2e/ (lead moves it).
import { test, expect } from '@playwright/test';
import { FAKE } from '../../playwright.config.mjs';

const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

async function seed(page, request, plan) {
  const pricing = await (await request.get('/pricing.json')).json();
  const avail = pricing.products.filter((p) => p.status === 'available');
  const items = plan.map(([idx, qty]) => {
    const p = avail[idx % avail.length];
    return { slug: p.slug, name: p.name || p.slug, price: p.price, qty, image: p.image };
  });
  await page.addInitScript((v) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('tk_cart_v1', JSON.stringify(v));
      sessionStorage.setItem('seeded', '1');
    }
  }, items);
  return items;
}

const CARTS = {
  one: [[0, 1]],
  three: [[0, 1], [1, 1], [2, 1]], // quantity of the first changed to 2 below
  coupon: [[0, 4], [1, 2]],
};

for (const [label, plan] of Object.entries(CARTS)) {
  test(`numbers: ${label}`, async ({ page, request }) => {
    await seed(page, request, plan);
    await page.goto('/cart/');
    await expect(page.locator('#cart-section')).toBeVisible();
    if (label === 'three') {
      await page.locator('input.qty').first().fill('2');
      await page.locator('input.qty').first().blur();
      await page.waitForTimeout(400);
    }
    const num = async (sel) => ((await page.locator(sel).isVisible()) ? (await page.locator(sel).innerText()).replace(/\s+/g, ' ') : '(hidden)');
    const cart = {
      label,
      subtotal: await num('#subtotal'),
      coupon: (await num('#coupon-label')) + ' | ' + (await num('#coupon-amount')),
      shipping: await num('#shipping'),
      total: await num('#total'),
    };
    await page.fill('input[name="name"]', 'UAT Tester');
    await page.fill('input[name="phone"]', '9000000001');
    await page.fill('[name="address"]', '12 Test Lane, Kothrud');
    await page.fill('input[name="pincode"]', '411038');
    await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
    await page.locator('#submit-btn').click();
    await expect(page.locator('#pay-section')).toBeVisible();
    cart.upi = await page.locator('#pay-amount').innerText();
    cart.upi3 = await page.locator('#pay-amount-3').innerText();
    await expect.poll(async () => (await (await request.get(`${FAKE}/api/state`)).json()).orders.length).toBe(1);
    const row = (await (await request.get(`${FAKE}/api/state`)).json()).orders[0];
    cart.sheet = row['To Pay (client)'];
    cart.match = row['Match?'];
    console.log('CARTNUM ' + JSON.stringify(cart));
    expect(rupees(cart.upi)).toBe(rupees(cart.total));
  });
}

for (const [label, scale] of [['100%', 1], ['200% text', 2]]) {
  test(`layout ${label}: no sideways scroll, no clipped text, tap targets`, async ({ page, request }) => {
    await seed(page, request, CARTS.coupon);
    await page.goto('/cart/');
    await expect(page.locator('#cart-section')).toBeVisible();
    if (scale !== 1) await page.addStyleTag({ content: 'html{font-size:200% !important}' });
    await page.fill('input[name="name"]', 'A');
    await page.locator('#submit-btn').click(); // shows the error messages
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const de = document.documentElement;
      const clipped = [];
      for (const el of document.querySelectorAll('#cart-section *, #empty *, h1')) {
        if (el.closest('.hidden') || el.offsetParent === null) continue;
        const cs = getComputedStyle(el);
        if (!['hidden', 'clip', 'auto', 'scroll'].includes(cs.overflowX)) continue;
        if (el.scrollWidth > el.clientWidth + 1 && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') {
          clipped.push(el.tagName + '.' + el.className.toString().slice(0, 40) + ' ' + el.scrollWidth + '>' + el.clientWidth);
        }
      }
      const small = [];
      for (const el of document.querySelectorAll('#cart-section button, #cart-section input:not([type=hidden]), #cart-section textarea, #cart-section a')) {
        if (el.closest('.hidden') || el.offsetParent === null) continue;
        const b = el.getBoundingClientRect();
        if (b.height < 43.5 || b.width < 43.5) small.push(el.tagName + (el.name ? '[' + el.name + ']' : '') + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
      }
      return { sw: de.scrollWidth, cw: de.clientWidth, clipped, small };
    });
    console.log(`LAYOUT ${label} ` + JSON.stringify(r));
    expect(r.sw).toBeLessThanOrEqual(r.cw);
    expect(r.clipped).toEqual([]);
    expect(r.small).toEqual([]);
  });
}
