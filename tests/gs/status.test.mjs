// order.status through the real doPost (L5-1; R-22, R-24, R-25, R-48; LLD-05 sections 3 and 4, LLD-06 sections 2a and 3).
import { describe, expect, test } from 'vitest';
import { contract, EMAIL, load, OTHER_PHONE, PHONE } from '../contracts/load.mjs';
import { comparable, during, example, HOUR, MINUTE, probe } from './harness.mjs';
import { all, at, flip, ME, NEXT, OTHER, put, row, shop } from './owner-kit.mjs';

const NOBODY = 'TK-260101-ZZZZ';
const NUMBER = 'EM000000000IN';
const INDIA_POST = 'India Post Speed Post';
const NOT_FOUND = example('order.status', 'wrong phone').reply;
const TOO_MANY = example('order.status', 'sixth wrong try, order exists').reply;
const AGAIN = example('order.status', 'try again').reply;
const LIMIT = contract.limits['lookup.ref'].count;

const message = (ref, phone, more) => ({ v: 1, action: 'order.status', buildId: 'b1', hp: '', payload: { ref, phone }, ...more });
const ask = (s, ref = ME, phone = PHONE) => s.post(message(ref, phone));
/**
 * Without the guard of the harness, which takes any ten digits from 6 on for a phone, also inside a tracking
 * number (work/L5-1/guards.patch). Only for replies that hold such a number.
 */
const askPlain = (s) => JSON.parse(s.ctx.doPost({ postData: { contents: JSON.stringify(message(ME, PHONE)) } }).text);
const code = (reply) => (reply.ok ? 'OK' : reply.error.code);
const word = (s) => s.rows('Log').at(-1).error;
/** An order of this customer between two of somebody else. */
const withOrder = (over) => put(put(put(shop(), NEXT, { phone: OTHER }), ME, over), 'TK-260101-CCCC', { phone: OTHER });
const shipped = (over) => withOrder({ status: 'Shipped', shippedAt: at(-HOUR), courier: INDIA_POST, consignment: NUMBER, ...over });
const couriers = (s, list) => (s.seed('Settings', { key: 'couriers', value: JSON.stringify(list) }), s);
const TEMPLATE = [{ name: 'DTDC', trackingUrlTemplate: 'https://www.dtdc.com/track?no={number}' }];

describe('every example of the contract', () => {
  const FAKA = 'TK-000000-FAKA';
  const LINK = 'https://courier.example/track/{number}';
  const sample = { status: 'Shipped', courier: 'Sample Courier', consignment: 'SAMPLE000000IN' };
  const rows = {
    'being made': { status: 'In making' },
    'shipped, with a tracking link': sample,
    'shipped, no link': sample,
    'shipped, tracking cell holds a phone': { ...sample, consignment: Number(PHONE) },
  };
  const fail = (s, ref, phone) => { for (let i = 0; i < LIMIT; i++) ask(s, ref, phone); };
  const before = {
    'shipped, with a tracking link': (s) => { s.ctx.COURIER_HOSTS_.push('courier.example'); couriers(s, [{ name: 'Sample Courier', trackingUrlTemplate: LINK }]); },
    'sixth wrong try, order exists': (s) => fail(s, FAKA, OTHER_PHONE),
    'sixth wrong try, unknown reference': (s) => fail(s, 'TK-000000-NNNN', OTHER_PHONE),
    'right details inside the block': (s) => fail(s, FAKA, OTHER_PHONE),
    'try again': (s) => { s.g.fail.read = () => { throw new Error('Google is away'); }; },
  };
  for (const c of load('order.status').cases)
    test(c.id, () => {
      const s = put(put(shop(), FAKA, rows[c.id]), 'TK-0000-FA4E', { status: 'Delivered', channel: 'legacy' });
      before[c.id]?.(s);
      expect(comparable(s.post(c.request))).toEqual(comparable(c.reply));
    });
});

