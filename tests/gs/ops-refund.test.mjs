// Fix round 2 of OPS-MENU part A, from the security review: one payment pays for one order, also after a refund (R-07).
import { describe, expect, test } from 'vitest';
import { HOUR, MINUTE, probe } from './harness.mjs';
import { all, at, customer, DAY, flip, ME, NEXT, OTHER, put, row, shop, start, UTR } from './owner-kit.mjs';

const SECOND = '600199999999';
const EM = 'EM000000000IN';
const choose = (s, ref, status) => s.edit('Orders', s.sheet('Orders').rows.findIndex((r) => r[0] === ref) + 1, 'status', [[status]]);
const job = (s, name) => {
  const n = s.g.mail.length;
  try { s.ctx[name](); } catch (err) { s.failed = err.message; }
  return s.g.mail.slice(n).map((m) => m[2]).join('\n\n');
};
/** Paid through the menu, then closed by hand. */
const closed = (status = 'Cancelled') => {
  const s = put(put(shop(), ME), NEXT, { phone: OTHER });
  start(s, 'markPaid', ME, UTR);
  choose(s, ME, status);
  return s;
};

describe('1. a refund is Cancelled with its number', () => {
  test('the number stays used, also for shipping, and the refusal says so', () => {
    for (const status of ['Cancelled', 'Expired']) {
      const s = closed(status);
      expect(start(s, 'markPaid', NEXT, UTR)).toMatch(new RegExp(`already used for ${ME}[\\s\\S]*also after a refund[\\s\\S]*Only if it was noted there by mistake`));
      job(s, 'dailyJob');
      job(s, 'nightlyJob');
      expect(start(s, 'markPaid', NEXT, UTR)).toContain(`already used for ${ME}`);
      expect([row(s, ME).paymentRef, row(s, NEXT).status]).toEqual([UTR, 'Placed']);
    }
  });
  test('the next morning it counts no more in Customers; another paid order of the phone still does; once', () => {
    const s = put(closed(), 'TK-260101-CCCC', { status: 'Paid', paymentRef: SECOND });
    s.seed('Customers', { phone: OTHER, name: 'Another', paidOrders: 7, netRevenue: 7 });
    job(s, 'dailyJob');
    expect(customer(s)).toMatchObject({ paidOrders: 1, netRevenue: 400 });
    expect(customer(s, 1)).toMatchObject({ paidOrders: 7, netRevenue: 7 });
    const before = JSON.stringify(s.rows('Customers'));
    let writes = 0;
    probe(s).hook = (c) => { if (/^Customers\.setValue/.test(c.name)) writes++; };
    s.g.now += DAY;
    job(s, 'dailyJob');
    expect([JSON.stringify(s.rows('Customers')), writes]).toEqual([before, 0]);
  });
  test('no customer row is made for it, and one phone in two rows is told until one is deleted', () => {
    const s = put(shop(), ME, { status: 'Cancelled', paymentRef: UTR });
    job(s, 'dailyJob');
    expect(s.rows('Customers')).toEqual([]);
    for (const paidOrders of [1, 1]) s.seed('Customers', { phone: '+919000000001', paidOrders });
    s.g.now += DAY;
    const text = job(s, 'dailyJob');
    expect(text).toMatch(new RegExp(`went wrong this morning[^\\n]*\\n- ${ME}: its phone is in two rows of Customers`));
    expect(text).not.toContain('9000000001');
    expect(s.rows('Log').at(-1).error).toBe('CUSTOMER_NOT_SET');
    s.sheet('Customers').rows.pop();
    s.g.now += DAY;
    job(s, 'dailyJob');
    expect(customer(s).paidOrders).toBe(0);
  });
  test('it makes no customer row, also when another order of the phone is paid; a typing slip in the status takes nothing away', () => {
    const s = put(put(shop(), ME, { status: 'Cancelled', paymentRef: UTR }), NEXT, { status: 'Paid', paymentRef: SECOND });
    job(s, 'dailyJob');
    expect(s.rows('Customers')).toEqual([]);
    const t = put(shop(), ME);
    start(t, 'markPaid', ME, UTR);
    t.setCell('Orders', 0, 'status', 'Shiped');
    job(t, 'dailyJob');
    expect(customer(t).paidOrders).toBe(1);
  });
  test('a fault there does not stop the email, and the next morning puts it right', () => {
    const s = closed();
    s.g.fail.write = (tab) => { if (tab === 'Customers') throw new Error('away'); };
    expect(job(s, 'dailyJob')).toContain('New orders');
    expect(s.failed).toContain('CUSTOMERS_FAILED');
    s.g.fail = {};
    s.g.now += DAY;
    job(s, 'dailyJob');
    expect(customer(s).paidOrders).toBe(0);
  });
  test('Customers sorted in that moment: the email names the cells and the next morning ends right', () => {
    const s = closed();
    s.seed('Customers', { phone: OTHER, name: 'Another', paidOrders: 0, netRevenue: 0 });
    const p = probe(s);
    p.hook = (c) => { if (c.when === 'before' && /^Customers\.setValue/.test(c.name)) { p.hook = null; const { rows } = s.sheet('Customers'); rows.push(...rows.splice(1).reverse()); } };
    const text = job(s, 'dailyJob');
    expect(text).toMatch(new RegExp(`- ${ME}: Customers was sorted[^\\n]*paidOrders[^\\n]*the next morning`));
    s.g.now += DAY;
    job(s, 'dailyJob');
    expect(s.rows('Customers').find((c) => c.phone === '+919000000001').paidOrders).toBe(0);
  });
  test('the night: Cancelled is quiet, Expired is named with a step for a refund too', () => {
    expect(job(closed(), 'nightlyJob')).toBe('');
    const s = closed('Expired');
    expect(job(s, 'nightlyJob')).toMatch(new RegExp(`^A payment number on an order that is not paid[^\\n]*sent the money back, set it to Cancelled[^\\n]*\\n- ${ME}`));
    choose(s, ME, 'Cancelled');
    expect(job(s, 'nightlyJob')).toBe('');
  });
  test('the morning: "I\'ve paid" pressed after the refund names the payment; Expired with a number is not "nobody paid"', () => {
    const s = closed();
    s.g.now += HOUR;
    s.setCell('Orders', 0, 'claimedAt', at(HOUR));
    put(s, 'TK-260101-CCCC', { status: 'Cancelled', claimedAt: at(HOUR) });
    const lines = job(s, 'dailyJob').split('\n');
    expect(lines.find((l) => l.startsWith(`- ${ME}, `))).toMatch(/A payment is noted in its row already: if you sent it back, do not send it again$/);
    expect(lines.find((l) => l.startsWith('- TK-260101-CCCC, '))).not.toContain('noted');
    const t = closed('Expired');
    t.g.now += MINUTE;
    expect(job(t, 'dailyJob')).not.toContain('nobody paid');
  });
  test('Undo says what it is for, before anything changes, and from Cancelled points nobody to it for a refund', () => {
    const s = put(shop(), ME);
    start(s, 'markPaid', ME, UTR);
    start(s, 'undoMarkPaid', ME, 'NO');
    expect(s.g.dialogs[0].text).toMatch(/Undo is only for a payment that was noted by mistake[\s\S]*sent it back[\s\S]*No[\s\S]*Cancelled/);
    choose(s, ME, 'Cancelled');
    expect(start(s, 'undoMarkPaid', ME)).toMatch(/After a refund there is nothing to undo/);
  });
});

