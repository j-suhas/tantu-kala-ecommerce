// request.create from message to saved row and email, through the real doPost (L4-1 part B; LLD-06 sections 2 and 3).
import { describe, expect, test } from 'vitest';
import { contract, EMAIL, load, OTHER_PHONE, PHONE } from '../contracts/load.mjs';
import { comparable, during, example, HOUR, MINUTE, NOON, probe, problemsOf, readyScript, SETUP } from './harness.mjs';
import { OWNER, shop } from './owner-kit.mjs';

const { cases } = load('request.create');
const FULL = example('request.create', 'custom piece with two photos').request;
const BULK = example('request.create', 'bulk request from the bag').request;
const LIMIT = contract.limits['request.day'].count;
const code = (r) => (r.ok ? 'OK' : r.error.code);
const lastLog = (s) => s.rows('Log').at(-1);
const broken = () => { throw new Error('zebra: Google is away'); };
/** A new request; `i` gives its key and phone. */
const ask = (i, change) => {
  const m = structuredClone(FULL);
  m.key = `FAKE-wish-key-${String(i).padStart(8, '0')}`;
  m.payload.contact.phone = String(Number(PHONE) + i);
  change?.(m.payload, m);
  return m;
};
const seedDay = (s, count, over = {}) => {
  for (let i = 0; i < count; i++) s.seed('Requests', { id: `RQ-260101-S${i}`, key: `seed-${i}`, createdAt: new Date(NOON), status: 'New', ...over });
};

describe('every example of the contract', () => {
  const setups = {
    'same key, same message again': (s) => s.post(FULL),
    'same key, other phone': (s) => s.post(FULL),
    'too many tries': (s) => seedDay(s, LIMIT),
    'try again': (s) => (s.g.refuseLock = 1),
  };
  // Two values of a reply are made at run time: only their form can be compared.
  const shape = (reply) => comparable({ ...reply, ...(reply.data?.uploadTokens && { data: { ...reply.data, uploadTokens: reply.data.uploadTokens.length } }) });
  for (const c of cases) {
    test(c.id, () => {
      const s = readyScript();
      setups[c.id]?.(s);
      const before = s.rows('Requests').length;
      const reply = s.post(c.request);
      expect(shape(reply)).toEqual(shape(c.reply));
      if (c.request.hp === '') expect(problemsOf('request.create', reply)).toEqual([]);
      const isNew = c.reply.ok && c.request.hp === '' && !c.id.startsWith('same key');
      expect(s.rows('Requests')).toHaveLength(before + (isNew ? 1 : 0));
      if (!reply.ok) expect(JSON.stringify(reply)).not.toContain('RQ-');
      expect(s.rows('Orders')).toEqual([]);
    });
  }
});

