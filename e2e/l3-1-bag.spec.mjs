// L3-1 part B: the bag, the offers, the form, the page without script, and the mode 'whatsapp'.
import { test, expect } from '@playwright/test';
import { FAKE, SITE_URL, WHATSAPP_URL } from '../playwright.config.mjs';
import { WHO, answer, closeNetwork, festival, fill, india, openBag, openPieces, putBag, saved, storage, useFixture } from './bag-shop.mjs';

const id = (page, name) => page.getByTestId(name);
const textOf = (href) => new URL(href).searchParams.get('text');
const one = (slug, qty = 1) => [{ slug, qty }];

test.beforeEach(async ({ page }) => void (await closeNetwork(page)));

test('quantity: plus, minus, typed, empty, words, and Enter', async ({ page }) => {
  await openBag(page, one('full-200'));
  const qty = id(page, 'line-qty');
  await expect(page.getByLabel('One less')).toBeDisabled();
  await page.getByLabel('One more').click();
  await expect(qty).toHaveValue('2');
  await expect(id(page, 'line-price')).toHaveText('₹400');
  await qty.fill('');
  await qty.blur();
  await expect(qty).toHaveValue('2');
  await qty.fill('many');
  await qty.blur();
  await expect(qty).toHaveValue('2');
  await qty.fill('3');
  await qty.press('Enter');
  await expect(id(page, 'line-price')).toHaveText('₹600');
  await expect(id(page, 'checkout')).toBeVisible(); // Enter placed nothing
  await qty.fill('0');
  await qty.blur();
  await expect(id(page, 'bag-empty')).toBeVisible();
});

test('a sold-out piece and an unknown one: not in the total, no order, one tap to remove', async ({ page }) => {
  await openBag(page, [...one('full-500'), ...one('sold'), ...one('from-last-year')]);
  await expect(id(page, 'sum-pieces')).toHaveText('₹500');
  await expect(id(page, 'place-order')).toBeDisabled();
  await expect(id(page, 'fix-bag')).toBeVisible();
  for (let i = 0; i < 2; i++) await id(page, 'bag-line').nth(1).getByTestId('line-remove').click();
  await expect(id(page, 'place-order')).toBeEnabled();
});

test('only sold-out pieces: no total, no order', async ({ page }) => {
  await openBag(page, one('sold'));
  await expect(id(page, 'summary')).toHaveCount(0);
  await expect(id(page, 'place-order')).toBeDisabled();
});

test('two left: two can be ordered, three cannot', async ({ page }) => {
  await openBag(page, one('two-left', 2));
  await expect(page.getByLabel('One more')).toBeDisabled();
  await expect(id(page, 'place-order')).toBeEnabled();
  await id(page, 'line-qty').fill('3');
  await id(page, 'line-qty').blur();
  await expect(id(page, 'bag-line')).toContainText('only 2');
  await expect(id(page, 'place-order')).toBeDisabled();
});

test('the festival warning: only when an order may miss it, and it changes no total and no button', async ({ page }) => {
  let festivals = [festival()];
  await openBag(page, one('full-500'), (shop) => ({ ...shop, festivals, parcelDays: 9 }));
  await expect(id(page, 'bag-notice')).toContainText('This may not arrive before Sample festival');
  await expect(id(page, 'sum-total')).toHaveText('₹489'); // 400 + 89
  await expect(id(page, 'place-order')).toBeEnabled();
  for (const [own, shown] of [
    [{ cutoffISO: india(5) }, 0], // in time: 9 days on the way, 20 to go
    [{ cutoffISO: india(5), endISO: india(8) }, 1],
    [{ startISO: india(1), cutoffISO: india(5) }, 0], // not started
    [{ endISO: india(-0.5) }, 0], // over
  ]) {
    festivals = [festival(own)];
    await page.reload();
    await expect(id(page, 'place-order')).toBeEnabled();
    await expect(id(page, 'bag-notice'), JSON.stringify(own)).toHaveCount(shown);
  }
});

