// L4-1: one request, no photo twice, and nothing said that is not true, whatever happens on the way.
import { test, expect } from '@playwright/test';
import { EMAIL, OTHER_PHONE, PHONE, URL, WORDS, creates, fill, id, no, pick, picked, picture, pretend, uploads } from './help.mjs';

const COLOURS = ['#aa3311', '#11aa33', '#3311aa'];
const photos = (n) => Promise.all(COLOURS.slice(0, n).map((c, i) => picture(`IMG_${i}.jpg`, c)));
const isUpload = (m) => m.action === 'request.uploadPhoto';
const store = (page) => page.evaluate(() => ({ session: { ...sessionStorage }, local: { ...localStorage } }));
const kept = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('tk_request_v1')));

async function ready(page, n = 0, more = {}) {
  await page.goto(URL);
  await fill(page, more);
  if (n) {
    await pick(page, ...(await photos(n)));
    await picked(page, n);
  }
}
const send = (page) => id(page, 'send').click();
/** Every request once, every photo once, and nothing the contract would refuse. */
function clean(server, requests, received) {
  expect(server.requests).toHaveLength(requests);
  expect(server.requests.at(-1).photos.filter(Boolean)).toHaveLength(received);
  expect(server.problems).toEqual([]);
  expect(server.outside).toEqual([]);
}

