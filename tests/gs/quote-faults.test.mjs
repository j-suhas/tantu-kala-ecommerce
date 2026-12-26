// "Quote a request", what tk-test-data found (work/OPS-MENU/tests/b-data.md). The tests of the first part fail until the
// fault D… in their name is repaired. The second part holds: each refusal, with its step done word for word.
import { describe, expect, test } from 'vitest';
import { PHONE } from '../contracts/load.mjs';
import { during, HOUR } from './harness.mjs';
import { asKeeper } from './drive-kit.mjs';
import { all, at, DAY, OTHER, put, shop, start, UTR } from './owner-kit.mjs';

const RQ = 'RQ-260101-AAAA';
const RQ2 = 'RQ-260101-BBBB';
const NAME = 'Sample Customer';
const ask = (s, over = {}) => {
  s.seed('Requests', {
    id: RQ, key: 'FAKE-request-key-00001', payloadHash: 'h', type: 'custom', createdAt: at(-HOUR), name: NAME, phone: `+91${PHONE}`, quantity: 20,
    description: 'Red crochet dolls', cart: '', address: '1 Sample Street', pincode: '411038', city: 'Pune', state: 'Maharashtra', photoCount: 0, status: 'New', ...over,
  });
  return s;
};
const orders = (s) => s.rows('Orders');
const request = (s, id = RQ) => s.rows('Requests').find((r) => r.id === id);
const n = (s, ref) => orders(s).findIndex((o) => o.ref === ref);
const set = (s, ref, column, value) => s.setCell('Orders', n(s, ref), column, value);
const ask1 = (s, column, value, i = 0) => s.setCell('Requests', i, column, value);
const quote = (s, answers, id = RQ) => {
  s.g.active = { tab: 'Requests', row: s.sheet('Requests').rows.findIndex((r) => r[0] === id) + 1 };
  return start(s, 'quoteRequest', null, ...answers);
};
const quoted = (over, ...prices) => {
  const s = ask(shop(), over);
  for (const price of prices.length ? prices : ['1500']) quote(s, [price, '89', 'YES']);
  return s;
};
const open = (s) => orders(s).filter((o) => ['Placed', 'Payment claimed'].includes(o.status));
const isOffered = (s, total) => {
  expect(open(s).map((o) => o.total)).toEqual([total]);
  expect(request(s)).toMatchObject({ status: 'Quoted', orderRef: open(s)[0].ref, quotedValue: total });
};
const remove = (s, i) => s.sheet('Orders').rows.splice(i + 1, 1);