describe('the right pair', () => {
  test('every status of the list, with the time of its change; the lookup changes nothing', () => {
    for (const status of ['Placed', 'Payment claimed', 'Paid', 'In making', 'Shipped', 'Delivered', 'Cancelled', 'Expired']) {
      const s = withOrder({ status, statusAt: at(-MINUTE) });
      const orders = JSON.stringify(s.rows('Orders'));
      expect(ask(s).data).toEqual({ status, updatedAt: at(-MINUTE).toISOString() });
      expect(JSON.stringify(s.rows('Orders'))).toBe(orders);
      expect(s.g.ops.filter((o) => /^(lock|write (?!Log)|mail)/.test(o))).toEqual([]);
    }
  });
  test('courier, number and link only while the parcel is on its way or there', () => {
    for (const status of ['Shipped', 'Delivered'])
      expect(ask(shipped({ status })).data).toMatchObject({ status, courier: INDIA_POST, trackingNumber: NUMBER, trackingUrl: 'https://www.indiapost.gov.in/' });
    // Set back, or a copied row that still has the cells of the other parcel.
    for (const status of ['Placed', 'Payment claimed', 'Paid', 'In making', 'Cancelled', 'Expired'])
      expect(Object.keys(ask(shipped({ status })).data), status).toEqual(['status', 'updatedAt']);
  });
  test('R-22: the reply has the fixed fields and nothing of the customer', () => {
    const s = shipped({ email: EMAIL, ownerNotes: 'Sample secret', paymentRef: '600112345678' });
    const reply = ask(s);
    expect(Object.keys(reply.data).sort()).toEqual(['courier', 'status', 'trackingNumber', 'trackingUrl', 'updatedAt']);
    expect(JSON.stringify(reply)).not.toMatch(new RegExp(`${PHONE}|Sample|Pune|411038|519|600112345678|${ME}`));
  });
  test('a sorted tab, also in the middle of the lookup, and a changed status', () => {
    const s = withOrder({ status: 'Paid' });
    flip(s);
    expect(ask(s).data.status).toBe('Paid');
    for (const when of ['before', 'after']) {
      const t = withOrder({ status: 'Paid' });
      const done = during(t, 'Orders.getValues', when, () => flip(t), 2); // the first one reads the column names
      expect(ask(t).data.status).toBe('Paid');
      expect(done.yet).toBe(true);
    }
    s.setCell('Orders', s.rows('Orders').findIndex((r) => r.ref === ME), 'status', 'In making');
    expect(ask(s).data.status).toBe('In making');
  });
  test('the phone as the owner may type it', () => {
    const [a, b] = [PHONE.slice(0, 5), PHONE.slice(5)];
    const forms = [PHONE, Number(PHONE), Number(`91${PHONE}`), `0${PHONE}`, `91${PHONE}`, `+91 ${a} ${b}`, `${a}-${b}`, `(+91) ${a}.${b}`, `0091${PHONE}`, `\u202A+91\u00A0${a}\u00A0${b}\u202C`, ` ${PHONE} `];
    for (const phone of forms) expect(code(ask(withOrder({ phone }))), String(phone)).toBe('OK');
  });
  test('a cell with no phone, half a phone, another country or two phones fits nobody', () => {
    for (const phone of ['', 'WhatsApp', PHONE.slice(1), `1${PHONE}`, `+44${PHONE}`, `${OTHER_PHONE} / ${PHONE}`, `${PHONE}, ${OTHER_PHONE}`, `${PHONE}1`])
      expect(ask(withOrder({ phone })), phone).toEqual(NOT_FOUND);
  });
});

describe('a time that cannot be right', () => {
  const bad = ['', 'yesterday', 20260101, at(HOUR), new Date('1899-12-30T09:30:00Z')];
  test('the time of that status counts, when it is there', () => {
    for (const statusAt of bad)
      for (const [status, column] of [['Paid', 'paidAt'], ['Shipped', 'shippedAt'], ['Delivered', 'deliveredAt']])
        expect(ask(withOrder({ status, statusAt, [column]: at(-2 * HOUR) })).data).toEqual({ status, updatedAt: at(-2 * HOUR).toISOString() });
  });
  test('else no time is made up: the customer is sent to WhatsApp', () => {
    for (const statusAt of bad)
      for (const status of ['Placed', 'In making', 'Cancelled', 'Shipped']) {
        const s = withOrder({ status, statusAt, paidAt: at(-HOUR) });
        expect(ask(s).error).toMatchObject({ code: 'SERVER', retryable: false });
        expect(word(s)).toBe('BAD_ROW');
      }
  });
});

