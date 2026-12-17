// SD-1 data tester: what Code.gs records for an order, through the local fake (real Code.gs).
// "sd1-data-F2/F3" fail today and pass once fixed: the order is refused, or the sheet row does
// not say Match? = YES. The other test passes today.
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFake } from '../scripts/uat/fake-apps-script.mjs';

const PRICING = {
  products: [
    { slug: 'uat-a', price: 200, discountPercent: 0, status: 'available' },
    { slug: 'uat-sold', price: 300, discountPercent: 0, status: 'sold_out' },
  ],
  coupons: { autoOrderValue: [{ minSubtotal: 500, percentOff: 20 }] },
  shipping: { flat: 0, freeAbove: 0 },
};

const order = (over = {}) => ({
  ref: 'TK-0101-AAAA',
  createdAt: '2026-08-01T10:15:00.000Z',
  items: [{ slug: 'uat-a', name: 'UAT A', price: 200, qty: 1 }],
  itemCount: 1,
  subtotal: 200,
  coupon: null,
  shipping: 0,
  payable: 200,
  customer: { name: 'UAT Tester', phone: '+919000000001', address: '12 Test Lane, Kothrud', city: 'Pune', state: 'Maharashtra', pincode: '411038' },
  ...over,
});

let site, fake, base, dataDir;
beforeAll(async () => {
  site = createServer((req, res) => res.end(JSON.stringify(PRICING)));
  await new Promise((ok) => site.listen(0, '127.0.0.1', ok));
  dataDir = mkdtempSync(join(tmpdir(), 'tk-sd1-'));
  fake = createFake({ siteUrl: `http://127.0.0.1:${site.address().port}`, dataDir, offline: true });
  await fake.listen(0);
  base = `http://127.0.0.1:${fake.server.address().port}`;
});
afterAll(async () => {
  await fake.close();
  site.close();
  rmSync(dataDir, { recursive: true, force: true });
});

const post = async (body) => (await fetch(`${base}/exec`, { method: 'POST', body: JSON.stringify(body) })).json();
const reset = () => fetch(`${base}/__reset`, { method: 'POST' });

/** True when the order is accepted AND the sheet tells the owner the money checks out. */
async function recordedAsGood(body) {
  await reset();
  const res = await post(body);
  return res.ok === true && fake.snapshot().orders.at(-1)?.['Match?'] === 'YES';
}

describe('sd1-data order record', () => {
  test('sd1-data-F2: an order for a sold-out product is not recorded as a clean order', async () => {
    const good = await recordedAsGood(
      order({ items: [{ slug: 'uat-sold', name: 'UAT Sold', price: 300, qty: 1 }], subtotal: 300, payable: 300 }),
    );
    expect(good).toBe(false);
  });

  test.each([
    ['a listed item that is not in the price list is not charged', [
      { slug: 'uat-a', name: 'UAT A', price: 200, qty: 1 },
      { slug: 'uat-none', name: 'UAT Big Set', price: 999, qty: 3 },
    ], 200],
    ['a negative quantity cancels the price of another item', [
      { slug: 'uat-sold', name: 'UAT Sold', price: 300, qty: 2 },
      { slug: 'uat-a', name: 'UAT A', price: 200, qty: -2 },
    ], 200],
    ['a decimal quantity', [{ slug: 'uat-a', name: 'UAT A', price: 200, qty: 1.5 }], 300],
  ])('sd1-data-F3: no Match? YES when %s', async (_label, items, payable) => {
    expect(await recordedAsGood(order({ items, subtotal: payable, payable }))).toBe(false);
  });

  test('claim-paid never overwrites a status the owner has moved on', async () => {
    await reset();
    await post(order());
    // The owner edits the Status cell; the fake has no edit API, so edit its stored state.
    const { createFake: make } = await import('../scripts/uat/fake-apps-script.mjs');
    const { readFileSync, writeFileSync } = await import('node:fs');
    const file = join(dataDir, 'state.json');
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    saved.sheets.Orders[1][saved.sheets.Orders[0].indexOf('Status')] = 'VERIFIED';
    writeFileSync(file, JSON.stringify(saved));
    const second = make({ siteUrl: '', dataDir, offline: true });
    await second.listen(0);
    const url = `http://127.0.0.1:${second.server.address().port}/exec`;
    const res = await (await fetch(url, { method: 'POST', body: JSON.stringify({ action: 'claim-paid', ref: 'TK-0101-AAAA' }) })).json();
    expect(res.ok).toBe(true);
    expect(second.snapshot().orders[0].Status).toBe('VERIFIED');
    await second.close();
  });
});
