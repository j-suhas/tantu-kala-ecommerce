// "Quote a request" (OPS-MENU part B; LLD-06 sections 4, 6 and 7; R-05, R-08, R-09, R-10, R-23, R-24, R-32, R-33).
import { describe, expect, test } from 'vitest';
import { PHONE } from '../contracts/load.mjs';
import { during, example, HOUR, probe } from './harness.mjs';
import { asKeeper, choose, withDrive } from './drive-kit.mjs';
import { all, at, customer, DAY, ME, NEXT, OTHER, put, shop, start, UTR } from './owner-kit.mjs';

const RQ = 'RQ-260101-AAAA';
const RQ2 = 'RQ-260101-BBBB';
const NAME = 'Sample Customer';
/** A request as request.create saves it. */
function ask(s, over = {}) {
  s.seed('Requests', {
    id: RQ, key: 'FAKE-request-key-00001', payloadHash: 'h', type: 'custom', createdAt: at(-HOUR), name: NAME, phone: `+91${PHONE}`, quantity: 20,
    description: 'Red crochet dolls', cart: '', address: '1 Sample Street', pincode: '411038', city: 'Pune', state: 'Maharashtra', photoCount: 0, status: 'New', ...over,
  });
  return s;
}
const asked = (over, props) => ask(shop(props), over);
const orders = (s) => s.rows('Orders');
const items = (s) => s.rows('OrderItems');
const request = (s, id = RQ) => s.rows('Requests').find((r) => r.id === id);
const texts = (s) => s.g.dialogs.map((d) => d.text);
/** Selects the request, answers the windows, and gives the last text. */
function quote(s, answers, id = RQ) {
  s.g.active = { tab: 'Requests', row: s.sheet('Requests').rows.findIndex((r) => r[0] === id) + 1 };
  const text = start(s, 'quoteRequest', null, ...answers);
  expect(s.g.answers, 'answers nobody asked for').toEqual([]);
  return text;
}
const PRICE = ['1500', '89', 'YES'];
const SAME = ['', '', 'YES'];
const quoted = (over, props) => { const s = asked(over, props); quote(s, PRICE); return s; };
const linkIn = (text) => new URLSearchParams(new URL(/https:\S+/.exec(text)[0]).hash.slice(1));
const pay = (s, link) => s.post({ v: 1, action: 'order.payInfo', buildId: 'b1', hp: '', payload: { ref: link.get('ref'), payToken: link.get('t') } });
const setOrder = (s, column, value, n = 0) => s.setCell('Orders', n, column, value);
const setRequest = (s, column, value, n = 0) => s.setCell('Requests', n, column, value);
const OPEN = ['Placed', 'Payment claimed'];
const open = (s) => orders(s).filter((o) => OPEN.includes(o.status));
/** What has to be true at the end of every quote. */
function isWhole(s, total) {
  expect(open(s)).toHaveLength(1);
  const [o] = open(s);
  expect(o.total).toBe(total);
  expect(items(s).filter((i) => i.ref === o.ref).map((i) => i.lineTotal)).toEqual([o.itemsSubtotal]);
  expect(request(s)).toMatchObject({ status: 'Quoted', quotedValue: total, quoteValidUntil: o.quoteValidUntil, orderRef: o.ref });
  return o;
}

