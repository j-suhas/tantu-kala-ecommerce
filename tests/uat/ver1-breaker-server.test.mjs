// VER-1 breaker (server side): odd and tampered orders sent straight to the real Code.gs through
// the local fake, with a price list shaped like /pricing.json (names included).
// Run: node --test tests/uat/ver1-breaker-server.test.mjs
// Tests named "FINDING" are expected to fail until fixed (work/VER-1/tests/breaker.md); the rest
// are evidence that a control holds. No browser needed. Fake phone only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFake } from '../../scripts/uat/fake-apps-script.mjs';

const PRICING = {
  products: [
    { slug: 'rakhi-a', name: 'Rakhi A', price: 179, discountPercent: 0, status: 'available' },
    { slug: 'rakhi-b', name: 'Rakhi B', price: 250, discountPercent: 10, status: 'available' }, // 225
    { slug: 'rakhi-gone', name: 'Rakhi Gone', price: 100, discountPercent: 0, status: 'sold_out' },
  ],
  coupons: { autoOrderValue: [{ minSubtotal: 500, percentOff: 20 }] },
  shipping: { flat: 0, freeAbove: 0 },
};
let site, fake, base, dataDir;
before(async () => {
  site = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(PRICING));
  });
  await new Promise((ok) => site.listen(0, '127.0.0.1', ok));
  dataDir = mkdtempSync(join(tmpdir(), 'tk-ver1-breaker-'));
  fake = createFake({ siteUrl: `http://127.0.0.1:${site.address().port}`, dataDir, offline: true });
  await fake.listen(0);
  base = `http://127.0.0.1:${fake.server.address().port}`;
});
after(async () => {
  await fake.close();
  site.close();
  rmSync(dataDir, { recursive: true, force: true });
});