test('choices are shown; missing ones lead to the page of the piece', async ({ page }) => {
  await openBag(page, [{ slug: 'own', qty: 1, personalisation: { initials: 'AB', colour: 'Red' } }, { slug: 'own', qty: 1 }]);
  await expect(id(page, 'bag-line').first()).toContainText('Initials: AB');
  await expect(id(page, 'bag-line').nth(1).getByRole('link')).toHaveAttribute('href', '/products/own/');
  await expect(id(page, 'place-order')).toBeDisabled();
});

test('free delivery: exactly the amount named is enough, one rupee less is not', async ({ page }) => {
  // 500 less 20% is 400. The page names 249: 749 less 20% is 599.2, rounded up 600; 748 gives 599, so it is 248.
  const extra = (price) => (shop) => ({ ...shop, products: [...shop.products, { ...shop.products[0], slug: 'extra', name: 'Extra', price }] });
  await openBag(page, one('full-500'), extra(248));
  await expect(id(page, 'free-delivery')).toContainText('Add ₹248 more for free delivery');
  await page.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-500","qty":1},{"slug":"extra","qty":1}]'));
  await page.reload();
  await expect(id(page, 'free-delivery')).toContainText("You've got free delivery");
  await expect(id(page, 'sum-delivery')).toHaveText('Free');
  await expect(id(page, 'sum-total')).toHaveText('₹599');
  await page.unroute('**/cart/');
  await useFixture(page, extra(247));
  await page.reload();
  await expect(id(page, 'sum-delivery')).toHaveText('₹89');
});

test('offer codes: every answer, and Enter never places an order', async ({ page }) => {
  const sent = await answer(page, saved());
  await openBag(page, one('full-500'));
  await fill(page);
  for (const [code, says, total] of [
    ['sample30', 'You save ₹150', '₹439'], // 350 + 89
    ['SAMPLE5', 'Your current offer is better, so we kept it.', '₹489'],
    ['SAMPLESHIP', 'Your current offer is better', '₹489'], // 400 + 89 against 500 + 0
    ['SAMPLEBIG', 'This code needs ₹5,000 of pieces. Add ₹4,500 more.', '₹489'],
    ['SAMPLEOLD', 'This code has ended.', '₹489'],
    ['NOTHERE', "We don't know that code", '₹489'],
    ['x!', 'Please check the code', '₹489'],
  ]) {
    await id(page, 'code').fill(code);
    await id(page, 'code').press('Enter');
    await expect(id(page, 'code-said'), code).toContainText(says);
    await expect(id(page, 'sum-total'), code).toHaveText(total);
  }
  expect(sent).toHaveLength(0);
  // Typed but not applied: she must not think that it counts.
  await id(page, 'code').fill('SAMPLE30');
  await page.waitForTimeout(800); // a press right after a change does not count (S3)
  await id(page, 'place-order').click();
  await expect(id(page, 'code-said')).toContainText('Press Apply');
  expect(sent).toHaveLength(0);
  await id(page, 'code-apply').click();
  await page.waitForTimeout(800); // a press right after a change does not count (S3)
  await id(page, 'place-order').click();
  await expect(id(page, 'order-total')).toHaveText('₹439');
  expect(sent[0].payload.offerCode).toBe('sample30'.toUpperCase());
});

test('the offer says that it counts full-price pieces, and sale pieces get nothing off', async ({ page }) => {
  await openBag(page, [...one('full-500'), ...one('sale-200')]);
  await expect(page.getByText('20% off full-price pieces, on orders of ₹500 or more. You save ₹100.')).toBeVisible();
  await expect(id(page, 'sum-pieces')).toHaveText('₹680');
  await expect(id(page, 'sum-offer')).toHaveText('−₹100'); // 500 only
});

