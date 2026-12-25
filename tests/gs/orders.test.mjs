// order.create from message to saved rows, through the real doPost (LLD-06 sections 2 and 3).
import { describe, expect, test } from 'vitest';
import { contract, load, OTHER_PHONE, PHONE } from '../contracts/load.mjs';
import { comparable, createScript, example, gsFiles, HOUR, MINUTE, NOON, problemsOf, readyScript, SETUP } from './harness.mjs';

const { cases } = load('order.create');
const FULL = example('order.create', 'full order').request;
const NEVER = example('order.create', 'our fault, or ordering is off').reply;
const AGAIN = example('order.create', 'try again').reply;
const LIMITED = example('order.create', 'too many orders').reply;

let n = 0;
const order = (change = () => {}) => {
  const r = structuredClone(example('order.create', 'smallest order').request);
  r.key = `FAKE-order-key-${String(++n).padStart(7, '0')}`;
  change(r.payload, r);
  return r;
};
const phone = (i) => String(Number(PHONE) + i);
const post = (s, r) => {
  const reply = s.post(r);
  if (r.hp === '') expect(problemsOf('order.create', reply)).toEqual([]);
  return reply;
};
const code = (reply) => (reply.ok ? 'OK' : reply.error.code);
/** n orders of today in the tab, as if they had been saved. */
const seedOrders = (s, count, over = {}) => {
  for (let i = 0; i < count; i++) s.seed('Orders', { ref: `TK-260101-S${i}`, key: `seed-${i}`, createdAt: new Date(NOON), channel: 'website', status: 'Placed', total: 1, ...over });
};

describe('every example of the contract', () => {
  const setups = {
    'same key, same message again': (s) => post(s, FULL),
    'same key, same message, order paid since': (s) => (post(s, FULL), s.setCell('Orders', 0, 'status', 'Paid')),
    'same key, same message, order expired since': (s) => (post(s, FULL), s.setCell('Orders', 0, 'status', 'Expired')),
    'same key, same message, ordering switched off since': (s) => (post(s, FULL), (s.g.props.ORDERS_OPEN = 'false')),
    'same key, other phone': (s) => post(s, FULL),
    'fourth order from one phone in an hour': (s) => { for (let i = 0; i < 3; i++) post(s, order()); },
    'too many orders': (s) => seedOrders(s, contract.limits['order.day'].count),
    'try again': (s) => (s.g.refuseLock = 1),
    'our fault, or ordering is off': (s) => (s.g.props.ORDERS_OPEN = 'false'),
  };
  for (const c of cases) {
    test(c.id, () => {
      const s = readyScript();
      setups[c.id]?.(s);
      const before = s.rows('Orders').length;
      const reply = post(s, c.request);
      expect(comparable(reply)).toEqual(comparable(c.reply));
      const isNew = c.reply.ok && c.request.hp === '' && !c.id.startsWith('same key');
      expect(s.rows('Orders')).toHaveLength(before + (isNew ? 1 : 0));
      if (!reply.ok) expect(JSON.stringify(reply)).not.toContain('TK-');
      expect(s.g.mail).toEqual([]);
    });
  }
});

