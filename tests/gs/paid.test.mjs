// Mark paid (OPS-MENU, R-07, R-29): the only way to `Paid` with a number, and the only change to Customers.
import { describe, expect, test } from 'vitest';
import { during, HOUR, MINUTE, NOON, probe } from './harness.mjs';
import { all, at, customer, drop, flip, ME, NEXT, put, row, select, shop, start, OTHER, UTR } from './owner-kit.mjs';

const pay = (s, ref, ...answers) => start(s, 'markPaid', ref, ...answers);
const MOVED = ['status', 'statusAt', 'claimedAt', 'paidAt', 'paymentRef'];

describe('what it shows and writes', () => {
  for (const status of ['Placed', 'Payment claimed', 'Expired', 'Cancelled']) {
    test(`from ${status}: one row changes, and only its payment cells`, () => {
      const s = put(put(shop(), NEXT, { phone: OTHER }), ME, { status, claimedAt: at(-MINUTE) });
      const [before, other] = [row(s, ME), row(s, NEXT)];
      const text = pay(s, ME, UTR);
      expect(s.g.dialogs[0].text).toMatch(new RegExp(`${ME}[\\s\\S]*Sample Customer[\\s\\S]*\u20b9519`));
      expect(text).toMatch(new RegExp(`^${ME} is Paid`));
      expect(row(s, ME)).toEqual({ ...before, status: 'Paid', statusAt: at(0), paidAt: at(0), paymentRef: UTR });
      expect(row(s, NEXT)).toEqual(other);
      expect(customer(s)).toMatchObject({ phone: '+919000000001', name: 'Sample Customer', paidOrders: 1, netRevenue: 400, lastOrderAt: at(-HOUR), firstOrderAt: at(-HOUR), channelFirst: 'website' });
    });
  }
  test('the number as people copy it, cash and bank', () => {
    const cases = { ' 6001 1234 5678 ': UTR, '6001-1234-5678': UTR, CASH: 'cash', ' bank ': 'bank', 'Bank axisn 52026010112345': 'bank AXISN52026010112345' };
    for (const [typed, saved] of Object.entries(cases)) {
      const s = put(shop(), ME);
      pay(s, ME, typed);
      expect(row(s, ME).paymentRef, typed).toBe(saved);
    }
  });
  test('anything else is asked again with the reason, and Cancel changes nothing', () => {
    for (const typed of ['', '12345', `${UTR}9`, 'T2601011234567890123456', 'paid', '=1+1', 'bank 12', 'cash 5', '9000000001']) {
      const s = put(shop(), ME);
      const before = all(s);
      pay(s, ME, typed, null);
      expect(s.g.dialogs, typed).toHaveLength(2);
      expect(s.g.dialogs[1].text, typed).toMatch(/12 digits/);
      expect(all(s), typed).toBe(before);
    }
  });
  test('no order selected: it asks for the reference, and takes it in small letters', () => {
    const s = put(shop(), ME);
    pay(s, null, ` ${ME.toLowerCase()} `, UTR);
    expect(row(s, ME).status).toBe('Paid');
    for (const active of [{ tab: 'Orders', row: 1 }, { tab: 'Orders', row: 2, rows: 2 }, { tab: 'Log', row: 2 }]) {
      s.g.active = active;
      s.g.answers = ['TK-260101-ZZZZ'];
      s.g.dialogs.length = 0;
      s.ctx.markPaid();
      expect(s.g.dialogs[0].text).toMatch(/reference/i);
      expect(s.g.dialogs[1].text).toMatch(/no order with this reference/i);
    }
  });
});

