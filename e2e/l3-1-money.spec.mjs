// breaker, L3-1 B, question 2: the amount on the button, the amount sent, the amount shown after.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';
import { NO, WHO, answer, closeNetwork, fill, openBag, rupees, saved } from './bag-shop.mjs';

const AB = [{ slug: 'full-500', qty: 1 }, { slug: 'full-200', qty: 1 }];
const id = (page, name) => page.getByTestId(name);
const amount = async (page) => rupees(await id(page, 'place-order').innerText());
const ready = async (page, lines, change) => {
  await openBag(page, lines, change);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
};

test.beforeEach(({ page }) => closeNetwork(page));

for (const [how, width, typed] of [['mouse', 1280, '2'], ['mouse', 1280, '4'], ['mouse', 360, '2'], ['finger', 360, '2'], ['finger', 360, '4']])
  test(`quantity ${typed} typed and then "Place order" at once (${how}, ${width} px): never an order for a total she has not seen`, async ({ page, hasTouch }) => {
    test.skip(how === 'finger' && !hasTouch, 'a finger needs a touch screen');
    await page.setViewportSize({ width, height: 800 });
    const sent = await answer(page, saved());
    await ready(page, [{ slug: 'full-200', qty: 1 }]);
    const button = id(page, 'place-order');
    await id(page, 'line-qty').fill(typed);
    // On a slow computer the page can still move after the first scroll, so it is repeated until the button stays in sight.
    await expect(async () => {
      await button.evaluate((b) => b.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForTimeout(400);
      const at = await button.boundingBox();
      expect(at.y > 0 && at.y + at.height < 800, 'the button is on the screen').toBe(true);
    }).toPass({ timeout: 15_000 });
    await page.evaluate(() => {
      window.seenClicks = [];
      for (const t of ['pointerdown', 'click', 'submit']) addEventListener(t, (e) => window.seenClicks.push([t, e.target.dataset?.testid ?? e.target.tagName, document.querySelector('[data-testid=place-order]')?.innerText]), true);
    });
    const seen = await amount(page);
    const box = await button.boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    if (how === 'finger') await page.touchscreen.tap(x, y);
    else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.waitForTimeout(80);
      await page.mouse.up();
    }
    expect(y > 0 && y < 800, 'the press is on the screen').toBe(true);
    await page.waitForTimeout(700);
    const totals = sent.map((b) => b.payload.clientTotals.total);
    console.log(JSON.stringify(await page.evaluate(() => window.seenClicks)));
    console.log(`[${how} ${width} ${typed}] button said ${seen}, sent ${JSON.stringify(totals)}, now: ${(await page.locator('.co-side, [data-testid=order-screen]').innerText()).replace(/\s+/g, ' ').slice(0, 130)}`);
    for (const b of sent) expect([b.payload.items[0].qty, b.payload.clientTotals.total]).toEqual([Number(typed), seen]);
  });

test('a code that ends while the page is open: the next press shows the new total and sends nothing', async ({ page }) => {
  const sent = await answer(page, saved());
  await page.clock.install({ time: new Date('2026-12-24T18:20:00Z') }); // 23:50 in India
  await ready(page, [{ slug: 'full-500', qty: 1 }], (s) => {
    s.settings.offers.codes.push({ code: 'LASTDAY', percentOff: 50, validUntil: '2026-12-24' });
    return s;
  });
  await id(page, 'code').fill('LASTDAY');
  await id(page, 'code-apply').click();
  const before = await amount(page);
  await page.clock.runFor(15 * 60_000);
  await id(page, 'place-order').click();
  await expect(id(page, 'checkout')).toContainText('Your total is now');
  expect(sent).toHaveLength(0);
  const after = await amount(page);
  expect(after).toBeGreaterThan(before);
  await page.waitForTimeout(800); // a press right after a change does not count (S3)
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  expect(sent[0].payload.clientTotals.total).toBe(after);
  expect(sent[0].payload.offerCode).toBeUndefined();
});

test('another tab changes the bag: the button follows, and the press sends what it says', async ({ page, context }) => {
  const sent = await answer(page, saved());
  await ready(page, AB);
  const first = await amount(page);
  const other = await context.newPage();
  await closeNetwork(other);
  await other.goto('/cart/');
  await other.evaluate(() => localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: 'full-200', qty: 3 }])));
  await expect.poll(() => amount(page)).not.toBe(first);
  const now = await amount(page);
  await page.waitForTimeout(800); // a press right after a change does not count (S3)
  await id(page, 'place-order').click();
  await expect(id(page, 'order-total')).toBeVisible();
  expect(sent[0].payload.clientTotals.total).toBe(now);
  expect(sent[0].payload.items).toEqual([{ slug: 'full-200', qty: 3 }]);
});

