// CART-R device tester: keyboard, screen-reader names, focus rings, JavaScript off, dark mode, reduced motion.
// Prints "A11Y {...}" lines as proof for work/CART-R/tests/device.md.
// Run: TK_UAT_SLOT=5 npx playwright test e2e/cart-r-device-a11y.spec.mjs --project=android-small
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

async function seed(page, request) {
  const pricing = await (await request.get('/pricing.json')).json();
  const avail = pricing.products.filter((p) => p.status === 'available');
  const items = [[0, 4], [1, 2]].map(([i, qty]) => ({ slug: avail[i].slug, name: avail[i].name, price: Math.ceil(avail[i].price * 0.9), qty }));
  await page.addInitScript((v) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('tk_cart_v1', JSON.stringify(v));
      sessionStorage.setItem('seeded', '1');
    }
  }, items);
}

// WCAG relative luminance contrast between two rgb(a) strings.
const lum = ([r, g, b]) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const rgb = (s) => (s.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
const ratio = (a, b) => { const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('keyboard: Tab order through the cart, focus ring 3:1 on the real background, names', async ({ page, request }) => {
  await seed(page, request);
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  const seq = [];
  const rings = [];
  await page.locator('h1').first().focus(); // start of the page content: tabindex-less h1 gets no ring, Tab moves on
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const d = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      let bg = 'rgba(0, 0, 0, 0)';
      // the ring is drawn outside the box, so it sits on the parent's background, not the control's own fill
      for (let a = el.parentElement; a; a = a.parentElement) {
        const c = getComputedStyle(a).backgroundColor;
        if (c && !/rgba\(.*, 0\)$/.test(c) && c !== 'transparent') { bg = c; break; }
      }
      const name = el.getAttribute('aria-label') || el.labels?.[0]?.innerText?.split('\n')[0] || el.innerText || el.getAttribute('placeholder') || '';
      return {
        tag: el.tagName.toLowerCase() + (el.name ? '[' + el.name + ']' : ''),
        name: name.trim().slice(0, 48),
        outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor,
        outlineW: parseFloat(cs.outlineWidth) || 0,
        outlineStyle: cs.outlineStyle,
        outlineColor: cs.outlineColor,
        border: cs.borderColor,
        bg,
        inFooter: !!el.closest('footer'),
        inMain: !!el.closest('#cart-section, #pay-section, #empty'),
      };
    });
    if (!d) continue;
    seq.push(d.tag + ' "' + d.name + '"');
    if (d.inMain) rings.push(d);
    if (d.inFooter) break;
  }
  console.log('A11Y tab-order ' + JSON.stringify(seq));
  const weak = [];
  for (const r of rings) {
    const visibleRing = r.outlineStyle !== 'none' && r.outlineW > 0;
    const c = visibleRing ? ratio(r.outlineColor, r.bg) : 0;
    const bc = ratio(r.border, r.bg);
    console.log('A11Y ring ' + JSON.stringify({ el: r.tag, outline: r.outline, ringVsBg: Math.round(c * 100) / 100, borderVsBg: Math.round(bc * 100) / 100, bg: r.bg }));
    if (!(c >= 3 || bc >= 3)) weak.push(r.tag + ' ring ' + c.toFixed(2) + ' border ' + bc.toFixed(2));
  }
  expect(weak, 'focus indicator under 3:1 against its background').toEqual([]);
  const names = seq.filter((s) => /qty|Quantity|Remove/i.test(s));
  console.log('A11Y names ' + JSON.stringify(names));
});

test('keyboard: Enter on Place order with errors lands on the first bad field, errors are announced', async ({ page, request }) => {
  await seed(page, request);
  await page.goto('/cart/');
  const btn = page.locator('#submit-btn');
  await btn.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const a = document.activeElement;
    const alerts = [...document.querySelectorAll('[role=alert]')].filter((e) => !e.classList.contains('hidden') && e.textContent.trim()).map((e) => e.id);
    const invalid = [...document.querySelectorAll('[aria-invalid=true]')].map((e) => e.name);
    const described = [...document.querySelectorAll('[aria-invalid=true]')].map((e) => e.name + ':' + (e.getAttribute('aria-describedby') || 'none'));
    const live = [...document.querySelectorAll('[aria-live]')].map((e) => e.id + '=' + e.getAttribute('aria-live'));
    return { focus: a.name || a.id || a.tagName, alerts, invalid, described, live, totalHasLive: !!document.getElementById('total').closest('[aria-live],[role=status],[role=alert],output') };
  });
  console.log('A11Y errors ' + JSON.stringify(r));
  expect(r.focus).toBe('name');
  expect(r.alerts.length).toBeGreaterThan(0);
});

