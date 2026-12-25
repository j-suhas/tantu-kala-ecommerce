// "Old orders": the trial and bringing them in (MIG-1, R-32, R-45).
import { describe, expect, test } from 'vitest';
import { PHONE } from '../contracts/load.mjs';
import { MINUTE, probe, during } from './harness.mjs';
import { bringIn, contents, formula, HEAD, LATER, NAME, newRows, OLD, old, oldTab, phoneOf, refOf, run, shopWith, STREET } from './old-kit.mjs';
import { all } from './owner-kit.mjs';

const tryOut = (s) => run(s, 'tryOldOrders');
const PAID = { Status: 'VERIFIED' };
const personal = [NAME, 'Sample Street', '411038', PHONE.slice(0, 5)];

describe('one old order', () => {
  test('becomes one row, its lines and nothing else', () => {
    const s = shopWith([old(1, { Note: 'Sample note.' })]);
    const text = bringIn(s);
    expect(text).toMatch(/^Finished\. 1 order in the old tab, together ₹400\. 1 is in Orders, together ₹400\. That is the same\./);
    const time = s.date('2026-01-01T04:00:00.000Z');
    expect(s.rows('Orders')).toEqual([{
      ...Object.fromEntries(s.ctx.TABS_.Orders.map((c) => [c, ''])),
      ref: refOf(1), createdAt: time, channel: 'legacy', name: NAME, phone: `+${phoneOf(1)}`, address: STREET, pincode: '411038', note: 'Sample note.',
      giftWrap: false, itemsSubtotal: 500, offerLabel: '20% off', discount: 100, delivery: 0, wrapFee: 0, total: 400, status: 'Placed', statusAt: time,
    }]);
    const item = { ref: refOf(1), slug: '', type: '', occasion: '', pieces: '', units: '', personalisation: '' };
    expect(s.rows('OrderItems')).toEqual([
      { ...item, name: 'Sample Rakhi Red', qty: 2, unitPrice: 180, lineTotal: 360 },
      { ...item, name: 'Sample Keychain', qty: 1, unitPrice: 140, lineTotal: 140 },
    ]);
    expect(s.rows('Customers')).toEqual([]); // not paid
    expect(s.g.mail).toEqual([]);
    expect(s.g.fetches).toEqual([]);
  });
  test('a paid one counts in Customers as with Mark paid', () => {
    const s = shopWith([old(1, PAID), old(2, { ...PAID, Phone: phoneOf(1), Timestamp: '03 Jan 2026, 09:30 PM', Name: 'Newer Name', 'To Pay (client)': 479 })]);
    bringIn(s);
    expect(s.rows('Customers')).toEqual([{
      phone: `+${phoneOf(1)}`, name: 'Newer Name', firstOrderAt: s.date('2026-01-01T04:00:00Z'), paidOrders: 2, netRevenue: 800, lastOrderAt: s.date('2026-01-03T16:00:00Z'), channelFirst: 'legacy',
    }]);
    expect(s.rows('Orders')[1]).toMatchObject({ delivery: 79, total: 479 });
    const before = JSON.stringify(s.rows('Customers'));
    s.ctx.refreshCustomer_({ phone: `+${phoneOf(1)}` }, '');
    expect(JSON.stringify(s.rows('Customers'))).toBe(before);
  });
  test('a customer who is there from the new shop gets the old orders too, and the earlier first day', () => {
    const s = shopWith([old(1, PAID)]);
    s.ctx.addRows_('Customers', [{ phone: `+${phoneOf(1)}`, name: 'x', firstOrderAt: new Date(LATER), paidOrders: 0, netRevenue: 0, channelFirst: 'website' }]);
    bringIn(s);
    expect(s.rows('Customers')).toHaveLength(1);
    expect(s.rows('Customers')[0]).toMatchObject({ paidOrders: 1, netRevenue: 400 });
    // Not in toMatchObject: there two dates of the script's own Date are always equal.
    expect(s.rows('Customers')[0].firstOrderAt.toISOString()).toBe('2026-01-01T04:00:00.000Z');
  });
  test('two rows of one phone in Customers: neither is changed, and the window says it without the phone', () => {
    const s = shopWith([old(1, PAID)]);
    s.ctx.addRows_('Customers', [{ phone: `+${phoneOf(1)}` }, { phone: `+${phoneOf(1)}` }]);
    const text = bringIn(s);
    expect(text).toMatch(new RegExp(`${refOf(1)}: its phone is in two rows of Customers`));
    expect(text).not.toContain(String(phoneOf(1)));
  });
});

