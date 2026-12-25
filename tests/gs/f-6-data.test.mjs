// tk-test-data on F-6: does each order land in the Sheet as it was sent, and can the owner work in that Sheet
// for months? The expected cells are written out by hand from LLD-05 section 4a and LLD-06 sections 3 to 5.
// `test.fails` with a D number is a known fault, see work/F-6/tests/data.md. Made-up people only.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { EMAIL, load, OTHER_PHONE, PHONE } from '../contracts/load.mjs';
import { createScript, gsFiles, gsSource, HOUR, MINUTE, NOON, readyScript, SETUP } from './harness.mjs';
import { putPublish } from './publish-kit.mjs';

const DAY = 24 * HOUR;
const FEED = load('pricing-feed').feed;
const feedWith = (change) => {
  const feed = structuredClone(FEED);
  change(feed);
  return JSON.stringify(feed);
};

let serial = 0;
const newKey = () => `FAKE-data-key-${String(++serial).padStart(8, '0')}`;
const CUSTOMER = { name: 'Sample Customer', phone: PHONE, address: '1 Sample Street, Sample Area', pincode: '411038' };
const sums = (itemsSubtotal, discount, delivery, wrapFee, total) => ({ itemsSubtotal, discount, delivery, wrapFee, total });
const message = (payload) => ({ v: 1, action: 'order.create', key: newKey(), buildId: 'sample-build-1', hp: '', payload });
/** One red rakhi: 200 less 10% is 180, and 89 for delivery. */
const small = (customer = {}, more = {}) =>
  message({ items: [{ slug: 'sample-rakhi-red', qty: 1 }], customer: { ...CUSTOMER, ...customer }, clientTotals: sums(180, 0, 89, 0, 269), ...more });
const RED = { slug: 'sample-rakhi-red', name: 'Sample Rakhi Red', type: 'rakhis', occasion: 'raksha-bandhan', qty: 1, pieces: 1, units: 1, unitPrice: 180, lineTotal: 180, personalisation: '' };

const send = (s, m) => {
  const reply = s.post(m);
  expect(reply.ok, JSON.stringify(reply)).toBe(true);
  return reply.data;
};
const isDate = (v) => Object.prototype.toString.call(v) === '[object Date]';
/** A row with its times as { at }, so that a time cell and a text that looks like one are not the same. */
const plain = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, isDate(v) ? { at: v.getTime() } : v]));
const rowsOf = (s, tab) => s.rows(tab).map(plain);
const sorted = (v) =>
  Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v;
const hashOf = (payload) => createHash('sha256').update(JSON.stringify(sorted(payload)), 'utf8').digest('base64url');
const add = (rows, column) => rows.reduce((n, r) => n + r[column], 0);

/** All 36 cells of a new order from the site, by hand. */
const orderCells = (m, ref, over) => ({
  ref, key: m.key, payloadHash: expect.any(String), createdAt: { at: NOON }, channel: 'website', source: '', campaign: '',
  name: CUSTOMER.name, phone: `+91${PHONE}`, address: CUSTOMER.address, pincode: CUSTOMER.pincode, city: '', state: '', note: '',
  giftMessage: '', giftWrap: false, itemsSubtotal: 180, offerLabel: '', discount: 0, delivery: 89, wrapFee: 0, total: 269,
  status: 'Placed', statusAt: { at: NOON }, claimedAt: '', paidAt: '', paymentRef: '', shippedAt: '', deliveredAt: '', quoteValidUntil: '',
  courier: '', consignment: '', receiptUrl: '', labelUrl: '', ownerNotes: '', check: '', ...over,
});

/* ------------------------------ 1. Field by field ------------------------------ */

