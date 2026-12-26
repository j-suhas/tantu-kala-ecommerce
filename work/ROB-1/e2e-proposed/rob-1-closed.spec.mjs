// ROB-1 part B, the pages behind a switch: what the specs of L4-1, L4-2, L5-1 and L6-1 did not prove about a network
// fault. The table of every call is work/ROB-1/network.md.
import { test, expect } from '@playwright/test';
import { KINDS, seconds, spoil } from '../../../e2e/rob-1-faults.mjs';
import { PHONE, load } from '../../../tests/contracts/load.mjs';
import { picture } from '../../L4-1/e2e-proposed/help.mjs';
import { FAKE } from './playwright.config.mjs';

const id = (page, name) => page.getByTestId(name);
const tabs = async (request) => (await (await request.get(`${FAKE}/api/state`)).json()).v2 ?? {};
const requests = async (request) => (await tabs(request)).Requests ?? [];
const example = (action, name) => load(action).cases.find((c) => c.id === name).reply;

test.beforeEach(async ({ page, request }) => {
  await request.post(`${FAKE}/__reset`);
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort()); // nothing leaves this computer
});

const enterHeld = async (page, target) => {
  await target.focus();
  for (let i = 0; i < 8; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
};
const sentOf = (page, action) => {
  const sent = [];
  page.on('request', (r) => r.postData()?.includes(`"${action}"`) && sent.push(r.url()));
  return sent;
};

async function form(page, bulk) {
  await page.goto(bulk ? '/bulk-order/' : '/custom-order/');
  await expect(id(page, 'request-form')).toBeVisible();
  const typed = bulk
    ? { pieces: 'Sample pieces.', quantity: '20', name: 'Sample Customer', phone: PHONE }
    : { description: 'Sample description of a piece.', name: 'Sample Customer', phone: PHONE };
  for (const [field, value] of Object.entries(typed)) await id(page, `field-${field}`).fill(value);
}

for (const kind of Object.keys(KINDS))
  test(`custom request with ${kind}: a way out within 35 seconds, and Retry makes no second request`, async ({ page, request }) => {
    await page.clock.install();
    const sent = await spoil(page, FAKE, 'request.create', kind);
    await form(page);
    await id(page, 'send').click();
    await expect.poll(async () => (await requests(request)).length).toBe(1);
    expect(await seconds(page, () => id(page, 'request-failed').isVisible())).toBeLessThanOrEqual(35);
    await expect(id(page, 'request-failed')).toContainText('We do not know if your request arrived');
    await expect(id(page, 'whatsapp-request')).toBeVisible();
    expect(sent).toHaveLength(2);
    await page.clock.runFor(1000);
    await id(page, 'retry').click();
    const [row, ...more] = await requests(request);
    expect(more).toHaveLength(0);
    await expect(id(page, 'request-number')).toHaveText(row.id);
  });

for (const bulk of [false, true])
  test(`${bulk ? 'bulk' : 'custom'} request: a double tap and Enter held down on the button send one request`, async ({ page, request }) => {
    const sent = sentOf(page, 'request.create');
    await request.get(`${FAKE}/__delay?ms=800`);
    await form(page, bulk);
    await enterHeld(page, id(page, 'send'));
    await expect(id(page, 'request-sent')).toBeVisible();
    expect([sent.length, (await requests(request)).length]).toEqual([1, 1]);
    await request.post(`${FAKE}/__reset`);
    await page.goto('about:blank');
    await request.get(`${FAKE}/__delay?ms=800`);
    await form(page, bulk);
    await id(page, 'send').dblclick();
    await expect(id(page, 'request-sent')).toBeVisible();
    expect([sent.length, (await requests(request)).length]).toEqual([2, 1]);
  });

test('custom request with a photo on a slow 3G line: both arrive', async ({ page, context, request, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium can slow its own line');
  const line = await context.newCDPSession(page);
  await line.send('Network.enable');
  await line.send('Network.emulateNetworkConditions', { offline: false, latency: 562, downloadThroughput: 180_000, uploadThroughput: 84_000 });
  await form(page);
  await id(page, 'photo-input').setInputFiles(await picture());
  await expect(id(page, 'remove-photo')).toHaveCount(1);
  await id(page, 'send').click();
  await expect(id(page, 'request-sent')).toContainText('1 photo received.', { timeout: 30_000 });
  expect(await requests(request)).toHaveLength(1);
});

// ---- Order status and the payment link: both only read ----
async function answers(page, action, reply) {
  await page.route(`${FAKE}/exec`, (route) =>
    JSON.parse(route.request().postData()).action === action ? route.fulfill({ json: reply }) : route.fallback());
}

for (const kind of ['an answer cut off', 'an error page (500)'])
  test(`order status with ${kind}: says it could not check, and Retry shows the order`, async ({ page }) => {
    await answers(page, 'order.status', { ok: true, data: { status: 'In making', updatedAt: '2026-01-01T06:30:00.000Z' }, serverTime: '2026-01-01T06:30:00.000Z' });
    const sent = await spoil(page, FAKE, 'order.status', kind);
    await page.goto('/order-status/');
    await id(page, 'field-ref').fill('TK-000000-FAKA');
    await id(page, 'field-phone').fill(PHONE);
    await enterHeld(page, id(page, 'field-phone'));
    await expect(page.getByRole('alert')).toContainText('We could not check just now');
    await expect(id(page, 'whatsapp')).toBeVisible();
    expect(sent, 'Enter held down asked once, with its one retry').toHaveLength(2);
    await page.waitForTimeout(600); // two clicks at one place within half a second count as one
    await id(page, 'retry').click();
    await expect(id(page, 'status-title')).toHaveText('Being made');
  });

test('order status when its script does not come: nothing can be sent, and WhatsApp is there', async ({ page }) => {
  await page.route('**/_astro/*.js', (r) => r.abort());
  await page.goto('/order-status/');
  await expect(id(page, 'check')).toBeDisabled();
  await expect(id(page, 'whatsapp')).toBeVisible();
});

for (const kind of ['an answer cut off', 'an error page (500)'])
  test(`payment link with ${kind}: nothing to pay with, and Try again shows the amount`, async ({ page }) => {
    await answers(page, 'order.payInfo', example('order.payInfo', 'unpaid order'));
    await spoil(page, FAKE, 'order.payInfo', kind);
    await page.goto('/pay/#ref=TK-000000-FAKA&t=FAKE-pay-token-0000001');
    await expect(page.locator('#paylink [data-view="offline"], #paylink [data-view="fault"]')).toBeVisible();
    await expect(id(page, 'ways')).toHaveCount(0);
    await expect(id(page, 'whatsapp')).toBeVisible();
    await page.waitForTimeout(800); // a tap right after the screen came does not count
    await id(page, 'retry').click();
    await expect(page.locator('#paylink [data-view="pay"]')).toBeVisible();
  });
