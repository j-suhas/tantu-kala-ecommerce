// L5-1: the right answer for the right question, nothing personal left behind, and a way out of every fault.
import { test, expect } from '@playwright/test';
import { COURIER, FAKE, NUMBER, OLD_REF, OTHER_PHONE, PHONE, REF, URL, example, fault, id, is, look, open, pretend, shipped, tap, textOf, traces, uncovered } from './help.mjs';

const TITLES = {
  Placed: 'Waiting for payment', 'Payment claimed': 'We are checking your payment', Paid: 'Payment received', 'In making': 'Being made',
  Shipped: 'Shipped', Delivered: 'Delivered', Cancelled: 'Cancelled', Expired: 'This order is closed',
};
const STEP = { Placed: 0, 'Payment claimed': 1, Paid: 1, 'In making': 2, Shipped: 3, Delivered: 4 };

for (const [status, title] of Object.entries(TITLES))
  test(`${status}: its words, its step, and a way to WhatsApp with the reference only`, async ({ page, context }) => {
    const server = await pretend(context, () => is(status));
    await open(page);
    await look(page);
    const heading = page.getByRole('heading', { name: title, exact: true });
    await expect(heading).toBeFocused();
    expect(await uncovered(heading)).toBe(true);
    await expect(id(page, 'status-result')).toContainText(`${REF}. Last update: 1 Jan 2026`);
    const steps = page.getByRole('list', { name: 'Progress' }).getByRole('listitem');
    if (status in STEP) {
      await expect(steps).toHaveCount(5);
      await expect(page.locator('[aria-current="step"]')).toHaveCount(1);
      await expect(steps.nth(STEP[status])).toHaveAttribute('aria-current', 'step');
      await expect(steps.nth(STEP[status])).toContainText('You are here');
    } else await expect(steps).toHaveCount(0);
    const all = await page.locator('main').innerText();
    if (status === 'Payment claimed') expect(all).not.toContain('Payment received');
    expect(all).not.toMatch(/not paid|unpaid/i);
    expect(all).not.toContain(PHONE);
    expect(await textOf(id(page, 'whatsapp'))).toContain(REF);
    for (const a of await page.locator('main a').all()) expect(await a.getAttribute('href')).not.toContain(PHONE);
    expect(server.sent.map((m) => m.payload)).toEqual([{ ref: REF, phone: PHONE }]);
    expect(server.problems).toEqual([]);
  });

test('nothing of reference and phone in the address, the storage, the console, a referrer or another message', async ({ page, context }) => {
  const said = [];
  page.on('console', (m) => said.push(m.text()));
  page.on('pageerror', (e) => said.push(String(e)));
  const server = await pretend(context, (m, n) => (n === 1 ? example('wrong phone') : n === 2 ? fault(true) : is('Paid')));
  await open(page);
  await look(page);
  await expect(page.getByRole('alert')).toBeVisible();
  await tap(id(page, 'check'));
  await tap(id(page, 'retry'));
  await expect(id(page, 'status-title')).toBeVisible();
  for (const secret of [PHONE, REF]) {
    expect(await traces(page)).not.toContain(secret);
    expect(server.heard.join('\n')).not.toContain(secret);
    expect(said.join('\n')).not.toContain(secret);
  }
  expect(said).toEqual([]); // also: nothing the security policy refused (R-53)
  expect(page.url()).toMatch(/\/order-status\/$/);
  expect(server.sent.map((m) => m.action)).toEqual(['order.status', 'order.status', 'order.status']);
  expect(server.outside).toEqual([]);
  await tap(id(page, 'another'));
  await expect(id(page, 'field-ref')).toHaveValue('');
  await expect(id(page, 'field-phone')).toHaveValue('');
});

test('wrong phone, wrong reference and an unknown order look the same', async ({ page, context }) => {
  const names = ['wrong phone', 'wrong reference', 'not a reference at all'];
  await pretend(context, (m, n) => example(names[n - 1]));
  await open(page);
  const seen = [];
  for (const _ of names) {
    await look(page);
    await expect(id(page, 'waiting')).toBeEmpty();
    const notice = page.getByRole('alert');
    await expect(notice).toBeFocused();
    expect(await uncovered(notice)).toBe(true);
    seen.push(await page.locator('main').innerHTML());
    await expect(page.locator('[aria-invalid]')).toHaveCount(0);
    await expect(id(page, 'field-phone')).toHaveValue(PHONE);
  }
  expect(new Set(seen).size).toBe(1);
  await expect(id(page, 'whatsapp-old')).toHaveCount(0);
});

