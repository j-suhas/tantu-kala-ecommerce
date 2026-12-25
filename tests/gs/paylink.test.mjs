// "Make payment link" and order.payInfo (L6-1 part A; R-05, R-08, R-09, R-23, R-24; LLD-05 sections 3 and 4, LLD-06 sections 3 to 6).
import { describe, expect, test } from 'vitest';
import { contract, load } from '../contracts/load.mjs';
import { comparable, example, probe } from './harness.mjs';
import { all, DAY, flip, ME, NEXT, put, row, select, shop, UTR } from './owner-kit.mjs';

const LIVE = 'https://tantukala.embox.in';
const NOBODY = 'TK-260101-ZZZZ';
const NOT_FOUND = example('order.payInfo', 'wrong token').reply;
const PAID = example('order.payInfo', 'already paid').reply;
const CLOSED = example('order.payInfo', 'closed').reply;
const NEVER = example('order.payInfo', 'saved amount does not add up').reply;
const AGAIN = example('order.payInfo', 'try again').reply;
const LIMIT = contract.limits['token.wrong'].count;
const STATUSES = ['Placed', 'Payment claimed', 'Paid', 'In making', 'Shipped', 'Delivered', 'Cancelled', 'Expired'];

const tokenOf = (s, ref, purpose = 'pay') => s.ctx.token_(purpose, ref, '');
const message = (ref, payToken) => ({ v: 1, action: 'order.payInfo', buildId: 'b1', hp: '', payload: { ref, payToken } });
const pay = (s, ref = ME, token = tokenOf(s, ref)) => s.post(message(ref, token));
/** The Script Properties change after the tabs are made: that works on a test copy only. */
const copy = (props) => { const s = put(shop(), ME); Object.assign(s.g.props, props); return s; };
const word = (s) => s.rows('Log').at(-1).error;
const order = (over) => put(put(shop(), NEXT), ME, over);
const setItems = (s, ref, lineTotal) => { for (const [i, r] of s.rows('OrderItems').entries()) if (r.ref === ref) s.setCell('OrderItems', i, 'lineTotal', lineTotal); };
/** The menu item, for the selected order. Gives the text of the last window. */
const make = (s, ref = ME, ...answers) => {
  if (ref) select(s, ref);
  s.g.answers = answers;
  s.g.dialogs.length = 0;
  s.ctx.makePaymentLink();
  return s.g.dialogs.at(-1)?.text ?? '';
};
const linkIn = (text) => /https?:\/\/\S+/.exec(text)?.[0];

describe('every example of the contract', () => {
  const FAKA = 'TK-000000-FAKA';
  const rows = { 'already paid': { status: 'Paid' }, closed: { status: 'Expired' }, 'saved amount does not add up': { total: 518 } };
  const before = {
    'too many tries': (s) => s.ctx.take_('token.wrong', 'order.payInfo', LIMIT),
    'right token after too many wrong ones': (s) => s.ctx.take_('token.wrong', 'order.payInfo', LIMIT),
    'try again': (s) => { s.g.fail.read = () => { throw new Error('Google is away'); }; },
  };
  for (const c of load('order.payInfo').cases)
    test(c.id, () => {
      const s = put(shop(), FAKA, rows[c.id]);
      const request = structuredClone(c.request);
      // The token that ends in 1 stands for the right one, but not for a reference that nobody has.
      if (request.payload.payToken === 'FAKE-pay-token-0000001' && c.id !== 'unknown reference') request.payload.payToken = tokenOf(s, FAKA);
      before[c.id]?.(s);
      expect(comparable(s.post(request))).toEqual(comparable(c.reply));
    });
});

