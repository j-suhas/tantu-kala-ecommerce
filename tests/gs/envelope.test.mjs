// The router: what a message must look like before any handler sees it (LLD-06 section 2, steps 1 to 4).
import { describe, expect, test } from 'vitest';
import { contract, exampleFiles, load, PHONE } from '../contracts/load.mjs';
import { requestProblems } from '../contracts/guards.mjs';
import { comparable, createScript, gsFiles, gsSource, problemsOf, readyScript } from './harness.mjs';

const REFUSED = load('envelope').cases[0].reply;
/** Everything the script changed, apart from the Log tab. */
const changes = (s) => s.g.ops.filter((o) => !/^(read|write Log$|flush)/.test(o));
const msg = (over = {}) => ({ v: 1, action: 'campaign.remaining', buildId: 'b1', hp: '', payload: { campaignId: 'x' }, ...over });

describe('envelope.json', () => {
  for (const c of load('envelope').cases) {
    test(c.id, () => {
      const s = readyScript();
      const reply = s.post(c.body ?? c.request);
      expect(reply).toEqual(c.reply);
      expect(problemsOf('order.create', reply)).toEqual([]);
      expect(changes(s)).toEqual([]);
    });
  }
});

describe('R-59, R-01: a message of version 1 gets the plain refusal, whatever the copy is', () => {
  const copies = {
    'test copy, shop open': {},
    'live copy, shop open': { ENV: 'production' },
    'shop closed': { ORDERS_OPEN: 'false' },
    'the property of the old emails is still there': { NOTIFY_EMAIL: 'owner (fake)', OWNER_EMAIL: 'owner (fake)' },
  };
  for (const c of load('legacy').cases) {
    test.each(Object.entries(copies))(`${c.id}: %s`, (_, props) => {
      const s = readyScript();
      Object.assign(s.g.props, props);
      const before = JSON.stringify(s.g.sheets.filter((t) => t.name !== 'Log'));
      expect(s.post(c.request)).toEqual(c.reply);
      expect(changes(s)).toEqual([]);
      expect(JSON.stringify(s.g.sheets.filter((t) => t.name !== 'Log'))).toBe(before); // no new tab either
      expect(s.rows('Log')).toHaveLength(1);
      expect(s.rows('Log')[0]).toMatchObject({ action: 'legacy', code: 'SERVER', error: 'OLD_FORMAT' });
      expect([s.g.mail, s.g.fetches]).toEqual([[], []]);
    });
  }
  test('on a Sheet without tabs it makes none, and says no ok', () => {
    const s = createScript();
    for (const c of load('legacy').cases) expect(s.post(c.request)).toEqual(c.reply);
    expect([s.g.sheets, s.g.mail, s.g.fetches]).toEqual([[], [], []]);
  });
});

test('R-13: a filled hidden field of any type gets ok with empty data, for every action', () => {
  for (const action of Object.keys(contract.actions)) {
    for (const hp of ['x', ' ', 0, null, false, [], {}]) {
      const s = readyScript();
      const reply = s.post(msg({ action, hp, key: 'k' }));
      expect(comparable(reply)).toEqual({ ok: true, data: {}, serverTime: '(run time)' });
      expect(changes(s)).toEqual([]);
    }
  }
  const s = readyScript();
  const { hp, ...without } = msg();
  expect(s.post(without).error.code).toBe('NOT_FOUND'); // a missing hp is fine
});

