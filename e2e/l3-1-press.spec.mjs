// L3-1 part B, fix round 2: what a press may do, and what she sees around it.
import { test, expect } from '@playwright/test';
import { WHATSAPP_URL } from '../playwright.config.mjs';
import { NO, WHO, answer, closeNetwork, fill, holdAnswer, openBag, saved } from './bag-shop.mjs';

const AB = [{ slug: 'full-500', qty: 1 }, { slug: 'full-200', qty: 1 }];
const id = (page, name) => page.getByTestId(name);
const button = (page) => id(page, 'place-order');
const ready = async (page, lines = AB) => {
  await openBag(page, lines);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
};
/** A press with a finger, as a phone reports it: every tap is a click number 1. */
const tap = (page) => button(page).evaluate((b) => {
  const finger = { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true };
  b.dispatchEvent(new PointerEvent('pointerdown', finger));
  b.dispatchEvent(new PointerEvent('pointerup', finger));
  b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
});

test.beforeEach(({ page }) => closeNetwork(page));

for (const empty of ['', '   '])
  test(`C1: a code is taken off by clearing its field ("${empty}"), and the next press orders without it`, async ({ page }) => {
    const sent = await answer(page, saved());
    await ready(page);
    await id(page, 'code').fill('SAMPLE30');
    await id(page, 'code-apply').click();
    await expect(button(page)).toHaveText('Place order for ₹579'); // 700 less 30% is 490, and 89
    await id(page, 'code').fill(empty);
    await expect(button(page)).toHaveText('Place order for ₹649'); // the offer of the shop again: 560 and 89
    await page.waitForTimeout(800);
    await button(page).click();
    await expect(id(page, 'order-total')).toHaveText('₹649');
    expect(sent).toHaveLength(1);
    expect(sent[0].payload.offerCode).toBeUndefined();
  });

test('S2: a press that leaves the cursor in the quantity orders nothing old', async ({ page }) => {
  const sent = await answer(page, saved());
  await ready(page, [{ slug: 'full-200', qty: 1 }]);
  await id(page, 'line-qty').fill('2');
  await tap(page);
  await expect(page.getByRole('alert')).toContainText('Your total is now ₹489'); // 2 x 200 and 89
  await expect(id(page, 'line-qty')).toHaveValue('2');
  expect(sent).toHaveLength(0);
  await page.waitForTimeout(800);
  await tap(page);
  await expect(id(page, 'order-total')).toHaveText('₹489');
  expect(sent[0].payload.items).toEqual([{ slug: 'full-200', qty: 2 }]);
});

/**
 * Taps without a pause from the moment the button names `total` until 0.6 seconds later, all of them too early. Measured
 * in the page: on a busy computer the test itself would come after the 0.7 seconds. `firstTap`: a tap that causes the change.
 */
const tapTooEarly = (page, total, firstTap = false) =>
  button(page).evaluate(async (b, [total, firstTap]) => {
    const tap = () => {
      const finger = { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true };
      b.dispatchEvent(new PointerEvent('pointerdown', finger));
      b.dispatchEvent(new PointerEvent('pointerup', finger));
      b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    };
    const changed = new Promise((done) => {
      new MutationObserver((_, watch) => {
        if (!b.textContent.includes(total)) return;
        watch.disconnect();
        done();
      }).observe(b, { childList: true, characterData: true, subtree: true });
      window.watching = true;
    });
    if (firstTap) tap();
    await changed;
    const from = performance.now();
    let taps = 0;
    for (; performance.now() - from < 600; taps++) {
      tap();
      await new Promise((r) => setTimeout(r, 50));
    }
    return { taps, ordered: b.getAttribute('aria-busy') === 'true' };
  }, [total, firstTap]);

test('S3: separate taps: none of them orders a total that has just changed', async ({ page }) => {
  const sent = await answer(page, saved());
  await ready(page, [{ slug: 'full-200', qty: 1 }]);
  await id(page, 'line-qty').fill('2');
  const { taps, ordered } = await tapTooEarly(page, '₹489', true);
  expect(taps).toBeGreaterThan(0);
  expect(ordered).toBe(false);
  await expect(page.getByRole('alert')).toContainText('Your total is now ₹489');
  expect(sent).toHaveLength(0);
  await page.waitForTimeout(800);
  await tap(page);
  await expect(id(page, 'order-total')).toHaveText('₹489');
  expect(sent).toHaveLength(1);
});

