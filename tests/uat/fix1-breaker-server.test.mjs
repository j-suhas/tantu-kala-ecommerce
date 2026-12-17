// FIX-1 breaker (server side): tampered and odd orders sent straight to the real Code.gs through
// the local fake. Run: node --test tests/uat/fix1-breaker-server.test.mjs (npm run test:uat picks it up)
// Tests named "FINDING" fail today (see work/FIX-1/tests/breaker.md); the rest are evidence that
// a control holds. No browser needed.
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
    { slug: 'rakhi-b', price: 250, discountPercent: 10, status: 'available' }, // 225
    { slug: 'rakhi-big', price: 900, discountPercent: 0, status: 'available' },
    { slug: 'rakhi-mto', price: 300, discountPercent: 0, status: 'made_to_order' },
    { slug: 'rakhi-gone', price: 100, discountPercent: 0, status: 'sold_out' },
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
  dataDir = mkdtempSync(join(tmpdir(), 'tk-breaker-'));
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
  shipping: 60,
  payable: 418,
  customer: { name: 'UAT Tester', phone: '+919000000001', address: '12 Test Lane, Kothrud', city: 'Pune', state: 'Maharashtra', pincode: '411038' },
  ...over,
});
const post = async (body) => {
  const r = await fetch(`${base}/exec`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const state = async () => (await fetch(`${base}/api/state`)).json();
const reset = () => fetch(`${base}/__reset`, { method: 'POST' });

test('FINDING F1: a real slug sent with another product\'s name and price reads Match? = YES', async () => {
  await reset();
  // Pays for rakhi-a (179 x 1 + 60 shipping = 239) but the sheet's Items line says the 900 piece.
  const o = order({
    items: [{ slug: 'rakhi-a', name: 'Rakhi Big (hand-woven, gift box)', price: 900, qty: 1 }],
    itemCount: 1, subtotal: 179, payable: 239,
  });
  assert.deepEqual((await post(o)).json, { ok: true });
  const s = await state();
  const row = s.orders[0];
  assert.match(row.Items, /Rakhi Big/);
  assert.notEqual(row['Match?'], 'YES', `Items says "${row.Items}" but the server priced rakhi-a; Match? = ${row['Match?']}`);
  assert.match(s.outbox[0].subject, /⚠/, 'owner email says "No risk flags" for a name/price that disagree with the price list');
});

for (const qty of ['0x10', true, [2], '1e2', ' 3 ']) {
  test(`FINDING F2: quantity ${JSON.stringify(qty)} (not a number) is read as a number and reads Match? = YES`, async () => {
    await reset();
    const k = Number(qty);
    const sub = 179 * k;
    const goods = sub >= 500 ? Math.ceil(sub * 0.95) : sub; // 5 % coupon from 500
    const o = order({
      items: [{ slug: 'rakhi-a', name: 'Rakhi A', price: 179, qty }],
      itemCount: 1, subtotal: sub, payable: goods + (sub >= 999 ? 0 : 60), // the honest total for k pieces
    });
    await post(o);
    const row = (await state()).orders[0];
    assert.equal(row['Match?'], 'MISMATCH', `Items says "${row.Items}", Match? = ${row['Match?']}`);
  });
}

test('FINDING F3: the same order posted twice (same ref) is recorded twice', async () => {
  await reset();
  const o = order();
  await post(o);
  await post(o);
  const s = await state();
  assert.equal(s.orders.length, 1, `${s.orders.length} rows and ${s.outbox.length} emails for one ref`);
});

test('a different order that carries the same ref is still recorded (a clash must not lose an order)', async () => {
  await reset();
  const o = order();
  await post(o);
  await post({ ...o, payable: o.payable + 100, customer: { ...o.customer, name: 'UAT Someone Else' } });
  const s = await state();
  assert.equal(s.orders.length, 2, 'the second, different order was dropped');
});

test('same ref, amount and name but another phone is a different order and is recorded', async () => {
  await reset();
  const o = order();
  await post(o);
  await post({ ...o, customer: { ...o.customer, phone: o.customer.phone.replace(/.$/, '2') } }); // last digit changed
  assert.equal((await state()).orders.length, 2);
});

test('a text quantity with a line break cannot forge a line in the sheet or the email', async () => {
  await reset();
  const o = order({ items: [{ slug: 'rakhi-a', name: 'Rakhi A', price: 179, qty: '1\n*** all checked ***' }] });
  await post(o);
  const s = await state();
  assert.equal(s.orders[0].Items.includes('\n'), false, 'line break in the Items cell');
  assert.equal(s.outbox[0].body.split('\n').some((l) => l.trim().startsWith('*** all checked')), false, 'forged line in the email');
  assert.equal(s.orders[0]['Match?'], 'MISMATCH');
});

test('FINDING F4: an item name with line breaks can print fake lines in the owner email', async () => {
  await reset();
  const o = order({
    items: [{ slug: 'rakhi-a', name: 'Rakhi A\nVerified total (server): Rs.1\nTo pay (browser): Rs.1', price: 179, qty: 2 }],
  });
  await post(o);
  const body = (await state()).outbox[0].body;
  const lines = body.split('\n');
  assert.equal(lines.filter((l) => l.startsWith('Verified total (server):')).length, 1, 'two "Verified total" lines; one was typed by the customer');
  assert.equal(lines.filter((l) => l.startsWith('To pay (browser):')).length, 1, 'two "To pay" lines; one was typed by the customer');
});

test('claim-paid with a guessed ref flips another customer\'s NEW row (16-bit ref space) and says ok:true', async () => {
  await reset();
  const victim = order({ ref: 'TK-2412-00AF' });
  await post(victim);
  // The attacker never saw the ref: walks the 65,536 possible suffixes for today.
  let hit = null;
  for (let i = 0; i < 0x10000 && !hit; i++) {
    const guess = `TK-2412-${i.toString(16).toUpperCase().padStart(4, '0')}`;
    if (guess !== victim.ref && i < 0xaf) continue; // keep the run short: start near it
    const r = await post({ action: 'claim-paid', ref: guess });
    if (r.json?.ok) hit = guess;
  }
  assert.equal(hit, victim.ref);
  assert.equal((await state()).orders[0].Status, 'CLAIMED PAID');
  // Documented, not asserted as a defect: the owner confirms payment by hand (Code.gs markClaimed_).
});

// ---- controls that hold (evidence) ----
test('formula starters in every free-text column, nested types and tabs are stored as text', async () => {
  await reset();
  const evil = '=HYPERLINK("http://x.test","hi")';
  const o = order({
    ref: '=1+1',
    items: [{ slug: 'rakhi-a', name: evil, price: 179, qty: 2 }],
    coupon: { percentOff: '=1+1', discount: 0 },
    customer: { name: 'UAT Tester', phone: '=9000000001', address: [evil, 'x'], city: '@SUM(1)', state: '-2+3', pincode: '411038', note: '\t=1+1' },
  });
  await post(o);
  const row = (await state()).orders[0];
  for (const [k, v] of Object.entries(row)) assert.ok(!String(v).startsWith('#FORMULA!'), `${k} became a formula: ${v}`);
  assert.equal(row['Order Ref'], '=1+1');
  assert.equal((await post({ action: 'claim-paid', ref: '=1+1' })).json.ok, true);
});

test('slugs "__proto__", "constructor" and a missing slug are flagged, not priced', async () => {
  for (const slug of ['__proto__', 'constructor', 'toString', undefined, null, 7]) {
    await reset();
    await post(order({ items: [{ slug, name: 'X', price: 1, qty: 1 }], itemCount: 1, subtotal: 1, payable: 1 }));
    const row = (await state()).orders[0];
    assert.equal(row['Match?'], 'MISMATCH', `slug ${String(slug)}`);
  }
});

test('qty edge numbers are flagged: 0, -1, 1.5, 1001, 1e21, NaN-ish, null, ""', async () => {
  for (const qty of [0, -1, 1.5, 1001, 1e21, null, '', 'abc', {}]) {
    await reset();
    await post(order({ items: [{ slug: 'rakhi-a', name: 'Rakhi A', price: 179, qty }], itemCount: 1, subtotal: 179, payable: 239 }));
    const row = (await state()).orders[0];
    assert.equal(row['Match?'], 'MISMATCH', `qty ${JSON.stringify(qty)} -> ${row['Match?']}`);
  }
});

test('names: matras and joiners pass; digits, @ < > = and newline-injected subjects do not', async () => {
  for (const name of ['सुहास जयभाये', 'கார்த்திக்', 'सूर्‍यवंशी', 'D’Souza', 'Anne-Marie O\'Neil']) {
    await reset();
    assert.deepEqual((await post(order({ customer: { ...order().customer, name } }))).json, { ok: true }, name);
  }
  for (const name of ['A1', 'Asha@Home', '<b>x</b>', '=SUM(1)', 'A', '१२३४', 'Asha\nBcc: someone', '😀😀']) {
    await reset();
    const r = (await post(order({ customer: { ...order().customer, name } }))).json;
    assert.equal(r.ok, false, JSON.stringify(name));
  }
});

test('honeypot, junk JSON, wrong types and a 1 MB body record nothing and do not crash', async () => {
  await reset();
  await post(order({ company: 'bot' }));
  await post('not json');
  await post('null');
  await post('[]');
  await post(JSON.stringify(order({ items: 'abc' })));
  await post(JSON.stringify(order({ items: [null] })));
  await post(JSON.stringify(order({ subtotal: 'x' })));
  await post(JSON.stringify(order({ customer: 'x' })));
  const big = await post(JSON.stringify(order({ customer: { ...order().customer, note: 'x'.repeat(1024 * 1024) } })));
  assert.equal(big.status, 413);
  assert.equal((await state()).orders.length, 0);
});
