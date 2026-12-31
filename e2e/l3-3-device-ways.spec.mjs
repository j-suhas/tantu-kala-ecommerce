// PAY-DEVICE: paying on every kind of device (issue 127), presses with two fingers or a key, and the cart that stays.
import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag, putBag, saved, useFixture } from './bag-shop.mjs';
import { claimed, id, order, record, REF, reopen, server, settled } from './pay-shop.mjs';

const ONE = [{ slug: 'full-500', qty: 1 }];
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const y = (page, name) => id(page, name).evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY));
test.beforeEach(({ page }) => closeNetwork(page));

// ---- What comes first ----
for (const [name, project, width, height, userAgent, app] of [
  ['iPad upright', 'iphone', 820, 1180, MAC, true],
  ['iPad on its side', 'iphone', 1180, 820, MAC, true],
  ['Android phone in desktop site mode', 'android-small', 980, 1743, LINUX, true],
  ['laptop', 'desktop', 1366, 768, undefined, false],
])
  test(`${name}, ${width} x ${height}: ${app ? 'the UPI app' : 'the QR code'} first, both ways above "I've paid"`, async ({ browser }, info) => {
    test.skip(info.project.name !== project, 'the browser of that device');
    const touch = app && { hasTouch: true, isMobile: true, deviceScaleFactor: 1 }; // the 3 of an iPhone at this size takes 30 s to draw
    const context = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: { width, height }, userAgent, ...touch });
    const page = await context.newPage();
    await closeNetwork(page);
    await server(page, {});
    await order(page);
    const [first, second] = app ? ['pay-app', 'show-qr'] : ['qr', 'show-app'];
    for (const way of [first, second]) await expect(id(page, way)).toBeVisible();
    expect(await y(page, first)).toBeLessThan(await y(page, second));
    expect(await y(page, second)).toBeLessThan(await y(page, 'ive-paid'));
    expect(await id(page, second).evaluate((e) => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    // No word that is only true on a phone.
    expect(await id(page, 'order-screen').innerText()).not.toMatch(/\btap\b|this phone/i);
    await context.close();
  });

// ---- A press counts from the moment its own finger went down ----
/** Fingers and a key as a browser reports them. `finger` 1 goes down on the button too early and up again late. */
const early = (page, name, meanwhile, change) =>
  id(page, name).evaluate(async (b, [meanwhile, change]) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const send = (el, type, pointerId) =>
      el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId, pointerType: 'touch', isPrimary: pointerId === 1, detail: Number(type === 'click') }));
    if (change) {
      document.querySelector(`[data-testid="${change}"]`).click();
      await wait(100);
    }
    send(b, 'pointerdown', 1);
    await wait(900);
    if (meanwhile === 'a key') b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }));
    else send(meanwhile === 'a second finger on the button' ? b : document.body, 'pointerdown', 2);
    await wait(20);
    send(b, 'pointerup', 1);
    send(b, 'click', 1);
  }, [meanwhile, change]);
for (const meanwhile of ['a key', 'a second finger elsewhere', 'a second finger on the button']) {
  test(`"Place order" pressed too early, then ${meanwhile}: nothing is ordered`, async ({ page }) => {
    const sent = await server(page, {});
    await openBag(page, ONE);
    await fill(page);
    await expect(id(page, 'field-city')).toHaveValue('Sample City');
    await settled(page);
    await early(page, 'place-order', meanwhile, 'gift-wrap'); // the total changes just before
    await page.waitForTimeout(400);
    expect(sent.create).toHaveLength(0);
    await id(page, 'place-order').click();
    await expect(id(page, 'order-total')).toHaveText('₹519'); // 400, 89 and 30
    expect(sent.create).toHaveLength(1);
  });
  test(`"I've paid" pressed too early, then ${meanwhile}: nothing is said`, async ({ page }) => {
    const sent = await server(page, { claim: [claimed()] });
    // The screen comes and the finger is there at once: measured in the page, a busy computer would come too late.
    await page.addInitScript(() => {
      window.there = new Promise((done) => new MutationObserver((_, o) => document.querySelector('[data-testid="ive-paid"]') && (o.disconnect(), done())).observe(document, { childList: true, subtree: true }));
    });
    await reopen(page, record());
    await page.evaluate(async (meanwhile) => {
      await window.there;
      const b = document.querySelector('[data-testid="ive-paid"]');
      const send = (el, type, pointerId) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId, pointerType: 'touch', detail: Number(type === 'click') }));
      const link = document.querySelector('[data-testid="already-paid"]');
      link.click(); // moves the page, so that this press is too early on every computer
      send(b, 'pointerdown', 1);
      await new Promise((r) => setTimeout(r, 900));
      if (meanwhile === 'a key') document.querySelector('h1').dispatchEvent(new PointerEvent('click', { bubbles: true, pointerId: -1 }));
      else send(meanwhile === 'a second finger on the button' ? b : document.body, 'pointerdown', 2);
      send(b, 'pointerup', 1);
      send(b, 'click', 1);
    }, meanwhile);
    await page.waitForTimeout(400);
    expect(sent.claim).toHaveLength(0);
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'pay');
    await id(page, 'ive-paid').click();
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed');
  });
}