test('a status typed by hand that is not on the list is never passed on, nor called "not found"', () => {
  for (const status of ['posted', 'shipped', 'Shipped ', '', 5, 'constructor']) {
    const s = shipped({ status });
    expect(ask(s).error, String(status)).toMatchObject({ code: 'SERVER', retryable: false });
    expect(word(s)).toBe('BAD_ROW');
  }
});

describe('R-22: a wrong pair', () => {
  // What a stranger could try, on rows that could give something away.
  const odd = {
    'wrong phone': () => [withOrder(), ME, OTHER_PHONE],
    'wrong reference': () => [withOrder(), NOBODY, PHONE],
    'both wrong': () => [withOrder(), NOBODY, OTHER_PHONE],
    'the reference of another customer': () => [withOrder(), NEXT, PHONE],
    'no orders at all': () => [shop(), ME, PHONE],
    'a closed order, wrong phone': () => [withOrder({ status: 'Cancelled' }), ME, OTHER_PHONE],
    'a status that is not on the list, wrong phone': () => [withOrder({ status: 'posted' }), ME, OTHER_PHONE],
    'a time that cannot be read, wrong phone': () => [withOrder({ statusAt: '' }), ME, OTHER_PHONE],
    'the reference in two rows, right phone': () => [put(withOrder(), ME, { status: 'Shipped' }), ME, PHONE],
    'the reference in two rows, one is closed': () => [put(withOrder(), ME, { status: 'Cancelled' }), ME, PHONE],
    'the reference in two rows, two phones': () => [put(withOrder(), ME, { phone: OTHER }), ME, PHONE],
    'the reference in two rows, wrong phone': () => [put(withOrder(), ME, { status: 'posted' }), ME, OTHER_PHONE],
    'a bad shape': () => [withOrder(), 'hello', '123'],
    'a phone with +91 in the message': () => [withOrder(), ME, `+91${PHONE}`],
    'a list as the phone': () => [withOrder(), ME, [PHONE]],
    'no phone': () => [withOrder(), ME, null],
  };
  for (const [name, make] of Object.entries(odd))
    test(`${name}: the same reply, to the letter`, () => {
      const [s, ref, phone] = make();
      expect(JSON.stringify(ask(s, ref, phone))).toBe(JSON.stringify(NOT_FOUND));
    });

  test('a wrong phone and a wrong reference make the script do the same work', () => {
    const calls = (ref, phone) => {
      const s = withOrder();
      const p = probe(s);
      ask(s, ref, phone);
      return p.calls;
    };
    const wrongPhone = calls(ME, OTHER_PHONE);
    expect(wrongPhone.length).toBeGreaterThan(10);
    expect(calls(NOBODY, PHONE)).toEqual(wrongPhone);
    expect(calls(NEXT, PHONE)).toEqual(wrongPhone);
  });
});