test('a code typed over the applied one: no order. A code cleared: it is off, and the button says so', async ({ page }) => {
  const sent = await answer(page, saved());
  await ready(page, AB);
  await id(page, 'code').fill('SAMPLE30');
  await id(page, 'code-apply').click();
  const withCode = await amount(page);
  for (const typed of ['SAMPLE5', 'x']) {
    await id(page, 'code').fill(typed);
    await page.waitForTimeout(800);
    await id(page, 'place-order').click();
    await expect(id(page, 'code-said')).toContainText('Press Apply');
  }
  // Fix round 2 (C1): these two expected "Tap Apply" before, with nothing in the field to apply.
  for (const typed of ['', '  ']) {
    await id(page, 'code').fill('SAMPLE30');
    await id(page, 'code-apply').click();
    await expect.poll(() => amount(page)).toBe(withCode);
    await id(page, 'code').fill(typed);
    await expect.poll(() => amount(page)).not.toBe(withCode);
    await expect(id(page, 'code-said')).toBeEmpty();
  }
  expect(sent).toHaveLength(0);
});

test('60 random steps: every message carries the amount and the pieces that were on the page', async ({ page }) => {
  test.setTimeout(200_000);
  let seed = 31;
  const rnd = (n) => ((seed = (seed * 1103515245 + 12345) % 2147483648) >> 8) % n;
  const wrong = [];
  // The server has its own prices from time to time; otherwise nothing is saved, so that the page goes on.
  const sent = await answer(page, () =>
    rnd(3) ? NO({ code: 'RATE_LIMITED', message: 'x', retryable: true }) : NO({ code: 'UNAVAILABLE', message: 'x', retryable: false, detail: { slugs: ['two-left'] } }));
  await ready(page, AB);
  for (let i = 0; i < 60; i++) {
    const step = rnd(7);
    if (step === 0) await page.evaluate((q) => localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: 'full-500', qty: q }, { slug: 'sale-200', qty: 1 }])), 1 + rnd(4));
    if (step === 1) await id(page, 'line-qty').first().fill(String(1 + rnd(5)));
    if (step === 2) await id(page, 'gift-wrap').click();
    if (step === 3) await id(page, 'code').fill(['SAMPLE30', 'SAMPLE5', 'NOPE1', ''][rnd(4)]);
    if (step === 4) await id(page, 'code-apply').click();
    if (step === 5) await page.getByRole('button', { name: 'One more' }).first().click();
    const button = id(page, 'place-order');
    if (await button.isDisabled()) { await page.reload(); continue; }
    await page.getByRole('heading', { name: 'Your cart' }).first().click(); // leaves the field first
    await page.waitForTimeout(800); // a press right after a change does not count (S3)
    const seen = await amount(page);
    const n = sent.length;
    await button.click();
    await page.waitForTimeout(150);
    if (sent.length > n && sent.at(-1).payload.clientTotals.total !== seen) wrong.push([step, seen, sent.at(-1).payload.clientTotals.total]);
    if (await id(page, 'back-to-details').isVisible()) await id(page, 'back-to-details').click();
  }
  console.log('sent', sent.length);
  expect(sent.length).toBeGreaterThan(10);
  expect(wrong).toEqual([]);
});