test('an old reference that is not found gets its own way to WhatsApp', async ({ page, context }) => {
  await pretend(context, () => example('wrong reference'));
  await open(page);
  await look(page, OLD_REF.toLowerCase());
  await expect(id(page, 'status-form')).toContainText('This is an older reference');
  expect(await textOf(id(page, 'whatsapp-old'))).toBe(`Hello, I have a question about order ${OLD_REF}.`);
});

test('too many tries blames nobody, and what was typed is still there', async ({ page, context }) => {
  await pretend(context, () => example('right details inside the block'));
  await open(page);
  await look(page);
  const notice = page.getByRole('alert');
  await expect(notice).toBeFocused();
  await expect(notice).toContainText('your details may be right');
  expect(await textOf(id(page, 'whatsapp'))).toContain(REF);
  await tap(id(page, 'change'));
  await expect(page.getByRole('heading', { name: 'Order status' })).toBeFocused();
  await expect(id(page, 'field-ref')).toHaveValue(REF);
  await expect(id(page, 'field-phone')).toHaveValue(PHONE);
});

test('a fault that stays is not "not found"', async ({ page, context }) => {
  await pretend(context, (m, n) => (n === 1 ? fault(false) : example('hidden field filled')));
  await open(page);
  for (let i = 0; i < 2; i++) {
    await look(page);
    await expect(page.getByRole('alert')).toContainText('We cannot show the status here');
    await expect(page.locator('main')).not.toContainText(/not find|check the/i);
    await expect(id(page, 'retry')).toHaveCount(0);
    expect(await textOf(id(page, 'whatsapp'))).toContain(REF);
    await tap(id(page, 'another'));
  }
});

test('offline: the client tries by itself, then Retry works', async ({ page, context }) => {
  const server = await pretend(context, (m, n) => (n <= 2 ? 'offline' : is('In making')));
  await open(page);
  await look(page);
  await expect(id(page, 'waiting')).toHaveText('Checking. This can take up to 20 seconds.');
  await expect(page.getByRole('alert')).toContainText('Check your connection', { timeout: 10_000 });
  await id(page, 'retry').dblclick();
  await expect(id(page, 'status-title')).toHaveText('Being made');
  expect(server.sent).toHaveLength(3);
});

test('a network that never answers has a way out after about 20 seconds', async ({ page, context }) => {
  await page.clock.install();
  await pretend(context, () => 'silent');
  await open(page);
  await look(page);
  await expect(id(page, 'check')).toHaveAttribute('aria-disabled', 'true');
  await expect(id(page, 'whatsapp')).toBeVisible();
  await page.clock.runFor(19_000);
  await expect(id(page, 'waiting')).not.toBeEmpty();
  await page.clock.runFor(4_000);
  await expect(page.getByRole('alert')).toContainText('We could not check just now');
  await expect(id(page, 'retry')).toBeVisible();
  await page.clock.runFor(30_000);
  await expect(page.getByRole('alert')).toBeVisible();
});

test('the answer to an old question is not shown for a new one', async ({ page, context }) => {
  const server = await pretend(context, (m) => (m.payload.phone === PHONE ? { wait: 1200, reply: is('Paid') } : { wait: 100, reply: is('Cancelled') }));
  await open(page);
  await look(page);
  await expect(id(page, 'check')).toHaveText('Checking');
  await id(page, 'field-phone').fill(OTHER_PHONE);
  await expect(id(page, 'check')).toHaveText('Check status');
  await expect(id(page, 'waiting')).toBeEmpty();
  await page.waitForTimeout(1500);
  await expect(id(page, 'status-form')).toBeVisible();
  await tap(id(page, 'check'));
  await expect(id(page, 'status-title')).toHaveText('Cancelled');
  expect(server.sent).toHaveLength(2);
});

test('two quick taps ask once, and the second lands on nothing', async ({ page, context }) => {
  const server = await pretend(context, () => is('Placed'));
  await open(page);
  await id(page, 'field-ref').fill(REF);
  await id(page, 'field-phone').fill(PHONE);
  await id(page, 'check').dblclick();
  await expect(id(page, 'status-title')).toBeVisible();
  await id(page, 'another').dblclick();
  await expect(id(page, 'status-form')).toBeVisible();
  expect(server.sent).toHaveLength(1);
  expect(context.pages()).toHaveLength(1);
});

