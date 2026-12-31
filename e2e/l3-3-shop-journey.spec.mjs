// L3-3 part B: what the browser tests of the old cart proved and no other new test did. work/L3-3/old-tests.md says
// which test took over from which.
import { test, expect } from '@playwright/test';
import { NO, WHO, answer, closeNetwork, fill, holdAnswer, id, openBag, openPieces, reset, rupees, saved, sheet, storage, useFixture, putBag } from './bag-shop.mjs';
import { record, reopen, settled } from './pay-shop.mjs';
import { WHATSAPP_URL } from '../playwright.config.mjs';

const lines = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tk_cart_v2') ?? '[]'));
const lineQty = (page) => lines(page).then((l) => l.map((x) => x.qty));
let slugs;
test.beforeEach(async ({ page, request }) => {
  await closeNetwork(page);
  slugs = (await openPieces(request)).pieces.map((p) => p.slug);
});

test.describe('the product page', () => {
  test('Back and a reload: the button adds the number that the box shows', async ({ page }) => {
    for (const reload of [false, true]) {
      await page.goto(`/products/${slugs[0]}/`);
      await page.evaluate(() => localStorage.clear());
      await page.locator('#qty').fill('4');
      await page.locator('#cart-link').click();
      await expect(id(page, 'bag-empty')).toBeVisible();
      await page.goBack();
      if (reload) await page.reload();
      const shown = Number(await page.locator('#qty').inputValue());
      await page.locator('#add-btn').click();
      await expect.poll(() => lineQty(page)).toEqual([shown]);
    }
  });

  test('clearing the box and typing 3 adds 3, not 13', async ({ page }) => {
    await page.goto(`/products/${slugs[0]}/`);
    await page.locator('#qty').click();
    await page.keyboard.press('End');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('3');
    await expect(page.locator('#qty')).toHaveValue('3');
    await page.locator('#add-btn').click();
    await expect.poll(() => lineQty(page)).toEqual([3]);
  });

  test('odd numbers in the box: always whole pieces from 1 to 1000', async ({ page }) => {
    for (const [typed, want] of [['1e3', 1000], ['-5', 1], ['0', 1], ['2.7', 2], ['99999999999', 1000], ['', 1]]) {
      await page.goto(`/products/${slugs[0]}/`);
      await page.evaluate(() => localStorage.clear());
      await page.locator('#qty').fill(typed);
      await page.locator('#add-btn').click();
      await expect.poll(() => lineQty(page), typed).toEqual([want]);
    }
  });

  test('the same piece on two visits is one line; a screen reader hears both, and the number of pieces', async ({ page }) => {
    for (const [qty, all] of [['1', 1], ['2', 3]]) {
      await page.goto(`/products/${slugs[0]}/`);
      await page.locator('#qty').fill(qty);
      await page.locator('#add-btn').click();
      await expect(page.getByRole('status').filter({ hasText: 'added to cart' })).toHaveCount(1);
      await expect(page.locator('#cart-link')).toHaveAttribute('aria-label', `Cart, ${all} item${all === 1 ? '' : 's'}`);
    }
    expect(await lineQty(page)).toEqual([3]);
  });

  test('every piece: the price list, its page and the line in the cart name one price; sold out has no button', async ({ page, request }, info) => {
    test.skip(info.project.name !== 'android-small', 'data, the same on every device');
    test.setTimeout(150_000);
    const list = (await (await request.get('/pricing.json')).json()).products;
    const wrong = [];
    const sold = [];
    for (const p of list) {
      await page.goto(`/products/${p.slug}/`, { waitUntil: 'domcontentloaded' });
      const add = page.locator('#add-btn');
      if (p.status === 'sold_out') {
        if (await add.count()) wrong.push([p.slug, 'sold out, with a button']);
        continue;
      }
      const want = Math.ceil((p.price * (100 - p.discountPercent)) / 100);
      const shown = await page.locator('[data-testid="product-page"] .price-row').innerText();
      if (!shown.replace(/,/g, '').includes(String(want))) wrong.push([p.slug, shown, want]);
      if (await page.locator('[data-choices-of]').count()) continue; // needs a choice first
      await add.click();
      await expect(page.locator('#cart-count')).toHaveText(String(sold.push([p.slug, want])));
    }
    await page.goto('/cart/');
    await expect(id(page, 'bag-line')).toHaveCount(sold.length);
    for (const [slug, want] of sold) {
      const line = page.locator(`[data-testid="bag-line"][data-slug="${slug}"]`);
      const got = rupees(await line.getByTestId('line-price').innerText());
      if (got !== want) wrong.push([slug, 'cart', got, want]);
    }
    expect(wrong).toEqual([]);
    expect(sold.length).toBeGreaterThan(0);
  });
});