describe('R-41: owner functions cannot be reached from the web', () => {
  const names = ['checkBeforePublish', 'publishSite', 'isItLive', 'restoreSettings', 'makeLiveTabs', 'tryOldOrders', 'bringInOldOrders', 'markPaid', 'undoMarkPaid', 'markShipped', 'makePaymentLink', 'logOffsiteOrder', 'quoteRequest', 'onEdit', 'dailyJob', 'nightlyJob', 'setUpDailyJobs', 'publish', 'migrate', 'reset', 'migrateTestSheet', 'resetTestSheet', 'constructor', '__proto__', 'toString', 'hasOwnProperty', '', null, 5, ['order.create'], {}, 'backUpNow', 'eraseCustomer'];
  test('each of those names gets the same reply and changes nothing', () => {
    for (const action of names) {
      const s = readyScript();
      expect(s.post(msg({ action }))).toEqual(REFUSED);
      expect(changes(s)).toEqual([]);
    }
  });
  test('functions without _ at the end are on this list, and no other', () => {
    const publishing = ['checkBeforePublish', 'publishSite', 'isItLive', 'restoreSettings']; // PB-2
    const approved = [...publishing, 'doGet', 'doPost', 'onOpen', 'migrateTestSheet', 'resetTestSheet', 'openOrders', 'closeOrders', 'makeLiveTabs', 'tryOldOrders', 'bringInOldOrders', 'markPaid', 'undoMarkPaid', 'markShipped', 'makePaymentLink', 'logOffsiteOrder', 'quoteRequest', 'onEdit', 'dailyJob', 'nightlyJob', 'setUpDailyJobs', 'backUpNow', 'eraseCustomer'];
    const found = gsFiles().flatMap((f) => [...gsSource(f).matchAll(/^(?:async )?function\s*\*?\s*([\w$]+)/gm)].map((m) => m[1]));
    expect(found.filter((n) => !n.endsWith('_')).sort()).toEqual([...approved].sort());
    // Also functions kept in a variable, seen by running the files.
    const { ctx } = createScript();
    const callable = Object.keys(ctx).filter((k) => typeof ctx[k] === 'function' && k !== 'Date' && !k.startsWith('__'));
    expect(callable.filter((n) => !n.endsWith('_')).sort()).toEqual([...approved].sort());
  });
  test('doGet and doPost give text, never a page', () => {
    const s = readyScript();
    s.ctx.doGet();
    s.post(msg());
    s.post('not json');
    expect(s.g.html).toBe(0);
    expect(gsFiles().filter((f) => /HtmlService/.test(gsSource(f)))).toEqual([]);
  });
});

describe('R-27: nothing a stranger sends comes back or is logged', () => {
  const NAME = 'Zebra Testname';
  const seenAnywhere = (s, reply) => JSON.stringify([reply, s.sheet('Log')?.rows, s.g.console, s.rows('Orders')]);
  test('broken JSON with a name and a phone', () => {
    const s = readyScript();
    const reply = s.post(`{"v":1,"payload":{"name":"${NAME}","phone":"${PHONE}"`);
    expect(reply).toEqual(REFUSED);
    expect(seenAnywhere(s, reply)).not.toMatch(new RegExp(`Zebra|${PHONE}`));
  });
  test('a made-up action, build ID and field name', () => {
    const s = readyScript();
    const replies = [s.post(msg({ action: NAME })), s.post(msg({ buildId: `${NAME} ${PHONE}` })), s.post(msg({ payload: { [NAME]: PHONE } }))];
    expect(seenAnywhere(s, replies)).not.toMatch(new RegExp(`Zebra|${PHONE}`));
  });
  test('names that every JavaScript object has are no actions, and are not logged', () => {
    for (const action of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      const s = readyScript();
      expect(s.post(msg({ action }))).toEqual(REFUSED);
      expect(s.rows('Log').map((r) => r.action)).toEqual(['unknown']);
    }
  });
});

describe('R-17: large messages', () => {
  const order = () => structuredClone(load('order.create').cases.find((c) => c.id === 'smallest order').request);
  test('the size limits: the last length passes, the next is refused, and the lock is never taken', () => {
    for (const [limit, action] of [[contract.maxBody.other, 'campaign.remaining'], [contract.maxBody.beforeParsing, 'request.uploadPhoto']]) {
      const s = readyScript();
      const empty = JSON.stringify(msg({ action, payload: { campaignId: 'x', pad: '' } })).length;
      const body = (n) => msg({ action, payload: { campaignId: 'x', pad: 'x'.repeat(n - empty) } });
      const lastError = () => s.rows('Log').at(-1).error;
      const reply = s.post(body(limit));
      expect(reply).not.toEqual(REFUSED);
      expect(lastError()).not.toBe('TOO_LONG');
      const over = s.post(body(limit + 1));
      expect(over).toEqual(REFUSED);
      expect(lastError()).toBe('TOO_LONG');
      expect(s.g.ops).not.toContain('lock');
    }
  });
  test('51 lines, or a field over its length, is refused without the lock', () => {
    const lines = order();
    lines.payload.items = Array.from({ length: 51 }, () => ({ slug: 'sample-rakhi-red', qty: 1 }));
    const long = order();
    long.payload.note = 'x'.repeat(501);
    for (const [request, field] of [[lines, 'items'], [long, 'note']]) {
      const s = readyScript();
      expect(s.post(request).error).toMatchObject({ code: 'INVALID_FIELD', field });
      expect(s.g.ops).not.toContain('lock');
      expect(s.g.fetches).toEqual([]);
    }
  });
});