describe('faults', () => {
  test('D1: after a cancelled row was deleted or moved to an archive, another price still makes an order', () => {
    const s = quoted({}, '1500', '1700');
    remove(s, 0);
    const text = quote(s, ['1800', '89', 'YES']);
    expect(text).not.toMatch(/Google did not answer/);
    isOffered(s, 1889);
  });
  test('D1: and what is called saved is not a cancelled order', () => {
    const s = quoted();
    set(s, orders(s)[0].ref, 'status', 'Cancelled');
    quote(s, ['1700', '89', 'YES']);
    remove(s, 0);
    set(s, orders(s)[0].ref, 'status', 'Cancelled');
    const text = quote(s, ['1700', '89', 'YES']);
    expect(text).not.toMatch(/No link was made/);
    isOffered(s, 1789);
  });
  test('D2: with Orders sorted, the address and phone she put right still count', () => {
    const s = quoted({ address: 'Wrong Street', phone: OTHER });
    const [first] = orders(s);
    set(s, first.ref, 'address', 'Right Street');
    set(s, first.ref, 'phone', `+91${PHONE}`);
    quote(s, ['1700', '89', 'YES']);
    const second = open(s)[0];
    // Only the second one was put right again, and then she cancelled it and sorted the newest to the top.
    set(s, second.ref, 'address', 'Newest Street');
    set(s, second.ref, 'status', 'Cancelled');
    s.sheet('Orders').rows.push(...s.sheet('Orders').rows.splice(1).reverse());
    quote(s, ['1800', '89', 'YES']);
    expect(open(s)[0].address).toBe('Newest Street');
  });
  test('D3: the replaced order is paid after all: the request learns of it, or a window says what to do', () => {
    const s = quoted({}, '1500', '1700');
    const [old, now] = orders(s);
    const text = start(s, 'markPaid', old.ref, UTR);
    const isTold = text.includes(RQ) || text.includes(now.ref);
    expect(isTold || request(s).status === 'Accepted').toBe(true);
    s.g.now += 9 * DAY; // otherwise the customer who paid is asked to pay the other one
    s.ctx.dailyJob();
    if (!isTold) expect(s.g.mail.at(-1)[2]).not.toContain(`${now.ref}, ₹1789, Placed, its last day`);
  });
  test('D4: a refund on the replaced order does not lock the open one', () => {
    const s = quoted({}, '1500', '1700');
    const [old, now] = orders(s);
    start(s, 'markPaid', old.ref, UTR);
    set(s, old.ref, 'status', 'Cancelled'); // README, Refund
    s.g.now += DAY;
    const text = quote(s, ['', '', 'YES']);
    // It says that Cancelled orders are not cancelled, and to cancel them.
    expect(text).not.toMatch(new RegExp(`not cancelled: .*${old.ref}`));
    expect(orders(s).find((o) => o.ref === now.ref).quoteValidUntil).toBe('2026-01-12');
  });
  test('D5: Erase after the phone was put right in the order: nothing of the customer stays, or the window names the request', () => {
    const s = asKeeper(quoted({ phone: OTHER }));
    set(s, orders(s)[0].ref, 'phone', `+91${PHONE}`); // README: after the quote correct it in the row of the order
    const text = start(s, 'eraseCustomer', null, PHONE, PHONE, 'YES', 'YES');
    const windows = s.g.dialogs.map((d) => d.text).join('\n') + text;
    expect(windows.includes(RQ) || !/Sample Customer|Sample Street|dolls/.test(all(s))).toBe(true);
  });
  test('D6: a reference in two rows is named, not called a fault at Google', () => {
    const s = quoted();
    const copy = [...s.sheet('Orders').rows[1]];
    copy[1] = ''; // the key is emptied, the new ref forgotten
    s.sheet('Orders').rows.push(copy);
    const text = quote(s, ['1700', '89', 'YES']);
    expect(text).not.toMatch(/Google did not answer/);
    expect(text).toMatch(/two rows/);
  });
  test('D7: a row copied with its key: the order of the other customer is not cancelled', () => {
    const s = quoted();
    const { rows } = s.sheet('Orders');
    const copy = [...rows[1]];
    set(s, orders(s)[0].ref, 'status', 'Cancelled');
    for (const [column, value] of Object.entries({ ref: 'TK-260101-CCCC', name: 'Other Person', phone: OTHER, quoteValidUntil: '' })) copy[rows[0].indexOf(column)] = value;
    rows.push(copy);
    quote(s, ['1700', '89', 'YES']);
    expect(orders(s).find((o) => o.ref === 'TK-260101-CCCC').status).toBe('Placed');
  });
  test('D8: Make payment link does not send her to a request that is gone', () => {
    const s = quoted();
    s.sheet('Requests').rows.splice(1, 1);
    s.g.now += 11 * DAY;
    const link = start(s, 'makePaymentLink', orders(s)[0].ref);
    const next = /choose Quote a request/.test(link) ? start(s, 'quoteRequest', null, RQ, '', '', 'YES') : '';
    expect(next).not.toMatch(/there is no request with this number/);
  });
  test('D9: a number like the example is taken, or the window says which letters do not go', () => {
    const s = ask(shop(), { id: 'RQ-260101-0001', key: '' });
    const text = quote(s, ['1', '1500', '89', 'YES'], 'RQ-260101-0001');
    if (open(s).length === 0) expect(text).toMatch(/\b0\b|zero/i);
  });
  test('D10: a request she wrote down without a number: the window does not say that none is selected', () => {
    const s = ask(shop(), { id: '', key: '' });
    s.g.active = { tab: 'Requests', row: 2 };
    start(s, 'quoteRequest', null, null);
    expect(s.g.dialogs[0].text).not.toMatch(/^No request is selected/);
  });
});