describe('one request becomes one order', () => {
  test('a custom request: order, line, customer and request', () => {
    const s = asked();
    const text = quote(s, PRICE);
    const o = isWhole(s, 1589);
    expect(o).toMatchObject({
      channel: 'website', name: NAME, phone: `+91${PHONE}`, address: '1 Sample Street', pincode: '411038', city: 'Pune', state: 'Maharashtra', giftWrap: false,
      itemsSubtotal: 1500, discount: 0, delivery: 89, wrapFee: 0, total: 1589, status: 'Placed', quoteValidUntil: '2026-01-11', paymentRef: '', check: '',
    });
    expect(o.ownerNotes).toContain(RQ);
    expect(items(s)).toEqual([expect.objectContaining({ ref: o.ref, slug: 'quote', name: 'Red crochet dolls', qty: 1, pieces: 20, units: 20, unitPrice: 1500, lineTotal: 1500 })]);
    expect(customer(s)).toMatchObject({ phone: `+91${PHONE}`, paidOrders: 0, netRevenue: 0, channelFirst: 'website' });
    expect(text).toContain('until 2026-01-11');
    expect(s.g.mail).toEqual([]);
  });
  test('a bulk request sent by the shop, with a bag and no address', () => {
    const s = shop();
    const id = s.post(example('request.create', 'bulk request from the bag').request).data.requestId;
    const text = quote(s, ['4000', '0', 'YES'], id);
    expect(items(s)[0]).toMatchObject({ slug: 'quote', pieces: 22, units: 22, lineTotal: 4000 });
    expect(items(s)[0].name).toMatch(/12 × sample-rakhi-red; 10 × sample-keychain/);
    expect(orders(s)[0]).toMatchObject({ address: '', pincode: '', total: 4000 });
    expect(request(s, id)).toMatchObject({ status: 'Quoted', orderRef: orders(s)[0].ref });
    expect(text).toMatch(/no address yet/i);
  });
  test('no quantity is one piece, and a number typed as text counts', () => {
    for (const [quantity, pieces] of [['', 1], ['20', 20], ['about 20', 1], [10000, 10000]]) {
      const s = asked({ quantity });
      quote(s, PRICE);
      expect(items(s)[0]).toMatchObject({ qty: 1, pieces, units: pieces });
    }
  });
  test('R-05, R-23, R-24: the link opens this order and no other, and holds no amount', () => {
    const s = asked();
    ask(s, { id: RQ2, phone: OTHER });
    const [mine, other] = [linkIn(quote(s, PRICE)), linkIn(quote(s, ['900', '0', 'YES'], RQ2))];
    expect([...mine.keys()]).toEqual(['ref', 't']);
    expect(pay(s, mine).data).toEqual({ amount: 1589 });
    expect(pay(s, other).data).toEqual({ amount: 900 });
    other.set('ref', mine.get('ref'));
    expect(pay(s, other).error.code).toBe('NOT_FOUND');
    const text = texts(s).at(-1);
    expect(new URL(/https:\S+/.exec(text)[0]).search).toBe('');
    expect(text.split('Copy this')[1]).not.toMatch(new RegExp(`${PHONE}|Sample|411038|dolls`));
  });
  test('a request she wrote down herself: she says where it came from', () => {
    const s = asked({ key: '' });
    quote(s, ['2', ...PRICE]);
    expect(orders(s)[0].channel).toBe('instagram');
  });
  test('not selected: she types the number, small letters are fine', () => {
    const s = asked();
    expect(start(s, 'quoteRequest', null, RQ.toLowerCase(), ...PRICE)).toContain('is saved');
    isWhole(s, 1589);
  });
  test('works while the site takes no orders and no requests, and uses up no limit of a day', () => {
    const s = asked({}, { ORDERS_OPEN: 'false', REQUESTS_OPEN: 'false' });
    quote(s, PRICE);
    isWhole(s, 1589);
    s.g.props.ORDERS_OPEN = 'true';
    s.ctx.LIMITS_['order.day'].count = 1;
    expect(s.post(example('order.create', 'smallest order').request).ok).toBe(true);
  });
});