describe('1. every cell of an order', () => {
  /** Sends one order to an empty book and compares the four tabs, cell by cell. */
  const check = (m, orderOver, items, { feed } = {}) => {
    const s = readyScript();
    if (feed) s.g.site.text = feed;
    const { ref, total, status } = send(s, m);
    expect(ref).toMatch(/^TK-260101-[A-HJ-NP-Z2-9]{4}$/);
    const [row, ...others] = rowsOf(s, 'Orders');
    expect(others).toEqual([]);
    expect(row).toEqual(orderCells(m, ref, orderOver));
    expect([total, status]).toEqual([row.total, 'Placed']);
    expect(rowsOf(s, 'OrderItems')).toEqual(items.map((i) => ({ ref, ...i })));
    expect(rowsOf(s, 'Customers')).toEqual([
      { phone: row.phone, name: row.name, firstOrderAt: { at: NOON }, paidOrders: 0, netRevenue: 0, lastOrderAt: '', channelFirst: 'website' },
    ]);
    expect(rowsOf(s, 'Log')).toEqual([{ time: { at: NOON }, action: 'order.create', code: 'OK', ms: 0, buildId: 'sample-build-1', error: '' }]);
    // The sums the owner can check by eye.
    expect(add(items, 'lineTotal')).toBe(row.itemsSubtotal);
    expect(row.itemsSubtotal - row.discount + row.delivery + row.wrapFee).toBe(row.total);
    return { s, row };
  };

  test('the smallest order: every field left out is an empty cell', () => {
    const m = small();
    const { row } = check(m, {}, [RED]);
    expect(row.payloadHash).toBe(hashOf(m.payload));
  });

  test('the shortest value of every field', () => {
    const customer = { name: 'Om', address: '1 A St, BC', pincode: '100000', city: 'X', state: 'Y' };
    expect(customer.address).toHaveLength(10);
    const m = small(customer, { note: 'k', giftMessage: '\u2764', giftWrap: true, source: { utmSource: 'a', referrerHost: 'b', landingPath: '/' }, clientTotals: sums(180, 0, 89, 30, 299) });
    check(m, { ...customer, note: 'k', giftMessage: '\u2764', giftWrap: true, wrapFee: 30, total: 299, source: 'utmSource=a; referrerHost=b; landingPath=/' }, [RED]);
  });

  test('the longest value of every field, with the choices of a keychain, wrap and the automatic offer', () => {
    const customer = {
      name: 'Aa'.repeat(25), address: `${'Flat 9, '.repeat(18)}\n${'x'.repeat(155)}`, pincode: '999999', city: 'C'.repeat(60), state: 'S'.repeat(60),
    };
    expect([customer.name.length, customer.address.length]).toEqual([50, 300]);
    const source = { utmSource: 's'.repeat(60), utmMedium: 'm'.repeat(60), utmCampaign: 'c'.repeat(60), utmContent: 'd'.repeat(60), referrerHost: 'h'.repeat(100), landingPath: `/${'p'.repeat(199)}` };
    const m = small(customer, {
      items: [{ slug: 'sample-keychain', qty: 3, personalisation: { initials: 'ABC', colour: 'Sample colour 2' } }],
      note: `n\n${'n'.repeat(498)}`, giftMessage: 'g'.repeat(500), giftWrap: true, source,
      clientTotals: sums(750, 150, 0, 30, 630), // 3 x 250; 20% off; 600 is over 599, so free delivery
    });
    check(m, {
      ...customer, note: m.payload.note, giftMessage: m.payload.giftMessage, giftWrap: true, itemsSubtotal: 750, discount: 150, delivery: 0, wrapFee: 30, total: 630,
      offerLabel: '20% off full-price pieces, on orders of \u20b9500 or more',
      source: `utmSource=${source.utmSource}; utmMedium=${source.utmMedium}; utmCampaign=${source.utmCampaign}; utmContent=${source.utmContent}; referrerHost=${source.referrerHost}; landingPath=${source.landingPath}`,
    }, [{ slug: 'sample-keychain', name: 'Sample Keychain', type: 'rakhis', occasion: 'any', qty: 3, pieces: 1, units: 3, unitPrice: 250, lineTotal: 750, personalisation: 'Initials: ABC; Thread colour: Sample colour 2' }]);
  });

  test('a mixed bag: two lines of one piece with other choices, a combo, and the offer only on full prices', () => {
    const chain = (initials, colour) => ({ slug: 'sample-keychain', qty: 1, personalisation: { colour, initials } });
    const m = small({}, {
      items: [{ slug: 'sample-rakhi-red', qty: 2 }, chain('A', 'Sample colour 1'), { slug: 'sample-combo', qty: 1 }, chain('B', 'Sample colour 2')],
      clientTotals: sums(1659, 259, 0, 0, 1400), // 360 + 250 + 799 + 250; 80% of 1299 is 1039.2, so 1040 is left of it
    });
    const keychain = { slug: 'sample-keychain', name: 'Sample Keychain', type: 'rakhis', occasion: 'any', qty: 1, pieces: 1, units: 1, unitPrice: 250, lineTotal: 250 };
    check(m, { itemsSubtotal: 1659, discount: 259, delivery: 0, total: 1400, offerLabel: '20% off full-price pieces, on orders of \u20b9500 or more' }, [
      { ...RED, qty: 2, units: 2, lineTotal: 360 },
      { ...keychain, personalisation: 'Initials: A; Thread colour: Sample colour 1' },
      { slug: 'sample-combo', name: 'Sample Combo', type: 'gifts-combos', occasion: 'any', qty: 1, pieces: 2, units: 2, unitPrice: 799, lineTotal: 799, personalisation: '' },
      { ...keychain, personalisation: 'Initials: B; Thread colour: Sample colour 2' },
    ]);
  });

  test('25 pieces, the most without a quote: no discount on pieces that are reduced already', () => {
    check(small({}, { items: [{ slug: 'sample-rakhi-red', qty: 25 }], clientTotals: sums(4500, 0, 0, 0, 4500) }),
      { itemsSubtotal: 4500, delivery: 0, total: 4500 }, [{ ...RED, qty: 25, units: 25, lineTotal: 4500 }]);
  });

  test('an offer code typed in small letters is on the row in capitals', () => {
    check(small({}, { items: [{ slug: 'sample-rakhi-red', qty: 2 }], offerCode: 'sampleship', clientTotals: sums(360, 0, 0, 0, 360) }),
      { itemsSubtotal: 360, delivery: 0, total: 360, offerLabel: 'SAMPLESHIP' }, [{ ...RED, qty: 2, units: 2, lineTotal: 360 }]);
  });

  test('five choices of 60 signs, 50 lines and 1,000 of one piece, when the price list allows them', () => {
    const fields = [1, 2, 3, 4, 5].map((i) => ({ id: `line-${i}`, label: `Line ${i}`, type: 'text', maxLength: 60 }));
    const feed = feedWith((f) => {
      f.settings.cart.quoteAboveQty = 2000;
      f.products[0].personalisation = fields;
      f.products[0].tags = ['type:rakhis', 'type:keychains', 'occasion:raksha-bandhan', 'occasion:any'];
      f.products[0].pieces = 6;
    });
    const values = Object.fromEntries(fields.map((f, i) => [f.id, String(i + 1).repeat(60)]));
    const line = { ...RED, type: 'rakhis, keychains', occasion: 'raksha-bandhan, any', pieces: 6, units: 6, personalisation: fields.map((f, i) => `Line ${i + 1}: ${String(i + 1).repeat(60)}`).join('; ') };
    const items = Array.from({ length: 50 }, (_, i) => ({ slug: 'sample-rakhi-red', qty: i ? 1 : 1000, personalisation: values }));
    const cells = items.map(({ qty }) => ({ ...line, qty, units: 6 * qty, lineTotal: 180 * qty }));
    check(small({}, { items, clientTotals: sums(188820, 0, 0, 0, 188820) }), { itemsSubtotal: 188820, delivery: 0, total: 188820 }, cells, { feed });
  });

  test('Marathi and Tamil in every text field, joiners included, letter for letter', () => {
    const customer = { name: '\u0938\u0941\u0928\u0940\u0924\u093e \u0915\u0941\u0932\u0915\u0930\u094d\u200d\u0923\u0940', address: '\u0967\u0968, \u0936\u093f\u0935\u093e\u091c\u0940 \u0928\u0917\u0930,\n\u092a\u0941\u0923\u0947', city: '\u092a\u0941\u0923\u0947', state: '\u092e\u0939\u093e\u0930\u093e\u0937\u094d\u091f\u094d\u0930' };
    const more = { note: '\u0ba8\u0ba9\u0bcd\u0bb1\u0bbf \u2764\ufe0f \u0b85\u0bae\u0bcd\u0bae\u0bbe', giftMessage: '\u0935\u093e\u0922\u0926\u093f\u0935\u0938\u093e\u091a\u094d\u092f\u093e \u0936\u0941\u092d\u0947\u091a\u094d\u091b\u093e!\n\u0b95\u0bb5\u0bbf\u0ba4\u0bbe' };
    const { row } = check(small(customer, more), { ...customer, ...more, note: expect.any(String) }, [RED]);
    // Rule 1 of section 4a takes the invisible sign after the heart (U+FE0F) away or leaves it: never a letter.
    expect(row.note.replace('\ufe0f', '')).toBe(more.note.replace('\ufe0f', ''));
    check(small({ name: '\u0b95\u0bb5\u0bbf\u0ba4\u0bbe \u0bb0\u0bbe\u0b9c\u0ba9\u0bcd' }), { name: '\u0b95\u0bb5\u0bbf\u0ba4\u0bbe \u0bb0\u0bbe\u0b9c\u0ba9\u0bcd' }, [RED]);
  });

  test('time columns get the time form in India time, the status its list, and no other column gets one', () => {
    const s = createScript();
    const book = s.ctx.SpreadsheetApp.getActiveSpreadsheet();
    const insert = book.insertSheet;
    const seen = [];
    book.insertSheet = (name) => {
      const sheet = insert(name);
      const range = sheet.getRange;
      sheet.getRange = (r, c, nr, nc) => {
        const it = range(r, c, nr, nc);
        const { setNumberFormat, setDataValidation } = it;
        it.setNumberFormat = (f) => (seen.push([name, c, r, nr, f]), setNumberFormat(f));
        it.setDataValidation = (v) => (seen.push([name, c, r, nr, 'list']), setDataValidation(v));
        return it;
      };
      return sheet;
    };
    s.ctx.migrateTestSheet();
    const time = 'yyyy-mm-dd hh:mm:ss';
    const of = (tab) => seen.filter((x) => x[0] === tab).map(([, c, r, nr, f]) => [c, r, nr, f]);
    // createdAt, statusAt, claimedAt, paidAt, shippedAt, deliveredAt and status, counted by hand in LLD-06 section 4. Column 27, paymentRef, has none.
    expect(of('Orders')).toEqual([4, 24, 25, 26, 28, 29].map((c) => [c, 2, 999, time]).concat([[23, 2, 999, 'list']]));
    expect(of('OrderItems')).toEqual([]);
    expect(of('Customers')).toEqual([3, 6].map((c) => [c, 2, 999, time]));
    expect(of('Log')).toEqual([[1, 2, 999, time]]);
    expect(s.g.timeZone).toBe('Asia/Kolkata');
  });

  test.fails('D5: a code the customer typed that gave nothing is somewhere on the order', () => {
    const s = readyScript();
    // SAMPLE10 ended on 31 December. The page showed 269 without it, so the order is saved.
    send(s, small({}, { offerCode: 'SAMPLE10' }));
    expect(JSON.stringify([rowsOf(s, 'Orders'), rowsOf(s, 'Log')])).toContain('SAMPLE10');
  });
});