describe('R-09: an amount only where it may be paid', () => {
  test('each status, and nothing in the Sheet changes', () => {
    for (const status of STATUSES) {
      const s = order({ status });
      const orders = JSON.stringify(s.sheet('Orders').rows);
      const reply = pay(s);
      if (status === 'Placed') expect(reply.data).toEqual({ amount: 519 });
      else expect(reply, status).toEqual(['Cancelled', 'Expired'].includes(status) ? CLOSED : PAID);
      expect(JSON.stringify(s.sheet('Orders').rows)).toBe(orders);
      expect(s.g.ops.filter((o) => /^(lock|mail)/.test(o))).toEqual([]);
    }
  });
  test('a quote: paid until the last second of its last day in India, closed after it', () => {
    const end = Date.parse('2026-01-11T00:00:00+05:30');
    // Sheets makes a date of a day that somebody types again.
    for (const quoteValidUntil of ['2026-01-10', new Date('2026-01-10T00:00:00+05:30')]) {
      const s = order({ quoteValidUntil });
      s.g.now = end - 1000;
      expect(pay(s).data).toEqual({ amount: 519 });
      expect(make(s)).toContain('2026-01-10');
      s.g.now = end;
      expect(pay(s)).toEqual(CLOSED);
      expect(linkIn(make(s))).toBeUndefined();
      s.g.now = end + DAY;
      expect(pay(s)).toEqual(CLOSED);
    }
  });
  test('a quote date that cannot be read, a status that is not on the list: no amount, no link', () => {
    for (const over of [{ quoteValidUntil: 'soon' }, { quoteValidUntil: 20260110 }, { status: 'placed' }, { status: '' }]) {
      const s = order(over);
      expect(pay(s), JSON.stringify(over)).toEqual(NEVER);
      expect(word(s)).toBe('BAD_ROW');
      expect(linkIn(make(s))).toBeUndefined();
    }
  });
  test('Placed again by hand, but its payment is noted: do not pay twice', () => {
    const s = order({ paymentRef: UTR });
    expect(pay(s)).toEqual(PAID);
    expect(linkIn(make(s))).toBeUndefined();
  });
  test('the reference in two rows, or the row is gone: no amount', () => {
    const s = put(order(), ME, { total: 100, itemsSubtotal: 100, discount: 0, delivery: 0, wrapFee: 0 });
    expect(pay(s)).toEqual(NEVER);
    expect(linkIn(make(s))).toBeUndefined();
    expect(pay(order(), NOBODY)).toEqual(NOT_FOUND);
  });
});

describe('R-08: an amount that was changed', () => {
  test('total, one part of it, or the pieces: the API gives none and the menu makes no link', () => {
    const changes = [
      (s) => s.setCell('Orders', 1, 'total', 1), (s) => s.setCell('Orders', 1, 'total', '519'), (s) => s.setCell('Orders', 1, 'total', 518.5),
      (s) => s.setCell('Orders', 1, 'delivery', 0), (s) => s.setCell('Orders', 1, 'discount', -100), (s) => s.setCell('Orders', 1, 'wrapFee', ''),
      (s) => { s.setCell('Orders', 1, 'total', 119); s.setCell('Orders', 1, 'itemsSubtotal', 100); }, // adds up, but the pieces cost 500
      (s) => setItems(s, ME, 400), (s) => setItems(s, ME, 'x'),
    ];
    changes.forEach((change, i) => {
      const s = order();
      change(s);
      expect(pay(s), `change ${i}`).toEqual(NEVER);
      expect(linkIn(make(s)), `change ${i}`).toBeUndefined();
      expect(s.g.dialogs.at(-1).text).toMatch(/amounts/);
    });
  });
  test('an order of ₹0 has nothing to pay', () => {
    const s = put(shop(), ME, { itemsSubtotal: 0, discount: 0, delivery: 0, wrapFee: 0, total: 0 });
    expect(pay(s)).toEqual(NEVER);
    expect(linkIn(make(s))).toBeUndefined();
  });
  test('a row the owner wrote by hand, without rows in OrderItems, can still be paid', () => {
    expect(pay(put(shop(), ME, {}, 0)).data).toEqual({ amount: 519 });
  });
});