test('storage edited to nonsense: the page works or says so, and never sends an amount it does not show', async ({ page }) => {
  test.setTimeout(110_000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const sent = await answer(page, NO({ code: 'RATE_LIMITED', message: 'x', retryable: true }));
  await openBag(page, AB);
  const K = 'AAAAAAAAAAAAAAAAAAAAAA';
  const pay = (over = {}) => ({ items: [{ slug: 'full-500', qty: 1 }], customer: { name: 'Sample', phone: '9000000001' }, clientTotals: { total: 1 }, ...over });
  const cases = {
    tk_cart_v2: ['', 'null', '{}', '[null,1,"x",[]]', '[{"slug":"full-500","qty":-3}]', '[{"slug":"full-500","qty":1e308}]', '[{"slug":"full-500","qty":2.7}]',
      '[{"slug":"full-500","qty":1,"price":1,"personalisation":{"x":"<b>"}}]', '[{"slug":"__proto__","qty":1}]', '[{"slug":"constructor","qty":1}]',
      '[{"slug":"own","qty":1,"personalisation":[1,2]}]', '[{"slug":"own","qty":1,"personalisation":"abc"}]',
      JSON.stringify(Array.from({ length: 60 }, (_, i) => ({ slug: `x-${i}`, qty: 1 })))],
    tk_checkout_key_v2: ['1', '{"key":5}', `{"key":"${K}","firstSent":1e300}`, `{"key":"${K}","firstSent":-1,"done":"x"}`, `{"key":"${K}","done":[1,null,"${K}"]}`],
    tk_last_order_v2: ['1', '{}', '{"ref":"<img src=x onerror=alert(1)>","total":1}', '{"ref":"TK-000000-FAKA","total":-5,"status":"Placed","claimToken":"x","serverTime":"x","firstSent":1}'],
    session: ['1', '{"draft":5}', '{"draft":{"name":{"a":1},"offerCode":7,"giftWrap":"yes"}}', '{"draft":{"offerCode":"SAMPLE30"}}',
      ...[pay(), pay({ items: [{ slug: 'full-500', qty: 1, personalisation: 5 }] }), pay({ items: [{ slug: 'own', qty: 1, personalisation: { initials: {}, colour: 7 } }] }), pay({ items: [] }), pay({ clientTotals: { total: -1e21 } }), pay({ customer: { name: '', phone: '', city: 'x' } }),
        pay({ items: [{ slug: 'x'.repeat(9999), qty: -1 }] })].map((payload) => JSON.stringify({ sent: { key: K, payload, firstSent: 1 } }))],
  };
  for (const [key, values] of Object.entries(cases))
    for (const value of values) {
      errors.length = 0;
      await page.evaluate(([k, v, ab]) => {
        localStorage.clear();
        for (const x of Object.keys(sessionStorage)) if (x !== 'test-bag') sessionStorage.removeItem(x);
        localStorage.setItem('tk_cart_v2', ab);
        (k === 'session' ? sessionStorage : localStorage).setItem(k === 'session' ? 'tk_checkout_v2' : k, v);
      }, [key, value, JSON.stringify(AB)]);
      await page.reload({ waitUntil: 'networkidle' }); // else "Try again" is sometimes not there yet, and the case checks nothing
      const what = `${key} ${value.slice(0, 90)}`;
      await expect(page.locator('#co-title'), what).toBeVisible();
      expect(errors, what).toEqual([]);
      const text = await page.locator('#checkout').innerText();
      expect(text, what).not.toMatch(/NaN|undefined|\[object|Infinity/);
      if (await id(page, 'retry').isVisible()) {
        const shown = await id(page, 'sent-order').locator('dd').last().innerText();
        const said = rupees(shown) * (/[-\u2212]/.test(shown) ? -1 : 1); // one case has a total below zero, and the page says so
        const n = sent.length;
        await id(page, 'retry').click();
        await expect.poll(() => sent.length, what).toBe(n + 1);
        expect(sent.at(-1).payload.clientTotals.total, what).toBe(said);
      }
    }
});

test('new prices, then another bag, then Back and a code: the button and the message stay equal', async ({ page }) => {
  let round = 0;
  const news = ({ payload }) => {
    if (round++ < 1)
      return NO({ code: 'PRICE_CHANGED', message: 'x', retryable: false, detail: {
        totals: { itemsSubtotal: 800, discount: 160, delivery: 0, wrapFee: 0, total: 640 },
        lines: [{ index: 0, slug: 'full-500', unitPrice: 600, lineTotal: 600 }, { index: 1, slug: 'full-200', unitPrice: 200, lineTotal: 200 }],
        offerLabel: '20% off full-price pieces, on orders of ₹500 or more', codeStatus: null } });
    return saved()({ payload });
  };
  const sent = await answer(page, news);
  await ready(page, AB);
  await id(page, 'place-order').click();
  await expect(id(page, 'checkout')).toContainText('Prices were updated');
  expect(await amount(page)).toBe(640);
  await page.getByRole('button', { name: 'One more' }).nth(1).click();
  await expect.poll(() => amount(page)).toBe(800); // 600 + 400 = 1000, less 20%
  const stale = await id(page, 'checkout').getByRole('alert').allInnerTexts();
  console.log('notice after the bag changed again:', JSON.stringify(stale));
  await page.waitForTimeout(800); // a press right after a change does not count (S3)
  await id(page, 'place-order').click();
  await expect(id(page, 'order-total')).toHaveText('₹800');
  expect(sent.at(-1).payload.clientTotals.total).toBe(800);
  // The notice next to the button may not go on naming another "new total".
  expect(stale.join(' ')).not.toContain('₹640');
});
