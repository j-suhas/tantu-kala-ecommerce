// breaker, L3-1 B, question 3: where her details stay or go.
import { test, expect } from '@playwright/test';
import { FAKE } from '../playwright.config.mjs';
import { NO, TOKEN, answer, closeNetwork, fill, openBag, saved } from './bag-shop.mjs';

const WHO = { name: 'Zebedee Sample', phone: '9000000001', address: '77 Quokka Lane, Sample Area', pincode: '411038', note: 'Notewombat', giftMessage: 'Giftnarwhal' };
const SECRET = ['Zebedee', '9000000001', 'Quokka', 'Notewombat', 'Giftnarwhal', 'QZX', '411038', 'Sample City'];
const OWN = [{ slug: 'own', qty: 1, personalisation: { initials: 'QZX', colour: 'Red' } }];
const id = (page, name) => page.getByTestId(name);

/** Every place a browser page can keep something. */
const everywhere = (page) => page.evaluate(async () => JSON.stringify({
  local: { ...localStorage }, session: { ...sessionStorage }, state: history.state, url: location.href, title: document.title, cookie: document.cookie, name: window.name,
  dbs: (await indexedDB.databases?.())?.map((d) => d.name), caches: await caches?.keys(), text: document.body.innerText, values: [...document.querySelectorAll('input,textarea')].map((i) => i.value),
  hrefs: [...document.querySelectorAll('a')].map((a) => decodeURIComponent(a.href)),
}));
const found = async (page) => { const all = await everywhere(page); return SECRET.filter((s) => all.includes(s)); };

function listen(page) {
  const log = { console: [], net: [] };
  page.on('console', (m) => log.console.push(m.text()));
  page.on('request', (r) => log.net.push({ url: r.url(), method: r.method(), body: r.postData(), referer: r.headers().referer }));
  return log;
}
async function ready(page, lines = OWN) {
  await openBag(page, lines);
  await fill(page, WHO);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
}
test.beforeEach(({ page }) => closeNetwork(page));

test('after an order: nowhere in the browser, and only one request had it', async ({ page }) => {
  const log = listen(page);
  await answer(page, saved());
  await ready(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  expect(await found(page)).toEqual([]);
  await page.reload();
  expect(await found(page)).toEqual([]);
  await page.waitForTimeout(800); // a tap right after the screen came does not count
  await id(page, 'leave-order').click();
  expect(await found(page)).toEqual([]);
  await page.goto('/shop/');
  await page.goBack({ waitUntil: 'load' });
  await expect(page.locator('#co-title')).toBeVisible();
  expect(await found(page)).toEqual([]);
  expect(SECRET.filter((s) => JSON.stringify(log.console).includes(s))).toEqual([]);
  const carrying = log.net.filter((r) => SECRET.some((s) => decodeURIComponent(r.url).includes(s) || r.body?.includes(s)));
  console.log('requests with details:', carrying.map((r) => [r.method, r.url, 'referer=' + r.referer]));
  expect(carrying.filter((r) => !r.url.startsWith('https://api.postalpincode.in/pincode/411038') && r.url !== `${FAKE}/exec`)).toEqual([]);
  const pin = carrying.find((r) => r.url.includes('postalpincode'));
  expect(SECRET.slice(0, 6).filter((s) => JSON.stringify(pin).includes(s))).toEqual([]);
  expect(log.net.map((r) => new URL(r.url).host).filter((h) => !/^localhost|postalpincode/.test(h))).toEqual([]);
});

test('"I have sent it" after a refusal: nothing stays, and the WhatsApp text has no phone, address, note or gift words', async ({ page, context }) => {
  await context.route(/wa\.me|whatsapp/, (r) => r.abort());
  await answer(page, NO({ code: 'SERVER', message: 'x', retryable: false }));
  await ready(page);
  await id(page, 'place-order').click();
  const link = id(page, 'whatsapp-order');
  const text = new URL(await link.getAttribute('href')).searchParams.get('text');
  console.log('whatsapp text:', JSON.stringify(text));
  for (const s of ['9000000001', 'Quokka', 'Notewombat', 'Giftnarwhal', '411038']) expect(text).not.toContain(s);
  await link.click();
  await id(page, 'sent-on-whatsapp').click();
  expect(await found(page)).toEqual([]);
  await page.reload();
  expect(await found(page)).toEqual([]);
});

test('"I have sent it" in one tab: what a second tab that waits for the same order still holds', async ({ page, context }) => {
  await context.route(/wa\.me|whatsapp/, (r) => r.abort());
  const other = await context.newPage();
  await closeNetwork(other);
  for (const p of [page, other]) {
    await answer(p, 'offline');
    await ready(p);
    await id(p, 'place-order').click();
    await expect(id(p, 'place-failed')).toBeVisible({ timeout: 20_000 });
  }
  await id(page, 'whatsapp-order').click();
  await id(page, 'sent-on-whatsapp').click();
  await other.waitForTimeout(400);
  expect(await found(page)).toEqual([]);
  console.log('the other tab still shows:', await found(other), 'retry:', await id(other, 'retry').isVisible());
});

test('leaves without ordering and closes the tab: a new tab has none of her details but the bag', async ({ page, context }) => {
  await ready(page);
  await page.close();
  const next = await context.newPage();
  await closeNetwork(next);
  await next.goto('/cart/');
  const left = await found(next);
  console.log('a new tab has:', left);
  expect(left.filter((s) => s !== 'QZX')).toEqual([]);
});

test('a second order for another person starts with an empty form, also after typing began again', async ({ page }) => {
  await answer(page, saved());
  await ready(page, [...OWN, { slug: 'full-500', qty: 1 }]);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  await page.evaluate(() => localStorage.setItem('tk_cart_v2', '[{"slug":"full-200","qty":1}]'));
  await page.reload();
  await page.waitForTimeout(800); // a tap right after the screen came does not count
  await id(page, 'leave-order').click();
  for (const f of Object.keys(WHO)) await expect(id(page, `field-${f}`)).toHaveValue('');
  await id(page, 'field-name').fill('Other Person');
  expect(await found(page)).toEqual([]);
  await page.reload();
  expect(await found(page)).toEqual([]);
});

test('the browser keeps the page (Back from its memory): after an order in the same tab nothing comes back', async ({ page }) => {
  await answer(page, saved());
  await ready(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'order-screen')).toBeVisible();
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await page.waitForTimeout(200);
  expect(await found(page)).toEqual([]);
  await expect(id(page, 'order-screen')).toBeVisible();
});