/* ------------------------------ A month of orders ------------------------------ */

/** The four orders of the shop's day, with the total worked out by hand. */
const KINDS = [
  { total: 269, items: 1, make: (c, m) => small(c, m) },
  { total: 339, items: 1, make: (c, m) => small(c, { ...m, items: [{ slug: 'sample-keychain', qty: 1, personalisation: { initials: 'AB', colour: 'Sample colour 1' } }], clientTotals: sums(250, 0, 89, 0, 339) }) },
  { total: 640, items: 1, make: (c, m) => small(c, { ...m, items: [{ slug: 'sample-combo', qty: 1 }], clientTotals: sums(799, 159, 0, 0, 640) }) },
  { total: 1400 + 30, items: 3, make: (c, m) => small(c, { ...m, giftWrap: true, items: [{ slug: 'sample-rakhi-red', qty: 2 }, { slug: 'sample-keychain', qty: 2, personalisation: { initials: 'CD', colour: 'Sample colour 2' } }, { slug: 'sample-combo', qty: 1 }], clientTotals: sums(1659, 259, 0, 30, 1430) }) },
];
const phoneOf = (i) => String(Number(PHONE) + i);
const letters = (i) => String.fromCharCode(65 + (Math.floor(i / 26) % 26)) + String.fromCharCode(97 + (i % 26));
const v1Order = (i, over = {}) => ({
  ref: `TK-0101-${(0xa000 + i).toString(16).toUpperCase()}`, createdAt: new Date(NOON + i * HOUR).toISOString(),
  items: [{ slug: 'sample-keychain', name: 'Sample Keychain', price: 250, qty: 1 }], itemCount: 1, subtotal: 250, coupon: null, shipping: 0, payable: 250,
  customer: { name: `Old ${letters(i)}`, phone: phoneOf(500 + i), address: '1 Sample Street, Sample Area', pincode: '411038' }, ...over,
});
/** The amount in the UPI app is the sum the owner compares with. India day of a time cell. */
const indiaMonth = (cell) => new Date(cell.getTime() + 5.5 * HOUR).toISOString().slice(0, 7);

