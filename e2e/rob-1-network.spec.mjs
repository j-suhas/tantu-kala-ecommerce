// ROB-1 part B: what no other spec proved about a network fault on the cart page. The table of every call, with the
// spec that proves each case, is work/ROB-1/network.md. The pages behind a switch have their spec in work/ROB-1/.
import { createServer } from 'node:http';
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';
import { closeNetwork, fill, openPieces, putBag, reset, sheet } from './bag-shop.mjs';
import { id, noWayToPay, settled } from './pay-shop.mjs';
import { KINDS, seconds, spoil } from './rob-1-faults.mjs';

let piece;
test.beforeEach(async ({ page, request }) => {
  await reset(request);
  await closeNetwork(page);
  piece = (await openPieces(request)).pieces[0];
});

const orders = async (request) => (await sheet(request)).v2?.Orders ?? [];
/** /cart/ with one piece and the details typed. */
async function ready(page) {
  await putBag(page, [{ slug: piece.slug, qty: 1 }]);
  await page.goto('/cart/');
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.waitForTimeout(750); // a press right after a change does not count
}
async function paying(page) {
  await ready(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
}
const created = (page) => {
  const sent = [];
  page.on('request', (r) => r.postData()?.includes('"order.create"') && sent.push(r.url()));
  return sent;
};

// ---- order.create: the order is saved, the answer is spoilt ----
for (const kind of Object.keys(KINDS))
  test(`"Place order" with ${kind}: a way out within 35 seconds, nothing to pay, and Try again gives the same order`, async ({ page, request }) => {
    await page.clock.install();
    const sent = await spoil(page, FAKE, 'order.create', kind);
    await ready(page);
    await id(page, 'place-order').click();
    await expect.poll(async () => (await orders(request)).length).toBe(1);
    expect(await seconds(page, () => id(page, 'place-failed').isVisible())).toBeLessThanOrEqual(35);
    await noWayToPay(page);
    await expect(id(page, 'whatsapp-order')).toBeVisible();
    await expect(id(page, 'retry')).toBeVisible();
    expect(sent).toHaveLength(2);
    await page.clock.runFor(1000);
    await id(page, 'retry').click();
    await expect(id(page, 'ive-paid')).toBeVisible();
    const [row, ...more] = await orders(request);
    expect(more).toHaveLength(0);
    await expect(id(page, 'order-ref')).toHaveText(row.ref);
    expect(new Set(sent.map((b) => b.key)).size).toBe(1);
  });

test('the line drops in the middle of the answer: Try again gives the same order', async ({ page, request }) => {
  // A real half answer: the headers promise more than comes, then the connection is gone.
  const half = createServer((req, res) => {
    res.writeHead(200, { 'access-control-allow-origin': '*', 'content-type': 'application/json', 'content-length': '500' });
    res.write('{"ok":true,', () => res.socket.destroy());
  });
  await new Promise((done) => half.listen(0, '127.0.0.1', done));
  try {
    let n = 0;
    await page.route(`${FAKE}/exec`, async (route) => {
      if (JSON.parse(route.request().postData()).action !== 'order.create' || n++ >= 2) return route.fallback();
      await route.fetch(); // saved
      await route.continue({ url: `http://localhost:${half.address().port}/exec` });
    });
    await ready(page);
    await id(page, 'place-order').click();
    await expect(id(page, 'place-failed')).toBeVisible({ timeout: 20_000 });
    await noWayToPay(page);
    await id(page, 'retry').click();
    await expect(id(page, 'ive-paid')).toBeVisible();
    expect(await orders(request)).toHaveLength(1);
  } finally {
    half.closeAllConnections();
    half.close();
  }
});

// The screens of an order come with a file of their own, asked for when the form opens and again at "Place order".
test('no network at "Place order", then it is back: Try again leads to the pay screen, one order', async ({ page, context, request }) => {
  await ready(page);
  await context.setOffline(true);
  await id(page, 'place-order').click();
  await expect(id(page, 'retry')).toBeVisible({ timeout: 20_000 });
  await context.setOffline(false);
  await id(page, 'retry').click();
  // Or, where the browser does not ask for a file twice: the page says so and one tap loads it again.
  const stuck = page.getByRole('link', { name: 'Load the page again' });
  await expect(id(page, 'ive-paid').or(stuck)).toBeVisible();
  if (await stuck.isVisible()) {
    console.log('needed "Load the page again"', test.info().project.name);
    await stuck.click();
  }
  await expect(id(page, 'ive-paid')).toBeVisible();
  expect(await orders(request)).toHaveLength(1);
});

// Since PAY-DEVICE (C1) nothing is ordered before the page can show how to pay: an order she cannot pay for is worse than one
// more press. An order that is there already, and its screen does not come: l3-3-pay.
test('the file of the pay screen never comes: after 10 seconds she hears that nothing is ordered; it comes, and the next press orders once', async ({ page, request }) => {
  let release;
  const held = new Promise((r) => (release = r));
  await page.route('**/_astro/Placed.*.js', async (r) => (await held, r.fallback()));
  const sent = created(page);
  await ready(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'placing')).toBeVisible(); // she sees that something happens
  await noWayToPay(page);
  const notice = page.locator('#co-problem');
  await expect(notice).toContainText('Nothing has been ordered yet.', { timeout: 15_000 });
  await expect(notice.getByRole('link', { name: 'Load the page again' })).toBeVisible();
  await expect(id(page, 'whatsapp-bag')).toBeVisible();
  await noWayToPay(page);
  expect([sent.length, (await orders(request)).length]).toEqual([0, 0]);
  release();
  await settled(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible();
  const [row, ...more] = await orders(request);
  expect([sent.length, more.length]).toEqual([1, 0]);
  await expect(id(page, 'order-ref')).toHaveText(row.ref);
});

for (const [name, press] of [
  ['a double tap', (page) => id(page, 'place-order').dblclick()],
  ['Enter held down', async (page) => {
    await id(page, 'place-order').focus();
    for (let i = 0; i < 8; i++) await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
  }],
])
  test(`${name} on "Place order" and on "I've paid": one order, one message each`, async ({ page, request }) => {
    const sent = created(page);
    const claims = [];
    page.on('request', (r) => r.postData()?.includes('"order.claimPaid"') && claims.push(r.url()));
    await request.get(`${FAKE}/__delay?ms=800`);
    await ready(page);
    await press(page);
    await expect(id(page, 'ive-paid')).toBeVisible();
    await settled(page);
    if (name === 'a double tap') await id(page, 'ive-paid').dblclick();
    else {
      await id(page, 'ive-paid').focus();
      for (let i = 0; i < 8; i++) await page.keyboard.down('Enter');
      await page.keyboard.up('Enter');
    }
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed');
    expect([sent.length, claims.length, (await orders(request)).length]).toEqual([1, 1, 1]);
  });

// ---- order.claimPaid: the script has it, the answer is spoilt ----
for (const kind of Object.keys(KINDS))
  test(`"I've paid" with ${kind}: never asked to pay again, and Try again ends it`, async ({ page, request }) => {
    await page.clock.install();
    await paying(page);
    const sent = await spoil(page, FAKE, 'order.claimPaid', kind);
    await id(page, 'ive-paid').click();
    await expect.poll(async () => (await orders(request))[0].status).toBe('Payment claimed');
    expect(await seconds(page, () => id(page, 'claim-retry').isVisible())).toBeLessThanOrEqual(25);
    await noWayToPay(page);
    await expect(page.getByRole('alert')).toContainText("We don't know yet if this reached us");
    await expect(id(page, 'order-whatsapp')).toBeVisible();
    expect(sent).toHaveLength(2);
    await page.clock.runFor(1000);
    await id(page, 'claim-retry').click();
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed');
    expect(await orders(request)).toHaveLength(1);
  });

// ---- A slow line. Chromium only: WebKit cannot be slowed from a test. ----
test('on a slow 3G line: one order, the pay screen, and "I\'ve paid" arrives', async ({ page, context, request, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium can slow its own line');
  await putBag(page, [{ slug: piece.slug, qty: 1 }]);
  const line = await context.newCDPSession(page);
  await line.send('Network.enable');
  // "Fast 3G" of the developer tools: 562 ms, 1.44 Mbit/s down, 675 kbit/s up.
  await line.send('Network.emulateNetworkConditions', { offline: false, latency: 562, downloadThroughput: 180_000, uploadThroughput: 84_000 });
  await page.goto('/cart/', { waitUntil: 'commit' });
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.waitForTimeout(750);
  const from = Date.now();
  await id(page, 'place-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible({ timeout: 20_000 });
  expect(Date.now() - from, 'the line really was slow').toBeGreaterThan(500);
  await settled(page);
  await id(page, 'ive-paid').click();
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed', { timeout: 20_000 });
  expect((await orders(request)).map((o) => o.status)).toEqual(['Payment claimed']);
});

// ---- The pincode service and the small files ----
for (const [name, reply] of [
  ['no answer', () => {}],
  ['an error page (500)', (r) => r.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, contentType: 'text/html', body: '<p>Error</p>' })],
])
  test(`the pincode service gives ${name}: within 6 seconds the page says to type city and state`, async ({ page }) => {
    await page.clock.install();
    await page.route(/postalpincode/, reply);
    await putBag(page, [{ slug: piece.slug, qty: 1 }]);
    await page.goto('/cart/');
    await id(page, 'field-pincode').fill('411038');
    const hint = page.locator('#co-pincode-hint');
    expect(await seconds(page, async () => (await hint.innerText()).includes("couldn't look this up"), 20)).toBeLessThanOrEqual(6);
    await id(page, 'field-city').fill('Typed Town');
    await expect(id(page, 'field-city')).toHaveValue('Typed Town');
  });

test('the file behind "Add to cart" does not come: a tap says so, and after a load it works', async ({ page }) => {
  await page.route('**/_astro/add-to-bag.*.js', (r) => r.abort());
  await page.goto(`/products/${piece.slug}/`);
  const add = page.locator('.add-to-cart').first();
  await add.click();
  await expect(page.locator('#toast')).toHaveText('That did not work. Please load the page again.');
  await page.unroute('**/_astro/add-to-bag.*.js');
  await page.reload();
  await add.click();
  await expect(page.locator('#toast')).toContainText('added to cart');
});
