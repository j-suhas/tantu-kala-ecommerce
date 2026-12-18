// CART-R look tester: what the eye sees on the restyled /cart/. One test per Major finding, named after it.
// These FAIL on task/CART-R-lead on purpose and pass once the finding is fixed.
// Run: TK_UAT_SLOT=6 npx playwright test e2e/cart-r-look.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

test.skip(({ browserName }) => browserName !== 'chromium', 'computed ::placeholder is read in Chromium');

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

async function seedOne(page, request) {
  const pricing = await (await request.get('/pricing.json')).json();
  const p = pricing.products.find((x) => x.status === 'available');
  const price = p.discountPercent > 0 ? Math.ceil(p.price * (1 - p.discountPercent / 100)) : p.price;
  await page.addInitScript((v) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('tk_cart_v1', JSON.stringify(v));
      sessionStorage.setItem('seeded', '1');
    }
  }, [{ slug: p.slug, name: p.name || p.slug, price, qty: 1 }]);
}

const lum = ([r, g, b]) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const rgb = (s) => (s.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
const ratio = (a, b) => { const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// CART-R-LOOK-1 (Major): the placeholder text in the form is Tailwind's default grey (156,163,175), not a token,
// and reads at about 2.3:1 on ivory (1.96:1 on sand). Source: design-gates Floor 1 (4.5:1 body text) and Floor 8 (tokens only);
// DESIGN.md: "Muted text #6F6053, hints and fine print". These placeholders carry real instructions ("10-digit mobile",
// "auto-fills from pincode (editable)").
test('CART-R-LOOK-1: placeholder text in the delivery form has at least 4.5:1 contrast and uses a token colour', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await seedOne(page, request);
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  const rows = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('#checkout-form input[placeholder], #checkout-form textarea[placeholder]')) {
      if (el.closest('.hidden') || !el.placeholder.trim()) continue;
      let bg = getComputedStyle(el).backgroundColor;
      for (let n = el; n && /rgba\(0, 0, 0, 0\)|transparent/.test(bg); n = n.parentElement) bg = getComputedStyle(n).backgroundColor;
      out.push({ name: el.name || el.id, placeholder: el.placeholder, color: getComputedStyle(el, '::placeholder').color, bg });
    }
    return out;
  });
  expect(rows.length).toBeGreaterThanOrEqual(4);
  const tokens = new Set(['rgb(111, 96, 83)', 'rgb(51, 36, 30)', 'rgb(77, 49, 38)']); // muted, charcoal, umber
  for (const r of rows) {
    expect.soft(ratio(r.color, r.bg), `${r.name} placeholder "${r.placeholder}" ${r.color} on ${r.bg}`).toBeGreaterThanOrEqual(4.5);
    expect.soft(tokens.has(r.color), `${r.name} placeholder colour ${r.color} is not a design token`).toBe(true);
  }
});

// CART-R-LOOK-2 (Major): on the pay screen, panels sit inside the pay card (UPI box, its two copy rows, "After you pay",
// the WhatsApp box): a card inside a card, three levels deep around the UPI id. Source: design-gates Floor 7
// "A card inside a card" (never ships); DESIGN.md "no card inside a card".
test('CART-R-LOOK-2: the pay screen has no panel (rounded, filled or bordered box) inside the pay card', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await seedOne(page, request);
  await page.goto('/cart/');
  await page.fill('input[name="name"]', 'UAT Look');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  const panels = await page.evaluate(() => {
    const card = document.querySelector('#pay-section .ct-paycard');
    const cardBg = getComputedStyle(card).backgroundColor;
    const out = [];
    for (const el of card.querySelectorAll('#pay-active *, #placed *')) {
      if (['BUTTON', 'A', 'INPUT', 'CANVAS', 'IMG', 'SPAN', 'LI', 'OL', 'P', 'H2'].includes(el.tagName)) continue;
      if (!el.getClientRects().length) continue;
      const cs = getComputedStyle(el);
      const radius = parseFloat(cs.borderTopLeftRadius) > 0;
      const filled = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== cardBg;
      const bordered = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none' && el.className !== 'ct-share';
      if (radius && (filled || bordered)) out.push(el.className || el.tagName);
    }
    return out;
  });
  expect(panels, `panels inside the pay card: ${panels.join(', ')}`).toEqual([]);
});

// CART-R-LOOK-3 (Major, Floor 9): the coupon nudge says "Add ₹338 more to unlock Extra 20% off" (src/scripts/checkout.ts line 191).
// design-gates Floor 9 lists "unlock" among the buzzwords that never ship. Words on the cart must not use that list or VOICE-never.txt.
test('CART-R-LOOK-3: no buzzword from the design-gates Floor list or VOICE-never.txt on the cart', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await seedOne(page, request);
  await page.goto('/cart/');
  await expect(page.locator('#coupon-nudge')).toBeVisible();
  const text = await page.locator('#cart-section').innerText();
  const banned = /\b(unlock|seamless|elevate|curated|stunning|breathtaking|exquisite|luxurious|must-have|limited stock|hurry|game-changer|unleash)\b/i;
  expect(text.match(banned)?.[0] ?? null, `nudge text: ${await page.locator('#coupon-nudge').innerText()}`).toBeNull();
});
