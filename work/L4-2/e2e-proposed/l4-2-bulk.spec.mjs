// L4-2: the bulk form: what comes from the bag, that the bag stays as it is, and what is said and sent.
import { test, expect } from '@playwright/test';
import { A, B, BULK, C, EMAIL, OUT, PHONE, URL, bagText, creates, fill, hidden, id, isUpload, line, many, no, open, pause, pick, picked, picture, pretend, send, setBag, uploads, who } from './help.mjs';

const OLD = process.env.TK_ORDERING === 'old';
const TWO = [{ slug: A.slug, qty: 12, personalisation: { initials: 'AB' } }, { slug: B.slug, qty: 10 }];
const ADDRESS = '1 Sample Street, Sample Area';
const kept = (page, slot = 'tk_bulk_v1') => page.evaluate((s) => JSON.parse(sessionStorage.getItem(s)), slot);

// The shop of today: the old cart. This build is a second one, TK_ORDERING=old.
if (OLD) {
  test('with the old cart on, the form does not read it, and it stays as it is', async ({ page, context }) => {
    const server = await pretend(context);
    const cart = [{ slug: A.slug, name: A.name, price: 1, qty: 3 }];
    await setBag(page, cart, 'tk_cart_v1');
    await page.goto(BULK);
    await expect(id(page, 'field-pieces')).toBeVisible();
    await who(page, { pieces: '20 sample pieces', quantity: '20' });
    await send(page);
    await expect(id(page, 'request-sent')).not.toContainText('Your cart');
    expect(await page.evaluate(() => ({ ...localStorage }))).toEqual({ tk_cart_v1: JSON.stringify(cart) });
    await page.goto('/cart/');
    await expect(page.locator('main')).toContainText(A.name);
    await page.goto('/privacy/');
    await expect(page.locator('main')).toContainText('What you send in a custom or bulk request is kept');
    await expect(page.locator('main')).not.toContainText('filled with the pieces in your cart');
    expect(server.problems).toEqual([]);
  });
} else {
  test('from the bag: pieces, numbers and choices are filled in, sent once, and the bag stays', async ({ page, context }) => {
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));
    const server = await pretend(context);
    await open(page, TWO);
    const before = await bagText(page);
    await expect(id(page, 'bulk-line')).toHaveCount(2);
    await expect(line(page, 0)).toContainText(A.name);
    await expect(line(page, 0)).toContainText('initials: AB');
    await expect(id(page, 'field-quantity')).toHaveValue('22');
    await expect(id(page, 'field-pieces')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(/₹|UPI|price is/);
    expect(await page.locator('#request').getAttribute('data-pieces')).not.toMatch(/price|₹/i);

    await line(page, 0).getByRole('button', { name: 'One more' }).click();
    await expect(id(page, 'field-quantity')).toHaveValue('23');
    await id(page, 'line-qty').nth(1).fill('30');
    await expect(id(page, 'field-quantity')).toHaveValue('43');
    await pick(page, await picture());
    await picked(page, 1);
    await who(page, { company: 'Sample Company', budget: 'Sample budget', neededBy: '2030-02-01', description: 'Sample words.', email: EMAIL, address: ADDRESS, pincode: '110001' });
    expect(await bagText(page)).toBe(before);
    await send(page);
    await expect(page.getByRole('heading', { name: 'Quote request sent' })).toBeFocused();
    await expect(id(page, 'request-sent')).toContainText('Your cart is still saved on this device.');
    await expect(id(page, 'request-sent')).toContainText('1 photo received.');
    expect(creates(server).map((m) => m.payload)).toEqual([{
      type: 'bulk', description: 'Sample words.', budget: 'Sample budget', neededBy: '2030-02-01',
      contact: { name: 'Sample Customer', phone: PHONE, email: EMAIL, company: 'Sample Company' },
      cart: [{ ...TWO[0], qty: 13 }, { ...TWO[1], qty: 30 }], delivery: { address: ADDRESS, pincode: '110001' }, photoCount: 1,
    }]);
    expect(uploads(server)).toHaveLength(1);
    expect(server.problems).toEqual([]);
    expect(server.outside).toEqual([]);
    expect(await bagText(page)).toBe(before);
    expect(await kept(page)).toBeNull();
    expect(page.url()).toMatch(/\/bulk-order\/$/);
    expect(errors).toEqual([]);
  });

  test('"Pieces in all" follows the pieces until the customer types in it, and again when it is emptied', async ({ page, context }) => {
    const server = await pretend(context);
    await open(page, TWO);
    const all = id(page, 'field-quantity');
    await all.fill('100');
    await line(page, 1).getByRole('button', { name: 'One less' }).click();
    await expect(all).toHaveValue('100');
    await all.fill('');
    await expect(all).toHaveValue('');
    await all.blur();
    await expect(all).toHaveValue('21');
    await all.fill('100');
    await who(page);
    await send(page);
    await expect(id(page, 'request-sent')).toBeVisible();
    expect(server.requests[0].payload.quantity).toBe(100);
  });

  test('"One more" counts every quick tap, a double tap on "Remove" takes one piece', async ({ page, context }) => {
    await pretend(context);
    await open(page, [...TWO, { slug: C.slug, qty: 1 }]);
    const more = line(page, 1).getByRole('button', { name: 'One more' });
    await more.click({ clickCount: 5, delay: 20 });
    await expect(id(page, 'line-qty').nth(1)).toHaveValue('15');
    const less = line(page, 2).getByRole('button', { name: 'One less' });
    await expect(less).toHaveAttribute('aria-disabled', 'true');
    await pause(page);
    await less.click({ force: true });
    await expect(id(page, 'line-qty').nth(2)).toHaveValue('1');
    await line(page, 0).getByTestId('line-remove').dblclick();
    await expect(id(page, 'bulk-line')).toHaveCount(2);
    await expect(id(page, 'field-quantity')).toHaveValue('16');
    await pause(page);
    await line(page, 0).getByTestId('line-remove').click();
    await expect(line(page, 0).getByTestId('line-remove')).toBeFocused();
  });

  test('an empty bag: it asks which pieces and how many, and the two texts go as one', async ({ page, context }) => {
    const server = await pretend(context);
    await open(page);
    await expect(page.locator('#request')).not.toContainText('From your cart');
    await expect(page.locator('#request')).not.toContainText(/your cart/i);
    await send(page);
    const list = page.locator('#rq-problem');
    await expect(list).toBeFocused();
    await expect(list).toContainText('Check 4 details');
    await expect(list.getByRole('link')).toHaveText(['Which pieces?', 'Pieces in all', 'Name', 'Phone (WhatsApp)']);
    await expect(id(page, 'field-quantity')).toHaveAccessibleDescription(/Enter a whole number from 1 to 10,000\./);
    await list.getByRole('link', { name: 'Pieces in all' }).click();
    await expect(id(page, 'field-quantity')).toBeFocused();
    await who(page, { pieces: '20 sample pieces', quantity: '20', description: 'Name tags.' });
    await expect(list).toHaveCount(0);
    await pause(page);
    await send(page);
    await expect(id(page, 'request-sent')).toBeVisible();
    await expect(id(page, 'request-sent')).not.toContainText('Your cart');
    expect(server.requests[0].payload).toMatchObject({ type: 'bulk', description: '20 sample pieces\n\nName tags.', quantity: 20 });
    expect(server.requests[0].payload.cart).toBeUndefined();
    expect(server.problems).toEqual([]);
  });

  test('a piece that is gone is not sent and the page says so; one that is sold out can be asked for', async ({ page, context }) => {
    const server = await pretend(context);
    await open(page, [{ slug: 'sample-gone', qty: 5 }, { slug: OUT.slug, qty: 3 }]);
    await expect(line(page, 0)).toContainText('This piece is no longer in the shop, so it is not in your request.');
    await expect(line(page, 0).getByTestId('line-qty')).toHaveCount(0);
    await expect(line(page, 1)).toContainText('Sold out in the shop now. You can still ask for it.');
    await expect(id(page, 'field-quantity')).toHaveValue('3');
    await who(page);
    await send(page);
    await expect(id(page, 'request-sent')).toBeVisible();
    expect(server.requests[0].payload.cart).toEqual([{ slug: OUT.slug, qty: 3 }]);
    expect(server.problems).toEqual([]);
  });

  test('only a piece that is gone: the form asks which pieces', async ({ page, context }) => {
    await pretend(context);
    await open(page, [{ slug: 'sample-gone', qty: 5 }]);
    await expect(id(page, 'field-pieces')).toBeVisible();
    await expect(id(page, 'field-quantity')).toHaveValue('');
    await line(page, 0).getByTestId('line-remove').click();
    await expect(id(page, 'field-pieces')).toBeFocused();
  });

  test('53 kinds of pieces: 50 are sent, and the page says that 3 are not in it', async ({ page, context }) => {
    const server = await pretend(context);
    await open(page, many(53));
    await expect(id(page, 'bulk-line')).toHaveCount(50);
    await expect(page.locator('#request')).toContainText('One request holds 50 kinds of pieces. 3 more from your cart are not in it.');
    await who(page);
    await send(page);
    await expect(id(page, 'request-sent')).toBeVisible();
    expect(server.requests[0].payload.cart).toHaveLength(50);
    expect(server.problems).toEqual([]);
  });

  test('the bag changes in another tab: the list stays until the customer asks for the new one', async ({ page, context }) => {
    await pretend(context);
    await open(page, TWO);
    await id(page, 'line-qty').nth(0).fill('40');
    await who(page);
    await expect(id(page, 'bag-changed')).toHaveText('');
    const other = await context.newPage();
    await setBag(other, [{ slug: C.slug, qty: 7 }]);
    await expect(id(page, 'bag-changed')).toHaveText('Your cart has changed since this list was made.');
    await expect(id(page, 'line-qty').nth(0)).toHaveValue('40');
    await id(page, 'fill-again').click();
    await expect(page.locator('#rq-bag')).toBeFocused();
    await expect.poll(() => hidden(page)).toBe(0);
    await expect(id(page, 'bulk-line')).toHaveCount(1);
    await expect(line(page, 0)).toContainText(C.name);
    await expect(id(page, 'field-quantity')).toHaveValue('7');
    await expect(id(page, 'field-name')).toHaveValue('Sample Customer');
    await expect(id(page, 'fill-again')).toHaveCount(0);
    // Ordered or emptied elsewhere: there is nothing to fill in, so the list stays without a word.
    await other.evaluate(() => localStorage.removeItem('tk_cart_v2'));
    await page.waitForTimeout(300);
    await expect(id(page, 'bulk-line')).toHaveCount(1);
    await expect(id(page, 'bag-changed')).toHaveText('');
  });

  test('all pieces removed here: the form asks which, and the bag can come back', async ({ page, context }) => {
    await pretend(context);
    await open(page, [{ slug: A.slug, qty: 4 }]);
    await id(page, 'line-remove').click();
    await expect(id(page, 'field-pieces')).toBeFocused();
    await expect.poll(() => hidden(page)).toBe(0);
    await expect(id(page, 'bag-changed')).toHaveText('Your cart still has 4 pieces.');
    await id(page, 'fill-again').click();
    await expect(id(page, 'bulk-line')).toHaveCount(1);
  });

  test('a wrong number for a piece: in the list by its name, and nothing is sent', async ({ page, context }) => {
    const server = await pretend(context);
    await open(page, TWO);
    await who(page);
    for (const [typed, says] of [['0', /from 1 to 1,000, or remove/], ['1500', /up to 1,000 of one piece/]]) {
      await id(page, 'line-qty').nth(1).fill(typed);
      await pause(page);
      await send(page);
      await expect(page.locator('#rq-problem')).toContainText('Check 1 detail');
      await expect(id(page, 'line-qty').nth(1)).toHaveAccessibleDescription(says);
      await page.locator('#rq-problem').getByRole('link', { name: B.name }).click();
      await expect(id(page, 'line-qty').nth(1)).toBeFocused();
      await expect(line(page, 1).locator('b')).toBeInViewport({ ratio: 1 });
    }
    await expect(line(page, 1).getByRole('button', { name: 'One more' })).toHaveAttribute('aria-disabled', 'true');
    await line(page, 1).getByRole('button', { name: 'One less' }).click();
    await expect(id(page, 'line-qty').nth(1)).toHaveValue('1000');
    await expect(page.locator('#rq-problem')).toHaveCount(0);
    await id(page, 'line-qty').nth(1).fill('0');
    await pause(page);
    await send(page);
    await expect(page.locator('#rq-problem')).toContainText(B.name);
    await line(page, 1).getByTestId('line-remove').click();
    await expect(page.locator('#rq-problem')).toHaveCount(0);
    expect(server.sent).toHaveLength(0);
  });

  test('address and pincode: one asks for the other, and emptying it puts both right', async ({ page, context }) => {
    const server = await pretend(context);
    await open(page, TWO);
    await who(page, { address: ADDRESS });
    await send(page);
    await expect(page.locator('#rq-problem')).toContainText('Pincode');
    await expect(id(page, 'field-pincode')).toHaveAttribute('aria-invalid', 'true');
    await id(page, 'field-address').fill('');
    await expect(page.locator('#rq-problem')).toHaveCount(0);
    expect(server.sent).toHaveLength(0);
  });

  test('no answer, then a reload: a request without a description is still there, and Retry is the same one', async ({ page, context }) => {
    test.setTimeout(60_000);
    const server = await pretend(context, () => 'lost');
    await open(page, TWO);
    await who(page, { company: 'Sample Company' });
    await send(page);
    await expect(id(page, 'request-failed')).toContainText('We do not know if your request arrived', { timeout: 20_000 });
    await setBag(await context.newPage(), [{ slug: C.slug, qty: 1 }]);
    await page.reload();
    await expect(id(page, 'request-failed')).toBeVisible();
    await expect(id(page, 'sent-words')).toHaveText(`12 x ${A.name}, 10 x ${B.name}.`);
    const link = decodeURIComponent(await id(page, 'whatsapp-request').getAttribute('href'));
    for (const s of [`12 x ${A.name} (initials: AB)`, 'Pieces: 22', 'Sample Company', 'did not get a confirmation']) expect(link).toContain(s);
    expect(link).not.toContain(PHONE);
    // The form comes back with what was sent, and not with the bag of today.
    await id(page, 'change').click();
    await expect(id(page, 'bulk-line')).toHaveCount(2);
    await expect(id(page, 'field-company')).toHaveValue('Sample Company');
    server.plan = () => undefined;
    await pause(page);
    await send(page);
    await expect(id(page, 'request-number')).toHaveText(server.requests[0].requestId);
    expect(server.requests).toHaveLength(1);
    expect(new Set(creates(server).map((m) => JSON.stringify([m.key, m.payload]))).size).toBe(1);
  });

  test('no answer, "Change what you wrote", through "Pieces in all" without typing, reload: still the same request', async ({ page, context }) => {
    test.setTimeout(60_000);
    const server = await pretend(context, () => 'lost');
    await open(page, TWO);
    await who(page);
    await send(page);
    await expect(id(page, 'request-failed')).toContainText('We do not know if your request arrived', { timeout: 20_000 });
    const { key } = (await kept(page)).message;
    await pause(page);
    await id(page, 'change').click();
    await id(page, 'field-quantity').focus();
    await id(page, 'field-company').focus();
    expect((await kept(page))?.message.key).toBe(key);
    await page.reload();
    server.plan = () => undefined;
    await id(page, 'retry').click();
    await expect(id(page, 'request-sent')).toBeVisible();
    expect(server.requests).toHaveLength(1);
    expect(new Set(creates(server).map((m) => m.key)).size).toBe(1);
  });

  test('"Fill in my cart again" brings no old mistake along', async ({ page, context }) => {
    await pretend(context);
    await open(page, TWO);
    await id(page, 'line-qty').nth(0).fill('0');
    await send(page);
    await expect(page.locator('#rq-problem')).toContainText('Check 3 details');
    await setBag(await context.newPage(), [{ slug: C.slug, qty: 7 }]);
    await pause(page);
    await id(page, 'fill-again').click();
    await expect(id(page, 'line-qty')).toHaveValue('7');
    await expect(id(page, 'line-qty')).toHaveAttribute('aria-invalid', 'false');
    await expect(page.locator('#rq-problem').getByRole('link')).toHaveText(['Name', 'Phone (WhatsApp)']);
  });

  test('two texts that are too long together: a shorter "Which pieces?" puts the notes right', async ({ page, context }) => {
    await pretend(context);
    await open(page);
    await who(page, { pieces: 'a'.repeat(600), quantity: '5', description: 'b'.repeat(600) });
    await send(page);
    await expect(page.locator('#rq-problem')).toContainText('What should we know?');
    await id(page, 'field-pieces').fill('a'.repeat(500));
    await expect(id(page, 'field-description')).toHaveAccessibleDescription(/They have 1102 now/);
    await id(page, 'field-pieces').fill('a'.repeat(300));
    await expect(page.locator('#rq-problem')).toHaveCount(0);
    await expect(id(page, 'field-description')).not.toHaveAttribute('aria-invalid', 'true');
  });

  test('what only the server refuses stays marked until that field changes', async ({ page, context }) => {
    await pretend(context, () => no('INVALID_FIELD', { field: 'contact.company' }));
    await open(page, TWO);
    await who(page, { company: 'Sample Company' });
    await send(page);
    await expect(page.locator('#rq-problem')).toContainText('Check 1 detail');
    await id(page, 'field-budget').fill('Sample budget');
    await line(page, 0).getByRole('button', { name: 'One more' }).click();
    await line(page, 1).getByTestId('line-remove').click();
    await expect(id(page, 'field-company')).toHaveAttribute('aria-invalid', 'true');
    await id(page, 'field-company').fill('Sample Group');
    await expect(page.locator('#rq-problem')).toHaveCount(0);
  });

  test('Hindi digits: "One more" goes on from the number that was typed', async ({ page, context }) => {
    await pretend(context);
    await open(page, TWO);
    await id(page, 'line-qty').nth(0).fill('१२');
    await line(page, 0).getByRole('button', { name: 'One more' }).click();
    await expect(id(page, 'line-qty').nth(0)).toHaveValue('13');
  });

  test('after a reload the page still says what did not fit, and that the bag has changed', async ({ page, context }) => {
    test.setTimeout(60_000);
    await pretend(context, () => 'lost');
    await open(page, many(53));
    await who(page);
    await send(page);
    await expect(id(page, 'request-failed')).toBeVisible({ timeout: 20_000 });
    await page.reload();
    await id(page, 'change').click();
    await expect(page.locator('#request')).toContainText('3 more from your cart are not in it.');
    await expect(id(page, 'bag-changed')).toHaveText('');
    await setBag(await context.newPage(), many(2));
    await page.reload();
    await id(page, 'change').click();
    await expect(id(page, 'bag-changed')).toHaveText('Your cart has changed since this list was made.');
    await expect(id(page, 'bulk-line')).toHaveCount(50);
  });

  test('a custom and a bulk request in one tab never touch each other', async ({ page, context }) => {
    const server = await pretend(context, () => no('RATE_LIMITED'));
    await open(page, TWO);
    await who(page);
    await send(page);
    await expect(id(page, 'request-failed')).toBeVisible();
    await page.goto(URL);
    await expect(id(page, 'request-form')).toBeVisible();
    await expect(id(page, 'field-name')).toHaveValue('');
    await fill(page, { name: 'Other Customer' });
    await send(page);
    await expect(id(page, 'request-failed')).toBeVisible();
    await id(page, 'clear').click();
    expect(await kept(page, 'tk_request_v1')).toBeNull();
    expect((await kept(page)).message.payload.contact.name).toBe('Sample Customer');
    await page.goto(BULK);
    await expect(id(page, 'sent-words')).toContainText(`12 x ${A.name}`);
    server.plan = () => undefined;
    await id(page, 'retry').click();
    await expect(id(page, 'request-sent')).toBeVisible();
    expect(server.requests.map((r) => r.payload.type)).toEqual(['bulk']);
  });

  test('one photo fails: the bulk request is saved, and WhatsApp names it as a bulk request', async ({ page, context }) => {
    const server = await pretend(context, (m) => (isUpload(m) ? no('NOT_FOUND') : undefined));
    await open(page, TWO);
    await who(page);
    await pick(page, await picture());
    await picked(page, 1);
    await send(page);
    await expect(page.locator('#rq-problem')).toContainText('Your request is saved');
    expect(decodeURIComponent(await id(page, 'whatsapp-photos').getAttribute('href'))).toContain(`my bulk request ${server.requests[0].requestId}`);
  });

  // After the first tap the page is short, and the footer can stand under the finger with its own links.
  for (const [name, path] of [['bulk', BULK], ['custom', URL]])
    test(`a double tap on the button sends once and opens nothing, wherever the footer lands (${name})`, async ({ page, context }) => {
      const server = await pretend(context, () => 1500);
      if (name === 'bulk') await setBag(page, TWO);
      await page.goto(path);
      await fill(page);
      const button = id(page, 'send');
      await button.scrollIntoViewIfNeeded();
      const box = await button.boundingBox();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      // Puts a link of the footer under the finger as soon as the form has gone.
      await page.evaluate(([x, y]) => {
        const link = document.querySelector('footer a[href]');
        new MutationObserver(() => {
          if (!document.querySelector('[data-testid="request-form"]')) link.style.cssText = `position:fixed;z-index:99;left:${x - 40}px;top:${y - 22}px;width:80px;height:44px`;
        }).observe(document.getElementById('request'), { childList: true, subtree: true });
      }, [x, y]);
      await page.mouse.click(x, y);
      await expect(id(page, 'request-sending')).toBeVisible();
      await page.mouse.click(x, y);
      await expect(id(page, 'request-sent')).toBeVisible();
      expect(new globalThis.URL(page.url()).pathname).toBe(path);
      expect(context.pages()).toHaveLength(1);
      expect(creates(server)).toHaveLength(1);
    });

  for (const size of ['100%', '130%', '200%'])
    test(`with text at ${size} what has the focus is never under the header`, async ({ page, context }) => {
      const server = await pretend(context, () => no('RATE_LIMITED'));
      await page.addInitScript((s) => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = s)), size);
      await open(page, TWO);
      await send(page);
      await expect(page.locator('#rq-problem')).toBeFocused();
      await expect.poll(() => hidden(page), 'list of mistakes').toBe(0);
      await who(page);
      await pause(page);
      await send(page);
      await expect(id(page, 'request-failed')).toBeVisible();
      await expect.poll(() => hidden(page), 'refused').toBe(0);
      await pause(page);
      await id(page, 'change').click();
      await expect(id(page, 'line-qty').first()).toBeFocused();
      await expect.poll(() => hidden(page), 'first piece').toBe(0);
      server.plan = () => undefined;
      await pause(page);
      await send(page);
      await expect(page.locator('#rq-title')).toBeFocused();
      await expect.poll(() => hidden(page), 'sent').toBe(0);
    });

  test('each page loads its own form only', async ({ page, context }) => {
    await pretend(context);
    const loaded = [];
    page.on('request', (r) => loaded.push(r.url()));
    await open(page);
    expect(loaded.some((u) => u.includes('/bulk-form.'))).toBe(true);
    expect(loaded.filter((u) => u.includes('/custom.'))).toEqual([]);
    loaded.length = 0;
    await page.goto(URL);
    await expect(id(page, 'request-form')).toBeVisible();
    expect(loaded.some((u) => u.includes('/custom.'))).toBe(true);
    expect(loaded.filter((u) => u.includes('/bulk-form.'))).toEqual([]);
  });

  test('"Send it on WhatsApp instead" carries pieces and words, but no phone, email or address', async ({ page, context }) => {
    await pretend(context);
    await open(page, TWO);
    await who(page, { email: EMAIL, address: ADDRESS, pincode: '110001', description: 'Sample words.' });
    const text = decodeURIComponent(await id(page, 'whatsapp-instead').getAttribute('href'));
    for (const s of ['I would like a quote for a bulk order.', `12 x ${A.name} (initials: AB)`, 'Pieces: 22', 'Sample words.', 'Sample Customer']) expect(text).toContain(s);
    for (const s of [PHONE, EMAIL, ADDRESS, '110001', 'confirmation', '₹']) expect(text).not.toContain(s);
  });

  test('the privacy page tells about the bulk request, its company name and its address', async ({ page, context }) => {
    await pretend(context);
    await page.goto('/privacy/');
    for (const s of ['For a bulk request:', 'company or group', 'delivery address and pincode', 'does not change your cart', 'A custom or bulk request is kept in our private Google Sheet']) await expect(page.locator('main')).toContainText(s);
  });

  test('the script is blocked: nothing can be typed, and WhatsApp is there (R-25)', async ({ page, context }) => {
    await pretend(context);
    await page.route('**/_astro/*.js', (r) => r.abort());
    await page.goto(BULK);
    await expect(page.getByRole('button', { name: 'Ask for a quote' })).toBeDisabled();
    await expect(page.locator('#request form')).toHaveAttribute('method', 'post');
    await expect(page.locator('#request input, #request textarea')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Not loading? Send it on WhatsApp' })).toBeVisible();
    expect(await page.content()).not.toMatch(/data-pieces="[^"]*price/);
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('there is the WhatsApp way and no dead form', async ({ page }) => {
      await page.goto(BULK);
      await expect(page.getByRole('link', { name: 'Ask for a quote on WhatsApp' })).toBeVisible();
      await expect(page.locator('#request form')).toBeHidden();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Gifts in bulk');
    });
  });
}
