// API-1, tk-test-breaker: what the client does with a server that drips, stalls or loops, and with a phone
// number pasted with invisible marks. Real sockets on 127.0.0.1 only. A "todo" test is a finding that is
// still open: it fails today and does not turn the suite red (work/API-1/tests/breaker.md).
//   node --test tests/uat/api1-breaker.test.mjs
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { load } from '../contracts/load.mjs';
import { post } from '../../src/lib/api-send.ts';
import { createOrder, newKey } from '../../src/lib/api.ts';

const { request, reply } = load('order.create').cases[0];
const good = JSON.stringify(reply);
let server, url, posts, mode;

before(async () => {
  server = createServer(async (req, res) => {
    let body = '';
    for await (const part of req) body += part;
    posts.push({ method: req.method, body });
    if (mode === 'drip') {
      res.writeHead(200);
      let i = 0;
      const drip = setInterval(() => res.write(good[i++] ?? ' '), 100);
      return res.on('close', () => clearInterval(drip));
    }
    if (mode === 'headers only') return res.writeHead(200).flushHeaders();
    if (mode === 'loop 307') return res.writeHead(307, { location: '/exec' }).end();
    res.end(good);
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
  mode = 'good';
});

for (const how of ['drip', 'headers only'])
  test(`a reply that is still arriving at the time limit (${how}) is TIMEOUT, not saved and not a hang`, async () => {
    mode = how;
    const started = Date.now();
    assert.equal(await post(url, '{}', 800), 'TIMEOUT');
    assert.ok(Date.now() - started < 3000);
  });

test('a redirect that goes round for ever ends as OFFLINE, and every try sends the same bytes', async () => {
  mode = 'loop 307';
  const got = await createOrder(request.payload, newKey(), { url });
  assert.deepEqual(got, { ok: false, error: { code: 'OFFLINE', retryable: true } });
  assert.equal(new Set(posts.map((p) => p.body)).size, 1);
});

/** What the server receives as the phone when the page passes this text. */
async function phoneSent(phone) {
  await createOrder({ ...request.payload, customer: { ...request.payload.customer, phone } }, newKey(), { url });
  return JSON.parse(posts.at(-1).body).payload.customer.phone;
}

test('B1: a phone pasted with invisible direction marks is sent as ten digits', { todo: 'Minor, API-1 breaker B1' }, async () => {
  const digits = request.payload.customer.phone;
  for (const [left, right] of [['\u202a', '\u202c'], ['\u200e', ''], ['', '\u200b'], ['\u2066', '\u2069']]) {
    assert.equal(await phoneSent(`${left}+91 ${digits.slice(0, 5)} ${digits.slice(5)}${right}`), digits);
  }
});
