// L6-1 part B: what a payment link brings on the screen, and that nobody pays a wrong amount, a wrong payee, or twice.
import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import {
  FAKE, FAULT, LINK, NOT_TO_PAY, OTHER, PAID, PAY, REF, TOKEN, amount, amountsOf, giveUp, held, id, noWayToPay, nothingInSight,
  nothingOfTheOrder, open, opened, pass, pretend, show, tap, textOf, traces, view,
} from './help.mjs';

/** The UPI ID of the shop, in the short form of the L3-3 tests: a change of it has to be made here too (R-05). */
const UPI_HASH = '2c025c2ececf011b';
const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const MINUTE = 60_000;

test('the amount, the button, the QR code and the rows are of this order and this shop', async ({ page, context }) => {
  const server = await pretend(context, amount(1679));
  await open(page);
  await view(page, 'pay');
  await expect(id(page, 'order-ref')).toHaveText(REF);
  const got = await amountsOf(page);
  expect(got.all).toEqual([1679, 1679, 1679, 1679, 1679]);
  expect(hash(got.payee)).toBe(UPI_HASH);
  expect(got.code).toBe(got.link);
  expect(got.note).toContain(REF);
  expect(server.sent.map((m) => m.payload)).toEqual([{ ref: REF, payToken: TOKEN }]);
  expect(server.problems).toEqual([]);
  expect(await textOf(id(page, 'whatsapp'))).toContain(REF);
  await expect(id(page, 'paid-already')).toContainText('Do not pay again.');
  await expect(id(page, 'ive-paid')).toHaveCount(0);
});

test('R-05: another payee and amount in the address, the storage and the answer change nothing', async ({ page, context }) => {
  const evil = { vpa: 'x@y', pa: 'x@y', payeeName: 'Somebody', upi: { vpa: 'x@y' }, link: 'upi://pay?pa=x@y&am=1' };
  await pretend(context, { ...PAY, data: { amount: 519, ...evil }, ...evil });
  await context.addInitScript((e) => {
    localStorage.setItem('upi', JSON.stringify(e));
    localStorage.setItem('tk_last_order_v2', JSON.stringify({ ref: 'TK-000000-FAKA', total: 1, status: 'Placed', claimToken: 'FAKE-claim-token-00001', serverTime: new Date().toISOString(), firstSent: Date.now(), ...e }));
  }, evil);
  await open(page, `/pay/?pa=x@y&am=1&amount=1#ref=${REF}&t=${TOKEN}&pa=x@y&am=1&amount=1&payee=Somebody`);
  await view(page, 'pay');
  const got = await amountsOf(page);
  expect(got.all).toEqual([519, 519, 519, 519, 519]);
  expect(hash(got.payee)).toBe(UPI_HASH);
  expect(await page.locator('#paylink').innerHTML()).not.toMatch(/x@y|Somebody/);
});

test('while the question is on its way there is nothing to pay with', async ({ page, context }) => {
  const answer = held(PAY);
  await pretend(context, answer);
  await open(page);
  await view(page, 'opening');
  await noWayToPay(page);
  answer.release();
  await view(page, 'pay');
  await expect(page.locator('#paylink h1')).toBeFocused();
});

for (const [name, reply] of Object.entries(NOT_TO_PAY))
  test(`R-09: "${name}" gives no amount and no way to pay`, async ({ page, context }) => {
    await pretend(context, reply);
    await open(page);
    await giveUp(page, name);
    await noWayToPay(page);
    await expect(id(page, 'whatsapp')).toBeVisible();
    const text = await textOf(id(page, 'whatsapp'));
    expect(text).not.toContain(TOKEN);
    expect(text.includes(REF)).toBe(['paid', 'closed'].includes(name));
    await expect(id(page, 'retry')).toHaveCount(['offline', 'fault', 'limit'].includes(name) ? 1 : 0);
  });