test('empty and wrong fields are named before anything is sent', async ({ page, context }) => {
  const server = await pretend(context, () => is('Placed'));
  await open(page);
  const [ref, phone] = [page.getByLabel('Order reference'), page.getByLabel('Phone (WhatsApp)')];
  for (const f of [ref, phone]) await expect(f).toHaveAttribute('aria-required', 'true');
  await tap(id(page, 'check'));
  await expect(ref).toBeFocused();
  await expect(ref).toHaveAccessibleDescription(/Please enter your order reference\./);
  await expect(phone).toHaveAccessibleDescription(/Please enter your 10-digit mobile number\./);
  await ref.fill(REF);
  await expect(page.locator('#os-ref-err')).toHaveCount(0);
  await ref.press('Enter'); // "next" on the keyboard of a phone
  await expect(phone).toBeFocused();
  await phone.fill('12345');
  await phone.press('Enter');
  await expect(phone).toBeFocused();
  await expect(phone).toHaveAccessibleDescription(/starts with 6, 7, 8 or 9/);
  expect(server.sent).toHaveLength(0);
  await phone.fill(`+91 ${PHONE.slice(0, 5)} ${PHONE.slice(5)}`);
  await phone.press('Enter');
  await expect(id(page, 'status-title')).toBeVisible();
  expect(server.sent[0].payload).toEqual({ ref: REF, phone: PHONE });
});

test('the fields bring the right keyboard, and autofill offers a phone and never a reference', async ({ page, context }) => {
  await pretend(context, () => is('Placed'));
  await open(page);
  const attrs = (name) => id(page, name).evaluate((el) => ['type', 'inputmode', 'autocomplete', 'autocapitalize', 'enterkeyhint'].map((a) => el.getAttribute(a)));
  expect(await attrs('field-ref')).toEqual(['text', null, 'off', 'characters', 'next']);
  expect(await attrs('field-phone')).toEqual(['tel', 'tel', 'tel-national', null, 'go']);
  expect(await page.locator('form').getAttribute('method')).toBe('post');
  expect(await page.locator('main [name]').count()).toBe(0);
});