test('S3: a total that another tab changed under her finger', async ({ page, context }) => {
  const sent = await answer(page, saved());
  await ready(page);
  const other = await context.newPage();
  await other.goto('/robots.txt');
  await page.waitForTimeout(800); // so that only the change below can stop a tap
  const early = tapTooEarly(page, '₹800');
  await page.waitForFunction(() => window.watching);
  await other.evaluate(() => localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: 'full-1000', qty: 1 }])));
  const { taps, ordered } = await early;
  expect(taps).toBeGreaterThan(0);
  expect(ordered).toBe(false);
  expect(sent).toHaveLength(0);
  await page.waitForTimeout(800);
  await tap(page);
  await expect(id(page, 'order-total')).toHaveText('₹800');
  expect(sent).toHaveLength(1);
});

for (const [name, now] of [['another bag', [{ slug: 'full-1000', qty: 1 }]], ['a bag that needs a quote', [{ slug: 'full-200', qty: 30 }]], ['an empty bag', []]])
  test(`C3: "Try again" shows the order that is sent, not ${name} of now`, async ({ page, context }) => {
    test.setTimeout(90_000);
    let up = false;
    const hold = holdAnswer();
    await answer(page, (b) => (up ? { ...saved()(b), until: hold.until } : 'offline'));
    await ready(page);
    await button(page).click();
    await expect(id(page, 'retry')).toBeVisible({ timeout: 30_000 });
    const other = await context.newPage();
    await other.goto('/robots.txt');
    await other.evaluate((l) => localStorage.setItem('tk_cart_v2', JSON.stringify(l)), now);
    up = true;
    await id(page, 'retry').click();
    await expect(id(page, 'placing')).toBeFocused();
    await expect(id(page, 'sent-order')).toContainText('₹649'); // 700 less 20% is 560, and 89
    await expect(id(page, 'sent-order')).toContainText('1 × Sample piece A');
    await expect(id(page, 'quote-only')).toHaveCount(0);
    await expect(page.locator('#checkout')).not.toContainText('₹800');
    hold.release();
    await expect(id(page, 'order-total')).toHaveText('₹649');
  });

test('C3: the bag of another tab does not change the page while the first try is on its way', async ({ page, context }) => {
  const hold = holdAnswer();
  await answer(page, (b) => ({ ...saved()(b), until: hold.until }));
  await ready(page);
  await button(page).click();
  await expect(id(page, 'placing')).toBeVisible();
  const other = await context.newPage();
  await other.goto('/robots.txt');
  await other.evaluate(() => localStorage.setItem('tk_cart_v2', JSON.stringify([{ slug: 'full-200', qty: 30 }])));
  await page.waitForTimeout(400);
  await expect(id(page, 'placing')).toBeVisible();
  await expect(id(page, 'sum-total')).toContainText('649');
  hold.release();
  await expect(id(page, 'order-total')).toHaveText('₹649');
});

test('C4: a quantity that changes the kind of screen puts the focus on its heading', async ({ page }) => {
  await openBag(page, [{ slug: 'full-200', qty: 25 }]);
  const title = page.locator('#co-title');
  await page.getByLabel('One more').focus();
  await page.keyboard.press('Enter');
  await expect(id(page, 'quote-only')).toBeVisible();
  await expect(title).toBeFocused();
  await page.getByLabel('One less').focus();
  await page.keyboard.press('Enter');
  await expect(id(page, 'checkout')).toBeVisible();
  await expect(title).toBeFocused();
  await id(page, 'line-qty').fill('0');
  await id(page, 'line-qty').press('Enter');
  await expect(id(page, 'bag-empty')).toBeVisible();
  await expect(title).toBeFocused();
});

