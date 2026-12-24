// tk-test-breaker, L4-1 part A: one request, not two, and never a lost one that says "sent".
import { expect, test } from '@playwright/test';
import { EMAIL, OTHER_PHONE, PHONE, URL, WORDS, creates, fill, id, no, pick, picked, picture, pretend, uploads } from './help.mjs';
import { FAKE } from './playwright.config.mjs';

const isUpload = (m) => m.action === 'request.uploadPhoto';
const isCreate = (m) => m.action === 'request.create';
const colours = ['#b5603a', '#6b7a5e', '#3a5fb5', '#b53a8f', '#d0b040'];
async function ready(page, photos = 0, more = {}) {
  await page.goto(URL);
  await fill(page, more);
  if (photos) {
    await pick(page, ...(await Promise.all(colours.slice(0, photos).map((c, i) => picture(`IMG_${i}.jpg`, c)))));
    await picked(page, photos);
  }
}
const send = (page) => id(page, 'send').click();
const root = (page) => page.locator('#request');
const phoneKeeps = (page) => page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }, document.cookie]));

test('answer lost after saving, then the automatic second try gets a fault: it may not say "could not send"', async ({ page, context }) => {
  // LLD-06 section 2 step 9: a busy lock gives SERVER, retryable. The first try can still be at work or be saved.
  const server = await pretend(context, (m, n) => (n === 1 ? 'lost' : no('SERVER')));
  await ready(page);
  await send(page);
  await expect(id(page, 'request-failed')).toBeVisible({ timeout: 20_000 });
  expect(server.requests).toHaveLength(1); // it IS saved
  await expect.soft(root(page)).not.toContainText('We could not send your request');
  await expect(id(page, 'request-failed')).toHaveAttribute('data-why', 'unknown');
});

test('the same for one photo: saved, answer lost, then a fault: it may not say that the photo did not go through', async ({ page, context }) => {
  const server = await pretend(context, (m, n) => (isUpload(m) ? (n === 1 ? 'lost' : no('SERVER')) : undefined));
  await ready(page, 1);
  await send(page);
  await expect(id(page, 'request-photos')).toBeVisible({ timeout: 20_000 });
  expect(server.requests[0].photos).toHaveLength(1); // it IS saved
  console.log('   photo screen says:', (await root(page).innerText()).replace(/\s+/g, ' ').slice(0, 230));
});

test('answers in a wrong form are never "sent" or "saved"', async ({ page, context }) => {
  test.setTimeout(240_000);
  const t = 'A'.repeat(22);
  const serverTime = new Date().toISOString();
  const good = { requestId: 'RQ-261224-ABCD', uploadTokens: [] };
  const replies = [
    '', 'null', '[]', '{', '<!doctype html><title>Google Drive</title>', '"ok"', 'true',
    JSON.stringify({ ok: true, data: good }), // no time
    JSON.stringify({ ok: 'true', data: good, serverTime }),
    JSON.stringify({ ok: 1, data: good, serverTime }),
    JSON.stringify({ ok: true, data: [good], serverTime }),
    JSON.stringify({ ok: true, data: { ...good, requestId: 'TK-261224-ABCD' }, serverTime }), // an order
    JSON.stringify({ ok: true, data: { ...good, requestId: 'RV-261224-ABCD' }, serverTime }), // a review
    JSON.stringify({ ok: true, data: { ...good, requestId: 'RQ-261224-<b>1' }, serverTime }),
    JSON.stringify({ ok: true, data: { requestId: good.requestId }, serverTime }),
    JSON.stringify({ ok: true, data: { ...good, uploadTokens: ['short'] }, serverTime }),
    JSON.stringify({ ok: true, data: { ...good, uploadTokens: Array(6).fill(t) }, serverTime }),
    JSON.stringify({ ok: true, data: {}, serverTime }),
    JSON.stringify({ ok: false, error: { code: 'NOT_FOUND', message: 'x', retryable: false }, serverTime }),
    JSON.stringify({ ok: false, error: { code: 'INVALID_FIELD', field: '__proto__', message: '<img src=x onerror=window.hacked=1>', retryable: false }, serverTime }),
    JSON.stringify({ ok: false, error: { code: 'INVALID_FIELD', field: 'photoCount', message: '<b>x</b>', retryable: false }, serverTime }),
    JSON.stringify({ ok: false, error: { code: 'constructor', message: 'x', retryable: false }, serverTime }),
  ];
  let body = '';
  await context.route(`${FAKE}/exec`, (r) => r.fulfill({ body, contentType: 'application/json' }).catch(() => {}));
  await page.goto(URL);
  for (const reply of replies) {
    body = reply;
    await page.evaluate(() => sessionStorage.clear());
    await page.goto(URL);
    await fill(page);
    await send(page);
    await expect(id(page, 'request-failed'), reply).toBeVisible({ timeout: 20_000 });
    const why = await id(page, 'request-failed').getAttribute('data-why');
    await expect(root(page), reply).not.toContainText(/is saved|are saved|Request sent|RQ-/);
    await expect(id(page, 'whatsapp-request')).toBeVisible();
    console.log(`   ${why.padEnd(8)} ${reply.slice(0, 95)}`);
  }
  expect(await page.evaluate(() => window.hacked)).toBeUndefined();
});

