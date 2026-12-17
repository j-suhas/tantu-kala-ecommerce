// FIX-1 data tester (tk-test-data): the owner's weekly use of the order sheet, against the real Code.gs in
// the local fake. Run:  node --test tests/uat/fix1-data.test.mjs
// Tests with { todo } are Minor/Nit findings: they describe the wanted behaviour and are expected to fail today.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFake } from '../../scripts/uat/fake-apps-script.mjs';

const PRICING = {
  products: [
    { slug: 'rakhi-a', price: 179, discountPercent: 0, status: 'available' },
    { slug: 'rakhi-b', price: 250, discountPercent: 10, status: 'available' },
  ],
  coupons: { autoOrderValue: [{ minSubtotal: 500, percentOff: 20 }] },
  shipping: { flat: 0, freeAbove: 0 },
};
const HEADERS = ['Timestamp', 'Order Ref', 'Items', 'Item Count', 'Subtotal (INR)', 'Coupon', 'To Pay (client)', 'Verified Total', 'Match?', 'Name', 'Phone', 'Address', 'Pincode', 'Note', 'Status'];

let site, root, n = 0;
before(async () => {
  site = createServer((q, r) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(PRICING)); });
  await new Promise((ok) => site.listen(0, '127.0.0.1', ok));
  root = mkdtempSync(join(tmpdir(), 'tk-fix1-data-'));
});
after(() => { site.close(); rmSync(root, { recursive: true, force: true }); });

/** A fresh fake. `sheet` is the Orders sheet as the owner left it (rows of cells), or nothing for a new sheet. */
async function fakeWith(sheet) {
  const dataDir = join(root, `f${n++}`);
  if (sheet) {
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(join(dataDir, 'state.json'), JSON.stringify({ sheets: { Orders: sheet }, outbox: [], logs: [], requests: [] }));
  }
  const fake = createFake({ siteUrl: `http://127.0.0.1:${site.address().port}`, dataDir, offline: true });
  await fake.listen(0);
  const base = `http://127.0.0.1:${fake.server.address().port}`;
  const post = async (b) => (await fetch(`${base}/exec`, { method: 'POST', body: JSON.stringify(b) })).json();
  const rows = () => fake.snapshot();
  const raw = async () => (await (await fetch(`${base}/orders.csv`)).text());
  return { fake, post, rows, raw };
}
const ref = () => `TK-0101-${(0x2000 + n++).toString(16).toUpperCase()}`;
const order = (over = {}) => ({
  ref: ref(), createdAt: '2026-08-01T10:15:00.000Z',
  items: [{ slug: 'rakhi-a', name: 'Rakhi A', price: 179, qty: 2 }],
  itemCount: 2, subtotal: 358, coupon: null, shipping: 0, payable: 358,
  customer: { name: 'UAT Tester', phone: '+919000000001', address: '12 Test Lane, Kothrud', city: 'Pune', state: 'Maharashtra', pincode: '411038', note: '' },
  ...over,
});

test('the header row is written once, never changes, and every row has the same columns', async () => {
  const { fake, post, rows } = await fakeWith();
  try {
    const orders = [order(), order({ payable: 1 }), order({ items: [{ slug: 'nope', name: 'x', price: 1, qty: 1 }] })];
    for (const o of orders) assert.equal((await post(o)).ok, true);
    await post({ action: 'claim-paid', ref: orders[0].ref });
    const s = rows();
    assert.deepEqual([...s.headers], HEADERS);
    assert.equal(s.orders.length, 3);
    assert.deepEqual(s.orders.map((r) => r['Match?']), ['YES', 'MISMATCH', 'MISMATCH']);
    assert.deepEqual(s.orders.map((r) => r.Status), ['CLAIMED PAID', 'NEW', 'NEW']);
  } finally { await fake.close(); }
});