describe('odd cells', () => {
  const one = (over) => {
    const s = shopWith([old(1, over)]);
    bringIn(s);
    return { s, order: s.rows('Orders')[0], items: s.rows('OrderItems') };
  };
  const ten = String(phoneOf(1)).slice(2);
  test.each([[`+91 ${ten.slice(0, 5)} ${ten.slice(5)}`], [`0${ten}`], [Number(ten)], [`91${ten}`]])('the phone as %s', (cell) => {
    expect(one({ Phone: cell }).order.phone).toBe(`+91${ten}`);
  });
  test.each([
    ['01 Jan 2026, 12:05 AM', '2025-12-31T18:35:00Z'], ['1 Jan 2026, 12:05 PM', '2026-01-01T06:35:00Z'], ['02 Jan 2026, 09:30 am (server time)', '2026-01-02T04:00:00Z'],
    ['2026-01-02 9:30', '2026-01-02T04:00:00Z'], ['30 Sept 2025, 11:59 pm', '2025-09-30T18:29:00Z'],
  ])('the time %s', (cell, wanted) => {
    expect(one({ Timestamp: cell }).order.createdAt.toISOString()).toBe(new Date(wanted).toISOString());
  });
  test('a time that Sheets made a date of', () => {
    const s = shopWith([]);
    oldTab(s, [old(1, { Timestamp: s.date('2026-01-02T04:00:00Z') })]);
    bringIn(s);
    expect(s.rows('Orders')[0].createdAt.toISOString()).toBe('2026-01-02T04:00:00.000Z');
  });
  test.each([
    ['NEW', 'Placed'], ['', 'Placed'], ['CLAIMED PAID', 'Payment claimed'], ['verified', 'Paid'], [' Shipped ', 'Shipped'], ['In-making', 'In making'], ['Delivered', 'Delivered'], ['canceled', 'Cancelled'],
  ])('the status "%s" is %s', (cell, wanted) => expect(one({ Status: cell }).order.status).toBe(wanted));
  test('every new status word of the table is one of Orders', () => {
    const { s } = one();
    for (const status of Object.values(s.ctx.OLD_STATUSES_)) expect([...s.ctx.STATUSES_.Orders]).toContain(status);
  });
  test('items that cannot be split safely stay whole, in one row', () => {
    for (const Items of ['two rakhis, blue', '2x Sample Rakhi Red @180', '2x Sample Rakhi Red @180\nplus a gift', '-2x A @250\n4x B @250', '1x A @500', '']) {
      const { items } = one({ Items });
      expect(items, Items).toEqual([expect.objectContaining({ ref: refOf(1), name: Items, qty: 3, lineTotal: 500, unitPrice: '', slug: '' })]);
    }
  });
  test('a name with " @" in it, and a number as text', () => {
    const { items, order } = one({ Items: '3x Rakhi @home @100', 'Subtotal (INR)': '300', Coupon: '', 'To Pay (client)': '300' });
    expect(items).toEqual([expect.objectContaining({ name: 'Rakhi @home', qty: 3, unitPrice: 100, lineTotal: 300 })]);
    expect(order).toMatchObject({ total: 300, discount: 0, offerLabel: '' });
  });
  test('a doubted total and columns of her own go to ownerNotes', () => {
    const s = shopWith([old(1, { 'Match?': 'MISMATCH', 'Verified Total': 450, Parcel: 'EM000000000IN', Sent: true, Gift: false })], {}, [...HEAD, 'Parcel', 'Sent', 'Gift']);
    bringIn(s);
    expect(s.rows('Orders')[0].ownerNotes).toBe('Old shop: MISMATCH, the customer was asked for 400, the price list said 450\nParcel: EM000000000IN\nSent: true');
  });
  test('R-32: text that looks like a formula, a date or a number stays text in each tab', () => {
    for (const evil of ['=1+1', '+1', '-1', '@x', '=HYPERLINK("http://x.example","a")', "'quoted", '1/2', '0012', '1e5', 'TRUE']) {
      const { order, items, s } = one({ ...PAID, Name: evil, Address: evil, Note: evil, Pincode: evil, Items: evil });
      expect(order).toMatchObject({ name: evil, address: evil, note: evil, pincode: evil });
      expect(items[0].name).toBe(evil);
      expect(s.rows('Customers')[0].name).toBe(evil);
      const more = shopWith([old(1, { [evil]: evil })], {}, [...HEAD, evil]);
      bringIn(more);
      expect(more.rows('Orders')[0].ownerNotes).toBe(`${evil}: ${evil}`);
    }
  });
});