describe('what it refuses, with nothing changed', () => {
  const refused = (over, answers, words, more = () => {}) => {
    const s = put(shop(), ME, over);
    more(s);
    const before = all(s);
    expect(pay(s, ME, ...answers)).toMatch(words);
    expect(all(s)).toBe(before);
    return s;
  };
  test('R-07: a number that is on another order, however it stands in the cell', () => {
    for (const cell of [UTR, Number(UTR), '6001 1234 5678'])
      refused({}, [UTR], new RegExp(`already used for ${NEXT}`), (s) => put(s, NEXT, { status: 'Cancelled', paymentRef: cell }));
    refused({}, [UTR], /also after a refund/, (s) => put(s, NEXT, { status: 'Cancelled', paymentRef: UTR }));
    refused({}, ['012345678901'], new RegExp(NEXT), (s) => put(s, NEXT, { paymentRef: 12345678901 }));
    refused({}, ['bank AXISN52026010112345'], new RegExp(NEXT), (s) => put(s, NEXT, { paymentRef: 'axisn52026010112345' }));
  });
  test('cash and bank may be on many orders', () => {
    for (const word of ['cash', 'bank']) {
      const s = put(put(shop(), NEXT, { status: 'Paid', paymentRef: word }), ME);
      pay(s, ME, word);
      expect(row(s, ME).status).toBe('Paid');
    }
  });
  test('another status, amounts that do not add up, and two rows with one reference', () => {
    for (const status of ['shiped', 'paid', '']) refused({ status }, [UTR], /not on the list/);
    for (const over of [{ total: 419 }, { total: '519' }, { total: '' }, { discount: 0 }, { delivery: '' }]) refused(over, [UTR], /do not add up/);
    refused({}, [UTR], /two rows/, (s) => put(s, ME));
  });
  test('the total or the status changed while the window was open', () => {
    for (const [column, value, words] of [['total', 1, /add up/], ['status', 'shiped', /not on the list/]]) {
      const s = put(shop(), ME);
      const text = pay(s, ME, () => (s.setCell('Orders', 0, column, value), UTR));
      expect(text).toMatch(words);
      expect(row(s, ME).paidAt).toBe('');
    }
    const s = put(shop(), ME);
    expect(pay(s, ME, () => (s.setCell('Orders', 0, 'total', 419), s.setCell('Orders', 0, 'delivery', -11), UTR))).toMatch(/total changed|add up/);
    expect(row(s, ME).paidAt).toBe('');
  });
  test('a busy Sheet, a missing tab, and Google away before the write', () => {
    refused({}, [UTR], /^Nothing was changed.*busy/i, (s) => (s.g.refuseLock = 1));
    refused({}, [UTR], /^Nothing was changed/, (s) => { s.sheet('Orders').rows[0][3] = 'moved'; });
    refused({}, [UTR], /was not changed. If the tab/, (s) => { s.g.fail.write = () => { throw new Error('away'); }; });
  });
});

describe('R-29: Customers counts an order once', () => {
  test('twice in a row, and set back by hand: only the same number goes through', () => {
    const s = put(shop(), ME);
    pay(s, ME, UTR);
    const before = all(s);
    expect(pay(s, ME, '600199999999')).toMatch(/already Paid/);
    expect(all(s)).toBe(before);
    s.setCell('Orders', 0, 'status', 'Placed');
    expect(pay(s, ME, '600199999999')).toContain(`already has the payment "${UTR}"`);
    pay(s, ME, UTR);
    expect(customer(s)).toMatchObject({ paidOrders: 1, netRevenue: 400 });
    expect(row(s, ME)).toMatchObject({ status: 'Paid', paymentRef: UTR });
  });
  test('two owners at once: the second one is told, and nothing is counted twice', () => {
    const s = put(shop(), ME);
    let inner = '';
    const outer = pay(s, ME, () => {
      const answers = s.g.answers;
      s.g.answers = ['600199999999'];
      s.ctx.markPaid();
      inner = s.g.dialogs.at(-1).text;
      s.g.answers = answers;
      return UTR;
    });
    expect(inner).toMatch(/is Paid/);
    expect(outer).toMatch(/already Paid/);
    expect(row(s, ME).paymentRef).toBe('600199999999');
    expect(customer(s)).toMatchObject({ paidOrders: 1, netRevenue: 400 });
  });
  test('several orders of one phone, also typed another way; cancelled and unpaid ones do not count', () => {
    const s = put(put(put(put(shop(), 'OWN-1', { phone: 9000000001, status: 'Delivered', itemsSubtotal: 200, discount: 0, name: 'Old Name', createdAt: at(-50 * HOUR) }), NEXT, { status: 'Cancelled', paymentRef: '600100000000' }), 'TK-260101-CCCC', {}), ME, { name: 'New Name' });
    s.seed('Customers', { phone: '+919000000001', name: 'Old Name', firstOrderAt: at(-99 * HOUR), paidOrders: 1, netRevenue: 200, channelFirst: 'whatsapp' });
    pay(s, ME, UTR);
    expect(s.rows('Customers')).toEqual([{ phone: '+919000000001', name: 'New Name', firstOrderAt: at(-99 * HOUR), paidOrders: 2, netRevenue: 600, lastOrderAt: at(-HOUR), channelFirst: 'whatsapp' }]);
  });
  test('a fault or a busy Sheet at the customer row: the order is Paid, the text says so, and once more puts it right', () => {
    for (const spoil of [(s) => { s.g.fail.write = (tab) => { if (tab === 'Customers') throw new Error('away'); }; }]) {
      const s = put(shop(), ME);
      spoil(s);
      expect(pay(s, ME, UTR)).toMatch(/is Paid[\s\S]*choose Mark paid once more/);
      expect(s.rows('Customers')).toEqual([]);
      s.g.fail = {};
      expect(pay(s, ME)).toMatch(/already Paid/);
      expect(customer(s)).toMatchObject({ paidOrders: 1, netRevenue: 400 });
    }
  });
  test('a phone in two rows of Customers, and an order without a phone', () => {
    const s = put(shop(), ME);
    for (const name of ['A', 'B']) s.seed('Customers', { phone: '+919000000001', name, paidOrders: 0 });
    expect(pay(s, ME, UTR)).toMatch(/two rows of Customers/);
    expect(s.rows('Customers').map((c) => c.paidOrders)).toEqual([0, 0]);
    const t = put(shop(), ME, { phone: '' });
    expect(pay(t, ME, 'cash')).toMatch(/no phone/);
    expect(t.rows('Customers')).toEqual([]);
  });
});