test.describe('the parcel', () => {
  const PAGE = 'https://www.indiapost.gov.in/';
  test('a link with the number in it: opens in a new tab, without opener and referrer', async ({ page, context }) => {
    const url = `https://www.dtdc.com/track?no=${NUMBER}`;
    const server = await pretend(context, () => shipped({ trackingUrl: url }));
    await context.route('https://www.dtdc.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<p>Sample courier</p>' }));
    await open(page);
    await look(page);
    const link = page.getByRole('link', { name: 'Track with the courier' });
    await expect(link).toHaveAttribute('href', url);
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const [tab] = await Promise.all([context.waitForEvent('page'), tap(link)]);
    await expect(tab.getByText('Sample courier')).toBeVisible();
    expect(await tab.evaluate(() => [window.opener, document.referrer])).toEqual([null, '']);
    await expect.poll(() => server.heard.find((h) => h.startsWith('https://www.dtdc.com/'))).toBe(`${url} `);
    await expect(id(page, 'tracking-number')).toHaveText(NUMBER);
  });
  test('the page of the courier without the number: copy it first', async ({ page, context }) => {
    await pretend(context, () => shipped({ trackingUrl: PAGE }));
    await open(page);
    await look(page);
    await expect(page.getByRole('link', { name: "Open the courier's tracking page" })).toHaveAttribute('href', PAGE);
    await expect(id(page, 'status-result')).toContainText("Copy the tracking number and paste it on the courier's page.");
  });
  for (const url of ['https://courier.example/track/1', 'https://www.dtdc.com.courier.example/x', 'https://dtdc.com/x', 'http://www.dtdc.com/x', 'javascript:alert(1)'])
    test(`no link for ${url}`, async ({ page, context }) => {
      await pretend(context, () => shipped({ trackingUrl: url }));
      await open(page);
      await look(page);
      // An address that is not even https breaks the contract, so that whole answer is refused.
      if (url.startsWith('https:')) await expect(id(page, 'tracking-number')).toHaveText(NUMBER);
      else await expect(page.getByRole('alert')).toBeVisible({ timeout: 10_000 });
      await expect(id(page, 'track')).toHaveCount(0);
      expect(await page.locator('main').innerHTML()).not.toContain(url);
    });
  test('each part can be missing', async ({ page, context }) => {
    const replies = [is('Shipped'), is('Shipped', { courier: COURIER }), is('Shipped', { trackingNumber: NUMBER }), is('Delivered', { courier: COURIER, trackingNumber: NUMBER })];
    await pretend(context, (m, n) => replies[n - 1]);
    await open(page);
    for (const { data } of replies) {
      await look(page);
      await expect(id(page, 'status-title')).toHaveText(data.status);
      await expect(id(page, 'courier')).toHaveCount(data.courier ? 1 : 0);
      await expect(id(page, 'tracking-number')).toHaveCount(data.trackingNumber ? 1 : 0);
      const none = page.getByText('We have no tracking number to show here.');
      await expect(none).toHaveCount(data.status === 'Shipped' && !data.trackingNumber ? 1 : 0);
      await tap(id(page, 'another'));
    }
  });
  test('the name of the courier is text, whatever it holds', async ({ page, context }) => {
    const name = '<img src=x onerror=alert(1)> & Sons';
    await pretend(context, () => shipped({ courier: name }));
    await open(page);
    await look(page);
    await expect(id(page, 'courier')).toHaveText(name);
    await expect(page.locator('main img')).toHaveCount(0);
  });
  for (const works of [true, false])
    test(`Copy ${works ? 'copies and says so' : 'that is refused says so'}, and nothing moves`, async ({ page, context }) => {
      await page.addInitScript((ok) => {
        window.copied = [];
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { if (!ok) throw new Error('refused'); window.copied.push(t); } } });
      }, works);
      await pretend(context, () => shipped({ trackingUrl: PAGE }));
      await open(page);
      await look(page);
      const button = id(page, 'copy');
      await expect(button).toHaveAccessibleName('Copy number');
      const boxes = () => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => !e.closest('.co-unseen, noscript')).map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y + scrollY, b.width, b.height].map(Math.round).join(); })); // the click may scroll
      const before = await boxes();
      await tap(button);
      await expect(button).toHaveAccessibleName(works ? 'Copied' : 'Copy by hand');
      await expect(page.locator('main [role="status"]').first()).toHaveText(works ? 'Copied' : 'Could not copy. Select the number by hand.');
      expect(await boxes()).toEqual(before);
      expect(await page.evaluate(() => window.copied)).toEqual(works ? [NUMBER] : []);
    });
});

test('while it checks and when it stops, the button and all above it stay where they are', async ({ page, context }) => {
  await pretend(context, () => ({ wait: 1000, reply: example('wrong phone') }));
  await open(page);
  await look(page);
  await expect(page.getByRole('alert')).toBeVisible();
  const boxes = () => page.evaluate(() => [...document.querySelectorAll('main h1, main input, main button, main a, main [role=alert]')].map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y + scrollY, b.width, b.height].map(Math.round).join(); }));
  const before = await boxes();
  await tap(id(page, 'check'));
  await expect(id(page, 'check')).toHaveText('Checking');
  expect(await boxes()).toEqual(before);
  await expect(id(page, 'check')).toHaveText('Check status');
  expect(await boxes()).toEqual(before);
});

test('the last order of this phone fills in the reference and never the phone', async ({ page, context }) => {
  await pretend(context, () => is('Placed'));
  await page.addInitScript((ref) => localStorage.setItem('tk_last_order_v2', JSON.stringify({ ref, total: 500, status: 'Placed', claimToken: 'A'.repeat(22), serverTime: '2026-01-01T06:30:00.000Z', firstSent: Date.now() })), REF);
  await open(page);
  await expect(id(page, 'field-ref')).toHaveValue(REF);
  await expect(id(page, 'field-phone')).toHaveValue('');
});

test('what is typed before the script runs is kept, and cannot be sent', async ({ page, context }) => {
  await pretend(context, () => is('Placed'));
  let go;
  const hold = new Promise((done) => (go = done));
  await page.route('**/_astro/mount.*.js', async (route) => (await hold, route.continue()));
  await page.goto(URL, { waitUntil: 'commit' });
  await id(page, 'field-ref').fill('TK-0000');
  await id(page, 'field-phone').fill(PHONE);
  await expect(id(page, 'check')).toBeDisabled();
  await id(page, 'field-phone').press('Enter');
  const top = await id(page, 'check').evaluate((el) => el.getBoundingClientRect().top);
  go();
  await expect(id(page, 'check')).toBeEnabled();
  await expect(id(page, 'field-ref')).toHaveValue('TK-0000');
  await expect(id(page, 'field-phone')).toHaveValue(PHONE);
  await expect(id(page, 'field-phone')).toBeFocused();
  expect(await id(page, 'check').evaluate((el) => el.getBoundingClientRect().top)).toBe(top);
  expect(page.url()).toMatch(/\/order-status\/$/);
});