describe('what does not fit stays out and is named by its row', () => {
  const two = `${phoneOf(1)} / ${phoneOf(2)}`;
  test.each([
    ['no ref', { 'Order Ref': '' }, /Order Ref is empty/], ['another ref', { 'Order Ref': 'order 5' }, /Order Ref is empty/],
    ['two phones', { Phone: two }, /Phone is not one/], ['no phone', { Phone: '' }, /Phone is not one/],
    ['no time', { Timestamp: 'yesterday' }, /Timestamp/], ['a day that is none', { Timestamp: '31 Feb 2025, 09:30 AM' }, /Timestamp/],
    ['a time to come', { Timestamp: '01 Jan 2027, 09:30 AM' }, /Timestamp/], ['a time long ago', { Timestamp: '01 Jan 1970, 05:30 AM' }, /Timestamp/],
    ['no total', { 'To Pay (client)': '' }, /do not fit/], ['part of a rupee', { 'To Pay (client)': 400.5 }, /do not fit/],
    ['a total too low', { 'To Pay (client)': 399 }, /do not fit/], ['a total far too high', { 'To Pay (client)': 4000 }, /do not fit/],
    ['a coupon in other words', { Coupon: 'friend' }, /do not fit/], ['another status', { Status: 'ask her' }, /Status is a word/],
    ['an error', { Note: '#NAME?' }, /shows an error/],
  ])('%s', (_, over, words) => {
    const s = shopWith([old(5), old(1, over), old(6)]);
    const text = tryOut(s);
    expect(text).toMatch(words);
    expect(text).toMatch(/Left out: 1\n- .*: row 3\n/);
    expect(bringIn(s)).toMatch(/^Not everything fits\. 3 orders in the old tab.* 2 are in Orders, together ₹800\. 1 is NOT in Orders: row 3\./);
    expect(newRows(s).map((r) => r.ref)).toEqual([refOf(5), refOf(6)]);
    // Put right in the old Sheet and copied again: only this one comes.
    oldTab(s, [old(5), old(1), old(6)]);
    expect(tryOut(s)).toMatch(/To bring in: 1 order,[\s\S]*Already in Orders: 2 orders/);
    bringIn(s);
    expect(newRows(s).map((r) => r.ref)).toEqual([refOf(5), refOf(6), refOf(1)]);
  });
  test('the same row twice is one order; the same ref on two orders is none', () => {
    const s = shopWith([old(1), old(1), old(2), old(2, { Phone: phoneOf(9) }), old(3)]);
    const text = tryOut(s);
    expect(text).toMatch(/To bring in: 2 orders/);
    expect(text).toMatch(/counted once: 1\nLeft out: 2\n- The same Order Ref.*: row 4, 5\n/);
    bringIn(s);
    expect(newRows(s).map((r) => r.ref)).toEqual([refOf(1), refOf(3)]);
    expect(bringIn(s)).toMatch(/^Not everything fits\. 4 orders in the old tab, together ₹1600\. 2 are in Orders, together ₹800\. 2 are NOT in Orders: row 4, 5\./);
  });
  test('an order of somebody else that has the ref already', () => {
    const s = shopWith([old(1)]);
    s.ctx.addRows_('Orders', [{ ref: refOf(1), createdAt: new Date(LATER), total: 400 }]);
    expect(tryOut(s)).toMatch(/Orders already has this reference.*leave it.*only the row named here.*: row 2/);
    bringIn(s);
    expect(s.rows('Orders')).toHaveLength(1);
  });
  test('a wrong tab, no tab, a missing or doubled name in its first row, another time zone', () => {
    const s = shopWith([old(1)]);
    const before = all(s);
    for (const item of ['tryOldOrders', 'bringInOldOrders']) {
      s.sheet(OLD).rows[0][9] = 'Who';
      expect(run(s, item, 'YES')).toMatch(/^Nothing was changed: in the first row.*: Name\./);
      s.sheet(OLD).rows[0][9] = 'Phone';
      expect(run(s, item, 'YES')).toMatch(/: Name, Phone\./);
      s.sheet(OLD).rows[0][9] = 'Name';
      s.g.timeZone = 'America/New_York';
      expect(run(s, item, 'YES')).toMatch(/time zone of this Sheet is not India/);
      s.g.timeZone = 'Asia/Kolkata';
      s.sheet(OLD).name = 'Copy of Orders';
      expect(run(s, item, 'YES')).toMatch(/there is no tab "Old orders"/);
      s.sheet('Copy of Orders').name = OLD;
      s.sheet('Orders').name = 'gone';
      expect(run(s, item, 'YES')).toMatch(/^Nothing was changed\. A tab is missing/);
      s.sheet('gone').name = 'Orders';
    }
    expect(all(s)).toBe(before);
  });
});

