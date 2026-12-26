// Fix round 3 of OPS-MENU part A: each "do this first" of the windows, the night and the README, followed once from every
// status to the end. The expected results are the owner's words, not the conditions of the script.
import { describe, expect, test } from 'vitest';
import { HOUR, probe } from './harness.mjs';
import { all, at, customer, DAY, ME, NEXT, OTHER, put, row, shop, start, UTR } from './owner-kit.mjs';

const RIGHT = '600199999999';
const EM = 'EM000000000IN';
const PAID = ['Paid', 'In making', 'Shipped', 'Delivered'];
const OPEN = ['Placed', 'Payment claimed'];
const CLOSED = ['Expired', 'Cancelled'];
const choose = (s, ref, status) => s.edit('Orders', s.sheet('Orders').rows.findIndex((r) => r[0] === ref) + 1, 'status', [[status]]);
const job = (s, name) => {
  const n = s.g.mail.length;
  s.ctx[name]();
  return s.g.mail.slice(n).map((m) => m[2]).join('\n\n');
};
/** An order as it is in that status, with the times it got on its way there. */
const times = (status) => ({
  status,
  ...(status === 'Payment claimed' ? { claimedAt: at(-HOUR) } : {}),
  ...(PAID.includes(status) ? { paidAt: at(-5 * HOUR) } : {}),
  ...(['Shipped', 'Delivered'].includes(status) ? { shippedAt: at(-3 * HOUR), courier: 'India Post Speed Post', consignment: EM } : {}),
  ...(status === 'Delivered' ? { deliveredAt: at(-2 * HOUR) } : {}),
});
/** Does what the text says for this order, and nothing else: to Paid, Undo, its right payment if it has one, and the status back. */
const follow = (s, text, ref, right) => {
  const mine = text.split(/(?<=\.)\s+(?=If it is in )/).find((t) => t.includes(`set ${ref} to Paid`) || t.includes(`select ${ref},`));
  expect(mine, text).toContain('choose Undo Mark paid');
  if (mine.includes(`set ${ref} to Paid`)) choose(s, ref, 'Paid');
  const undone = start(s, 'undoMarkPaid', ref, 'YES');
  expect(undone).toMatch(/ again, without a payment number/);
  if (right) expect(start(s, 'markPaid', ref, right)).toMatch(new RegExp(`^${ref} is Paid`));
  const back = /set it back to "([^"]+)"/.exec(mine)?.[1];
  if (back) choose(s, ref, back);
  return undone;
};

describe('a number noted on the wrong order, from every status of that order', () => {
  for (const status of [...PAID, ...OPEN, ...CLOSED])
    test(status, () => {
      const s = put(put(shop(), ME, { ...times(status), paymentRef: UTR }), NEXT, { phone: OTHER });
      const was = row(s, ME);
      const text = start(s, 'markPaid', NEXT, UTR);
      follow(s, text, ME, PAID.includes(status) ? RIGHT : null);
      expect(row(s, ME)).toMatchObject({ status, paymentRef: PAID.includes(status) ? RIGHT : '', consignment: was.consignment });
      expect(JSON.stringify(row(s, ME).shippedAt)).toBe(JSON.stringify(was.shippedAt)); // toMatchObject takes any two dates as equal
      expect(start(s, 'markPaid', NEXT, UTR)).toBe(`${NEXT} is Paid.`);
      // A parcel that is on its way is not sent a second time.
      if (was.shippedAt) expect(start(s, 'markShipped', ME, '', 'EM999999999IN')).toMatch(/already Shipped|works only from/);
      expect(row(s, ME).consignment).toBe(was.consignment);
      s.g.now += DAY;
      job(s, 'dailyJob');
      expect(s.rows('Customers').filter((c) => c.phone === '+919000000001').reduce((n, c) => n + c.paidOrders, 0)).toBe(PAID.includes(status) ? 1 : 0);
      expect(job(s, 'nightlyJob')).toBe('');
    });
});

describe('the double is this order itself, from Paid and In making', () => {
  for (const status of ['Paid', 'In making'])
    test(status, () => {
      const s = put(put(shop(), ME, { ...times('Delivered'), paymentRef: UTR }), NEXT, { phone: OTHER, ...times(status), paymentRef: UTR });
      follow(s, start(s, 'markShipped', NEXT, '', EM), NEXT, RIGHT);
      expect(row(s, NEXT)).toMatchObject({ status, paymentRef: RIGHT });
      expect(start(s, 'markShipped', NEXT, '', EM)).toContain('is Shipped');
    });
});

