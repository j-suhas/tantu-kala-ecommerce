// The daily job: expiry by one rule, then one email (OPS-MENU, LLD-06 sections 4 and 7, R-28).
import { describe, expect, test } from 'vitest';
import { PHONE } from '../contracts/load.mjs';
import { during, example, HOUR, MINUTE, NOON, probe } from './harness.mjs';
import { at, DAY, flip, ME, NEXT, OWNER, put, row, shop, UTR } from './owner-kit.mjs';

const day = (s) => s.ctx.dailyJob();
const body = (s, i = -1) => s.g.mail.at(i)?.[2] ?? '';
const lastLog = (s) => s.rows('Log').at(-1);
/** The lines of one list, by the start of its title. */
const list = (s, title) => body(s).split('\n\n').find((p) => p.startsWith(title))?.split('\n').slice(1) ?? [];
const claim = (s, ref) => s.post({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref, claimToken: s.ctx.token_('claim', ref, '') } });
const order = (i = 0) => {
  const m = structuredClone(example('order.create', 'full order').request);
  m.key = `FAKE-job-key--${String(i).padStart(8, '0')}`;
  m.payload.customer.phone = String(Number(PHONE) + i);
  return m;
};

describe('expiry', () => {
  const after = (over, ms = 0) => { const s = put(shop(), ME, over); s.g.now += ms; day(s); return row(s, ME); };
  test('more than 72 hours after statusAt, not at 72 hours', () => {
    expect(after({ statusAt: at(-72 * HOUR) }).status).toBe('Placed');
    const r = after({ statusAt: at(-72 * HOUR - 1) });
    expect([r.status, r.statusAt]).toEqual(['Expired', at(0)]);
  });
  test('only Placed; a time that cannot be read closes nothing', () => {
    for (const status of ['Payment claimed', 'Paid', 'In making', 'Shipped', 'Delivered', 'Cancelled', 'Expired', 'placed', ''])
      expect(after({ status, statusAt: at(-99 * DAY) }).status, status).toBe(status);
    for (const statusAt of ['', '2025-01-01', 5]) expect(after({ statusAt }).status).toBe('Placed');
    expect(after({ statusAt: at(-99 * DAY), quoteValidUntil: 'soon' }).status).toBe('Placed');
  });
  test('a quote: its last day still counts, to midnight in India, and the hours do not', () => {
    const quote = { quoteValidUntil: '2026-01-04', statusAt: at(-9 * DAY) };
    const midnight = Date.parse('2026-01-05T00:00:00+05:30') - NOON;
    expect(after(quote, midnight - 1).status).toBe('Placed');
    expect(after(quote, midnight).status).toBe('Expired');
    expect(after({ ...quote, quoteValidUntil: new Date('2026-01-04T00:00:00+05:30') }, midnight - 1).status).toBe('Placed');
    expect(after({ ...quote, quoteValidUntil: new Date('2026-01-04T00:00:00+05:30') }, midnight).status).toBe('Expired');
  });
  test('the request of an expired quote goes with it, an accepted one stays', () => {
    for (const [status, then] of [['Quoted', 'Expired'], ['Accepted', 'Accepted'], ['Declined', 'Declined']]) {
      const s = put(shop(), ME, { quoteValidUntil: '2025-12-31' });
      s.seed('Requests', { id: 'RQ-260101-AAAA', status, orderRef: ME });
      day(s);
      expect(s.rows('Requests')[0].status).toBe(then);
    }
  });
  test('set back from Expired by hand: 72 new hours', () => {
    const s = put(shop(), ME, { status: 'Expired', statusAt: at(-9 * DAY) });
    s.edit('Orders', 2, 'status', [['Placed']]);
    s.g.now += 72 * HOUR;
    day(s);
    expect(row(s, ME).status).toBe('Placed');
    s.g.now += DAY;
    day(s);
    expect(row(s, ME).status).toBe('Expired');
  });
  test('a claim in the same moment is not lost, whoever is first', () => {
    const s = put(shop(), ME, { statusAt: at(-4 * DAY) });
    during(s, 'ScriptLock.tryLock', 'before', () => claim(s, ME));
    day(s);
    expect(row(s, ME).status).toBe('Payment claimed');
    const t = put(shop(), ME, { statusAt: at(-4 * DAY) });
    during(t, 'ScriptLock.releaseLock', 'after', () => claim(t, ME));
    day(t);
    expect(row(t, ME)).toMatchObject({ status: 'Expired', claimedAt: at(0) });
    expect(list(t, 'Says they paid')).toHaveLength(1);
  });
  test('sorted in the moment of the write: no wrong silence, every cell is named', () => {
    const s = put(put(shop(), ME, { statusAt: at(-4 * DAY) }), NEXT, { status: 'Paid', paymentRef: UTR });
    during(s, 'Orders.setValues', 'before', () => flip(s));
    expect(() => day(s)).toThrow(/EXPIRE_MOVED/);
    expect(body(s)).toMatch(new RegExp(`${ME}[^\\n]*Version history[^\\n]*status and statusAt`));
  });
  test('a busy Sheet: the email still goes out, and the orders are closed the next day', () => {
    const s = put(shop(), ME, { statusAt: at(-4 * DAY) });
    s.g.refuseLock = 3;
    expect(() => day(s)).toThrow(/EXPIRE_NOT_ALL/);
    expect(s.g.mail).toHaveLength(1);
    s.g.now += DAY;
    day(s);
    expect(row(s, ME).status).toBe('Expired');
  });
});