for (const [name, reply] of Object.entries(NOT_TO_PAY)) {
  test(`R-09: back on the page after a minute, and the answer is "${name}": the way to pay is gone`, async ({ page, context }) => {
    const answer = held(reply);
    const server = await pretend(context, PAY, answer, reply);
    await open(page);
    await view(page, 'pay');
    await amountsOf(page);
    await show(page, 'hidden');
    await pass(page, MINUTE + 1000);
    expect(server.sent).toHaveLength(1);
    await show(page, 'visible');
    await expect(id(page, 'again')).toContainText('Checking your order again');
    await nothingInSight(page);
    answer.release();
    await giveUp(page, name);
    await noWayToPay(page);
  });
  if (name === 'paid' || name === 'closed' || name === 'offline')
    for (const button of ["pay-app", "copy-upi", "copy-amount", "show-qr"])
      test(`R-09: "${button}" with an old answer asks first, and "${name}" ends it`, async ({ page, context, isMobile }) => {
        test.skip(!isMobile && ['pay-app', 'show-qr'].includes(button), 'behind another button on a computer');
        const answer = held(reply);
        const server = await pretend(context, PAY, answer, reply);
        await open(page);
        await view(page, 'pay');
        await pass(page, MINUTE + 1000);
        await tap(page, button);
        await expect(id(page, 'again')).toContainText('Checking');
        await nothingInSight(page);
        expect(await opened(page)).toEqual([]);
        await expect(id(page, 'copied')).toHaveText('');
        answer.release();
        await giveUp(page, name);
        await noWayToPay(page);
        expect(server.sent.length).toBeGreaterThan(1);
        expect(await opened(page)).toEqual([]);
      });
}

/** The line she must not miss: in sight, read out, and not the pay button. */
async function toldNotToPayTwice(page) {
  const line = id(page, 'again');
  await expect(line).toContainText('Paid, or does your app say pending? Do not pay again.');
  expect(await line.evaluate((e) => !e.closest('[role="status"], [role="alert"], [aria-live]')), 'read out once: by the focus alone').toBe(true);
  await expect(line).toBeInViewport({ ratio: 1 });
  await expect(line).toBeFocused();
  await expect(page.locator('#paylink')).not.toContainText('You can pay now');
}

test('R-09: she pays, comes back after a minute, and the script does not know yet: the page says not to pay again', async ({ page, context }) => {
  const answer = held(PAY);
  await pretend(context, PAY, answer);
  await open(page);
  await view(page, 'pay');
  await amountsOf(page);
  await pass(page, 800);
  await id(page, 'pay-app').scrollIntoViewIfNeeded();
  await id(page, 'pay-app').click();
  await show(page, 'hidden');
  await pass(page, MINUTE + 1000);
  await show(page, 'visible');
  await expect(id(page, 'again')).toContainText('Checking');
  await expect(id(page, 'again')).toBeInViewport({ ratio: 1 });
  answer.release();
  await toldNotToPayTwice(page);
  expect(await textOf(id(page, 'again').locator('a'))).toContain(REF);
});

test('R-09: she comes back from the UPI app within a minute: the same line, and nobody is asked', async ({ page, context, isMobile }) => {
  test.skip(!isMobile);
  const server = await pretend(context, PAY);
  await open(page);
  await view(page, 'pay');
  await tap(page, 'pay-app');
  await show(page, 'hidden');
  await pass(page, 30_000);
  await show(page, 'visible');
  await toldNotToPayTwice(page);
  expect(server.sent).toHaveLength(1);
});

for (const before of [null, 'copy-upi', 'copy-amount', 'show-qr'])
  test(`R-09: ${before ?? 'no tap at all'}, away for 30 seconds and back: the same line, each time`, async ({ page, context, isMobile }) => {
    test.skip(!isMobile && before === 'show-qr');
    const server = await pretend(context, PAY);
    await open(page);
    await view(page, 'pay');
    if (before) await tap(page, before);
    for (const _ of [1, 2]) {
      await show(page, 'hidden');
      await pass(page, 25_000);
      await show(page, 'visible');
      await toldNotToPayTwice(page);
      await expect(id(page, 'again')).not.toContainText('nothing was copied');
      await page.evaluate(() => scrollTo({ top: 9999, behavior: 'instant' }));
    }
    expect(server.sent).toHaveLength(1);
  });

test('a mere focus of the window moves nothing and asks nothing while the answer is fresh', async ({ page, context }) => {
  const server = await pretend(context, PAY);
  await open(page);
  await view(page, 'pay');
  for (const ms of [5000, 20_000]) {
    await pass(page, ms);
    await page.evaluate(() => scrollTo({ top: 120, behavior: 'instant' }));
    const at = await page.evaluate(() => scrollY);
    await page.evaluate(() => (window.dispatchEvent(new Event('blur')), window.dispatchEvent(new Event('focus'))));
    await pass(page, 1000);
    await expect(id(page, 'again')).toHaveCount(0);
    expect(await page.evaluate(() => scrollY)).toBe(at);
  }
  expect(server.sent).toHaveLength(1);
});