describe('a quote', () => {
  const quote = (s, id, over) => s.seed('Requests', { id, status: 'Quoted', orderRef: ME, ...over });
  test('its request becomes Accepted, also past its last day, and no other request changes', () => {
    for (const status of ['Quoted', 'Expired']) {
      const s = put(shop(), ME, { quoteValidUntil: '2025-12-01', status: 'Expired' });
      quote(s, 'RQ-260101-BBBB', { orderRef: NEXT });
      quote(s, 'RQ-260101-AAAA', { status });
      pay(s, ME, UTR);
      expect(s.rows('Requests').map((r) => r.status)).toEqual(['Quoted', 'Accepted']);
    }
  });
  test('a fault there is told, and the order stays Paid', () => {
    const s = put(shop(), ME, { quoteValidUntil: '2026-01-05' });
    quote(s, 'RQ-260101-AAAA');
    s.g.fail.write = (tab) => { if (tab === 'Requests') throw new Error('away'); };
    expect(pay(s, ME, UTR)).toMatch(/is Paid[\s\S]*Requests/);
    expect(row(s, ME).status).toBe('Paid');
  });
});

describe('the row moves at the moment of the write', () => {
  const pair = () => put(put(shop(), ME), NEXT, { phone: OTHER });
  test('sorted or deleted before the last look: the right row, or nothing', () => {
    const s = pair();
    during(s, 'Orders.setValues', 'after', () => flip(s));
    expect(pay(s, ME, UTR)).toMatch(/is Paid/);
    const t = pair();
    const before = row(t, NEXT);
    expect(pay(t, ME, () => (drop(t, ME), UTR))).toMatch(/no order with this reference/i);
    expect(row(t, NEXT)).toEqual(before);
  });
  test('in the moment itself: the text is true, names every cell, and Customers is not touched', () => {
    for (const move of [flip, (s) => drop(s, ME)]) {
      const s = pair();
      during(s, 'Orders.setValues', 'before', () => move(s));
      const text = pay(s, ME, UTR);
      expect(text).toMatch(/Version history/);
      for (const column of MOVED) expect(text).toContain(column);
      expect(text).not.toMatch(/is Paid/);
      expect(s.rows('Customers')).toEqual([]);
    }
  });
});

test('a fault at any single call: the last text is true, nothing is counted twice, and the next try ends well', () => {
  const count = (() => { const s = put(shop(), ME); const p = probe(s); pay(s, ME, UTR); return p.n; })();
  expect(count).toBeGreaterThan(20);
  for (const when of ['before', 'after']) {
    for (let k = 1; k <= count; k++) {
      const s = put(shop(), ME);
      const p = probe(s);
      p.hook = (c) => { if (c.n !== k || c.when !== when) return; if (/\.(tryLock|releaseLock)$/.test(c.name)) s.g.locked = false; // Google lets go of it at the next dialog
        throw new Error('Google is away'); };
      const about = () => `${when} call ${k}: ${p.calls[k - 1]}`;
      let text = '';
      try { text = pay(s, ME, UTR); } catch { /* the dialog itself */ }
      const isPaid = row(s, ME).status === 'Paid';
      if (/^Nothing was changed/.test(text)) expect(isPaid, about()).toBe(false);
      if (new RegExp(`^${ME} is Paid`).test(text)) expect(isPaid, about()).toBe(true);
      if (isPaid && !/once more|could not be seen/.test(text) && text) expect(customer(s)?.paidOrders, about()).toBe(1);
      p.hook = null;
      s.g.now += MINUTE;
      pay(s, ME, UTR);
      expect(row(s, ME), about()).toMatchObject({ status: 'Paid', paymentRef: UTR });
      expect(s.rows('Customers'), about()).toHaveLength(1);
      expect(customer(s), about()).toMatchObject({ paidOrders: 1, netRevenue: 400 });
      expect(s.g.locked).toBe(false);
    }
  }
});

test('a claim that waits for the lock finds Paid and changes nothing', () => {
  const s = put(shop(), ME);
  pay(s, ME, UTR);
  const before = row(s, ME);
  const claim = { v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref: ME, claimToken: s.ctx.token_('claim', ME, '') } };
  expect(s.post(claim).data).toEqual({ status: 'Paid' });
  expect(row(s, ME)).toEqual(before);
  expect(NOON).toBe(s.g.now);
  select(s, ME);
});