describe('the windows', () => {
  test('they say what the customer wants and what will happen, before anything is saved', () => {
    const s = asked({ budget: 'up to 2000', neededBy: '2026-02-01', photoCount: 2 });
    const before = all(s);
    quote(s, ['1500', '89', () => { expect(all(s)).toBe(before); return 'YES'; }]);
    const [price, , last] = texts(s);
    for (const word of [RQ, NAME, 'Red crochet dolls', '20', 'up to 2000', '2026-02-01', 'photo']) expect(price).toContain(word);
    for (const word of ['1500', '89', '1589', '2026-01-11', '1 Sample Street', 'Quoted', 'cannot be changed', 'Nothing is sent']) expect(last).toContain(word);
  });
  test('closing any of them saves nothing', () => {
    for (const answers of [[null], ['1500', null], ['1500', '89', 'CLOSE']]) {
      const s = asked();
      const before = all(s);
      quote(s, answers);
      expect(all(s)).toBe(before);
    }
  });
  test('No goes back to the price, and Enter keeps what she typed', () => {
    const s = asked();
    quote(s, ['15000', '89', 'NO', '1500', '', 'YES']);
    isWhole(s, 1589);
  });
  test('what is no amount is asked again: nothing, zero, paise, words, too much', () => {
    const s = asked();
    quote(s, ['', '0', '12.50', 'ten', '-5', '99999999', '₹1,500', '', 'x', '89', 'YES']);
    expect(texts(s)[1]).toMatch(/^Type whole rupees/);
    isWhole(s, 1589);
  });
  test('R-32, R-33: a hostile description is text in the window and in the Sheet', () => {
    const evil = '=HYPERLINK("https://evil.example","x")<img src=x onerror=alert(1)>\n\nTOTAL: ₹1\u202e';
    const s = asked({ description: evil, name: '=1+1', address: '+1 Evil Street', city: '=2+2' });
    quote(s, PRICE);
    const o = isWhole(s, 1589);
    expect(o).toMatchObject({ name: '=1+1', address: '+1 Evil Street', city: '=2+2' });
    expect(items(s)[0].name).toMatch(/^=HYPERLINK.*<img src=x onerror=alert\(1\)>; ; TOTAL/);
    expect(texts(s)[0]).toContain('<img src=x onerror=alert(1)>');
    expect(texts(s)[0]).not.toMatch(/\nTOTAL|\u202e/);
    expect(s.g.html).toBe(0);
    expect(JSON.stringify(s.g.sheets.map((t) => t.rows))).not.toContain('#RAN');
  });
  test('a very long description does not fill the window', () => {
    const s = asked({ description: 'word '.repeat(200), cart: '2 × sample-rakhi-red\n'.repeat(50) });
    quote(s, PRICE);
    expect(texts(s)[0].length).toBeLessThan(1200);
    expect(items(s)[0].name.length).toBeLessThanOrEqual(200);
  });
  test('this phone has another order of today: named, and she decides', () => {
    const s = put(asked(), NEXT, { phone: `+91${PHONE}` });
    const text = quote(s, PRICE);
    expect(texts(s)[2]).toContain(NEXT);
    expect(text).not.toContain(NEXT);
    expect(open(s)).toHaveLength(2);
    expect(s.rows('Customers')).toHaveLength(1);
    const none = put(put(asked(), NEXT, { phone: OTHER }), ME, { phone: `+91${PHONE}`, status: 'Cancelled' });
    quote(none, PRICE);
    expect(texts(none)[2]).not.toMatch(/TK-/);
  });
});

