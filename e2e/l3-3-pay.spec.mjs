// L3-3 part A: from a saved order to "I've paid" (CHK-7, CHK-8, CHK-11, CX-5, CX-10; R-05, R-06, R-26, R-27; LLD-04 §4a).
import { test, expect } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { FAKE } from '../playwright.config.mjs';
import { NO, WHO, closeNetwork, fill, openPieces, putBag, reset, saved, sheet, storage, useFixture } from './bag-shop.mjs';
import { HOUR, REF, TOTAL, UPI_HASH, amountsOf, claimed, hash, id, noWayToPay, order, record, reopen, saysThanks, server, settled, tapWhen } from './pay-shop.mjs';

let said;
test.beforeEach(async ({ page, request }) => {
  await reset(request);
  await closeNetwork(page);
  said = [];
  page.on('console', (m) => said.push(m.text()));
  page.on('pageerror', (e) => said.push(`pageerror ${e}`));
});
// R-27: whatever a test did, neither the console nor the error log holds a name, address, number, amount or token.
test.afterEach(async ({ page }) => {
  expect(said.filter((s) => s.startsWith('pageerror'))).toEqual([]);
  const log = page.isClosed() ? '[]' : await page.evaluate(() => localStorage.getItem('tk_events_v2') ?? '[]').catch(() => '[]');
  const kept = log.replace(/"at":"[^"]*"/g, ''); // a time can end in .489Z, and 489 is the amount
  for (const v of [...Object.values(WHO), REF, String(TOTAL), 'claim-token', 'Sample City']) expect(`${said.join()} ${kept}`).not.toContain(v);
});
const events = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tk_events_v2') ?? '[]').map(({ name, action, code }) => ({ name, action, code })));

test('a real order: the amount is the same in the total, the button, the link, the QR code and the sheet; then "I\'ve paid" reaches the sheet', async ({ page, request }) => {
  const { pieces } = await openPieces(request);
  expect(pieces.length, 'the shop has a piece that anybody can order').toBeGreaterThan(0);
  await putBag(page, [{ slug: pieces[0].slug, qty: 2 }]);
  await page.goto('/cart/');
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await id(page, 'gift-wrap').check();
  await page.waitForTimeout(750);
  await id(page, 'place-order').dblclick(); // the second tap must not reach the pay screen
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your order is placed');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page.locator('#checkout')).not.toContainText(/payment noted|not paid|do not know|does not know/);
  await expect(page.locator('#checkout')).toContainText('No refund once we start making your order');
  await expect(id(page, 'order-items')).toContainText(`2 × ${pieces[0].name}`);
  await settled(page);

  const row = async () => (await sheet(request)).v2.Orders[0];
  const { total, status, ref } = await row();
  const a = await amountsOf(page);
  expect(total).toBeGreaterThan(0);
  expect([a.total, a.big, a.button, a.row, a.inLink, a.inCode]).toEqual(Array(6).fill(total));
  expect(status).toBe('Placed');
  expect(a.code).toBe(a.link);
  const link = new URL(a.link);
  expect(link.protocol).toBe('upi:');
  expect(hash(link.searchParams.get('pa'))).toBe(UPI_HASH); // R-05
  expect(link.searchParams.get('cu')).toBe('INR');
  expect(link.searchParams.get('tn')).toContain(ref);
  await expect(id(page, 'order-ref')).toHaveText(ref);
  await expect(id(page, 'pay-note')).toHaveText(ref);
  await expect(id(page, 'pay-upi')).toHaveText(link.searchParams.get('pa'));
  await expect(id(page, 'payee')).toContainText(link.searchParams.get('pn')); // CX-10

  await id(page, 'ive-paid').dblclick();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("Thank you. We'll check your payment.");
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(id(page, 'next-steps')).toContainText(`payment of ₹${total.toLocaleString('en-IN')}`);
  await noWayToPay(page);
  expect((await row()).status).toBe('Payment claimed');
  expect((await sheet(request)).requests.filter((r) => r.body.includes('order.claimPaid'))).toHaveLength(1);
  expect(await page.locator('#checkout').innerText()).not.toMatch(/confirmed|\bdays?\b/i);
  // R-26, and the token is in storage only.
  const kept = await storage(page);
  for (const v of [...Object.values(WHO), 'Sample City']) expect(kept).not.toContain(v);
  await page.reload();
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed');
  await noWayToPay(page);
});