describe('2. Mark paid on an order that has a number and is not paid', () => {
  const back = (over) => put(shop(), ME, { status: 'Cancelled', paymentRef: UTR, ...over });
  test('the window shows it, another number is refused and names Undo, the same one goes through', () => {
    for (const status of ['Placed', 'Payment claimed', 'Expired', 'Cancelled']) {
      const s = back({ status });
      const before = all(s);
      const text = start(s, 'markPaid', ME, SECOND);
      expect(s.g.dialogs[0].text).toContain(`already has the payment "${UTR}"`);
      expect(text).toMatch(new RegExp(`^Nothing was changed: ${ME} already has the payment "${UTR}"[\\s\\S]*set it to Paid, choose Undo Mark paid[\\s\\S]*new order`));
      expect(all(s)).toBe(before);
      expect(start(s, 'markPaid', ME, UTR)).toBe(`${ME} is Paid.`);
      expect(customer(s).paidOrders).toBe(1);
    }
  });
  test('the same payment in other words goes through; one of two numbers, cash for a number, or a number for cash do not', () => {
    for (const [old, typed, isSame] of [[`UTR ${UTR}`, UTR, true], [Number(UTR), UTR, true], ['cash', 'CASH', true], ['bank axisn52026010112345', 'bank AXISN52026010112345', true], [`${UTR} ${SECOND}`, UTR, false], [UTR, 'cash', false], ['cash', UTR, false], ['bank', 'cash', false], ['paid at home', 'cash', false]]) {
      const s = back({ paymentRef: old });
      start(s, 'markPaid', ME, typed);
      expect(row(s, ME).status, `${old} / ${typed}`).toBe(isSame ? 'Paid' : 'Cancelled');
    }
  });
  test('a number that came while the window was open counts too; the way of the refusal works', () => {
    const s = put(shop(), ME);
    expect(start(s, 'markPaid', ME, () => (s.setCell('Orders', 0, 'paymentRef', UTR), SECOND))).toContain(`already has the payment "${UTR}"`);
    choose(s, ME, 'Paid');
    start(s, 'undoMarkPaid', ME, 'YES');
    expect(start(s, 'markPaid', ME, SECOND)).toBe(`${ME} is Paid.`);
  });
});