describe('the trial', () => {
  const rows = [old(1), old(2, PAID), {}, old(3, { Phone: '' }), old(4, { Status: 'CLAIMED PAID' })];
  test('changes no cell and nothing else, and its counts add up', () => {
    const s = shopWith(rows);
    const before = all(s);
    const props = { ...s.g.props };
    const text = tryOut(s);
    expect(all(s)).toBe(before);
    expect(s.g.props).toEqual(props);
    expect(s.g.ops.filter((o) => !/^(read|flush)/.test(o))).toEqual([]);
    expect(s.g.dialogs).toHaveLength(1);
    expect(text).toMatch(/^This is a trial\. Nothing was changed\./);
    expect(text).toMatch(/Rows in "Old orders": 4, and 1 empty\nTo bring in: 3 orders, together ₹1200\nAlready in Orders: 0 orders, together ₹0\n/);
    expect(text).toMatch(/Status of those to bring in: Placed 1, Payment claimed 1, Paid 1/);
  });
  test('No, or a closed window, changes nothing', () => {
    for (const answer of ['NO', null]) {
      const s = shopWith(rows);
      const before = all(s);
      run(s, 'bringInOldOrders', answer);
      expect(all(s)).toBe(before);
    }
  });
  test('the old tab changed while the window was open: nothing is brought in', () => {
    const s = shopWith(rows);
    const text = run(s, 'bringInOldOrders', () => { s.sheet(OLD).rows.pop(); return 'YES'; });
    expect(text).toMatch(/^Nothing was changed: the tab "Old orders" changed/);
    expect(newRows(s)).toEqual([]);
  });
  test('a tab without orders', () => expect(bringIn(shopWith([]))).toMatch(/^Nothing was changed: there is no order to bring in/));
});