// CART-R-DEV-3 (Minor): checkout.ts still sets text-text-sage / text-text-terracotta on the PIN hint, but the new
// `.ct-hint { color: charcoal }` rule wins, so the green "found" and terracotta "not found" tones are gone.
test('CART-R-DEV-3 PIN hint keeps its tone (sage when the pincode is found)', async ({ page, request }) => {
  test.fail(true, 'Minor, open: .ct-hint overrides the tone classes the script sets on #pin-hint');
  await seed(page, request);
  await page.goto('/cart/');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('#pin-hint')).toContainText('Pune');
  const hint = await page.locator('#pin-hint').evaluate((e) => getComputedStyle(e).color);
  const sage = await page.locator('#shipping span.font-semibold').evaluate((e) => getComputedStyle(e).color);
  expect(hint).toBe(sage);
});

// CART-R-DEV-4 (Minor, pre-existing: checkout.ts is unchanged here): renderCart() returns early when the bag is empty
// and leaves the old row in the hidden list, so `.remove` still matches a hidden button and focus() on it does nothing.
test('CART-R-DEV-4 keyboard: removing the last item with Enter puts focus on the empty message, not on the page top', async ({ page }) => {
  test.fail(true, 'Minor, open and pre-existing on release/r1: focus is lost to <body> after the last Remove');
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('s')) {
      sessionStorage.setItem('s', '1');
      localStorage.setItem('tk_cart_v1', JSON.stringify([{ slug: 'crescent-evil-eye-rakhi-navy', name: 'Crescent Evil Eye Rakhi', price: 162, qty: 1 }]));
    }
  });
  await page.goto('/cart/');
  await page.locator('button.remove').first().focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => document.activeElement.id)).toBe('empty');
});

test('keyboard: ArrowUp on quantity changes the total; Enter on Remove keeps the place; last Remove lands on the empty message', async ({ page, request }) => {
  await seed(page, request);
  await page.goto('/cart/');
  const q = page.locator('input.qty').last();
  await q.focus();
  const before = await page.locator('#total').innerText();
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(250);
  const after = await page.locator('#total').innerText();
  console.log('A11Y arrowup ' + JSON.stringify({ before, after }));
  expect(after).not.toBe(before);
  const rm = page.locator('button.remove').first();
  await rm.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  const f1 = await page.evaluate(() => document.activeElement.getAttribute('aria-label'));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  const f2 = await page.evaluate(() => ({ id: document.activeElement.id, emptyShown: !document.getElementById('empty').classList.contains('hidden') }));
  console.log('A11Y remove-focus ' + JSON.stringify({ afterFirst: f1, afterLast: f2 }));
  expect(f1).toMatch(/^Remove /);
  expect(f2.emptyShown).toBe(true); // where focus lands afterwards is CART-R-DEV-4
  await page.locator('#empty').focus();
  await page.screenshot({ path: 'work/CART-R/tests/shots/empty-focus.png' });
});

test('focus look: Place order button focused', async ({ page, request }) => {
  await seed(page, request);
  await page.goto('/cart/');
  await page.locator('#submit-btn').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.locator('#submit-btn').scrollIntoViewIfNeeded();
  const o = await page.locator('#submit-btn').evaluate((el) => { const c = getComputedStyle(el); return { off: c.outlineOffset, w: c.outlineWidth, col: c.outlineColor, bg: c.backgroundColor }; });
  console.log('A11Y place-order-focus ' + JSON.stringify(o));
  await page.locator('#submit-btn').screenshot({ path: 'work/CART-R/tests/shots/place-order-focus.png' });
});

test('screen reader: accessibility tree of the cart rows and totals', async ({ page, request }) => {
  await seed(page, request);
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  const snap = await page.locator('#cart-section').ariaSnapshot();
  console.log('A11Y tree ' + JSON.stringify(snap.split('\n').slice(0, 24)));
  await expect(page.getByRole('spinbutton', { name: /Quantity for/ })).toHaveCount(2);
  await expect(page.getByRole('button', { name: /^Remove / })).toHaveCount(2);
  // changing a quantity: is the new total announced? (a live region must contain #total)
  const live = await page.evaluate(() => !!document.getElementById('total').closest('[aria-live],[role=status],[role=alert],output'));
  console.log('A11Y total-in-live-region ' + live);
});

