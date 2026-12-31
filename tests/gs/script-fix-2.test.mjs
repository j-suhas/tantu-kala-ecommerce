// SCRIPT-FIX round 2: what the deep test found between forms, Sheet and owner (work/QA-SCREENS/tests/c.md, C3 to C5, C10, C11).
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { OTHER_PHONE, PHONE } from '../contracts/load.mjs';
import { createScript, HOUR, MINUTE, SETUP } from './harness.mjs';
import { all, at, DAY, ME, NEXT, put, row, shop, start, UTR } from './owner-kit.mjs';

const RQ = 'RQ-260101-AAAA';
const RQ2 = 'RQ-260101-BBBB';
const SHIP = ['', 'EM000000000IN'];
const readme = readFileSync('apps-script/README.md', 'utf8').replace(/\s+/g, ' ');
/** In the digits of Marathi and Hindi. */
const marathi = (text) => String(text).replace(/[0-9]/g, (d) => String.fromCharCode(0x0966 + Number(d)));

/** A custom request as the form sends it: without an address. */
function ask(s, over = {}) {
  s.seed('Requests', {
    id: RQ, key: 'FAKE-request-key-00001', payloadHash: 'h', type: 'custom', createdAt: at(-HOUR), name: 'Sample Customer', phone: `+91${PHONE}`,
    quantity: 1, description: 'A red crochet doll', cart: '', photoCount: 0, status: 'New', ...over,
  });
  return s;
}
const selectRequest = (s, id) => { s.g.active = { tab: 'Requests', row: s.sheet('Requests').rows.findIndex((r) => r[0] === id) + 1 }; };
/** Quotes the request and gives the reference of its order. */
function quote(s, goods, id = RQ, delivery = '50') {
  selectRequest(s, id);
  start(s, 'quoteRequest', null, goods, delivery, 'YES');
  expect(s.g.answers).toEqual([]);
  return s.rows('Orders').at(-1).ref;
}
const requestOf = (s, id = RQ) => s.rows('Requests').find((r) => r.id === id);
const setRequest = (s, column, value, id = RQ) => s.setCell('Requests', s.rows('Requests').findIndex((r) => r.id === id), column, value);
const setOrder = (s, ref, column, value) => s.setCell('Orders', s.rows('Orders').findIndex((r) => r.ref === ref), column, value);
/** The email of the next morning, '' without one. */
function morning(s, days = 1) {
  s.g.now += days * DAY;
  s.g.props.LAST_BACKUP = new Date(s.g.now).toISOString();
  s.g.mail.length = 0;
  s.ctx.dailyJob();
  return s.g.mail.map((m) => m[2]).join('\n');
}
/** The lines of one list of the email. */
const list = (mail, title) => {
  const found = mail.split('\n\n').find((part) => part.startsWith(title));
  return found ? found.split('\n').slice(1) : [];
};
const windows = (s) => s.g.dialogs.map((d) => d.text);