test("C5: mode 'whatsapp' with an order that waits for an answer: no \"Try again\" without a button", async ({ page }) => {
  const url = `${WHATSAPP_URL}/cart/`;
  await page.goto(url);
  await page.evaluate((who) => {
    const { name, phone, address, pincode } = who;
    sessionStorage.setItem('tk_checkout_v2', JSON.stringify({ sent: { key: 'A'.repeat(22), firstSent: Date.now(), payload: {
      items: [{ slug: 'x', qty: 1 }], customer: { name, phone, address, pincode }, clientTotals: { total: 589 },
    } } }));
  }, WHO);
  await page.goto(url);
  await expect(id(page, 'place-failed')).toBeVisible();
  await expect(id(page, 'retry')).toHaveCount(0);
  await expect(id(page, 'place-failed')).not.toContainText(/try again/i);
  await expect(id(page, 'place-failed')).toContainText('WhatsApp');
});

test('C6: "Yes, this is another order" forgets the first one: its end in another tab changes nothing here', async ({ page, context }) => {
  const sent = await answer(page, NO({ code: 'INVALID_FIELD', field: 'key', message: 'x', retryable: false }), saved());
  await ready(page);
  await button(page).click();
  await id(page, 'another-order').click();
  await id(page, 'code').fill('WAIT');
  const other = await context.newPage();
  await other.goto('/robots.txt');
  await other.evaluate((first) => {
    const s = JSON.parse(localStorage.getItem('tk_checkout_key_v2'));
    localStorage.setItem('tk_checkout_key_v2', JSON.stringify({ ...s, done: [first] }));
    localStorage.setItem('tk_checkout_saved_v2', JSON.stringify({ key: first, sum: 1 })); // the signal the page listens to
  }, sent[0].key);
  await page.waitForTimeout(300);
  await expect(id(page, 'code')).toHaveValue('WAIT');
  await id(page, 'code').fill('');
  await page.waitForTimeout(800); // a press right after a change does not count (S3)
  await button(page).click();
  await expect(id(page, 'order-screen')).toBeVisible();
  expect(sent[1].key).not.toBe(sent[0].key);
});

test('C7: "We have only 2" belongs to the quantity, and the link of a refused piece goes to that piece', async ({ page }) => {
  await answer(page, NO({ code: 'INVALID_FIELD', field: 'items[1].slug', message: 'x', retryable: false }));
  await ready(page, [{ slug: 'full-500', qty: 1 }, { slug: 'two-left', qty: 3 }]);
  const line = id(page, 'bag-line').nth(1);
  await expect(line.getByTestId('line-qty')).toHaveAccessibleDescription(/We have only 2 of this piece/);
  await expect(line.getByTestId('line-qty')).toHaveAttribute('aria-invalid', 'true');
  await line.getByTestId('line-qty').fill('2');
  await line.getByTestId('line-qty').press('Enter');
  await expect(line.getByTestId('line-qty')).not.toHaveAttribute('aria-invalid', 'true');
  await page.waitForTimeout(800);
  await button(page).click();
  const link = page.locator('#co-problem').getByRole('link', { name: 'Sample piece, two left' });
  await link.click();
  await expect(line).toBeFocused();
  await expect(line).toBeInViewport();
});

test('C2 and S5: /privacy/ names what the order carries, and the phone lets go of it once the order is saved', async ({ page }) => {
  await page.goto('/shop/?utm_source=instagram&utm_content=reel-12'); // the first page of the tab counts
  await page.goto('/privacy/');
  const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  for (const s of ['the site you came from', 'the page you opened first', 'the names in the link you tapped', 'stay on your device until that order is saved', 'two tabs from placing the same order twice'])
    expect(text).toContain(s);

  const kept = () => page.evaluate(() => localStorage.getItem('tk_checkout_source_v2'));
  const sent = await answer(page, 'offline');
  await ready(page);
  await button(page).click();
  await expect(id(page, 'retry')).toBeVisible({ timeout: 30_000 });
  const { source } = sent[0].payload;
  expect(source).toMatchObject({ utmSource: 'instagram', utmContent: 'reel-12' });
  expect(JSON.parse(await kept())).toEqual({ key: sent[0].key, source });
  await page.unroute(/exec/);
  await answer(page, saved());
  await id(page, 'retry').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  expect(await kept()).toBeNull();
  const left = JSON.parse(await page.evaluate(() => localStorage.getItem('tk_checkout_saved_v2')));
  expect(Object.keys(left).sort()).toEqual(['key', 'sum']);
});