describe('a second run some days later', () => {
  test('brings only what came since, keeps her work, and names who pressed "I have paid"', () => {
    const s = shopWith([old(1), old(2), old(3, PAID)]);
    bringIn(s);
    s.setCell('Orders', 1, 'status', 'Shipped');
    const before = JSON.stringify(s.rows('Orders'));
    oldTab(s, [old(1, { Status: 'CLAIMED PAID' }), old(2, { Status: 'CLAIMED PAID' }), old(3, PAID), old(4, { ...PAID, Phone: phoneOf(3) })]);
    const text = bringIn(s);
    expect(JSON.stringify(s.rows('Orders').slice(0, 3))).toBe(before);
    expect(s.rows('Orders').map((r) => r.ref)).toEqual([1, 2, 3, 4].map(refOf));
    expect(text).toMatch(/- Payment claimed there: row 2$/);
    // Shipped by her counts as paid, as everywhere.
    expect(s.rows('Customers').map((c) => [c.phone, c.paidOrders, c.netRevenue]).sort()).toEqual([[`+${phoneOf(2)}`, 1, 400], [`+${phoneOf(3)}`, 2, 800]]);
  });
  test('an order whose customer was erased since does not come back', () => {
    const s = shopWith([old(1, PAID)]);
    bringIn(s);
    for (const c of ['name', 'phone', 'address', 'pincode', 'note']) s.setCell('Orders', 0, c, '');
    s.sheet('Customers').rows.splice(1);
    const before = contents(s);
    expect(bringIn(s)).toMatch(/^Finished/);
    expect(contents(s)).toEqual(before);
  });
  test('the old tab in another order', () => {
    const s = shopWith([old(1), old(2), old(3)]);
    bringIn(s);
    const before = contents(s);
    oldTab(s, [old(3), old(1), old(2)]);
    bringIn(s);
    expect(contents(s)).toEqual(before);
  });
  test('orders of the new shop in between are left alone', () => {
    const s = shopWith([old(1), old(2)]);
    s.ctx.addRows_('Orders', [{ ref: 'TK-260109-AAAA', channel: 'website', total: 5, status: 'Placed' }]);
    bringIn(s);
    expect(s.rows('Orders')[0]).toMatchObject({ ref: 'TK-260109-AAAA', channel: 'website', total: 5 });
    expect(s.rows('Orders')).toHaveLength(3);
  });
});

