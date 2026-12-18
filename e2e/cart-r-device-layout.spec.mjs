// CART-R device tester: layout of the restyled cart and pay screens at the five widths, at 100% and 200% text.
// Measures: sideways scroll (page and every inner box), tap targets < 44 px, input text < 16 px,
// TEXT clipped by an ancestor with overflow other than visible (range rects, not just scrollWidth),
// overlap of the sticky pay bar over the Place order button. Prints "AUDIT {...}" lines as proof.
// Run: TK_UAT_SLOT=5 npx playwright test e2e/cart-r-device-layout.spec.mjs --project=android
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';

const WIDTHS = [320, 360, 412, 768, 1280];

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route('https://api.postalpincode.in/**', (route) =>
    route.fulfill({ json: [{ Status: 'Success', PostOffice: [{ District: 'Pune', State: 'Maharashtra' }] }] }),
  );
});

async function seed(page, request) {
  const pricing = await (await request.get('/pricing.json')).json();
  const avail = pricing.products.filter((p) => p.status === 'available');
  const items = [[0, 4], [1, 2]].map(([i, qty]) => {
    const p = avail[i];
    return { slug: p.slug, name: p.name, price: Math.ceil(p.price * 0.9), qty };
  });
  await page.addInitScript((v) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('tk_cart_v1', JSON.stringify(v));
      sessionStorage.setItem('seeded', '1');
    }
  }, items);
}