test('ten pieces: a suggestion that can be ignored; more than 25 or a large piece: a quote', async ({ page }) => {
  await openBag(page, one('full-200', 9));
  await expect(id(page, 'bulk')).toHaveCount(0);
  await page.getByLabel('One more').click();
  await expect(id(page, 'bulk')).toBeVisible();
  await expect(id(page, 'place-order')).toBeEnabled();
  await id(page, 'line-qty').fill('26');
  await id(page, 'line-qty').blur();
  await expect(id(page, 'quote-only')).toBeVisible();
  await expect(page.getByText(/free delivery/)).toHaveCount(0);
  expect(textOf(await id(page, 'quote-link').getAttribute('href'))).toContain('26 x Sample piece B');
  await id(page, 'line-qty').fill('25');
  await id(page, 'line-qty').blur();
  await expect(id(page, 'place-order')).toBeEnabled();
  await page.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"big","qty":1}]'));
  await page.reload();
  await expect(id(page, 'quote-only')).toBeVisible();
});

test('an empty form: the summary gets the focus, names each field and leads there', async ({ page }) => {
  await openBag(page, one('full-500'));
  await id(page, 'place-order').click();
  const alert = page.getByRole('alert');
  await expect(alert).toBeFocused();
  await expect(alert).toContainText('Check 4 details');
  await alert.getByRole('link', { name: 'Phone (WhatsApp)' }).click();
  await expect(page.locator('#co-phone')).toBeFocused();
  await expect(page.locator('#co-phone')).toHaveAttribute('aria-invalid', 'true');
  await page.keyboard.type('9000000001');
  await expect(page.locator('#co-phone-err')).toHaveCount(0);
});

test('Enter goes to the next field and never places the order', async ({ page }) => {
  const sent = await answer(page, saved());
  await openBag(page, one('full-500'));
  await fill(page);
  await page.locator('#co-name').press('Enter');
  await expect(page.locator('#co-phone')).toBeFocused();
  await page.locator('#co-pincode').press('Enter');
  await expect(page.locator('#co-city')).toBeFocused();
  await page.locator('#co-state').press('Enter');
  await expect(page.locator('#co-note')).toBeFocused();
  expect(sent).toHaveLength(0);
});

test('a pincode, another one that is not found, and the first again: city and state fill in again', async ({ page }) => {
  await closeNetwork(page);
  await page.route('https://api.postalpincode.in/pincode/411039', (route) => route.fulfill({ json: [{ Status: 'Error', PostOffice: null }] }));
  await openBag(page, [{ slug: 'full-500', qty: 1 }]);
  const [pin, city, hint] = [id(page, 'field-pincode'), id(page, 'field-city'), page.locator('#co-pincode-hint')];
  await pin.fill('411038');
  await expect(city).toHaveValue('Sample City');
  await pin.fill('411039');
  await expect(hint).toContainText("couldn't look this up");
  await expect(city).toHaveValue('');
  await pin.fill('411038');
  await expect(city).toHaveValue('Sample City');
  await expect(id(page, 'field-state')).toHaveValue('Sample State');
  await expect(hint).toHaveText('City and state fill in from this.');
});

test('a gift from abroad: whose details to give, and a way for a number that is not Indian', async ({ page }) => {
  await closeNetwork(page);
  await openBag(page, [{ slug: 'full-500', qty: 1 }]);
  await expect(id(page, 'checkout')).toContainText('Sending a gift? Give the name and address of the person who gets it, and a mobile number in India.');
  await expect(id(page, 'no-indian-number')).toHaveCount(0);
  await id(page, 'field-phone').fill('+1 212 000 0000');
  await id(page, 'field-phone').blur();
  await expect(id(page, 'no-indian-number')).toContainText('No Indian number?');
  const link = id(page, 'no-indian-number').getByRole('link', { name: 'Message us on WhatsApp.' });
  await expect(link).toHaveAttribute('href', /^https:\/\/wa\.me\/\d+\?text=/);
  expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
});