test('an answer that came while the page was hidden from the start is asked for again when it is seen', async ({ page, context }) => {
  const first = held(PAY);
  const server = await pretend(context, first, PAID);
  await open(page);
  await show(page, 'hidden');
  first.release();
  await view(page, 'pay');
  await pass(page, 2 * MINUTE);
  await show(page, 'visible');
  await view(page, 'paid');
  expect(server.sent).toHaveLength(2);
});

test('a link that is refused after it was good once: the order keeps its name, and "do not pay again" stands there', async ({ page, context }) => {
  await pretend(context, PAY, NOT_TO_PAY.invalid);
  await open(page);
  await view(page, 'pay');
  await show(page, 'hidden');
  await pass(page, MINUTE + 1000);
  await show(page, 'visible');
  await view(page, 'invalid');
  await expect(id(page, 'order-ref')).toHaveText(REF);
  await expect(page.locator('#paylink')).toContainText('do not pay again');
});

test('R-09: back without a connection, then "Try again": the line is there too', async ({ page, context }) => {
  const server = await pretend(context, PAY, 'offline');
  await open(page);
  await view(page, 'pay');
  await show(page, 'hidden');
  await pass(page, MINUTE + 1000);
  await show(page, 'visible');
  await giveUp(page);
  // The first answer had confirmed the link, so the order keeps its name here and in the message.
  await expect(id(page, 'order-ref')).toHaveText(REF);
  expect(await textOf(id(page, 'whatsapp'))).toContain(REF);
  server.replies = [PAY];
  await tap(page, 'retry');
  await toldNotToPayTwice(page);
});

test('a tap with an old answer: the QR code stays open, and the next tap opens the app', async ({ page, context, isMobile }) => {
  test.skip(!isMobile);
  const answer = held(PAY);
  const server = await pretend(context, PAY, answer);
  await open(page);
  await view(page, 'pay');
  await tap(page, 'show-qr');
  await expect(id(page, 'qr')).toBeVisible();
  await pass(page, MINUTE + 1000);
  await id(page, 'pay-app').focus();
  await page.keyboard.press('Enter');
  await expect(id(page, 'again')).toContainText('Checking');
  answer.release();
  await toldNotToPayTwice(page);
  await expect(id(page, 'qr')).toBeVisible();
  await expect(id(page, 'again')).toContainText('nothing was copied or opened. Not paid yet? The amount is still right, so tap the button again.');
  expect(await opened(page)).toEqual([]);
  await tap(page, 'pay-app');
  expect(await opened(page)).toHaveLength(1);
  expect(server.sent).toHaveLength(2);
});

test('within a minute a tap opens the app at once and asks nobody', async ({ page, context, isMobile }) => {
  test.skip(!isMobile);
  const server = await pretend(context, PAY);
  await open(page);
  await view(page, 'pay');
  await show(page, 'hidden');
  await pass(page, 20_000);
  await show(page, 'visible');
  await tap(page, 'pay-app');
  expect(await opened(page)).toHaveLength(1);
  expect(server.sent).toHaveLength(1);
});

test('an answer that came while the phone slept is asked for again', async ({ page, context }) => {
  const answer = held(PAY);
  const server = await pretend(context, answer, PAID);
  await open(page);
  await expect.poll(() => server.sent.length).toBe(1);
  // Date alone goes on, as on a phone that stops the page.
  await page.clock.setSystemTime(Date.now() + 5 * MINUTE);
  answer.release();
  await view(page, 'paid');
  expect(server.sent).toHaveLength(2);
});

test('a clock that is set back does not keep an old answer alive', async ({ page, context }) => {
  await pretend(context, PAY, PAID);
  await open(page);
  await view(page, 'pay');
  await page.clock.setSystemTime(Date.now() - 60 * MINUTE);
  await tap(page, 'copy-amount');
  await view(page, 'paid');
});