test('the tab memory is full or blocked: retry in the page still gives one request, a reload is told', async ({ page, context }) => {
  test.setTimeout(90_000);
  for (const how of ['full', 'blocked']) {
    const tab = await context.newPage();
    await tab.addInitScript((h) => {
      if (h === 'full') Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
      else for (const a of ['sessionStorage', 'localStorage']) Object.defineProperty(window, a, { get() { throw new DOMException('no', 'SecurityError'); } });
    }, how);
    const server = await pretend(tab.context(), () => 'lost');
    await tab.goto(URL);
    await fill(tab);
    await send(tab);
    await expect(id(tab, 'request-failed')).toBeVisible({ timeout: 20_000 });
    server.plan = () => undefined;
    await id(tab, 'retry').click();
    await expect(id(tab, 'request-number')).toBeVisible({ timeout: 20_000 });
    expect(server.requests).toHaveLength(1);
    // Now a reload while there is no answer.
    server.plan = () => 'lost';
    await tab.goto(URL);
    await fill(tab, { description: 'Second sample.' });
    await send(tab);
    await expect(id(tab, 'request-failed')).toBeVisible({ timeout: 20_000 });
    const warned = await root(tab).innerText();
    await tab.reload();
    await expect(tab.getByTestId('request-form').or(tab.getByTestId('request-failed')).first()).toBeVisible();
    console.log(`   storage ${how}: after a reload`, await id(tab, 'request-form').isVisible() ? 'EMPTY FORM' : 'failed screen', '| warned before:', /reload|keep this page|close/i.test(warned));
    await tab.close();
  }
});

test('retry 50 minutes after a lost answer: photos may not be offered for longer than the hour of the first try', async ({ page, context }) => {
  await page.clock.install({ time: new Date('2026-12-24T06:00:00Z') });
  let madeAt = 0;
  const now = () => page.evaluate(() => Date.now());
  const server = await pretend(context, () => 'lost');
  await ready(page, 1);
  await send(page);
  await expect.poll(() => creates(server).length).toBe(1);
  madeAt = await now();
  await page.waitForTimeout(300);
  await page.clock.runFor(2500);
  await expect(id(page, 'request-failed')).toBeVisible();
  await page.clock.runFor(50 * 60_000);
  let expired = false;
  server.plan = (m) => (isUpload(m) ? (expired ? no('NOT_FOUND') : 'offline') : undefined);
  await id(page, 'retry').click();
  await expect.poll(() => uploads(server).length).toBe(1);
  await page.waitForTimeout(300);
  await page.clock.runFor(2500);
  await expect(id(page, 'request-photos')).toBeVisible();
  await page.clock.runFor(15 * 60_000); // 65 minutes after the request was saved
  expired = true;
  expect((await now()) - madeAt).toBeGreaterThan(3_600_000);
  const offered = await id(page, 'retry-photo').count();
  console.log('   65 min after saving: Retry offered', offered, '| hour is over said:', (await root(page).innerText()).includes('That hour is over'));
  expect(offered).toBe(0);
});