test('the pincode: down or unknown never blocks, and typed text is never replaced', async ({ page, browser }) => {
  await page.unrouteAll();
  await closeNetwork(page, 'down');
  const sent = await answer(page, saved());
  await openBag(page, one('full-500'));
  await fill(page);
  await expect(page.locator('#co-pincode-hint')).toContainText("couldn't look this up");
  await id(page, 'field-city').fill('Typed Town');
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0].payload.customer).toMatchObject({ pincode: WHO.pincode, city: 'Typed Town' });

  const next = await (await browser.newContext()).newPage();
  await closeNetwork(next);
  await useFixture(next);
  await putBag(next, one('full-500'));
  await next.goto(`${SITE_URL}/cart/`);
  await id(next, 'field-city').fill('Typed Town');
  await id(next, 'field-pincode').fill('411038');
  await expect(id(next, 'field-state')).toHaveValue('Sample State');
  await expect(id(next, 'field-city')).toHaveValue('Typed Town');
  await next.context().close();
});

test('the gift message stops at 500 and says so', async ({ page }) => {
  await openBag(page, one('full-500'));
  await id(page, 'field-giftMessage').fill('a'.repeat(499));
  await expect(page.getByText('499 / 500')).toBeVisible();
  await id(page, 'field-giftMessage').press('End');
  await page.locator('#co-giftMessage').pressSequentially('bc');
  await expect(page.getByText('500 / 500').first()).toBeVisible();
  await expect(page.getByText('You have reached the limit.')).toBeVisible();
});