test.describe('the cart and the header', () => {
  test('another tab changes the cart: the lines here and the number in the header there follow', async ({ page, context }) => {
    await page.goto(`/products/${slugs[0]}/`);
    await page.locator('#add-btn').click();
    await page.goto('/cart/'); // its own short header has no number
    const other = await context.newPage();
    await closeNetwork(other);
    await other.goto(`/products/${slugs[1]}/`);
    await expect(other.locator('#cart-count')).toHaveText('1');
    await other.locator('#add-btn').click();
    await expect(other.locator('#cart-count')).toHaveText('2');
    await expect(id(page, 'bag-line')).toHaveCount(2);
    await id(page, 'line-remove').first().click();
    await expect(other.locator('#cart-count')).toHaveText('1');
    // The last piece goes: the cart says so in words and focus, and the header shows no number.
    await id(page, 'line-remove').first().focus();
    await page.keyboard.press('Enter');
    await expect(id(page, 'bag-empty')).toBeVisible();
    await expect(page.locator('#co-title')).toBeFocused();
    await expect(other.locator('#cart-count')).toBeHidden();
    await expect(other.locator('#cart-link')).toHaveAttribute('aria-label', 'Cart');
  });

  test('a stored cart that somebody edited: whole pieces in the header, never NaN, nothing or a huge number', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    for (const [raw, want] of [
      ['[{"slug":"a","qty":1000000000}]', '1000'], ['[{"slug":"a","qty":1e999}]', '1000'], ['[{"slug":"a","qty":-5}]', '1'],
      ['[{"slug":"a","qty":2.7}]', '2'], ['[{"slug":"a","qty":"3"}]', null], ['{"broken', null], ['[{"slug":"__proto__","qty":2}]', null],
    ])
      for (const key of ['tk_cart_v1', 'tk_cart_v2']) {
        await page.goto('/404-none').catch(() => {});
        await page.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }, [key, raw]);
        await page.goto('/about/');
        const count = page.locator('#cart-count');
        if (want === null) {
          await page.waitForLoadState('load');
          await expect(count).toBeHidden();
        } else await expect(count, `${key} ${raw}`).toHaveText(want);
      }
    expect(errors).toEqual([]);
  });
});

// What the shop before L3-3 left on a phone after "Add to cart" on two product pages, sign for sign.
const V1 = '[{"slug":"crescent-evil-eye-rakhi-navy","name":"Crescent Evil Eye Rakhi — Navy & White","price":162,"qty":1},{"slug":"vitthal-rakhumai-rakhi-set","name":"Vitthal Rakhumai Rakhi Set","price":225,"qty":2}]';
const FROM_V1 = [{ slug: 'crescent-evil-eye-rakhi-navy', qty: 1 }, { slug: 'vitthal-rakhumai-rakhi-set', qty: 2 }];