describe('3. a copied or pasted row cannot ship on the payment of another order', () => {
  for (const [what, cell] of [['copied', UTR], ['in other words', `bank UTR ${UTR}`]])
    for (const status of ['Paid', 'In making'])
      test(`${what}, ${status}: Mark shipped and "already Paid" are refused until one is undone`, () => {
        const s = put(put(shop(), ME, { status: 'Cancelled', paymentRef: UTR }), NEXT, { status, paymentRef: cell });
        const before = all(s);
        for (const text of [start(s, 'markShipped', NEXT, '', EM), start(s, 'markPaid', NEXT)]) {
          expect(text).toMatch(new RegExp(`^Nothing was changed: this payment number is already used for ${ME}[\\s\\S]*${NEXT}`));
          expect(all(s)).toBe(before);
        }
        choose(s, NEXT, 'Paid');
        start(s, 'undoMarkPaid', NEXT, 'YES');
        start(s, 'markPaid', NEXT, SECOND);
        expect(start(s, 'markShipped', NEXT, '', EM)).toContain('is Shipped');
      });
  test('pasted while the window was open; and cash on two orders ships', () => {
    const s = put(put(shop(), ME, { status: 'Shipped', paymentRef: UTR }), NEXT, { status: 'Paid', paymentRef: SECOND });
    expect(start(s, 'markShipped', NEXT, '', () => (s.setCell('Orders', 1, 'paymentRef', UTR), EM))).toContain(`already used for ${ME}`);
    const t = put(put(shop(), ME, { status: 'Shipped', paymentRef: 'cash' }), NEXT, { status: 'Paid', paymentRef: 'cash' });
    expect(start(t, 'markShipped', NEXT, '', EM)).toContain('is Shipped');
  });
  test('both owners at once: the second hears "already Paid" only when the number is its own', () => {
    const s = put(put(shop(), ME, { status: 'Delivered', paymentRef: UTR }), NEXT);
    const text = start(s, 'markPaid', NEXT, () => (s.setCell('Orders', 1, 'status', 'Paid'), s.setCell('Orders', 1, 'paymentRef', UTR), SECOND));
    expect(text).toContain(`already used for ${ME}`);
  });
});

test("4. the customer's own phone is no payment number, and the window says why", () => {
  for (const phone of ['+919000000001', 9000000001, '09000000001'])
    for (const typed of ['919000000001', '+91 90000 00001', 'UTR 919000000001', 'bank 9000000001']) {
      const s = put(shop(), ME, { phone });
      const before = all(s);
      start(s, 'markPaid', ME, typed, null);
      expect(s.g.dialogs, typed).toHaveLength(2);
      expect(s.g.dialogs[1].text, typed).toMatch(/^That is the phone number of this customer/);
      expect(all(s)).toBe(before);
    }
  const s = put(shop(), ME, { phone: '' });
  start(s, 'markPaid', ME, '919000000001');
  expect(row(s, ME).status).toBe('Paid');
});

test('5. a reference typed by hand in Requests does not reach the email', () => {
  const ref = 'Asha 12 Sample Street';
  const s = put(shop(), ref, { status: 'Expired' });
  for (const id of ['RQ-260101-AAAA', 'RQ-260101-BBBB']) s.seed('Requests', { id, status: 'Quoted', orderRef: ref });
  const text = job(s, 'dailyJob');
  expect(text).toContain('- the order in Requests, row 2 is in two rows of Requests');
  expect(text).not.toMatch(/Asha|Street/);
  const t = put(put(shop(), ref, { status: 'Cancelled', paymentRef: UTR }), ME);
  for (const paidOrders of [1, 1]) t.seed('Customers', { phone: '+919000000001', paidOrders });
  expect(job(t, 'dailyJob')).toMatch(/- the order in row 2: its phone is in two rows/);
});

test('flip: a sort while the shipping window was open does not make a row its own double', () => {
  const s = put(put(shop(), ME, { status: 'Paid', paymentRef: UTR }), NEXT, { status: 'Paid', paymentRef: SECOND });
  expect(start(s, 'markShipped', ME, '', () => (flip(s), EM))).toContain('is Shipped');
});