test('CART-R-DEV-2 JavaScript off: what /cart/ shows', async ({ browser, baseURL }) => {
  test.fail(true, 'Minor, pre-existing on release/r1: with JavaScript off the cart is a title over nothing');
  const ctx = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  await page.goto('/cart/');
  const seen = await page.evaluate(() => {
    const vis = (e) => getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0;
    return {
      h1: document.querySelector('h1')?.innerText,
      emptyVisible: vis(document.getElementById('empty')),
      cartVisible: vis(document.getElementById('cart-section')),
      noscript: [...document.querySelectorAll('noscript')].map((n) => n.textContent.trim().slice(0, 80)),
      bodyText: document.querySelector('main, #cart-section')?.innerText?.replace(/\s+/g, ' ').slice(0, 200),
    };
  });
  console.log('A11Y nojs ' + JSON.stringify(seen));
  await page.screenshot({ path: 'work/CART-R/tests/shots/cart-nojs.png', fullPage: true });
  await ctx.close();
  // A customer with JavaScript off must see at least a message or a way out, not a heading over nothing.
  expect(seen.emptyVisible || seen.cartVisible || seen.noscript.length > 0, 'JS off: /cart/ shows only the title, no message, no link').toBe(true);
});

test('dark mode: nothing unreadable on cart and pay screens', async ({ browser, request, baseURL }) => {
  const ctx = await browser.newContext({ baseURL, colorScheme: 'dark', viewport: { width: 360, height: 800 }, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
  await seed(page, request);
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  const lowOf = () => page.evaluate(() => {
    const out = [];
    const bgOf = (el) => { for (let a = el; a; a = a.parentElement) { const c = getComputedStyle(a).backgroundColor; if (c && !/rgba\(.*, 0\)$/.test(c) && c !== 'transparent') return c; } return 'rgb(255,255,255)'; };
    const sel = '#cart-section *, #pay-section *, #sticky-pay, #sticky-pay *, h1';
    for (const el of document.querySelectorAll(sel)) {
      if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      out.push({ t: (el.textContent || '').trim().slice(0, 24), fg: getComputedStyle(el).color, bg: bgOf(el), fs: getComputedStyle(el).fontSize, big: parseFloat(getComputedStyle(el).fontSize) >= 24 });
    }
    return out;
  });
  const bad = [];
  const scan = async (label) => {
    for (const o of await lowOf()) {
      const r = ratio(o.fg, o.bg);
      if (r < (o.big ? 3 : 4.5)) bad.push(`${label}: "${o.t}" ${o.fg} on ${o.bg} = ${r.toFixed(2)}`);
    }
  };
  await scan('cart');
  const scheme = await page.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, color: getComputedStyle(document.body).color, cs: document.documentElement.style.colorScheme || getComputedStyle(document.documentElement).colorScheme }));
  await page.fill('input[name="name"]', 'UAT Tester');
  await page.fill('input[name="phone"]', '9000000001');
  await page.fill('[name="address"]', '12 Test Lane, Kothrud');
  await page.fill('input[name="pincode"]', '411038');
  await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
  await page.locator('#submit-btn').click();
  await expect(page.locator('#pay-section')).toBeVisible();
  await scan('pay');
  await page.screenshot({ path: 'work/CART-R/tests/shots/pay-dark.png', fullPage: true });
  console.log('A11Y dark ' + JSON.stringify({ scheme, below: bad.slice(0, 8), count: bad.length }));
  await ctx.close();
  expect(bad, 'text below 4.5:1 (3:1 for large) in dark mode').toEqual([]);
});

test('reduced motion: no moving transition or animation left on the cart page', async ({ browser, request, baseURL }) => {
  const ctx = await browser.newContext({ baseURL, reducedMotion: 'reduce', viewport: { width: 360, height: 800 } });
  const page = await ctx.newPage();
  await seed(page, request);
  await page.goto('/cart/');
  await expect(page.locator('#cart-section')).toBeVisible();
  const r = await page.evaluate(() => {
    const moving = [];
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el);
      const props = cs.transitionProperty.split(',').map((s) => s.trim());
      const dur = cs.transitionDuration.split(',').map((s) => parseFloat(s) * (s.includes('ms') ? 0.001 : 1));
      const moves = props.some((p, i) => (p === 'all' || /transform|translate|top|left|bottom|right|margin|height|width/.test(p)) && (dur[i % dur.length] || 0) > 0.01);
      const anim = cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0.01;
      if (moves || anim) moving.push((el.id || el.tagName.toLowerCase() + '.' + String(el.className).slice(0, 30)) + ' ' + cs.transitionProperty + ' ' + cs.transitionDuration + ' anim ' + cs.animationName);
    }
    return moving;
  });
  console.log('A11Y reduced-motion ' + JSON.stringify(r));
  await ctx.close();
  expect(r, 'elements that still animate movement under reduced motion').toEqual([]);
});