// R-06: the script itself refuses; the page neither thanks nor asks to pay again.
test('"I\'ve paid" with a wrong token: the sheet does not change, and there is no thank-you', async ({ page, request }) => {
  const { pieces } = await openPieces(request);
  await putBag(page, [{ slug: pieces[0].slug, qty: 1 }]);
  await page.goto('/cart/');
  await fill(page);
  await page.waitForTimeout(750);
  await id(page, 'place-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible();
  await page.evaluate(() => {
    const rec = JSON.parse(localStorage.getItem('tk_last_order_v2'));
    localStorage.setItem('tk_last_order_v2', JSON.stringify({ ...rec, claimToken: `${rec.claimToken[0] === 'A' ? 'B' : 'A'}${rec.claimToken.slice(1)}` }));
  });
  await page.reload();
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  await id(page, 'ive-paid').click();
  await expect(page.getByRole('alert')).toContainText('We could not save this just now', { timeout: 20_000 });
  expect(await saysThanks(page)).toBe(false);
  await noWayToPay(page);
  const now = await sheet(request);
  expect(now.requests.filter((r) => r.body.includes('order.claimPaid')).length).toBeGreaterThan(0); // it did arrive
  expect(now.v2.Orders[0].status).toBe('Placed');
});

// ---- Every status × "Place order" again × "I've paid" ----
const VIEW = { Placed: 'pay', 'Payment claimed': 'claimed', Paid: 'done', 'In making': 'done', Shipped: 'done', Delivered: 'done', Expired: 'expired', Cancelled: 'cancelled' };
for (const [status, view] of Object.entries(VIEW)) {
  test(`"Place order" comes back as ${status}: ${view}`, async ({ page }) => {
    await server(page, { create: [saved(status)] });
    await order(page);
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', view);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    if (view === 'pay') await expect(id(page, 'ive-paid')).toBeVisible();
    else await noWayToPay(page);
    expect(await saysThanks(page)).toBe(['claimed', 'done'].includes(view));
    await expect(id(page, 'order-whatsapp')).toBeVisible();
    await expect(id(page, 'order-ref')).toHaveText(REF);
  });
  test(`"I've paid" comes back as ${status}`, async ({ page }) => {
    const sent = await server(page, { claim: [claimed(status)] });
    await order(page);
    await id(page, 'ive-paid').click();
    const want = status === 'Placed' ? 'unsaved' : view;
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', want);
    await noWayToPay(page);
    expect(await saysThanks(page)).toBe(['claimed', 'done'].includes(want));
    expect(sent.claim.map((b) => b.payload)).toEqual([{ ref: REF, claimToken: 'FAKE-claim-token-00001' }]);
    const text = new URL(await id(page, 'order-whatsapp').getAttribute('href')).searchParams.get('text');
    expect(text).toBe(`Hello, I have a question about order ${REF}. I paid ₹${TOTAL}.`);
    // A load shows the same, and asks nobody to pay again.
    await page.reload();
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', want);
    await noWayToPay(page);
  });
}

for (const [name, reply] of [
  ['no answer', 'offline'], ['a page instead of an answer', { ok: 'yes' }], ['too many orders', NO({ code: 'RATE_LIMITED', message: 'x', retryable: true })],
  ['a fault', NO({ code: 'SERVER', message: 'x', retryable: false })], ['another total', { ok: true, data: { ref: REF, total: 1, status: 'Placed', claimToken: 'FAKE-claim-token-00001' } }],
  ['a status nobody knows', { ok: true, data: { ref: REF, total: TOTAL, status: 'Open', claimToken: 'FAKE-claim-token-00001' } }],
  ['a wrong number', { ok: true, data: { ref: 'TK-1 upi://pay?pa=x', total: TOTAL, status: 'Placed', claimToken: 'FAKE-claim-token-00001' } }],
])
  test(`"Place order" with ${name}: no way to pay`, async ({ page }) => {
    await server(page, { create: [reply] });
    await useFixture(page);
    await putBag(page, [{ slug: 'full-500', qty: 1 }]);
    await page.goto('/cart/');
    await fill(page);
    await page.waitForTimeout(750);
    await id(page, 'place-order').click();
    await expect(id(page, 'place-failed')).toBeVisible({ timeout: 20_000 });
    await expect(id(page, 'order-screen')).toHaveCount(0);
    await noWayToPay(page);
  });

// ---- "I've paid" with faults ----
for (const [name, replies, retryFirst, times, unsure] of [
  ['no answer', ['offline'], true, 2, true],
  ['NOT_FOUND', [NO({ code: 'NOT_FOUND', message: 'x', retryable: false })], false, 1],
  ['RATE_LIMITED', [NO({ code: 'RATE_LIMITED', message: 'x', retryable: true })], true, 1],
  ['SERVER, try again', [NO({ code: 'SERVER', message: 'x', retryable: true })], true, 1, true], // an error in the script can come after the writing
  ['SERVER, for good', [NO({ code: 'SERVER', message: 'x', retryable: false })], false, 1],
  ['a status nobody knows', [claimed('Thank you')], true, 2, true],
  ['a page instead of an answer', [{ ok: 'yes' }], true, 2, true],
])
  test(`"I've paid" with ${name}: not saved, the number stays, Try again and WhatsApp`, async ({ page }) => {
    test.setTimeout(90_000);
    const claim = [...replies];
    const sent = await server(page, { claim });
    await order(page);
    await id(page, 'ive-paid').click();
    const alert = page.getByRole('alert');
    await expect(alert).toContainText(unsure ? "We don't know yet if this reached us" : 'We could not save this just now', { timeout: 20_000 });
    await expect(alert).not.toContainText('no answer yet'); // she had one, or none will come
    await expect(alert).toBeFocused();
    await expect(id(page, 'order-ref')).toHaveText(REF);
    expect(await saysThanks(page)).toBe(false);
    await noWayToPay(page);
    expect(sent.claim).toHaveLength(times);
    const solid = page.locator('.co-btn:not(.co-btn-second)');
    await expect(solid).toHaveCount(1);
    await expect(solid).toHaveText(retryFirst ? 'Try again' : 'Message us on WhatsApp');
    expect((await events(page)).filter((e) => e.action === 'order.claimPaid')).toHaveLength(1);
    // After a load nobody waits for an answer any more.
    await page.reload();
    await expect(alert).toContainText("We don't know yet if this reached us");
    await expect(alert).not.toContainText('no answer yet');
    await noWayToPay(page);
    // Then it works.
    claim.splice(0, claim.length, claimed());
    await settled(page);
    await id(page, 'claim-retry').click();
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed');
  });

test('"I\'ve paid" with a slow answer: one message, no thank-you before the answer, and the text of what is happening has the focus', async ({ page }) => {
  const sent = await server(page, { claim: [claimed('Payment claimed', { wait: 7000 })] });
  await order(page);
  await id(page, 'ive-paid').dblclick();
  await expect(id(page, 'claiming')).toBeFocused();
  await page.waitForTimeout(1200); // longer than the 0.7 seconds of a double tap
  expect(await saysThanks(page)).toBe(false);
  await noWayToPay(page);
  await expect(id(page, 'leave-order')).toHaveCount(0);
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed', { timeout: 15_000 });
  expect(sent.claim).toHaveLength(1);
});

test('a load right after the tap: no second payment is asked for, and "I have not paid yet" leads back', async ({ page }) => {
  await server(page, { claim: [{ ...claimed(), wait: 6000 }, claimed()] });
  await order(page);
  await id(page, 'ive-paid').click();
  await expect(id(page, 'claiming')).toBeVisible();
  await page.reload();
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'unsaved');
  await expect(page.getByRole('alert')).toContainText("We don't know yet if this reached us");
  await noWayToPay(page);
  await settled(page);
  await id(page, 'not-paid').click();
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  await id(page, 'ive-paid').click();
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed');
});