test.describe('a phone from before the switch', () => {
  const phone = (page, stored) =>
    page.addInitScript((s) => {
      if (sessionStorage.getItem('test-old')) return;
      sessionStorage.setItem('test-old', '1');
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
    }, stored);

  for (const [where, open] of [['the cart', '/cart/'], ['another page first', '/about/']])
    test(`its cart arrives: ${where}`, async ({ page }) => {
      await phone(page, { tk_cart_v1: V1 });
      await page.goto(open);
      if (open !== '/cart/') await expect(page.locator('#cart-count')).toHaveText('3');
      await page.goto('/cart/');
      await expect(id(page, 'bag-line')).toHaveCount(2);
      await expect(id(page, 'line-qty').nth(1)).toHaveValue('2');
      expect(await lines(page)).toEqual(FROM_V1);
      expect(await page.evaluate(() => localStorage.getItem('tk_cart_v1'))).toBeNull();
      await page.goto('/about/');
      await expect(page.locator('#cart-count')).toHaveText('3');
    });

  test('its cart arrives while ordering is on WhatsApp only', async ({ page }) => {
    await phone(page, { tk_cart_v1: V1 });
    await page.goto(`${WHATSAPP_URL}/cart/`);
    await expect(id(page, 'bag-line')).toHaveCount(2);
    expect(await lines(page)).toEqual(FROM_V1);
  });

  test('a tab of the old shop that stayed open adds a piece: it joins the new cart once', async ({ page }) => {
    await putBag(page, [{ slug: FROM_V1[0].slug, qty: 1 }]);
    await page.goto('/about/');
    await expect(page.locator('#cart-count')).toHaveText('1');
    await page.evaluate((v) => localStorage.setItem('tk_cart_v1', v), V1);
    for (const path of ['/cart/', '/about/', '/cart/']) await page.goto(path);
    await expect(id(page, 'line-qty').first()).toHaveValue('2');
    await expect(id(page, 'line-qty').nth(1)).toHaveValue('2');
    expect(await lines(page)).toEqual([{ slug: FROM_V1[0].slug, qty: 2 }, FROM_V1[1]]);
  });

  test('old prices, a sold-out piece and a piece that is gone: prices of today, both are named, and the order goes without them', async ({ page }) => {
    const sent = await answer(page, saved());
    await useFixture(page);
    await phone(page, { tk_cart_v1: JSON.stringify([
      { slug: 'full-500', name: 'Old name', price: 1, qty: 1 }, { slug: 'sold', name: 'Sample piece C', price: 1, qty: 1 }, { slug: 'long-gone', name: 'Gone', price: 1, qty: 1 },
    ]) });
    await page.goto('/cart/');
    await expect(page.locator('[data-slug="sold"]')).toContainText('Sold out');
    await expect(page.locator('[data-slug="long-gone"]')).toContainText('Not available');
    await expect(page.locator('[data-slug="full-500"]')).toContainText('₹500');
    await expect(id(page, 'place-order')).toBeDisabled();
    for (const slug of ['sold', 'long-gone']) await page.locator(`[data-slug="${slug}"]`).getByTestId('line-remove').click();
    await expect(id(page, 'sum-total')).toHaveText('₹489');
    for (const name of ['name', 'phone', 'address']) await expect(id(page, `field-${name}`)).toHaveValue('');
    await fill(page);
    await settled(page);
    await id(page, 'place-order').click();
    await expect(id(page, 'order-screen')).toBeVisible();
    expect(sent[0].payload.items).toEqual([{ slug: 'full-500', qty: 1 }]);
    expect(sent[0].payload.clientTotals.total).toBe(489);
  });

  const V1_ORDER = (hours, more = {}) => JSON.stringify({ ref: 'TK-2512-E915', payable: 490, ts: Date.now() - hours * 3_600_000, ...more });
  test('its last order: number, amount and WhatsApp, no way to pay, also with pieces in the cart', async ({ page }) => {
    await phone(page, { tk_last_order_v1: V1_ORDER(2), tk_cart_v1: V1 });
    await page.goto('/cart/');
    const box = id(page, 'old-order');
    await expect(box).toBeVisible();
    await expect(box).toContainText('Your order TK-2512-E915 for ₹490');
    const href = await box.getByRole('link').getAttribute('href');
    expect(decodeURIComponent(href.replace(/\+/g, ' '))).toContain('my order TK-2512-E915 for ₹490');
    expect(await box.innerHTML()).not.toMatch(/upi:|@/);
    await expect(id(page, 'bag-line')).toHaveCount(2);
  });
  test('its last order stands only with the cart: not while an order is sent, and not on its failure', async ({ page }) => {
    const hold = holdAnswer();
    await answer(page, { ...NO({ code: 'SERVER', message: 'x', retryable: false }), until: hold.until });
    await phone(page, { tk_last_order_v1: V1_ORDER(2) });
    await openBag(page, [{ slug: 'full-500', qty: 1 }]);
    const box = id(page, 'old-order');
    await expect(box).toBeVisible();
    await fill(page);
    await settled(page);
    await id(page, 'place-order').click();
    await expect(id(page, 'placing')).toBeVisible();
    await expect(box).toBeHidden();
    hold.release();
    await expect(id(page, 'place-failed')).toBeVisible();
    await expect(box).toBeHidden();
    await settled(page);
    await id(page, 'back-to-details').click();
    await expect(id(page, 'bag-line')).toHaveCount(1);
    await expect(box).toBeVisible();
  });
  for (const [name, value] of [['older than 3 days', V1_ORDER(73)], ['with markup in the number', V1_ORDER(1, { ref: '<img src=x>' })], ['without an amount', V1_ORDER(1, { payable: 0 })], ['cut short', '{"ref":']])
    test(`a last order ${name} is not shown, and does not stay`, async ({ page }) => {
      await phone(page, { tk_last_order_v1: value });
      await page.goto('/cart/');
      await expect(id(page, 'bag-empty')).toBeVisible();
      await expect(id(page, 'old-order')).toBeHidden();
      if (!value.endsWith(':')) expect(await page.evaluate(() => localStorage.getItem('tk_last_order_v1'))).toBeNull();
    });
});

