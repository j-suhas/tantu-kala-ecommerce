// tk-test-data exploratory probe (VER-1). Not a test: prints what the real Code.gs does in the local fake.
// Run:  node work/VER-1/tests/probe-data.mjs
import { createServer } from 'node:http';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFake } from '../../../scripts/uat/fake-apps-script.mjs';

const CATALOG = JSON.parse(readFileSync('src/data/products.json', 'utf8'));
const unit = (p) => Math.ceil(p.price * (1 - (p.discountPercent ?? 0) / 100));
const A = CATALOG.filter((p) => p.status === 'available' && Number.isFinite(p.price));
const MTO = CATALOG.find((p) => p.status === 'made_to_order');
const PRICING = {
  products: CATALOG.map((p) => ({ slug: p.slug, price: Number.isFinite(p.price) ? p.price : 0, discountPercent: p.discountPercent ?? 0, status: Number.isFinite(p.price) ? p.status : 'sold_out' })),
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
const line = (p, q) => ({ slug: p.slug, name: p.name, price: unit(p), qty: q });
const order = (items, over = {}) => {
  const sub = items.reduce((s, i) => s + i.price * i.qty, 0);
  const pay = sub >= 500 ? Math.ceil(sub * 0.8) : sub;
  return {
    ref: `TK-2012-${(0x2000 + n++).toString(16).toUpperCase()}`, createdAt: new Date().toISOString(), items,
    itemCount: items.reduce((s, i) => s + i.qty, 0), subtotal: sub,
    coupon: sub >= 500 ? { percentOff: 20, label: '20% off', discount: sub - pay } : null, shipping: 0, payable: pay,
    customer: { name: 'UAT Probe', phone: '+919000000001', address: '12 UAT Lane, Kothrud', city: 'Pune', state: 'Maharashtra', pincode: '411038', note: '' },
    ...over,
  };
};
const out = (...a) => console.log(...a);
const row = async () => (await state()).orders.at(-1);

out('--- honest order, full email ---');
await reset();
await post(order([line(A[0], 2), line(A[1], 1), line(A[2], 1)], { signals: { ua: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) Chrome/120', lang: 'en-IN', tz: 'Asia/Kolkata', screen: '360x800', fillMs: 45000, entryRef: '', utm: '', landing: '/' } }));
let s = await state();
out(s.outbox[0].subject);
out(s.outbox[0].body);

out('--- price re-check cases (Match? | Verified | flags in subject) ---');
const cases = {
  honest: order([line(A[0], 2)]),
  staleLowPrice: order([{ ...line(A[0], 2), price: 1 }]),
  unknownSlug: order([{ slug: 'nope', name: 'Nope', price: 100, qty: 1 }]),
  soldOut: order([{ ...line(CATALOG.find((p) => p.slug === 'pastel-flower-rakhi-blue'), 1), price: 100 }]),
  madeToOrder: MTO ? order([line(MTO, 1)]) : null,
  qty1001: order([line(A[0], 1001)]),
  qty0: order([line(A[0], 0)], { subtotal: 5 }),
  qtyNeg: order([line(A[0], -1)], { subtotal: 5, payable: 5 }),
  qtyFrac: order([line(A[0], 2.5)]),
  coupon499: order([line(A[0], 1), line(A[1], 1), line(A[2], 1)]),
  couponOffByOne: order([line(A[0], 4)], { payable: 520 }),
  payableString: order([line(A[0], 2)], { payable: String(unit(A[0]) * 2) }),
  payable1: order([line(A[0], 2)], { payable: 1 }),
};
for (const [k, v] of Object.entries(cases)) {
  if (!v) { out(k.padEnd(16), '(none in catalog)'); continue; }
  await reset();
  const r = await post(v);
  const rw = await row();
  const sj = (await state()).outbox[0]?.subject ?? '(no email)';
  out(k.padEnd(16), r.ok, '|', rw && [rw['To Pay (client)'], rw['Verified Total'], rw['Match?']].join(' / '), '|', sj, r.error ?? '');
}

out('--- sheet work by the owner: sort + added column + status words, then claim-paid ---');
await reset();
const o1 = order([line(A[0], 1)]); const o2 = order([line(A[1], 1)]);
await post(o1); await post(o2);
out('claim 1:', JSON.stringify(await post({ action: 'claim-paid', ref: o1.ref })));
out('claim 1 again:', JSON.stringify(await post({ action: 'claim-paid', ref: o1.ref })));
out('claim unknown ref:', JSON.stringify(await post({ action: 'claim-paid', ref: 'TK-0000-0000' })));
s = await state();
out(s.orders.map((r) => `${r['Order Ref']} ${r.Status}`));

await fake.close(); site.close(); rmSync(dir, { recursive: true, force: true });