test('words first, then each photo with its own token; then nothing is left on the phone', async ({ page, context }) => {
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  const server = await pretend(context, () => 400);
  await ready(page, 3, { quantity: '2', occasion: 'Sample occasion', budget: 'Sample budget', email: EMAIL, neededBy: '2030-02-01' });
  await send(page);
  const text = id(page, 'sending-text');
  await expect(text).toBeFocused();
  await expect(text).toBeInViewport();
  await expect(text).toHaveText(/^Sending your words\./);
  await expect(text).toHaveText('Your words are saved. Sending photo 2 of 3. Keep this page open.');
  await expect(id(page, 'photo').nth(0)).toHaveAttribute('data-state', 'sent');
  await expect(id(page, 'photo').nth(2)).toHaveAttribute('data-state', 'waiting');
  const middle = JSON.stringify(await store(page));
  for (const s of [WORDS, PHONE, 'Sample Customer', 'base64', 'data:image']) expect(middle).not.toContain(s);

  await expect(page.getByRole('heading', { name: 'Request sent' })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Request sent' })).toBeInViewport();
  await expect(id(page, 'request-sent')).toContainText('3 photos received.');
  await expect(id(page, 'request-number')).toHaveText(server.requests[0].requestId);
  expect(creates(server)).toHaveLength(1);
  expect(creates(server)[0].payload).toEqual({
    type: 'custom', description: WORDS, quantity: 2, occasion: 'Sample occasion', neededBy: '2030-02-01', budget: 'Sample budget',
    contact: { name: 'Sample Customer', phone: PHONE, email: EMAIL }, photoCount: 3,
  });
  expect(uploads(server).map((m) => [m.payload.index, m.payload.uploadToken])).toEqual(server.requests[0].tokens.map((t, i) => [i, t]));
  clean(server, 1, 3);
  const { session, local } = await store(page);
  expect(session.tk_request_v1).toBeUndefined();
  expect(Object.keys(local)).toEqual([]);
  expect(page.url()).toMatch(/\/custom-order\/$/);
  expect(errors).toEqual([]); // also: nothing the security policy refused (R-53)
});

test('without photos it goes straight to the end, and says nothing about photos', async ({ page, context }) => {
  const server = await pretend(context);
  await ready(page);
  await send(page);
  await expect(id(page, 'request-sent')).toBeVisible();
  await expect(id(page, 'request-sent')).not.toContainText(/photo/i);
  await expect(id(page, 'request-sent')).toContainText('This is not an order yet. We reply on WhatsApp with whether we can make it, and the price.');
  clean(server, 1, 0);
});

test('wrong fields: the list takes the focus, each link goes to its field, and it goes with the last mistake', async ({ page, context }) => {
  const server = await pretend(context);
  await ready(page, 0, { description: '', phone: '12345', quantity: '2 pieces' });
  await send(page);
  const list = page.locator('#rq-problem');
  await expect(list).toBeFocused();
  await expect(list).toContainText('Check 3 details');
  await expect(id(page, 'field-description')).toHaveAccessibleDescription(/Tell us what you would like made\./);
  await expect(id(page, 'field-phone')).toHaveAttribute('aria-invalid', 'true');
  await list.getByRole('link', { name: 'Phone (WhatsApp)' }).click();
  await expect(id(page, 'field-phone')).toBeFocused();
  await expect(page.locator('label[for="rq-phone"]')).toBeInViewport();
  await id(page, 'field-phone').fill(PHONE);
  await expect(list).toContainText('Check 2 details');
  await id(page, 'field-quantity').fill('2');
  await expect(list).toContainText('Check 1 detail');
  await id(page, 'field-description').fill(WORDS);
  await expect(list).toHaveCount(0);
  expect(server.sent).toHaveLength(0);
});

test('a press on Send that leaves a wrong field is not lost, however slow it is', async ({ page, context }) => {
  await pretend(context);
  await ready(page, 0, { email: 'x' });
  await id(page, 'send').scrollIntoViewIfNeeded();
  await id(page, 'field-email').focus();
  const box = await id(page, 'send').boundingBox();
  await page.mouse.move(box.x + 60, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(400);
  await page.mouse.up();
  await expect(page.locator('#rq-problem')).toContainText('Email');
});

test('a day that is over, or typed halfway, is not left out in silence', async ({ page, context, browserName }) => {
  const server = await pretend(context);
  await ready(page, 0, { neededBy: '2020-01-01' });
  await send(page);
  await expect(id(page, 'field-neededBy')).toHaveAccessibleDescription(/Choose a day from today on/);
  if (browserName === 'chromium') {
    await id(page, 'field-neededBy').fill('');
    await id(page, 'field-neededBy').focus();
    await page.keyboard.type('1');
    await send(page);
    await expect(id(page, 'field-neededBy')).toHaveAccessibleDescription(/Choose a day from today on/);
  }
  expect(server.sent).toHaveLength(0);
});

test('the counter shows near the limit only', async ({ page, context }) => {
  await pretend(context);
  await ready(page, 0, { description: 'x'.repeat(799) });
  await expect(page.locator('.rq-count')).toHaveCount(0);
  await id(page, 'field-description').fill('x'.repeat(1000));
  await expect(page.locator('.rq-count')).toHaveText('You have reached the limit.1000 / 1000');
});

for (const [name, what] of [['nothing arrived', 'offline'], ['the request was saved and the answer got lost', 'lost']])
  test(`no answer, ${name}: Retry sends the same message, and there is one request`, async ({ page, context }) => {
    test.setTimeout(60_000);
    const server = await pretend(context, (m) => (isUpload(m) ? undefined : what));
    await ready(page, 2);
    await send(page);
    const failed = id(page, 'request-failed');
    await expect(failed).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#rq-problem')).toBeFocused();
    await expect(failed).toContainText('We do not know if your request arrived');
    await expect(page.locator('#request')).not.toContainText(/saved/i);
    const link = decodeURIComponent(await id(page, 'whatsapp-request').getAttribute('href'));
    const { key } = creates(server)[0];
    expect(link).toContain(WORDS);
    expect(link).toContain(`Reference: ${key.slice(0, 6)}`);
    for (const s of [key, PHONE]) expect(link).not.toContain(s);

    server.plan = () => 300;
    await id(page, 'retry').click();
    await expect(id(page, 'sending-text')).toBeFocused();
    await expect(id(page, 'sending-text')).toBeInViewport();
    await expect(id(page, 'request-sent')).toContainText('2 photos received.');
    expect(new Set(creates(server).map((m) => JSON.stringify([m.key, m.payload]))).size).toBe(1);
    clean(server, 1, 2);
  });

test('a fault on our side: we do not know, with Retry; one that will not pass: only WhatsApp', async ({ page, context }) => {
  const server = await pretend(context, () => no('SERVER'));
  await ready(page);
  await send(page);
  await expect(id(page, 'request-failed')).toContainText('We do not know if your request arrived');
  server.plan = () => no('SERVER', { retryable: false });
  await page.waitForTimeout(550); // two clicks at one place within half a second count as one
  await id(page, 'retry').click();
  await expect(id(page, 'request-failed')).toHaveAttribute('data-why', 'refused');
  await expect(id(page, 'retry')).toHaveCount(0);
  await expect(id(page, 'whatsapp-request')).toBeVisible();
});

test('a fault after a try without an answer: it still does not say that nothing was sent', async ({ page, context }) => {
  test.setTimeout(60_000);
  const server = await pretend(context, () => 'lost');
  await ready(page);
  await send(page);
  await expect(id(page, 'request-failed')).toBeVisible({ timeout: 20_000 });
  server.plan = () => no('SERVER');
  await id(page, 'retry').click();
  await expect(id(page, 'request-failed')).toHaveAttribute('data-why', 'unknown');
  clean(server, 1, 0);
});

test('too many for today: state 10, the words stay, and "Try again" works later', async ({ page, context }) => {
  const server = await pretend(context, () => no('RATE_LIMITED'));
  await ready(page, 1);
  await send(page);
  await expect(id(page, 'request-failed')).toContainText('We cannot take this on the site just now');
  await expect(id(page, 'request-failed')).toContainText('What you typed and your 1 photo are still here.');
  await expect(id(page, 'retry')).toHaveText('Try again');
  await id(page, 'change').click();
  await expect(id(page, 'field-description')).toHaveValue(WORDS);
  await expect(id(page, 'photo')).toHaveCount(1);
  server.plan = () => undefined;
  await send(page);
  await expect(id(page, 'request-sent')).toBeVisible();
  clean(server, 1, 1);
});

test('one photo fails: the request is saved, the photo goes again alone, and none arrives twice', async ({ page, context }) => {
  test.setTimeout(60_000);
  const server = await pretend(context, (m) => (isUpload(m) && m.payload.index === 1 ? 'lost' : undefined));
  await ready(page, 3);
  await send(page);
  const screen = id(page, 'request-photos');
  await expect(screen).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#rq-problem')).toBeFocused();
  await expect(page.locator('#rq-problem')).toHaveText('!Your request is savedWe have no confirmation for 1 photo. You do not need to fill the form again.');
  await expect(id(page, 'photo').nth(0)).toHaveAttribute('data-state', 'sent');
  await expect(id(page, 'photo').nth(2)).toHaveAttribute('data-state', 'sent');
  const link = decodeURIComponent(await id(page, 'whatsapp-photos').getAttribute('href'));
  expect(link).toContain(server.requests[0].requestId);
  for (const t of server.requests[0].tokens) expect(link).not.toContain(t);

  const before = uploads(server).length;
  server.plan = () => 500;
  await page.getByRole('button', { name: 'Retry photo 2' }).click();
  await expect(id(page, 'sending-text')).toBeFocused();
  await expect(id(page, 'sending-text')).toHaveText('Your words are saved. Sending photo 2 of 3 again. Keep this page open.');
  await expect(id(page, 'request-sent')).toContainText('3 photos received.');
  expect(uploads(server).slice(before).map((m) => m.payload.index)).toEqual([1]);
  expect(creates(server)).toHaveLength(1);
  clean(server, 1, 3);
});

test('"Finish without this photo" ends it, and does not claim that all arrived', async ({ page, context }) => {
  test.setTimeout(60_000);
  await pretend(context, (m) => (isUpload(m) && m.payload.index === 0 ? 'offline' : undefined));
  await ready(page, 2);
  await send(page);
  await id(page, 'finish').click({ timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Request sent' })).toBeFocused();
  await expect(id(page, 'request-sent')).toContainText('1 photo received.');
  await expect(id(page, 'missing')).toHaveText('We have no confirmation for 1 photo. You can send it on WhatsApp.');
  expect(await kept(page)).toBeNull();
});

test('after an hour a photo can only go to WhatsApp, also when the page just stands open', async ({ page, context }) => {
  test.setTimeout(60_000);
  await page.clock.install();
  const server = await pretend(context, (m) => (isUpload(m) ? no('SERVER') : undefined));
  await ready(page, 1);
  await send(page);
  await expect(id(page, 'retry-photo')).toBeVisible();
  await page.clock.fastForward('59:00');
  await expect(id(page, 'retry-photo')).toBeVisible();
  await page.clock.fastForward('01:10');
  await expect(id(page, 'request-photos')).toContainText('That hour is over');
  await expect(id(page, 'retry-photo')).toHaveCount(0);
  await expect(id(page, 'whatsapp-photos')).toBeVisible();
  expect(uploads(server)).toHaveLength(2); // the second one by itself, after 5 seconds
});

test('a photo that the server does not take has no Retry; the day limit stops the others too', async ({ page, context }) => {
  const server = await pretend(context, (m) => (!isUpload(m) ? undefined : m.payload.index === 0 ? no('NOT_FOUND') : no('RATE_LIMITED')));
  await ready(page, 3);
  await send(page);
  await expect(id(page, 'request-photos')).toContainText('3 photos did not go through.');
  await expect(id(page, 'photo').nth(0)).toContainText('This photo cannot be sent here. Send it on WhatsApp.');
  await expect(id(page, 'retry-photo')).toHaveText(['Retry photo 2', 'Retry photo 3']);
  expect(uploads(server).map((m) => m.payload.index)).toEqual([0, 1]);
});

test('fewer tokens than photos: a photo without its own token is not sent (R-38)', async ({ page, context }) => {
  const server = await pretend(context);
  server.plan = (m) => (isUpload(m) ? { ok: true, data: { ok: true } } : { ok: true, data: { requestId: 'RQ-000000-FAKA', uploadTokens: ['FAKE-photo-token-00001'] } });
  await ready(page, 2);
  await send(page);
  await expect(id(page, 'request-photos')).toContainText('1 photo did not go through.');
  await expect(id(page, 'retry-photo')).toHaveCount(0);
  expect(uploads(server).map((m) => m.payload.uploadToken)).toEqual(['FAKE-photo-token-00001']);
});

test('a double tap sends once', async ({ page, context }) => {
  const server = await pretend(context, () => 300);
  await ready(page, 1);
  await id(page, 'send').evaluate((b) => { b.click(); b.click(); });
  await expect(id(page, 'request-sent')).toBeVisible();
  expect(creates(server)).toHaveLength(1);
  expect(uploads(server)).toHaveLength(1);
});

for (const [name, leave] of [
  ['reload', (page) => page.reload()],
  ['another page and Back', async (page) => { await page.goto('/about/'); await page.goBack(); }],
])
  test(`${name} while the words are on their way: it says what it does not know, and Retry makes no second request`, async ({ page, context }) => {
    const server = await pretend(context, () => 1500);
    await ready(page, 2);
    await send(page);
    await expect.poll(() => creates(server).length).toBe(1);
    await leave(page);
    const failed = id(page, 'request-failed');
    // Back can bring the living page back; then it goes on by itself.
    await expect(failed.or(id(page, 'request-sent')).first()).toBeVisible({ timeout: 20_000 });
    if (await failed.isVisible()) {
      await expect(failed).toContainText('We do not know if your request arrived');
      await expect(failed).toContainText('The page was loaded again, so your 2 photos are not here any more.');
      await expect(id(page, 'sent-words')).toHaveText(WORDS);
      await id(page, 'retry').click();
      await expect(page.locator('#rq-problem')).toContainText('We do not know if your 2 photos arrived.', { timeout: 20_000 });
      await id(page, 'finish').click();
      await expect(id(page, 'request-sent')).toBeVisible();
    } else expect(name).not.toBe('reload');
    expect(server.requests).toHaveLength(1);
    expect(server.problems).toEqual([]);
  });

test('reload between two photos: "saved" is true, the count is right, and nothing is sent again', async ({ page, context }) => {
  const server = await pretend(context, (m) => (isUpload(m) && m.payload.index === 1 ? 5000 : undefined));
  await ready(page, 3);
  await send(page);
  await expect(id(page, 'sending-text')).toContainText('Sending photo 2 of 3');
  await page.reload();
  await expect(page.locator('#rq-problem')).toBeFocused();
  await expect(page.locator('#rq-problem')).toContainText('Your request is saved');
  await expect(page.locator('#rq-problem')).toContainText('We know that 1 of 3 photos arrived. The page was loaded again, so the others are not here any more. Send them on WhatsApp.');
  await expect(id(page, 'request-number')).toHaveText(server.requests[0].requestId);
  await id(page, 'finish').click();
  await expect(id(page, 'request-sent')).toContainText('1 photo received.');
  expect(creates(server)).toHaveLength(1);
  await page.reload();
  await expect(id(page, 'request-form')).toBeVisible();
  await expect(id(page, 'field-description')).toHaveValue('');
});

test('a copied tab: the same message is the same request; other words are never shown as this request', async ({ page, context }) => {
  test.setTimeout(60_000);
  const server = await pretend(context, () => 'lost');
  await ready(page);
  await send(page);
  await expect(id(page, 'request-failed')).toBeVisible({ timeout: 20_000 });
  const session = (await store(page)).session;
  const copyTab = async () => {
    const tab = await context.newPage();
    await tab.goto('/robots.txt');
    await tab.evaluate((s) => Object.entries(s).forEach(([k, v]) => sessionStorage.setItem(k, v)), session);
    await tab.goto(URL);
    await expect(id(tab, 'request-failed')).toBeVisible();
    return tab;
  };
  const same = await copyTab();
  const other = await copyTab();
  server.plan = () => undefined;
  await id(same, 'retry').click();
  await expect(id(same, 'request-number')).toHaveText(server.requests[0].requestId);
  await id(page, 'retry').click();
  await expect(id(page, 'request-number')).toHaveText(server.requests[0].requestId);
  clean(server, 1, 0);

  await id(other, 'change').click();
  await fill(other, { description: 'Other sample words.', phone: OTHER_PHONE });
  await send(other);
  await expect(id(other, 'request-failed')).toHaveAttribute('data-why', 'known');
  await expect(other.locator('#request')).not.toContainText(server.requests[0].requestId);
  await expect(id(other, 'retry')).toHaveCount(0);
  await id(other, 'new-request').click();
  await expect(id(other, 'request-number')).toHaveText(server.requests[1].requestId);
  expect(server.requests.map((r) => r.payload.description)).toEqual([WORDS, 'Other sample words.']);
});

test('two tabs of one person do not touch each other', async ({ page, context }) => {
  const server = await pretend(context, () => 800);
  await ready(page, 0, { description: 'Sample words one.' });
  const two = await context.newPage();
  await ready(two, 0, { description: 'Sample words two.' });
  await Promise.all([send(page), send(two)]);
  for (const [tab, words] of [[page, 'Sample words one.'], [two, 'Sample words two.']]) {
    await expect(id(tab, 'request-sent')).toBeVisible();
    await expect(id(tab, 'request-number')).toHaveText(server.requests.find((r) => r.payload.description === words).requestId);
  }
  expect(new Set(creates(server).map((m) => m.key)).size).toBe(2);
});

test('the server refuses one field: its message stands there, and the next try has the same key', async ({ page, context }) => {
  const server = await pretend(context, () => no('INVALID_FIELD', { field: 'contact.phone' }));
  await ready(page, 1);
  await send(page);
  await expect(page.locator('#rq-problem')).toBeFocused();
  await expect(id(page, 'field-phone')).toHaveAttribute('aria-invalid', 'true');
  await expect(id(page, 'photo')).toHaveCount(1);
  expect(await kept(page)).toBeNull();
  await id(page, 'field-phone').fill(OTHER_PHONE);
  await expect(page.locator('#rq-problem')).toHaveCount(0);
  server.plan = () => undefined;
  await page.waitForTimeout(550); // two clicks at one place within half a second count as one
  await send(page);
  await expect(id(page, 'request-sent')).toBeVisible();
  expect(new Set(creates(server).map((m) => m.key)).size).toBe(1);
  clean(server, 1, 1);
});

test('the hidden field: a robot gets no "saved", and a person has a way on', async ({ page, context }) => {
  const server = await pretend(context);
  await ready(page);
  await page.locator('input[name="website"]').evaluate((i) => { i.value = 'x'; });
  await send(page);
  await expect(id(page, 'request-failed')).toHaveAttribute('data-why', 'refused');
  await expect(page.locator('#request')).not.toContainText(/saved|sent/i);
  await expect(id(page, 'whatsapp-request')).toBeVisible();
  await id(page, 'change').click();
  await send(page);
  await expect(id(page, 'request-sent')).toBeVisible();
  clean(server, 1, 0);
});

test('"Clear this page" after WhatsApp takes the words from this phone', async ({ page, context }) => {
  await pretend(context, () => no('RATE_LIMITED'));
  await ready(page);
  await send(page);
  const popup = context.waitForEvent('page');
  await id(page, 'whatsapp-request').click();
  await (await popup).close();
  await id(page, 'clear').click();
  await expect(id(page, 'field-description')).toHaveValue('');
  expect(await kept(page)).toBeNull();
});

test('"Send it on WhatsApp instead" carries what was typed, but no phone or email', async ({ page, context }) => {
  await pretend(context);
  await ready(page, 1, { email: EMAIL, quantity: '3' });
  const text = decodeURIComponent(await id(page, 'whatsapp-instead').getAttribute('href'));
  for (const s of [WORDS, 'Pieces: 3', 'Sample Customer', 'photos here']) expect(text).toContain(s);
  for (const s of [PHONE, EMAIL, 'confirmation']) expect(text).not.toContain(s);
});

test('Enter goes to the next field and sends nothing', async ({ page, context }) => {
  const server = await pretend(context);
  await ready(page);
  await id(page, 'field-name').press('Enter');
  await expect(id(page, 'field-phone')).toBeFocused();
  await id(page, 'field-email').press('Enter');
  await expect(id(page, 'request-form')).toBeVisible();
  expect(server.sent).toHaveLength(0);
});

test('the script is blocked: no way to put a name or phone into the address (R-25)', async ({ page, context }) => {
  await pretend(context);
  await page.route('**/_astro/*.js', (r) => r.abort());
  await page.goto(URL);
  await expect(page.getByRole('button', { name: 'Send request' })).toBeDisabled();
  await expect(page.locator('#request form')).toHaveAttribute('method', 'post');
  await expect(page.locator('#request input, #request textarea')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Not loading? Send it on WhatsApp' })).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('there is the WhatsApp way and no dead form', async ({ page }) => {
    await page.goto(URL);
    await expect(page.getByRole('link', { name: 'Send my idea on WhatsApp' })).toBeVisible();
    await expect(page.locator('#request form')).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tell us what you have in mind');
  });
});

test('the way in: the links lead here, and the page asks for no money', async ({ page, context }) => {
  await pretend(context);
  for (const from of ['/', '/about/', '/contact/', '/404.html']) {
    await page.goto(from);
    await expect(page.locator(`main a[href="${URL}"]`).first()).toBeVisible();
  }
  await page.locator('footer').getByRole('link', { name: 'Custom orders' }).click();
  await expect(id(page, 'request-form')).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/₹|UPI/);
});