describe('C3: a paid order without an address', () => {
  const NONE = 'Paid, but there is no address';

  test('Mark paid says so before the payment and after it', () => {
    const s = ask(shop());
    const ref = quote(s, '1000');
    const text = start(s, 'markPaid', ref, UTR);
    expect(windows(s)[0]).toMatch(/There is no address in this row\. Ask the customer/);
    expect(text).toMatch(/is Paid[\s\S]*There is no address in this row[\s\S]*type address and pincode/);
    expect(start(s, 'markPaid', ref)).toMatch(/already Paid[\s\S]*There is no address/);
  });
  test('an order with an address, or one that is on its way, gets no word about it', () => {
    const s = put(shop(), ME);
    expect(start(s, 'markPaid', ME, UTR)).not.toMatch(/address/);
    expect(windows(s).join()).not.toMatch(/address/);
    for (const status of ['Shipped', 'Delivered']) {
      const t = put(shop(), ME, { status, address: '' });
      start(t, 'markPaid', ME, UTR);
      expect(windows(t).join(), status).not.toMatch(/address/);
    }
  });
  test('only spaces in the cell are no address', () => {
    const s = put(shop(), ME, { address: '  ' });
    expect(start(s, 'markPaid', ME, UTR)).toMatch(/There is no address/);
  });
  test('the morning email names it each day, until there is an address or it is shipped', () => {
    const s = ask(shop());
    const ref = quote(s, '1000');
    expect(list(morning(s), NONE)).toEqual([]); // not paid yet
    start(s, 'markPaid', ref, UTR);
    expect(list(morning(s), NONE)).toEqual([`- ${ref}, \u20b91050, Paid`]);
    setOrder(s, ref, 'status', 'In making');
    expect(list(morning(s), NONE)).toEqual([`- ${ref}, \u20b91050, In making`]);
    setOrder(s, ref, 'address', 'The customer takes it along');
    expect(morning(s)).not.toContain(NONE);
    setOrder(s, ref, 'address', '');
    setOrder(s, ref, 'status', 'Shipped');
    expect(morning(s)).not.toContain(NONE);
  });
  test('the morning email leaves out what the owner wrote down herself without an address', () => {
    const s = put(shop(), ME, { status: 'Paid', paidAt: at(0), paymentRef: UTR, channel: 'inperson', address: '', pincode: '' });
    expect(morning(s)).not.toContain(NONE);
  });
  test('Mark shipped asks first. No, or a closed window: nothing changes and no other window comes', () => {
    for (const answer of ['NO', 'CLOSE']) {
      const s = put(shop(), ME, { status: 'Paid', paidAt: at(0), paymentRef: UTR, address: '' });
      const before = all(s);
      start(s, 'markShipped', ME, answer);
      expect(windows(s), answer).toHaveLength(1);
      expect(windows(s)[0]).toMatch(new RegExp(`${ME}[\\s\\S]*There is no address in this row[\\s\\S]*Go on`));
      expect(all(s)).toBe(before);
    }
  });
  test('Mark shipped goes on after Yes, and does not ask when there is an address or it is shipped already', () => {
    const s = put(shop(), ME, { status: 'Paid', paidAt: at(0), paymentRef: UTR, address: '' });
    expect(start(s, 'markShipped', ME, 'YES', ...SHIP)).toMatch(/is Shipped/);
    expect(row(s, ME).status).toBe('Shipped');
    expect(start(s, 'markShipped', ME)).toMatch(/already Shipped/);
    expect(windows(s)).toHaveLength(1);
    const t = put(shop(), ME, { status: 'Paid', paidAt: at(0), paymentRef: UTR });
    expect(start(t, 'markShipped', ME, ...SHIP)).toMatch(/is Shipped/);
    expect(windows(t)).toHaveLength(3);
  });
});

describe('C4: a request declined by hand while its order can still be paid', () => {
  const TITLE = 'Declined, but the customer can still pay';

  test('the morning email names the order each day, and nothing is cancelled', () => {
    const s = ask(shop());
    const ref = quote(s, '1000');
    expect(morning(s)).not.toContain(TITLE);
    setRequest(s, 'status', 'Declined');
    for (const _ of [1, 2]) {
      const mail = morning(s);
      expect(list(mail, TITLE)).toEqual([`- ${ref}, \u20b91050, Placed, made from ${RQ}`]);
      expect(mail).toMatch(/set the order to Cancelled/);
    }
    expect([row(s, ref).status, requestOf(s).status]).toEqual(['Placed', 'Declined']);
    setOrder(s, ref, 'status', 'Cancelled');
    expect(morning(s)).not.toContain(TITLE);
    expect(requestOf(s).status).toBe('Declined');
  });
  test('it asks for no reminder to that customer', () => {
    const s = ask(shop());
    const ref = quote(s, '1000');
    setRequest(s, 'status', 'Declined');
    const days = Array.from({ length: 9 }, () => morning(s));
    expect(days.join('\n')).toContain(ref);
    expect(days.join('\n')).not.toMatch(/Quotes that end soon/);
  });
  test('when the customer says it is paid, the money comes first', () => {
    const s = ask(shop());
    const ref = quote(s, '1000');
    setRequest(s, 'status', 'Declined');
    setOrder(s, ref, 'status', 'Payment claimed');
    setOrder(s, ref, 'claimedAt', at(0));
    expect(list(morning(s), TITLE)).toEqual([`- ${ref}, \u20b91050, Payment claimed, made from ${RQ}. The customer says it is paid: look in your UPI app before you cancel`]);
  });
  test('not for a paid or closed order, another request, or two requests with one number', () => {
    for (const status of ['Paid', 'Expired', 'Cancelled', 'Shipped']) {
      const s = ask(shop());
      const ref = quote(s, '1000');
      setRequest(s, 'status', 'Declined');
      setOrder(s, ref, 'status', status);
      expect(morning(s), status).not.toContain(TITLE);
    }
    const s = ask(ask(shop()), { id: RQ2, key: 'FAKE-request-key-00002', status: 'Declined' });
    quote(s, '1000');
    expect(morning(s)).not.toContain(TITLE);
    ask(s, { status: 'Declined' }); // a copied row with the same number
    expect(morning(s)).not.toContain(TITLE);
  });
});

