// L3-1 part B: from the bag to a saved order, with everything that can go wrong on the way (R-12, R-15, R-16,
// R-26, R-34; LLD-04 section 7). Amounts typed here were worked out by hand.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';
import { FIX, NO, TOKEN, WHO, answer, closeNetwork, festival, fill, holdAnswer, openBag, openPieces, putBag, reset, rupees, saved, sheet, storage, useFixture } from './bag-shop.mjs';

const AB = [{ slug: 'full-500', qty: 1 }, { slug: 'full-200', qty: 1 }];
const OWN = [{ slug: 'own', qty: 1, personalisation: { initials: 'QZX', colour: 'Red' } }];
const id = (page, name) => page.getByTestId(name);
/** She reads the total first: a press right after it changed does not count (S3). */
const place = async (page) => {
  await page.waitForTimeout(750);
  await id(page, 'place-order').click();
};
/** A press right after a new screen does not count (L3-3, ruling 17). */
const leave = async (page) => {
  await page.waitForTimeout(750);
  await id(page, 'leave-order').click();
};
const textOf = (href) => new URL(href).searchParams.get('text');

test.beforeEach(async ({ page, request }) => {
  await reset(request);
  await closeNetwork(page);
});

// With the shop's own pieces and the real order script. With samples, also when the shop has fewer than two pieces that
// anybody can order: the script does not know those, so the answer is a stub and the message takes the place of the row.
for (const from of ['the shop', 'samples']) test(`a real order, pieces from ${from}: the total shown is the total in the sheet, once, also after a double tap`, async ({ page, request }) => {
  const shop = await openPieces(request);
  const real = from === 'the shop' && shop.pieces.length > 1;
  if (from === 'the shop' && !real) test.info().annotations.push({ type: 'samples used', description: 'the shop has fewer than two open pieces' });
  const { pieces, settings } = real ? shop : { pieces: FIX.products, settings: FIX.settings };
  const [one, two] = pieces;
  if (!real) await useFixture(page);
  const sent = real ? null : await answer(page, saved());
  await putBag(page, [{ slug: one.slug, qty: 1 }, { slug: two.slug, qty: 2 }]);
  await page.goto('/cart/');

  // The sum, worked out here and not with the shop's own function.
  const unit = (p) => Math.ceil((p.price * (100 - p.discountPercent)) / 100);
  const lines = [[one, 1], [two, 2]].map(([p, q]) => ({ sum: unit(p) * q, full: !p.discountPercent }));
  const all = lines.reduce((n, l) => n + l.sum, 0);
  const full = lines.reduce((n, l) => n + (l.full ? l.sum : 0), 0);
  const costs = [0, ...settings.offers.auto.filter((o) => all >= o.minGoods).sort((a, b) => a.minGoods - b.minGoods).slice(-1).map((o) => o.percentOff)]
    .map((percent) => all - full + Math.ceil((full * (100 - percent)) / 100))
    .map((goods) => goods + (settings.shipping.freeAbove && goods >= settings.shipping.freeAbove ? 0 : settings.shipping.standard) + settings.giftWrap.fee);
  const expected = Math.min(...costs);

  await fill(page);
  await id(page, 'gift-wrap').check();
  await expect(id(page, 'sum-total')).toHaveText(new RegExp(expected.toLocaleString('en-IN')));
  await page.waitForTimeout(800); // a press right after a change does not count (S3)
  await id(page, 'place-order').dblclick();
  await expect(id(page, 'order-screen')).toHaveAttribute('data-screen', 'placed');
  expect(rupees(await id(page, 'order-total').innerText())).toBe(expected);
  const ref = await id(page, 'order-ref').innerText();

  const rows = real ? (await sheet(request)).v2.Orders : sent;
  expect(rows).toHaveLength(1);
  const row = JSON.stringify(rows[0]);
  if (real) expect(row).toContain(ref);
  expect(row).toContain(String(expected));

  // R-26: nothing personal stays, and the bag is empty.
  const kept = await storage(page);
  for (const v of Object.values(WHO)) expect(kept).not.toContain(v);
  expect(kept).not.toContain('Sample City');
  expect(JSON.parse(kept)[0].tk_cart_v2 ?? '[]').toBe('[]');

  // The token is nowhere on the page. Paying: L3-3.
  const html = await page.content();
  expect(html).not.toContain(JSON.parse(JSON.parse(kept)[0].tk_last_order_v2).claimToken);
  expect(page.url()).toMatch(/\/cart\/$/);

  await page.reload();
  await expect(id(page, 'order-ref')).toHaveText(ref);
  await leave(page);
  await expect(id(page, 'bag-empty')).toBeVisible();
  await id(page, 'last-order').click();
  await expect(id(page, 'order-ref')).toHaveText(ref);
});