test('after a load nothing of the last question is left', async ({ page, context }) => {
  await pretend(context, () => example('wrong phone'));
  await open(page);
  await look(page);
  await expect(page.getByRole('alert')).toBeVisible();
  await page.reload();
  await page.locator('[data-testid="check"]:not([disabled])').waitFor();
  await expect(id(page, 'field-ref')).toHaveValue('');
  await expect(id(page, 'field-phone')).toHaveValue('');
});

for (const [name, reply] of [['her status', () => shipped()], ['not found', () => example('wrong phone')]])
  test(`Back after ${name}: nothing of it is left for the next person on this phone`, async ({ page, context }) => {
    await pretend(context, reply);
    await open(page);
    await look(page);
    await expect(page.locator('[data-testid="status-title"], [role="alert"]').first()).toBeVisible();
    await page.goto('/shop/');
    await page.goBack();
    await page.locator('[data-testid="check"]:not([disabled])').waitFor();
    await expect(id(page, 'field-ref')).toHaveValue('');
    await expect(id(page, 'field-phone')).toHaveValue('');
    expect(await page.locator('main').innerText()).not.toMatch(new RegExp(`${REF}|${NUMBER}|${PHONE}`));
  });

test('a page the browser keeps is emptied when she leaves it', async ({ page, context }) => {
  await pretend(context, () => shipped());
  await open(page);
  await look(page);
  await expect(id(page, 'tracking-number')).toHaveText(NUMBER);
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  await expect(id(page, 'field-phone')).toHaveValue('');
  await expect(id(page, 'field-ref')).toHaveValue('');
  await expect(id(page, 'tracking-number')).toHaveCount(0);
});

test('without JavaScript: a true sentence and WhatsApp, no form', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(URL);
  await expect(page.locator('main noscript p')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ask us on WhatsApp' })).toBeVisible();
  await expect(page.locator('input:visible, button:visible')).toHaveCount(0);
  await context.close();
});

test('the page is not for search engines, sends no referrer and counts nobody', async ({ page, request }) => {
  const html = await (await request.get(URL)).text();
  expect(html).toContain('<meta name="robots" content="noindex"');
  expect(html).toContain('<meta name="referrer" content="no-referrer"');
  expect(html).not.toContain('cloudflareinsights');
  await page.goto(URL);
  await expect(page.locator('h1:visible')).toHaveCount(1);
});

test('with the real order script: a new order is found with its phone, and only with that', async ({ page, request }) => {
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
  await request.post(`${FAKE}/__reset`);
  const { products } = await (await request.get('/pricing.json')).json();
  const { slug } = products.find((p) => p.status === 'available' && p.shippingClass === 'standard' && !p.personalisation.length);
  const order = (clientTotals) => ({
    v: 1, action: 'order.create', key: 'FAKE-order-key-0000001', buildId: 'sample-build-1', hp: '',
    payload: { items: [{ slug, qty: 1 }], giftWrap: false, customer: { name: 'Sample Customer', phone: PHONE, address: '1 Sample Street, Sample Area', pincode: '110001', city: 'Sample City', state: 'Sample State' }, clientTotals, source: {} },
  });
  const say = async (body) => (await request.post(`${FAKE}/exec`, { data: JSON.stringify(body), headers: { 'content-type': 'text/plain' } })).json();
  const first = await say(order({ itemsSubtotal: 1, discount: 0, delivery: 0, wrapFee: 0, total: 1 }));
  const saved = await say(order(first.error.detail.totals));
  expect(saved.error).toBeUndefined();
  await open(page);
  await look(page, saved.data.ref, OTHER_PHONE);
  await expect(page.getByRole('alert')).toContainText('We could not find that order');
  await look(page, saved.data.ref.toLowerCase());
  await expect(id(page, 'status-title')).toHaveText('Waiting for payment');
  await request.post(`${FAKE}/__reset`);
});