for (const how of ['another app comes in front', 'the page is closed'])
  test(`${how} before the message is out: it still reaches the sheet, by the way that outlives the page`, async ({ page, context, request, browserName }) => {
    const { pieces } = await openPieces(request);
    await putBag(page, [{ slug: pieces[0].slug, qty: 1 }]);
    await page.goto('/cart/');
    await fill(page);
    await page.waitForTimeout(750);
    await id(page, 'place-order').click();
    await expect(id(page, 'ive-paid')).toBeVisible();
    await settled(page);
    // The normal request never gets out: only a beacon can bring it. It notes what the browser was given.
    await page.evaluate(() => {
      const real = window.fetch;
      window.fetch = (url, o) => (!o?.keepalive && String(o?.body).includes('order.claimPaid') ? new Promise(() => {}) : real(url, o));
    });
    await id(page, 'ive-paid').click();
    await expect(id(page, 'claiming')).toBeVisible();
    const status = async () => (await sheet(request)).v2.Orders[0].status;
    await page.waitForTimeout(1000); // slower than 0.7 seconds
    expect(await status()).toBe('Placed'); // the case is real: nothing arrived yet
    if (how === 'the page is closed') await page.goto('/about/');
    else
      await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('pagehide')); // both come on a real phone; one message is enough
      });
    await expect.poll(status, { timeout: 8000 }).toBe('Payment claimed');
    expect((await sheet(request)).requests.filter((r) => r.body.includes('order.claimPaid'))).toHaveLength(1);
  });