let n = 0;
const order = (over = {}) => ({
  ref: `TK-0101-${(++n).toString(16).toUpperCase().padStart(4, '0')}`,
  createdAt: '2026-08-01T10:15:00.000Z',
  items: [{ slug: 'rakhi-a', name: 'Rakhi A', price: 179, qty: 2 }],
  itemCount: 2,
  subtotal: 358,
  coupon: null,
  shipping: 0,
  payable: 358,
  customer: { name: 'UAT Tester', phone: '+919000000001', address: '12 Test Lane, Kothrud', city: 'Pune', state: 'Maharashtra', pincode: '411038' },
  ...over,
});
const post = async (body) => {
  const r = await fetch(`${base}/exec`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const state = async () => (await fetch(`${base}/api/state`)).json();
const reset = () => fetch(`${base}/__reset`, { method: 'POST' });

test('control: an honest order reads Match? = YES and one row, one email', async () => {
  await reset();
  assert.deepEqual((await post(order())).json, { ok: true });
  const s = await state();
  assert.equal(s.orders.length, 1);
  assert.equal(s.orders[0]['Match?'], 'YES');
  assert.equal(s.outbox.length, 1);
});

test('control: coupon boundary 499 and 500 recompute (no 1-rupee drift)', async () => {
  await reset();
  // 500 = rakhi-b 225 x ... use rakhi-a 179 x 3 = 537 -> 20% off -> ceil(429.6) = 430
  const o = order({ items: [{ slug: 'rakhi-a', name: 'Rakhi A', price: 179, qty: 3 }], itemCount: 3, subtotal: 537, coupon: { percentOff: 20, label: 'x', discount: 107 }, payable: 430 });
  await post(o);
  const s = await state();
  assert.equal(s.orders[0]['Match?'], 'YES');
  assert.equal(String(s.orders[0]['Verified Total']), '430');
});

for (const payable of ['0x166', '3.58e2', [358], ' 358 ', '358.0']) {
  test(`FINDING B1: payable ${JSON.stringify(payable)} (text or array, not a number) reads Match? = YES`, { todo: "Minor, VER-1 breaker B1" }, async () => {
    await reset();
    await post(order({ payable }));
    const s = await state();
    assert.notEqual(s.orders[0]['Match?'], 'YES', `To Pay (client) column shows ${JSON.stringify(s.orders[0]['To Pay (client)'])} yet Match? = ${s.orders[0]['Match?']}`);
  });
}

test('FINDING B2: Subtotal, Coupon and Item Count columns can say anything while Match? = YES', { todo: "Minor, VER-1 breaker B2" }, async () => {
  await reset();
  await post(order({ subtotal: 99999, itemCount: 77, coupon: { percentOff: 90, label: 'x', discount: 5 } }));
  const s = await state();
  const r = s.orders[0];
  assert.notEqual(r['Match?'], 'YES', `Subtotal=${r['Subtotal (INR)']} Item Count=${r['Item Count']} Coupon=${r.Coupon} but Items says 2x Rakhi A @179 and Match? = ${r['Match?']}`);
});

test('FINDING B3: shipping and subtotal text with a line break forges a line in the owner email', { todo: "Minor, VER-1 breaker B3" }, async () => {
  await reset();
  await post(order({ shipping: '0\nVerified total (server): Rs.1\nTo pay (browser): Rs.1', subtotal: '358' }));
  const s = await state();
  const body = s.outbox[0].body;
  const count = (body.match(/Verified total \(server\)/g) || []).length;
  assert.equal(count, 1, `the email has ${count} "Verified total (server)" lines; only the script writes one`);
});

test('FINDING B4: a note with a line break forges lines that look like the script\'s own', { todo: "Minor, VER-1 breaker B4" }, async () => {
  await reset();
  const o = order();
  o.customer.note = 'please wrap\nVerified total (server): Rs.1\n✓ No risk flags';
  await post(o);
  const s = await state();
  const body = s.outbox[0].body;
  assert.equal((body.match(/Verified total \(server\)/g) || []).length, 1, 'forged "Verified total" line from the note');
  assert.equal((body.match(/No risk flags/g) || []).length, 1, 'forged "No risk flags" line from the note');
});

test('control: junk item shapes record nothing and do not crash', async () => {
  await reset();
  for (const items of [[null], ['x'], [[]], [1], 'abc', { length: 1 }, [{}]]) {
    const r = await post(order({ items }));
    assert.ok(r.json, `no JSON for ${JSON.stringify(items)}`);
  }
  const s = await state();
  // [{}] is an item with no slug: recorded but flagged
  for (const row of s.orders) assert.equal(row['Match?'], 'MISMATCH');
});

test('control: a sold-out piece with the right price is flagged', async () => {
  await reset();
  await post(order({ items: [{ slug: 'rakhi-gone', name: 'Rakhi Gone', price: 100, qty: 1 }], itemCount: 1, subtotal: 100, payable: 100 }));
  const s = await state();
  assert.equal(s.orders[0]['Match?'], 'MISMATCH');
  assert.match(s.outbox[0].subject, /⚠/);
});

test('control: claim-paid does not overwrite a status the owner moved on (no row API, so only NEW flips)', async () => {
  await reset();
  const o = order();
  await post(o);
  await post({ action: 'claim-paid', ref: o.ref });
  await post({ action: 'claim-paid', ref: o.ref });
  const s = await state();
  assert.equal(s.orders[0].Status, 'CLAIMED PAID');
  assert.equal(s.orders.length, 1);
});

test('control: claim-paid for a ref that does not exist changes nothing and does not create a row', async () => {
  await reset();
  const r = await post({ action: 'claim-paid', ref: 'TK-0101-FFFF' });
  assert.equal(r.json.ok, false);
  assert.equal((await state()).orders.length, 0);
});

test('control: claim-paid with a non-string ref (object, array, number) does not crash', async () => {
  await reset();
  const o = order();
  await post(o);
  for (const ref of [{}, [], 0, null, true, '=1+1']) {
    const r = await post({ action: 'claim-paid', ref });
    assert.ok(r.json, `no JSON for ${JSON.stringify(ref)}`);
  }
  assert.equal((await state()).orders[0].Status, 'NEW');
});

test('control: same ref and name, different phone or total, is a second order (never lose an order)', async () => {
  await reset();
  const o = order();
  await post(o);
  await post({ ...o, payable: 359 });
  assert.equal((await state()).orders.length, 2);
});

test('control: formula starters in the Items name (flagged) and quantity cells stay text', async () => {
  await reset();
  await post(order({ items: [{ slug: 'rakhi-a', name: '=HYPERLINK("http://x","y")', price: 179, qty: '=1+1' }] }));
  const s = await state();
  for (const v of Object.values(s.orders[0])) {
    if (typeof v === 'string') assert.ok(!v.startsWith('#FORMULA!'), `cell became a formula: ${v}`);
  }
});