test('500 and 200 with 20% off, delivery 89 and wrap 30 is 679, and that is what is sent', async ({ page }) => {
  const hold = holdAnswer();
  const sent = await answer(page, { until: hold.until, ...NO({ code: 'SERVER', message: 'x', retryable: false }) });
  await openBag(page, AB);
  await expect(id(page, 'sum-pieces')).toHaveText('₹700');
  await expect(id(page, 'sum-offer')).toHaveText('−₹140');
  await expect(id(page, 'sum-delivery')).toHaveText('₹89');
  await expect(page.getByText('Add ₹48 more for free delivery')).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '93');
  await id(page, 'gift-wrap').check();
  await expect(id(page, 'sum-wrap')).toHaveText('₹30');
  await expect(id(page, 'sum-total')).toHaveText('₹679');
  await fill(page, { ...WHO, phone: '+91 90000-00001', note: 'नमस्ते 🎁', giftMessage: 'जन्मदिन की शुभकामनाएँ 🎂' });
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await expect(id(page, 'place-order')).toHaveText('Place order for ₹679');
  await place(page);
  await expect(id(page, 'place-order')).toHaveAttribute('aria-busy', 'true');
  await expect(id(page, 'placing')).toBeVisible();
  hold.release();
  await expect(id(page, 'place-failed')).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0].payload).toEqual({
    items: AB,
    giftWrap: true,
    giftMessage: 'जन्मदिन की शुभकामनाएँ 🎂',
    note: 'नमस्ते 🎁',
    customer: { name: WHO.name, phone: '9000000001', address: WHO.address, pincode: WHO.pincode, city: 'Sample City', state: 'Sample State' },
    clientTotals: { itemsSubtotal: 700, discount: 140, delivery: 89, wrapFee: 30, total: 679 },
    source: { landingPath: '/cart/' },
  });
  // Refused for good (R-16): WhatsApp with the order filled in, no Retry, and no phone or address in the link.
  await expect(id(page, 'retry')).toHaveCount(0);
  const message = textOf(await id(page, 'whatsapp-order').getAttribute('href'));
  for (const s of ['1 x Sample piece A', '1 x Sample piece B', '₹679', WHO.name]) expect(message).toContain(s);
  for (const s of ['9000000001', WHO.address, WHO.pincode, sent[0].key]) expect(message).not.toContain(s);
  // Her details are still there.
  await id(page, 'back-to-details').click();
  await expect(id(page, 'field-address')).toHaveValue(WHO.address);
});

test('no answer: do not pay, and Retry sends the same bytes with the same key, also after a reload (R-12)', async ({ page }) => {
  const sent = await answer(page, 'offline', 'offline', 'offline', 'offline', saved());
  await openBag(page, AB);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await place(page);
  await expect(id(page, 'place-failed')).toContainText("don't pay yet", { timeout: 20_000 });
  await expect(id(page, 'place-failed').getByRole('alert')).toBeFocused();
  const before = sent.length;
  await page.reload();
  await expect(id(page, 'place-failed')).toContainText("don't pay yet");
  await expect(id(page, 'sent-order')).toContainText(WHO.name);
  await expect(id(page, 'sent-order')).toContainText('₹649');
  // The bag changes meanwhile: Retry is still about the order that was sent.
  await page.evaluate(() => localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: 'full-1000', qty: 1 }, { slug: 'full-500', qty: 1 }, { slug: 'full-200', qty: 1 }])));
  while (sent.length < 5 && !(await id(page, 'order-screen').isVisible())) {
    await id(page, 'retry').click();
    await expect(id(page, 'retry').or(id(page, 'order-screen'))).toBeVisible({ timeout: 20_000 });
  }
  await expect(id(page, 'order-screen')).toBeVisible();
  expect(sent.length).toBeGreaterThan(before);
  expect(new Set(sent.map((b) => JSON.stringify(b))).size).toBe(1);
  await expect(id(page, 'order-items')).toContainText('Sample piece B');
  await expect(id(page, 'order-items')).not.toContainText('long name');
  await expect(id(page, 'still-in-bag')).toContainText('1 piece');
  await leave(page);
  await expect(id(page, 'bag-line')).toHaveCount(1);
  await expect(id(page, 'field-name')).toHaveValue('');
});