describe('C5: both quotes of one request are paid', () => {
  const both = () => {
    const s = ask(shop());
    const old = quote(s, '1000');
    const now = quote(s, '1200');
    expect(row(s, old).status).toBe('Cancelled');
    expect(start(s, 'markPaid', now, UTR)).not.toMatch(/Another order/);
    return { s, old, now };
  };
  const words = (ref, total) => `Another order of this request is already paid: ${ref}, \u20b9${total}. One of the two payments probably has to go back.`;

  test('Mark paid says it before the payment and after it, from either side', () => {
    const { s, old, now } = both();
    const text = start(s, 'markPaid', old, '600112345679');
    expect(windows(s)[0]).toContain(words(now, 1250));
    expect(text).toContain(words(now, 1250));
    expect(start(s, 'markPaid', now)).toContain(words(old, 1050));
  });
  test('sent back and cancelled: no word any more', () => {
    const { s, old, now } = both();
    start(s, 'markPaid', old, '600112345679');
    setOrder(s, old, 'status', 'Cancelled');
    expect(start(s, 'markPaid', now)).not.toMatch(/Another order/);
  });
  test('with another phone the other one may be somebody else', () => {
    const { s, old, now } = both();
    setOrder(s, now, 'phone', `+91${OTHER_PHONE}`);
    start(s, 'markPaid', old, '600112345679');
    expect(windows(s)[0]).toMatch(new RegExp(`${now}, \u20b91250[\\s\\S]*phones are not the same[\\s\\S]*Compare`));
    expect(windows(s)[0]).not.toContain('probably has to go back');
  });
  test('two orders that belong to no request are never put together', () => {
    const s = put(put(shop(), ME, { status: 'Paid', paidAt: at(0), paymentRef: UTR }), NEXT);
    expect(start(s, 'markPaid', NEXT, '600112345679')).not.toMatch(/Another order/);
  });
});

describe('C10: Marathi digits are digits', () => {
  test('Log off-site order: list, pieces, phone, pincode and amounts', () => {
    const run = (digits) => {
      const s = shop();
      // Channel, pieces, name, phone, address, then Enter saves.
      start(s, 'logOffsiteOrder', null, digits('2'), `${digits('2')} sample rakhi red`, 'Sample Customer', digits(PHONE), `1 Sample Street, Pune ${digits('411038')}`, '');
      expect(s.g.answers).toEqual([]);
      return s;
    };
    const [latin, other] = [run(String), run(marathi)];
    const plain = (s) => JSON.stringify([windows(s), s.rows('Orders').map(({ key: _, payloadHash: __, ...cells }) => cells)]).replace(/TK-\d{6}-\w{4}(&t=[\w-]+)?/g, 'REF');
    expect(plain(other)).toBe(plain(latin)); // the reference and its link are made by chance
    expect(other.rows('Orders')[0]).toMatchObject({ channel: 'instagram', phone: `+91${PHONE}`, pincode: '411038' });
  });
  test('a pincode in Marathi digits is taken out of the address, and the rest stays as it was typed', () => {
    const s = shop();
    const got = {};
    const typed = [`${marathi('12')} Sample Street, Pune ${marathi('411 038')}`]; // one answer, then she closes the window
    const ui = { ButtonSet: {}, Button: { OK: 'OK' }, prompt: () => ({ getSelectedButton: () => (typed.length ? 'OK' : 'CLOSE'), getResponseText: () => typed.pop() }) };
    expect(s.ctx.askAddress_(ui, got)).toBe(true);
    expect([got.address, got.pincode]).toEqual([`${marathi('12')} Sample Street, Pune`, '411038']);
  });
  test('Quote a request: price, delivery, quantity and the phone in the row', () => {
    const s = ask(shop(), { phone: marathi(PHONE), quantity: marathi('20') });
    const ref = quote(s, marathi('1,500'), RQ, marathi('89'));
    expect(row(s, ref)).toMatchObject({ total: 1589, phone: `+91${PHONE}` });
    expect(s.rows('OrderItems').at(-1).pieces).toBe(20);
  });
  test('Mark shipped: the place in the list, the tracking number and a phone typed as one', () => {
    const s = put(shop(), ME, { status: 'Paid', paidAt: at(0), paymentRef: UTR });
    start(s, 'markShipped', ME, marathi('1'), marathi(PHONE), `EM${marathi('000000000')}IN`);
    expect(windows(s).some((t) => t.includes('without a phone number'))).toBe(true);
    expect(row(s, ME)).toMatchObject({ status: 'Shipped', consignment: 'EM000000000IN' });
  });
  test('a reference typed in a window', () => {
    const s = put(shop(), ME);
    expect(start(s, 'markPaid', null, marathi(ME), UTR)).toMatch(/is Paid/);
    ask(s);
    s.g.active = { tab: 'Orders', row: 1 };
    start(s, 'quoteRequest', null, marathi(RQ), '1000', '50', 'YES');
    expect(requestOf(s).status).toBe('Quoted');
  });
  test('Customers: a phone in Marathi digits is the same customer', () => {
    const s = put(put(shop(), ME), NEXT, { phone: marathi(PHONE) });
    start(s, 'markPaid', ME, UTR);
    start(s, 'markPaid', NEXT, '600112345679');
    expect(s.rows('Customers').map((c) => [c.phone, c.paidOrders])).toEqual([[`+91${PHONE}`, 2]]);
  });
  test('a customer finds the order, and sees a tracking number that everybody can read', () => {
    const s = put(shop(), ME, { status: 'Shipped', shippedAt: at(-MINUTE), phone: marathi(PHONE), courier: 'DTDC', consignment: `D${marathi('12345678')}` });
    const reply = s.post({ v: 1, action: 'order.status', buildId: 'b1', hp: '', payload: { ref: ME, phone: PHONE } });
    expect(JSON.stringify(reply)).toContain('D12345678');
  });
  test('Erase a customer finds the phone in both kinds of digits', () => {
    const s = shop();
    expect(s.ctx.hasThisPhone_(`call ${marathi(PHONE)} first`, PHONE)).toBe(true);
    expect(s.ctx.hasThisPhone_(`call ${marathi(`+91 ${PHONE.slice(0, 5)} ${PHONE.slice(5)}`)}`, PHONE)).toBe(true);
    expect(s.ctx.hasThisPhone_(`${marathi('1')}${PHONE}`, PHONE)).toBe(false); // a longer number
    expect(s.ctx.wholePhone_(marathi(PHONE))).toBe(PHONE);
  });
});