test.describe('the form', () => {
  for (const typed of ['+91 90000 00001', '919000000001', '90000 00001', '09000000001', '90000-00001'])
    test(`the phone "${typed}", typed key by key, is ordered as 9000000001`, async ({ page }) => {
      const sent = await answer(page, saved());
      await openBag(page, [{ slug: 'full-500', qty: 1 }]);
      await fill(page);
      await id(page, 'field-phone').fill('');
      await id(page, 'field-phone').pressSequentially(typed);
      await settled(page);
      await id(page, 'place-order').click();
      await expect(id(page, 'order-screen')).toBeVisible();
      expect(sent[0].payload.customer.phone).toBe('9000000001');
    });

  for (const [when, first] of [['the page pointed at', true], ['shown wrong before any press', false]])
    test(`a wrong phone, ${when}: once it is right, the first tap on "Place order" orders`, async ({ page }, info) => {
      const sent = await answer(page, saved());
      await openBag(page, [{ slug: 'full-500', qty: 1 }]);
      await fill(page, { ...WHO, phone: '90000' });
      await expect(id(page, 'field-city')).toHaveValue('Sample City');
      const button = id(page, 'place-order');
      if (first) {
        await settled(page);
        await button.click();
        await expect(id(page, 'field-phone')).toHaveAttribute('aria-invalid', 'true');
        expect(sent).toHaveLength(0);
      } else await id(page, 'field-name').focus();
      await id(page, 'field-phone').fill(WHO.phone); // the cursor stays in the field
      await expect(id(page, 'field-phone')).not.toHaveAttribute('aria-invalid', 'true');
      await settled(page);
      if (info.project.name === 'desktop') await button.click();
      else await button.tap();
      await expect(id(page, 'order-screen')).toBeVisible();
      expect(sent).toHaveLength(1);
    });

  test('what she types arrives in the sheet sign for sign: Marathi, a comma, quotes, a formula, a long address', async ({ page, request }) => {
    await reset(request);
    const who = {
      name: 'सूर्‍यवंशी D\u2019Souza', phone: '9000000001', pincode: '411038',
      address: 'घर क्रमांक १२, नमुना गल्ली, नमुना मंदिराजवळ, दुसरा मजला, "जुन्या" बाजाराच्या मागे, नमुना पेठ '.repeat(3).trim(),
      note: '=1+1 "नमुना"', giftMessage: "'आजीकडून प्रेम, <b>",
    };
    await putBag(page, [{ slug: slugs[0], qty: 1 }]);
    await page.goto('/cart/');
    await fill(page, who);
    await expect(id(page, 'field-city')).toHaveValue('Sample City');
    await settled(page);
    await id(page, 'place-order').click();
    await expect(id(page, 'order-screen')).toBeVisible();
    const { v2, outbox } = await sheet(request);
    expect(v2.Orders).toHaveLength(1);
    expect(v2.Orders[0]).toMatchObject({ ...who, phone: '+919000000001', city: 'Sample City', state: 'Sample State' });
    expect(JSON.stringify(v2.Orders[0])).not.toContain('#FORMULA!');
    // The shop's email names the order and the city, and leaves the rest of her details to the sheet.
    const mail = outbox.map((m) => `${m.subject}\n${m.body}`).join('\n');
    for (const v of [v2.Orders[0].ref, 'City: Sample City', 'There is a note.']) expect(mail).toContain(v);
    for (const v of [who.name, who.phone, who.address, who.note, who.giftMessage]) expect(mail).not.toContain(v);
  });

  test('the server never answers: no order screen, the pieces stay, and nothing asks to pay', async ({ page, request }) => {
    await reset(request);
    await answer(page, 'offline');
    await openBag(page, [{ slug: 'full-500', qty: 1 }]);
    await fill(page);
    await settled(page);
    await id(page, 'place-order').click();
    await expect(id(page, 'retry')).toBeVisible({ timeout: 40_000 });
    await expect(id(page, 'order-screen')).toHaveCount(0);
    expect(await page.locator('#checkout').innerHTML()).not.toMatch(/upi:/);
    expect(await storage(page)).toContain('full-500');
    expect((await sheet(request)).v2?.Orders ?? []).toHaveLength(0);
  });
});