describe('2. sums the owner makes', () => {
  test('a month: item lines, the five amounts and the sales total, with cancelled, expired and v1 orders in the book', () => {
    const s = readyScript();
    let wanted = 0; // what she should find for January, without cancelled and expired
    let old = 0;
    for (let i = 0; i < 120; i++) {
      s.g.now = NOON + i * 7 * HOUR; // 35 days: 1 January to 4 February
      const kind = KINDS[i % 4];
      const { ref } = send(s, kind.make({ phone: phoneOf(i), name: `Buyer ${letters(i)}` }));
      const day = new Date(s.g.now + 5.5 * HOUR).toISOString().slice(0, 10);
      expect(ref.slice(3, 9)).toBe(day.slice(2).replaceAll('-', '')); // the day in the reference is the day of the cell
      const status = ['Paid', 'Shipped', 'Cancelled', 'Delivered', 'Expired', 'In making', 'Paid'][i % 7];
      s.setCell('Orders', i, 'status', status);
      if (!['Cancelled', 'Expired'].includes(status) && day < '2026-02-01') wanted += kind.total;
      if (i % 6 === 0) { s.post(v1Order(i)); old += 250; }
    }
    const orders = s.rows('Orders');
    const items = s.rows('OrderItems');
    expect(orders).toHaveLength(120);
    for (const o of orders) {
      expect(add(items.filter((x) => x.ref === o.ref), 'lineTotal')).toBe(o.itemsSubtotal);
      expect(o.itemsSubtotal - o.discount + o.delivery + o.wrapFee).toBe(o.total);
      for (const c of ['itemsSubtotal', 'discount', 'delivery', 'wrapFee', 'total']) expect(Number.isInteger(o[c])).toBe(true);
    }
    const january = orders.filter((o) => indiaMonth(o.createdAt) === '2026-01' && !['Cancelled', 'Expired'].includes(o.status));
    expect(add(january, 'total')).toBe(wanted);
    // v1 orders are in a tab of their own, so they are never in that sum, and their own sum is right.
    expect(add(s.rows('Orders v1'), 'To Pay (client)')).toBe(old);
    expect(new Set(orders.map((o) => o.channel))).toEqual(new Set(['website']));
  });

  test('the last second of January and the first of February in India', () => {
    const s = readyScript();
    s.g.now = Date.parse('2026-01-31T18:29:59.999Z');
    const a = send(s, small());
    s.g.now = Date.parse('2026-01-31T18:30:00.000Z');
    const b = send(s, small());
    expect([a.ref.slice(0, 9), b.ref.slice(0, 9)]).toEqual(['TK-260131', 'TK-260201']);
    expect(s.rows('Orders').map((o) => indiaMonth(o.createdAt))).toEqual(['2026-01', '2026-02']);
  });
});

/* ------------------------------ 3. Customers ------------------------------ */

describe('3. the Customers tab', () => {
  test('same phone, other name and address: one customer as at first, three whole orders', () => {
    const s = readyScript();
    const people = [{}, { name: 'Sample Sister', address: '22 Other Road, Other Area', pincode: '560001', city: 'Other City' }, { name: 'sample customer' }];
    people.forEach((p, i) => { s.g.now = NOON + i * HOUR; send(s, small(p)); });
    expect(rowsOf(s, 'Customers')).toEqual([
      { phone: `+91${PHONE}`, name: 'Sample Customer', firstOrderAt: { at: NOON }, paidOrders: 0, netRevenue: 0, lastOrderAt: '', channelFirst: 'website' },
    ]);
    expect(s.rows('Orders').map((o) => [o.name, o.address, o.pincode, o.check])).toEqual(people.map((p) => [p.name ?? CUSTOMER.name, p.address ?? CUSTOMER.address, p.pincode ?? CUSTOMER.pincode, '']));
  });

  test('a phone the owner typed in her own way is the same customer; another phone is another one', () => {
    for (const typed of [`+91 ${PHONE.slice(0, 5)} ${PHONE.slice(5)}`, `0${PHONE}`, Number(PHONE), Number(`91${PHONE}`), `${PHONE.slice(0, 5)}-${PHONE.slice(5)}`]) {
      const s = readyScript();
      s.seed('Customers', { phone: typed, name: 'Typed by hand', paidOrders: 4, netRevenue: 2000, channelFirst: 'whatsapp' });
      const before = rowsOf(s, 'Customers');
      send(s, small());
      expect(rowsOf(s, 'Customers')).toEqual(before);
      send(s, small({ phone: OTHER_PHONE }));
      expect(s.rows('Customers')).toHaveLength(2);
    }
  });

  test('the tab sorted, with an empty row in it and a customer deleted: nobody is there twice', () => {
    const s = readyScript();
    for (let i = 0; i < 6; i++) send(s, small({ phone: phoneOf(i), name: `Buyer ${letters(i)}` }));
    const rows = s.sheet('Customers').rows;
    rows.splice(1, 6, ...rows.slice(1).reverse());
    rows.splice(3, 0, []);
    rows.splice(1, 1); // the sixth customer goes
    for (let i = 0; i < 6; i++) send(s, small({ phone: phoneOf(i), name: 'Someone Else' }));
    const phones = s.rows('Customers').map((c) => c.phone).filter(Boolean);
    expect([...phones].sort()).toEqual([0, 1, 2, 3, 4, 5].map((i) => `+91${phoneOf(i)}`));
  });
});

/* ------------------------------ 4. A month of work in the book ------------------------------ */