test('a load while the order is on its way ends at "do not pay yet", not at an empty form', async ({ page }) => {
  await answer(page, { ...saved()({ payload: { clientTotals: { total: 649 } } }), wait: 4000 }, saved());
  await openBag(page, AB);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await place(page);
  await expect(id(page, 'placing')).toBeVisible();
  await page.reload();
  await expect(id(page, 'place-failed')).toContainText("don't pay yet");
  await id(page, 'retry').click();
  await expect(id(page, 'order-ref')).toHaveText('TK-000000-FAKA');
});

test('two tabs with one bag give one order', async ({ page, context, request }) => {
  const { pieces } = await openPieces(request);
  const bag = [{ slug: pieces[0].slug, qty: 1 }];
  const other = await context.newPage();
  await closeNetwork(other);
  for (const p of [page, other]) {
    await putBag(p, bag);
    await p.goto('/cart/');
    await fill(p);
    await expect(id(p, 'field-city')).toHaveValue('Sample City');
  }
  await place(page);
  await expect(id(page, 'order-screen')).toBeVisible();
  const ref = await id(page, 'order-ref').innerText();
  // The other tab hears of it. It sent nothing, so the order is not shown as its own (S1), and its bag is empty.
  await expect(other.locator('#co-problem')).toContainText(ref);
  await expect(id(other, 'bag-empty')).toBeVisible();
  await expect(id(other, 'order-screen')).toHaveCount(0);
  expect((await sheet(request)).v2.Orders).toHaveLength(1);
  // A draft that was never sent stays in its own tab until that closes (K-6); this tab sent its order.
  expect(await storage(page)).not.toContain(WHO.address);
});

test('two tabs that press at the same moment give one order', async ({ page, context, request }) => {
  const { pieces } = await openPieces(request);
  const other = await context.newPage();
  await closeNetwork(other);
  // The orders wait until both tabs have pressed. On a slow computer the first order was saved before the second press,
  // and then the second tab rightly has an empty cart and no button (the test above).
  let bothPressed;
  const pressed = new Promise((done) => { bothPressed = done; });
  let held = 0;
  for (const p of [page, other]) {
    await p.route(/\/exec(\?|$)/, async (route) => { held += 1; await pressed; await route.continue(); });
    await putBag(p, [{ slug: pieces[0].slug, qty: 1 }]);
    await p.goto('/cart/');
    await fill(p);
    await expect(id(p, 'field-city')).toHaveValue('Sample City');
  }
  await Promise.all([place(page), place(other)]);
  await expect.poll(() => held).toBeGreaterThan(0);
  bothPressed();
  for (const p of [page, other]) await expect(id(p, 'order-ref')).toBeVisible();
  expect((await sheet(request)).v2.Orders).toHaveLength(1);
});

test('new prices: the new total is shown, nothing is ordered, and the next press sends the new numbers', async ({ page }) => {
  // The server has 600 for piece A: 600 + 200 = 800, less 20% (160) = 640, so delivery is free.
  const totals = { itemsSubtotal: 800, discount: 160, delivery: 0, wrapFee: 0, total: 640 };
  const sent = await answer(page, NO({
    code: 'PRICE_CHANGED', message: 'x', retryable: false,
    detail: { totals, lines: [{ index: 0, slug: 'full-500', unitPrice: 600, lineTotal: 600 }, { index: 1, slug: 'full-200', unitPrice: 200, lineTotal: 200 }], offerLabel: '20% off full-price pieces, on orders of ₹500 or more', codeStatus: null },
  }), saved());
  await openBag(page, AB);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await place(page);
  const notice = page.getByRole('alert');
  await expect(notice).toContainText('Your new total is ₹640 (it was ₹649).');
  await expect(notice).toBeFocused();
  await expect(id(page, 'line-price').first()).toHaveText('₹600');
  await expect(id(page, 'place-order')).toHaveText('Place order for ₹640');
  await page.waitForTimeout(800);
  expect(sent).toHaveLength(1);
  await place(page);
  await expect(id(page, 'order-total')).toHaveText('₹640');
  expect(sent[1].payload.clientTotals).toEqual(totals);
});