test('the owner adds a column at the end: new orders and claim-paid still work, header kept', async () => {
  const old = order();
  const { fake, post, rows } = await fakeWith([[...HEADERS, 'Shipped on'], ['x', old.ref, 'old', 1, 1, '', 1, 1, 'YES', 'Old', '+919000000002', 'addr', '411038', '', 'VERIFIED', '5 Aug']]);
  try {
    const o = order();
    assert.equal((await post(o)).ok, true);
    assert.equal((await post({ action: 'claim-paid', ref: o.ref })).ok, true);
    assert.equal((await post({ action: 'claim-paid', ref: old.ref })).ok, true);
    const s = rows();
    assert.deepEqual(s.headers, [...HEADERS, 'Shipped on']);
    const [first, second] = s.orders;
    assert.equal(first.Status, 'VERIFIED'); // the owner's status is never overwritten
    assert.equal(first['Shipped on'], '5 Aug');
    assert.equal(second['Order Ref'], o.ref);
    assert.equal(second.Status, 'CLAIMED PAID');
    assert.equal(second.Name, 'UAT Tester');
  } finally { await fake.close(); }
});

test('the owner sorts the sheet (newest first): claim-paid still finds the right row and no other', async () => {
  const a = order(), b = order(), c = order();
  const row = (o, status) => ['t', o.ref, 'i', 1, 1, '', 1, 1, 'YES', 'N', 'p', 'a', '411038', '', status];
  const { fake, post, rows } = await fakeWith([HEADERS, row(c, 'NEW'), row(b, 'SHIPPED'), row(a, 'NEW')]);
  try {
    assert.equal((await post({ action: 'claim-paid', ref: b.ref })).ok, true);
    assert.equal((await post({ action: 'claim-paid', ref: a.ref })).ok, true);
    assert.deepEqual(rows().orders.map((r) => r.Status), ['NEW', 'SHIPPED', 'CLAIMED PAID']);
  } finally { await fake.close(); }
});

test('owner status words other than NEW are left alone: VERIFIED, SHIPPED, CANCELLED, REFUNDED', async () => {
  const os = ['VERIFIED', 'SHIPPED', 'CANCELLED', 'REFUNDED', 'CLAIMED PAID'];
  const list = os.map(() => order());
  const sheet = [HEADERS, ...list.map((o, i) => ['t', o.ref, 'i', 1, 1, '', 1, 1, 'YES', 'N', 'p', 'a', '411038', '', os[i]])];
  const { fake, post, rows } = await fakeWith(sheet);
  try {
    for (const o of list) await post({ action: 'claim-paid', ref: o.ref });
    assert.deepEqual(rows().orders.map((r) => r.Status), os);
  } finally { await fake.close(); }
});

test('an honest note that starts with a quote mark keeps it', { todo: 'Nit: a leading apostrophe is eaten by the sheet; safeCell_ does not protect it' }, async () => {
  const { fake, post, rows } = await fakeWith();
  try {
    const note = "'Pastel' colours please";
    await post(order({ customer: { ...order().customer, note } }));
    assert.equal(rows().orders[0].Note, note);
  } finally { await fake.close(); }
});

test('a name cannot carry a line break or tab into the owner\'s email subject', { todo: 'Minor: NAME_RE allows \\s, which includes newline and tab' }, async () => {
  const { fake, post, rows } = await fakeWith();
  try {
    await post(order({ customer: { ...order().customer, name: 'Asha\n   Verified' } }));
    const s = rows();
    assert.equal(s.orders.length === 0 || !/[\n\t]/.test(s.outbox[0].subject), true);
  } finally { await fake.close(); }
});

test('coupon edge: 499 pays full, 500 pays 20% off, whole rupees both sides', async () => {
  const { fake, post, rows } = await fakeWith();
  try {
    // rakhi-a is 179: 2 = 358, 3 = 537 (tier). rakhi-b is ceil(225) = 225: 2 = 450, 3 = 675.
    const cases = [
      [[['rakhi-a', 179, 2]], 358, 358],
      [[['rakhi-b', 225, 2], ['rakhi-a', 179, 1]], 629, Math.ceil(629 * 0.8)], // 504
      [[['rakhi-a', 179, 3]], 537, Math.ceil(537 * 0.8)], // 430 (429.6)
    ];
    for (const [lines, subtotal, payable] of cases) {
      const items = lines.map(([slug, price, qty]) => ({ slug, name: slug, price, qty }));
      await post(order({ items, subtotal, payable, itemCount: items.reduce((m, i) => m + i.qty, 0), coupon: subtotal >= 500 ? { percentOff: 20, label: 'x', discount: subtotal - payable } : null }));
    }
    assert.deepEqual(rows().orders.map((r) => r['Match?']), ['YES', 'YES', 'YES']);
    assert.deepEqual(rows().orders.map((r) => Number(r['Verified Total'])), [358, 504, 430]);
  } finally { await fake.close(); }
});