describe('stops and faults', () => {
  const rows = Array.from({ length: 7 }, (_, i) => old(i + 1, i % 2 ? PAID : { Phone: phoneOf(2) }));
  const small = () => {
    const s = shopWith(rows);
    s.ctx.OLD_AT_ONCE_ = 2;
    s.ctx.addRows_('Customers', [{ phone: `+${phoneOf(4)}`, name: 'x', paidOrders: 0, netRevenue: 0 }]);
    return s;
  };
  const clean = small();
  const calls = probe(clean);
  bringIn(clean);
  const wanted = contents(clean);

  test('Google stops the run at any call, before or after it did its work: once more gives the same rows', () => {
    expect(newRows(clean)).toHaveLength(7);
    expect(calls.n).toBeGreaterThan(80);
    const seen = new Set();
    for (let n = 1; n <= calls.n; n += 9) { // n += 1 passed on 25 Dec, but holds the worker for minutes; vitest gives up after one
      for (const when of ['before', 'after']) {
        for (const kind of ['fault', 'end']) {
          const s = small();
          const before = contents(s);
          const p = probe(s);
          // 'end': the run is over, as after six minutes. Nothing works from then on, not even a window.
          p.hook = (c) => { if (c.n === n && c.when === when) { if (kind === 'fault') p.hook = null; else p.hook = () => { throw new Error('over'); }; throw new Error('away'); } };
          let text = '';
          try { text = bringIn(s); } catch { text = '(no window)'; }
          const at = `call ${n} ${when} ${kind}: ${text.slice(0, 60)}`;
          seen.add(text.slice(0, 20));
          if (/^Nothing was changed/.test(text)) expect(contents(s), at).toEqual(before);
          if (/^Finished/.test(text)) expect(contents(s), at).toEqual(wanted);
          p.hook = null;
          s.g.locked = false;
          expect(bringIn(s), at).toMatch(/^Finished\..*That is the same\./);
          expect(contents(s), at).toEqual(wanted);
        }
      }
    }
    expect([...seen].some((t) => t.startsWith('It stopped before'))).toBe(true);
  }, 240_000);
  test('the lock is busy: it says so, and once more finishes', () => {
    const s = small();
    s.g.refuseLock = 3;
    expect(bringIn(s)).toMatch(/^Not finished yet/);
    expect(bringIn(s)).toMatch(/^Finished/);
    expect(contents(s)).toEqual(wanted);
  });
  test('an order of the shop that comes in between two parts is kept', () => {
    const s = small();
    let came = false;
    s.g.fail.unlock = () => {
      if (came) return;
      came = true;
      s.g.locked = false;
      s.ctx.addRows_('Orders', [{ ref: 'TK-260110-AAAA', channel: 'website', total: 5 }]);
    };
    expect(bringIn(s)).toMatch(/^Finished/);
    expect(s.rows('Orders').map((r) => r.ref).sort()).toEqual([...rows.map((r) => r['Order Ref']), 'TK-260110-AAAA'].sort());
  });
  test('rows of OrderItems that belong to another content are named and stay', () => {
    const s = shopWith([old(1), old(2)]);
    s.ctx.addRows_('OrderItems', [{ ref: refOf(1), name: 'something else', qty: 1, lineTotal: 5 }]);
    expect(bringIn(s)).toMatch(/OrderItems has rows of this reference with other contents.*: row 2/);
    expect(newRows(s).map((r) => r.ref)).toEqual([refOf(2)]);
  });
  test('a row too many in Orders shows in the comparison', () => {
    const s = shopWith([old(1)]);
    bringIn(s);
    s.sheet('Orders').rows.push([...s.sheet('Orders').rows[1]]);
    expect(bringIn(s)).toMatch(/^Not everything fits\. 1 order in the old tab, together ₹400\. 1 is in Orders, together ₹800\. More than once in Orders: the reference of row 2\./);
  });
});

test('1,500 rows: parts of a few minutes, then right counts and sums', () => {
  const rows = Array.from({ length: 1500 }, (_, i) => old(i + 1, i % 3 ? { ...PAID, Phone: phoneOf(i % 900) } : {}));
  const s = shopWith(rows);
  s.g.fail.write = () => { s.g.now += 8000; }; // Google on a slow day
  let runs = 0;
  let text = '';
  do {
    const start = s.g.now;
    text = bringIn(s);
    expect(s.g.now - start).toBeLessThan(5.5 * MINUTE);
    runs++;
  } while (/^Not finished/.test(text) && runs < 10);
  expect(runs).toBeGreaterThan(1);
  expect(text).toMatch(/^Finished\. 1500 orders in the old tab, together ₹600000\. 1500 are in Orders, together ₹600000\. That is the same\./);
  expect(new Set(newRows(s).map((r) => r.ref)).size).toBe(1500);
  expect(s.rows('OrderItems')).toHaveLength(3000);
  const customers = s.rows('Customers');
  expect(new Set(customers.map((c) => c.phone)).size).toBe(customers.length);
  expect(customers.reduce((n, c) => n + c.paidOrders, 0)).toBe(1000);
  expect(customers.reduce((n, c) => n + c.netRevenue, 0)).toBe(400_000);
}, 120_000);