describe('Undo chosen from another status', () => {
  for (const status of ['In making', 'Shipped', 'Delivered', ...OPEN, ...CLOSED])
    test(status, () => {
      const s = put(shop(), ME, { ...times(status), paymentRef: UTR });
      const text = start(s, 'undoMarkPaid', ME);
      expect(text).toContain(`${ME} is "${status}"`);
      const undone = follow(s, text, ME, PAID.includes(status) ? RIGHT : null);
      expect(row(s, ME).status).toBe(status);
      if (['Shipped', 'Delivered'].includes(status)) expect(undone).toMatch(/shipped already, so do not send it again: after Mark paid, set the status back to Shipped or Delivered\./);
      else expect(undone).not.toContain('shipped');
    });
  test('Shipped, Undo, Mark paid: the last text of both says that it was shipped; so does choosing Mark paid again', () => {
    const s = put(shop(), ME, { ...times('Shipped'), paymentRef: UTR });
    choose(s, ME, 'Paid');
    const texts = [start(s, 'undoMarkPaid', ME, 'YES'), start(s, 'markPaid', ME, RIGHT), start(s, 'markPaid', ME)];
    for (const text of texts) expect(text).toMatch(/It was shipped already, so do not send it again[^\n]*set the status back to Shipped or Delivered/);
    choose(s, ME, 'Shipped');
    expect(row(s, ME)).toMatchObject({ status: 'Shipped', shippedAt: at(-3 * HOUR), consignment: EM, paymentRef: RIGHT });
    expect(start(s, 'markPaid', ME)).not.toContain('do not send');
  });
});

describe('another number for an order that has one, from every unpaid status', () => {
  for (const status of [...OPEN, ...CLOSED])
    test(status, () => {
      const s = put(shop(), ME, { ...times(status), paymentRef: UTR });
      expect(start(s, 'markPaid', ME, RIGHT)).toMatch(/set it to Paid, choose Undo Mark paid, then Mark paid again/);
      choose(s, ME, 'Paid');
      start(s, 'undoMarkPaid', ME, 'YES');
      expect(start(s, 'markPaid', ME, RIGHT)).toBe(`${ME} is Paid.`);
      expect([row(s, ME).paymentRef, customer(s).paidOrders]).toEqual([RIGHT, 1]);
    });
  test('two numbers in the cell: both typed go through, one alone or another pair does not', () => {
    const both = `${UTR} ${RIGHT}`;
    for (const [typed, isPaid] of [[both, true], [`${RIGHT}, ${UTR}`, true], [UTR, false], [`${UTR} 600188888888`, false], [`${both} 600188888888`, false]]) {
      const s = put(shop(), ME, { status: 'Cancelled', paymentRef: both });
      start(s, 'markPaid', ME, typed, null);
      expect([row(s, ME).status, row(s, ME).paymentRef], typed).toEqual([isPaid ? 'Paid' : 'Cancelled', both]);
    }
    const t = put(put(shop(), ME, { status: 'Cancelled', paymentRef: both }), NEXT, { status: 'Paid', paymentRef: RIGHT });
    expect(start(t, 'markPaid', ME, both)).toContain(`already used for ${NEXT}`);
  });
});

describe('a cancelled order is never counted, and a payment that came stays used', () => {
  for (const status of PAID)
    for (const by of ['the menu', 'hand'])
      test(`paid by ${by}, then ${status}, refunded as the README says`, () => {
        const s = put(put(shop(), ME), NEXT, { phone: OTHER });
        if (by === 'the menu') start(s, 'markPaid', ME, UTR);
        else choose(s, ME, 'Paid');
        if (status !== 'Paid') choose(s, ME, status);
        if (row(s, ME).paymentRef === '') start(s, 'markPaid', ME, UTR); // "paymentRef empty? Choose Mark paid first"
        choose(s, ME, 'Cancelled');
        s.g.now += DAY;
        job(s, 'dailyJob');
        expect([customer(s).paidOrders, customer(s).netRevenue]).toEqual([0, 0]);
        expect(job(s, 'nightlyJob')).toBe('');
        expect(start(s, 'markPaid', NEXT, UTR)).toContain(`already used for ${ME}`);
      });
  test('paid by hand and cancelled without a number: not counted either, and the night leads to the number', () => {
    for (const hand of ['Paid', 'Delivered']) {
      const s = put(put(put(shop(), ME), 'TK-260101-CCCC'), NEXT, { phone: OTHER });
      choose(s, ME, hand);
      start(s, 'markPaid', 'TK-260101-CCCC', RIGHT); // counts all paid orders of the phone, ME too
      expect(customer(s).paidOrders).toBe(2);
      choose(s, ME, 'Cancelled');
      s.g.now += DAY;
      job(s, 'dailyJob');
      expect([customer(s).paidOrders, customer(s).netRevenue], hand).toEqual([1, 400]);
      if (hand !== 'Paid') continue; // no trace of a payment is left to name
      const title = job(s, 'nightlyJob');
      expect(title).toMatch(new RegExp(`^Cancelled after it was paid, without a payment number\\.[^\\n]*\\n- ${ME}`));
      // The money came: Mark paid, then Cancelled again.
      start(s, 'markPaid', ME, UTR);
      choose(s, ME, 'Cancelled');
      expect(job(s, 'nightlyJob')).toBe('');
      expect(start(s, 'markPaid', NEXT, UTR)).toContain(`already used for ${ME}`);
    }
  });
  test('paid by hand, then closed as Expired: not counted either', () => {
    const s = put(put(shop(), ME), 'TK-260101-CCCC');
    choose(s, ME, 'Paid');
    start(s, 'markPaid', 'TK-260101-CCCC', RIGHT);
    choose(s, ME, 'Expired');
    s.g.now += DAY;
    job(s, 'dailyJob');
    expect(customer(s).paidOrders).toBe(1);
  });
  test('it never came: Paid, Undo, Cancelled again ends the line; orders of the old shop have no number', () => {
    const s = put(shop(), ME);
    choose(s, ME, 'Paid');
    choose(s, ME, 'Cancelled');
    expect(job(s, 'nightlyJob')).toMatch(/It never came: set the status to Paid, choose Undo Mark paid, then set it back to Cancelled/);
    choose(s, ME, 'Paid');
    start(s, 'undoMarkPaid', ME, 'YES');
    choose(s, ME, 'Cancelled');
    expect(job(s, 'nightlyJob')).toBe('');
    expect(job(put(shop(), ME, { status: 'Cancelled', paidAt: at(0), channel: 'legacy' }), 'nightlyJob')).toBe('');
  });
});

