// PAY-DEVICE: a second press on "Place order" in every state of that button, on a page as it is and on a translated one.
// Two things hold in each: never more than one order, and never "nothing has been ordered" while nobody can know that.
import { expect, test } from '@playwright/test';
import { answer, closeNetwork, fill, holdAnswer, openBag, saved, storage, useFixture } from './bag-shop.mjs';
import { id, order, settled } from './pay-shop.mjs';

const ONE = [{ slug: 'full-500', qty: 1 }];
const NOTHING = /nothing (has been|was) ordered/i;
const UNSURE = "We don't know yet if your order reached us";
/** As Chrome does (see l3-3-device-translated), and the amount on the button cannot be read any more. */
const LOOKS = {
  'as it is': async () => {},
  translated: (page) => page.evaluate(() => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walk.nextNode()) if (walk.currentNode.data.trim() && !walk.currentNode.parentElement.closest('script, style, noscript, textarea, font')) texts.push(walk.currentNode);
    for (const n of texts) {
      const font = document.createElement('font');
      font.textContent = n.data;
      n.replaceWith(font);
    }
  }),
  'no amount to read': (page) => page.evaluate(() => void (document.querySelector('[data-testid="place-order"]').textContent = 'Order now')),
};
/** A whole press of a finger on what is the button at this moment, also when it says that it is busy. */
const press = (page) => page.evaluate(() => {
  const b = document.querySelector('[data-testid="place-order"]');
  if (!b) return false;
  const send = (type) => b.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, detail: Number(type === 'click') }));
  send('pointerdown');
  send('pointerup');
  send('click');
  return true;
});
const cart = async (page, look) => {
  await openBag(page, ONE);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await settled(page);
  await LOOKS[look](page);
};
/** The press that sends. A button that nobody can read asks once before it. */
const sends = async (page, look) => {
  expect(await press(page)).toBe(true);
  if (look !== 'no amount to read') return;
  await expect(page.locator('#co-problem')).toContainText('It is ₹489.');
  await settled(page);
  expect(await press(page)).toBe(true);
};
/** Again after 1 s and after 5 s, while the page is busy. */
const pressesOn = async (page) => {
  await expect(page.getByTestId('placing')).toBeVisible();
  for (const wait of [1000, 4000]) {
    await page.waitForTimeout(wait);
    expect(await press(page)).toBe(true);
    await page.waitForTimeout(150);
    await expect(page.locator('#co-problem')).toHaveCount(0);
    await expect(page.locator('#checkout')).not.toContainText(NOTHING);
    await expect(id(page, 'whatsapp-bag')).toHaveCount(0);
    await expect(id(page, 'placing')).toBeVisible();
  }
};
const lost = async (page) => {
  await expect(id(page, 'place-failed')).toContainText("We did not get a confirmation, so please don't pay yet", { timeout: 40_000 });
  await expect(page.locator('#checkout')).not.toContainText(NOTHING);
  await expect(page.locator('#checkout')).not.toContainText('Please check your total');
};
const keys = (sent) => new Set(sent.map((b) => b.key)).size;

const errors = [];
test.beforeEach(({ page }) => {
  test.setTimeout(90_000);
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  return closeNetwork(page);
});
test.afterEach(() => expect(errors).toEqual([]));