describe('R-22: tries', () => {
  const orderReads = (s) => s.g.ops.filter((o) => o === 'read Orders').length;
  const phoneNo = (n) => String(Number(PHONE) + 10 + n);
  const refNo = (n) => `TK-260101-${'ABCDEFGH'[n]}ZZZ`;

  test('five wrong phones for one reference, then nobody gets an answer about it, and the Sheet stays closed', () => {
    for (const ref of [ME, NOBODY]) {
      const s = withOrder();
      for (let i = 0; i < LIMIT; i++) expect(ask(s, ref, phoneNo(i))).toEqual(NOT_FOUND);
      const reads = orderReads(s);
      expect(ask(s, ref, phoneNo(9))).toEqual(TOO_MANY);
      expect(ask(s, ref, PHONE)).toEqual(TOO_MANY);
      expect(orderReads(s)).toBe(reads);
      expect(word(s)).toBe('LOOKUPS');
    }
  });
  test('five wrong references for one phone, then the same', () => {
    for (const phone of [PHONE, phoneNo(1)]) {
      const s = withOrder();
      for (let i = 0; i < LIMIT; i++) expect(ask(s, refNo(i), phone)).toEqual(NOT_FOUND);
      expect(ask(s, refNo(6), phone)).toEqual(TOO_MANY);
      expect(ask(s, ME, phone)).toEqual(TOO_MANY);
      expect(code(ask(s, NEXT, OTHER_PHONE))).toBe('OK'); // somebody else is not held up
    }
  });
  test('the block ends ten minutes after the first wrong try, however often somebody tries meanwhile', () => {
    const s = withOrder();
    const start = s.g.now;
    for (let i = 0; i < LIMIT; i++) { ask(s, ME, OTHER_PHONE); s.g.now += MINUTE; }
    while (s.g.now < start + 10 * MINUTE) { expect(ask(s)).toEqual(TOO_MANY); s.g.now += MINUTE / 2; }
    expect(code(ask(s))).toBe('OK');
  });
  test('right lookups are never counted, and do not wipe out wrong ones', () => {
    const s = withOrder();
    for (let i = 0; i < 3 * LIMIT; i++) expect(code(ask(s))).toBe('OK');
    for (let i = 0; i < LIMIT - 1; i++) { ask(s, ME, phoneNo(i)); expect(code(ask(s))).toBe('OK'); }
    ask(s, ME, phoneNo(8));
    expect(ask(s)).toEqual(TOO_MANY);
  });
  test('a right lookup does not start the ten minutes', () => {
    const s = withOrder();
    ask(s);
    s.g.now += 9 * MINUTE;
    for (let i = 0; i < LIMIT; i++) ask(s, ME, OTHER_PHONE);
    s.g.now += 2 * MINUTE;
    expect(ask(s)).toEqual(TOO_MANY);
  });
  test('a refused try counts for nobody: not for the reference, when the phone is blocked', () => {
    const s = withOrder();
    for (let i = 0; i < LIMIT; i++) ask(s, refNo(i), phoneNo(1));
    for (let i = 0; i < LIMIT; i++) expect(ask(s, ME, phoneNo(1))).toEqual(TOO_MANY);
    expect(code(ask(s))).toBe('OK');
  });
  test('a try counts before the Sheet is read, so tries sent together do not all get through', () => {
    const s = withOrder();
    const inside = [];
    const nested = () => { if (inside.length < 8) inside.push(code(ask(s, ME, OTHER_PHONE))); };
    s.g.fail.read = (tab) => { if (tab === 'Orders') nested(); };
    ask(s, ME, OTHER_PHONE);
    expect(inside.filter((c) => c === 'NOT_FOUND')).toHaveLength(LIMIT - 1);
  });
  test('a bad shape and a fault at Google do not use up a try', () => {
    const s = withOrder();
    for (let i = 0; i < 2 * LIMIT; i++) ask(s, ME, '123');
    s.g.fail.read = () => { throw new Error('Google is away'); };
    for (let i = 0; i < 2 * LIMIT; i++) expect(ask(s)).toEqual(AGAIN);
    s.g.fail = {};
    expect(code(ask(s))).toBe('OK');
  });
  test('without the counters there is no answer at all', () => {
    const s = withOrder();
    s.g.fail.cache = () => { throw new Error('Google is away'); };
    expect(ask(s)).toEqual(AGAIN);
    expect(ask(s, ME, OTHER_PHONE)).toEqual(AGAIN);
    expect(orderReads(s)).toBe(0);
  });
  test('its counters are not those of "I\'ve paid"', () => {
    const s = withOrder();
    for (let i = 0; i < 2 * LIMIT; i++) ask(s, ME, OTHER_PHONE);
    const claim = { v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref: ME, claimToken: s.ctx.token_('claim', ME, '') } };
    expect(s.post(claim).data).toEqual({ status: 'Payment claimed' });
  });
});

test('R-24, R-25: phone and reference are in no log, no cache name, no console and no reply', () => {
  const s = shipped();
  ask(s);
  ask(s, ME, OTHER_PHONE);
  ask(s, NOBODY, PHONE);
  ask(s, ME, '123');
  s.g.fail.read = (tab) => { if (tab === 'Orders') throw new Error(`${PHONE} ${ME}`); };
  const reply = ask(s);
  const seen = JSON.stringify([s.rows('Log'), [...s.g.cache], s.g.console, s.g.mail, s.g.toasts, reply]);
  for (const text of [PHONE, OTHER_PHONE, ME, NOBODY]) expect(seen).not.toContain(text);
  expect(s.rows('Log').map((r) => [r.action, r.code, r.error])).toEqual([
    ['order.status', 'OK', ''], ['order.status', 'NOT_FOUND', 'OTHER_PHONE'], ['order.status', 'NOT_FOUND', 'NO_ORDER'],
    ['order.status', 'NOT_FOUND', 'FIELD'], ['order.status', 'SERVER', 'UNEXPECTED'],
  ]);
});