describe('what is saved', () => {
  test('a custom piece, the whole row; its reply has one token for each photo, all different', () => {
    const s = readyScript();
    const { requestId, uploadTokens } = s.post(FULL).data;
    expect(requestId).toMatch(/^RQ-260101-/);
    expect(new Set(uploadTokens).size).toBe(2);
    expect(s.rows('Requests')).toEqual([{
      id: requestId, key: FULL.key, payloadHash: expect.stringMatching(/^[\w-]{43}$/), type: 'custom', createdAt: s.date(new Date(NOON).toISOString()),
      name: 'Sample Customer', phone: `+91${PHONE}`, email: EMAIL, company: '', quantity: 2, budget: 'Sample budget', occasion: 'Sample occasion',
      neededBy: '2026-02-01', description: 'Sample description of a piece.', cart: '', address: '', pincode: '', city: '', state: '',
      photosFolderUrl: '', photoCount: 2, status: 'New', quotedValue: '', quoteValidUntil: '', orderRef: '', check: '',
    }]);
    expect(s.rows('Customers')).toEqual([]); // a question makes nobody a customer
    expect(lastLog(s)).toMatchObject({ action: 'request.create', code: 'OK', error: '' });
  });
  test('a bag for many people: one line for each piece, with its choices; and an address when one is sent', () => {
    const s = readyScript();
    s.post(BULK);
    expect(s.rows('Requests')[0]).toMatchObject({ type: 'bulk', company: 'Sample Company', description: '', cart: '12 \u00d7 sample-rakhi-red\n10 \u00d7 sample-keychain (initials: AB; colour: Sample colour 1)' });
    s.post(example('request.create', 'order over the limit sent as a quote request').request);
    expect(s.rows('Requests')[1]).toMatchObject({ address: '1 Sample Street, Sample Area', pincode: '110001', city: 'Sample City', state: 'Sample State' });
  });
  test('a bag without a quantity: the pieces of the bag are counted; a quantity she typed stays', () => {
    const s = readyScript();
    const cart = [{ slug: 'sample-rakhi-red', qty: 1000 }, { slug: 'sample-keychain', qty: 200 }];
    s.post(ask(1, (p) => { Object.assign(p, { type: 'bulk', cart }); delete p.quantity; }));
    s.post(ask(2, (p) => Object.assign(p, { type: 'bulk', cart, quantity: 7 })));
    s.post(ask(3, (p) => { delete p.quantity; }));
    expect(s.rows('Requests').map((r) => r.quantity)).toEqual([1200, 7, '']);
  });
  test('the longest message that the contract allows fits in the cells (Google: 50,000 signs each)', () => {
    const s = readyScript();
    const line = { slug: 'a'.repeat(60), qty: 1000, personalisation: Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`${n}`.padEnd(40, 'b'), 'x'.repeat(60)])) };
    expect(code(s.post(ask(1, (p) => Object.assign(p, { type: 'bulk', description: 'x'.repeat(1000), cart: Array(50).fill(line) }))))).toBe('OK');
    for (const v of Object.values(s.rows('Requests')[0])) expect(String(v).length).toBeLessThan(50_000);
  });
  test('a bag does not make up for the words of a custom request, and a bulk one without a bag needs words', () => {
    const s = readyScript();
    const { cart } = BULK.payload;
    for (const change of [{ type: 'custom', cart }, { type: 'bulk' }, { type: 'custom', description: ' \u200b ' }]) {
      const reply = s.post(ask(1, (p) => (delete p.description, Object.assign(p, change))));
      expect(reply.error).toMatchObject({ code: 'INVALID_FIELD', field: 'description' });
    }
    expect(s.rows('Requests')).toEqual([]);
  });
  test('R-31, R-32: whatever a customer types is text in every column', () => {
    for (const typed of ['=1+1', '+91', '-5', '@home', '1/2', '0012', '1e5', 'TRUE', "'quoted", '=HYPERLINK("http://x.example")']) {
      const s = readyScript();
      const bag = [{ slug: '1-2', qty: 1, personalisation: { a: typed } }];
      const reply = s.post(ask(1, (p) => Object.assign(p, { description: typed, budget: typed, occasion: typed, cart: bag, contact: { ...p.contact, company: typed }, delivery: { address: `${typed} Sample Street`, pincode: '110001', city: typed, state: typed } })));
      expect(code(reply), typed).toBe('OK');
      expect(s.rows('Requests')[0]).toMatchObject({ description: typed, budget: typed, occasion: typed, company: typed, city: typed, state: typed, address: `${typed} Sample Street`, neededBy: '2026-02-01', pincode: '110001' });
      expect(JSON.stringify(s.g.sheets)).not.toContain('#RAN');
    }
  });
  test('nothing in the message sets a field of the owner', () => {
    const s = readyScript();
    s.post(ask(1, (p) => Object.assign(p, { id: 'RQ-260101-AAAA', status: 'Accepted', quotedValue: 1, orderRef: 'TK-260101-AAAA', photosFolderUrl: 'https://evil.example', check: 'x' })));
    expect(s.rows('Requests')[0]).toMatchObject({ status: 'New', quotedValue: '', orderRef: '', photosFolderUrl: '', check: '' });
    expect(s.rows('Requests')[0].id).not.toBe('RQ-260101-AAAA');
  });
  test('REQUESTS_OPEN is anything but true: refused like orders that are off, nothing saved; a repeat still gets its answer', () => {
    for (const value of [undefined, '', 'false', 'TRUE', 'yes', ' true']) {
      const s = shop();
      const first = s.post(FULL).data;
      s.g.props.REQUESTS_OPEN = value;
      if (value === undefined) delete s.g.props.REQUESTS_OPEN;
      expect(s.post(ask(2)), value).toEqual(example('order.create', 'our fault, or ordering is off').reply);
      expect(lastLog(s).error).toBe('CLOSED');
      expect(s.post(FULL).data).toEqual(first);
      expect([s.rows('Requests').length, s.g.mail.length]).toEqual([1, 1]);
      expect(code(s.post(example('order.create', 'full order').request))).toBe('OK');
    }
  });
  test('orders switched off do not switch off questions; a missing secret does, and nothing is saved', () => {
    const s = readyScript({ props: { ...SETUP, ORDERS_OPEN: 'false' } });
    expect(code(s.post(FULL))).toBe('OK');
    s.g.props.PAY_TOKEN_SECRET = 'short';
    expect(s.post(ask(2)).error).toMatchObject({ code: 'SERVER', retryable: false });
    expect(s.rows('Requests')).toHaveLength(1);
  });
});