test('a dead network while five photos go: how long is the person held on "Sending"?', async ({ page, context }) => {
  await page.clock.install({ time: new Date('2026-12-24T06:00:00Z') });
  const server = await pretend(context);
  await ready(page, 5);
  await context.route(`${FAKE}/exec`, (r) => (JSON.parse(r.request().postData()).action === 'request.uploadPhoto' ? undefined : r.fallback())); // never an answer
  await send(page);
  await expect(id(page, 'sending-text')).toContainText('Sending photo 1 of 5');
  let s = 0;
  for (; s < 600 && (await id(page, 'request-sending').isVisible()); s += 5) await page.clock.runFor(5000);
  console.log(`   held for about ${s} s`);
  expect(server.requests).toHaveLength(1);
  expect(s).toBeLessThan(120);
});

test('giving up: after "Change what you wrote" and an emptied form, name and phone are not kept any more', async ({ page, context }) => {
  await pretend(context, () => 'offline');
  await ready(page, 0, { email: EMAIL });
  await send(page);
  await expect(id(page, 'request-failed')).toBeVisible({ timeout: 20_000 });
  await id(page, 'change').click();
  for (const f of ['description', 'name', 'phone', 'email']) await id(page, `field-${f}`).fill('');
  const kept = await phoneKeeps(page);
  await page.reload();
  const text = await root(page).innerText();
  console.log('   after emptying and a reload:', text.replace(/\s+/g, ' ').slice(0, 120));
  expect(kept).not.toContain(PHONE);
});

test('without the browser memory for Back (the local server says no-store): "Read the Terms" beside Send, then Back, keeps what was typed', async ({ page, context }) => {
  await pretend(context);
  await ready(page, 1);
  const [other] = await Promise.all([
    context.waitForEvent('page', { timeout: 3000 }).catch(() => null),
    page.getByRole('link', { name: 'Read the Terms' }).click(),
  ]);
  if (other) return; // a tab of its own: nothing is lost
  await page.waitForURL(/terms/);
  await page.goBack();
  await expect(id(page, 'request-form')).toBeVisible();
  await page.waitForTimeout(300);
  console.log('   after Terms and Back: words', JSON.stringify(await id(page, 'field-description').inputValue()), 'photos', await id(page, 'photo').count());
  await expect(id(page, 'field-description')).toHaveValue(WORDS);
});

test('the hidden field: filled again and again, the words and photos stay and WhatsApp is there', async ({ page, context }) => {
  const server = await pretend(context);
  await ready(page, 2);
  for (let i = 0; i < 2; i++) {
    await page.locator('input[name="website"]').evaluate((e) => (e.value = 'https://sample.example'));
    await send(page);
    await expect(id(page, 'request-failed')).toHaveAttribute('data-why', 'refused');
    await expect(id(page, 'whatsapp-request')).toHaveAttribute('href', /Sample%20description/);
    await id(page, 'change').click();
    await expect(id(page, 'field-description')).toHaveValue(WORDS);
    await expect(id(page, 'photo')).toHaveCount(2);
  }
  await send(page);
  await expect(id(page, 'request-sent')).toContainText('2 photos received.', { timeout: 20_000 });
  expect(server.requests).toHaveLength(1);
});