describe('C10: names and offers with Marathi digits', () => {
  test('a name matches whichever digits it has', () => {
    const { ctx } = shop();
    expect(ctx.foldName_('Sample \u0968')).toBe(ctx.foldName_('Sample 2'));
  });
  test('"other" reads how many there are', () => {
    const { ctx } = shop();
    expect(ctx.readOther_('\u0969 dolls').other.pieces).toBe(3);
  });
});

describe('C11: "Take orders on the site" without the tabs', () => {
  const good = { PAY_TOKEN_SECRET: 'k'.repeat(43), BUILD_TOKEN: 'b'.repeat(43), ORDERS_OPEN: 'false' };
  const fresh = (ENV) => createScript({ props: { ...SETUP, ...good, ENV } });

  test('a new Sheet: refused, with the tabs and the menu item that makes them', () => {
    for (const [ENV, item] of [['production', 'First set-up: make the tabs'], ['test', 'Test Sheet: make missing tabs']]) {
      const s = fresh(ENV);
      expect(() => s.ctx.openOrders(), ENV).toThrow(new RegExp(`^Refused: [\\s\\S]*Orders, OrderItems[\\s\\S]*choose "${item}"`));
      expect(s.g.props.ORDERS_OPEN).toBe('false');
      s.ctx.onOpen();
      expect(s.g.menu.map(([name]) => name)).toContain(item);
    }
  });
  test('one tab gone: only that one is named. A changed first row is not repaired by making tabs', () => {
    const s = shop(good);
    s.g.sheets.splice(s.g.sheets.findIndex((t) => t.name === 'Uploads'), 1);
    expect(() => s.ctx.openOrders()).toThrow(/^Refused: these tabs are missing: Uploads\./);
    const t = shop(good);
    t.sheet('Orders').rows[0][3] = 'renamed';
    expect(() => t.ctx.openOrders()).toThrow(/^Refused: the first row of these tabs was changed: Orders\. [\s\S]*Version history/);
    expect(() => t.ctx.openOrders()).not.toThrow(/make/);
    expect([s.g.props.ORDERS_OPEN, t.g.props.ORDERS_OPEN]).toEqual(['false', 'false']);
  });
  test('a changed first row is named before a missing tab: making the tabs would move the changed one away with its rows', () => {
    const s = shop(good);
    s.g.sheets.splice(s.g.sheets.findIndex((t) => t.name === 'Uploads'), 1);
    s.sheet('Orders').rows[0][3] = 'renamed';
    expect(() => s.ctx.openOrders()).toThrow(/^Refused: the first row of these tabs was changed: Orders\./);
    expect(() => s.ctx.openOrders()).not.toThrow(/make/);
  });
  test('an empty tab counts as missing', () => {
    const s = shop(good);
    s.sheet('Uploads').rows.length = 0;
    expect(() => s.ctx.openOrders()).toThrow(/^Refused: these tabs are missing: Uploads\./);
  });
  test('with all tabs it agrees', () => {
    const s = shop(good);
    s.ctx.openOrders();
    expect(s.g.props.ORDERS_OPEN).toBe('true');
  });
});

test('the README tells all of it', () => {
  for (const words of [
    'Paid, but there is no address', 'Declined, but the customer can still pay', 'Another order of this request is already paid', 'it refuses while a tab is missing',
    'Declining a request does not close its order',
  ]) expect(readme, words).toContain(words);
});