// ---- Time ----
for (const [name, hours, view] of [
  ['just now', 0, 'pay'], ['the clock 10 minutes slow', -1 / 6, 'pay'], ['the clock 10 minutes fast', 1 / 6, 'pay'], ['71 hours', 71, 'pay'],
  ['73 hours', 73, 'late'], ['the clock set back 2 hours', -2, 'clock'],
])
  test(`reopened, ${name}: ${view}`, async ({ page }) => {
    await reopen(page, record({ hours }));
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', view);
    await expect(id(page, 'order-ref')).toHaveText(REF);
    if (view === 'pay') {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your last order');
      await expect(page.locator('#checkout')).toContainText("We can't tell from this page if you have paid. If you have, don't pay again: press I've paid.");
      await expect(page.locator('#checkout')).not.toContainText('another order');
      await expect(id(page, 'order-total')).toHaveText(`₹${TOTAL}`);
      await expect(id(page, 'ive-paid')).toBeVisible();
      return;
    }
    await noWayToPay(page, { amount: false });
    await expect(page.locator('#checkout')).toContainText("Please don't pay here now");
    if (view === 'clock') await expect(page.locator('#checkout')).not.toContainText('more than 3 days');
    expect(new URL(await id(page, 'order-whatsapp').getAttribute('href')).searchParams.get('text')).toBe(`Hello, is order ${REF} still open?`);
    await expect.poll(() => events(page)).toEqual([{ name: 'client_error', action: 'order.claimPaid', code: 'CLOSED' }]);
  });

test('the page stays open over the limit: it closes by itself', async ({ page }) => {
  await page.clock.install();
  await reopen(page, record({ hours: 71.9 }));
  await expect(id(page, 'ive-paid')).toBeVisible();
  await page.clock.runFor(4 * 60_000);
  await expect(id(page, 'ive-paid')).toBeVisible();
  await page.clock.runFor(4 * 60_000);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This order is more than 3 days old');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await noWayToPay(page, { amount: false });
});

for (const [way, target] of [['the pay button', 'pay-app'], ['the QR code', 'show-qr'], ['copy', 'copy-upi'], ["I've paid", 'ive-paid']])
  test(`the limit passes, then a tap on ${way}: the closed screen, and nothing is opened, copied or sent`, async ({ page }) => {
    const sent = await server(page, { claim: [claimed()] });
    await page.addInitScript(() => {
      window.done = [];
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => void window.done.push(t) }, configurable: true });
      const real = Date.now;
      window.later = (ms) => (Date.now = () => real() + ms); // only the clock: the page's own timer has not fired yet
      document.addEventListener('click', (e) => setTimeout(() => e.target.closest?.('a[href^="upi:"]') && !e.defaultPrevented && window.done.push('opened')));
    });
    await reopen(page, record({ hours: 71.9 }));
    await expect(id(page, 'ive-paid')).toBeVisible();
    await settled(page);
    const phone = (await id(page, 'show-qr').count()) > 0;
    if (target === 'pay-app' && !phone) await id(page, 'show-app').click();
    const button = id(page, target === 'show-qr' && !phone ? 'show-app' : target);
    await page.evaluate((ms) => window.later(ms), HOUR);
    await button.click();
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'late');
    await noWayToPay(page, { amount: false });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.done)).toEqual([]);
    expect(sent.claim).toEqual([]);
  });

test('the tab comes to the front after the limit', async ({ page }) => {
  await page.addInitScript(() => {
    const real = Date.now;
    window.later = (ms) => (Date.now = () => real() + ms);
  });
  await reopen(page, record({ hours: 71 }));
  await expect(id(page, 'ive-paid')).toBeVisible();
  await page.evaluate((ms) => {
    window.later(ms);
    document.dispatchEvent(new Event('visibilitychange'));
  }, 2 * HOUR);
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'late');
});