test('a piece that went away on the server: marked, out of the total, and no order until it is removed', async ({ page }) => {
  const sent = await answer(page, NO({ code: 'UNAVAILABLE', message: 'x', retryable: false, detail: { slugs: ['full-200'] } }), saved());
  await openBag(page, AB);
  await fill(page);
  await place(page);
  await expect(page.getByRole('alert')).toContainText('Nothing has been ordered yet');
  await expect(id(page, 'bag-line').nth(1)).toContainText('sold out');
  await expect(id(page, 'place-order')).toBeDisabled();
  await id(page, 'bag-line').nth(1).getByTestId('line-remove').click();
  // 500 less 20% is 400, and 89.
  await expect(id(page, 'place-order')).toHaveText('Place order for ₹489');
  await place(page);
  await expect(id(page, 'order-total')).toHaveText('₹489');
  expect(sent[1].payload.items).toEqual([{ slug: 'full-500', qty: 1 }]);
});

test('the server wants to quote: no price to pay, WhatsApp with the pieces', async ({ page }) => {
  await answer(page, NO({ code: 'QUOTE_REQUIRED', message: 'x', retryable: false, detail: { reason: 'large-item' } }));
  await openBag(page, AB);
  await fill(page);
  await place(page);
  await expect(id(page, 'quote-only')).toBeVisible();
  await expect(id(page, 'place-order')).toHaveCount(0);
  const message = textOf(await id(page, 'quote-link').getAttribute('href'));
  expect(message).toContain('I would like a quote');
  expect(message).not.toMatch(/Total/);
});

for (const [name, field, target] of [['pincode', 'customer.pincode', 'co-pincode'], ['note', 'note', 'co-note']])
  test(`the server refuses the ${name}: the message is at the field and the link goes there`, async ({ page }) => {
    await answer(page, NO({ code: 'INVALID_FIELD', message: 'x', retryable: false, field }));
    await openBag(page, AB);
    await fill(page);
    await place(page);
    await expect(page.locator(`#${target}-err`)).toBeVisible();
    await page.getByRole('alert').getByRole('link').click();
    await expect(page.locator(`#${target}`)).toBeFocused();
    await expect(page.locator(`#${target}`)).toHaveAttribute('aria-invalid', 'true');
  });

test('"we may already have this": a new key only after "another order", and only with a new press', async ({ page }) => {
  const sent = await answer(page, NO({ code: 'INVALID_FIELD', message: 'x', retryable: false, field: 'key' }), saved());
  await openBag(page, AB);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await place(page);
  await expect(id(page, 'place-failed')).toContainText('already have this order');
  await expect(id(page, 'retry')).toHaveCount(0);
  await id(page, 'another-order').click();
  await expect(id(page, 'field-name')).toHaveValue(WHO.name);
  await page.waitForTimeout(300);
  expect(sent).toHaveLength(1);
  await place(page);
  await expect(id(page, 'order-screen')).toBeVisible();
  expect(sent[1].key).not.toBe(sent[0].key);
});

test('too many orders just now (R-15): Retry and WhatsApp, then "I have sent it" empties everything', async ({ page, context }) => {
  await context.route('https://wa.me/**', (r) => r.fulfill({ body: 'stub' }));
  await answer(page, NO({ code: 'RATE_LIMITED', message: 'x', retryable: true }));
  await openBag(page, OWN);
  await fill(page);
  await place(page);
  await expect(id(page, 'retry')).toBeVisible();
  await expect(id(page, 'place-failed')).toContainText('try again later');
  expect(textOf(await id(page, 'whatsapp-order').getAttribute('href'))).toContain('Initials: QZX, Colour: Red');
  await expect(id(page, 'sent-on-whatsapp')).toHaveCount(0);
  await Promise.all([context.waitForEvent('page'), id(page, 'whatsapp-order').click()]);
  await id(page, 'sent-on-whatsapp').click();
  await expect(id(page, 'bag-empty')).toBeVisible();
  const kept = await storage(page);
  for (const v of [...Object.values(WHO), 'QZX']) expect(kept).not.toContain(v);
});