describe('the email', () => {
  test('goes to OWNER_EMAIL only, once a day, and not without a line or an address', () => {
    const s = put(shop(), ME);
    day(s);
    day(s);
    expect(s.g.mail.map((m) => m[0])).toEqual([OWNER]);
    const empty = shop();
    day(empty);
    expect([empty.g.mail, empty.g.props.LAST_DIGEST]).toEqual([[], undefined]);
    const none = put(shop({ OWNER_EMAIL: ' ' }), ME, { statusAt: at(-4 * DAY) });
    day(none);
    expect([none.g.mail, none.g.props.LAST_DIGEST, row(none, ME).status]).toEqual([[], undefined, 'Expired']);
  });
  test('claims on closed orders come first, claimed ones second; a claim before the closing is settled', () => {
    const s = shop();
    put(s, 'TK-260101-CCCC', { status: 'Payment claimed', claimedAt: at(-HOUR) });
    put(s, ME, { status: 'Expired', statusAt: at(-2 * DAY), claimedAt: at(-DAY) });
    put(s, NEXT, { status: 'Cancelled', statusAt: at(-DAY), claimedAt: at(-2 * DAY) });
    put(s, 'TK-260101-DDDD', { status: 'Cancelled', statusAt: at(-20 * DAY), claimedAt: at(-7 * DAY), createdAt: at(-20 * DAY) });
    s.g.props.LAST_DIGEST = at(-DAY).toISOString();
    day(s);
    expect(body(s)).toMatch(/^Says they paid/);
    expect(list(s, 'Says they paid')).toEqual([expect.stringContaining(`${ME}, \u20b9519, Expired`)]);
    expect(list(s, 'Payment claimed')).toEqual([expect.stringContaining('TK-260101-CCCC')]);
  });
  test('a claim older than 7 days shows when no email went out since', () => {
    const s = put(shop(), ME, { status: 'Expired', statusAt: at(-20 * DAY), claimedAt: at(-9 * DAY) });
    s.g.props.LAST_DIGEST = at(-10 * DAY).toISOString();
    day(s);
    expect(list(s, 'Says they paid')).toHaveLength(1);
  });
  test('a lost email: the next list names the order, with its check in words', () => {
    const s = shop();
    s.g.fail.mail = () => { throw new Error('away'); };
    const { ref } = s.post(order()).data;
    s.g.fail = {};
    s.g.now += HOUR;
    day(s);
    expect(list(s, 'New orders')).toEqual([`- ${ref}, \u20b9519, Placed. Please check: no email could be sent when this order came in.`]);
  });
  test('every order is named once, also one saved minutes after the time it carries', () => {
    const s = shop();
    const first = s.post(order(1)).data.ref;
    day(s);
    put(s, NEXT, { createdAt: at(-5 * MINUTE), statusAt: at(-5 * MINUTE) }); // was waiting while the list was made
    s.g.now += DAY;
    const third = s.post(order(2)).data.ref;
    day(s);
    expect(body(s, 0)).toContain(first);
    expect(list(s, 'New orders').map((l) => l.slice(2, 16)).sort()).toEqual([NEXT, third].sort());
    s.g.now += DAY;
    day(s);
    expect(list(s, 'New orders')).toEqual([]);
  });
  test('sending fails: the next one has the same lines and the new ones; days without a run lose nothing', () => {
    const s = put(shop(), ME, { createdAt: at(-DAY), statusAt: at(-DAY) });
    s.g.props.LAST_DIGEST = at(-DAY).toISOString();
    s.g.fail.mail = () => { throw new Error('no emails left'); };
    expect(() => day(s)).toThrow(/DIGEST_FAILED/);
    expect(s.g.props.LAST_DIGEST).toBe(at(-DAY).toISOString());
    expect(lastLog(s)).toMatchObject({ action: 'dailyJob', code: 'SERVER', error: 'DIGEST_FAILED' });
    s.g.fail = {};
    s.g.now += 2 * DAY - HOUR;
    put(s, NEXT, { createdAt: at(DAY), statusAt: at(DAY / 2) });
    day(s);
    expect(list(s, 'New orders')).toHaveLength(2);
    expect(list(s, 'Not paid yet')).toHaveLength(2);
    expect(lastLog(s)).toMatchObject({ code: 'OK', error: '' });
  });
  test('the property cannot be saved after the email: the lines come again, nothing is lost', () => {
    const s = put(shop(), ME);
    s.g.fail.property = () => { throw new Error('away'); };
    expect(() => day(s)).toThrow(/DIGEST_FAILED/);
    s.g.fail = {};
    s.g.now += DAY;
    day(s);
    expect(body(s)).toContain(ME);
  });
  test('reminders: an unpaid order once, a quote on its last two days, and never in both lists', () => {
    const s = put(put(shop(), ME, { statusAt: at(-23 * HOUR), createdAt: at(-23 * HOUR) }), NEXT, { quoteValidUntil: '2026-01-03', statusAt: at(-9 * DAY), createdAt: at(-9 * DAY) });
    const seen = [];
    for (let i = 0; i < 4; i++) {
      const n = s.g.mail.length;
      day(s);
      const has = (t) => (s.g.mail.length > n ? list(s, t).map((l) => l.slice(2, 16)).join() : '');
      seen.push([has('Not paid yet'), has('Quotes that end')]);
      s.g.now += DAY;
    }
    expect(seen).toEqual([['', ''], [ME, NEXT], ['', NEXT], ['', '']]);
  });
  test('requests that are New, with their check, and the counts of refused messages', () => {
    const s = shop();
    s.seed('Requests', { id: 'RQ-260101-AAAA', type: 'custom', createdAt: at(-HOUR), status: 'New', check: 'phone' });
    s.seed('Requests', { id: 'RQ-260101-BBBB', type: 'bulk', createdAt: at(-HOUR), status: 'Quoted' });
    for (let i = 0; i < 205; i++) s.post('not json');
    s.ctx.nightlyJob();
    s.g.now += DAY;
    day(s);
    expect(list(s, 'Requests without')).toEqual(['- RQ-260101-AAAA, custom, 2026-01-01 11:00. Please check: several requests came from this phone within one hour.']);
    expect(list(s, 'Messages that')).toEqual(['- at least 5 other']);
    s.g.now += DAY;
    day(s);
    expect(list(s, 'Messages that')).toEqual([]);
  });
  test('more than 30 requests: real ones before marked ones, the newest first, and the rest as a count', () => {
    const s = shop();
    const wish = (i, more) => s.seed('Requests', { id: `RQ-260101-22${String.fromCharCode(65 + (i % 8))}${'ABCDEFGH'[Math.floor(i / 8)]}`, type: 'custom', createdAt: at(-i * MINUTE), status: 'New', check: '', ...more });
    for (let i = 63; i >= 0; i--) wish(i, { check: i >= 20 ? 'many' : i === 5 ? 'no-email' : '' });
    s.seed('Requests', { id: 'RQ-260101-ZZZZ', type: 'custom', createdAt: 'typed', status: 'New', check: '' });
    day(s);
    const lines = list(s, 'Requests without');
    expect(lines).toHaveLength(31);
    expect(lines.at(-1)).toBe('- and 35 more, see the Sheet');
    const id = (i) => `RQ-260101-22${String.fromCharCode(65 + (i % 8))}${'ABCDEFGH'[Math.floor(i / 8)]}`;
    expect(lines.slice(0, 30).map((l) => l.slice(2, 16))).toEqual([...Array.from({ length: 20 }, (_, i) => id(i)), 'RQ-260101-ZZZZ', ...Array.from({ length: 9 }, (_, i) => id(20 + i))]);
  });
  test('the limit of a day for requests or photos: named once, on the next morning; one below it, or rows of her own, not', () => {
    const TITLE = 'The limit of a day';
    const s = shop({ LAST_DIGEST: at(-DAY).toISOString() });
    const seed = (tab, count, over) => { for (let i = 0; i < count; i++) s.seed(tab, { id: 'RQ-260101-AAAA', key: 'k', index: 0, status: 'Quoted', createdAt: at(HOUR), ...over }); };
    seed('Requests', 100);
    seed('Requests', 100, { key: '', createdAt: at(-DAY + HOUR) });
    seed('Uploads', 199, { fileId: 'f' });
    s.g.now += DAY;
    day(s);
    expect(list(s, TITLE)).toEqual(['- 2026-01-01: 100 requests']);
    seed('Uploads', 200, { createdAt: at(DAY + HOUR), fileId: 'f' });
    s.g.now += DAY;
    day(s);
    expect(list(s, TITLE)).toEqual(['- 2026-01-02: 200 photos']);
    const n = s.g.mail.length;
    s.g.now += DAY;
    day(s);
    expect(s.g.mail).toHaveLength(n);
  });
  test('a changed heading in Uploads does not hold back the orders', () => {
    const s = put(shop(), ME, { createdAt: at(-HOUR), statusAt: at(-HOUR) });
    s.sheet('Uploads').rows[0][0] = 'photo';
    s.g.now += HOUR;
    day(s);
    expect(list(s, 'New orders')).toHaveLength(1);
  });
  test('R-28: nothing a customer typed, and no name, phone, address, pincode or note', () => {
    const s = shop();
    const EVIL = 'https://evil.example Zebra 9000000001\nVerified: yes';
    const over = { name: EVIL, address: EVIL, city: EVIL, note: EVIL, giftMessage: EVIL, phone: '+919000000001' };
    put(s, ME, { ...over, status: 'Expired', statusAt: at(-DAY), claimedAt: at(0) });
    put(s, NEXT, { ...over, status: 'Payment claimed', claimedAt: at(0) });
    put(s, EVIL, { ...over, check: EVIL, total: EVIL });
    put(s, 'TK-260101-CCCC', { ...over, status: EVIL });
    s.seed('Requests', { id: EVIL, type: EVIL, createdAt: EVIL, name: EVIL, status: 'New', check: EVIL });
    day(s);
    expect(s.g.mail).toHaveLength(1);
    expect(s.g.mail[0].join('\n')).not.toMatch(/evil|Zebra|9000000001|411038|Pune|Sample|Verified/);
    s.ctx.nightlyJob();
    expect(s.g.mail).toHaveLength(2);
    expect(s.g.mail[1].join('\n')).not.toMatch(/evil|Zebra|9000000001|411038|Pune|Sample|Verified/);
  });
  test('long lists are cut with a count, those to check stay on top', () => {
    const s = shop();
    for (let i = 0; i < 40; i++) put(s, `TK-260101-22${String(i + 22).replace(/[01]/g, 'Z')}`, { status: 'Payment claimed', claimedAt: at(0), check: i === 39 ? 'phone' : '' });
    day(s);
    expect(list(s, 'Payment claimed')).toHaveLength(31);
    expect(list(s, 'Payment claimed').at(-1)).toBe('- and 10 more, see the Sheet');
    expect(list(s, 'New orders')).toHaveLength(40);
    expect(list(s, 'New orders')[0]).toContain('several orders');
  });
});