describe('R-10: one key, one request', () => {
  test('a repeat gives the same number and tokens: with a lost cache, a sorted tab, another status and the next day', () => {
    const s = readyScript();
    const first = s.post(FULL).data;
    s.post(ask(2));
    const steps = [() => {}, () => s.clearCache(), () => s.sheet('Requests').rows.push(...s.sheet('Requests').rows.splice(1).reverse()), () => s.setCell('Requests', 1, 'status', 'Quoted'), () => (s.g.now += 30 * HOUR)];
    for (const step of steps) {
      step();
      expect(s.post(FULL).data).toEqual(first);
    }
    expect(s.rows('Requests')).toHaveLength(2);
  });
  test('any other word with the same key: field "key", and nothing of the first one', () => {
    const s = readyScript();
    const { requestId, uploadTokens } = s.post(FULL).data;
    const changes = [(p) => (p.contact.phone = OTHER_PHONE), (p) => (p.description += '!'), (p) => (p.photoCount = 3), (p) => (p.type = 'bulk')];
    for (const change of changes) {
      const m = structuredClone(FULL);
      change(m.payload);
      const reply = s.post(m);
      expect(reply.error).toMatchObject({ code: 'INVALID_FIELD', field: 'key', retryable: false });
      for (const secret of [requestId, ...uploadTokens]) expect(JSON.stringify(reply)).not.toContain(secret);
    }
    expect(s.rows('Requests')).toHaveLength(1);
  });
  test('an order and a request may have the same key: each action has its own', () => {
    const s = readyScript();
    const order = example('order.create', 'full order').request;
    s.post(order);
    expect(s.post({ ...FULL, key: order.key }).data.requestId).toMatch(/^RQ-/);
  });
  test('the owner copies the row to write down another request: a repeat never gets that other number', () => {
    const s = readyScript();
    const { requestId } = s.post(FULL).data;
    const copy = [...s.sheet('Requests').rows[1]];
    copy[0] = 'RQ-260101-ZZZZ';
    copy[5] = 'Sample Other';
    s.sheet('Requests').rows.splice(1, 0, copy);
    s.clearCache();
    expect(s.post(FULL).data.requestId).toBe(requestId);
  });
  for (const mode of ['before', 'after', 'copy']) {
    test(`a fault ${mode} each call, or a copy that arrives there: one request, true replies, one email or a mark`, { timeout: 120_000 }, () => {
      const dry = shop();
      const total = probe(dry);
      expect(dry.post(FULL).ok).toBe(true);
      expect(total.n).toBeGreaterThan(20);
      for (let k = 1; k <= total.n; k++) {
        if (mode === 'copy' && /\.get(Script|ActiveSpread)\w+$/.test(total.calls[k - 1])) continue; // does nothing yet
        const about = `${mode} call ${k}, ${total.calls[k - 1]}`;
        const s = shop();
        const p = probe(s);
        let copy;
        p.hook = (c) => {
          if (c.n !== k || c.when !== (mode === 'after' ? 'after' : 'before')) return;
          p.hook = null;
          if (mode !== 'copy') broken();
          copy = s.post(FULL);
        };
        const first = s.post(FULL);
        p.hook = null;
        const isStuck = s.g.locked;
        const word = lastLog(s)?.error;
        s.g.locked = false;
        if (!first.ok) expect(first.error, about).toMatchObject({ code: 'SERVER', retryable: true });
        s.g.now += MINUTE;
        const later = s.post(FULL);
        expect(later.ok, about).toBe(true);
        for (const r of [first, copy].filter((x) => x?.ok)) expect(r.data, about).toEqual(later.data);
        expect(s.rows('Requests').map((r) => r.id), about).toEqual([later.data.requestId]);
        expect(s.g.mail.length, about).toBeLessThanOrEqual(1);
        expect(s.g.mail.length === 1 || s.rows('Requests')[0].check === 'no-email' || (isStuck && word === 'NO_EMAIL'), about).toBe(true);
        expect(JSON.stringify([first, s.rows('Log'), s.g.console]), about).not.toContain('zebra');
      }
    });
  }
});