test('the page comes back from memory while the order is still on its way: one order, right screen, nothing left', async ({ page }) => {
  const sent = await answer(page, (b) => ({ ...saved()(b), wait: 2500 }));
  await ready(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'placing')).toBeVisible();
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await page.waitForTimeout(300);
  const now = (await page.locator('#checkout').innerText()).replace(/\s+/g, ' ').slice(0, 120);
  console.log('meanwhile:', now);
  await expect(id(page, 'order-screen')).toBeVisible({ timeout: 10_000 });
  expect(sent).toHaveLength(1);
  expect(await found(page)).toEqual([]);
});

test('an old page of this tab wakes up after a later page saved the order (made-up event): no form, no details, no send', async ({ page }) => {
  const sent = await answer(page, saved());
  await ready(page);
  const at = new Date();
  await page.evaluate(([token, now, iso]) => {
    sessionStorage.setItem('tk_checkout_v2', JSON.stringify({ ended: 'BBBBBBBBBBBBBBBBBBBBBB' }));
    localStorage.removeItem('tk_cart_v2');
    localStorage.setItem('tk_last_order_v2', JSON.stringify({ ref: 'TK-261224-AAAA', total: 389, status: 'Placed', claimToken: token, serverTime: iso, firstSent: now }));
    localStorage.setItem('tk_checkout_key_v2', JSON.stringify({ key: 'CCCCCCCCCCCCCCCCCCCCCC', done: ['BBBBBBBBBBBBBBBBBBBBBB'] }));
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  }, ['AAAAAAAAAAAAAAAAAAAAAA', +at, at.toISOString()]);
  await expect(id(page, 'order-ref')).toHaveText('TK-261224-AAAA');
  expect(await found(page)).toEqual([]);
  expect(sent).toHaveLength(0);
});

test('two tabs, one order, one answer lost: the tab without an answer keeps nothing of her once the order is saved', async ({ page, context }) => {
  const other = await context.newPage();
  await closeNetwork(other);
  await answer(other, 'offline');
  await answer(page, (b) => ({ ...saved()(b), wait: 600 }));
  await ready(page);
  await ready(other);
  await Promise.all([id(page, 'place-order').click(), id(other, 'place-order').click()]);
  await expect(id(page, 'order-screen')).toBeVisible();
  await expect(id(other, 'placing')).toBeHidden({ timeout: 30_000 });
  const left = await found(other);
  await expect(id(other, 'order-screen')).toBeVisible(); // before the fix: a failure screen with "Back"
  const next = (await other.locator('#checkout').innerText()).replace(/\s+/g, ' ').slice(0, 200);
  console.log('left in the other tab:', left, '| after Back:', next);
  expect(left).toEqual([]);
});

test('typing goes on in one tab while another starts a checkout: her text, code and message stay', async ({ page, context }) => {
  await answer(page, NO({ code: 'SERVER', message: 'x', retryable: false }));
  await ready(page);
  await id(page, 'place-order').click();
  await expect(id(page, 'place-failed')).toBeVisible();
  const other = await context.newPage();
  await closeNetwork(other);
  await other.goto('/cart/');
  await other.evaluate(() => localStorage.removeItem('tk_checkout_key_v2'));
  await other.reload();
  await page.evaluate(() => {}); // the first tab gets the event
  await other.getByTestId('field-name').fill('B');
  await page.waitForTimeout(400);
  console.log('the failure screen after the other tab began:', (await page.locator('#checkout').innerText()).replace(/\s+/g, ' ').slice(0, 100));
  await expect(id(page, 'place-failed')).toBeVisible();
});