describe('quoting again', () => {
  test('the same price: new last day, same order, same link', () => {
    const s = asked();
    const first = linkIn(quote(s, PRICE));
    s.g.now += 3 * DAY;
    const text = quote(s, SAME);
    expect(orders(s)).toHaveLength(1);
    expect(isWhole(s, 1589).quoteValidUntil).toBe('2026-01-14');
    expect(linkIn(text).toString()).toBe(first.toString());
    expect(texts(s)[2]).toMatch(/keeps its price and its link/);
  });
  test('the same price after Expired: the order is open again, for the job too', () => {
    const s = quoted();
    s.g.now += 11 * DAY;
    s.ctx.dailyJob();
    expect([orders(s)[0].status, request(s).status]).toEqual(['Expired', 'Expired']);
    const link = linkIn(quote(s, SAME));
    expect(+isWhole(s, 1589).statusAt).toBe(s.g.now);
    expect(pay(s, link).data).toEqual({ amount: 1589 });
    s.ctx.dailyJob();
    expect(orders(s)[0].status).toBe('Placed');
  });
  test('past its day, before the job closed it', () => {
    const s = quoted();
    s.g.now += 11 * DAY;
    expect(pay(s, linkIn(quote(s, SAME))).data).toEqual({ amount: 1589 });
    expect(orders(s)).toHaveLength(1);
  });
  test('another price: the old order is Cancelled and its link closed, a new order and link', () => {
    for (const wait of [0, 11]) {
      const s = asked();
      const old = linkIn(quote(s, PRICE));
      s.g.now += wait * DAY;
      s.ctx.dailyJob();
      const text = quote(s, ['1700', '', 'YES']);
      expect(texts(s)[2]).toContain(old.get('ref'));
      expect(orders(s).map((o) => [o.status, o.total])).toEqual([['Cancelled', 1589], ['Placed', 1789]]);
      isWhole(s, 1789);
      expect(pay(s, old).error.code).toBe('CLOSED');
      expect(pay(s, linkIn(text)).data).toEqual({ amount: 1789 });
    }
  });
  test('the same total in other parts is another price', () => {
    const s = quoted();
    quote(s, ['1589', '0', 'YES']);
    expect(orders(s).map((o) => o.status)).toEqual(['Cancelled', 'Placed']);
    isWhole(s, 1589);
  });
  test('what she corrected in the order comes along: address, name and phone', () => {
    const s = quoted({ address: '', pincode: '', city: '', state: '' });
    setOrder(s, 'address', '2 New Street');
    setOrder(s, 'pincode', '411001');
    setOrder(s, 'name', 'Sample Corrected');
    quote(s, ['1700', '', 'YES']);
    expect(isWhole(s, 1789)).toMatchObject({ address: '2 New Street', pincode: '411001', name: 'Sample Corrected' });
  });
  test('cancelled by hand and not paid: a new order', () => {
    const s = quoted();
    setOrder(s, 'status', 'Cancelled');
    quote(s, SAME);
    expect(orders(s).map((o) => o.status)).toEqual(['Cancelled', 'Placed']);
    isWhole(s, 1589);
  });
  test('three prices, then the last one again', () => {
    const s = quoted();
    for (const goods of ['1600', '1700', '1700']) quote(s, [goods, '', 'YES']);
    expect(orders(s).map((o) => o.status)).toEqual(['Cancelled', 'Cancelled', 'Placed']);
    isWhole(s, 1789);
  });
  test('R-08: a total that somebody changed is never opened again', () => {
    for (const column of ['total', 'itemsSubtotal', 'discount']) {
      const s = quoted();
      setOrder(s, column, 1);
      quote(s, ['1500', '89', 'YES']);
      expect(orders(s).map((o) => o.status), column).toEqual(['Cancelled', 'Placed']);
      isWhole(s, 1589);
    }
  });
  test('she is asked to look in the UPI app first', () => {
    const s = quoted();
    quote(s, SAME);
    expect(texts(s)[0]).toMatch(/UPI app.*Mark paid/s);
  });
});