describe('what is saved', () => {
  test('the order row, the item rows and the customer', () => {
    const s = readyScript();
    const reply = post(s, FULL);
    expect(reply.data.ref).toMatch(/^TK-260101-/);
    const [row] = s.rows('Orders');
    expect(row).toEqual({
      ref: reply.data.ref, key: FULL.key, payloadHash: expect.stringMatching(/^[\w-]{43}$/), createdAt: expect.anything(),
      channel: 'website', campaign: '',
      source: 'utmSource=instagram; utmMedium=post; utmCampaign=sample-festival; referrerHost=www.instagram.com; landingPath=/products/sample-keychain/',
      name: 'Sample Customer', phone: `+91${PHONE}`, address: '1 Sample Street, Sample Area', pincode: '110001', city: 'Sample City', state: 'Sample State',
      note: 'Sample note.', giftMessage: 'Sample gift message.\nSecond line.', giftWrap: true,
      itemsSubtotal: 500, offerLabel: '20% off full-price pieces, on orders of \u20b9500 or more', discount: 100, delivery: 89, wrapFee: 30, total: 519,
      status: 'Placed', statusAt: expect.anything(), claimedAt: '', paidAt: '', paymentRef: '', shippedAt: '', deliveredAt: '', quoteValidUntil: '',
      courier: '', consignment: '', receiptUrl: '', labelUrl: '', ownerNotes: '', check: '',
    });
    expect(row.createdAt.getTime()).toBe(NOON);
    expect(row.statusAt.getTime()).toBe(NOON);
    expect(s.rows('OrderItems')).toEqual(['AB', 'CD'].map((initials) => ({
      ref: row.ref, slug: 'sample-keychain', name: 'Sample Keychain', type: 'rakhis', occasion: 'any', qty: 1, pieces: 1, units: 1, unitPrice: 250, lineTotal: 250,
      personalisation: `Initials: ${initials}; Thread colour: Sample colour 1`,
    })));
    expect(s.rows('Customers')).toEqual([{ phone: `+91${PHONE}`, name: 'Sample Customer', firstOrderAt: expect.anything(), paidOrders: 0, netRevenue: 0, lastOrderAt: '', channelFirst: 'website' }]);
  });
  test('units of a combo: quantity times pieces', () => {
    const s = readyScript();
    post(s, example('order.create', 'combo').request);
    expect(s.rows('OrderItems')[0]).toMatchObject({ qty: 1, pieces: 2, units: 2, type: 'gifts-combos' });
  });
  test('a customer who is there is never changed, whatever name comes with the next order (R-29)', () => {
    const s = readyScript();
    s.seed('Customers', { phone: `+91${PHONE}`, name: 'First Name', paidOrders: 2, netRevenue: 700, channelFirst: 'instagram' });
    const before = JSON.stringify(s.rows('Customers'));
    post(s, order());
    expect(JSON.stringify(s.rows('Customers'))).toBe(before);
  });
  test('R-31: text that looks like a formula, a number or a date is saved as it was typed', () => {
    for (const typed of ['=1+1', '+91', '-5', '@home', '1/2', '0012', '1e5', 'TRUE', "'quoted"]) {
      const s = readyScript();
      post(s, order((p) => Object.assign(p, { note: typed, giftMessage: typed, customer: { ...p.customer, city: typed, state: typed, address: `${typed} Sample Street` } })));
      expect(s.rows('Orders')[0]).toMatchObject({ note: typed, giftMessage: typed, city: typed, state: typed, address: `${typed} Sample Street` });
      expect(JSON.stringify(s.g.sheets)).not.toContain('#RAN');
    }
    const s = readyScript();
    const key = `-${'x'.repeat(21)}`;
    post(s, order((p, r) => ((r.key = key), (p.items = [{ slug: 'sample-keychain', qty: 1, personalisation: { initials: '=1', colour: 'Sample colour 1' } }]), (p.clientTotals = { itemsSubtotal: 250, discount: 0, delivery: 89, wrapFee: 0, total: 339 }))));
    expect(s.rows('Orders')[0].key).toBe(key);
    expect(s.rows('OrderItems')[0].personalisation).toBe('Initials: =1; Thread colour: Sample colour 1');
  });
  test('R-02 (T2): the five amounts come from the price list, not from the message', () => {
    const totals = example('order.create', 'smallest order').request.payload.clientTotals;
    for (const name of Object.keys(totals)) {
      for (const by of totals[name] > 0 ? [-1, 1] : [1]) {
        const s = readyScript();
        const reply = post(s, order((p) => (p.clientTotals[name] += by)));
        expect(reply.error.code).toBe('PRICE_CHANGED');
        expect(reply.error.detail.totals).toEqual(totals);
        expect(s.rows('Orders')).toEqual([]);
      }
    }
    const s = readyScript();
    post(s, order((p) => ((p.items[0].price = 1), (p.items[0].unitPrice = 1), (p.total = 1), (p.status = 'Paid'))));
    expect(s.rows('Orders')[0]).toMatchObject({ total: 269, status: 'Placed' });
  });
  test('an offer code in small letters is the same code, and its result is in the refusal', () => {
    const s = readyScript();
    const c = structuredClone(example('order.create', 'free-delivery code').request);
    c.payload.offerCode = 'sampleship';
    expect(code(post(s, c))).toBe('OK');
    expect(s.rows('Orders')[0].offerLabel).toBe('SAMPLESHIP');
    const reply = post(s, order((p) => (p.offerCode = 'NOPE1')));
    expect(code(reply)).toBe('OK'); // a code that gives nothing never refuses by itself
  });
});