test('another amount than before is a new screen that says so', async ({ page, context }) => {
  await pretend(context, PAY, amount(700));
  await open(page);
  await view(page, 'pay');
  await pass(page, MINUTE + 1000);
  await tap(page, 'copy-amount');
  await expect(page.locator('#paylink')).toContainText('The amount of this order has changed');
  await expect(id(page, 'changed')).toBeFocused();
  await expect(id(page, 'changed')).toContainText('nothing was copied or opened');
  expect((await amountsOf(page)).all).toEqual([700, 700, 700, 700, 700]);
  expect(await page.locator('#paylink').innerHTML()).not.toContain('519');
  // It stays, whatever comes after.
  await pass(page, MINUTE + 1000);
  await tap(page, 'copy-amount');
  await expect(id(page, 'again')).toContainText('Do not pay again');
  await expect(page.locator('#paylink')).toContainText('The amount of this order has changed');
});

test('after ten minutes on an open page the QR code is gone, and comes back only with a new answer', async ({ page, context }) => {
  const server = await pretend(context, PAY);
  await open(page);
  await view(page, 'pay');
  await pass(page, 10 * MINUTE + 31_000);
  await view(page, 'rest');
  await noWayToPay(page);
  expect(server.sent).toHaveLength(1);
  await tap(page, 'retry');
  await view(page, 'pay');
  expect(server.sent).toHaveLength(2);
});

for (const [name, move] of [['slept for hours', 180 * MINUTE], ['set its clock back', -60 * MINUTE]])
  test(`a computer that ${name}: the QR code goes, though its timers stood still`, async ({ page, context }) => {
    await pretend(context, PAY);
    await open(page);
    await view(page, 'pay');
    await page.clock.setSystemTime(Date.now() + move); // the clock alone
    await pass(page, 31_000);
    await view(page, 'rest');
    await noWayToPay(page);
  });

test('R-24: reference and token are in no address, storage, console, title, referrer or other message', async ({ page, context }) => {
  const said = [];
  page.on('console', (m) => said.push(m.text()));
  page.on('pageerror', (e) => said.push(e.message));
  const server = await pretend(context, PAY, PAID);
  // A refused copy is an event, so there is another message to look into.
  await context.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject() } }));
  await open(page);
  await view(page, 'pay');
  expect(new URL(page.url()).href).toMatch(/\/pay\/$/);
  await tap(page, 'copy-amount');
  await pass(page, MINUTE + 1000);
  await tap(page, 'copy-amount');
  await view(page, 'paid');
  expect(await traces(page)).not.toMatch(/FAKA|FAKE-pay/);
  expect(said).toEqual([]);
  await expect.poll(() => server.bodies.filter((b) => b.includes('event.log')).length).toBeGreaterThan(0);
  for (const b of server.bodies.filter((b) => /FAKA|FAKE-pay/.test(b))) expect(JSON.parse(b).action).toBe('order.payInfo');
  expect(server.outside).toEqual([]);
  expect(server.heard.filter((h) => /FAKA|FAKE-pay/.test(h) && !h.includes('#'))).toEqual([]);
  for (const h of server.heard) expect(h.split(' ')[1], h).toBe('');
  expect(await page.locator('#paylink').innerHTML()).not.toContain('FAKE-pay');
  expect(await page.evaluate(() => history.length)).toBeLessThan(4);
});

for (const [name, url] of [['an old address', `/pay/?ref=${REF}`], ['an old address with a token', `/pay/?ref=${REF}&t=${TOKEN}`], ['half a link', `/pay/#ref=${REF}`], ['a cut token', LINK.slice(0, -1)]])
  test(`${name} is a damaged link, and is not sent anywhere`, async ({ page, context }) => {
    const server = await pretend(context, PAY);
    await open(page, url);
    await view(page, 'invalid');
    await nothingOfTheOrder(page);
    expect(page.url()).toMatch(/\/pay\/$/);
    expect(server.sent).toEqual([]);
  });

test('the pretend script notes the body of every message', async ({ page, context }) => {
  const server = await pretend(context, PAY);
  await open(page, '/pay/');
  await page.evaluate((url) => fetch(url, { method: 'POST', body: '{"action":"event.log","payload":"FAKE-pay"}' }), `${FAKE}/exec`);
  expect(server.bodies.join()).toContain('FAKE-pay');
});