describe('4. a month of the owner in the book', () => {
  test('300 orders and an owner who edits, sorts, types, copies, deletes and inserts: every order whole, once, with its own reference', () => {
    const s = readyScript();
    const book = new Map(); // key -> what must be in the row
    const issued = new Set();
    const sheet = (name) => s.sheet(name);
    const col = (tab, name) => sheet(tab).rows[0].indexOf(name);
    let n = 0;
    const cells = (r) => Object.fromEntries(sheet('Orders').rows[0].slice(0, 36).map((h, i) => [h, r[i] ?? '']));

    const place = () => {
      const kind = KINDS[n % 4];
      const customer = { phone: phoneOf(n % 90), name: `Buyer ${letters(n)}`, address: `${n} Sample Street,\nSample Area` };
      const m = kind.make(customer, { note: n % 3 ? `=${n}+1` : undefined });
      n++;
      const { ref, total } = send(s, m);
      expect(total).toBe(kind.total);
      expect(issued.has(ref), 'a new reference').toBe(false);
      issued.add(ref);
      const last = plain(cells(sheet('Orders').rows.findLast((r) => r.some((v) => v !== '' && v !== undefined)))); // a new order is always the last row that is not empty
      expect(last).toEqual(orderCells(m, ref, {
        ...m.payload.clientTotals, name: customer.name, phone: `+91${customer.phone}`, address: customer.address, note: m.payload.note ?? '', createdAt: { at: s.g.now }, statusAt: { at: s.g.now },
        giftWrap: m.payload.giftWrap === true, offerLabel: expect.any(String), check: expect.stringMatching(/^(phone|many)?$/),
      }));
      expect(sheet('OrderItems').rows.filter((r) => r[0] === ref)).toHaveLength(kind.items);
      book.set(m.key, { m, row: last, status: 'Placed' });
    };
    /** Every order that she did not delete is there once, as it was saved but for her own edits. */
    const checkAll = (what) => {
      const byKey = Map.groupBy(sheet('Orders').rows.slice(1).filter((r) => r[1]), (r) => r[1]);
      expect(byKey.size, what).toBe(book.size);
      for (const [key, { row, status }] of book) {
        expect(byKey.get(key), what).toHaveLength(1);
        const now = plain(cells(byKey.get(key)[0]));
        expect({ ...now, ownerNotes: '' }, what).toEqual({ ...row, status, ownerNotes: '' });
      }
    };
    const repeat = (what, count = 3) => {
      const all = [...book.values()];
      for (let i = 0; i < count; i++) {
        const { m, row, status } = all[(n * 31 + i * 17) % all.length];
        const before = sheet('Orders').rows.length;
        expect(s.post(m), what).toMatchObject({ ok: true, data: { ref: row.ref, total: row.total, status } });
        expect(sheet('Orders').rows, what).toHaveLength(before);
      }
    };
    const rowOf = (key) => sheet('Orders').rows.findIndex((r) => r[1] === key);
    const pick = () => [...book.keys()][(n * 13) % book.size];
    const setStatus = (key, status) => { sheet('Orders').rows[rowOf(key)][col('Orders', 'status')] = status; };
    const sortBy = (tab, c, down) => {
      const [head, ...rest] = sheet(tab).rows;
      const text = (r) => (isDate(r[c]) ? r[c].toISOString() : String(r[c] ?? ''));
      rest.sort((a, b) => (text(a) === '') - (text(b) === '') || (down ? -1 : 1) * (text(a) < text(b) ? -1 : text(a) > text(b) ? 1 : 0));
      sheet(tab).rows = [head, ...rest];
    };

    const day = [
      ['types the next status by hand', () => { for (const st of ['Payment claimed', 'Paid', 'In making', 'Shipped', 'Delivered', 'Cancelled', 'Expired']) { const k = pick(); setStatus(k, st); book.get(k).status = st; n++; } }],
      ['writes notes of her own', () => { for (let i = 1; i < sheet('Orders').rows.length; i += 5) sheet('Orders').rows[i][34] = 'call after 6, see 1/2'; }],
      ['adds two columns of her own', () => { sheet('Orders').maxCols = Math.max(40, sheet('Orders').maxCols); sheet('Orders').rows.forEach((r, i) => { while (r.length < 36) r.push(''); r[36] = i ? '' : 'my colour'; r[37] = i ? i : 'my number'; }); }],
      ['types a WhatsApp order as a row', () => sheet('Orders').rows.push([`OWN-${n}`, '', '', s.date(s.g.now), 'whatsapp', '', '', 'Typed Customer', Number(PHONE), 'typed', 411038, '', '', '', '', false, 500, '', 0, 0, 0, 500, 'Paid'])],
      ['types that row at the top', () => sheet('Orders').rows.splice(1, 0, [`OWN-TOP-${n}`, '', '', s.date(s.g.now), 'instagram'])],
      ['copies a row and empties the key, as the README says', () => { const from = sheet('Orders').rows[rowOf(pick())]; const copy = [...from]; copy[0] = `OWN-COPY-${n}`; copy[1] = ''; copy[4] = 'whatsapp'; sheet('Orders').rows.push(copy); }],
      ['deletes an order', () => { const k = pick(); sheet('Orders').rows.splice(rowOf(k), 1); book.delete(k); }],
      ['deletes the rows of an order in OrderItems', () => sheet('OrderItems').rows.splice(1, 2)],
      ['inserts empty rows', () => { sheet('Orders').rows.splice(2, 0, [], []); sheet('OrderItems').rows.splice(3, 0, []); sheet('Orders').maxRows += 2; }],
      ['writes a sum below the last order', () => sheet('Orders').rows.push(Object.assign(Array(22).fill(''), { 20: 'Total', 21: 99999 }))],
      ['makes the tab as short as the orders', () => { sheet('Orders').maxRows = sheet('Orders').rows.length; }],
    ];
    for (let c = 0; c < 36; c++) day.push([`sorts Orders by column ${c + 1}`, () => sortBy('Orders', c, c % 2)]);
    for (let c = 0; c < 11; c++) day.push([`sorts OrderItems by column ${c + 1}`, () => sortBy('OrderItems', c, c % 2)]);
    for (let c = 0; c < 7; c++) day.push([`sorts Customers by column ${c + 1}`, () => sortBy('Customers', c, c % 2)]);
    // Colours, filters and hidden rows change no value and no place: getValues and appendRow do not see them.

    for (let i = 0; i < 20; i++) place();
    let step = 0;
    while (issued.size < 300 || step < day.length) {
      const [what, work] = day[(step * 7) % day.length]; // 7 and 65 share no factor: every step comes, mixed
      s.g.now += 3 * HOUR;
      work();
      // A row she types or inserts makes the tab longer, as at Google.
      for (const t of s.g.sheets) t.maxRows = Math.max(t.maxRows, t.rows.length);
      if (step % 3 === 0) s.clearCache();
      repeat(what);
      place();
      place();
      place();
      checkAll(what);
      step++;
    }
    expect(day.length % 7).not.toBe(0);
    checkAll('the end');
    expect(book.size).toBeGreaterThan(200);
    expect(issued.size).toBeGreaterThanOrEqual(300);
    // Nobody is twice in Customers, and every phone that ordered is there.
    const phones = s.rows('Customers').map((c) => c.phone).filter(Boolean);
    expect(new Set(phones).size).toBe(phones.length);
    expect(s.rows('Log').filter((l) => l.error)).toEqual([]);
  }, 60_000);

  test('a status with a wrong spelling: no wrong answer and no second order, and it works again when it is put right', () => {
    const s = readyScript();
    const m = small();
    const { ref } = send(s, m);
    for (const typed of ['shiped', 'paid', 'Paid ', '', 'SHIPPED']) {
      s.setCell('Orders', 0, 'status', typed);
      expect(s.post(m).error).toMatchObject({ code: 'SERVER', retryable: false });
      expect(s.rows('Log').at(-1).error).toBe('BAD_ROW');
      send(s, small({ phone: OTHER_PHONE }));
    }
    s.setCell('Orders', 0, 'status', 'Paid');
    expect(send(s, m)).toMatchObject({ ref, status: 'Paid' });
    expect(s.rows('Orders')).toHaveLength(6);
  });

  test('the owner puts name, phone and address right: a repeat is still that order', () => {
    const s = readyScript();
    const m = small();
    const { ref } = send(s, m);
    for (const [c, v] of [['name', 'Right Name'], ['phone', `+91${OTHER_PHONE}`], ['address', 'the right address']]) s.setCell('Orders', 0, c, v);
    s.clearCache();
    expect(send(s, m).ref).toBe(ref);
    expect(s.rows('Orders')[0]).toMatchObject({ name: 'Right Name', address: 'the right address' });
  });

  test('a deleted order: its reference is not given again while its items are there; the same message makes a whole new order', () => {
    const s = readyScript();
    const m = small();
    const { ref } = send(s, m);
    s.sheet('Orders').rows.splice(1, 1);
    const four = ref.slice(-4);
    const made = [four, 'ZZZZ'];
    s.ctx.randomLetters_ = () => made.shift();
    expect(send(s, m).ref).toBe(`${ref.slice(0, -4)}ZZZZ`);
    expect(s.rows('OrderItems').map((i) => i.ref.slice(-4))).toEqual([four, 'ZZZZ']);
  });

  // The README says what to do with the key of a copied row, and nothing about its reference.
  test('D3: she copies a row and empties the key, word by word: no reference is there twice', () => {
    const s = readyScript();
    send(s, small());
    const copy = [...s.sheet('Orders').rows[1]];
    copy[1] = '';
    s.sheet('Orders').rows.push(copy);
    const readme = readFileSync(new URL('../../apps-script/README.md', import.meta.url), 'utf8');
    const advice = readme.split('\n').find((l) => l.includes('To write down another order'));
    const refs = s.rows('Orders').map((o) => o.ref);
    expect(new Set(refs).size === refs.length || /`ref`/.test(advice)).toBe(true);
  });

  test.fails('D9: she copies a row above the first one and changes only the total: a repeat gets the total that was saved', () => {
    const s = readyScript();
    const m = small();
    send(s, m);
    const copy = [...s.sheet('Orders').rows[1]];
    copy[21] = 500;
    s.sheet('Orders').rows.splice(1, 0, copy);
    expect(send(s, m).total).toBe(269); // now: 500, as long as the cache points at that row. The site then refuses the reply
  });

  test('D1: she inserts a column, then does what the README says for SETUP: the month is still in Orders', () => {
    const s = readyScript();
    const m = small();
    const { ref } = send(s, m);
    for (const r of s.sheet('Orders').rows) r.splice(5, 0, '');
    expect(s.post(small({ phone: OTHER_PHONE })).error).toMatchObject({ code: 'SERVER', retryable: false });
    expect(s.rows('Log').at(-1).error).toBe('SETUP');
    const readme = readFileSync(new URL('../../apps-script/README.md', import.meta.url), 'utf8');
    expect(readme.split('\n').find((l) => l.startsWith('| `SETUP`'))).toContain('First undo that change');
    for (const r of s.sheet('Orders').rows) r.splice(5, 1); // she does
    s.ctx.migrateTestSheet(); // and choosing the menu item after that does no harm
    expect(send(s, m).ref).toBe(ref);
    expect(s.rows('Orders')).toHaveLength(1);
  });

  test('D2: she types a title above the first row: an order of today\u2019s shop does not go into the v2 tab', () => {
    const s = readyScript();
    send(s, small());
    s.sheet('Orders').rows.unshift(['January 2026']);
    s.post(v1Order(1));
    s.sheet('Orders').rows.shift();
    expect(s.rows('Orders').map((o) => o.channel)).toEqual(['website']); // now: a v1 row too, its name under "address", its phone under "pincode"
  });
});

