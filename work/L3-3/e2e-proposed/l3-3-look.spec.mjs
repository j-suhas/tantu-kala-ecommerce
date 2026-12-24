// L3-3 part A: every state of the order screens at the widths that matter, also with text twice as large; the design
// points of L3-1 part B; and pictures in work/L3-3/screens/ (only with TK_SHOTS=1).
import { test, expect } from '@playwright/test';
import { NO, closeNetwork, fill, openBag, putBag, useFixture } from '../../L3-1/e2e-proposed/bag-shop.mjs';
import { REF, claimed, id, order, record, reopen, server, settled } from './pay-shop.mjs';

const AB = [{ slug: 'full-500', qty: 1 }, { slug: 'full-1000', qty: 2 }];
const view = (page, v) => expect(id(page, 'order-screen')).toHaveAttribute('data-view', v);
const pay = (own) => async (p) => {
  if (own) {
    await server(p, {});
    await order(p, AB);
  } else await reopen(p, record({ total: 123456 }), [{ slug: 'full-500', qty: 2 }]);
  await view(p, 'pay');
  await settled(p);
};
const claim = (reply, v) => async (p) => {
  await server(p, { claim: [reply] });
  await order(p, AB);
  await id(p, 'ive-paid').click();
  await view(p, v);
};
const bringsBack = (status, v) => async (p) => {
  await reopen(p, record({ status }));
  await view(p, v);
};
const place = (reply) => async (p) => {
  await server(p, { create: [reply] });
  await openBag(p, AB);
  await fill(p);
  await expect(id(p, 'field-city')).toHaveValue('Sample City');
  await p.waitForTimeout(750);
  await id(p, 'place-order').click();
};
const STATES = {
  '01-placed-pay': pay(true),
  '02-placed-qr-open': async (p) => { await pay(true)(p); await p.locator('.co-more > summary').click(); await expect(id(p, 'qr')).toBeVisible(); await expect(id(p, 'pay-app')).toBeVisible(); },
  '03-reopened': pay(false),
  '04-copied': async (p) => {
    await p.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} }, configurable: true });
      const later = window.setTimeout;
      window.setTimeout = (f, ms, ...more) => (ms === 3000 ? 0 : later(f, ms, ...more)); // "Copied" stays while the pictures are taken
    });
    await pay(true)(p);
    await id(p, 'copy-upi').click();
    await expect(id(p, 'copy-upi')).toHaveText('✓ Copied');
  },
  '05-copy-blocked': async (p) => {
    await p.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }));
    await pay(true)(p);
    await id(p, 'copy-upi').click();
    await expect(p.getByText('We marked the text for you: press and hold')).toBeVisible();
  },
  '06-no-upi-app': async (p) => {
    await pay(true)(p);
    if (await id(p, 'show-app').count()) await id(p, 'show-app').click();
    await p.evaluate(() => document.addEventListener('click', (e) => e.target.closest('a[href^="upi:"]') && e.preventDefault()));
    await id(p, 'pay-app').click();
    await expect(id(p, 'pay-ways')).toContainText('Did no UPI app open?');
  },
  '07-claiming': claim({ ...claimed(), wait: 60_000 }, 'claiming'),
  '08-claim-not-saved': claim(NO({ code: 'SERVER', message: 'x', retryable: true }), 'unsaved'),
  '09-claim-refused': claim(NO({ code: 'NOT_FOUND', message: 'x', retryable: false }), 'unsaved'),
  '10-claimed': claim(claimed(), 'claimed'),
  '11-further-on': bringsBack('Shipped', 'done'),
  '12-expired': bringsBack('Expired', 'expired'),
  '13-cancelled': bringsBack('Cancelled', 'cancelled'),
  '14-too-old': async (p) => { await reopen(p, record({ hours: 73 })); await view(p, 'late'); },
  '15-clock-set-back': async (p) => { await reopen(p, record({ hours: -2 })); await view(p, 'clock'); },
  '16-unreadable': async (p) => { await reopen(p, record({ total: 0 })); await expect(id(p, 'order-unreadable')).toBeVisible(); },
  '17-did-not-load': async (p) => {
    await p.route('**/_astro/Placed.*.js', (r) => r.abort());
    await reopen(p, record());
    await expect(p.getByRole('link', { name: 'Load the page again' })).toBeVisible();
  },
  '18-another-order': async (p) => {
    await pay(true)(p);
    await p.evaluate((r) => localStorage.setItem('tk_last_order_v2', JSON.stringify(r)), record({ ref: 'TK-000000-FAKB' }));
    await p.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(p.getByText('There is another order from this phone')).toBeVisible();
  },
  '19-no-upi-id': async (p) => {
    await p.route('**/_astro/*.js', async (route) => {
      const res = await route.fetch();
      await route.fulfill({ response: res, body: (await res.text()).replace(/vpa:"[^"]+"/g, 'vpa:""') });
    });
    await reopen(p, record());
    await view(p, 'noUpi');
  },
  '20-placing': async (p) => { await place({ ok: true, wait: 60_000 })(p); await expect(id(p, 'placing')).toBeVisible(); },
  '21-no-confirmation': async (p) => { await place('offline')(p); await expect(id(p, 'retry')).toBeVisible({ timeout: 20_000 }); },
  '22-refused': async (p) => { await place(NO({ code: 'SERVER', message: 'x', retryable: false }))(p); await expect(id(p, 'place-failed')).toBeVisible(); },
  '23-too-many-orders': async (p) => { await place(NO({ code: 'RATE_LIMITED', message: 'x', retryable: true }))(p); await expect(id(p, 'retry')).toBeVisible(); },
};

/** What sticks out of the screen or is cut off, buttons under 44 px, and words or numbers on two lines. */
const faults = (big) => {
  const wide = document.documentElement.clientWidth;
  const out = [];
  if (document.documentElement.scrollWidth > wide) out.push(`page ${document.documentElement.scrollWidth} > ${wide}`);
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.co-unseen, .co-trap, .skip-link, noscript, style, script, path')) continue;
    const b = el.getBoundingClientRect();
    if (b.width && (b.right > wide + 0.5 || b.left < -0.5)) out.push(`${el.tagName}.${el.className} ${Math.round(b.left)}..${Math.round(b.right)}`);
    if (['BUTTON', 'A', 'DD', 'DT', 'B', 'SUMMARY', 'H1'].includes(el.tagName) && el.scrollWidth > el.clientWidth + 1 && el.clientWidth) out.push(`cut: ${el.tagName} ${el.textContent.slice(0, 40)}`);
    if (['BUTTON', 'A', 'SUMMARY', 'INPUT', 'TEXTAREA'].includes(el.tagName) && b.width && (b.width < 43.9 || b.height < 43.9)) out.push(`small: ${el.tagName} ${el.textContent.slice(0, 30)} ${b.width}x${b.height}`);
  }
  const walk = document.createTreeWalker(document.querySelector('#checkout'), NodeFilter.SHOW_TEXT);
  for (let node; (node = walk.nextNode()); ) {
    if (node.parentElement.closest('.co-unseen, .co-trap, .co-lines')) continue;
    // A UPI ID has no place to break at: with large text it may take two lines.
    for (const m of node.data.matchAll(/[^\s@]+(?=\s|$)/g)) {
      const range = document.createRange();
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      // With text twice as large an order number inside a sentence, and this long word in a notice, need two lines at 320 px.
      if (big && (/^TK-/.test(m[0]) || m[0] === 'confirmation,')) continue;
      if (!/@/.test(node.data) && new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1 && !/[-–]/.test(m[0].replace(/^TK-.*/, ''))) out.push(`broken: ${m[0]}`);
    }
  }
  return out;
};