test('no name, phone, address, pincode or note in a window, the Log, an email or a fault', () => {
  const texts = [];
  const look = (s, ...answers) => {
    for (const item of ['tryOldOrders', 'bringInOldOrders']) {
      run(s, item, ...answers);
      texts.push(...s.g.dialogs.map((d) => d.title + d.text));
    }
    texts.push(JSON.stringify([s.rows('Log'), s.g.mail, s.g.console, s.g.toasts]));
  };
  const Note = 'private words';
  const bad = [old(1, { Note }), old(2, { ...PAID, Note }), old(2, { Note }), old(3, { Note, 'Order Ref': NAME }), old(4, { Note, Status: NAME }), old(5, { Note, Phone: NAME }), old(6, { Note, Timestamp: STREET }), old(7, { Note, Coupon: NAME }), old(8, { Items: STREET })];
  look(shopWith(bad), 'YES');
  const s = shopWith(bad);
  s.g.fail.write = () => { throw new Error(`${NAME} ${phoneOf(1)} ${STREET}`); };
  look(s, 'YES');
  const wrong = shopWith(bad, {}, HEAD.map((h) => (h === 'Name' ? NAME : h)));
  look(wrong, 'YES');
  expect(texts.length).toBeGreaterThan(8);
  for (const t of texts) for (const secret of [...personal, Note]) expect(t).not.toContain(secret);
});

test('a long list of rows is cut, with a count of the rest', () => {
  const text = tryOut(shopWith(Array.from({ length: 100 }, (_, i) => old(i + 1, { Phone: '' }))));
  expect(text).toMatch(/Left out: 100\n.*row 2, 3, .*, 41 and 60 more/);
  expect(text.length).toBeLessThan(1500);
});

test('somebody sorts Orders between two parts: nothing twice, nothing lost', () => {
  const s = shopWith(Array.from({ length: 6 }, (_, i) => old(i + 1)));
  s.ctx.OLD_AT_ONCE_ = 2;
  const done = during(s, 'LockService.getScriptLock', 'before', () => s.sheet('Orders').rows.push(...s.sheet('Orders').rows.splice(1).reverse()), 3);
  expect(bringIn(s)).toMatch(/^Finished/);
  expect(done.yet).toBe(true);
  expect(newRows(s).map((r) => r.ref).sort()).toEqual([1, 2, 3, 4, 5, 6].map(refOf));
});

describe('the comparison can say no', () => {
  const three = () => { const s = shopWith([old(1), old(2), old(3)]); expect(bringIn(s)).toMatch(/^Finished\./); return s; };
  test('a total changed in Orders', () => {
    const s = three();
    s.setCell('Orders', 1, 'total', 450);
    const text = bringIn(s);
    expect(text).toMatch(/^Not everything fits\. 3 orders in the old tab, together ₹1200\. 2 are in Orders, together ₹800\. 1 is NOT in Orders: row 3\./);
    expect(text).toMatch(/The same order, corrected in the new Sheet: leave it/);
    expect(s.rows('Orders')).toHaveLength(3);
  });
  test('a row left out without a total', () => {
    const s = shopWith([old(1), old(2, { 'To Pay (client)': '' })]);
    expect(bringIn(s)).toMatch(/^Not everything fits\. 2 orders in the old tab, together ₹400 and 1 without a total that can be read\. 1 is in Orders, together ₹400\. 1 is NOT in Orders: row 3\./);
  });
  test('only rows that stay out: it says so too', () => {
    expect(bringIn(shopWith([old(1, { Phone: '' })]))).toMatch(/^Nothing was changed: there is no order to bring in\.[\s\S]*Left out: 1/);
  });
  test('a row twice in the old tab is one order, also when both stay out', () => {
    expect(bringIn(shopWith([old(1), old(1)]))).toMatch(/^Finished\. 1 order in the old tab, together ₹400\. 1 is in Orders/);
    expect(bringIn(shopWith([old(1), old(2, { Phone: '' }), old(2, { Phone: '' })]))).toMatch(/2 orders in the old tab, together ₹800\. 1 is in Orders, together ₹400\. 1 is NOT in Orders: row 3, 4\./);
  });
  test('a row gone from Orders comes back', () => {
    const s = three();
    s.sheet('Orders').rows.splice(2, 1);
    expect(bringIn(s)).toMatch(/^Finished\. 3 orders/);
  });
});