test('what leaves and what stays: console, address, events, WhatsApp, storage, in every ending', async ({ page, context }) => {
  test.setTimeout(90_000);
  const log = [];
  page.on('console', (m) => log.push(m.text()));
  page.on('pageerror', (e) => log.push(String(e)));
  const server = await pretend(context, (m) => (isCreate(m) ? 'lost' : undefined));
  await ready(page, 2, { email: EMAIL, occasion: 'Sample occasion' });
  await send(page);
  await expect(id(page, 'request-failed')).toBeVisible({ timeout: 20_000 });
  const { key } = creates(server)[0];
  const kept = await phoneKeeps(page);
  expect(kept).not.toMatch(/data:image|\/9j\//);
  const wa = decodeURIComponent(await id(page, 'whatsapp-request').getAttribute('href'));
  for (const secret of [key, PHONE, EMAIL]) expect(wa).not.toContain(secret);
  server.plan = (m) => (isUpload(m) && m.payload.index === 1 ? no('SERVER') : undefined);
  await id(page, 'retry').click();
  await expect(id(page, 'request-photos')).toBeVisible({ timeout: 20_000 });
  const mid = await phoneKeeps(page);
  for (const secret of [key, PHONE, EMAIL, WORDS, 'Sample Customer', server.requests[0].tokens[1]]) expect(mid).not.toContain(secret);
  const html = await page.content();
  for (const secret of [key, server.requests[0].tokens[1], PHONE]) expect(html).not.toContain(secret);
  await id(page, 'finish').click();
  await expect(id(page, 'request-sent')).toBeVisible();
  const end = await phoneKeeps(page);
  console.log('   kept at the end:', end);
  expect(end).not.toMatch(/RQ-|Sample|tk_request/);
  expect(await page.evaluate(() => location.href + JSON.stringify(history.state))).not.toMatch(/RQ-|Sample|\d{10}/);
  await page.goto('/about/');
  const events = server.sent.filter((m) => m.action === 'event.log');
  console.log('   events:', JSON.stringify(events), '| console:', JSON.stringify(log));
  expect(JSON.stringify(events) + log.join()).not.toMatch(/RQ-|Sample|\d{10}/);
});

test('60 random walks: at most one request for one message, and "saved" or "sent" only when it is true', async ({ page, context }) => {
  test.setTimeout(560_000);
  let seed = Number(process.env.SEED ?? 41);
  const rnd = (n) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) % n;
  await page.addInitScript(() => { const wait = window.setTimeout; window.setTimeout = (f, ms, ...a) => wait(f, ms === 2000 || ms === 5000 ? 5 : ms, ...a); });
  const server = await pretend(context);
  const walks = Number(process.env.WALKS ?? 60);
  for (let walk = 0; walk < walks; walk++) {
    server.plan = () => ['offline', 'lost', 'lost', undefined, undefined, no('SERVER')][rnd(6)];
    const first = server.requests.length;
    const words = `Walk ${walk}.`;
    const trail = [];
    await page.goto(URL);
    await page.evaluate(() => sessionStorage.clear());
    await ready(page, rnd(3), { description: words });
    await send(page);
    for (let step = 0; step < 9; step++) {
      await expect(id(page, 'request-sending')).toHaveCount(0, { timeout: 20_000 });
      const text = await root(page).innerText();
      const mine = server.requests.slice(first);
      const at = `walk ${walk}: ${trail.join(' > ')}`;
      expect(mine.length, at).toBeLessThanOrEqual(1);
      if (/is saved|Request sent/.test(text)) {
        expect(mine, at).toHaveLength(1);
        expect(text, at).toContain(mine[0].requestId);
        const arrived = mine[0].photos.filter(Boolean).length;
        const claimed = Number(/(\d) photos? received/.exec(text)?.[1] ?? /know that (\d) of/.exec(text)?.[1] ?? 0);
        expect(claimed, at).toBeLessThanOrEqual(arrived);
      }
      if (await id(page, 'request-sent').isVisible()) break;
      const ways = ['reload', 'retry', 'retry-photo', 'retry', 'change-send', 'away'];
      const way = ways[rnd(ways.length)];
      trail.push(way);
      if (way === 'reload') await page.reload();
      else if (way === 'away') { await page.goto('/about/'); await page.goBack(); }
      else if (way === 'change-send') { if (await id(page, 'change').isVisible()) { await id(page, 'change').click(); if (!(await id(page, 'photo').count())) { /* same words, photos lost */ } await send(page); } }
      else if (await id(page, way).first().isVisible()) await id(page, way).first().click();
      await page.waitForFunction(() => document.querySelector('#request')?.children.length);
      if (await id(page, 'new-request').isVisible()) break;
    }
  }
  expect(server.problems).toEqual([]);
  console.log(`   ${walks} walks, ${server.sent.length} messages, ${server.requests.length} requests`);
});