/* ------------------------------ 5. The change-over ------------------------------ */

describe('5. from the book of today to the new tabs', () => {
  const props = { ...SETUP, NOTIFY_EMAIL: 'owner (fake)' };
  const HEAD = ['Timestamp', 'Order Ref', 'Items', 'Item Count', 'Subtotal (INR)', 'Coupon', 'To Pay (client)', 'Verified Total', 'Match?', 'Name', 'Phone', 'Address', 'Pincode', 'Note', 'Status'];

  /** The stand-in in harness.mjs does not know MMM, hh and a, which only v1 uses. */
  const v1FormatDate = (other) => (d, zone, pattern) => {
    if (pattern !== 'dd MMM yyyy, hh:mm a') return other(d, zone, pattern);
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).formatToParts(d).map((x) => [x.type, x.value]));
    return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} ${p.dayPeriod}`;
  };

  test('no old row is lost or changed, and a mixed week goes to two tabs, "I have paid" included', () => {
    const s = createScript({ props });
    s.ctx.Utilities = { ...s.ctx.Utilities, formatDate: v1FormatDate(s.ctx.Utilities.formatDate) };
    for (let i = 0; i < 40; i++) s.post(v1Order(i, i % 5 ? {} : { customer: { ...v1Order(i).customer, note: '=1+1', city: 'Sample City' } }));
    const claim = (i) => s.post({ action: 'claim-paid', ref: v1Order(i).ref });
    for (let i = 0; i < 40; i += 3) expect(claim(i)).toEqual({ ok: true });
    s.setCell('Orders', 0, 'Status', 'SHIPPED');
    s.sheet('Orders').rows[0].push('my notes');
    s.sheet('Orders').rows[4][15] = 'gift for her aunt';
    const before = structuredClone(s.sheet('Orders').rows);
    expect(before[0].slice(0, 15)).toEqual(HEAD);
    s.ctx.migrateTestSheet();
    const archive = s.g.sheets.find((t) => t.name.startsWith('Orders archive'));
    expect(archive.name).toBe('Orders archive 2026-01-01 1200');
    expect(archive.rows).toEqual(before);

    const mails = s.g.mail.length;
    const v2 = [];
    for (let i = 0; i < 28; i++) {
      s.g.now = NOON + i * 6 * HOUR;
      if (i % 2) v2.push(send(s, small({ phone: phoneOf(i) })).ref);
      else expect(s.post(v1Order(100 + i))).toEqual({ ok: true });
      if (i % 4 === 2) {
        expect(claim(100 + i)).toEqual({ ok: true });
        expect(s.post(v1Order(100 + i))).toEqual({ ok: true }); // a double tap adds nothing
      }
      if (i === 14) s.ctx.migrateTestSheet(); // she runs it once more in the middle of the week
    }
    expect(archive.rows).toEqual(before);
    expect(s.sheet('Orders v1').rows[0]).toEqual(HEAD);
    const old = s.rows('Orders v1');
    expect(old.map((r) => r['Order Ref'])).toEqual(Array.from({ length: 14 }, (_, k) => v1Order(100 + 2 * k).ref));
    expect(old.map((r) => r.Status)).toEqual(old.map((_, k) => (k % 2 ? 'CLAIMED PAID' : 'NEW')));
    expect(old[0]).toMatchObject({ Timestamp: '05 Jan 2026, 04:00 PM', 'To Pay (client)': 250, 'Match?': 'YES', Name: 'Old Dw', Pincode: 411038 });
    expect(s.g.mail).toHaveLength(mails + 14);
    expect(s.rows('Orders').map((o) => o.ref)).toEqual(v2);
    expect(s.rows('Customers')).toHaveLength(14); // v1 orders are not in Customers
    expect(s.g.sheets.map((t) => t.name).sort()).toEqual(['Customers', 'Log', 'OrderItems', 'Orders', 'Orders archive 2026-01-01 1200', 'Orders v1', 'PriceList', 'Publish log', 'Requests', 'Reviews', 'Settings', 'Uploads']);
  });

  test('"I have paid" never touches a status the owner set, before and after the change-over', () => {
    const s = createScript({ props });
    const tab = () => (s.sheet('Orders v1') ? 'Orders v1' : 'Orders');
    for (const migrated of [false, true]) {
      if (migrated) s.ctx.migrateTestSheet();
      for (const [i, status] of ['VERIFIED', 'SHIPPED', 'CANCELLED'].entries()) {
        const o = v1Order(i + (migrated ? 50 : 0));
        s.post(o);
        s.setCell(tab(), i, 'Status', status);
        expect(s.post({ action: 'claim-paid', ref: o.ref })).toEqual({ ok: true });
        expect(s.rows(tab())[i].Status).toBe(status);
      }
    }
  });

  // Not a fault of the live shop: its Sheet is not migrated by F-6. MIG-1 meets it when it moves the real book.
  test.fails('D4: she makes the tabs between an old order and its "I have paid": the owner still sees the claim', () => {
    const s = createScript({ props });
    s.post(v1Order(1));
    s.ctx.migrateTestSheet();
    expect(s.post({ action: 'claim-paid', ref: v1Order(1).ref })).toEqual({ ok: true });
  });
});

/* ------------------------------ 6. What leaves the Sheet ------------------------------ */

describe('6. site.export and the price list tab', () => {
  const ASK = { v: 1, action: 'site.export', buildId: 'sample-build-1', hp: '', payload: { buildToken: SETUP.BUILD_TOKEN } };
  const SETTINGS = {
    'shipping.standard': 89, 'shipping.freeAbove': 599, 'giftWrap.fee': 30, 'giftMessage.maxLength': 500, 'cart.bulkPitchQty': 10, 'cart.quoteAboveQty': 25,
    'offers.auto': '[{"minGoods":500,"percentOff":20,"label":"20% off","ownerNote":"margin is thin"}]',
    'offers.codes': '[{"code":"SAMPLE10","percentOff":10,"madeFor":"Sample Customer"}]',
  };
  const PUBLISHED = {
    shipping: { standard: 89, freeAbove: 599 }, giftWrap: { fee: 30 }, giftMessage: { maxLength: 500 }, cart: { bulkPitchQty: 10, quoteAboveQty: 25 },
    offers: { auto: [{ minGoods: 500, percentOff: 20, label: '20% off' }], codes: [{ code: 'SAMPLE10', percentOff: 10 }] },
  };
  const review = (over) => ({ id: 'RV-260101-AAAA', key: 'k', payloadHash: 'h', ref: 'TK-260101-AAAA', createdAt: new Date(NOON), products: 'sample-rakhi-red,sample-keychain', productSlug: 'sample-rakhi-red', rating: 5, text: 'Lovely work.', displayName: 'Asha', consent: true, photosFolderUrl: 'private folder', photoCount: 2, approved: true, ...over });
  const full = (reviews = [review()]) => {
    const s = readyScript();
    send(s, small({ name: 'Private Person' }, { note: 'private note', giftMessage: 'private gift' }));
    for (const [key, value] of Object.entries(SETTINGS)) s.seed('Settings', { key, value, notes: 'private remark' });
    s.seed('Settings', { key: 'shipping.costToUs', value: 61, notes: '' });
    s.seed('Settings', { key: 'revenueTarget', value: 77777, notes: '' });
    for (const r of reviews) s.seed('Reviews', r);
    putPublish(s, { version: 'S-260101-AAAA', settings: PUBLISHED, result: 'Live' });
    return s;
  };

  test('exactly these fields, with orders, notes and own rows in the book', () => {
    const s = full();
    const reply = s.post(ASK);
    expect(reply).toEqual({
      ok: true,
      serverTime: new Date(NOON).toISOString(),
      data: {
        settingsVersion: 'S-260101-AAAA',
        settings: {
          shipping: { standard: 89, freeAbove: 599 }, giftWrap: { fee: 30 }, giftMessage: { maxLength: 500 }, cart: { bulkPitchQty: 10, quoteAboveQty: 25 },
          offers: { auto: [{ minGoods: 500, percentOff: 20, label: '20% off' }], codes: [{ code: 'SAMPLE10', percentOff: 10 }] },
        },
        reviews: [{ productSlug: 'sample-rakhi-red', rating: 5, text: 'Lovely work.', displayName: 'Asha', date: '2026-01-01' }],
      },
    });
  });

  test('the price list tab holds the public file of the site and nothing of an order', () => {
    const s = full();
    const [row, ...others] = rowsOf(s, 'PriceList');
    expect(others).toEqual([]);
    expect(row).toMatchObject({ part: 1, fetchedAt: { at: NOON }, buildId: 'sample-build-1' });
    const { products, settings, buildId } = FEED;
    expect(JSON.parse(row.text)).toEqual({ products, settings, buildId });
    expect(s.sheet('PriceList').hidden).toBe(true);
  });

  test('a phone with spaces or hyphens, or an email address, never goes out', () => {
    const p = [PHONE.slice(0, 5), PHONE.slice(5)];
    const s = full([`+91 ${p[0]} ${p[1]}`, p.join('-'), EMAIL].map((text) => review({ text: `Call ${text}` })));
    expect(s.post(ASK).data.reviews).toEqual([]);
    expect(s.rows('Log').at(-1).error).toBe('REVIEW_LEFT_OUT');
  });

  test('D6: a phone with dots or in Marathi digits, or an order reference, does not go out either', () => {
    const p = [PHONE.slice(0, 5), PHONE.slice(5)];
    const marathi = PHONE.replace(/\d/g, (d) => String.fromCharCode(0x966 + Number(d)));
    const s = full([p.join('.'), marathi, 'TK-260101-AAAA'].map((text) => review({ text: `Lovely, ${text}` })));
    expect(s.post(ASK).data.reviews).toEqual([]);
  });
});

/* ------------------------------ 7. The README ------------------------------ */

describe('7. the README, step by step', () => {
  const readme = readFileSync(new URL('../../apps-script/README.md', import.meta.url), 'utf8');

  test('make the tabs, take orders, order, look, stop, order again: what it says is what happens', () => {
    const secret = createHash('sha256').update('made for this run').digest('base64url'); // the command gives 43 signs too
    const props = { ENV: ' Test', TEST_SHEET_ID: SETUP.TEST_SHEET_ID, SITE_URL: SETUP.SITE_URL, PAY_TOKEN_SECRET: `r${secret}`, BUILD_TOKEN: `r${secret}` };
    const s = createScript({ props });
    s.post(v1Order(1));
    s.ctx.onOpen();
    const menu = Object.fromEntries(s.g.menu);
    s.ctx[menu['Test Sheet: make missing tabs']]();
    const tabs = ['Orders', 'OrderItems', 'Customers', 'Requests', 'Reviews', 'Uploads', 'Settings', 'Publish log', 'Log', 'PriceList'];
    expect(s.g.sheets.map((t) => t.name).filter((x) => !x.startsWith('Orders archive')).sort()).toEqual([...tabs].sort());
    expect(s.post(small()).error.code).toBe('SERVER'); // closed until she chooses "Take orders"
    s.ctx[menu['Take orders on the site']]();
    send(s, small());
    expect(s.rows('Orders').map((o) => o.status)).toEqual(['Placed']);
    expect(s.rows('OrderItems')).toHaveLength(1);
    expect(s.rows('Log').at(-1).code).toBe('OK');
    s.ctx[menu['Stop orders on the site']]();
    expect(s.g.toasts.at(-1)).toContain('old checkout still takes orders');
    s.post(small());
    expect(s.rows('Orders')).toHaveLength(1);
    expect(s.rows('Log').at(-1)).toMatchObject({ code: 'SERVER', error: 'CLOSED' });
    s.g.now += MINUTE;
    s.ctx[menu['Test Sheet: empty all tabs']]();
    expect(tabs.map((t) => s.rows(t).length)).toEqual(tabs.map(() => 0));
  });

  test('D7: every word that the last column of Log can hold for a refused order is in its table', () => {
    const table = readme.split('The last column of **Log**')[1].split('What to know')[0];
    const words = ['ORDER_DAY', 'KEY_REUSED', 'PRICE', 'UNAVAILABLE', 'QUOTE', 'CHOICE', 'FIELD', 'KEY'];
    const source = gsFiles().map(gsSource).join('\n');
    for (const w of words) expect(source).toContain(`'${w}'`);
    expect(words.filter((w) => !table.includes(`\`${w}\``))).toEqual([]);
  });

  test('D8: "Test" sends her to the tab where the order of the old checkout really is', () => {
    const s = createScript();
    s.ctx.migrateTestSheet();
    s.post(v1Order(1));
    expect(s.rows('Orders')).toEqual([]);
    expect(s.rows('Orders v1')).toHaveLength(1);
    expect(readme.split('## Test\n')[1].split('\n## ')[0]).toContain('Orders v1');
  });
});