describe('which refusal comes first', () => {
  const line = (slug, personalisation, qty = 1) => ({ slug, qty, ...(personalisation && { personalisation }) });
  const refusal = (items) => post(readyScript(), order((p) => (p.items = items))).error;
  test('a bad detail before a sold-out piece, a sold-out piece before a quote, a quote before a price', () => {
    expect(refusal([line('sample-sold-out'), line('sample-keychain', { initials: 'ABCD', colour: 'Sample colour 1' })])).toMatchObject({ code: 'INVALID_FIELD', field: 'items[1].personalisation.initials' });
    expect(refusal([line('sample-wall-hanging'), line('sample-sold-out'), line('sample-combo-gap'), line('sample-sold-out')])).toMatchObject({ code: 'UNAVAILABLE', detail: { slugs: ['sample-sold-out', 'sample-combo-gap'] } });
    expect(refusal([line('sample-wall-hanging'), line('sample-rakhi-red')])).toMatchObject({ code: 'QUOTE_REQUIRED', detail: { reason: 'large-item' } });
  });
  test('choices: only an option of the product, and names every object has find nothing', () => {
    for (const colour of ['Sample colour 3', 'sample colour 1', 'initials']) expect(refusal([line('sample-keychain', { initials: 'AB', colour })]).field).toBe('items[0].personalisation.colour');
    for (const name of ['constructor', 'valueof']) expect(refusal([line('sample-rakhi-red', { [name]: 'x' })]).field).toBe('items[0].personalisation');
    for (const slug of ['constructor', 'tostring']) expect(refusal([line(slug)]).code).toBe('UNAVAILABLE');
  });
});

test('R-01: a quantity that only looks like a number, a part, none or too many: refused, nothing saved', () => {
  for (const qty of ['0x10', '1e2', ' 3 ', '2', true, [2], {}, null, '', 0, -1, 1.5, 1001, 1e21]) {
    const s = readyScript();
    expect(post(s, order((p) => { p.items[0].qty = qty; })).error, JSON.stringify(qty)).toMatchObject({ code: 'INVALID_FIELD', field: 'items[0].qty' });
    expect([s.rows('Orders'), s.rows('OrderItems'), s.g.mail]).toEqual([[], [], []]);
  }
});

describe('R-10: keys', () => {
  test('the same key and message three times: one order and the same answer', () => {
    const s = readyScript();
    const r = order();
    const replies = [1, 2, 3].map(() => post(s, r).data);
    expect(replies[1]).toEqual(replies[0]);
    expect(replies[2]).toEqual(replies[0]);
    expect([s.rows('Orders').length, s.rows('OrderItems').length, s.rows('Customers').length]).toEqual([1, 1, 1]);
  });
  test('the order of the names does not matter, the content does', () => {
    const s = readyScript();
    const r = order();
    const first = post(s, r);
    const turned = { ...r, payload: Object.fromEntries(Object.entries(r.payload).reverse()) };
    expect(post(s, turned).data).toEqual(first.data);
    for (const change of [(p) => (p.customer.phone = OTHER_PHONE), (p) => (p.items[0].qty = 2), (p) => (p.note = 'x'), (p) => (p.extra = 1)]) {
      const other = structuredClone(r);
      change(other.payload);
      const reply = post(s, other);
      expect(reply).toEqual(example('order.create', 'same key, other phone').reply);
      expect(JSON.stringify(reply)).not.toMatch(/TK-|269|[\w-]{22}/);
    }
    expect(s.rows('Orders')).toHaveLength(1);
  });
  test('an empty cache, a sorted sheet or a new day changes nothing', () => {
    const s = readyScript();
    const [a, b, c] = [order(), order(), order()];
    const first = [a, b, c].map((r) => post(s, r).data);
    s.sheet('Orders').rows.splice(1, 3, ...s.sheet('Orders').rows.slice(1).reverse());
    expect([a, b, c].map((r) => post(s, r).data)).toEqual(first);
    s.clearCache();
    s.g.now += 30 * HOUR;
    expect([a, b, c].map((r) => post(s, r).data)).toEqual(first);
    expect(s.rows('Orders')).toHaveLength(3);
  });
  test('a refused message does not use up its key', () => {
    const s = readyScript();
    const r = order((p) => (p.clientTotals.total = 1));
    expect(code(post(s, r))).toBe('PRICE_CHANGED');
    r.payload.clientTotals.total = 269;
    expect(code(post(s, r))).toBe('OK');
  });
  test('a row the owner broke (status or total) is our fault, not a wrong answer', () => {
    for (const [column, value] of [['status', 'shiped'], ['total', 'x'], ['total', 0]]) {
      const s = readyScript();
      const r = order();
      post(s, r);
      s.setCell('Orders', 0, column, value);
      expect(post(s, r)).toEqual(NEVER);
    }
  });
});