// Runs in the page. Returns everything wrong with what is on screen right now.
function audit(scopeSel) {
  const de = document.documentElement;
  const scope = [...document.querySelectorAll(scopeSel)];
  const visible = (el) => {
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getClientRects().length > 0;
  };
  const tag = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  // The shared footer is measured on its own (CART-R-DEV-1 below): the cart is judged without it.
  const foot = document.querySelector('.site-footer');
  const oldDisp = foot ? foot.style.display : '';
  if (foot) foot.style.display = 'none';
  const swNoFooter = de.scrollWidth;
  if (foot) foot.style.display = oldDisp;
  const out = { sw: swNoFooter, swWithFooter: de.scrollWidth, cw: de.clientWidth, small: [], smallInput: [], clipped: [], pastScreen: [] };
  const all = scope.flatMap((s) => [s, ...s.querySelectorAll('*')]).filter(visible);
  for (const el of all) {
    const b = el.getBoundingClientRect();
    if (['BUTTON', 'A', 'INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) && el.type !== 'hidden' && el.tabIndex !== -1) {
      const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.closest('p');
      if (!inline && (b.height < 43.5 || b.width < 43.5)) out.small.push(tag(el) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
    }
    if (['INPUT', 'TEXTAREA'].includes(el.tagName) && el.type !== 'hidden') {
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 16) out.smallInput.push(tag(el) + ' ' + fs + 'px');
    }
    // The fixed pay bar is sized to the layout viewport, which a phone widens when the footer overflows (CART-R-DEV-1):
    // judged by the sw check, not here.
    if (!el.closest('#sticky-pay') && (b.right > de.clientWidth + 1 || b.left < -1)) {
      if (b.width > 0) out.pastScreen.push(tag(el) + ' L' + Math.round(b.left) + ' R' + Math.round(b.right));
    }
    // text clipped by an ancestor that hides overflow
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (hasText) {
      const r = document.createRange();
      r.selectNodeContents(el);
      const tr = r.getBoundingClientRect();
      for (let a = el; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
        const ar = a.getBoundingClientRect();
        if (tr.right > ar.right + 1 || tr.left < ar.left - 1 || tr.bottom > ar.bottom + 1 || tr.top < ar.top - 1) {
          out.clipped.push(tag(el) + ' "' + el.textContent.trim().slice(0, 30) + '" inside ' + tag(a) + ' (' + cs.overflowX + '/' + cs.overflowY + ')');
          break;
        }
      }
    }
  }
  // sticky bar vs the Place order button when the page is scrolled to the end
  const sticky = document.getElementById('sticky-pay');
  const btn = document.getElementById('submit-btn');
  if (sticky && btn && visible(sticky) && visible(btn)) {
    window.scrollTo(0, document.body.scrollHeight);
    const s = sticky.getBoundingClientRect();
    const k = btn.getBoundingClientRect();
    out.stickyOverlapsButton = !(k.bottom <= s.top + 0.5 || k.top >= s.bottom || k.right <= s.left || k.left >= s.right);
    out.stickyGapBelowButton = Math.round(s.top - k.bottom);
    window.scrollTo(0, 0);
  }
  return out;
}

for (const w of WIDTHS) {
  for (const scale of [100, 200]) {
    test(`layout ${w}px at ${scale}% text: cart with errors, then pay screen`, async ({ page, request }, info) => {
      test.skip(info.project.name !== 'android', 'one Chromium project; widths are set here');
      await page.setViewportSize({ width: w, height: 800 });
      await seed(page, request);
      await page.goto('/cart/');
      await expect(page.locator('#cart-section')).toBeVisible();
      if (scale !== 100) await page.addStyleTag({ content: `html{font-size:${scale}% !important}` });
      await page.fill('input[name="name"]', 'A');
      await page.locator('#submit-btn').click();
      await page.waitForTimeout(300);
      const cart = await page.evaluate(audit, '#cart-section, #sticky-pay');
      console.log(`AUDIT cart ${w}px ${scale}% ` + JSON.stringify(cart));
      await page.screenshot({ path: `work/CART-R/tests/shots/cart-${w}-${scale}.png`, fullPage: true });

      await page.fill('input[name="name"]', 'UAT Tester');
      await page.fill('input[name="phone"]', '9000000001');
      await page.fill('[name="address"]', '12 Test Lane, Kothrud');
      await page.fill('input[name="pincode"]', '411038');
      await expect(page.locator('input[name="city"]')).toHaveValue('Pune');
      await page.locator('#submit-btn').click();
      await expect(page.locator('#pay-section')).toBeVisible();
      await page.waitForTimeout(1000);
      const pay = await page.evaluate(audit, '#pay-section');
      console.log(`AUDIT pay ${w}px ${scale}% ` + JSON.stringify(pay));
      await page.screenshot({ path: `work/CART-R/tests/shots/pay-${w}-${scale}.png`, fullPage: true });

      for (const [name, r] of [['cart', cart], ['pay', pay]]) {
        expect(r.sw, `${name}: sideways scroll`).toBeLessThanOrEqual(r.cw);
        expect(r.small, `${name}: tap targets under 44 px`).toEqual([]);
        expect(r.smallInput, `${name}: input text under 16 px`).toEqual([]);
        expect(r.clipped, `${name}: clipped text`).toEqual([]);
        expect(r.pastScreen, `${name}: boxes past the screen edge`).toEqual([]);
      }
      expect(cart.stickyOverlapsButton ?? false, 'sticky pay bar covers Place order at the end of the page').toBe(false);
    });
  }
}

// CART-R-DEV-1 (Minor, shared footer, not the cart): at 200% text the footer is wider than the screen on every page,
// so the page scrolls sideways (320 px: the contact e-mail link is 332 px wide in a 288 px column; 412 px: 550 px page).
// fix1-device DEV-3 hides this: its `/` and product cases are marked test.fail(), so they "pass" while failing.
// Kept as test.fail() so it goes red the day the footer is fixed, which is the cue to delete the annotation.
for (const w of [320, 412]) {
  test(`CART-R-DEV-1 footer at 200% text, ${w}px: page does not scroll sideways`, async ({ page }, info) => {
    test.skip(info.project.name !== 'android', 'one Chromium project');
    test.fail(true, 'Minor, open: SiteFooter.astro is wider than the screen at 200% text');
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/cart/');
    await page.addStyleTag({ content: 'html{font-size:200% !important}' });
    const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    expect(o.sw).toBeLessThanOrEqual(o.cw + 1);
  });
}