test('"I\'ve paid" on a slow line: the page says within 300 ms that it is being sent', async ({ page }) => {
  await server(page, { claim: [{ ...claimed(), wait: 7500 }] });
  await reopen(page, record());
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  const ms = await id(page, 'ive-paid').evaluate(async (b) => {
    const from = performance.now();
    b.click();
    while (!document.querySelector('[data-testid="claiming"]')) await new Promise((r) => setTimeout(r, 5));
    return performance.now() - from;
  });
  expect(ms).toBeLessThan(300);
  await expect(id(page, 'claiming')).toBeInViewport();
  await expect(id(page, 'claiming')).toContainText('We are saving that you have paid.');
});

// ---- The cart stays ----
test('"Back to your cart" from an unpaid order: the cart stays after a load, and the order is one press away', async ({ page }) => {
  await server(page, {});
  await reopen(page, record(), ONE);
  await expect(id(page, 'leave-order')).toHaveText('Back to your cart');
  await settled(page);
  await id(page, 'leave-order').click();
  for (let i = 0; i < 2; i++) {
    await expect(id(page, 'checkout')).toBeVisible();
    await expect(id(page, 'last-order')).toHaveText(`See your order ${REF}`);
    await page.reload();
  }
  await id(page, 'last-order').click();
  await expect(id(page, 'pay')).toBeVisible();
  await page.reload(); // she chose the order again
  await expect(id(page, 'pay')).toBeVisible();
});
test('"Start a new order" with an empty cart: the same', async ({ page }) => {
  await reopen(page, record());
  await expect(id(page, 'leave-order')).toHaveText('Start a new order');
  await settled(page);
  await id(page, 'leave-order').click();
  await expect(id(page, 'bag-empty')).toBeVisible();
  await page.reload();
  await expect(id(page, 'bag-empty')).toBeVisible();
  await expect(id(page, 'last-order')).toBeVisible();
});
test('a new visit shows the unpaid order again, and so does the next order of the same visit', async ({ page, context }) => {
  await server(page, {});
  await reopen(page, record({ ref: 'TK-000000-FAKB' }), ONE);
  await expect(id(page, 'leave-order')).toBeVisible();
  await settled(page);
  await id(page, 'leave-order').click();
  await expect(id(page, 'checkout')).toBeVisible();
  const next = await context.newPage(); // another tab is another visit
  await next.goto('/cart/');
  await expect(next.getByTestId('order-ref')).toHaveText('TK-000000-FAKB');
  await next.close();
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await settled(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-ref')).toHaveText(REF);
  await page.reload();
  await expect(id(page, 'order-ref')).toHaveText(REF);
});

// ---- The page cannot do its work ----
/** The clock of the stylesheet: as if the page stood there for so many seconds. */
const stoodFor = (page, s) => page.evaluate((ms) => document.getAnimations().forEach((a) => (a.currentTime = ms)), s * 1000);
for (const file of ['hoisted', 'mount'])
  test(`a script of the cart is lost (${file}): the page says so, with a way on`, async ({ page }) => {
    await page.route(`**/_astro/${file}.*.js`, (r) => r.abort());
    await useFixture(page);
    await putBag(page, ONE);
    await page.goto('/cart/');
    if (file === 'hoisted') { // then only the stylesheet can say it
      await stoodFor(page, 14);
      await expect(page.getByTestId('loading')).toBeVisible();
      await expect(page.locator('#checkout-failed')).toBeHidden();
      await stoodFor(page, 15.1);
    }
    await expect(page.locator('#checkout-failed')).toBeVisible();
    await expect(page.getByTestId('loading')).toBeHidden();
    await expect(page.getByRole('link', { name: 'Order on WhatsApp' })).toBeVisible();
    await page.unroute(`**/_astro/${file}.*.js`);
    await page.getByRole('link', { name: 'Load the page again' }).click();
    await expect(id(page, 'place-order')).toHaveText('Place order for ₹489');
    await expect(page.locator('#checkout-failed')).toBeHidden();
  });
test('a browser that stores nothing: the empty cart says why, with WhatsApp', async ({ page }) => {
  await page.addInitScript(() => {
    for (const area of ['localStorage', 'sessionStorage']) Object.defineProperty(window, area, { get() { throw new DOMException('no', 'SecurityError'); } });
  });
  await page.goto('/cart/');
  await expect(id(page, 'bag-empty')).toContainText('This browser does not keep a cart');
  await expect(id(page, 'no-storage')).toBeVisible();
});
test('an empty cart in a browser that stores: no such line, and nothing is left of the check', async ({ page }) => {
  await page.goto('/cart/');
  await expect(id(page, 'bag-empty')).toBeVisible();
  await expect(id(page, 'no-storage')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('tk_probe'))).toBeNull();
});

