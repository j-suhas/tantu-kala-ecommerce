// API-1 step 6: src/lib/api.ts over a real network. A small server on 127.0.0.1 answers like Google (a 302
// to another address that gives the JSON), late, broken, with a web page, or not at all. Nothing leaves this PC.
//   node --test tests/uat/api-client.test.mjs
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { load } from '../contracts/load.mjs';
import { post } from '../../src/lib/api-send.ts';
import { campaignRemaining, createOrder, newKey, orderStatus } from '../../src/lib/api.ts';

const { request, reply } = load('order.create').cases[0];
let server, url;
let posts; // every POST body
let saved; // key -> ref, as the order script keeps it
let plan; // what to do with each POST in turn; then "good"

const answers = new Map();
before(async () => {
  server = createServer(async (req, res) => {
    if (req.method === 'GET') {
      // The one-time address of googleusercontent.com.
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(answers.get(req.url) ?? 'gone');
    }
    let body = '';
    for await (const part of req) body += part;
    posts.push({ body, headers: req.headers, url: req.url });
    const m = JSON.parse(body);
    const how = plan[posts.length - 1] ?? 'good';
    if (how === 'drop before saving') return req.socket.destroy();
    if (m.key && !saved.has(m.key)) saved.set(m.key, `TK-000000-FAK${'ABCDEFGH'[saved.size]}`);
    if (how === 'drop after saving') return req.socket.destroy();
    if (how === 'silent') return;
    if (how === 'page') return res.writeHead(500, { 'content-type': 'text/html' }).end('<!DOCTYPE html><title>Error</title>');
    const good = JSON.stringify({ ...reply, data: { ...reply.data, ref: saved.get(m.key) } });
    if (how === 'half') {
      res.writeHead(200, { 'content-length': good.length });
      res.write(good.slice(0, 40));
      return setTimeout(() => req.socket.destroy(), 50);
    }
    if (how === 'stops half way') return res.writeHead(200, { 'content-length': good.length }).write(good.slice(0, 40));
    if (how === 'twice') return res.writeHead(200).end(good + good);
    const at = `/echo-${posts.length}`;
    answers.set(at, good);
    res.writeHead(302, { location: at }).end();
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  url = `http://127.0.0.1:${server.address().port}/exec`;
});
after(() => {
  server.closeAllConnections();
  return new Promise((ok) => server.close(ok));
});
beforeEach(() => {
  posts = [];
  saved = new Map();
  plan = [];
});

const place = (key = newKey()) => createOrder(request.payload, key, { url });

test('follows the redirect and reads the reply; the message is plain text and the address holds nothing', async () => {
  const got = await place();
  assert.equal(got.ok, true);
  assert.deepEqual(got.data, { ...reply.data, ref: 'TK-000000-FAKA' });
  assert.equal(posts.length, 1);
  assert.equal(posts[0].headers['content-type'], 'text/plain;charset=utf-8');
  assert.equal(posts[0].headers.cookie, undefined);
  assert.equal(posts[0].url, '/exec');
});

for (const how of ['drop before saving', 'drop after saving', 'half', 'page', 'twice'])
  test(`first answer "${how}": one retry with the same bytes, one order`, async () => {
    plan = [how];
    const got = await place();
    assert.equal(got.ok, true);
    assert.equal(posts.length, 2);
    assert.equal(posts[0].body, posts[1].body);
    assert.equal(saved.size, 1);
    assert.equal(got.data.ref, 'TK-000000-FAKA');
  });

test('two bad answers, then the customer presses Retry with the same key: still one order', async () => {
  plan = ['drop after saving', 'page'];
  const key = newKey();
  assert.deepEqual(await place(key), { ok: false, error: { code: 'BAD_REPLY', retryable: true } });
  const again = await place(key);
  assert.equal(again.ok, true);
  assert.equal(posts.length, 3);
  assert.equal(saved.size, 1);
});

test('two presses at the same time with one key: one order', async () => {
  const key = newKey();
  const [a, b] = await Promise.all([place(key), place(key)]);
  assert.equal(a.data.ref, b.data.ref);
  assert.equal(saved.size, 1);
});

test('no answer, and an answer that stops half way, end at the time limit', async () => {
  for (const how of ['silent', 'stops half way']) {
    posts = [];
    plan = [how];
    const t0 = Date.now();
    assert.equal(await post(url, JSON.stringify(request), 300), 'TIMEOUT');
    const took = Date.now() - t0;
    assert.ok(took >= 290 && took < 5000, `${how}: ${took} ms`);
  }
});

test('nobody listens: OFFLINE after the retries', async () => {
  const closed = createServer();
  await new Promise((ok) => closed.listen(0, '127.0.0.1', ok));
  const dead = `http://127.0.0.1:${closed.address().port}/exec`;
  await new Promise((ok) => closed.close(ok));
  const got = await orderStatus({ ref: 'TK-000000-FAKA', phone: 'x' }, { url: dead });
  assert.deepEqual(got, { ok: false, error: { code: 'OFFLINE', retryable: true } });
});

test('a reply for another action is no reply', async () => {
  // The server above always answers with an order.
  const got = await campaignRemaining({ campaignId: 'sample-festival' }, { url });
  assert.deepEqual(got, { ok: false, error: { code: 'BAD_REPLY', retryable: true } });
  assert.equal(posts.length, 3);
});