test.describe('what can be seen and heard', () => {
  /** Every text and every control of the page, with its colours, against the background that it stands on. */
  const contrast = (page) =>
    page.evaluate(() => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
      const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
      const lum = (c) => c.map((v) => ((v /= 255), v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
      const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
      const ground = (el) => { const all = []; for (let e = el; e; e = e.parentElement) all.push(rgba(getComputedStyle(e).backgroundColor)); return all.reverse().reduce((under, top) => over(top, under), [255, 255, 255]); };
      const low = [];
      for (const el of document.querySelectorAll('#checkout *, header *')) {
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
        const field = /^(INPUT|TEXTAREA)$/.test(el.tagName);
        if ((!own && !field) || !el.checkVisibility({ visibilityProperty: true }) || el.closest('[disabled], [aria-hidden="true"], .co-unseen')) continue;
        if (el.getBoundingClientRect().width < 2) continue;
        const cs = getComputedStyle(el);
        const px = parseFloat(cs.fontSize);
        const need = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700) ? 3 : 4.5;
        const bg = ground(el);
        const colours = [cs.color, ...(field && el.placeholder ? [getComputedStyle(el, '::placeholder').color] : [])];
        for (const c of colours) { const r = ratio(over(rgba(c), bg), bg); if (r < need) low.push(`${el.tagName} "${(el.innerText || el.placeholder || '').slice(0, 30)}" ${r.toFixed(2)}`); }
      }
      return low;
    });

  for (const colorScheme of ['light', 'dark']) {
    test(`every text of the cart, its errors and a failure reaches the contrast of WCAG AA (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await answer(page, NO({ code: 'SERVER', message: 'x', retryable: false }));
      await openBag(page, [{ slug: 'full-500', qty: 1 }, { slug: 'sold', qty: 1 }]);
      await expect(id(page, 'bag-line')).toHaveCount(2);
      expect(await contrast(page), 'a sold-out piece').toEqual([]);
      await page.locator('[data-slug="sold"]').getByTestId('line-remove').click();
      await settled(page);
      await id(page, 'place-order').click();
      await expect(id(page, 'field-phone')).toHaveAttribute('aria-invalid', 'true');
      expect(await contrast(page), 'errors').toEqual([]);
      await fill(page);
      await settled(page);
      await id(page, 'place-order').click();
      await expect(id(page, 'whatsapp-order')).toBeVisible();
      expect(await contrast(page), 'a failure').toEqual([]);
    });
    test(`every text of the pay screen reaches it too (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await reopen(page, record());
      await expect(id(page, 'ive-paid')).toBeVisible();
      expect(await contrast(page)).toEqual([]);
    });
  }

  test('Tab reaches every control of the cart in the order of the page, each with a name and a ring that can be seen', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari leaves links out of the Tab order unless its owner asks for them');
    await openBag(page, [{ slug: 'full-500', qty: 2 }]);
    await fill(page);
    await page.locator('#co-title').focus();
    const seen = [];
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      const at = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el?.closest('#checkout')) return null;
        const cs = getComputedStyle(el);
        const name = el.getAttribute('aria-label') || el.labels?.[0]?.innerText || el.innerText;
        const nums = (c) => c.match(/[\d.]+/g).map(Number);
        const lum = (c) => nums(c).slice(0, 3).map((v) => ((v /= 255), v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, k) => n + v * [0.2126, 0.7152, 0.0722][k], 0);
        let under = el.parentElement;
        while (under && /, 0\)$|^transparent$/.test(getComputedStyle(under).backgroundColor)) under = under.parentElement;
        const [x, y] = [lum(cs.outlineColor), lum(under ? getComputedStyle(under).backgroundColor : 'rgb(255,255,255)')].sort((a, b) => b - a);
        return { id: el.dataset.testid ?? el.tagName, name: name?.trim(), ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2, contrast: (x + 0.05) / (y + 0.05), y: el.getBoundingClientRect().top + scrollY };
      });
      if (!at) break;
      seen.push(at);
    }
    expect(seen.filter((s) => !s.name || !s.ring || s.contrast < 3)).toEqual([]);
    const order = seen.map((s) => s.id);
    for (const want of ['line-qty', 'line-remove', 'code', 'field-name', 'field-phone', 'field-address', 'field-pincode', 'gift-wrap', 'place-order']) expect(order).toContain(want);
    expect(order.indexOf('place-order')).toBeGreaterThan(order.indexOf('field-name'));
    expect(order).not.toContain('website');
  });
});