describe('the lines of the night', () => {
  test('one number on two orders, the wrong one in every status', () => {
    for (const status of [...PAID, ...OPEN, ...CLOSED]) {
      const s = put(put(shop(), ME, { status: 'Paid', paidAt: at(0), paymentRef: UTR }), NEXT, { phone: OTHER, ...times(status), paymentRef: UTR });
      expect(job(s, 'nightlyJob'), status).toMatch(/One payment number on two orders\.[^\n]*Set the other one to Paid, choose Undo Mark paid, and Mark paid if it has a payment of its own\. Then set back the status it had/);
      choose(s, NEXT, 'Paid');
      start(s, 'undoMarkPaid', NEXT, 'YES');
      if (PAID.includes(status)) start(s, 'markPaid', NEXT, RIGHT);
      if (row(s, NEXT).status !== status) choose(s, NEXT, status);
      expect(row(s, NEXT).status).toBe(status);
      expect(job(s, 'nightlyJob'), status).toBe('');
    }
  });
  test('a number on an order that is not paid: paid, sent back, or a mistake', () => {
    for (const status of [...OPEN, 'Expired'])
      for (const way of ['paid', 'sent back', 'mistake']) {
        const s = put(shop(), ME, { ...times(status), paymentRef: UTR });
        expect(job(s, 'nightlyJob')).toMatch(/^A payment number on an order that is not paid/);
        if (way === 'paid') start(s, 'markPaid', ME, UTR);
        if (way === 'sent back') choose(s, ME, 'Cancelled');
        if (way === 'mistake') {
          choose(s, ME, 'Paid');
          start(s, 'undoMarkPaid', ME, 'YES');
          if (row(s, ME).status !== status) choose(s, ME, status);
        }
        expect(row(s, ME), `${status} ${way}`).toMatchObject(way === 'mistake' ? { status, paymentRef: '' } : { paymentRef: UTR });
        expect(job(s, 'nightlyJob'), `${status} ${way}`).toBe('');
      }
  });
  test('paid without a number, from every paid status', () => {
    for (const status of PAID) {
      const s = put(shop(), ME, times(status));
      expect(job(s, 'nightlyJob')).toMatch(/^Paid without a payment number\. Choose Mark paid/);
      start(s, 'markPaid', ME, UTR);
      expect(row(s, ME)).toMatchObject({ status, paymentRef: UTR });
      expect(job(s, 'nightlyJob')).toBe('');
    }
  });
});

test('README: a wrong phone, from every paid status, and also when she corrects the phone first', () => {
  for (const status of PAID)
    for (const isPhoneFirst of [false, true]) {
      const s = put(shop(), ME);
      start(s, 'markPaid', ME, UTR);
      if (status !== 'Paid') choose(s, ME, status);
      if (isPhoneFirst) { s.setCell('Orders', 0, 'phone', OTHER); s.setCell('Orders', 0, 'phone', '+919000000001'); }
      if (status !== 'Paid') choose(s, ME, 'Paid');
      start(s, 'undoMarkPaid', ME, 'YES');
      s.setCell('Orders', 0, 'phone', OTHER);
      start(s, 'markPaid', ME, UTR);
      if (status !== 'Paid') choose(s, ME, status);
      expect([row(s, ME).status, ...s.rows('Customers').map((c) => c.paidOrders)]).toEqual([status, 0, 1]);
    }
});