// ---- Payee and record (R-05) ----
test('another payee, amount and order in the address, in storage and in the replies change nothing', async ({ page }) => {
  const evil = { pa: 'other@bank', pn: 'Other', upi: 'other@bank', vpa: 'other@bank', payeeName: 'Other', payee: 'Other', am: 1, amount: 1 };
  await server(page, { create: [(b) => { const r = saved()(b); return { ...r, ...evil, data: { ...r.data, ...evil } }; }], claim: [{ ...claimed(), ...evil, data: { status: 'Payment claimed', ...evil } }] });
  await page.goto('/robots.txt');
  await page.evaluate((e) => {
    for (const s of [localStorage, sessionStorage]) for (const k of ['upi', 'payee', 'tk_upi', 'tk_payee_v2', 'SITE']) s.setItem(k, JSON.stringify(e));
  }, evil);
  await order(page);
  const first = await amountsOf(page);
  await page.goto('/cart/?pa=other@bank&pn=Other&am=1&total=1&ref=TK-000000-EVXL#pa=other@bank&am=1');
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  const again = await amountsOf(page);
  for (const a of [first, again]) {
    const link = new URL(a.link);
    expect(hash(link.searchParams.get('pa'))).toBe(UPI_HASH);
    expect([a.total, a.big, a.button, a.row, a.inLink, a.inCode]).toEqual(Array(6).fill(TOTAL));
    expect(a.code).toBe(a.link);
    expect(link.searchParams.get('tn')).toBe(`Tantu Kala ${REF}`);
  }
  expect(await page.locator('#checkout').innerHTML()).not.toMatch(/other@bank|Other\b/);
  expect(await page.evaluate(() => localStorage.getItem('tk_last_order_v2'))).not.toContain('other@bank');
});
test('a payee added to the record itself changes nothing', async ({ page }) => {
  await reopen(page, record({ pa: 'other@bank', upi: { vpa: 'other@bank' }, payeeName: 'Other' }));
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  const a = await amountsOf(page);
  expect(hash(new URL(a.link).searchParams.get('pa'))).toBe(UPI_HASH);
  expect(await page.locator('#checkout').innerHTML()).not.toContain('other@bank');
});
for (const [name, bad] of [
  ['total of 0', { total: 0 }], ['total below 0', { total: -5 }], ['total with paise', { total: 1.5 }], ['total as text', { total: '489' }], ['total far too large', { total: 1e9 }],
  ['number with more in it', { ref: 'TK-000000-FAKA&pa=x@y' }], ['no number', { ref: undefined }], ['status nobody knows', { status: 'Open' }], ['no token', { claimToken: undefined }],
])
  test(`a record with a ${name}: WhatsApp, no way to pay, and the bag is one tap away`, async ({ page }) => {
    await reopen(page, record(bad), [{ slug: 'full-500', qty: 1 }]);
    await expect(id(page, 'order-unreadable')).toBeVisible();
    await noWayToPay(page, { amount: false });
    await expect(id(page, 'order-whatsapp')).toBeVisible();
    await id(page, 'leave-order').click();
    await expect(id(page, 'checkout')).toBeVisible();
    await page.reload();
    await expect(id(page, 'checkout')).toBeVisible();
  });

test('the shop has no UPI ID: WhatsApp only', async ({ page }) => {
  let swapped = 0;
  await page.route('**/_astro/*.js', async (route) => {
    const res = await route.fetch();
    const text = await res.text();
    const body = text.replace(/vpa:"[^"]+"/g, () => (swapped++, 'vpa:""'));
    await route.fulfill({ response: res, body });
  });
  await reopen(page, record());
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'noUpi');
  expect(swapped).toBeGreaterThan(0);
  await noWayToPay(page);
  await expect(id(page, 'order-whatsapp')).toHaveText('Ask how to pay on WhatsApp');
});

// ---- Copying, and no UPI app ----
test('copy: the text for the UPI app, "Copied" on the button and once for a screen reader', async ({ page }) => {
  await page.addInitScript(() => {
    window.done = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => void window.done.push(t) }, configurable: true });
  });
  await reopen(page, record({ total: 1800 }));
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  const NAMES = { upi: 'UPI ID', amount: 'Amount', note: 'Note', ref: 'Order number' };
  for (const what of ['upi', 'amount', 'note', 'ref']) {
    await id(page, `copy-${what}`).click();
    await expect(id(page, `copy-${what}`)).toHaveText('✓ Copied');
    await expect(id(page, 'copied')).toHaveText(`${NAMES[what]} copied`);
    await expect(page.getByText('✓ Copied')).toHaveCount(1);
  }
  const done = await page.evaluate(() => window.done);
  expect(hash(done[0])).toBe(UPI_HASH);
  expect(done.slice(1)).toEqual(['1800', REF, REF]);
  await expect(id(page, 'copied')).toHaveAttribute('role', 'status');
  await expect(id(page, 'copied')).toHaveText('', { timeout: 6000 });
  await expect(id(page, 'copy-ref')).toHaveText('Copy order number');
});
for (const [name, clipboard] of [['no clipboard', 'none'], ['a blocked clipboard', 'refuses']])
  test(`${name}: the text is marked and the page says so`, async ({ page }) => {
    await page.addInitScript((c) => {
      Object.defineProperty(navigator, 'clipboard', { value: c === 'none' ? undefined : { writeText: () => Promise.reject(new Error('no')) }, configurable: true });
    }, clipboard);
    await reopen(page, record());
    await expect(id(page, 'ive-paid')).toBeVisible();
    await settled(page);
    for (const what of ['upi', 'amount', 'note']) {
      await id(page, `copy-${what}`).click();
      await expect(page.getByText('We marked the text for you, so you can copy it by hand.')).toHaveCount(1);
      expect((await page.evaluate(() => getSelection().toString())).trim()).toBe(await id(page, `pay-${what}`).innerText());
      await expect(id(page, `copy-${what}`)).not.toContainText('Copied');
      await settled(page); // the line pushed the other rows down
    }
    expect((await events(page)).filter((e) => e.code === 'SCRIPT')).toHaveLength(3);
  });