describe('the key is looked up before anything that can change', () => {
  const later = {
    'the daily total is reached': (s) => seedOrders(s, 300),
    'the daily total is reached and remembered': (s) => (seedOrders(s, 300), expect(post(s, order())).toEqual(LIMITED)),
    'ordering is closed': (s) => (s.g.props.ORDERS_OPEN = 'false'),
    'the site is down and no list is left': (s) => ((s.g.site = null), s.clearCache(), (s.sheet('PriceList').rows.length = 1)),
    'the piece is sold out': (s) => {
      const { feed } = load('pricing-feed');
      feed.products[0].status = 'sold_out';
      s.g.site = { code: 200, text: JSON.stringify(feed) };
      s.g.now += 10 * MINUTE;
      expect(code(post(s, order()))).toBe('UNAVAILABLE');
    },
    'the price went up': (s) => {
      const { feed } = load('pricing-feed');
      feed.products[0].price = 999;
      s.g.site = { code: 200, text: JSON.stringify(feed) };
      s.g.now += 10 * MINUTE;
      expect(code(post(s, order()))).toBe('PRICE_CHANGED');
    },
  };
  for (const [name, change] of Object.entries(later)) {
    test(`saved, then ${name}: the same message gives ok with the same order`, () => {
      const s = readyScript();
      const r = order();
      const first = post(s, r);
      expect(first.ok).toBe(true);
      change(s);
      expect(post(s, r).data).toEqual(first.data);
    });
  }
  test('a copy that is saved while this one waits for the price list: no refusal, the saved order', () => {
    // The first try is slow, the phone sends the message again, and then prices change under the second.
    for (const refusal of ['price', 'full day']) {
      const s = readyScript();
      post(s, order((p) => (p.customer.phone = OTHER_PHONE)));
      s.g.now += 10 * MINUTE; // the list is there, and due for a new fetch
      const r = order();
      let first;
      const fetch = s.ctx.UrlFetchApp.fetch;
      const { feed } = load('pricing-feed');
      feed.products[0].price = 999;
      s.ctx.UrlFetchApp.fetch = (...a) => {
        s.ctx.UrlFetchApp.fetch = fetch;
        first = post(s, r); // saved at the old price, in between
        s.g.site = { code: 200, text: JSON.stringify(feed) };
        if (refusal === 'full day') seedOrders(s, 300);
        return fetch(...a);
      };
      const second = post(s, r);
      expect(first.ok).toBe(true);
      expect(second.data).toEqual(first.data);
      expect(s.rows('Orders').filter((o) => o.key === r.key)).toHaveLength(1);
    }
  });
});