test('R-24, R-25: an address with reference and phone in it gets the fixed line, and reads nothing', () => {
  const s = withOrder();
  const plain = s.ctx.doGet({ parameter: {} }).text;
  const reads = s.g.ops.length;
  expect(s.ctx.doGet({ parameter: { action: 'order.status', ref: ME, phone: PHONE } }).text).toBe(plain);
  expect(s.g.ops.length).toBe(reads);
});

describe('the tracking number', () => {
  const show = (consignment, over) => { const s = shipped({ consignment, ...over }); return [askPlain(s).data, word(s)]; };

  test('real numbers are shown, long ones made of digits only too', () => {
    // 13 and 14 digits, 11 digits, and digits behind letters. Each holds ten digits that alone could be a phone.
    for (const n of ['1490812345678', '14908123456789', '79812345678', '20123456789', `SRTP${OTHER_PHONE}`, 'D00000001', NUMBER, 'AB-123456']) {
      expect(show(n)[0].trackingNumber, n).toBe(n);
      expect(show(n)[1], n).toBe('');
    }
  });
  test('typed by hand: as a number, with spaces, in small letters', () => {
    expect(show(1490812345678)[0].trackingNumber).toBe('1490812345678');
    expect(show(' em 000 000 000 in ')[0].trackingNumber).toBe(NUMBER);
  });
  test('a phone does not go out in any form, nor a link with it, and the Log says so', () => {
    const [a, b] = [OTHER_PHONE.slice(0, 5), OTHER_PHONE.slice(5)];
    const forms = [OTHER_PHONE, Number(OTHER_PHONE), `91${OTHER_PHONE}`, `0${OTHER_PHONE}`, `+91${OTHER_PHONE}`, `+91 ${a} ${b}`, `${a}-${b}`, `${a} ${b}`, `0091${OTHER_PHONE}`,
      `RAVI-${OTHER_PHONE}`, `Ravi ${OTHER_PHONE}`, `Ravi ${a} ${b}`, `123 ${OTHER_PHONE}`, `${OTHER_PHONE}${OTHER_PHONE}`, `${NUMBER} ${OTHER_PHONE}`, `${OTHER_PHONE} ${PHONE}`, `${OTHER_PHONE}-${PHONE}`, `X${PHONE}`, `12${PHONE}`, `${PHONE.slice(0, 5)}-${PHONE.slice(5)}X`];
    for (const consignment of forms) {
      const s = couriers(shipped({ consignment, courier: 'DTDC' }), TEMPLATE);
      expect(askPlain(s).data, String(consignment)).toEqual({ status: 'Shipped', updatedAt: at(-HOUR).toISOString(), courier: 'DTDC' });
      expect(word(s)).toBe('TRACKING');
    }
  });
  test('what cannot be a number is left out: an email, words, a date, a number Sheets has rounded', () => {
    for (const n of [EMAIL, 'see WhatsApp!', 'tomorrow', at(0), '=1+1', 'AB', '-12345', 'X'.repeat(41), 1234567890123456, 1.5, true]) {
      const [data, log] = show(n);
      expect(Object.keys(data), String(n)).toEqual(['status', 'updatedAt', 'courier']);
      expect(log).toBe('TRACKING');
    }
  });
  test('an empty cell is no mistake', () => {
    expect(show('')).toEqual([{ status: 'Shipped', updatedAt: at(-HOUR).toISOString(), courier: INDIA_POST }, '']);
  });
  test('a number that is also in the row of another customer is shown to neither; one parcel for two orders is fine', () => {
    for (const status of ['Shipped', 'Cancelled']) {
      const s = put(shipped(), 'TK-260101-DDDD', { phone: OTHER, status, consignment: 'em 000000000 in' });
      expect(ask(s).data).toEqual({ status: 'Shipped', updatedAt: at(-HOUR).toISOString(), courier: INDIA_POST });
      expect(word(s)).toBe('TRACKING');
    }
    const s = put(shipped(), 'TK-260101-DDDD', { phone: PHONE, status: 'Shipped', consignment: NUMBER });
    expect(ask(s).data.trackingNumber).toBe(NUMBER);
  });
  test('the courier: a phone, an email or a reference in the cell stays in the Sheet', () => {
    for (const courier of [`Ravi ${OTHER_PHONE}`, `Ravi ${OTHER_PHONE.slice(0, 5)}, ${OTHER_PHONE.slice(5)}`, EMAIL, `with ${NEXT}`, Number(OTHER_PHONE), 'x'.repeat(61)]) {
      const s = shipped({ courier });
      expect(ask(s).data, String(courier)).toEqual({ status: 'Shipped', updatedAt: at(-HOUR).toISOString(), trackingNumber: NUMBER });
      expect(word(s)).toBe('TRACKING');
    }
    expect(ask(shipped({ courier: ' Sample\u200B Courier ' })).data.courier).toBe('Sample Courier');
  });
});