describe('field checks (LLD-05 section 4a)', () => {
  const { ctx } = createScript();
  const read = (action, payload) => {
    try {
      return { value: JSON.parse(JSON.stringify(ctx.readFields_(payload, action))) };
    } catch (e) {
      if (!e.reply) throw e;
      return { field: e.reply.error.field };
    }
  };
  for (const file of exampleFiles().filter((f) => contract.actions[f] && f !== 'event.log')) {
    test(`${file}: refuses exactly the payloads marked breaksLimit`, () => {
      for (const c of load(file).cases) {
        const badKey = c.breaksLimit && !new RegExp(contract.rules.token).test(c.request.key ?? 'x'.repeat(22));
        const result = read(file, c.request.payload);
        // "unless bulk with a cart" is not for this step: the handler of L4-1 checks it.
        if (c.id === 'no description') continue;
        expect('field' in result, c.id).toBe(Boolean(c.breaksLimit) && !badKey);
        if (c.breaksLimit && !badKey && c.reply.error.code === 'INVALID_FIELD') expect(result.field, c.id).toBe(c.reply.error.field);
      }
    });
  }

  const full = () => structuredClone(load('order.create').cases[0].request);
  test('agrees with the contract guard on thousands of damaged orders', () => {
    const odd = [null, '', ' ', 0, -1, 1.5, 1001, NaN, true, 'x', '9'.repeat(10), 'x'.repeat(501), [], {}, ['a'], '\u200b', '\u3164', '=1+1', '\t', 'A\nB', '2026-02-30', '__proto__', 'constructor', '\u0928\u092e\u0938\u094d\u0924\u0947', 1e21, '110001'];
    let seed = 11;
    const next = (n) => (seed = (seed * 48271) % 2147483647) % n;
    const places = (o, at = []) => Object.entries(o).flatMap(([k, v]) => [[...at, k], ...(v && typeof v === 'object' ? places(v, [...at, k]) : [])]);
    const seen = { good: 0, bad: 0 };
    for (let i = 0; i < 4000; i++) {
      const r = full();
      for (let n = 1 + next(2); n > 0; n--) {
        const all = places(r.payload).filter((p) => p[0] !== 'source');
        const path = all[next(all.length)];
        const parent = path.slice(0, -1).reduce((o, k) => o[k], r.payload);
        if (next(4) === 0 && !Array.isArray(parent)) delete parent[path.at(-1)];
        else parent[path.at(-1)] = odd[next(odd.length)];
      }
      const sent = JSON.parse(JSON.stringify(r));
      // The guard calls an optional text that is empty after cleaning a problem; for the server it counts
      // as left out (LLD-05 section 4a, rule 1).
      const leftOut = /^(note|giftMessage|customer\.(city|state)|items\[\d\]\.personalisation\.\w+): length 0 /;
      const problems = requestProblems(sent).filter((p) => !p.endsWith('not in the table') && !leftOut.test(p));
      const result = read('order.create', sent.payload);
      seen[problems.length ? 'bad' : 'good']++;
      expect('field' in result, JSON.stringify([problems, result, sent.payload])).toBe(problems.length > 0);
      if (result.field) expect(result.field).toMatch(new RegExp(contract.rules.fieldPath));
    }
    expect(Math.min(seen.good, seen.bad)).toBeGreaterThan(200);
  });
  test('text is cleaned, not cut or refused, and unknown fields are left out', () => {
    const p = full().payload;
    p.customer.name = '  Sample\u200b\tCustomer\u00ad ';
    p.note = ' a\r\nb\rc\u202e ';
    p.giftMessage = '\u200b\u3164 ';
    p.approved = true;
    p.customer.role = 'owner';
    const { value } = read('order.create', p);
    expect(value.customer.name).toBe('Sample Customer');
    expect(value.note).toBe('a\nb\nc');
    expect('giftMessage' in value).toBe(false);
    expect(value.approved ?? value.customer.role).toBeUndefined();
  });
  test('the two joiners of Marathi stay in a name', () => {
    const p = full().payload;
    p.customer.name = '\u0936\u0930\u094d\u200d\u092e\u093f\u0932\u093e \u0915\u094d\u200c\u0937';
    expect(read('order.create', p).value.customer.name).toBe(p.customer.name);
  });
  test('a bad source value is dropped, never a reason to refuse', () => {
    for (const source of [null, 'x', [], { utmSource: 5, utmMedium: 'post' }, { utmSource: `a${PHONE}`, utmMedium: 'post' }, { landingPath: '/90000-00001/', utmMedium: 'post' }, { referrerHost: 'a@b', utmMedium: 'post' }]) {
      const { value } = read('order.create', { ...full().payload, source });
      expect(value.source?.utmSource ?? value.source?.landingPath ?? value.source?.referrerHost).toBeUndefined();
      if (source?.utmMedium) expect(value.source.utmMedium).toBe('post');
    }
  });
  test('R-27: a personalisation name that was sent is not in the reply', () => {
    const p = full().payload;
    for (const sent of [{ 'zebra-testname': 5 }, { Zebra: 'x' }, { constructor: null }]) {
      p.items[0].personalisation = sent;
      expect(read('order.create', p)).toEqual({ field: 'items[0].personalisation' });
    }
  });
});