describe('R-12: the lock', () => {
  test('refused once: no row and "try again", then exactly one row', () => {
    const s = readyScript();
    const r = order();
    s.g.refuseLock = 1;
    expect(post(s, r)).toEqual(AGAIN);
    expect([s.rows('Orders'), s.rows('OrderItems'), s.rows('Customers')]).toEqual([[], [], []]);
    expect(code(post(s, r))).toBe('OK');
    expect(code(post(s, r))).toBe('OK');
    expect(s.rows('Orders')).toHaveLength(1);
  });
  test('the key is read again inside the lock', () => {
    const s = readyScript();
    const r = order();
    let first;
    const real = s.ctx.LockService.getScriptLock;
    s.ctx.LockService.getScriptLock = () => {
      s.ctx.LockService.getScriptLock = real;
      first = post(s, r); // the other copy gets the lock first
      return real();
    };
    expect(post(s, r).data).toEqual(first.data);
    expect(s.rows('Orders')).toHaveLength(1);
  });
  test('items, order, flush, then the lock is free again; no fetch or mail inside it', () => {
    const s = readyScript();
    post(s, order());
    const inside = s.g.ops.slice(s.g.ops.indexOf('lock'), s.g.ops.indexOf('unlock')).filter((o) => !o.startsWith('read'));
    expect(inside).toEqual(['lock', 'flush', 'write OrderItems', 'write Orders', 'flush', 'write Customers', 'flush']);
    expect(s.g.locked).toBe(false);
  });
  test('a repeat, a refusal and a closed shop never take the lock', () => {
    const s = readyScript();
    const r = order();
    post(s, r);
    s.g.ops.length = 0;
    post(s, r);
    post(s, { ...r, payload: { ...r.payload, note: 'x' } });
    post(s, order((p) => (p.clientTotals.total = 1)));
    post(s, order((p) => (p.customer.pincode = '1')));
    s.g.props.ORDERS_OPEN = 'false';
    post(s, order());
    expect(s.g.ops).not.toContain('lock');
  });
  test('a stop between the items and the order row leaves no order; the same message then makes a whole one', () => {
    const s = readyScript();
    const r = order();
    s.g.fail.write = (tab) => { if (tab === 'Orders') throw new Error('stopped'); };
    expect(post(s, r)).toEqual(AGAIN);
    expect(s.g.locked).toBe(false);
    expect(s.rows('Orders')).toEqual([]);
    const [left] = s.rows('OrderItems');
    s.g.fail = {};
    const reply = post(s, r);
    expect(reply.ok).toBe(true);
    expect(reply.data.ref).not.toBe(left.ref);
    expect(s.rows('OrderItems').filter((i) => i.ref === reply.data.ref)).toHaveLength(1);
  });
  test('a new reference is not one of Orders, nor one that only OrderItems has', () => {
    const s = readyScript();
    s.seed('Orders', { ref: 'TK-260101-AAAA', key: 'x' });
    s.seed('OrderItems', { ref: 'TK-260101-BBBB', slug: 'left-behind' });
    const letters = ['AAAA', 'BBBB', 'CCCC'];
    s.ctx.randomLetters_ = () => letters.shift();
    expect(post(s, order()).data.ref).toBe('TK-260101-CCCC');
  });
  test('a fault after the order is saved: still ok, and the Log says so', () => {
    const s = readyScript();
    s.g.fail.write = (tab) => { if (tab === 'Customers') throw new Error('stopped'); };
    expect(code(post(s, order()))).toBe('OK');
    expect(s.rows('Orders')).toHaveLength(1);
    expect(s.rows('Log')[0]).toMatchObject({ code: 'OK', error: 'AFTER_SAVE' });
  });
});

describe('a key on more than one row: the owner copied a row (B4)', () => {
  /** Saves one order, then puts changed copies of its row on top, and forgets the cache. */
  const withCopies = (...changes) => {
    const s = readyScript();
    const r = order();
    const first = post(s, r);
    const head = s.sheet('Orders').rows[0];
    for (const change of changes) {
      const copy = [...s.sheet('Orders').rows.at(-1)];
      for (const [column, value] of Object.entries(change)) copy[head.indexOf(column)] = value;
      s.sheet('Orders').rows.splice(1, 0, copy);
    }
    return { s, r, first };
  };
  for (const change of [{ name: 'Other Name' }, { phone: `+91${OTHER_PHONE}` }, { address: '2 Other Street, Other Area' }, { total: 1 }, { payloadHash: 'x' }]) {
    test(`the copy differs in ${Object.keys(change)}: the first order, with and without the cache`, () => {
      const { s, r, first } = withCopies({ ref: 'TK-260101-ZZZZ', ...change });
      expect(post(s, r).data).toEqual(first.data);
      s.clearCache();
      expect(post(s, r).data).toEqual(first.data);
      expect(s.rows('Orders')).toHaveLength(2);
    });
  }
  test('only the reference differs, or no row matches: the reply for other details, no reference', () => {
    const { s, r } = withCopies({ ref: 'TK-260101-ZZZZ' });
    s.clearCache();
    for (const change of [() => {}, () => { for (const i of [0, 1]) s.setCell('Orders', i, 'name', `Other ${i}`); }]) {
      change();
      const reply = post(s, r);
      expect(reply.error).toMatchObject({ code: 'INVALID_FIELD', field: 'key' });
      expect(JSON.stringify(reply)).not.toContain('TK-');
    }
    expect(s.rows('Orders')).toHaveLength(2);
  });
  test('one row, and the owner corrected its address: still that order', () => {
    const { s, r, first } = withCopies();
    s.setCell('Orders', 0, 'address', '1 Corrected Street');
    s.clearCache();
    expect(post(s, r).data).toEqual(first.data);
  });
  test('the owner sorts between finding the key and reading its row: try again, not a wrong answer', () => {
    const { s, r } = withCopies({ ref: 'TK-260101-ZZZZ', key: 'k'.repeat(22), name: 'Other Name' });
    s.clearCache();
    let n = 0;
    const real = s.ctx.readRowAt_;
    s.ctx.readRowAt_ = (...a) => {
      if (n++ === 0) s.sheet('Orders').rows.splice(1, 2, ...s.sheet('Orders').rows.slice(1).reverse());
      s.ctx.SpreadsheetApp.flush(); // this read sees the sorted tab
      return real(...a);
    };
    expect(post(s, r)).toEqual(AGAIN);
    expect(code(post(s, r))).toBe('OK');
  });
});

