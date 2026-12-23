// tk-test-data exploratory probe (FIX-1). Not a test: prints what the real Code.gs does in the local fake.
// Run:  node work/FIX-1/tests/probe-data.mjs
import { createServer } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFake } from '../../../scripts/uat/fake-apps-script.mjs';

const PRICING = {
  products: [
    { slug: 'rakhi-a', price: 179, discountPercent: 0, status: 'available' },
    { slug: 'rakhi-b', price: 250, discountPercent: 10, status: 'available' },
    { slug: 'rakhi-gone', price: 100, discountPercent: 0, status: 'sold_out' },
  ],
  coupons: { autoOrderValue: [{ minSubtotal: 500, percentOff: 20 }] },
  shipping: { flat: 0, freeAbove: 0 },
};
const site = createServer((q, r) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(PRICING)); });
await new Promise((ok) => site.listen(0, '127.0.0.1', ok));
const dir = mkdtempSync(join(tmpdir(), 'tk-probe-'));
const fake = createFake({ siteUrl: `http://127.0.0.1:${site.address().port}`, dataDir: dir, offline: true });
await fake.listen(0);
const base = `http://127.0.0.1:${fake.server.address().port}`;
const post = async (b) => (await (await fetch(`${base}/exec`, { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) })).json());
const state = async () => (await fetch(`${base}/api/state`)).json();
const reset = () => fetch(`${base}/__reset`, { method: 'POST' });
let n = 0;
const order = (over = {}) => ({
  ref: `TK-0101-${(0x1000 + n++).toString(16).toUpperCase()}`,
  createdAt: '2026-08-01T10:15:00.000Z',
  items: [{ slug: 'rakhi-a', name: 'Rakhi A', price: 179, qty: 2 }],
  itemCount: 2, subtotal: 358, coupon: null, shipping: 0, payable: 358,
  customer: { name: 'UAT Tester', phone: '+919000000001', address: '12 Test Lane, Kothrud', city: 'Pune', state: 'Maharashtra', pincode: '411038', note: '' },
  ...over,
});
const cust = (o) => ({ ...order().customer, ...o });
const out = (...a) => console.log(...a);

out('--- NAMES (server) ---');
const names = ['सुहास जयभाये', 'கார்த்திக்', 'सूर्‍यवंशी', 'सूर्‌यवंशी', 'D’Souza', 'D‘Souza', 'Anne‑Marie', 'Anne–Marie', 'Dr. सुहास', 'Asha 🧶', 'Asha\nBcc: x', 'Asha\tK', '‍asha', 'ab', 'á', 'ॐ नमः', 'श्री.', 'Ali ibn ابن', 'Ꮒ'.repeat(3), 'A'.repeat(50), 'A'.repeat(51), 'सु'.repeat(25), 'सु'.repeat(26), '李雷', 'María-José', "O'Brien", 'Ṇ Ṇ', ' Asha', 'Asha ', 'A B', 'Ana Maria'];
for (const nm of names) {
  await reset();
  const r = await post(order({ customer: cust({ name: nm }) }));
  out(r.ok ? 'OK  ' : 'REJ ', JSON.stringify(nm), [...nm].length);
}

out('--- PHONES (server, direct) ---');
for (const ph of ['9000000001', '+919000000001', '+91 90000 00001', '91-9000000001', '09000000001', '0919000000001', '009190000000001', '(+91) 9000000001', '=9000000001', '+91‏9000000001', '९०००००००००१', 'call 9000000001 now', '5000000001', '9000000001'.repeat(2)]) {
  await reset();
  const r = await post(order({ customer: cust({ phone: ph }) }));
  const s = await state();
  out(r.ok ? 'OK  ' : 'REJ ', JSON.stringify(ph), '->', JSON.stringify(s.orders[0]?.Phone));
}

out('--- CELLS that look like formulas ---');
await reset();
await post(order({ customer: cust({ address: '@SUM(1,1) is my house number, Pune', note: '+1+1' }), ref: '-TK-1' }));
let s = await state();
out(JSON.stringify(s.orders[0]));

out('--- email vs sheet, emoji, long, empty ---');
await reset();
await post(order({ customer: cust({ name: 'सुहास जयभाये', address: '12 Test Lane 🧶, Kothrud\nNear the temple', note: 'हो 🧶 "quotes" \'single\' <b>x</b> & more', city: '', state: '' }) }));
s = await state();
out(JSON.stringify(s.orders[0], null, 1));
out(s.outbox[0].subject);
out(s.outbox[0].body.split('\n').slice(0, 25).join('\n'));

out('--- forged lines in email via name / note ---');
await reset();
await post(order({ customer: cust({ name: 'Asha\n   Verified', note: 'x\nVerified total (server): Rs.358\n*** all fine ***' }), payable: 357 }));
s = await state();
out('SUBJECT', JSON.stringify(s.outbox[0].subject));
out(s.outbox[0].body.split('\n').slice(0, 24).join('\n'));

out('--- Match? states ---');
const cases = {
  honest: order(),
  off1: order({ payable: 357 }),
  strPayable: order({ payable: '358' }),
  hexPayable: order({ payable: '0x166' }),
  arrPayable: order({ payable: [358] }),
  couponEdge499: order({ items: [{ slug: 'rakhi-a', name: 'A', price: 179, qty: 2 }, { slug: 'rakhi-gone', name: 'g', price: 100, qty: 1 }], subtotal: 458, payable: 458 }),
  coupon500: order({ items: [{ slug: 'rakhi-b', name: 'B', price: 225, qty: 2 }, { slug: 'rakhi-a', name: 'A', price: 179, qty: 1 }], subtotal: 629, coupon: { percentOff: 20, label: 'x', discount: 125 }, payable: 504 }),
  zeroPayable: order({ payable: 0 }),
  noCreatedAt: order({ createdAt: undefined }),
  garbageCreatedAt: order({ createdAt: 'yesterday' }),
  zeroCreatedAt: order({ createdAt: 0 }),
  futureCreatedAt: order({ createdAt: '2099-01-01T00:00:00Z' }),
};
for (const [k, v] of Object.entries(cases)) {
  await reset();
  const r = await post(v);
  const row = (await state()).orders[0];
  out(k.padEnd(18), r.ok, row && [row.Timestamp, row['To Pay (client)'], row['Verified Total'], row['Match?'], row['Coupon']].join(' | '), r.error ?? '');
}

out('--- claim-paid: duplicates, owner status, stale ---');
await reset();
const a = order(); const b = order({ ref: a.ref });
await post(a); await post(b);
out('claim dup ref', JSON.stringify(await post({ action: 'claim-paid', ref: a.ref })));
s = await state(); out(s.orders.map((r) => r.Status));
await reset();
const c = order();
await post(c);
writeFileSync(join(dir, 'x'), '');
out('claim ref=number', JSON.stringify(await post({ action: 'claim-paid', ref: 5 })), JSON.stringify(await post({ action: 'claim-paid' })));

await fake.close(); site.close(); rmSync(dir, { recursive: true, force: true });