test('R-24: on a slow line the address is clean before the page itself has loaded', async ({ page, context }) => {
  const slow = held();
  const server = await pretend(context, PAY);
  await page.route('**/_astro/mount*.js', async (route) => (await slow.wait, route.continue()));
  await page.clock.install();
  page.hasClock = true;
  await page.goto(LINK, { waitUntil: 'commit' });
  await expect(page).toHaveURL(/\/pay\/$/);
  await view(page, 'opening');
  // Another link tapped in the meantime is the one that counts.
  await page.evaluate((h) => (location.hash = h), `#ref=${OTHER.ref}&t=${OTHER.token}`);
  slow.release();
  await view(page, 'pay');
  await expect(id(page, 'order-ref')).toHaveText(OTHER.ref);
  await expect(page).toHaveURL(/\/pay\/$/);
  expect(server.sent).toHaveLength(1);
});

test('a page that does not load says so, with a clean address and WhatsApp', async ({ page, context }) => {
  const server = await pretend(context, PAY);
  await page.route('**/_astro/mount*.js', (route) => route.abort());
  await open(page);
  await expect(page.locator('main [role="alert"]')).toContainText('did not load');
  await expect(page.locator('main')).toContainText('If you have already paid, or your app says pending, do not pay again.');
  await expect(page.locator('h1:visible')).toHaveCount(1);
  await expect(page.locator('main a:visible')).toHaveAttribute('href', /^https:\/\/wa\.me\//);
  await expect(page).toHaveURL(/\/pay\/$/);
  expect(server.sent).toEqual([]);
  // The connection is back, and she taps the link again in the same tab.
  await page.unroute('**/_astro/mount*.js');
  await page.evaluate((h) => (location.hash = h), LINK.split('#')[1]);
  await view(page, 'pay');
  await expect(page).toHaveURL(/\/pay\/$/);
});

test('without any link the page asks for the link and sends nothing', async ({ page, context }) => {
  const server = await pretend(context, PAY);
  await open(page, '/pay/');
  await view(page, 'none');
  await expect(id(page, 'retry')).toHaveCount(0);
  expect(server.sent).toEqual([]);
});

test('another link in the same tab: the old order is gone at once, also when its answer comes last', async ({ page, context }) => {
  const [first, second] = [held(PAY), held(amount(700))];
  const server = await pretend(context, first, second);
  await open(page);
  await expect.poll(() => server.sent.length).toBe(1);
  await page.evaluate((h) => (location.hash = h), `#ref=${OTHER.ref}&t=${OTHER.token}`);
  await expect.poll(() => server.sent.length).toBe(2);
  expect(server.sent[1].payload).toEqual({ ref: OTHER.ref, payToken: OTHER.token });
  first.release();
  await pass(page, 1000);
  await view(page, 'opening');
  second.release();
  await view(page, 'pay');
  await expect(id(page, 'order-ref')).toHaveText(OTHER.ref);
  expect((await amountsOf(page)).all).toEqual([700, 700, 700, 700, 700]);
  expect(page.url()).toMatch(/\/pay\/$/);
  // A damaged one ends it too.
  await page.evaluate(() => (location.hash = '#ref=TK-1'));
  await view(page, 'invalid');
  await nothingOfTheOrder(page);
});

test('"Skip to content" is not another link', async ({ page, context }) => {
  await pretend(context, PAY);
  await open(page);
  await view(page, 'pay');
  await pass(page, 800);
  await page.locator('.skip-link').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
  await view(page, 'pay');
});

test('leaving empties the page the browser may keep, and an answer on its way finds nobody', async ({ page, context }) => {
  const answer = held(PAY);
  const server = await pretend(context, PAY, answer);
  await open(page);
  await view(page, 'pay');
  await pass(page, MINUTE + 1000);
  await tap(page, 'copy-amount');
  await expect.poll(() => server.sent.length).toBe(2);
  // In the same turn as the event, because the browser stops the page right after it.
  const html = await page.evaluate(() => (window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })), document.querySelector('#paylink').innerHTML));
  expect(html).not.toMatch(/TK-\d|FAKE-pay|upi:|₹/);
  answer.release();
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await show(page, 'hidden');
  await pass(page, 2 * MINUTE);
  await show(page, 'visible');
  await view(page, 'none');
  await nothingOfTheOrder(page);
  expect(server.sent).toHaveLength(2);
});

test('Back and a reload: nothing of the order for the next person on this phone', async ({ page, context }) => {
  await pretend(context, PAY);
  await open(page);
  await view(page, 'pay');
  await pass(page, 800);
  await page.locator('.co-back').click();
  await page.waitForURL('**/shop/');
  await page.goBack();
  await view(page, 'none');
  await nothingOfTheOrder(page);
  await open(page, LINK);
  await view(page, 'pay');
  await page.reload();
  await view(page, 'none');
  await nothingOfTheOrder(page);
});