describe('one time for the whole order (B7)', () => {
  const LATE = Date.parse('2026-01-01T18:29:59.900Z');
  test('midnight in India passes while it is saved: reference, createdAt and price are of one day', () => {
    const s = readyScript();
    s.g.now = LATE;
    s.g.fail.lock = () => (s.g.now = LATE + 200);
    const reply = post(s, order());
    expect(reply.data.ref).toMatch(/^TK-260101-/);
    expect(s.rows('Orders')[0].createdAt.getTime()).toBe(LATE);
  });
  test('the last order of a full day is saved after midnight: the new day is not closed', () => {
    const s = readyScript();
    seedOrders(s, 299);
    s.g.now = LATE;
    s.g.fail.lock = () => (s.g.now = LATE + 200);
    expect(code(post(s, order()))).toBe('OK');
    expect(code(post(s, order()))).toBe('OK');
  });
});

describe('R-14, R-15: many orders are marked, not refused', () => {
  test('the fourth order of one phone in an hour is marked; another phone and the next hour are not', () => {
    const s = readyScript();
    for (let i = 0; i < 5; i++) expect(code(post(s, order()))).toBe('OK');
    post(s, order((p) => (p.customer.phone = OTHER_PHONE)));
    s.g.now += HOUR;
    post(s, order());
    expect(s.rows('Orders').map((r) => r.check)).toEqual(['', '', '', 'phone', 'phone', '', '']);
  });
  test('200 orders from 200 phones: 30 unmarked, all saved, no email; "phone" wins when both fit', () => {
    const s = readyScript();
    for (let i = 1; i <= 200; i++) expect(code(post(s, order((p) => (p.customer.phone = phone(i)))))).toBe('OK');
    const marks = s.rows('Orders').map((r) => r.check);
    expect(marks.filter((m) => m === '')).toHaveLength(contract.limits['order.all'].count);
    expect(marks.slice(30).every((m) => m === 'many')).toBe(true);
    for (let i = 0; i < 3; i++) post(s, order((p) => (p.customer.phone = phone(1))));
    expect(s.rows('Orders').at(-1).check).toBe('phone');
    expect(s.g.mail).toEqual([]);
  });
  test('order.day: the 300th order of the day is saved, the next refused without lock or price list, and tomorrow is open', () => {
    const s = readyScript();
    seedOrders(s, 299);
    seedOrders(s, 5, { createdAt: new Date(NOON - 24 * HOUR) }); // yesterday
    seedOrders(s, 5, { channel: 'instagram' }); // written down by the owner
    expect(code(post(s, order()))).toBe('OK');
    s.g.ops.length = 0;
    const fetches = s.g.fetches.length;
    expect(post(s, order())).toEqual(LIMITED);
    expect(s.g.ops).not.toContain('lock');
    s.clearCache(); // the reminder is gone: the rows still count
    expect(post(s, order())).toEqual(LIMITED);
    expect(s.g.fetches.length).toBeLessThanOrEqual(fetches + 1);
    s.g.now = Date.parse('2026-01-01T18:29:59Z');
    expect(post(s, order())).toEqual(LIMITED);
    s.g.now = Date.parse('2026-01-01T18:30:00Z'); // midnight in India
    expect(code(post(s, order()))).toBe('OK');
  });
  test('R-15: every other counter is used up, and a normal order is saved without a mark', () => {
    const s = readyScript();
    for (const [name, { count }] of Object.entries(contract.limits)) if (!name.startsWith('order.')) for (const who of ['', 'site.export', PHONE]) s.ctx.take_(name, who, count);
    expect(code(post(s, order()))).toBe('OK');
    expect(s.rows('Orders')[0].check).toBe('');
  });
});