/** Everything of the element is on the screen. */
const inView = (page, name) =>
  id(page, name).evaluate((el) => { const b = el.getBoundingClientRect(); return b.height > 0 && b.top >= -1 && b.bottom <= innerHeight + 1; });
for (const small of [false, true])
test(`no UPI app${small ? ' on 360 x 650, a phone with the bars of its browser' : ''}: after the tap the copy rows and the QR code are in view, and the page says what to do`, async ({ page }) => {
  if (small) await page.setViewportSize({ width: 360, height: 650 });
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  if (await id(page, 'show-app').count()) await id(page, 'show-app').click();
  // The browser of the test has no app for "upi:" either. The link itself stays as it is.
  await page.evaluate(() => document.addEventListener('click', (e) => e.target.closest('a[href^="upi:"]') && e.preventDefault()));
  await id(page, 'pay-app').click();
  await expect(id(page, 'pay-ways')).toContainText('Did no UPI app open?', { timeout: 5000 });
  await expect(id(page, 'pay-ways')).toBeFocused();
  await expect(id(page, 'pay-ways')).toHaveAccessibleName('Did no UPI app open?');
  expect(await id(page, 'pay-ways').evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe('none');
  await expect(id(page, 'qr')).toBeVisible();
  // On a short screen the note comes just below; the QR code, the UPI ID and the amount are what she needs.
  const short = page.viewportSize().height < 700;
  for (const name of ['qr', 'pay-upi', 'pay-amount', ...(short ? [] : ['pay-note'])]) await expect.poll(() => inView(page, name), name).toBe(true);
});
test('a UPI app opens: nothing moves, and she finds the page as she left it', async ({ page }) => {
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  if (await id(page, 'show-app').count()) await id(page, 'show-app').click();
  await page.evaluate(() => document.addEventListener('click', (e) => {
    if (!e.target.closest('a[href^="upi:"]')) return;
    e.preventDefault();
    setTimeout(() => window.dispatchEvent(new Event('blur')), 300);
  }));
  await id(page, 'pay-app').click();
  await page.waitForTimeout(2200);
  await expect(id(page, 'pay-ways')).not.toContainText('Did no UPI app open?');
  await expect(id(page, 'ive-paid')).toBeVisible();
});

test('an opened order: the page says that it does not know if she paid, also after a payment confirmed on WhatsApp', async ({ page }) => {
  await reopen(page, record());
  await expect(id(page, 'order-screen')).toContainText("We can't tell from this page if you have paid.");
  await expect(id(page, 'order-screen')).not.toContainText(/payment noted|not paid/);
});
for (const [name, reply] of [['refused', NO({ code: 'SERVER', message: 'x', retryable: false })], ['not answered', 'offline']])
  test(`a second order was ${name}: the last order says that the other one is not confirmed, also after a load`, async ({ page }) => {
    await server(page, { create: [reply] });
    await reopen(page, record(), [{ slug: 'full-200', qty: 1 }]);
    await settled(page);
    await id(page, 'leave-order').click();
    await fill(page);
    await settled(page);
    await id(page, 'place-order').click();
    await expect(id(page, 'place-failed')).toBeVisible({ timeout: 20_000 });
    for (const load of [false, true]) {
      if (load) await page.reload();
      await settled(page);
      if (await id(page, 'back-to-details').count()) await id(page, 'back-to-details').click();
      if (await id(page, 'last-order').count()) await id(page, 'last-order').click();
      await expect(id(page, 'order-ref')).toHaveText(REF);
      await expect(id(page, 'order-screen')).toContainText('If you just tried to place another order, that one is not confirmed.');
    }
  });
test('Enter held on "Use I\'ve paid" goes to the button and does not press it', async ({ page }) => {
  const sent = await server(page, { claim: [claimed()] });
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  await id(page, 'already-paid').focus();
  for (let i = 0; i < 4; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(id(page, 'ive-paid')).toBeFocused();
  await page.waitForTimeout(200);
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'pay');
  expect(sent.claim).toEqual([]);
  await page.keyboard.press('Enter'); // a new press counts
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed');
});
test('a copy error that goes away moves the page: a tap in that moment does not count', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { if (!window.works) throw new Error('no'); } }, configurable: true }));
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  await id(page, 'copy-upi').click();
  await expect(page.getByText('Copying did not work here.')).toBeVisible();
  await settled(page);
  await page.evaluate(() => (window.works = true));
  await id(page, 'copy-ref').click();
  await tapWhen(page, 'ive-paid', 'Copying did not work here.', false);
  await page.waitForTimeout(200);
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'pay');
});
test('a second copy just before the "Copied" of the first one goes: its own stays', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} }, configurable: true });
    // A busy phone: what the page does after a drawing comes half a second late.
    const later = window.setTimeout;
    window.setTimeout = (f, ms, ...more) => later(f, window.busy && ms > 0 && ms <= 100 ? 500 : ms, ...more);
    const frame = window.requestAnimationFrame;
    window.requestAnimationFrame = (f) => (window.busy ? 0 : frame(f));
  });
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  const text = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const button = (what) => document.querySelector(`[data-testid="copy-${what}"]`);
    window.busy = true;
    button('upi').click(); // its 3 seconds begin after 0.5
    await wait(3250);
    button('ref').click(); // drawn at once; what cancels the first timer comes 0.5 later
    await wait(1000);
    return button('ref').textContent;
  });
  expect(text).toBe('✓ Copied');
});
test('a copy twice within 3 seconds is read out twice, each time with what was copied', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} }, configurable: true }));
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  await page.evaluate(() => {
    window.heard = [];
    const line = document.querySelector('[data-testid="copied"]');
    new MutationObserver(() => window.heard.push(line.textContent)).observe(line, { childList: true, characterData: true, subtree: true });
  });
  for (const what of ['upi', 'upi', 'amount']) { await id(page, `copy-${what}`).click(); await page.waitForTimeout(150); }
  expect((await page.evaluate(() => window.heard)).map((t) => t.trim()).filter(Boolean)).toEqual(['UPI ID copied', 'UPI ID copied', 'Amount copied']);
});
for (const text of ['100%', '200%'])
  test(`copying moves nothing, text ${text}`, async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} }, configurable: true }));
    await reopen(page, record());
    await expect(id(page, 'ive-paid')).toBeVisible();
    await settled(page);
    await page.evaluate((t) => (document.documentElement.style.fontSize = t), text);
    for (const width of [320, 355, 360, 390, 412, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const top = () => id(page, 'ive-paid').evaluate((e) => e.getBoundingClientRect().top + scrollY);
      for (const what of ['upi', 'amount', 'note', 'ref']) {
        const before = await top();
        await id(page, `copy-${what}`).click();
        await expect(id(page, `copy-${what}`)).toHaveText('✓ Copied');
        expect(await top(), `${what} at ${width} px`).toBe(before);
      }
    }
  });