describe('R-23: the token', () => {
  test('missing, short, of another order or for another purpose: "not valid", for every status, and Orders stays closed', () => {
    for (const status of STATUSES) {
      const s = order({ status });
      const good = tokenOf(s, ME);
      const wrong = [undefined, null, '', good.slice(0, 21), `${good}A`, 5, [good], tokenOf(s, NEXT), tokenOf(s, ME, 'claim'), tokenOf(s, ME, 'upload'), good.replace(/^./, (c) => (c === 'A' ? 'B' : 'A'))];
      for (const token of wrong) expect(JSON.stringify(s.post(message(ME, token))), `${status} ${token}`).toBe(JSON.stringify(NOT_FOUND));
      expect(JSON.stringify(pay(s, NOBODY, good))).toBe(JSON.stringify(NOT_FOUND));
      expect(s.g.ops.filter((o) => /read (Orders|OrderItems)/.test(o))).toEqual([]);
    }
  });
  test('a wrong token and an unknown reference make the same calls', () => {
    const calls = (ref) => { const s = order(); const p = probe(s); pay(s, ref, 'x'.repeat(22)); return p.calls; };
    expect(calls(NOBODY)).toEqual(calls(ME));
  });
  test('past the limit only wrong tokens are refused', () => {
    const s = order();
    for (let i = 0; i < LIMIT; i++) pay(s, ME, 'x'.repeat(22));
    expect(pay(s, ME, 'x'.repeat(22)).error.code).toBe('RATE_LIMITED');
    expect(pay(s, NOBODY, 'x'.repeat(22)).error.code).toBe('RATE_LIMITED');
    expect(pay(s).data).toEqual({ amount: 519 });
  });
  test('no secret, a short one, or on the live copy one of the examples: no amount and no link', () => {
    const bad = [{ PAY_TOKEN_SECRET: '' }, { PAY_TOKEN_SECRET: 'k'.repeat(31) }, { ENV: 'production', SITE_URL: LIVE, PAY_TOKEN_SECRET: 'Fake secret for tests only, long' }];
    for (const props of bad) {
      const s = copy(props);
      expect(pay(s, ME, 'x'.repeat(22))).toEqual(NEVER);
      const text = make(s);
      expect(linkIn(text)).toBeUndefined();
      expect(text).toContain('PAY_TOKEN_SECRET');
    }
  });
});