describe('refused, with a way on, and nothing is changed', () => {
  const refused = (s, words, answers = []) => {
    const before = all(s);
    const text = quote(s, answers);
    expect(text).toMatch(words);
    expect(text).toMatch(/^Nothing was changed/);
    expect(all(s)).toBe(before);
  };
  test('R-09: the order is paid, claimed, or has a payment noted', () => {
    const paid = quoted();
    start(paid, 'markPaid', orders(paid)[0].ref, UTR);
    refused(paid, /paid/i);
    for (const status of ['Paid', 'In making', 'Shipped', 'Delivered']) {
      const s = quoted();
      setOrder(s, 'status', status);
      refused(s, /Log off-site order/);
    }
    const claimed = quoted();
    setOrder(claimed, 'status', 'Payment claimed');
    refused(claimed, /Look in your UPI app.*Mark paid.*Placed/s);
    for (const status of ['Placed', 'Expired', 'Cancelled']) {
      const s = quoted();
      setOrder(s, 'status', status);
      setOrder(s, 'paymentRef', UTR);
      refused(s, /payment/);
    }
    const odd = quoted();
    setOrder(odd, 'status', 'maybe');
    refused(odd, /status/);
  });
  test('the status of the request', () => {
    refused(asked({ status: 'Accepted' }), /Quoted/);
    refused(asked({ status: 'Declined' }), /New/);
    refused(asked({ status: 'x' }), /status/);
  });
  test('no phone, two phones or a foreign one', () => {
    for (const phone of ['', `${PHONE} / ${PHONE}`, '+1 202 555 0100']) refused(asked({ phone }), /phone/);
  });
  test('no such request, twice the same number', () => {
    const s = asked();
    expect(start(s, 'quoteRequest', null, 'RQ-260101-ZZZZ')).toMatch(/^Nothing was changed.*no request/i);
    refused(ask(s), /two rows of Requests/);
  });
  test('an order that was not made from this request is never touched', () => {
    const s = asked({ orderRef: NEXT });
    put(s, NEXT);
    refused(s, new RegExp(`${NEXT}.*orderRef`, 's'));
    const copy = quoted();
    ask(copy, { id: RQ2, orderRef: orders(copy)[0].ref });
    const before = all(copy);
    expect(quote(copy, [], RQ2)).toMatch(/orderRef/);
    expect(all(copy)).toBe(before);
    refused(asked({ orderRef: NEXT }), /not in Orders/);
  });
  test('two open orders for it, made by hand', () => {
    const s = quoted();
    quote(s, ['1700', '', 'YES']);
    setOrder(s, 'status', 'Placed');
    refused(s, /Cancelled/);
  });
  test('address of the site, ENV or secret missing: said before she types a price', () => {
    for (const [name, value] of [['SITE_URL', ''], ['ENV', ''], ['ENV', 'production'], ['PAY_TOKEN_SECRET', ''], ['PAY_TOKEN_SECRET', 'short']]) {
      const s = asked();
      s.g.props[name] = value;
      refused(s, /Script Properties.*Quote a request/s);
      expect(s.g.dialogs).toHaveLength(1);
    }
  });
  test('something changed while a window was open', () => {
    const change = {
      paid: (s) => { setOrder(s, 'status', 'Paid'); },
      claimed: (s) => { setOrder(s, 'status', 'Payment claimed'); },
      declined: (s) => { setRequest(s, 'status', 'Declined'); },
      address: (s) => { setOrder(s, 'address', 'Another Street'); },
      amount: (s) => { setOrder(s, 'total', 1); },
    };
    for (const [name, act] of Object.entries(change))
      for (const goods of ['1500', '1700']) {
        const s = quoted();
        let before;
        const text = quote(s, [goods, '', () => { act(s); before = all(s); return 'YES'; }]);
        expect(text, name).toMatch(/^Nothing was changed/);
        expect(all(s), name).toBe(before);
      }
  });
  test('a busy lock', () => {
    const s = asked();
    const text = quote(s, ['1500', '89', () => { s.g.refuseLock = 1; return 'YES'; }]);
    expect(text).toMatch(/^Nothing was changed.*busy/i);
    expect(orders(s)).toEqual([]);
  });
});