test('the pay button of an opened order is on the first screen at 360 x 640, of a new one too, and the QR code at 1280 x 720', async ({ page }) => {
  await server(page, {});
  await order(page);
  for (const own of [true, false]) {
    if (!own) await page.reload();
    await expect(id(page, 'ive-paid')).toBeVisible();
    const phone = (await id(page, 'show-qr').count()) > 0;
    await page.setViewportSize(phone ? { width: 360, height: 640 } : { width: 1280, height: 720 });
    await expect(id(page, phone ? 'pay-app' : 'qr')).toBeVisible();
    // Again until the page is still: a new screen brings its heading into view, and the size has just changed.
    await expect.poll(async () => {
      await page.evaluate(() => scrollTo(0, 0));
      return inView(page, phone ? 'pay-app' : 'qr');
    }, own ? 'new' : 'opened again').toBe(true);
  }
});
test('"Already paid?" stands above the first way to pay and leads to "I\'ve paid" without pressing it', async ({ page }) => {
  const sent = await server(page, { claim: [claimed()] });
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  await expect(id(page, 'pay')).toContainText("Already paid? Don't pay again.Use I've paid");
  const y = (name) => id(page, name).evaluate((e) => e.getBoundingClientRect().top);
  const first = (await id(page, 'show-qr').count()) > 0 ? 'pay-app' : 'qr';
  await expect(id(page, first)).toBeVisible();
  expect(await y('already-paid')).toBeLessThan(await y(first));
  await id(page, 'already-paid').click();
  await expect(id(page, 'ive-paid')).toBeFocused();
  await expect.poll(() => inView(page, 'ive-paid')).toBe(true);
  expect(sent.claim).toEqual([]);
});
test('both ways to pay can be reached, whatever the page thinks of the device', async ({ browser }) => {
  // An iPad gives the same name as a Mac. Issue 127: with a touch screen and no mouse the button of the app comes first.
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
  for (const [userAgent, first, second, touch] of [
    [mac, 'qr', 'pay-app', { hasTouch: false, isMobile: false }],
    [mac, 'pay-app', 'qr', { hasTouch: true, isMobile: true }],
    ['Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 Instagram 300.0', 'pay-app', 'qr', {}],
  ]) {
    const context = await browser.newContext({ userAgent, ...touch, viewport: { width: 390, height: 800 }, baseURL: test.info().project.use.baseURL });
    const page = await context.newPage();
    await closeNetwork(page);
    await reopen(page, record());
    await expect(id(page, first)).toBeVisible();
    await expect(id(page, second)).toBeHidden();
    await settled(page);
    // Both ways stand above "I've paid".
    const other = first === 'qr' ? 'show-app' : 'show-qr';
    const y = (name) => id(page, name).evaluate((e) => e.getBoundingClientRect().top);
    expect(await y(first)).toBeLessThan(await y(other));
    expect(await y(other)).toBeLessThan(await y('ive-paid'));
    await id(page, other).click();
    await expect(id(page, second)).toBeVisible();
    await context.close();
  }
});