describe('keys (R-10)', () => {
  test('a missing or badly shaped key gets the key reply and saves nothing', () => {
    const c = load('order.create').cases.find((x) => x.id === 'key too short');
    for (const key of [undefined, null, 5, '', 'pricing', 'x'.repeat(21), 'x'.repeat(23), 'x'.repeat(300), `${'x'.repeat(21)}!`, `${'x'.repeat(22)}\n`]) {
      const s = readyScript();
      expect(s.post({ ...c.request, key })).toEqual(c.reply);
      expect(changes(s)).toEqual([]);
    }
  });
});

test('tokens: one purpose, ID or index never works as another, and a short secret is refused', () => {
  const { ctx, g } = createScript();
  const seen = new Set();
  for (const purpose of ['claim', 'pay', 'upload']) for (const id of ['TK-260101-AAAA', 'TK-260101-AAAB']) for (const i of ['', 0, 1]) seen.add(ctx.token_(purpose, id, i));
  expect(seen.size).toBe(18);
  for (const t of seen) expect(t).toMatch(new RegExp(contract.rules.token));
  expect(ctx.token_('claim', 'TK-260101-AAAA', '')).toBe(ctx.token_('claim', 'TK-260101-AAAA', ''));
  expect(ctx.sameText_('abc', 'abc')).toBe(true);
  for (const other of ['abd', 'ab', 'abcd', '', null, undefined, ['abc']]) expect(ctx.sameText_('abc', other)).toBe(false);
  for (const secret of [undefined, '', 'x'.repeat(31)]) {
    g.props.PAY_TOKEN_SECRET = secret;
    if (secret === undefined) delete g.props.PAY_TOKEN_SECRET;
    expect(() => ctx.token_('claim', 'TK-260101-AAAA', '')).toThrow();
  }
});

test('no name stands twice in the script: Google loads all files into one space, and the last one wins in silence', () => {
  const names = gsFiles().flatMap((file) => [...gsSource(file).matchAll(/^(?:function|var|const|let)\s+(\w+)/gm)].map((m) => m[1]));
  expect(names.length).toBeGreaterThan(300);
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
});