test('a tap too soon after the screen changed presses nothing', async ({ page, context, isMobile }) => {
  test.skip(!isMobile);
  const answer = held(PAY);
  await pretend(context, answer);
  await open(page);
  await view(page, 'opening');
  const finger = (after) => page.evaluate((ms) => {
    const press = () => {
      const link = document.querySelector('[data-testid="pay-app"]');
      link.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    };
    return new Promise((done) => setTimeout(() => (press(), done()), ms));
  }, after);
  // The very moment the button is there, as the second half of a double tap.
  const early = page.evaluate(() => new Promise((done) => new MutationObserver((_, o) => {
    const link = document.querySelector('[data-testid="pay-app"]');
    if (!link) return;
    o.disconnect();
    link.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    done();
  }).observe(document.querySelector('#paylink'), { childList: true, subtree: true })));
  answer.release();
  await early;
  expect(await opened(page)).toEqual([]);
  const late = finger(900);
  await pass(page, 1000);
  await late;
  expect(await opened(page)).toHaveLength(1);
});

test('two taps on "Try again" ask once', async ({ page, context }) => {
  const answer = held(PAY);
  const server = await pretend(context, FAULT, answer);
  await open(page);
  await giveUp(page, 'fault');
  const before = server.sent.length;
  await pass(page, 800);
  await id(page, 'retry').evaluate((b) => (b.click(), b.click()));
  await view(page, 'opening');
  answer.release();
  await view(page, 'pay');
  expect(server.sent.length).toBe(before + 1);
});

test('a network that never answers ends in "try again", and that works', async ({ page, context }) => {
  const server = await pretend(context, 'silent');
  await open(page);
  await giveUp(page);
  await expect(page.locator('#co-problem')).toBeFocused();
  server.replies = [PAY];
  await tap(page, 'retry');
  await view(page, 'pay');
});

test('copying: the right text, and a word when the browser refuses', async ({ page, context }) => {
  await pretend(context, amount(1679));
  await context.addInitScript(() => {
    window.copies = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { if (window.refuse) throw 0; window.copies.push(t); } } });
  });
  await open(page);
  await view(page, 'pay');
  for (const what of ['copy-upi', 'copy-amount', 'copy-note']) await tap(page, what);
  const [upi, ...rest] = await page.evaluate(() => window.copies);
  expect(hash(upi)).toBe(UPI_HASH);
  expect(rest).toEqual(['1679', REF]);
  await page.evaluate(() => (window.refuse = true));
  await tap(page, 'copy-amount');
  await expect(page.locator('.co-err')).toContainText('Copying did not work');
  expect(await page.evaluate(() => String(getSelection()))).toContain('1,679');
});

test('the terms and WhatsApp open beside the page, so the order stays', async ({ page, context }) => {
  await pretend(context, PAY);
  await open(page);
  await view(page, 'pay');
  for (const a of await page.locator('#paylink a:not([href^="upi:"])').all()) await expect(a).toHaveAttribute('target', '_blank');
});

test('without JavaScript: a true sentence and WhatsApp', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(LINK);
  await expect(page.locator('h1:visible')).toHaveCount(1);
  expect(await page.locator('main').innerText()).toContain('This page needs JavaScript to show your amount.');
  await expect(page.locator('main a:visible')).toHaveAttribute('href', /^https:\/\/wa\.me\//);
  await context.close();
});

test('R-24, R-53: not for search engines, no referrer, counts nobody, never in a frame', async ({ page, request }) => {
  const res = await request.get('/pay/');
  const html = await res.text();
  expect(html).toContain('<meta name="robots" content="noindex"');
  expect(html).toContain('<meta name="referrer" content="no-referrer"');
  expect(html).not.toContain('cloudflareinsights');
  expect(await (await request.get('/shop/')).text()).toContain('cloudflareinsights'); // the token is set in this build
  expect(res.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  await page.route('**/frame.html', (r) => r.fulfill({ contentType: 'text/html', body: '<iframe src="/pay/"></iframe>' }));
  await page.goto('/frame.html');
  await page.waitForTimeout(1000);
  expect(await Promise.all(page.frames().slice(1).map((f) => f.locator('#paylink').count().catch(() => 0)))).not.toContain(1);
});