for (const [status, screen] of [['Paid', 'paymentClaimed'], ['Expired', 'expired'], ['Cancelled', 'cancelled']])
  test(`a repeat that comes back as ${status} never says how to pay`, async ({ page }) => {
    await answer(page, saved(status));
    await openBag(page, AB);
    await fill(page);
    await place(page);
    await expect(id(page, 'order-screen')).toHaveAttribute('data-screen', screen);
    await expect(id(page, 'order-screen')).not.toContainText('how to pay');
  });

test('after an order with engraved text: Back, a load and storage show none of it (R-26)', async ({ page }) => {
  await answer(page, saved());
  await useFixture(page);
  await putBag(page, OWN);
  await page.goto('/shop/');
  await page.goto('/cart/');
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await place(page);
  await expect(id(page, 'order-screen')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('QZX');
  await page.goto('/about/');
  await page.goBack();
  await expect(id(page, 'order-screen')).toBeVisible();
  await leave(page);
  await page.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-500","qty":1}]'));
  await page.reload();
  // She left the order for the bag before, so the bag stays (PAY-DEVICE).
  await expect(id(page, 'last-order')).toBeVisible();
  for (const f of [...Object.keys(WHO), 'city', 'state']) await expect(id(page, `field-${f}`), f).toHaveValue('');
  const kept = await storage(page);
  for (const v of [...Object.values(WHO), 'QZX', 'Sample City']) expect(kept).not.toContain(v);
  expect(kept).toContain(TOKEN); // in storage only
  expect(await page.content()).not.toContain(TOKEN);
});

test('Back and a load keep what she typed in this tab, and a field she emptied stays empty', async ({ page }) => {
  await openBag(page, AB);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await id(page, 'field-note').fill('');
  await page.goto('/terms/');
  await page.goBack();
  await expect(id(page, 'field-name')).toHaveValue(WHO.name);
  await expect(id(page, 'field-note')).toHaveValue('');
  await page.reload();
  await expect(id(page, 'field-address')).toHaveValue(WHO.address);
  await expect(id(page, 'field-note')).toHaveValue('');
});

test('a bag that changed without this page knowing is shown first, not ordered', async ({ page }) => {
  const sent = await answer(page, saved());
  await openBag(page, AB);
  await fill(page);
  await page.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-1000","qty":1}]'));
  await place(page);
  await expect(page.getByRole('alert')).toContainText('Your total is now ₹800 Check it, then place your order.');
  await expect(id(page, 'bag-line')).toHaveCount(1);
  expect(sent).toHaveLength(0);
  // 1,000 less 20% is 800: free delivery.
  await expect(id(page, 'place-order')).toHaveText('Place order for ₹800');
});

test('text from the server, the product data and the settings is shown as text (R-34)', async ({ page }) => {
  const bad = '<img src=x onerror="window.hacked=1"></script><script>window.hacked=1</script>';
  await answer(page, NO({
    code: 'PRICE_CHANGED', message: bad, retryable: false,
    detail: { totals: { itemsSubtotal: 500, discount: 50, delivery: 89, wrapFee: 0, total: 539 }, lines: [{ index: 0, slug: 'full-500', unitPrice: 500, lineTotal: 500 }], offerLabel: bad, codeStatus: null },
  }));
  await openBag(page, [{ slug: 'full-500', qty: 1 }], (shop) => {
    shop.products[0].name = bad;
    shop.settings.offers.auto[0].label = bad;
    shop.festivals = [festival({ name: bad })];
    return shop;
  });
  await expect(id(page, 'bag-line')).toContainText('<img src=x');
  await expect(id(page, 'bag-notice')).toContainText('</script>');
  await fill(page, { ...WHO, name: 'Sample Customer', note: bad });
  await place(page);
  await expect(id(page, 'sum-total')).toHaveText('₹539');
  await expect(id(page, 'summary')).toContainText('<img src=x');
  expect(await page.evaluate(() => window.hacked)).toBeUndefined();
});

// Fix round 1: the findings of work/L3-1/tests/b/breaker.md.
const told = (page) => page.getByRole('alert');
async function filled(page, bag, change) {
  await openBag(page, bag, change);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
}

for (const how of ['click', 'tap', 'double click'])
  test(`B1: a quantity typed, then a ${how} on the old total: nothing is ordered, the next press orders`, async ({ page, hasTouch }) => {
    test.skip(how === 'tap' && !hasTouch, 'no touch screen');
    const sent = await answer(page, saved());
    await filled(page, [{ slug: 'full-200', qty: 1 }]);
    await expect(id(page, 'place-order')).toHaveText('Place order for ₹289');
    await id(page, 'line-qty').fill('2');
    await id(page, 'place-order')[{ click: 'click', tap: 'tap', 'double click': 'dblclick' }[how]]();
    await expect(told(page)).toContainText('Your total is now ₹489 Check it, then place your order.');
    // The second half of a double tap moves the focus itself; the notice was read out before that.
    if (how !== 'double click') await expect(told(page)).toBeFocused();
    await expect(id(page, 'place-order')).toHaveText('Place order for ₹489');
    await page.waitForTimeout(300);
    expect(sent).toHaveLength(0);
    await place(page);
    await expect(id(page, 'order-total')).toHaveText('₹489');
    expect(sent).toHaveLength(1);
  });

test('B1: a quantity typed, then a press on a button that was switched off: nothing is ordered', async ({ page }) => {
  const sent = await answer(page, saved());
  await filled(page, [{ slug: 'two-left', qty: 3 }]);
  await expect(id(page, 'place-order')).toBeDisabled();
  await id(page, 'line-qty').fill('2');
  const box = await id(page, 'place-order').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { delay: 120 });
  await expect(id(page, 'place-order')).toHaveText('Place order for ₹289');
  await page.waitForTimeout(300);
  expect(sent).toHaveLength(0);
});

