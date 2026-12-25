// L3-3 part A, tk-test-breaker, wildcard "owner operations": an older relative writes in Marathi on a slow phone, and
// Suhas works in the Sheet between the order and "I've paid". The real order script runs on a sheet of this test.
import { test, expect } from '@playwright/test';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createFake } from '../../../scripts/uat/fake-apps-script.mjs';
import { FAKE, SITE_URL } from '../../L3-1/e2e-proposed/playwright.config.mjs';
import { closeNetwork, fill, openPieces, putBag } from '../../L3-1/e2e-proposed/bag-shop.mjs';
import { amountsOf, id, noWayToPay, saysThanks, settled } from '../e2e-proposed/pay-shop.mjs';

const RELATIVE = {
  name: 'सुमन नमुना', phone: '+91 90000 00001', pincode: '411038',
  address: 'घर क्रमांक १२, नमुना गल्ली, नमुना मंदिराजवळ, दुसरा मजला, जुन्या बाजाराच्या मागे, नमुना पेठ', note: 'संध्याकाळी द्या', giftMessage: 'आजीकडून प्रेम',
};
const slot = Number(process.env.TK_UAT_SLOT || 25);
const port = 9790 + slot;
const dataDir = join(process.cwd(), 'uat', `l3-3-owner-${slot}`);
let fake;
const open = async () => {
  fake = createFake({ siteUrl: SITE_URL, dataDir, offline: true });
  await fake.listen(port, '127.0.0.1');
};
/** What Suhas does in the Sheet: `edit` gets the rows of the tab, the first row holds the names of the columns. */
async function owner(edit) {
  fake.server.closeAllConnections();
  await fake.close();
  const file = join(dataDir, 'state.json');
  const state = JSON.parse(readFileSync(file, 'utf8'));
  edit(state.sheets.Orders, state.sheets.Orders[0]);
  writeFileSync(file, JSON.stringify(state));
  await open();
}
test.beforeEach(async ({ page }) => {
  rmSync(dataDir, { recursive: true, force: true });
  await open();
  await closeNetwork(page);
  await page.route(`${FAKE}/exec`, async (route) => {
    await new Promise((r) => setTimeout(r, 600));
    const res = await fetch(`http://127.0.0.1:${port}/exec`, { method: 'POST', body: route.request().postData() });
    await route.fulfill({ status: res.status, contentType: 'application/json', body: await res.text(), headers: { 'access-control-allow-origin': '*' } });
  });
});
test.afterEach(async () => {
  fake.server.closeAllConnections();
  await fake.close();
  rmSync(dataDir, { recursive: true, force: true });
});
async function place(page, request) {
  const { pieces } = await openPieces(request);
  await putBag(page, [{ slug: pieces[0].slug, qty: 1 }]);
  if (test.info().project.name === 'android-small') {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await page.goto('/cart/');
  await fill(page, RELATIVE);
  await expect(id(page, 'field-city')).toHaveValue('Sample City');
  await page.waitForTimeout(900);
  await id(page, 'place-order').click();
  await expect(id(page, 'ive-paid')).toBeVisible({ timeout: 30_000 });
  await settled(page);
  return fake.snapshot().v2.Orders[0];
}
const row = () => fake.snapshot().v2.Orders;

for (const [what, move] of [['adds a column at the end and sorts', false], ['also moves the status column to the end', true]])
  test(`W2a: the order in Marathi, the amount in six places; the owner ${what}; then "I've paid"`, async ({ page, request }) => {
    const r = await place(page, request);
    expect(JSON.stringify(r)).toContain('सुमन नमुना');
    const a = await amountsOf(page);
    expect([a.total, a.big, a.button, a.row, a.inLink, a.inCode]).toEqual(Array(6).fill(r.total));
    await owner((rows, head) => {
      const status = head.indexOf('status');
      const wide = head.length;
      rows.splice(1, 0, ['TK-000000-FAKB', ...rows[1].slice(1)]); // another order above
      rows.forEach((x, i) => { while (x.length < wide) x.push(''); x.push(i ? 'call her' : 'My notes'); });
      if (move) rows.forEach((x) => x.push(x.splice(status, 1)[0]));
    });
    await id(page, 'ive-paid').click();
    // The script refuses a Sheet whose own columns moved. The page then says so and does not thank.
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', move ? 'unsaved' : 'claimed', { timeout: 15_000 });
    expect(await saysThanks(page)).toBe(!move);
    expect(row().find((x) => x.ref === r.ref).status).toBe(move ? 'Placed' : 'Payment claimed');
    expect(row().find((x) => x.ref !== r.ref).status).toBe('Placed');
  });
for (const [name, status, view] of [['Paid', 'Paid', 'done'], ['Cancelled', 'Cancelled', 'cancelled'], ['Expired', 'Expired', 'expired'], ['a word with a typing mistake', 'paid ', 'unsaved']])
  test(`W2b: the owner sets ${name}, then she taps "I've paid": the right screen, no pay button`, async ({ page, request }) => {
    await place(page, request);
    await owner((rows, head) => (rows[1][head.indexOf('status')] = status));
    await id(page, 'ive-paid').click();
    await expect(id(page, 'order-screen')).toHaveAttribute('data-view', view, { timeout: 15_000 });
    await noWayToPay(page);
    expect(await saysThanks(page)).toBe(view === 'done');
    expect(row()[0].status).toBe(status);
  });
test('W2c: the owner deletes the row: no thank-you; and a total changed in the Sheet never changes the page', async ({ page, request }) => {
  const r = await place(page, request);
  await owner((rows, head) => (rows[1][head.indexOf('total')] = 1));
  await page.reload();
  await expect(id(page, 'ive-paid')).toBeVisible();
  await settled(page);
  expect((await amountsOf(page)).inLink).toBe(r.total);
  await owner((rows) => rows.splice(1, 1));
  await id(page, 'ive-paid').click();
  await expect(id(page, 'order-screen')).toHaveAttribute('data-view', 'unsaved', { timeout: 15_000 });
  expect(await saysThanks(page)).toBe(false);
});