test('an order that is not paid can be found from the cart, whatever is added after it', async ({ page }) => {
  await reopen(page, record(), [{ slug: 'full-200', qty: 1 }]);
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  await id(page, 'leave-order').click();
  await expect(id(page, 'bag-line')).toHaveCount(1);
  await expect(id(page, 'last-order')).toContainText('TK-000000-FAKA');
  await id(page, 'last-order').click();
  await expect(id(page, 'order-ref')).toHaveText('TK-000000-FAKA');
});

test.describe('the switch', () => {
  test('/contact/ and /privacy/ say what is true with ordering on the site, and with WhatsApp only', async ({ request }) => {
    const text = async (url) => (await (await request.get(url)).text()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const site = { contact: await text('/contact/'), privacy: await text('/privacy/') };
    const wa = { contact: await text(`${WHATSAPP_URL}/contact/`), privacy: await text(`${WHATSAPP_URL}/privacy/`) };
    expect(site.contact).toContain('You do not need to message us first.');
    expect(wa.contact).not.toContain('You do not need to message us first.');
    expect(wa.contact).toContain('then send the cart to us on WhatsApp');
    for (const said of ['public pincode service', 'What you type in the order form', 'stops two tabs']) {
      expect(site.privacy).toContain(said);
      expect(wa.privacy).not.toContain(said);
    }
    for (const page of [site, wa]) expect(page.privacy).toContain('It also keeps a code, so that you can tell us about your payment from this device.');
  });
  test('no page of the shop says "bag" where the site says "cart"', async ({ request }) => {
    const pages = [...(await (await request.get('/sitemap-0.xml')).text()).matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)</g)].map((m) => m[1]);
    expect(pages.length).toBeGreaterThan(20);
    for (const base of ['', WHATSAPP_URL])
      for (const path of [...pages, '/cart/']) {
        const html = (await (await request.get(base + path)).text()).replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ');
        expect(html, base + path).not.toMatch(/\b(your|my|the|this) bag\b/i);
      }
  });
});

test('a very large amount is whole on a 320 px screen with text twice as large; nothing floats over the form; no buzzword', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openBag(page, [{ slug: 'full-1000', qty: 25 }], (shop) => {
    shop.products.find((p) => p.slug === 'full-1000').price = 99_999;
    return shop;
  });
  await expect(id(page, 'place-order')).toBeEnabled();
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  const { wide, cut, floating, text } = await page.evaluate(() => {
    const seen = [...document.querySelectorAll('#checkout *')].filter((el) => el.checkVisibility() && !el.closest('.co-unseen, .co-trap'));
    const money = seen.filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.data.includes('₹')));
    return {
      wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      cut: money.filter((el) => { const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()].some((b) => b.right > innerWidth + 0.5 || b.left < -0.5); }).map((el) => el.textContent),
      floating: seen.filter((el) => /fixed|sticky/.test(getComputedStyle(el).position)).map((el) => el.className),
      text: document.querySelector('#checkout').innerText,
    };
  });
  expect([wide, cut, floating]).toEqual([0, [], []]);
  expect(text).toContain('₹19,99,980'); // 25 pieces of ₹99,999 less 20%
  expect(text).not.toMatch(/\b(unlock|seamless|elevate|curated|stunning|breathtaking|exquisite|luxurious|must-have|limited stock|hurry|game-changer|unleash)\b/i);
});