for (const [name, go] of Object.entries(STATES))
  test(`${name}: fits 320, 360, 412 and 1280 px, also with text twice as large`, async ({ page }, info) => {
    test.setTimeout(90_000);
    await closeNetwork(page);
    await go(page);
    await expect(page.locator('h1')).toHaveCount(1);
    for (const text of ['100%', '200%'])
      for (const width of [320, 360, 412, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
        expect.soft(await page.evaluate(faults, text === '200%'), `${width} px, text ${text}`).toEqual([]);
        const big = text === '200%';
        const phone = info.project.name === 'android-small', desk = info.project.name === 'desktop';
        if (process.env.TK_SHOTS && ((phone && !big && width === 360) || (phone && big && width === 320) || (desk && !big && width === 1280)))
          await page.screenshot({ path: `work/L3-3/screens/${name}-${width}${big ? '-text200' : ''}.jpg`, type: 'jpeg', quality: 60, fullPage: true, scale: 'css' });
      }
  });

test('nothing moves for someone who asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await closeNetwork(page);
  await STATES['07-claiming'](page);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
});

test('M1 and M2: room under the heading, and after "too many orders" WhatsApp is the solid first button', async ({ page }) => {
  await closeNetwork(page);
  await STATES['23-too-many-orders'](page);
  const gap = await page.evaluate(() => document.querySelector('.co-notice').getBoundingClientRect().top - document.querySelector('h1').getBoundingClientRect().bottom);
  expect(gap).toBeGreaterThanOrEqual(12);
  const buttons = page.locator('#checkout .co-btn');
  await expect(buttons).toHaveText(['Send this order on WhatsApp', 'Try again']);
  await expect(buttons.nth(0)).not.toHaveClass(/co-btn-second/);
  await expect(buttons.nth(1)).toHaveClass(/co-btn-second/);
});
test('M2: with no confirmation "Try again" stays first', async ({ page }) => {
  await closeNetwork(page);
  await STATES['21-no-confirmation'](page);
  await expect(page.locator('#checkout .co-btn')).toHaveText(['Try again', 'Send this order on WhatsApp']);
});
test('N4: a sold-out piece says "Sold out"', async ({ page }) => {
  await closeNetwork(page);
  await openBag(page, [{ slug: 'sold', qty: 1 }]);
  await expect(id(page, 'line-price')).toHaveText('Sold out');
});
test('N6: no title of a notice ends with a full stop', async ({ page }) => {
  await closeNetwork(page);
  const titles = async () => page.locator('.co-notice strong').allInnerTexts();
  await STATES['23-too-many-orders'](page);
  const seen = await titles();
  await id(page, 'back-to-details').click();
  await page.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-200","qty":1}]'));
  await page.waitForTimeout(800);
  await id(page, 'place-order').click();
  await expect(page.locator('#co-problem')).toContainText('Your total is now');
  seen.push(...(await titles()));
  expect(seen.length).toBeGreaterThan(1);
  for (const t of seen) expect(t).not.toMatch(/\.$/);
});
test('N9: at 1280 px the logo stands where it stands in the shop', async ({ page }) => {
  await closeNetwork(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  const left = async (path, logo) => { await page.goto(path); return Math.round((await page.locator(logo).first().boundingBox()).x); };
  expect(await left('/cart/', '.co-logo')).toBe(await left('/shop/', 'header .logo'));
});
test('N10: the order number is on one line at 360 px, and at 320 px with text twice as large', async ({ page }) => {
  await closeNetwork(page);
  await reopen(page, record());
  await expect(id(page, 'order-ref')).toHaveText(REF);
  for (const [width, text] of [[360, '100%'], [320, '200%']]) {
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
    const lines = await id(page, 'order-ref').evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size; });
    expect(lines).toBe(1);
  }
});