describe('each refusal: its step, word for word, leads to a quote', () => {
  const works = (s, words, step, answers = ['1500', '89', 'YES'], total = 1589) => {
    expect(quote(s, answers)).toMatch(words);
    step();
    quote(s, answers);
    isOffered(s, total);
  };
  test('the set-up', () => {
    const s = ask(shop({ SITE_URL: '' }));
    works(s, /SITE_URL.*Quote a request again/s, () => { s.g.props.SITE_URL = 'https://shop.example'; });
    const t = ask(shop({ PAY_TOKEN_SECRET: 'short' }));
    works(t, /PAY_TOKEN_SECRET/, () => { t.g.props.PAY_TOKEN_SECRET = 'fake secret for tests only, long'; });
  });
  test('the row of the request: in two rows, a wrong number, a wrong status, no phone', () => {
    const twice = ask(ask(shop()));
    works(twice, /Delete the copy/, () => twice.sheet('Requests').rows.splice(2, 1));
    for (const [column, bad, good, words] of [['status', 'x', 'New', /Choose the right one/], ['phone', 'none', Number(PHONE), /Type it in "phone"/]]) {
      const s = ask(shop(), { [column]: bad });
      works(s, words, () => ask1(s, column, good));
    }
    const s = ask(shop(), { id: 'WA 3' });
    expect(quote(s, [], 'WA 3')).toMatch(/Put the right one in "id"/);
    ask1(s, 'id', RQ);
    quote(s, ['1500', '89', 'YES']);
    isOffered(s, 1589);
  });
  test('Accepted but not paid, and Declined', () => {
    for (const [status, to] of [['Accepted', 'Quoted'], ['Declined', 'New']]) {
      const s = ask(shop(), { status });
      works(s, new RegExp(`Set the request to ${to}`), () => ask1(s, 'status', to));
    }
  });
  test('orderRef: another order, and one whose row was deleted, both ways', () => {
    const other = put(ask(shop(), { orderRef: 'TK-260101-BBBB' }), 'TK-260101-BBBB', { status: 'Delivered' });
    works(other, /Otherwise empty orderRef/, () => ask1(other, 'orderRef', ''));
    const emptied = quoted();
    remove(emptied, 0);
    works(emptied, /Otherwise empty orderRef/, () => ask1(emptied, 'orderRef', ''));
    const back = quoted();
    const [line] = remove(back, 0);
    works(back, /Put it back from File, Version history/, () => back.sheet('Orders').rows.push(line));
    expect(orders(back)).toHaveLength(1);
  });
  test('the order: claimed, a wrong status, a payment noted', () => {
    for (const [status, words] of [['Payment claimed', /Set the order to Placed/], ['maybe', /Choose the right one/]]) {
      const s = quoted();
      set(s, orders(s)[0].ref, 'status', status);
      works(s, words, () => set(s, orders(s)[0].ref, 'status', 'Placed'));
    }
    const noted = quoted();
    const [{ ref }] = orders(noted);
    set(noted, ref, 'paymentRef', UTR);
    expect(quote(noted, [])).toMatch(/see Mark paid in the README/);
    expect(start(noted, 'markPaid', ref, UTR)).toContain('is Paid');
    expect(request(noted).status).toBe('Accepted');
  });
  test('two open orders: cancel the one that does not count', () => {
    const s = quoted({}, '1500', '1700');
    set(s, orders(s)[0].ref, 'status', 'Placed');
    works(s, /Set each one that does not count to Cancelled/, () => set(s, orders(s)[0].ref, 'status', 'Cancelled'), ['1700', '89', 'YES'], 1789);
    expect(orders(s)).toHaveLength(2);
  });
  test('two orders and one is paid: cancel the other, then the request becomes Accepted as the next window says', () => {
    const s = quoted({}, '1500', '1700');
    const [old, now] = orders(s);
    start(s, 'markPaid', old.ref, UTR);
    expect(quote(s, [])).toMatch(/Look in your UPI app which one is paid/);
    set(s, now.ref, 'status', 'Cancelled');
    expect(quote(s, [])).toMatch(/Set the request to Accepted if it is not/);
  });
  test('Orders sorted at that moment: the cells put back from Version history, then again', () => {
    const s = put(quoted(), 'TK-260101-BBBB');
    let before;
    const sorted = during(s, 'Orders.setValues', 'before', () => {
      const { rows } = s.sheet('Orders');
      rows.push(...rows.splice(1).reverse());
      before = rows.map((r) => [...r]);
    });
    const text = quote(s, ['1700', '89', 'YES']);
    expect(sorted.yet).toBe(true);
    const columns = /put back these cells of that row: ([^.]*)\./.exec(text)[1].split(', ');
    const { rows } = s.sheet('Orders');
    const wrong = rows.findIndex((r, i) => JSON.stringify(r) !== JSON.stringify(before[i]));
    expect(rows[wrong][0]).toBe('TK-260101-BBBB');
    for (const c of columns) rows[wrong][rows[0].indexOf(c)] = before[wrong][rows[0].indexOf(c)];
    expect(rows[wrong]).toEqual(before[wrong]);
    quote(s, ['1700', '89', 'YES']);
    expect(orders(s).filter((o) => o.key.startsWith('quote:')).map((o) => o.status).sort()).toEqual(['Cancelled', 'Placed']);
    expect(request(s).quotedValue).toBe(1789);
  });
  test('a second request of the same customer is not touched by any of it', () => {
    const s = ask(quoted(), { id: RQ2 });
    quote(s, ['900', '0', 'YES'], RQ2);
    const other = JSON.stringify([orders(s)[1], request(s, RQ2)]);
    quote(s, ['1700', '89', 'YES']);
    expect(JSON.stringify([orders(s)[1], request(s, RQ2)])).toBe(other);
  });
});