describe('R-48: the link', () => {
  const link = (s) => askPlain(s).data.trackingUrl;
  test('from the list in Settings, with the number in it', () => {
    expect(link(couriers(shipped({ courier: 'DTDC', consignment: 'D00000001' }), TEMPLATE))).toBe('https://www.dtdc.com/track?no=D00000001');
    expect(link(couriers(shipped({ courier: 'DTDC' }), [{ name: 'DTDC', trackingPageUrl: 'https://www.dtdc.com/' }]))).toBe('https://www.dtdc.com/');
  });
  test('a courier that is not on the list has no link', () => {
    expect(link(couriers(shipped({ courier: 'Sample Courier' }), TEMPLATE))).toBeUndefined();
  });
  test('a hostile or look-alike address in Settings never goes out', () => {
    for (const url of ['javascript:alert("{number}")', 'http://www.dtdc.com/{number}', 'https://www.dtdc.com.evil.example/{number}', 'https://evil.example/{number}', 'https://{number}.dtdc.com/']) {
      const s = couriers(shipped({ courier: 'DTDC' }), [{ name: 'DTDC', trackingUrlTemplate: url }]);
      expect(ask(s).data, url).toEqual({ status: 'Shipped', updatedAt: at(-HOUR).toISOString(), courier: 'DTDC', trackingNumber: NUMBER });
    }
  });
  test('a number with signs in it cannot change host or path: it does not go out at all', () => {
    for (const consignment of ['../../x', 'a/b?c#d', `1234${'@'}evil.example`, '1234%2F', '{number}']) {
      const { data } = askPlain(couriers(shipped({ courier: 'DTDC', consignment }), TEMPLATE));
      expect(Object.keys(data), consignment).toEqual(['status', 'updatedAt', 'courier']);
    }
  });
  test('without the Settings tab, or with a fault there, the rest is still told', () => {
    const s = shipped();
    s.g.sheets.splice(s.g.sheets.indexOf(s.sheet('Settings')), 1);
    const t = shipped();
    t.g.fail.open = (n) => { if (n === 'Settings') throw new Error('Google is away'); };
    for (const x of [s, t]) expect(ask(x).data).toEqual({ status: 'Shipped', updatedAt: at(-HOUR).toISOString(), courier: INDIA_POST, trackingNumber: NUMBER });
  });
});

test('a fault at any single call: a true answer or "try again", never "not found", and nothing in the Sheet changes', () => {
  const good = ask(shipped());
  const count = (() => { const s = shipped(); const p = probe(s); ask(s); return p.n; })();
  for (const when of ['before', 'after'])
    for (let k = 1; k <= count; k++) {
      const s = shipped();
      const orders = JSON.stringify(s.sheet('Orders').rows);
      const p = probe(s);
      p.hook = (c) => { if (c.n === k && c.when === when) throw new Error('Google is away'); };
      const reply = ask(s);
      const about = `${when} call ${k}: ${p.calls[k - 1]}`;
      if (reply.ok) expect(good.data, about).toMatchObject(reply.data);
      else expect(reply, about).toEqual(AGAIN);
      p.hook = null;
      expect(ask(s), about).toEqual(good);
      expect(JSON.stringify(s.sheet('Orders').rows)).toBe(orders);
    }
});

test('a tab that is missing or has other columns: no answer, for a right and a wrong pair alike', () => {
  for (const phone of [PHONE, OTHER_PHONE]) {
    const s = shipped();
    s.sheet('Orders').rows[0][0] = 'reference';
    const before = all(s).length;
    expect(ask(s, ME, phone).error).toMatchObject({ code: 'SERVER', retryable: false });
    expect(word(s)).toBe('SETUP');
    expect(row(s, ME)).toBeUndefined();
    expect(before).toBeGreaterThan(0);
  }
});