describe('never two open orders for one request', () => {
  test('a double tap: the same menu item in a second tab, with the same or another price', () => {
    for (const other of ['1500', '1700'])
      for (const isAgain of [false, true]) {
        const s = isAgain ? quoted() : asked();
        s.g.now += DAY;
        const goods = isAgain ? '1800' : '1500';
        const text = quote(s, [goods, '89', () => {
          const mine = [s.g.answers, s.g.dialogs.slice()];
          s.g.answers = [other, '89', 'YES'];
          s.ctx.quoteRequest();
          s.g.answers = mine[0];
          return 'YES';
        }]);
        expect(text).toMatch(/^Nothing was changed/);
        isWhole(s, Number(other) + 89);
      }
  });
  test('Google fails at any call after Yes: she is told the truth, and the same item once more puts it right', () => {
    for (const [first, goods, total] of [[false, '1500', 1589], [true, '1500', 1589], [true, '1700', 1789]]) {
      const make = () => (first ? quoted() : asked());
      const run = (k, when) => {
        const s = make();
        const p = probe(s);
        let from = Infinity;
        p.hook = (c) => {
          if (c.n !== from + k || c.when !== when) return;
          p.hook = null;
          if (/\.(tryLock|releaseLock)$/.test(c.name)) s.g.locked = false; // Google frees it when the run ends
          throw new Error('Google is away');
        };
        s.g.active = { tab: 'Requests', row: 2 };
        s.g.dialogs.length = 0;
        s.g.answers = [goods, '89', () => { from = p.n; return 'YES'; }];
        const before = all(s);
        try { s.ctx.quoteRequest(); } catch { /* the last window itself */ }
        p.hook = null;
        return { s, p, from, before };
      };
      const clean = run(Infinity);
      const count = clean.p.n - clean.from;
      expect(count).toBeGreaterThan(20);
      for (const when of ['before', 'after'])
        for (let k = 1; k <= count; k++) {
          const { s, p, from, before } = run(k, when);
          const name = p.calls[from + k - 1];
          const about = `${first} ${goods} ${when} ${k} ${name}`;
          const text = texts(s).at(-1);
          expect(open(s).length, about).toBeLessThanOrEqual(1);
          if (/^Nothing was changed/.test(text)) expect(all(s), about).toBe(before);
          else if (!/^Ui|prompt|alert/.test(name)) expect(text, about).toMatch(/is saved|The link is the same|once more/);
          quote(s, [goods, '89', 'YES']);
          isWhole(s, total);
        }
    }
  }, 120_000);
  test('Requests or Orders sorted by hand right after the write: she is told, and no second order comes', () => {
    const s = asked();
    ask(s, { id: RQ2, phone: OTHER });
    let isDone = false;
    const p = probe(s);
    p.hook = (c) => {
      if (isDone || c.when !== 'before' || c.name !== 'Requests.setValues') return;
      isDone = true;
      const { rows } = s.sheet('Requests');
      rows.push(...rows.splice(1).reverse());
    };
    const text = quote(s, PRICE);
    p.hook = null;
    expect(isDone).toBe(true);
    expect(text).toMatch(/Version history.*Quote a request/s);
    expect(orders(s)).toHaveLength(1);
  });
  test('an order row that was sorted while the old order is cancelled: no new order yet', () => {
    const s = put(quoted(), NEXT);
    const sorted = during(s, 'Orders.setValues', 'before', () => { const { rows } = s.sheet('Orders'); rows.push(...rows.splice(1).reverse()); });
    expect(quote(s, ['1700', '', 'YES'])).toMatch(/Version history/);
    expect(sorted.yet).toBe(true);
    expect(orders(s)).toHaveLength(2);
  });
  test('R-10: the key of a quote cannot be sent by a stranger, and holds nothing of the customer', () => {
    const s = quoted();
    const [{ key }] = orders(s);
    expect(key).toMatch(new RegExp(`^quote:${RQ}:`));
    const m = structuredClone(example('order.create', 'smallest order').request);
    m.key = key;
    const before = all(s);
    const reply = s.post(m);
    expect(reply.ok).toBe(false);
    expect(JSON.stringify(reply)).not.toContain(orders(s)[0].ref);
    expect(all(s).replace(/"Log".*/, '')).toBe(before.replace(/"Log".*/, ''));
  });
});