describe('the setup list: a property missing or wrong', () => {
  const withProp = (name, value) => {
    const props = { ...SETUP, [name]: value };
    if (value === undefined) delete props[name];
    const s = readyScript();
    s.g.props = props;
    return s;
  };
  test('R-16: ORDERS_OPEN is anything but true: closed, 0 rows, 0 emails, no fetch', () => {
    for (const value of [undefined, '', 'TRUE', 'yes', '1', 'true ', 'false']) {
      const s = withProp('ORDERS_OPEN', value);
      expect(post(s, order())).toEqual(NEVER);
      expect(s.rows('Orders')).toEqual([]);
      expect(s.g.mail.length + s.g.fetches.length).toBe(0);
      expect(s.ctx.handlerOf_('campaign.remaining')).toBeTruthy(); // the rest still works
    }
  });
  test('PAY_TOKEN_SECRET missing or short: no order', () => {
    for (const value of [undefined, '', 'x'.repeat(31)]) {
      const s = withProp('PAY_TOKEN_SECRET', value);
      expect(post(s, order())).toEqual(NEVER);
      expect(s.rows('Orders')).toEqual([]);
    }
  });
  test('ENV, TEST_SHEET_ID, OWNER_EMAIL, DRIVE_FOLDER_ID and BUILD_TOKEN missing: orders still work', () => {
    const s = readyScript();
    const { SITE_URL, ORDERS_OPEN, PAY_TOKEN_SECRET } = SETUP;
    s.g.props = { SITE_URL, ORDERS_OPEN, PAY_TOKEN_SECRET };
    expect(code(post(s, order()))).toBe('OK');
  });
  test('no tabs, or v1 tabs: refused, and nothing is written', () => {
    const s = createScript();
    expect(post(s, order())).toEqual(NEVER);
    s.seed('Orders', { Timestamp: 'x', 'Order Ref': 'TK-0101-AAAA' });
    expect(post(s, order())).toEqual(NEVER);
    expect(s.g.ops.filter((o) => o.startsWith('write'))).toEqual([]);
    const half = readyScript();
    half.g.sheets.splice(half.g.sheets.indexOf(half.sheet('OrderItems')), 1);
    expect(post(half, order())).toEqual(NEVER);
    expect(half.rows('Orders')).toEqual([]);
  });
});

test('R-59: an order of version 1 between two orders of today changes neither of them', () => {
  const s = readyScript();
  expect(code(post(s, order()))).toBe('OK');
  const old = load('legacy').cases[0];
  expect(s.post(old.request)).toEqual(old.reply);
  expect(s.rows('Log').at(-1)).toMatchObject({ action: 'legacy', code: 'SERVER' });
  expect(code(post(s, order()))).toBe('OK');
  expect(s.rows('Orders')).toHaveLength(2);
  expect(s.sheet('Orders v1')).toBeUndefined();
});

test('R-27: a customer is nowhere but in the order: not in the Log, the console or a reply', () => {
  const s = readyScript();
  const secret = ['Zebra Testname', PHONE, '77 Zebra Street', 'zebra-note'];
  const make = (change) => order((p) => {
    Object.assign(p.customer, { name: secret[0], address: secret[2] });
    p.note = secret[3];
    change?.(p);
  });
  const replies = [make(), make((p) => (p.customer.pincode = secret[2])), make((p) => (p.clientTotals.total = 1)), make((p) => (p.items[0].personalisation = { 'zebra-note': 'x' }))].map((r) => post(s, r));
  s.g.fail.write = () => { throw new Error(secret.join(' ')); };
  replies.push(post(s, make()));
  s.g.fail = {};
  const seen = JSON.stringify([replies, s.rows('Log'), s.g.console, [...s.g.cache]]);
  for (const text of secret) expect(seen).not.toContain(text);
});

test('the files work in any order of loading', () => {
  const s = readyScript({ files: gsFiles().reverse(), props: { ...SETUP, OWNER_EMAIL: 'owner (fake)' } });
  expect(code(post(s, order()))).toBe('OK');
  expect(s.g.mail).toHaveLength(1); // without Emails.gs the order is saved all the same, and nothing else tells
});
