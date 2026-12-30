// Proves the local fake Apps Script behaves like the real order script (kit v4).
// Runs with Node's built-in test runner, no dependencies:   node --test tests/uat/
// The fake runs the real apps-script/*.gs; a tiny stub serves /pricing.json, so the total is worked out again
// without starting the site. What the script does with every message is tested in tests/gs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request as httpRequest } from 'node:http';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFake, resetData } from '../../scripts/uat/fake-apps-script.mjs';
import { load } from '../contracts/load.mjs';

const PRICING = load('pricing-feed').feed;
const example = (file, id) => load(file).cases.find((c) => c.id === id);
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
  fake = createFake({ siteUrl: `http://127.0.0.1:${site.address().port}`, dataDir });
  await fake.listen(0);
  base = `http://127.0.0.1:${fake.server.address().port}`;
});
after(async () => {
  await fake.close();
  site.close();
  rmSync(dataDir, { recursive: true, force: true });
});

let n = 0;
/** One red rakhi: 180, and 89 for delivery. */
const order = (over = {}) => {
  const m = structuredClone(example('order.create', 'smallest order').request);
  m.key = `FAKE-local-key-${String(++n).padStart(7, '0')}`;
  Object.assign(m.payload, over);
  return m;
};
const rowsOf = (s, tab = 'Orders') => s.v2?.[tab] ?? [];
const post = async (body) => {
  const r = await fetch(`${base}/exec`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const state = async () => (await fetch(`${base}/api/state`)).json();
const reset = () => fetch(`${base}/__reset`, { method: 'POST' });

test('a good order: one row with its amounts, its pieces, the customer, and one email to the owner', async () => {
  await reset();
  const { json } = await post(order());
  assert.equal(json.ok, true);
  assert.equal(json.data.total, 269);
  const s = await state();
  assert.equal(rowsOf(s).length, 1);
  const [row] = rowsOf(s);
  assert.deepEqual([row.ref, row.status, row.itemsSubtotal, row.delivery, row.total], [json.data.ref, 'Placed', 180, 89, 269]);
  assert.deepEqual(rowsOf(s, 'OrderItems').map((i) => [i.ref, i.slug, i.qty, i.lineTotal]), [[row.ref, 'sample-rakhi-red', 1, 180]]);
  assert.equal(rowsOf(s, 'Customers').length, 1);
  assert.equal(s.outbox.length, 1);
  assert.match(s.outbox[0].subject, new RegExp(row.ref));
});

test('offer, delivery and gift wrap are worked out from pricing.json', async () => {
  await reset();
  const { request, reply } = example('order.create', 'full order');
  assert.equal((await post(request)).json.data?.total, reply.data.total);
  assert.equal(rowsOf(await state())[0].discount, request.payload.clientTotals.discount);
});

const nothingSaved = async (what) => {
  const s = await state();
  assert.deepEqual([rowsOf(s).length, rowsOf(s, 'OrderItems').length, s.outbox.length], [0, 0, 0], what);
};

test('a changed total is refused, and nothing is saved', async () => {
  await reset();
  const bad = order();
  bad.payload.clientTotals.total = 1;
  assert.equal((await post(bad)).json.error.code, 'PRICE_CHANGED');
  await nothingSaved();
});

test('a filled hidden field gets ok and saves nothing', async () => {
  await reset();
  assert.deepEqual((await post({ ...order(), hp: 'Bot Inc' })).json.data, {});
  await nothingSaved();
});

test('junk, a bad phone and an empty cart are refused, and nothing is saved', async () => {
  await reset();
  const { customer } = order().payload;
  for (const bad of ['{not json', 'null', '[]', order({ customer: { ...customer, phone: '12345' } }), order({ items: [] })])
    assert.equal((await post(bad)).json.ok, false, JSON.stringify(bad));
  await nothingSaved();
});

test('R-59: messages of the old shop are refused; no tab, row or email', async () => {
  await reset();
  for (const c of load('legacy').cases) assert.deepEqual((await post(c.request)).json, c.reply, c.id);
  assert.deepEqual([(await state()).orders, (await state()).v2], [[], null]);
  await post(order()); // and beside a real order
  for (const c of load('legacy').cases) assert.deepEqual((await post(c.request)).json, c.reply, c.id);
  const s = await state();
  assert.deepEqual([rowsOf(s).length, s.outbox.length, s.v2['Orders v1']], [1, 1, undefined]);
});

test('"I have paid" changes that order only, and only with its token', async () => {
  await reset();
  const [a, b] = [(await post(order())).json.data, (await post(order())).json.data];
  const claim = (ref, claimToken) => post({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref, claimToken } });
  assert.equal((await claim(b.ref, a.claimToken)).json.ok, false);
  assert.equal((await claim(a.ref, a.claimToken)).json.ok, true);
  assert.deepEqual(rowsOf(await state()).map((r) => [r.ref, r.status]), [[a.ref, 'Payment claimed'], [b.ref, 'Placed']]);
});

test('oversized body is refused (1 MB)', async () => {
  assert.equal((await post('x'.repeat(1024 * 1024 + 10))).status, 413);
});

test('SECURITY T5: customer text is stored as text, never as a formula', async () => {
  await reset();
  const { customer } = order().payload;
  const address = '=IMPORTXML("https://example.invalid","//a")';
  assert.equal((await post(order({ note: '-2+3', customer: { ...customer, address } }))).json.ok, true);
  const [row] = rowsOf(await state());
  assert.deepEqual([row.address, row.note], [address, '-2+3']);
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
    { orders: rowsOf(s).length, emails: s.outbox.length, requests: s.requests.length, logs: s.logs.length },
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
    const next = (await post(order())).json;
    assert.equal(next.ok, true);
    assert.deepEqual(rowsOf(await state()).map((r) => r.ref), [next.data.ref]);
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
    const claim = post({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref: 'TK-260101-AAAA', claimToken: 'x'.repeat(22) } });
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
  const stuck = createFake({ siteUrl: '', dataDir: dir });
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

test('after a restart the orders are still there, and their times are still times', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'tk-fake-again-'));
  const siteUrl = `http://127.0.0.1:${site.address().port}`;
  const run = async (body) => {
    const one = createFake({ siteUrl, dataDir: folder });
    await one.listen(0);
    try {
      const r = await fetch(`http://127.0.0.1:${one.server.address().port}/exec`, { method: 'POST', body: JSON.stringify(body) });
      return await r.json();
    } finally {
      await one.close();
    }
  };
  try {
    const m = order({ note: '2026-01-01' });
    const { data } = await run(m);
    const look = { v: 1, action: 'order.status', buildId: 'b1', hp: '', payload: { ref: data.ref, phone: m.payload.customer.phone } };
    const again = await run(look);
    assert.equal(again.ok, true, JSON.stringify(again));
    assert.equal(again.data.status, 'Placed');
    const paid = await run({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref: data.ref, claimToken: data.claimToken } });
    assert.equal(paid.data.status, 'Payment claimed');
    assert.equal((await run(m)).data.ref, data.ref); // the same message again is the same order
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('each parallel slot keeps its own data folder, and clearing one leaves the others', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tk-fake-slots-'));
  cpSync(new URL('../../apps-script/', import.meta.url), join(root, 'apps-script'), { recursive: true });
  const slots = [0, 1, 2].map((slot) => createFake({ root, slot, siteUrl: '' }));
  const notesIn = (folder) => JSON.parse(readFileSync(join(root, 'uat', folder, 'state.json'), 'utf8')).requests.map((r) => JSON.parse(r.body).payload.note);
  try {
    for (const [slot, one] of slots.entries()) {
      await one.listen(0);
      const url = `http://127.0.0.1:${one.server.address().port}/exec`;
      await fetch(url, { method: 'POST', body: JSON.stringify(order({ note: `slot ${slot}` })) });
    }
    assert.deepEqual([notesIn('local'), notesIn('local-1'), notesIn('local-2')], [['slot 0'], ['slot 1'], ['slot 2']]);
    resetData(root);
    resetData(root, 1);
    assert.throws(() => notesIn('local'), { code: 'ENOENT' });
    assert.throws(() => notesIn('local-1'), { code: 'ENOENT' });
    assert.deepEqual(notesIn('local-2'), ['slot 2']);
  } finally {
    for (const one of slots) await one.close();
    rmSync(root, { recursive: true, force: true });
  }
});