for (const [name, down, up] of [
  ['the mouse', (p) => p.mouse.down(), (p) => p.mouse.up()],
  ['the space key', (p) => p.keyboard.down('Space'), (p) => p.keyboard.up('Space')],
])
  test(`B1: the bag changes in another tab while ${name} is down`, async ({ page, context }) => {
    const sent = await answer(page, saved());
    await filled(page, [{ slug: 'full-200', qty: 1 }]);
    const other = await context.newPage();
    await closeNetwork(other);
    await other.goto('/terms/');
    await page.bringToFront();
    await id(page, 'place-order').focus();
    await id(page, 'place-order').hover();
    await down(page);
    await other.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-200","qty":2}]'));
    await expect(id(page, 'place-order')).toHaveText('Place order for ₹489');
    await up(page);
    await expect(told(page)).toContainText('Your total is now ₹489');
    expect(sent).toHaveLength(0);
  });

test('B1, B3: a code that ends while the page is open; the notice goes when the total is another one', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-24T12:00:00+05:30') });
  const sent = await answer(page, saved());
  await openBag(page, [{ slug: 'full-500', qty: 1 }], (shop) => ((shop.settings.offers.codes[0].validUntil = '2026-12-24'), shop));
  await fill(page);
  await page.clock.runFor(1000);
  await id(page, 'code').fill('SAMPLE30');
  await id(page, 'code-apply').click();
  await expect(id(page, 'place-order')).toHaveText('Place order for ₹439');
  await page.clock.setFixedTime(new Date('2026-12-25T12:00:00+05:30'));
  await place(page);
  await expect(told(page)).toContainText('Your total is now ₹489');
  expect(sent).toHaveLength(0);
  await id(page, 'gift-wrap').check();
  await expect(id(page, 'place-order')).toHaveText('Place order for ₹519');
  await expect(told(page)).toHaveCount(0);
});

test('B2: while a new pincode is looked up, the city of the old one is not sent; typed text stays', async ({ page }) => {
  const sent = await answer(page, saved());
  await filled(page, [{ slug: 'full-500', qty: 1 }]);
  await id(page, 'field-state').fill('Typed State');
  await page.route(/postalpincode/, () => {}); // never answers
  await page.reload();
  await id(page, 'field-pincode').fill('700001');
  await expect(id(page, 'field-city')).toHaveValue('');
  await expect(id(page, 'field-state')).toHaveValue('Typed State');
  await place(page);
  await expect(id(page, 'order-screen')).toBeVisible();
  expect(sent[0].payload.customer.city).toBeUndefined();
  expect(sent[0].payload.customer.pincode).toBe('700001');
});

test('B2: a digit taken away and typed again fills the city again', async ({ page }) => {
  await filled(page, [{ slug: 'full-500', qty: 1 }]);
  await id(page, 'field-pincode').press('End');
  await page.keyboard.press('Backspace');
  await expect(id(page, 'field-city')).toHaveValue('');
  await page.keyboard.type('8');
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
});

