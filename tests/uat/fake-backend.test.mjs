// Proves the local fake Apps Script behaves like production Code.gs (kit v4).
// Runs with Node's built-in test runner, no dependencies:   node --test tests/uat/
// The fake runs the real apps-script/Code.gs; a tiny stub serves /pricing.json so the
// server-side price re-check is exercised without starting the site.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFake } from '../../scripts/uat/fake-apps-script.mjs';

const PRICING = {
  products: [
    { slug: 'rakhi-a', price: 179, discountPercent: 0, status: 'available' },
    { slug: 'rakhi-b', price: 250, discountPercent: 10, status: 'available' }, // ceil(225) = 225
  ],
  coupons: { autoOrderValue: [{ minSubtotal: 500, percentOff: 5 }] },
  shipping: { flat: 60, freeAbove: 999 },
};
let site, fake, base, dataDir;
before(async () => {
  site = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(PRICING));
  });
  await new Promise((ok) => site.listen(0, '127.0.0.1', ok));
  dataDir = mkdtempSync(join(tmpdir(), 'tk-fake-'));
  fake = createFake({ siteUrl: `http://127.0.0.1:${site.address().port}`, dataDir, offline: true });
  await fake.listen(0);
  base = `http://127.0.0.1:${fake.server.address().port}`;
});
after(async () => {
  await fake.close();
  site.close();
  rmSync(dataDir, { recursive: true, force: true });
});

const order = (over = {}) => ({
  ref: `TK-0101-${Math.random().toString(16).slice(2, 6).toUpperCase()}`,
  createdAt: '2026-08-01T10:15:00.000Z',
  items: [{ slug: 'rakhi-a', name: 'Rakhi A', price: 179, qty: 2 }],
  itemCount: 2,
  subtotal: 358,
  coupon: null,
  shipping: 60,
  payable: 418, // 358 + 60 flat shipping
  customer: { name: 'UAT Tester', phone: '9000000001', address: '12 Test Lane, Kothrud', city: 'Pune', state: 'Maharashtra', pincode: '411038' },
  ...over,
});
const post = async (body) => {
  const r = await fetch(`${base}/exec`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const state = async () => (await fetch(`${base}/api/state`)).json();
const reset = () => fetch(`${base}/__reset`, { method: 'POST' });

test('valid order: one row with the real headers, verified total matches, owner email sent', async () => {
  await reset();
  const o = order();
  assert.deepEqual((await post(o)).json, { ok: true });
  const s = await state();
  assert.equal(s.orders.length, 1);
  assert.deepEqual(s.headers.slice(0, 3), ['Timestamp', 'Order Ref', 'Items']);
  const row = s.orders[0];
  assert.equal(row['Order Ref'], o.ref);
  assert.equal(Number(row['Verified Total']), 418);
  assert.equal(row['Match?'], 'YES');
  assert.equal(row.Status, 'NEW');
  assert.equal(row.Timestamp, '01 Aug 2026, 03:45 PM'); // IST
  assert.equal(s.outbox.length, 1);
  assert.match(s.outbox[0].subject, new RegExp(o.ref));
});

test('tampered total is caught: MISMATCH in the sheet and a warning in the email subject', async () => {
  await reset();
  await post(order({ payable: 1 }));
  const s = await state();
  assert.equal(s.orders[0]['Match?'], 'MISMATCH');
  assert.match(s.outbox[0].subject, /⚠/);
});

test('discount (ceil), coupon tier and free shipping are re-derived from pricing.json', async () => {
  await reset();
  // 3 × rakhi-b at 225 = 675 → 5 % coupon → ceil(641.25) = 642 → shipping 60 → 702
  await post(order({ items: [{ slug: 'rakhi-b', name: 'Rakhi B', price: 225, qty: 3 }], subtotal: 675, payable: 702 }));
  assert.equal((await state()).orders[0]['Match?'], 'YES');
});

test('honeypot: a filled company field records nothing', async () => {
  await reset();
  assert.deepEqual((await post(order({ company: 'Bot Inc' }))).json, { ok: true });
  assert.equal((await state()).orders.length, 0);
});

test('validation rejects junk without touching the sheet or the inbox', async () => {
  await reset();
  for (const bad of [order({ customer: { ...order().customer, phone: '12345' } }), order({ items: [] }), order({ subtotal: 0 }), '{not json'])
    assert.equal((await post(bad)).json.ok, false);
  const s = await state();
  assert.equal(s.orders.length, 0);
  assert.equal(s.outbox.length, 0);
});

test('claim-paid: NEW → CLAIMED PAID for that order only; unknown ref refused', async () => {
  await reset();
  const a = order();
  const b = order();
  await post(a);
  await post(b);
  await post({ action: 'claim-paid', ref: a.ref });
  let s = await state();
  assert.equal(s.orders.find((r) => r['Order Ref'] === a.ref).Status, 'CLAIMED PAID');
  assert.equal(s.orders.find((r) => r['Order Ref'] === b.ref).Status, 'NEW');
  assert.equal((await post({ action: 'claim-paid', ref: 'TK-0000-NOPE' })).json.ok, false);
});

test('oversized body is refused (1 MB)', async () => {
  assert.equal((await post('x'.repeat(1024 * 1024 + 10))).status, 413);
});

test('Devanagari names are accepted (known v1 issue: \\p{L} rejects vowel signs — see edge charter)', { todo: 'fix in checkout.ts NAME_RE + Code.gs validateOrder together' }, async () => {
  await reset();
  const r = await post(order({ customer: { ...order().customer, name: 'सुहास जयभाये' } }));
  assert.equal(r.json.ok, true);
});