for (const look of Object.keys(LOOKS)) {
  test(`${look}: on its way, the answer comes: no message, one order`, async ({ page }) => {
    const hold = holdAnswer();
    const sent = await answer(page, (body) => ({ ...saved()(body), until: hold.until }));
    await cart(page, look);
    await sends(page, look);
    await pressesOn(page);
    hold.release();
    await expect(id(page, 'order-screen')).toBeVisible();
    await expect(page.locator('#checkout')).not.toContainText(NOTHING);
    expect(sent).toHaveLength(1);
  });

  test(`${look}: on its way, the answer is lost: only "We did not get a confirmation", and so in the cart and after "Try again"`, async ({ page }) => {
    const hold = holdAnswer();
    let gone = true;
    let n = 0;
    const sent = [];
    await page.route('**/exec', async (route) => {
      const body = JSON.parse(route.request().postData());
      sent.push(body);
      if (n++ === 0) await hold.until;
      return gone ? route.abort() : route.fulfill({ json: { serverTime: new Date().toISOString(), ...saved()(body) } });
    });
    await cart(page, look);
    await sends(page, look);
    await pressesOn(page);
    hold.release();
    await lost(page);
    expect(await press(page), 'no such button on this screen').toBe(false);
    // Back in the cart nobody knows it either, whatever the button shows.
    await settled(page);
    await id(page, 'back-to-details').click();
    await settled(page);
    await page.evaluate(() => void (document.querySelector('[data-testid="place-order"]').textContent = 'Order now'));
    const before = sent.length;
    await press(page);
    await expect(page.locator('#co-problem')).toContainText('It is ₹489.');
    await expect(page.locator('#co-problem')).toContainText(UNSURE);
    await expect(page.locator('#checkout')).not.toContainText(NOTHING);
    await expect(id(page, 'whatsapp-bag')).toHaveCount(0);
    expect(sent).toHaveLength(before);
    await settled(page);
    await press(page);
    await lost(page);
    gone = false;
    await settled(page);
    await id(page, 'retry').dblclick();
    await expect(id(page, 'order-screen')).toBeVisible({ timeout: 20_000 });
    expect(keys(sent), 'every message has the same key: one order').toBe(1);
  });

  for (const comes of [true, false])
    test(`${look}: the file of the pay screen is on its way and ${comes ? 'comes: one order' : 'is lost: nothing is sent, and that is said'}`, async ({ page }) => {
      const hold = holdAnswer();
      await page.route(/_astro\/Placed\..*\.js/, async (route) => {
        await hold.until;
        return comes ? route.continue() : route.abort();
      });
      const sent = await answer(page, saved());
      await cart(page, look);
      await sends(page, look);
      await pressesOn(page);
      expect(sent).toHaveLength(0);
      hold.release();
      if (comes) await expect(id(page, 'order-screen')).toBeVisible();
      else {
        await expect(page.locator('#co-problem')).toContainText('This page did not load completely');
        await expect(page.locator('#co-problem')).toContainText(NOTHING);
      }
      await page.waitForTimeout(500);
      expect(sent).toHaveLength(comes ? 1 : 0);
    });

  test(`${look}: the total changes, two presses at once: the message, and the order only by a later press`, async ({ page }) => {
    const sent = await answer(page, saved());
    await cart(page, look);
    await id(page, 'line-qty').fill('2');
    // The press takes the cursor out of the quantity, as on a phone.
    await press(page);
    await expect(page.locator('#co-problem')).toContainText('₹');
    await press(page);
    await page.waitForTimeout(300);
    expect(sent).toHaveLength(0);
    await expect(page.locator('#co-problem')).toContainText(/Nothing has been ordered yet/);
    await settled(page);
    await press(page);
    // The page has written the new total on the button, so this one press is enough, whatever stood there before.
    await expect(id(page, 'order-screen')).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0].payload.items[0].qty).toBe(2);
    expect(sent[0].payload.clientTotals.total).toBe(800); // two of 500 less 20%, delivery is free
  });

  test(`${look}: a cart with a piece that is not there: the button does nothing, twice`, async ({ page }) => {
    const sent = await answer(page, saved());
    await openBag(page, [...ONE, { slug: 'no-such-piece', qty: 1 }]);
    await fill(page);
    await settled(page);
    await LOOKS[look](page);
    await expect(id(page, 'place-order')).toBeDisabled();
    for (const wait of [0, 1000]) {
      await page.waitForTimeout(wait);
      await press(page);
    }
    await expect(page.locator('#co-problem')).toHaveCount(0);
    expect(sent).toHaveLength(0);
  });
}

test('a phone: UPI app opened, the order left and opened again: the page says that she can have paid', async ({ page }) => {
  await answer(page, saved());
  await order(page, ONE);
  const app = id(page, 'pay-app');
  if (!(await app.isVisible())) await id(page, 'show-app').click();
  await app.evaluate((a) => {
    a.addEventListener('click', (e) => e.preventDefault()); // no such app here
    a.click();
  });
  await settled(page);
  await id(page, 'leave-order').click();
  await settled(page);
  await id(page, 'last-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible();
  await expect(page.locator('#checkout')).toContainText("We can't tell from this page if you have paid");
});

for (const [what, text] of [['another amount', 'Place order for ₹589'], ['no amount', 'Order now']])
  test(`${what} on the button, the total as it was: a second press at once orders nothing, one after 700 ms orders once`, async ({ page }) => {
    const sent = await answer(page, saved());
    await cart(page, 'as it is');
    await page.evaluate((words) => void (document.querySelector('[data-testid="place-order"]').textContent = words), text);
    await press(page);
    await expect(page.locator('#co-problem')).toContainText('It is ₹489.');
    await press(page);
    await page.waitForTimeout(300);
    expect(sent).toHaveLength(0);
    await expect(page.locator('#co-problem')).toContainText('It is ₹489.');
    await page.waitForTimeout(750);
    await press(page);
    await expect(id(page, 'order-screen')).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0].payload.clientTotals.total).toBe(489);
  });