test('B5: the other tab saved the order while this one waited: this tab shows it and keeps nothing', async ({ page, context }) => {
  const other = await context.newPage();
  await closeNetwork(other);
  await answer(page, 'offline');
  await answer(other, { ...saved()({ payload: { clientTotals: { total: 649 } } }), wait: 600 });
  for (const p of [page, other]) await filled(p, AB);
  await Promise.all([place(page), place(other)]);
  await expect(id(other, 'order-screen')).toBeVisible();
  await expect(id(page, 'order-ref')).toHaveText('TK-000000-FAKA', { timeout: 20_000 });
  expect(await storage(page)).not.toContain(WHO.name);
  await leave(page);
  await expect(id(page, 'bag-empty')).toBeVisible();
  await expect(id(page, 'last-order')).toBeVisible();
});

for (const [kind, reply, sign] of [['a lost answer', 'offline', 'retry'], ['a refusal', NO({ code: 'SERVER', message: 'x', retryable: false }), 'whatsapp-order']])
test(`B6: ${kind} stays on the page while another tab starts and empties the bag`, async ({ page, context }) => {
  await answer(page, reply);
  await filled(page, AB);
  await place(page);
  await expect(id(page, sign)).toBeVisible({ timeout: 20_000 });
  const other = await context.newPage();
  await closeNetwork(other);
  await other.goto('/cart/');
  await other.evaluate(() => localStorage.removeItem('tk_checkout_key_v2'));
  await other.reload();
  await other.evaluate(() => localStorage.setItem('tk_cart_v2', '[]'));
  await page.waitForTimeout(400);
  await expect(id(page, sign)).toBeVisible();
  await expect(id(page, 'sent-order')).toContainText('₹649');
});

// The findings of the device test (work/L3-1/tests/b/device.md). D1 is B1.
const box = (locator) => locator.evaluate((el) => { const b = el.getBoundingClientRect(); return [b.top, b.bottom]; });
/** The site scrolls smoothly, so this looks again until the page stands still, 2 seconds at most. */
const onScreen = (page, locator) =>
  expect(async () => {
    const [top, bottom] = await box(locator);
    const height = await page.evaluate(() => innerHeight);
    expect(top, `${top} to ${bottom} on a screen of ${height}`).toBeGreaterThanOrEqual(0);
    expect(bottom, `${top} to ${bottom} on a screen of ${height}`).toBeLessThanOrEqual(height);
  }).toPass({ timeout: 2000 });

test('D2: after "Try again" the sending text is on the screen and has the focus', async ({ page }) => {
  await answer(page, NO({ code: 'RATE_LIMITED', message: 'x', retryable: true }), { ...NO({ code: 'RATE_LIMITED', message: 'x', retryable: true }), wait: 3000 });
  await filled(page, AB);
  await place(page);
  await id(page, 'retry').click();
  await expect(id(page, 'placing')).toBeFocused();
  await onScreen(page, id(page, 'placing'));
  await expect(id(page, 'place-failed').getByRole('alert')).toBeFocused();
});

test('D3: "Check N details" follows the errors that are left, and goes with the last one', async ({ page }) => {
  await openBag(page, AB);
  await place(page);
  await expect(told(page)).toContainText('Check 4 details');
  await id(page, 'field-name').fill(WHO.name);
  await id(page, 'field-phone').fill(WHO.phone);
  await expect(told(page)).toContainText('Check 2 details');
  await expect(told(page).getByRole('link')).toHaveText(['Address', 'Pincode']);
  await id(page, 'field-pincode').fill(WHO.pincode);
  await expect(told(page)).toContainText('Check 1 detail');
  await id(page, 'field-address').fill(WHO.address);
  await expect(told(page)).toHaveCount(0);
  await id(page, 'code').fill('SAMPLE5');
  await place(page);
  await expect(told(page).getByRole('link')).toHaveText(['Offer code']);
  await id(page, 'code').fill('');
  await expect(told(page)).toHaveCount(0);
});