describe('further on in the old tab', () => {
  const WORDS = { Placed: 'NEW', 'Payment claimed': 'CLAIMED PAID', Expired: 'EXPIRED', Paid: 'PAID', 'In making': 'MAKING', Shipped: 'SHIPPED', Delivered: 'DELIVERED', Cancelled: 'CANCELLED' };
  const steps = Object.keys(WORDS);
  test.each(steps)('each status against %s in Orders: named, never written', (is) => {
    for (const was of steps) {
      const s = shopWith([old(1)]);
      bringIn(s);
      s.setCell('Orders', 0, 'status', is);
      bringIn(s); // Customers is right now
      oldTab(s, [old(1, { Status: WORDS[was] })]);
      const before = contents(s);
      const line = `- ${was} there: row 2`;
      const isFurther = steps.indexOf(was) > steps.indexOf(is);
      for (const text of [tryOut(s), bringIn(s)]) expect(text.includes(line), `${was} against ${is}`).toBe(isFurther);
      expect(contents(s)).toEqual(before);
    }
  });
  test('a word that is not in the table', () => {
    const s = shopWith([old(1)]);
    bringIn(s);
    oldTab(s, [old(1, { Status: 'packed' })]);
    expect(tryOut(s)).toMatch(/- a word there that is not in the table: row 2/);
  });
});

describe('two customers with the same ref, minute and total', () => {
  const [a, b] = [old(1), old(1, { Name: 'Other Name', Phone: phoneOf(2) })];
  test('both new: both stay out', () => {
    const s = shopWith([a, b]);
    expect(tryOut(s)).toMatch(/Left out: 2/);
  });
  test('one is in Orders already: the other is named, in either order, and only that row', () => {
    for (const rows of [[a, b], [b, a]]) {
      const s = shopWith([a]);
      bringIn(s);
      oldTab(s, rows);
      const text = bringIn(s);
      expect(text).toMatch(new RegExp(`1 is NOT in Orders: row ${rows.indexOf(b) + 2}\\.`));
      expect(text).not.toMatch(/The same Order Ref/);
      expect(s.rows('Orders')).toHaveLength(1);
    }
  });
});

describe('a live formula', () => {
  test.each(HEAD)('in %s: the row stays out with a reason', (name) => {
    const row = old(1);
    const s = shopWith([{ ...row, [name]: formula('=IMPORTXML("http://x.example")', row[name]) }, old(2)]);
    expect(tryOut(s)).toMatch(/Left out: 1\n- A cell holds a formula.*: row 2\n/);
    bringIn(s);
    expect(newRows(s).map((r) => r.ref)).toEqual([refOf(2)]);
  });
  test('one that shows nothing in a row without anything else is named too', () => {
    expect(tryOut(shopWith([{ Note: formula('=IF(1,"")', '') }, old(1)]))).toMatch(/A cell holds a formula.*: row 2/);
  });
  test('in a column of her own it is what it shows', () => {
    const s = shopWith([old(1, { Mine: formula('=1+1', 2) })], {}, [...HEAD, 'Mine']);
    bringIn(s);
    expect(s.rows('Orders')[0].ownerNotes).toBe('Mine: 2');
  });
});

test('the window counts items kept as one text, and MISMATCH rows, before and after', () => {
  const s = shopWith([old(1), old(2, { Items: 'two rakhis' }), old(3, { 'Match?': 'MISMATCH' }), old(4, { Items: 'x', 'Match?': 'MISMATCH' })]);
  for (const text of [tryOut(s), bringIn(s)]) {
    expect(text).toMatch(/Items kept as one text: 2, row 3, 5\n/);
    expect(text).toMatch(/MISMATCH in the old shop, see ownerNotes: 2, row 4, 5/);
  }
});