test('a fault at Customers after Undo: the step in the text works', () => {
  const s = put(shop(), ME);
  start(s, 'markPaid', ME, UTR);
  s.g.fail.write = (tab) => { if (tab === 'Customers') throw new Error('away'); };
  expect(start(s, 'undoMarkPaid', ME, 'YES')).toMatch(/set TK-260101-AAAA to Paid, and choose Undo Mark paid once more/);
  s.g.fail = {};
  const before = all(s);
  choose(s, ME, 'Paid');
  start(s, 'undoMarkPaid', ME, 'YES');
  expect(all(s)).not.toBe(before);
  expect([row(s, ME).status, customer(s).paidOrders]).toEqual(['Placed', 0]);
});

describe('the last words of the security review', () => {
  test('Undo says which number it took out, and typing it again works, also for a wrong phone', () => {
    for (const number of [UTR, 'cash', 'bank AXISN52026010112345']) {
      const s = put(shop(), ME);
      start(s, 'markPaid', ME, number);
      const text = start(s, 'undoMarkPaid', ME, 'YES');
      expect(s.g.dialogs[0].text).toMatch(/only for a mistake[^\n]*wrong phone/);
      const said = /The payment was "([^"]+)"/.exec(text)?.[1];
      expect(said).toBe(number);
      s.setCell('Orders', 0, 'phone', OTHER);
      expect(start(s, 'markPaid', ME, said)).toBe(`${ME} is Paid.`);
      expect(s.rows('Customers').map((c) => c.paidOrders)).toEqual([0, 1]);
    }
    const s = put(shop(), ME, { status: 'Paid' });
    expect(start(s, 'undoMarkPaid', ME, 'YES')).not.toContain('The payment was');
  });
  test('Mark paid asks whether the money was sent back', () => {
    const s = put(shop(), ME);
    start(s, 'markPaid', ME, null);
    expect(s.g.dialogs[0].text).toMatch(/Did you send it back\? Then go on only for a refund/);
  });
});

describe('many refunds on one morning', () => {
  const phoneOf = (i) => `+91${Number(OTHER.slice(3)) + i}`;
  const many = (n) => {
    const s = shop();
    for (let i = 0; i < n; i++) {
      put(s, `TK-260101-${[...String(1000 + i)].map((d) => 'ABCDEFGHJK'[d]).join('')}`, { phone: phoneOf(i), status: 'Cancelled', paymentRef: String(600100000000 + i) });
      s.seed('Customers', { phone: phoneOf(i), name: 'Sample', paidOrders: 1, netRevenue: 400 });
    }
    return s;
  };
  const wrong = (s) => s.rows('Customers').filter((c) => c.paidOrders !== 0).length;
  test('35 customers: at most 10 for each hold of the lock, all in one run', () => {
    const s = many(35);
    const holds = [];
    probe(s).hook = (c) => {
      if (c.when !== 'before') return;
      if (/\.tryLock$/.test(c.name)) holds.push(0);
      if (/^Customers\.setValue/.test(c.name)) holds[holds.length - 1]++;
    };
    job(s, 'dailyJob');
    expect(wrong(s)).toBe(0);
    expect(holds.filter(Boolean)).toEqual([10, 10, 10, 5]);
  });
  test('no time left: the email still goes out, the Log says so, and the next morning goes on', () => {
    const s = many(35);
    const p = probe(s);
    p.hook = (c) => { if (c.when === 'after' && /^Customers\.setValue/.test(c.name)) s.g.now += 10_000; };
    expect(() => s.ctx.dailyJob()).toThrow(/CUSTOMERS_NOT_ALL/);
    expect(s.g.mail).toHaveLength(1);
    expect(wrong(s)).toBeGreaterThan(0);
    expect(wrong(s)).toBeLessThan(35);
    p.hook = null;
    s.g.now += DAY;
    job(s, 'dailyJob');
    expect(wrong(s)).toBe(0);
  });
  test('the lock stays busy: told in the Log, nothing changed, the next morning goes on', () => {
    const s = many(2);
    const p = probe(s);
    let locks = 0;
    p.hook = (c) => { if (c.when === 'before' && /\.tryLock$/.test(c.name) && ++locks === 3) s.g.refuseLock = 3; };
    expect(() => s.ctx.dailyJob()).toThrow(/CUSTOMERS_NOT_ALL/);
    expect(wrong(s)).toBe(2);
    p.hook = null;
    s.g.refuseLock = 0;
    s.g.now += DAY;
    job(s, 'dailyJob');
    expect(wrong(s)).toBe(0);
  });
});