/**
 * An order without an answer, then a new load on which the file of the pay screen does not come, and back in the cart.
 * The load is a new browser with the same storage: WebKit keeps the file in its cache over a load, whatever the headers say.
 */
const more = []; // closed also when a test fails: WebKit on Windows can stand still while an old page is open
test.afterEach(async () => {
  for (const context of more.splice(0)) await context.close();
});
const lostThenNoFile = async (first, browser) => {
  const it = { gone: true, noFile: true, sent: [], page: null };
  const answers = (page) => page.route('**/exec', async (route) => {
    const body = JSON.parse(route.request().postData());
    it.sent.push(body);
    return it.gone ? route.abort() : route.fulfill({ json: { serverTime: new Date().toISOString(), ...saved()(body) } });
  });
  await answers(first);
  await cart(first, 'as it is');
  await press(first);
  await lost(first);
  const kept = JSON.parse(await storage(first));
  const context = await browser.newContext();
  more.push(context);
  const page = (it.page = await context.newPage());
  page.on('pageerror', (e) => errors.push(e.message));
  await closeNetwork(page);
  await useFixture(page);
  await answers(page);
  await page.route(/_astro\/Placed\..*\.js/, (route) => (it.noFile ? route.abort() : route.continue()));
  await page.addInitScript(([local, session]) => {
    if (sessionStorage.getItem('test-kept')) return;
    for (const [k, v] of Object.entries(local)) localStorage.setItem(k, v);
    for (const [k, v] of Object.entries(session)) sessionStorage.setItem(k, v);
    sessionStorage.setItem('test-kept', '1');
  }, kept);
  await page.goto('/cart/');
  await lost(page);
  await settled(page);
  await id(page, 'back-to-details').click();
  await settled(page);
  return it;
};
test('an order without an answer, and the page did not load completely: no second order by WhatsApp, and a way on', async ({ page: first, browser }) => {
  const it = await lostThenNoFile(first, browser);
  const { page } = it;
  const before = it.sent.length;
  await press(page);
  const problem = page.locator('#co-problem');
  await expect(problem).toContainText('This page did not load completely', { timeout: 15_000 });
  await expect(problem).toContainText(`${UNSURE}. Load the page again, then press Try again.`);
  await expect(page.locator('#checkout')).not.toContainText(NOTHING);
  await expect(id(page, 'whatsapp-bag')).toHaveCount(0);
  expect(it.sent).toHaveLength(before);
  it.noFile = false;
  it.gone = false;
  await problem.getByRole('link', { name: 'Load the page again' }).click();
  await settled(page);
  await id(page, 'retry').click();
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 20_000 });
  expect(keys(it.sent)).toBe(1);
});
test('the same in a browser whose storage is full: WhatsApp stays, with the order that was sent and its key', async ({ page: first, browser }) => {
  const it = await lostThenNoFile(first, browser);
  const { page } = it;
  await page.evaluate(() => void (Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }));
  await press(page);
  await expect(page.locator('#co-problem')).toContainText('Send it to us on WhatsApp', { timeout: 15_000 });
  const text = new URL(await id(page, 'whatsapp-bag').getAttribute('href')).searchParams.get('text');
  expect(text).toContain('did not get a confirmation');
  expect(text).toContain(`Reference: ${it.sent[0].key.slice(0, 6)}`);
});
test('the message without an answer is of another tab: this one is not sent to a "Try again" it does not have', async ({ page: first, browser }) => {
  const it = await lostThenNoFile(first, browser);
  const other = await it.page.context().newPage();
  await closeNetwork(other);
  await other.route('**/exec', (route) => route.abort());
  await other.route(/_astro\/Placed\..*\.js/, (route) => route.abort());
  await cart(other, 'as it is');
  await press(other);
  await expect(other.locator('#co-problem')).toContainText('This page did not load completely', { timeout: 15_000 });
  await expect(other.locator('#co-problem')).toContainText(`${UNSURE}. Load the page again, then place the order.`);
  await expect(id(other, 'whatsapp-bag')).toHaveCount(0);
  expect(it.sent.length).toBeGreaterThan(0);
});