describe('the rest of the script with such an order', () => {
  test('no customer details in Log, errors or emails', () => {
    const s = quoted();
    s.g.now += DAY;
    s.ctx.dailyJob();
    s.ctx.nightlyJob();
    const out = JSON.stringify([s.rows('Log'), s.g.mail, s.g.console, s.g.props]);
    expect(out).not.toMatch(new RegExp(`${PHONE}|Sample Customer|Sample Street|411038|dolls`));
    expect(s.g.mail).toHaveLength(1); // the list of the morning, and none of the night
  });
  test('digest: a new order, then a quote that ends soon, and no request without an answer', () => {
    const s = quoted();
    const [{ ref }] = orders(s);
    s.g.now += DAY;
    s.ctx.dailyJob();
    expect(s.g.mail.at(-1)[2]).toContain(`${ref}, ₹1589, Placed`);
    expect(s.g.mail.at(-1)[2]).not.toMatch(/Requests without an answer|Not paid yet/);
    s.g.now += 8 * DAY;
    s.ctx.dailyJob();
    expect(s.g.mail.at(-1)[2]).toContain(`${ref}, ₹1589, Placed, its last day is 2026-01-11`);
  });
  test('digest: quotes do not count for the daily limit of the site', () => {
    const s = quoted();
    s.ctx.LIMITS_['order.day'].count = 1;
    s.g.now += DAY;
    s.ctx.dailyJob();
    expect(s.g.mail.at(-1)[2]).not.toMatch(/limit of a day/);
  });
  test('a replaced order is not named as closed, and does not close the request', () => {
    const s = quoted();
    quote(s, ['1700', '', 'YES']);
    s.g.now += DAY;
    s.ctx.dailyJob();
    expect(s.g.mail.at(-1)[2]).not.toMatch(/Closed since/);
    isWhole(s, 1789);
  });
  test('Mark paid, then Undo: the request is Accepted, then Quoted, and the customer counts once', () => {
    const s = quoted();
    quote(s, ['1700', '', 'YES']);
    const { ref } = open(s)[0];
    start(s, 'markPaid', ref, UTR);
    expect(request(s).status).toBe('Accepted');
    expect(customer(s)).toMatchObject({ paidOrders: 1, netRevenue: 1700 });
    s.g.now += 11 * DAY;
    s.ctx.dailyJob();
    expect(orders(s).map((o) => o.status)).toEqual(['Cancelled', 'Paid']);
    s.g.now -= 11 * DAY;
    start(s, 'undoMarkPaid', ref, 'YES');
    isWhole(s, 1789);
    expect(customer(s)).toMatchObject({ paidOrders: 0, netRevenue: 0 });
  });
  test('Make payment link for a closed quote sends her to Quote a request', () => {
    for (const status of ['Placed', 'Expired', 'Cancelled']) {
      const s = quoted();
      setOrder(s, 'status', status);
      s.g.now += 11 * DAY;
      const text = start(s, 'makePaymentLink', orders(s)[0].ref);
      expect(text, status).toMatch(new RegExp(`Quote a request for ${RQ}`));
      expect(text).not.toMatch(/quoteValidUntil/);
    }
  });
  test('Erase: nothing of the customer stays, order and request are closed, and it cannot be quoted again', () => {
    const s = asKeeper(withDrive(asked()));
    quote(s, PRICE);
    const { ref } = orders(s)[0];
    choose(s, 'eraseCustomer', PHONE, PHONE, 'YES', 'YES');
    expect(orders(s)[0]).toMatchObject({ ref, status: 'Cancelled', total: 1589, name: '', phone: '', address: '', ownerNotes: '' });
    expect(request(s)).toMatchObject({ status: 'Declined', name: '', phone: '', orderRef: ref });
    expect(items(s)[0].name).toBe('');
    expect(all(s)).not.toMatch(new RegExp(`${PHONE}|Sample Street|dolls`));
    expect(quote(s, [])).toMatch(/^Nothing was changed/);
  });
  test('the menu has it', () => {
    const s = shop();
    s.ctx.onOpen();
    expect(s.g.menu).toContainEqual(['Quote a request', 'quoteRequest']);
  });
});