// ---- The files of the pay screen ----
test('the pay screen is here before the press, the QR maker of a phone only when asked for, and nothing goes to another site', async ({ page }) => {
  const files = [];
  page.on('request', (r) => files.push(r.url()));
  await server(page, {});
  await useFixture(page);
  await putBag(page, [{ slug: 'full-500', qty: 1 }]);
  await page.goto('/cart/');
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.waitForTimeout(800);
  // PAY-DEVICE C1: after a publish they could not come any more. On a computer the code is the first way to pay.
  const have = (file) => files.filter((f) => f.includes(`/${file}.`));
  expect(have('Placed')).toHaveLength(1);
  const early = have('browser').length;
  const atPress = files.length; // before it, only the pincode went out
  await id(page, 'place-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible();
  expect(early).toBe((await id(page, 'show-qr').count()) ? 0 : 1);
  // On a phone the QR maker comes only when she asks for the code.
  if (await id(page, 'show-qr').count()) {
    await settled(page);
    expect(have('browser')).toEqual([]);
    await id(page, 'show-qr').click();
  }
  await expect(id(page, 'qr')).toBeVisible();
  expect(have('browser')).toHaveLength(1);
  expect(have('Placed')).toHaveLength(1);
  expect(files.slice(atPress).filter((f) => !f.startsWith('http://localhost:'))).toEqual([]);
});
// Before the order is sent, that is in l3-3-device-publish. Here she comes back to an order.
test('the pay screen does not load: the order number, a new load and WhatsApp, and after the load she can pay', async ({ page }) => {
  await page.route('**/_astro/Placed.*.js', (r) => r.abort());
  await reopen(page, record());
  await expect(id(page, 'order-loading')).toContainText('Your order is saved. This page did not load completely.');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Your order ${REF}`);
  await noWayToPay(page);
  await expect(id(page, 'order-whatsapp')).toBeVisible();
  await page.unroute('**/_astro/Placed.*.js');
  await page.getByRole('link', { name: 'Load the page again' }).click();
  await expect(id(page, 'ive-paid')).toBeVisible();
});
// Found by chance: a file that came just after the drawing of "Getting your order ready" left her there for good.
test('the pay screen arrives between the drawing of the page and what it does after the drawing', async ({ page }) => {
  // What the page does after a drawing waits half a second here; the file arrives in between.
  await page.addInitScript(() => {
    const { setTimeout: later, requestAnimationFrame: frame } = window;
    window.setTimeout = (f, ms, ...more) => later(f, ms > 0 && ms <= 100 ? 500 : ms, ...more);
    window.requestAnimationFrame = (f) => later(() => frame(f), 500);
  });
  let release;
  const held = new Promise((r) => (release = r));
  await page.route('**/_astro/Placed.*.js', async (r) => { const response = await r.fetch(); await held; await r.fulfill({ response }); });
  await reopen(page, record());
  await expect(id(page, 'order-loading')).toBeVisible();
  release();
  await expect(id(page, 'ive-paid')).toBeVisible();
});
test('the QR maker does not load: the page says so, and the rest works', async ({ page }) => {
  await page.route('**/_astro/browser.*.js', (r) => r.abort());
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  if (await id(page, 'show-qr').count()) await id(page, 'show-qr').click();
  await expect(id(page, 'qr-text')).toHaveText('The QR code did not load. Copy the UPI ID instead.');
  await expect(id(page, 'copy-upi')).toBeVisible();
});

test("the build stops when the switch says 'site' and there is no address of the order script", async ({}, info) => {
  test.setTimeout(180_000);
  const build = (api) => spawnSync(process.execPath, ['node_modules/astro/astro.js', 'build', '--config', 'e2e/astro.mode.config.mjs', '--outDir', `uat/l3-3-stop-${info.project.name}`], {
    encoding: 'utf8', env: { ...process.env, TK_ORDERING: 'site', PUBLIC_SITE_URL: 'http://localhost:1', PUBLIC_API_URL: api, PUBLIC_ORDER_WEBHOOK_URL: '' },
  });
  const stopped = build('');
  expect(stopped.status).not.toBe(0);
  expect(stopped.stdout + stopped.stderr).toContain('PUBLIC_API_URL');
  expect(build(`${FAKE}/exec`).status).toBe(0);
});
