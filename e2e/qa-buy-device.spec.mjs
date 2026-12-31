// QA-SCREENS part B, buying: what the deep test of 31 Dec 2026 found and what it proved. The findings are in
// work/QA-SCREENS/tests/b.md. A test that says "F…" fails until that finding is repaired.
import { expect, test } from '@playwright/test';
import { closeNetwork, fill, openBag, rupees } from './bag-shop.mjs';
import { claimed, id, order, REF, server, settled } from './pay-shop.mjs';

const ONE = [{ slug: 'full-500', qty: 1 }];
test.beforeEach(({ page }) => closeNetwork(page));

/**
 * What the translation of Chrome does to a page: each text goes into <font> elements, and the text node that the page
 * drew is no longer in it. The words stay as they are here. `numbers`: also the texts that are only an amount.
 */
const translate = (page, numbers) =>
  page.evaluate((numbers) => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walk.nextNode()) {
      const { currentNode: n } = walk;
      if (n.data.trim() && (numbers || /\p{L}/u.test(n.data)) && !n.parentElement.closest('script, style, noscript, font, textarea, [translate="no"], .notranslate')) texts.push(n);
    }
    for (const n of texts) {
      const [outer, inner] = [document.createElement('font'), document.createElement('font')];
      inner.textContent = n.data;
      outer.append(inner);
      n.replaceWith(outer);
    }
  }, numbers);
for (const numbers of [false, true])
  test(`F1: a page that the browser translated (${numbers ? 'every text' : 'only texts with letters'}): button and sum say the amount that is ordered`, async ({ page }) => {
    const sent = await server(page, {});
    await openBag(page, ONE);
    await fill(page);
    await expect(id(page, 'field-city')).toHaveValue('Sample City');
    await translate(page, numbers);
    await page.getByRole('button', { name: 'One more' }).click();
    await id(page, 'gift-wrap').check();
    await settled(page);
    const [button, sum] = [rupees(await id(page, 'place-order').innerText()), rupees(await id(page, 'sum-total').innerText())];
    await id(page, 'place-order').click();
    await expect(id(page, 'order-screen')).toBeVisible();
    const { total } = sent.create[0].payload.clientTotals;
    expect(total).toBe(830); // two of 500 less 20% are 800, delivery is free, the wrap is 30
    expect({ button, sum }).toEqual({ button: total, sum: total });
  });

test('F3: an order, then one more piece within half an hour: the cart does not call it placed, and it is easy to reach', async ({ page }) => {
  await server(page, {});
  await order(page);
  await page.goto('/shop/');
  await page.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-1000","qty":1}]'));
  await page.goto('/cart/');
  // Whichever screen it is: the new piece is on the first one, or the way to it.
  const way = id(page, 'still-in-bag').or(id(page, 'bag-line')).first();
  await expect(way).toBeVisible();
  await expect(way).toBeInViewport();
  // The first order may be named, but not as if this were its first moment.
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Your order is placed');
});

// ---- Held: a publish, on a host that answers a lost file with a page of HTML ----
const html = (page, files) => page.route(files, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>Shop</title><h1>Shop</h1>' }));
test('the old files answer with a page of HTML, the cart open since before: one order, how to pay, one message', async ({ page }) => {
  const sent = await server(page, { claim: [claimed()] });
  await openBag(page, ONE);
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await settled(page);
  await html(page, /\/_astro\//);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-ref')).toHaveText(REF);
  const phone = (await id(page, 'show-qr').count()) > 0;
  await expect(id(page, phone ? 'pay-app' : 'qr')).toBeVisible();
  await settled(page);
  if (phone) {
    await id(page, 'show-qr').click();
    await expect(id(page, 'qr-text')).toContainText('Copy the UPI ID instead');
    await expect(id(page, 'copy-upi')).toBeVisible();
    await settled(page);
  }
  await id(page, 'ive-paid').click();
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'claimed');
  expect([sent.create.length, sent.claim.length]).toEqual([1, 1]);
});
for (const [name, files] of [['the start of the cart', /\/_astro\/mount\./], ['the pay screen', /\/_astro\/Placed\./]])
  test(`${name} answers with a page of HTML: she hears it, with a next step, and nothing is ordered`, async ({ page }) => {
    const sent = await server(page, {});
    await html(page, files);
    await openBag(page, ONE);
    if (name === 'the pay screen') {
      await fill(page);
      await expect(id(page, 'field-city')).toHaveValue('Sample City');
      await settled(page);
      await id(page, 'place-order').click();
      await expect(page.locator('#co-problem')).toContainText('Nothing has been ordered yet');
    }
    await expect(page.getByRole('link', { name: 'Load the page again' })).toBeVisible();
    await expect(page.getByRole('link', { name: /WhatsApp/ }).first()).toBeVisible();
    expect(sent.create).toHaveLength(0);
  });

// ---- Held: the wait for the pay screen ----
for (const [name, cart, screen] of [['is emptied', '[]', 'bag-empty'], ['becomes one for a quote', '[{"slug":"full-500","qty":30}]', 'quote-only']])
  test(`the page waits for the pay screen and the cart ${name} in another tab: nothing is ordered`, async ({ page, context }) => {
    const sent = await server(page, {});
    let release;
    const held = new Promise((r) => (release = r));
    await page.route('**/_astro/Placed.*.js', async (r) => (await held, r.fallback()));
    await openBag(page, ONE);
    await fill(page);
    await expect(id(page, 'field-city')).toHaveValue('Sample City');
    await settled(page);
    await id(page, 'place-order').click();
    await expect(id(page, 'placing')).toBeVisible();
    const other = await context.newPage();
    await other.goto('/about/');
    await other.evaluate((c) => localStorage.setItem('tk_cart_v2', c), cart);
    await expect(id(page, screen)).toBeVisible();
    release();
    await expect(page.locator('#co-problem')).toContainText('Nothing has been ordered yet');
    expect(sent.create).toHaveLength(0);
  });