test('D4: gift wrap and a code say the new total to a screen reader', async ({ page }) => {
  await openBag(page, AB);
  const status = page.locator('form > [role="status"]');
  await expect(status).toHaveText('');
  await id(page, 'gift-wrap').check();
  await expect(status).toHaveText('Total ₹679');
  await id(page, 'gift-wrap').uncheck();
  await expect(status).toHaveText('Total ₹649');
  await id(page, 'code').fill('SAMPLE30');
  await id(page, 'code-apply').click();
  await expect(status).toHaveText('Total ₹579'); // 700 less 210, and 89
});

test('D5: a link in "Check N details" shows the label, the field and the message', async ({ page }) => {
  await openBag(page, AB);
  await place(page);
  for (const [name, field] of [['Name', 'name'], ['Pincode', 'pincode']]) {
    await told(page).getByRole('link', { name }).click();
    await expect(id(page, `field-${field}`)).toBeFocused();
    await onScreen(page, page.locator(`label[for="co-${field}"]`));
    await onScreen(page, id(page, `field-${field}`));
    await onScreen(page, page.locator(`#co-${field}-err`));
  }
});

test('the hidden field: no word that autofill looks for, and what a bot writes there is sent as hp', async ({ page }) => {
  const sent = await answer(page, saved());
  await filled(page, AB);
  const trap = page.locator('.co-trap input');
  await expect(trap).toHaveAttribute('autocomplete', 'off');
  await expect(trap).toHaveAttribute('tabindex', '-1');
  await expect(trap).toHaveAttribute('type', 'text');
  await expect(page.locator('.co-trap')).toHaveAttribute('aria-hidden', 'true');
  const words = await page.locator('.co-trap').evaluate((el) => {
    const input = el.querySelector('input');
    return [input.name, input.id, input.placeholder, input.title, el.textContent].join(' ');
  });
  expect(words).not.toMatch(/company|organi[sz]ation|business|name|address|street|city|state|pin|post|zip|country|phone|tel|mail|card|user|pass/i);
  await trap.evaluate((el) => (el.value = 'bot'));
  await place(page);
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0].hp).toBe('bot');
});

test('city and state are marked as optional', async ({ page }) => {
  await openBag(page, AB);
  await expect(page.locator('label[for="co-city"]')).toHaveText('City (optional)');
  await expect(page.locator('label[for="co-state"]')).toHaveText('State (optional)');
});

// Which post or video brought the order.
test('source: a video link gives its name in the order, junk is left out, and a repeat sends the same', async ({ page }) => {
  const sent = await answer(page, NO({ code: 'RATE_LIMITED', message: 'x', retryable: true }), NO({ code: 'RATE_LIMITED', message: 'x', retryable: true }), saved());
  await useFixture(page);
  await putBag(page, AB);
  await page.goto('/shop/?utm_source=instagram&utm_medium=9000000001&utm_campaign=two%20words&utm_content=reel-12');
  await page.goto('/cart/');
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await place(page);
  await expect(id(page, 'retry')).toBeVisible();
  expect(sent[0].payload.source).toEqual({ utmSource: 'instagram', utmContent: 'reel-12', landingPath: '/shop/' });
  await id(page, 'retry').click();
  await expect.poll(() => sent.length).toBe(2);
  await id(page, 'back-to-details').click();
  await place(page);
  await expect(id(page, 'order-screen')).toBeVisible();
  for (const b of sent) expect([b.key, b.payload]).toEqual([sent[0].key, sent[0].payload]);
});

test('source: the tab closes while sending; a new tab by another link gets the same order', async ({ page, context, request }) => {
  const { pieces } = await openPieces(request);
  const order = async (p, link) => {
    await closeNetwork(p);
    await putBag(p, [{ slug: pieces[0].slug, qty: 1 }]);
    await p.goto(`/shop/?utm_content=${link}`);
    await p.goto('/cart/');
    await fill(p);
    await expect(id(p, 'field-city')).toHaveValue('Sample City');
    await place(p);
  };
  await page.route(`${FAKE}/exec`, async (route) => {
    await route.fetch(); // saved, but she never hears of it
    await route.abort();
  });
  await order(page, 'reel-12');
  await expect.poll(async () => (await sheet(request)).v2?.Orders.length).toBe(1);
  await page.close();
  const next = await context.newPage();
  await order(next, 'reel-99');
  await expect(id(next, 'order-screen')).toBeVisible();
  const rows = (await sheet(request)).v2.Orders;
  expect(rows).toHaveLength(1);
  expect(rows[0].source).toContain('utmContent=reel-12');
});