describe('R-14: limits', () => {
  test('500 requests on one day: 100 are saved, the rest refused, and a real customer who repeats gets her answer', () => {
    const s = shop();
    const mine = s.post(ask(0)).data;
    const codes = Array.from({ length: 500 }, (_, i) => ((s.g.now += MINUTE / 2), code(s.post(ask(i + 1)))));
    expect(codes.filter((c) => c === 'OK')).toHaveLength(LIMIT - 1);
    expect(new Set(codes.slice(LIMIT - 1))).toEqual(new Set(['RATE_LIMITED']));
    expect(s.rows('Requests')).toHaveLength(LIMIT);
    expect(lastLog(s).error).toBe('REQUEST_DAY');
    for (const lost of [false, true]) {
      if (lost) s.clearCache();
      expect(s.post(ask(0)).data).toEqual(mine);
    }
    expect(s.g.quota).toBeGreaterThanOrEqual(contract.numbers.emailReserve);
    s.g.now = Date.parse('2026-01-01T18:30:00Z'); // midnight in India
    expect(code(s.post(ask(900)))).toBe('OK');
  });
  test('the last one of the day is saved by a copy while this one is checked: never "too many"', () => {
    const s = readyScript();
    seedDay(s, LIMIT - 1);
    let copy;
    // The first look has found nothing. The copy is saved then, and marks the day as full.
    const done = during(s, 'Requests.getValues', 'after', () => (copy = s.post(ask(1))), 2);
    expect(s.post(ask(1)).data).toEqual(copy?.data);
    expect(done.yet).toBe(true);
  });
  test('rows that the owner wrote down, and those of yesterday, do not count', () => {
    const s = readyScript();
    seedDay(s, LIMIT, { key: '' });
    seedDay(s, LIMIT, { createdAt: new Date(NOON - 24 * HOUR) });
    expect(code(s.post(ask(1)))).toBe('OK');
  });
  test('the fourth of one phone, and the 21st of the hour, are saved with a mark and without an email; orders do not count', () => {
    const s = shop();
    for (let i = 0; i < 4; i++) s.post(example('order.create', 'full order').request);
    for (let i = 0; i < 4; i++) s.post(ask(i, (p) => (p.contact.phone = PHONE)));
    expect(s.rows('Requests').map((r) => r.check)).toEqual(['', '', '', 'phone']);
    for (let i = 4; i < 25; i++) s.post(ask(i));
    expect(s.rows('Requests').map((r) => r.check).slice(4)).toEqual([...Array(16).fill(''), ...Array(5).fill('many')]);
    expect(s.g.mail.filter((m) => m[1].startsWith('New request'))).toHaveLength(19);
  });
});

describe('REQ-4: the email to the owner', () => {
  test('whole, and to nobody else', () => {
    const s = shop();
    const { requestId } = s.post(FULL).data;
    expect(s.g.mail).toEqual([[OWNER, `New request ${requestId}, custom`, `New request ${requestId}

Type: custom
Photos: 2, they come in after this email, one by one
Needed by: 2026-02-01

What the customer wrote, name and phone are in the Sheet:
https://sheet.example/fake-test-sheet-id

This is a question and not an order: nothing is paid.`]]);
    s.post(BULK);
    expect(s.g.mail[1][2]).toContain('Type: bulk\nPhotos: none\nNeeded by: not given\n');
  });
  test('R-28, R-18: no word of the customer in the email, the Log or a refusal, and none to the address in the form', () => {
    const s = shop();
    const zebra = (p) => Object.assign(p, {
      type: 'bulk', description: 'zebra\nPhotos: 9', budget: 'zebra', occasion: 'zebra', cart: [{ slug: 'zebra', qty: 1, personalisation: { zebra: 'zebra' } }],
      contact: { name: 'Zebra', phone: PHONE, email: `zebra${EMAIL}`, company: 'zebra' }, delivery: { address: 'zebra street 1', pincode: '110001', city: 'zebra', state: 'zebra' },
    });
    const replies = [s.post(ask(1, zebra)), s.post(ask(1, (p) => (zebra(p), (p.budget += '2')))), s.post(ask(2, (p) => (zebra(p), (p.contact.phone = 'zebra'))))];
    expect(replies.map(code)).toEqual(['OK', 'INVALID_FIELD', 'INVALID_FIELD']);
    expect(s.g.mail).toHaveLength(1);
    expect(s.g.mail[0][0]).toBe(OWNER);
    const out = JSON.stringify([replies, s.g.mail, s.rows('Log'), s.g.console]);
    expect(out).not.toMatch(/zebra/i);
    for (const secret of [PHONE, EMAIL, '110001']) expect(out).not.toContain(secret);
  });
  test('no emails left: saved, marked, and the list of the morning names it', () => {
    const s = shop();
    s.g.quota = contract.numbers.emailReserve;
    const { requestId } = s.post(FULL).data;
    expect(s.rows('Requests')[0].check).toBe('no-email');
    s.g.now += 21 * HOUR;
    s.ctx.dailyJob();
    expect(s.g.mail[0][2]).toContain(`Requests without an answer (1)\n- ${requestId}, custom, 2026-01-01 12:00. Please check: no email could be sent when this request came in.`);
  });
});
