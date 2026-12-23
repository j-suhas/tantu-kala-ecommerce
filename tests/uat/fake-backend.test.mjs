// Proves the local fake Apps Script behaves like production Code.gs (kit v4).
// Runs with Node's built-in test runner, no dependencies:   node --test tests/uat/
// The fake runs the real apps-script/Code.gs; a tiny stub serves /pricing.json so the
// server-side price re-check is exercised without starting the site.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request as httpRequest } from 'node:http';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFake, resetData } from '../../scripts/uat/fake-apps-script.mjs';

const PRICING = {
  products: [
    { slug: 'rakhi-a', price: 179, discountPercent: 0, status: 'available' },
    { slug: 'rakhi-b', price: 250, discountPercent: 10, status: 'available' }, // ceil(225) = 225
    { slug: 'rakhi-mto', price: 300, discountPercent: 0, status: 'made_to_order' },
    { slug: 'rakhi-gone', price: 100, discountPercent: 0, status: 'sold_out' },
  ],
  coupons: { autoOrderValue: [{ minSubtotal: 500, percentOff: 5 }] },
  shipping: { flat: 60, freeAbove: 999 },
};
let site, fake, base, dataDir;
let priceGate = null; // a test can hold the price list back
let pricesAsked = 0;
before(async () => {
  site = createServer(async (req, res) => {
    pricesAsked++;
    await priceGate;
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

const named = (name) => order({ customer: { ...order().customer, name } });

test('names with vowel marks, joiners and curly apostrophes are accepted', async () => {
  for (const name of ['सुहास जयभाये', 'कार्तिक', 'கார்த்திக்', 'सूर्\u200Dयवंशी', 'D\u2019Souza', "D'Souza", 'Rai-Kumar']) {
    await reset();
    assert.equal((await post(named(name))).json.ok, true, name);
    assert.equal((await state()).orders[0].Name, name);
  }
});

test('names that are not names are still rejected', async () => {
  await reset();
  for (const name of ['', 'A', 'R2D2', 'a@b', '<b>', '=1+1', '\u093E\u093E', 'x'.repeat(51)])
    assert.equal((await post(named(name))).json.ok, false, JSON.stringify(name));
  assert.equal((await state()).orders.length, 0);
});

test('SECURITY T5: customer text is stored as text, never as a formula', async () => {
  await reset();
  const hostile = {
    ref: '=HYPERLINK("https://example.invalid","x")',
    items: [{ slug: 'rakhi-a', name: 'Rakhi A', price: 179, qty: '=1+1' }],
    itemCount: '@SUM(1)',
    payable: '=1+1',
    customer: {
      ...order().customer,
      phone: '=9000000001',
      address: '=IMPORTXML("https://example.invalid","//a")',
      note: '-2+3',
    },
  };
  assert.equal((await post(order(hostile))).json.ok, true);
  const [row] = (await state()).orders;
  assert.equal(row['Order Ref'], hostile.ref);
  assert.equal(row.Items, '=1+1x Rakhi A @179');
  assert.equal(row['Item Count'], '@SUM(1)');
  assert.equal(row['To Pay (client)'], '=1+1');
  assert.equal(row.Phone, '=9000000001');
  assert.match(row.Address, /^=IMPORTXML\(/);
  assert.equal(row.Note, '-2+3');
  for (const v of Object.values(row)) assert.ok(!String(v).startsWith('#FORMULA!'), String(v));
});

test('SECURITY T5: a list or object in place of text cannot smuggle a formula', async () => {
  await reset();
  await post(order({ ref: ['=1+1'], customer: { ...order().customer, note: ['=2+2'] } }));
  const [row] = (await state()).orders;
  assert.equal(row['Order Ref'], '=1+1');
  assert.equal(row.Note, '=2+2');
});

test('an honest phone with +91 is kept exactly, and claim-paid still finds the order', async () => {
  await reset();
  const o = order({ customer: { ...order().customer, phone: '+919000000001' } });
  await post(o);
  await post({ action: 'claim-paid', ref: o.ref });
  const [row] = (await state()).orders;
  assert.equal(row.Phone, '+919000000001');
  assert.equal(row.Status, 'CLAIMED PAID');
});

const line = (slug, qty, price = 179) => ({ slug, name: slug, price, qty });

test('SECURITY T2: a line the price list cannot vouch for is recorded as MISMATCH, with the reason', async () => {
  // Each payable equals what the arithmetic alone would give, so only the line check can catch it.
  const cases = [
    ['unknown product', [line('rakhi-a', 2), line('no-such-thing', 1)], 358, 418],
    ['prototype key as slug', [line('rakhi-a', 2), line('constructor', 1)], 358, 418],
    ['negative quantity', [line('rakhi-a', 2), line('rakhi-b', -1, 225)], 133, 193],
    ['part quantity', [line('rakhi-a', 1.5)], 268.5, 328.5],
    ['sold out', [line('rakhi-gone', 1, 100)], 100, 160],
  ];
  for (const [what, items, subtotal, payable] of cases) {
    await reset();
    assert.equal((await post(order({ items, subtotal, payable }))).json.ok, true, what); // flag, never reject
    const s = await state();
    assert.equal(s.orders[0]['Match?'], 'MISMATCH', what);
    assert.equal(s.orders[0]['Verified Total'], payable, what);
    assert.match(s.outbox[0].subject, /⚠/, what);
    assert.match(s.outbox[0].body, /CHECK THE ITEMS/, what);
  }
});

test('a made-to-order line is a normal order, with no item warning', async () => {
  await reset();
  await post(order({ items: [line('rakhi-mto', 1, 300)], subtotal: 300, payable: 360 }));
  const s = await state();
  assert.equal(s.orders[0]['Match?'], 'YES');
  assert.doesNotMatch(s.outbox[0].body, /CHECK THE ITEMS/);
});

test('with no price list, a bad quantity is still flagged and an honest order reads n/a', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tk-fake-nolist-'));
  const noList = createFake({ siteUrl: '', dataDir: dir, offline: true });
  await noList.listen(0);
  const url = `http://127.0.0.1:${noList.server.address().port}`;
  const send = (body) => fetch(`${url}/exec`, { method: 'POST', body: JSON.stringify(body) });
  try {
    await send(order());
    await send(order({ items: [line('rakhi-a', -2)] }));
    const { orders } = await (await fetch(`${url}/api/state`)).json();
    assert.deepEqual(orders.map((r) => r['Match?']), ['n/a', 'MISMATCH']);
  } finally {
    await noList.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('SECURITY T2: infinite, huge and over-the-cap quantities are flagged, never "YES"', async () => {
  // payable repeats what the server's own arithmetic gives (5% tier, free shipping), so only the
  // quantity check can catch these. Infinity cannot travel as a JSON number, so it goes as text.
  const arithmetic = (qty) => String(Math.ceil(179 * Number(qty) * (1 - 5 / 100)));
  for (const qty of ['Infinity', 1e21, '1e308', 1001]) {
    await reset();
    assert.equal((await post(order({ items: [line('rakhi-a', qty)], subtotal: 179, payable: arithmetic(qty) }))).json.ok, true, String(qty));
    assert.equal((await state()).orders[0]['Match?'], 'MISMATCH', String(qty)); // recorded, flagged
  }
});

test('the item warning stays on one line, whatever the customer put in the name', async () => {
  await reset();
  await post(order({ items: [{ ...line('no-such-thing', 1), name: 'x\nFORGED LINE\nDo not check this' }] }));
  assert.match((await state()).outbox[0].body, /CHECK THE ITEMS: [^\n]*FORGED LINE Do not check this/);
});

// ---- R2-TESTISO (#78): a reset starts a new generation, so a late order cannot land in the next test ----
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const until = async (check) => {
  for (let i = 0; i < 300; i++) {
    if (await check()) return;
    await sleep(10);
  }
  assert.fail('gave up waiting');
};
const setDelay = (ms) => fetch(`${base}/__delay?ms=${ms}`);
const received = (n) => until(async () => (await state()).requests.length === n);
const STALE = { ok: false, error: 'reset' };
const nothingWritten = async () => {
  const s = await state();
  assert.deepEqual(
    { orders: s.orders.length, emails: s.outbox.length, requests: s.requests.length, logs: s.logs.length },
    { orders: 0, emails: 0, requests: 0, logs: 0 },
  );
};

test('an order waiting in the delay at reset time writes nothing; the next one records', async () => {
  await reset();
  try {
    await setDelay(300);
    const late = post(order());
    await received(1);
    await reset();
    const reply = await late;
    await nothingWritten();
    assert.deepEqual(reply.json, STALE);
    const next = order();
    assert.deepEqual((await post(next)).json, { ok: true });
    assert.deepEqual((await state()).orders.map((r) => r['Order Ref']), [next.ref]);
  } finally {
    await setDelay(0);
  }
});

test('the exported reset() drops a waiting order too', async () => {
  await reset();
  try {
    await setDelay(300);
    const late = post(order());
    await received(1);
    fake.reset();
    await late;
    await nothingWritten();
  } finally {
    await setDelay(0);
  }
});

// Holds the price list back while `during` runs, then lets it go.
const withPricesHeld = async (during) => {
  let release;
  priceGate = new Promise((ok) => (release = ok));
  try {
    return await during(release);
  } finally {
    release();
    priceGate = null;
  }
};

test('an order waiting for the price list at reset time writes nothing', async () => {
  await reset();
  await withPricesHeld(async (release) => {
    const before = pricesAsked;
    const late = post(order());
    await until(() => pricesAsked > before);
    await reset();
    release();
    const reply = await late;
    await nothingWritten();
    assert.deepEqual(reply.json, STALE);
  });
});

test('an order and a claim waiting in the queue at reset time write nothing', async () => {
  await reset();
  await withPricesHeld(async (release) => {
    const before = pricesAsked;
    const ahead = post(order());
    await until(() => pricesAsked > before);
    const queued = post(order());
    await received(2);
    const claim = post({ action: 'claim-paid', ref: 'TK-0101-ABCD' });
    await received(3);
    await reset();
    release();
    const replies = await Promise.all([ahead, queued, claim]);
    await nothingWritten();
    assert.deepEqual(replies.map((r) => r.json), [STALE, STALE, STALE]);
  });
});

// Starts an upload and returns once the server has taken the request in but not yet its body.
const startUpload = async (body) => {
  const req = httpRequest(`${base}/exec`, { method: 'POST', headers: { expect: '100-continue', 'content-length': Buffer.byteLength(body) } });
  const reply = new Promise((ok, fail) => {
    req.on('error', fail);
    req.on('response', (res) => {
      let text = '';
      res.on('data', (c) => (text += c));
      res.on('end', () => ok(JSON.parse(text)));
    });
  });
  reply.catch(() => {}); // the aborted upload below never gets one
  await new Promise((ok) => {
    req.on('continue', ok);
    req.flushHeaders();
  });
  return { req, reply };
};

test('an order still uploading at reset time writes nothing', async () => {
  await reset();
  const body = JSON.stringify(order());
  const { req, reply } = await startUpload(body);
  await reset();
  req.end(body);
  assert.deepEqual(await reply, STALE);
  await nothingWritten();
});

test('an upload cut off after a reset leaves no error log behind', async () => {
  await reset();
  const { req } = await startUpload(JSON.stringify(order()));
  await reset();
  req.destroy();
  await sleep(100);
  await nothingWritten();
});

test('a reset also sets the delay back to 0', async () => {
  await reset();
  try {
    await setDelay(3000);
    await reset();
    const from = Date.now();
    await post(order());
    assert.ok(Date.now() - from < 2000, `the order still waited ${Date.now() - from} ms`);
  } finally {
    await setDelay(0);
  }
});

// ---- CI-E2E: a dropped or failed stale request leaves a line on stderr, and costs no price fetch ----
const stderrLines = (t) => {
  const spy = t.mock.method(console, 'error', () => {});
  return () => spy.mock.calls.map((c) => c.arguments.join(' '));
};

test('a stale order is dropped before it asks for prices, with one stderr line each', async (t) => {
  await reset();
  const lines = stderrLines(t);
  await withPricesHeld(async (release) => {
    const before = pricesAsked;
    const ahead = post(order());
    await until(() => pricesAsked > before);
    const queued = post(order());
    await received(2);
    await reset();
    release();
    await Promise.all([ahead, queued]);
    assert.equal(pricesAsked, before + 1, 'the queued stale order asked for the price list');
  });
  assert.equal(lines().length, 2, lines().join(' | '));
  for (const l of lines()) assert.match(l, /^\[fake\] dropped a request sent before the last reset[^\n]*$/);
});

test('a stale request that throws is printed to stderr, not to the test sheet', async (t) => {
  await reset();
  const lines = stderrLines(t);
  const { req } = await startUpload(JSON.stringify(order()));
  await reset();
  req.destroy();
  await until(() => lines().length > 0);
  assert.match(lines().join(' | '), /^\[fake\] a request sent before the last reset failed: .*aborted/i);
  await nothingWritten();
});

test('a save that fails during a reset is printed to stderr', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'tk-fake-nosave-'));
  const stuck = createFake({ siteUrl: '', dataDir: dir, offline: true });
  await stuck.listen(0);
  try {
    mkdirSync(join(dir, 'state.json')); // a folder where the file goes: every save throws
    const lines = stderrLines(t);
    const res = await fetch(`http://127.0.0.1:${stuck.server.address().port}/__reset`, { method: 'POST' });
    assert.equal(res.status, 500);
    assert.match(lines().join(' | '), /^\[fake\] a request sent before the last reset failed: .*EISDIR/);
  } finally {
    await stuck.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('each parallel slot keeps its own data folder, and clearing one leaves the others', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tk-fake-slots-'));
  mkdirSync(join(root, 'apps-script'));
  copyFileSync(new URL('../../apps-script/Code.gs', import.meta.url), join(root, 'apps-script', 'Code.gs'));
  const slots = [0, 1, 2].map((slot) => createFake({ root, slot, siteUrl: '', offline: true }));
  const refsIn = (folder) => JSON.parse(readFileSync(join(root, 'uat', folder, 'state.json'), 'utf8')).requests.map((r) => JSON.parse(r.body).ref);
  try {
    for (const [slot, one] of slots.entries()) {
      await one.listen(0);
      const url = `http://127.0.0.1:${one.server.address().port}/exec`;
      await fetch(url, { method: 'POST', body: JSON.stringify(order({ ref: `TK-SLOT-${slot}` })) });
    }
    assert.deepEqual([refsIn('local'), refsIn('local-1'), refsIn('local-2')], [['TK-SLOT-0'], ['TK-SLOT-1'], ['TK-SLOT-2']]);
    resetData(root);
    resetData(root, 1);
    assert.throws(() => refsIn('local'), { code: 'ENOENT' });
    assert.throws(() => refsIn('local-1'), { code: 'ENOENT' });
    assert.deepEqual(refsIn('local-2'), ['TK-SLOT-2']);
  } finally {
    for (const one of slots) await one.close();
    rmSync(root, { recursive: true, force: true });
  }
});