// ---- Tablets: the total and "Place order" beside the form ----
for (const [width, height, beside] of [[768, 1024, true], [820, 1180, true], [980, 1743, true], [1180, 820, true], [1366, 768, true], [844, 390, false]])
  test(`${width} x ${height}: "Place order" ${beside ? 'is in sight at the first and at the last field' : 'comes after the form, as on a phone'}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openBag(page, ONE);
    await expect(id(page, 'place-order')).toBeVisible();
    if (!beside) return expect(await y(page, 'place-order')).toBeGreaterThan(await y(page, 'field-note'));
    for (const field of ['line-qty', 'field-name', 'field-note']) {
      await id(page, field).evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await expect(id(page, 'place-order'), field).toBeInViewport({ ratio: 1 });
      await expect(id(page, 'sum-total'), field).toBeInViewport({ ratio: 1 });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

test('on a phone of 360 px "Already paid?" and its link stay on one line, so the pay button stays where it was', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'phones');
  await page.setViewportSize({ width: 360, height: 800 });
  await reopen(page, record());
  const line = id(page, 'already-paid').locator('xpath=..');
  await expect(line).toBeVisible();
  expect((await line.boundingBox()).height).toBeLessThan(50);
});

// ---- More in the cart than there are ----
for (const [name, lines, wanted] of [
  ['5 of a piece of which there are 3', [{ slug: 'three-left', qty: 5 }], '3'],
  ['2 and 2 of it, with other choices', [{ slug: 'three-left', qty: 2, personalisation: { colour: 'Red' } }, { slug: 'three-left', qty: 2, personalisation: { colour: 'Blue' } }], '1'],
])
  test(`${name}: the cart says so beside each, nothing can be sent, and it goes on when the quantity is right`, async ({ page }) => {
    const sent = await server(page, {});
    const choice = [{ id: 'colour', label: 'Colour', type: 'choice', options: ['Red', 'Blue'], required: false }];
    await openBag(page, lines, (shop) => {
      const piece = shop.products.find((p) => p.slug === 'two-left');
      return { ...shop, products: [...shop.products, { ...piece, slug: 'three-left', name: 'Sample piece, three left', stock: 3, personalisation: lines.length > 1 ? choice : [] }] };
    });
    await fill(page);
    await expect(id(page, 'bag-line')).toHaveCount(lines.length);
    for (const line of await id(page, 'bag-line').all()) await expect(line).toContainText('We have only 3 of this piece. Lower the quantity to order.');
    await expect(id(page, 'fix-bag')).toBeVisible();
    await settled(page);
    await expect(id(page, 'place-order')).toBeDisabled();
    // Also not past the button: a submit that a browser or an add-on makes.
    await page.locator('form[data-testid="checkout"]').evaluate((f) => f.requestSubmit());
    await page.waitForTimeout(500);
    expect(sent.create).toHaveLength(0);
    await id(page, 'line-qty').first().fill(wanted);
    await id(page, 'line-qty').first().press('Enter');
    await expect(id(page, 'fix-bag')).toHaveCount(0);
    await settled(page);
    await id(page, 'place-order').click();
    await expect(id(page, 'order-screen')).toBeVisible();
    expect(sent.create[0].payload.items.reduce((n, l) => n + l.qty, 0)).toBe(3);
  });

// ---- Where the page stands ----
// Safari stopped its own smooth scrolling when the next drawing came, and left her at the bottom of the new screen.
for (const wait of [0, 1500])
  test(`the order comes after ${wait} ms: its heading, number and amount are on the screen, and later the thanks`, async ({ page }) => {
    await server(page, { create: [(b) => ({ ...saved()(b), wait })], claim: [{ ...claimed(), wait }] });
    await openBag(page, [...ONE, { slug: 'full-1000', qty: 1 }]);
    await fill(page);
    await expect(id(page, 'field-city')).toHaveValue('Sample City');
    await id(page, 'field-note').click();
    await settled(page);
    await id(page, 'place-order').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your order is placed');
    await page.waitForTimeout(1500); // whatever still scrolls has stopped
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    for (const it of [page.getByRole('heading', { level: 1 }), id(page, 'order-ref'), id(page, 'pay-total')]) await expect(it).toBeInViewport({ ratio: 1 });
    await id(page, 'ive-paid').click();
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed');
    await page.waitForTimeout(1500);
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 });
  });
test('"Place order" with empty fields from the end of the page: what is wrong is on the screen', async ({ page }) => {
  await openBag(page, ONE);
  await settled(page);
  await id(page, 'place-order').click();
  await page.waitForTimeout(1500);
  await expect(page.locator('#co-problem')).toBeFocused();
  await expect(page.locator('#co-problem strong')).toBeInViewport({ ratio: 1 });
});