describe('the menu item', () => {
  const live = { ENV: 'production', SITE_URL: LIVE, PAY_TOKEN_SECRET: 'k'.repeat(43) };

  test('the link has reference and token behind the #, and its token is the right one (R-24)', () => {
    const s = order();
    const url = new URL(linkIn(make(s)));
    expect(url.origin + url.pathname + url.search).toBe('https://shop.example/pay/');
    const parts = new URLSearchParams(url.hash.slice(1));
    expect([...parts.keys()]).toEqual(['ref', 't']);
    expect(pay(s, parts.get('ref'), parts.get('t')).data).toEqual({ amount: 519 });
  });
  test('the message has reference, amount and link, and nothing about the customer', () => {
    const words = make(order()).split('Copy this for the customer:')[1];
    expect(words).toContain(ME);
    expect(words).toContain('₹519');
    expect(words).not.toMatch(/Sample|9000000001|Pune|411038/);
  });
  test('made again: the same link, also after a sort and on another day; another order has another one', () => {
    const s = order();
    const first = linkIn(make(s));
    flip(s);
    s.g.now += 2 * DAY;
    expect(linkIn(make(s))).toBe(first);
    expect(linkIn(make(s, NEXT))).not.toBe(first);
  });
  test('nothing is written, and the token is only in the window (R-24)', () => {
    const s = order();
    const before = all(s);
    const token = linkIn(make(s)).split('&t=')[1];
    expect(all(s)).toBe(before);
    pay(s);
    pay(s, ME, 'x'.repeat(22));
    s.g.fail.read = () => { throw new Error('Google is away'); };
    const after = make(s);
    expect(JSON.stringify([s.sheet('Log').rows, [...s.g.cache], s.g.mail, s.g.toasts, s.g.console, after])).not.toContain(token);
    expect(s.g.html).toBe(0);
  });
  test('a text for each status that has no link, with what to do', () => {
    const words = { 'Payment claimed': /Mark paid/, Paid: /nothing to pay/, 'In making': /nothing to pay/, Shipped: /nothing to pay/, Delivered: /nothing to pay/, Cancelled: /Placed/, Expired: /Placed/ };
    for (const [status, text] of Object.entries(words)) {
      const got = make(order({ status }));
      expect(got, status).toMatch(text);
      expect(got).toContain(`"${status}"`);
      expect(linkIn(got)).toBeUndefined();
    }
    // An old quote that is only set back to Placed would close again.
    expect(make(order({ status: 'Expired', quoteValidUntil: '2025-12-31' }))).toMatch(/quoteValidUntil/);
    expect(make(order({ status: 'Expired', quoteValidUntil: '2026-12-31' }))).not.toMatch(/quoteValidUntil/);
  });
  test('R-09: a closed order may be a paid one, so she looks for the money before she asks for it', () => {
    for (const status of ['Expired', 'Cancelled']) {
      const got = make(order({ status }));
      expect(got.indexOf('First look in your UPI app'), status).toBeGreaterThan(0);
      expect(got.indexOf('Mark paid')).toBeLessThan(got.indexOf('Placed'));
      expect(got).not.toContain('as the customer said');
      expect(make(order({ status, claimedAt: new Date(DAY) }))).toContain('as the customer said');
      const refunded = make(order({ status, paymentRef: UTR }));
      expect(refunded).toContain('log a new order');
      expect(refunded).not.toMatch(/set the status|try again/);
    }
    expect(make(order({ quoteValidUntil: '2025-12-31' }))).not.toContain('UPI app'); // Placed: only its last day is over
  });
  test('no order selected: it asks for the reference; Cancel and an unknown one make no link', () => {
    const s = order();
    s.g.active = null;
    expect(linkIn(make(s, null, ME.toLowerCase()))).toContain(ME);
    expect(linkIn(make(s, null, NOBODY))).toBeUndefined();
    make(s, null, null);
    expect(s.g.dialogs).toHaveLength(1);
  });
  test('the live address only from the live copy, and nothing else from there', () => {
    expect(linkIn(make(copy(live)))).toMatch(new RegExp(`^${LIVE}/pay/#`));
    const bad = [
      { SITE_URL: LIVE }, { SITE_URL: LIVE.toUpperCase().replace('HTTPS', 'https') }, { SITE_URL: LIVE.replace('https', 'http') }, { SITE_URL: `${LIVE}:443` }, { SITE_URL: `${LIVE}.` },
      { ...live, ENV: '' }, { ENV: '' }, { ENV: 'staging' }, { ...live, ENV: 'prod' }, { ...live, SITE_URL: 'https://shop.example' }, { ...live, SITE_URL: LIVE.replace('https', 'http') }, { ...live, SITE_URL: `${LIVE}.evil.example` },
      { SITE_URL: '' }, { SITE_URL: 'https://shop.example/path' }, { SITE_URL: 'javascript:alert(1)' },
    ];
    for (const props of bad) {
      const text = make(copy(props));
      expect(linkIn(text), JSON.stringify(props)).toBeUndefined();
      expect(text).toMatch(/SITE_URL/);
    }
    const s = copy(live);
    delete s.g.props.ENV;
    expect(make(s)).toMatch(/SITE_URL/);
  });
  test('R-05: the address never comes from the Sheet, nor is a payee in the reply', () => {
    const s = order();
    for (const key of ['SITE_URL', 'siteUrl', 'upi.vpa', 'payLink']) s.seed('Settings', { key, value: 'https://evil.example' });
    expect(make(s)).not.toContain('evil');
    expect(pay(s).data).toEqual({ amount: 519 });
  });
  test('a fault at any single call: a link that is right, or none', () => {
    const good = linkIn(make(order()));
    const count = (() => { const s = order(); const p = probe(s); make(s); return p.n; })();
    for (let k = 1; k <= count; k++) {
      const s = order();
      const p = probe(s);
      p.hook = (c) => { if (c.n === k && c.when === 'before') throw new Error('Google is away'); };
      let text = '';
      try { text = make(s); } catch { /* the window itself */ }
      expect([undefined, good], `call ${k}: ${p.calls[k - 1]}`).toContain(linkIn(text));
      expect(row(s, ME)).toMatchObject({ status: 'Placed', total: 519 });
    }
  });
});

test('order.payInfo with a fault at any single call: the amount or "try again", never another code', () => {
  const count = (() => { const s = order(); const t = tokenOf(s, ME); const p = probe(s); pay(s, ME, t); return p.n; })();
  for (let k = 1; k <= count; k++) {
    const s = order();
    const token = tokenOf(s, ME);
    const p = probe(s);
    p.hook = (c) => { if (c.n === k && c.when === 'before') throw new Error('Google is away'); };
    const reply = pay(s, ME, token);
    if (reply.ok) expect(reply.data).toEqual({ amount: 519 });
    else expect(reply, `call ${k}: ${p.calls[k - 1]}`).toEqual(AGAIN);
  }
});