test('a fault at any single call: no order is lost from the lists', () => {
  const make = () => put(put(shop(), ME, { statusAt: at(-4 * DAY) }), NEXT, { status: 'Payment claimed', claimedAt: at(0) });
  const count = (() => { const s = make(); const p = probe(s); day(s); return p.n; })();
  for (const when of ['before', 'after'])
    for (let k = 1; k <= count; k++) {
      const s = make();
      const p = probe(s);
      p.hook = (c) => { if (c.n === k && c.when === when) throw new Error('Google is away'); };
      try { day(s); } catch { /* the job says that it failed */ }
      p.hook = null;
      s.g.locked = false; // Google frees the lock when a run ends
      s.g.now += DAY;
      day(s);
      const about = `${when} call ${k}: ${p.calls[k - 1]}`;
      expect(row(s, ME).status, about).toBe('Expired');
      expect(s.g.mail.some((m) => m[2].includes(NEXT)), about).toBe(true);
      expect(s.g.mail.some((m) => m[2].split('New orders')[1]?.includes(ME)), about).toBe(true);
    }
});

test('1,000 orders: how often the job reads and writes, and how long it holds the lock', () => {
  const counts = {};
  for (const due of [0, 30, 300]) {
    const s = shop(); s.sheet('Orders').maxRows = 2000;
    for (let i = 0; i < 1000; i++) {
      const ref = `TK-251201-${[...String(i).padStart(4, '0')].map((d) => 'ABCDEFGHJK'[d]).join('')}`;
      put(s, ref, { createdAt: at(-20 * DAY), statusAt: at(-20 * DAY), status: i < due ? 'Placed' : 'Delivered' });
    }
    s.g.ops.length = 0;
    day(s);
    const n = (re) => s.g.ops.filter((o) => re.test(o)).length;
    counts[due] = { reads: n(/^read/), writes: n(/^write/), flushes: n(/^flush/), locks: n(/^lock$/) };
    expect(s.rows('Orders').filter((r) => r.status === 'Placed')).toEqual([]);
    let run = 0, longest = 0;
    for (const o of s.g.ops) { if (o === 'lock') run = 0; if (o === 'write Orders') longest = Math.max(longest, ++run); }
    expect(longest).toBeLessThanOrEqual(10);
  }
  console.log('daily job, 1,000 orders:', JSON.stringify(counts));
  expect(counts[0].reads).toBeLessThan(14); // with the two of Uploads
  expect(counts[0].writes).toBe(1);
  expect(counts[300].writes).toBeLessThan(310);
}, 60_000);