test('storage that is refused or holds rubbish: the page still works', async ({ page }) => {
  await answer(page, saved());
  await useFixture(page);
  await page.addInitScript(() => {
    localStorage.setItem('tk_cart_v2', '[{"slug":"full-500","qty":1}, 5, null, {"slug":7}]');
    localStorage.setItem('tk_last_order_v2', '{"ref":');
    sessionStorage.setItem('tk_checkout_v2', '[]');
    Storage.prototype.setItem = () => { throw new Error('full'); };
  });
  await page.goto('/cart/');
  await fill(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
});

test.describe('without JavaScript (R-25)', () => {
  test.use({ javaScriptEnabled: false });
  test('WhatsApp, no button to send, no field', async ({ page }) => {
    await page.goto('/cart/');
    await expect(page.getByRole('heading', { name: 'Your cart needs JavaScript' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Order on WhatsApp' })).toBeVisible();
    await expect(page.locator('button:visible, input:visible, textarea:visible')).toHaveCount(0);
  });
});

test('a script that does not load: the button stays disabled, and WhatsApp is there (R-25)', async ({ page }) => {
  await page.route('**/_astro/*.js', (r) => r.abort());
  await page.goto('/cart/');
  const form = id(page, 'loading');
  await expect(form).toHaveAttribute('method', 'post');
  await expect(form.getByRole('button')).toBeDisabled();
  await expect(form.getByRole('link', { name: /WhatsApp/ })).toBeVisible();
  await expect(form.locator('input, textarea')).toHaveCount(0);
});

test('the form is method="post", and nothing personal is in an address (R-24, R-25)', async ({ page }) => {
  const urls = [];
  page.on('request', (r) => urls.push(r.url() + (r.headers().referer ?? '')));
  await answer(page, saved());
  await openBag(page, one('full-500'));
  await expect(id(page, 'checkout')).toHaveAttribute('method', 'post');
  await fill(page);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  for (const v of [WHO.phone, 'Sample%20Customer', 'Sample+Customer', 'FAKE-claim']) expect(urls.join(' ')).not.toContain(v);
  // The pincode goes to its service and nowhere else.
  expect(urls.filter((u) => u.includes(WHO.pincode)).every((u) => u.startsWith('https://api.postalpincode.in/'))).toBe(true);
});

test('/cart/ is not indexed, not in the sitemap, and has no analytics even with a token (R-24)', async ({ request }) => {
  const read = async (p) => (await request.get(WHATSAPP_URL + p)).text();
  const cart = await read('/cart/');
  expect(await read('/')).toContain('cloudflareinsights'); // this build has a token
  expect(cart).not.toContain('cloudflareinsights');
  expect(cart).toMatch(/name="robots" content="noindex"/);
  expect(cart).toMatch(/name="referrer" content="no-referrer"/);
  expect(await read('/sitemap-0.xml')).not.toContain('/cart/');
});

test('the policy of the shop lets the page run', async ({ page, request }) => {
  // The rules of dist/_headers, with this computer's test addresses added.
  const line = /Content-Security-Policy: (.*)/.exec(await (await request.get('/_headers')).text())[1];
  const csp = line.replace('connect-src', `connect-src ${FAKE}`).replace(/; upgrade-insecure-requests/, '');
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && /Content.Security.Policy/i.test(m.text()) && errors.push(m.text()));
  await page.route('**/cart/', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': csp } });
  });
  const { pieces } = await openPieces(request);
  await putBag(page, one(pieces[0].slug));
  await page.goto('/cart/');
  await expect(id(page, 'place-order')).toBeEnabled();
  expect(errors).toEqual([]);
});

test('product page: add, the number in the header, and the amounts of the new cart', async ({ page, request }) => {
  const { pieces, settings } = await openPieces(request);
  await page.goto(`/products/${pieces[0].slug}/`);
  await page.locator('#qty-inc').click();
  await page.locator('#add-btn').click();
  await expect(page.locator('#cart-count')).toHaveText('2');
  await expect(page.locator('#toast')).toContainText('added to cart');
  await expect(id(page, 'facts')).toContainText(`₹${settings.shipping.standard}`);
  expect(await page.evaluate(() => localStorage.getItem('tk_cart_v1'))).toBeNull();
  await page.goto('/cart/');
  await expect(id(page, 'line-qty')).toHaveValue('2');
  await page.goto('/shipping-returns/');
  await expect(page.locator('main')).toContainText(`Delivery and packing is ₹${settings.shipping.standard} for each order.`);
  await page.goto('/privacy/');
  await expect(page.locator('main')).toContainText('kept in this tab until your order is saved or you close the tab');
  await expect(page.locator('main')).not.toContainText('The order form is not saved');
});

test('a bag of version 1 is brought over', async ({ page, request }) => {
  const { pieces } = await openPieces(request);
  await page.addInitScript((slug) => localStorage.setItem('tk_cart_v1', JSON.stringify([{ slug, name: 'Old', price: 1, qty: 2 }])), pieces[0].slug);
  await page.goto('/cart/');
  await expect(id(page, 'line-qty')).toHaveValue('2');
});

test("mode 'whatsapp': the bag and totals, no form, the message is an order and nothing goes to the script (R-16)", async ({ page, context }) => {
  await context.route('https://wa.me/**', (r) => r.fulfill({ body: 'stub' }));
  const sent = await answer(page, saved());
  await useFixture(page);
  await putBag(page, [...one('full-500'), ...one('full-200')]);
  await page.goto(`${WHATSAPP_URL}/cart/`);
  await expect(page.getByText('Ordering on the site is paused')).toBeVisible();
  await expect(id(page, 'sum-total')).toHaveText('₹649');
  await expect(id(page, 'field-name')).toHaveCount(0);
  await expect(id(page, 'place-order')).toHaveCount(0);
  const message = textOf(await id(page, 'whatsapp-bag').getAttribute('href'));
  expect(message.startsWith('Hello, I would like to order these pieces.')).toBe(true);
  expect(message).toContain('1 x Sample piece A');
  expect(message).toContain('Total shown: ₹649');
  expect(message).not.toMatch(/tried|confirmation|Name:|Reference:/);
  await Promise.all([context.waitForEvent('page'), id(page, 'whatsapp-bag').click()]);
  await id(page, 'sent-on-whatsapp').click();
  await expect(id(page, 'bag-empty')).toBeVisible();
  expect(sent).toHaveLength(0);
  expect(await storage(page)).not.toContain('full-500');
});
