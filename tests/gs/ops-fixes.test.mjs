// Findings of tk-test-breaker (B) and tk-test-data (D) on OPS-MENU part A that are repaired, with their numbers in
// work/OPS-MENU/tests/. Made-up people only.
import { describe, expect, test } from 'vitest';
import { HOUR, MINUTE, probe } from './harness.mjs';
import { all, at, customer, DAY, ME, NEXT, OTHER, put, row, shop, start, UTR } from './owner-kit.mjs';

const MARKED = `\u202a${UTR}\u202c`;

describe('B1, B8: one UPI payment pays for one order, whatever stands around its 12 digits', () => {
  const forms = [`bank UTR ${UTR}`, `bank UPI ${UTR}`, `bank ref no ${UTR}`, `bank IMPS${UTR}`, `UTR: ${UTR}`, `${UTR} GPay`, MARKED, '6001\u20131234\u20135678', '6001\u200b1234\u20605678', 'bank 12 ' + UTR, '\u096c\u0966\u0966\u0967\u0967\u0968\u0969\u096a\u096b\u096c\u096d\u096e'];
  for (const text of forms) {
    test(`${JSON.stringify(text)} in the window is saved as the 12 digits, and refused as used`, () => {
      const s = put(put(shop(), ME), NEXT);
      start(s, 'markPaid', ME, text);
      expect(row(s, ME)).toMatchObject({ status: 'Paid', paymentRef: UTR });
      expect(start(s, 'markPaid', NEXT, UTR)).toContain(`already used for ${ME}`);
      expect(row(s, NEXT).status).toBe('Placed');
    });
    test(`${JSON.stringify(text)} in a cell typed by hand: refused, and the night names both`, () => {
      const s = put(put(shop(), ME, { status: 'Paid', paymentRef: text }), NEXT);
      expect(start(s, 'markPaid', NEXT, UTR)).toContain(`already used for ${ME}`);
      s.setCell('Orders', 1, 'paymentRef', UTR);
      s.setCell('Orders', 1, 'status', 'Paid');
      s.ctx.nightlyJob();
      expect(s.g.mail[0][2]).toMatch(new RegExp(`One payment number on two orders[^\\n]*\\n- ${ME}\\n- ${NEXT}`));
    });
  }
  test('two numbers at once, or a longer one, are asked again', () => {
    for (const text of [`${UTR} 600199999999`, `T26010${UTR}`, `${UTR}1`]) {
      const s = put(shop(), ME);
      start(s, 'markPaid', ME, text, null);
      expect(s.g.dialogs, text).toHaveLength(2);
      expect(row(s, ME).status).toBe('Placed');
    }
  });
  test('a bank reference is the same with and without spaces and words; words without a number are never "used"', () => {
    const s = put(put(shop(), NEXT, { status: 'Paid', paymentRef: 'bank ref axisn 52026010112345' }), ME);
    expect(start(s, 'markPaid', ME, 'bank AXISN52026010112345')).toContain(NEXT);
    const t = put(put(shop(), NEXT, { status: 'Paid', paymentRef: 'paid in cash' }), ME, { status: 'Paid', paymentRef: 'paid in cash' });
    t.ctx.nightlyJob();
    expect(t.g.mail).toEqual([]);
  });
});

describe('B2: one status cell that is pasted comes without value and oldValue', () => {
  test('Paid gets statusAt and paidAt', () => {
    const s = put(shop(), ME);
    s.edit('Orders', 2, 'status', [['Paid']], { paste: true });
    expect(row(s, ME)).toMatchObject({ statusAt: at(0), paidAt: at(0) });
  });
  test('an order set back from Expired is not closed again the next morning', () => {
    const s = put(shop(), ME, { status: 'Expired', statusAt: at(-4 * DAY) });
    s.edit('Orders', 2, 'status', [['Placed']], { paste: true });
    s.ctx.dailyJob();
    expect(row(s, ME).status).toBe('Placed');
  });
  test('an emptied cell gets no time', () => {
    const s = put(shop(), ME);
    const { statusAt } = row(s, ME);
    s.edit('Orders', 2, 'status', [['']]);
    expect(row(s, ME).statusAt).toEqual(statusAt);
  });
});

describe('B5, D1: "Undo Mark paid"', () => {
  const undo = (s, ref, ...answers) => start(s, 'undoMarkPaid', ref, ...answers);
  test('the wrong order: shown, asked, set back, and its number is free for the right one', () => {
    for (const [claimedAt, status] of [['', 'Placed'], [at(-MINUTE), 'Payment claimed']]) {
      const s = put(put(shop(), ME, { claimedAt }), NEXT, { phone: OTHER });
      start(s, 'markPaid', ME, UTR);
      const other = row(s, NEXT);
      expect(start(s, 'markPaid', NEXT, UTR)).toMatch(new RegExp(`already used for ${ME}[\\s\\S]*Undo Mark paid`));
      s.g.now += HOUR;
      const text = undo(s, ME, 'YES');
      expect(s.g.dialogs[0].buttons).toBe('set YES_NO');
      for (const word of [ME, 'Sample Customer', '\u20b9519', UTR]) expect(s.g.dialogs[0].text).toContain(word);
      expect(text).toBe(`${ME} is "${status}" again, without a payment number. The payment was "${UTR}".`);
      expect(row(s, ME)).toMatchObject({ status, statusAt: at(HOUR), claimedAt, paidAt: '', paymentRef: '' });
      expect(row(s, NEXT)).toEqual(other);
      expect(s.rows('Customers')).toMatchObject([{ phone: '+919000000001', paidOrders: 0, netRevenue: 0, lastOrderAt: '' }]);
      expect(start(s, 'markPaid', NEXT, UTR)).toBe(`${NEXT} is Paid.`);
      expect(s.rows('Customers').map((c) => c.paidOrders)).toEqual([0, 1]);
    }
  });
  test('No, or closing the window, changes nothing; only from Paid', () => {
    for (const answer of ['NO', null]) {
      const s = put(shop(), ME);
      start(s, 'markPaid', ME, UTR);
      const before = all(s);
      undo(s, ME, answer);
      expect(all(s)).toBe(before);
    }
    for (const status of ['Placed', 'Payment claimed', 'In making', 'Shipped', 'Delivered', 'Cancelled', 'Expired']) {
      const s = put(shop(), ME, { status, paymentRef: UTR });
      const before = all(s);
      expect(undo(s, ME, 'YES')).toMatch(new RegExp(`"${status}", and Undo Mark paid works only from Paid`));
      expect(all(s)).toBe(before);
    }
  });
  test('the order changed while the window was open: refused', () => {
    for (const [column, value] of [['status', 'Shipped'], ['paymentRef', 'cash']]) {
      const s = put(shop(), ME);
      start(s, 'markPaid', ME, UTR);
      expect(undo(s, ME, () => (s.setCell('Orders', 0, column, value), 'YES'))).toMatch(/^Nothing was changed/);
      expect(row(s, ME).paidAt).toEqual(at(0));
    }
  });
  test('set back by hand before: the refusal says how to get to Undo, and that way works', () => {
    const s = put(put(shop(), ME), NEXT, { phone: OTHER });
    start(s, 'markPaid', ME, UTR);
    s.edit('Orders', 2, 'status', [['Payment claimed']]);
    expect(start(s, 'markPaid', NEXT, UTR)).toMatch(/set TK-260101-AAAA to Paid, then choose Undo Mark paid/);
    s.edit('Orders', 2, 'status', [['Paid']]);
    undo(s, ME, 'YES');
    expect(start(s, 'markPaid', NEXT, UTR)).toBe(`${NEXT} is Paid.`);
  });
  test('the request of a quote is Quoted again, and other paid orders of the phone still count', () => {
    const s = put(put(shop(), NEXT, { status: 'Paid', paymentRef: 'cash' }), ME, { quoteValidUntil: '2026-01-05' });
    s.seed('Requests', { id: 'RQ-260101-AAAA', status: 'Quoted', orderRef: ME });
    start(s, 'markPaid', ME, UTR);
    expect(customer(s)).toMatchObject({ paidOrders: 2, netRevenue: 800 });
    undo(s, ME, 'YES');
    expect([s.rows('Requests')[0].status, customer(s).paidOrders, customer(s).netRevenue]).toEqual(['Quoted', 1, 400]);
  });
  test('D7: a wrong phone on a paid order: undo, correct it, mark paid: it counts once, for the right phone', () => {
    const s = put(shop(), ME);
    start(s, 'markPaid', ME, UTR);
    undo(s, ME, 'YES');
    s.setCell('Orders', 0, 'phone', OTHER);
    start(s, 'markPaid', ME, UTR);
    expect(s.rows('Customers').map((c) => [c.phone, c.paidOrders, c.netRevenue])).toEqual([['+919000000001', 0, 0], [OTHER, 1, 400]]);
  });
  test('a fault at any single call: the text is true, and once more ends well', () => {
    const make = () => { const s = put(shop(), ME, { claimedAt: at(-MINUTE) }); start(s, 'markPaid', ME, UTR); return s; };
    const count = (() => { const s = make(); const p = probe(s); undo(s, ME, 'YES'); return p.n; })();
    for (const when of ['before', 'after'])
      for (let k = 1; k <= count; k++) {
        const s = make();
        const p = probe(s);
        p.hook = (c) => {
          if (c.n !== k || c.when !== when) return;
          if (/\.(tryLock|releaseLock)$/.test(c.name)) s.g.locked = false;
          throw new Error('Google is away');
        };
        let text = '';
        try { text = undo(s, ME, 'YES'); } catch { /* the dialog itself */ }
        const about = `${when} call ${k}: ${p.calls[k - 1]}: ${text}`;
        const isBack = row(s, ME).status === 'Payment claimed';
        if (/^Nothing was changed|was not changed/.test(text)) expect(isBack, about).toBe(false);
        if (/ again, without/.test(text)) expect(isBack, about).toBe(true);
        p.hook = null;
        if (isBack && customer(s).paidOrders !== 0 && text) expect(text, about).toMatch(/may not be up to date|could not be seen/);
        // What the texts say to do next: Undo once more, or Mark paid once more when it is set back already.
        if (!isBack) undo(s, ME, 'YES');
        start(s, 'markPaid', ME, UTR);
        expect([row(s, ME).status, customer(s).paidOrders], about).toEqual(['Paid', 1]);
      }
  });
});

describe('D2: Mark paid on an order that is Paid or further without a number', () => {
  for (const status of ['Paid', 'In making', 'Shipped', 'Delivered']) {
    test(`${status}: only the number is added, and the customer counts it`, () => {
      const s = put(shop(), ME, { status, statusAt: at(-HOUR), paidAt: at(-2 * HOUR) });
      const before = row(s, ME);
      s.ctx.nightlyJob();
      expect(s.g.mail[0][2]).toMatch(/^Paid without a payment number\. Choose Mark paid \(1\)/);
      expect(start(s, 'markPaid', ME, UTR)).toBe(`${ME} has its payment number now. Its status is still "${status}".`);
      expect(row(s, ME)).toEqual({ ...before, paymentRef: UTR });
      expect(customer(s)).toMatchObject({ paidOrders: 1, netRevenue: 400 });
    });
  }
  test('a used number is refused here too', () => {
    const s = put(put(shop(), ME, { status: 'Shipped' }), NEXT, { status: 'Paid', paymentRef: UTR });
    expect(start(s, 'markPaid', ME, UTR)).toContain(`already used for ${NEXT}`);
    expect(row(s, ME).paymentRef).toBe('');
  });
});

describe('a payment number on an order that is not paid', () => {
  test('the morning never closes it and asks nobody to pay again; the night names it', () => {
    for (const over of [{ status: 'Placed' }, { status: 'Placed', quoteValidUntil: '2025-12-20' }, { status: 'Payment claimed', claimedAt: at(0) }, { status: 'Expired' }, { status: 'Cancelled' }]) {
      const s = put(shop(), ME, { statusAt: at(-9 * DAY), ...over, paymentRef: UTR });
      s.ctx.dailyJob();
      expect(row(s, ME).status).toBe(over.status);
      const mails = s.g.mail.length;
      s.ctx.nightlyJob();
      if (over.status === 'Cancelled') expect(s.g.mail, 'a refund').toHaveLength(mails);
      else expect(s.g.mail.at(-1)[2], over.status).toMatch(new RegExp(`^A payment number on an order that is not paid[^\\n]*\\n- ${ME}`));
    }
    const s = put(shop(), ME, { statusAt: at(-25 * HOUR), paymentRef: 'cash' });
    s.ctx.dailyJob();
    expect(s.g.mail[0][2]).not.toContain('reminder');
  });
});

/** Runs a job and gives the texts it sent, also when it says that it failed. */
const job = (s, name) => {
  const n = s.g.mail.length;
  try { s.ctx[name](); } catch (err) { s.failed = err.message; }
  return s.g.mail.slice(n).map((m) => m[2]).join('\n\n');
};
const refOf = (i) => `TK-260101-${[...String(1000 + i)].map((d) => 'ABCDEFGHJK'[d]).join('')}`;
const listOf = (text, title) => text.split('\n\n').find((p) => p.startsWith(title))?.split('\n').slice(1) ?? [];
const CLOSED = 'Closed since the last list';

describe('B4, D5: a line that comes only once is never cut', () => {
  test('new orders, reminders and closed orders, also hundreds; and the other lists stop at 30', () => {
    const cases = [
      [320, { createdAt: at(-HOUR), statusAt: at(-HOUR), check: 'many' }, 'New orders'],
      [45, { createdAt: at(-30 * HOUR), statusAt: at(-30 * HOUR) }, 'Not paid yet'],
      [45, { createdAt: at(-9 * DAY), statusAt: at(-4 * DAY) }, CLOSED],
    ];
    for (const [n, over, title] of cases) {
      const s = shop({ LAST_DIGEST: at(-DAY).toISOString() });
      s.g.quota = 100;
      for (let i = 0; i < n; i++) put(s, refOf(i), over);
      const lines = listOf(job(s, 'dailyJob'), title);
      expect(new Set(lines.map((l) => l.slice(2, 16))).size, title).toBe(n);
    }
  });
  test('a very long email goes out in parts, each short enough for Google, with every line', () => {
    const s = shop();
    s.sheet('Orders').maxRows = 4000;
    const refs = Array.from({ length: 1500 }, (_, i) => refOf(i));
    for (const ref of refs) put(s, ref, { createdAt: at(-HOUR), statusAt: at(-HOUR), check: 'many' }, 0);
    const text = job(s, 'dailyJob');
    expect(s.g.mail.length).toBeGreaterThan(1);
    for (const m of s.g.mail) expect(Buffer.byteLength(m[2])).toBeLessThan(200_000);
    expect(s.g.mail[0][1]).toMatch(/\(1 of \d\)$/);
    expect(new Set(text.match(/TK-260101-\w{4}/g)).size).toBe(1500);
  });
});

describe('D10: closed orders are named', () => {
  test('two mornings without an email: every order closed since the last list, once', () => {
    const s = put(shop(), ME, { createdAt: at(0), statusAt: at(0) });
    s.g.now += 21 * HOUR;
    job(s, 'dailyJob');
    s.g.fail.mail = () => { throw new Error('away'); };
    for (let i = 0; i < 3; i++) { s.g.now += DAY; expect(job(s, 'dailyJob')).toBe(''); }
    expect(row(s, ME).status).toBe('Expired');
    s.g.fail = {};
    s.g.now += DAY;
    expect(listOf(job(s, 'dailyJob'), CLOSED)).toEqual([`- ${ME}, \u20b9519, Expired, ordered 2026-01-01 12:00`]);
    s.g.now += DAY;
    expect(job(s, 'dailyJob')).toBe('');
  });
  test('closed in this run is in this email; with a claim after it, only among the claims', () => {
    const s = put(put(shop(), ME, { statusAt: at(-4 * DAY) }), NEXT, { status: 'Expired', statusAt: at(-HOUR), claimedAt: at(-MINUTE) });
    const text = job(s, 'dailyJob');
    expect(listOf(text, CLOSED).join()).toContain(ME);
    expect(listOf(text, CLOSED).join()).not.toContain(NEXT);
    expect(listOf(text, 'Says they paid').join()).toContain(NEXT);
  });
});

test('D9: the reminder says when it was ordered, and since when it is open again', () => {
  const s = put(shop(), ME, { createdAt: at(-6 * DAY), statusAt: at(0) });
  s.g.now += 25 * HOUR;
  expect(listOf(job(s, 'dailyJob'), 'Not paid yet')).toEqual([`- ${ME}, \u20b9519, Placed, ordered 2025-12-26 12:00, open again since 2026-01-01 12:00`]);
});

describe('B3: the request of a closed quote', () => {
  const quote = () => {
    const s = put(shop(), ME, { quoteValidUntil: '2025-12-20' });
    s.seed('Requests', { id: 'RQ-260101-AAAA', status: 'Quoted', orderRef: ME });
    return s;
  };
  test('a fault at any call of the job: the next morning sets it, and only it', () => {
    const count = (() => { const s = quote(); const p = probe(s); job(s, 'dailyJob'); return p.n; })();
    for (let k = 1; k <= count; k++) {
      const s = quote();
      s.seed('Requests', { id: 'RQ-260101-BBBB', status: 'Quoted', orderRef: NEXT });
      put(s, NEXT, { quoteValidUntil: '2026-01-09' });
      const p = probe(s);
      p.hook = (c) => { if (c.n === k && c.when === 'after') throw new Error('away'); };
      job(s, 'dailyJob');
      p.hook = null;
      s.g.locked = false;
      s.g.now += DAY;
      job(s, 'dailyJob');
      expect([row(s, ME).status, ...s.rows('Requests').map((r) => r.status)], `call ${k}: ${p.calls[k - 1]}`).toEqual(['Expired', 'Expired', 'Quoted']);
    }
  });
  test('a fault in the middle of a round does not hide that another order was written', () => {
    const s = put(put(shop(), ME, { statusAt: at(-4 * DAY) }), NEXT, { status: 'Shipped', paymentRef: UTR });
    let n = 0;
    const p = probe(s);
    p.hook = (c) => {
      if (c.name !== 'Orders.setValues') return;
      if (c.when === 'before' && n++ === 0) { const { rows } = s.sheet('Orders'); rows.push(...rows.splice(1).reverse()); }
      if (c.when === 'after') { p.hook = null; throw new Error('away'); }
    };
    expect(job(s, 'dailyJob')).toMatch(new RegExp(`${ME}[^\\n]*Version history[^\\n]*status and statusAt`));
    expect(s.failed).toMatch(/EXPIRE_MOVED/);
  });
});

describe('the night', () => {
  const night = (s) => job(s, 'nightlyJob');
  test('D3: an open copy that still has the time of the order it was copied from', () => {
    const copy = { key: '', status: 'Placed' };
    const s = put(put(shop(), ME, { createdAt: at(-2 * DAY), statusAt: at(-2 * DAY), status: 'Payment claimed' }), 'TK-260101-WWWW', { ...copy, createdAt: at(-2 * DAY), statusAt: at(-2 * DAY) });
    expect(listOf(night(s), 'A copied row')).toEqual(['- TK-260101-WWWW']);
    const t = put(put(shop(), ME), 'TK-260101-WWWW', { ...copy, createdAt: at(0), statusAt: at(0) });
    expect(night(t)).toBe('');
    // Closed or finished: nothing hangs on its times any more.
    for (const status of ['Expired', 'Cancelled']) expect(night(put(put(shop(), ME), 'TK-260101-WWWW', { key: '', status })), status).toBe('');
  });
  test('D4: a lost photo for a week, leftover items until they are deleted', () => {
    const s = shop();
    s.seed('Uploads', { id: 'RQ-260101-AAAA', index: 0, createdAt: at(-2 * HOUR), fileId: '' });
    let mails = 0;
    for (let i = 0; i < 30; i++, s.g.now += DAY) if (night(s)) mails++;
    expect(mails).toBe(1);
    s.seed('OrderItems', { ref: ME, lineTotal: 5 });
    expect(night(s)).toMatch(/^Rows in OrderItems without an order[^\n]*Delete these rows in OrderItems/);
    s.sheet('OrderItems').rows.pop();
    for (let i = 0; i < 9; i++, s.g.now += DAY) expect(night(s)).toBe('');
  });
  test('D8: a time that cannot be read', () => {
    for (const over of [{ createdAt: '24/12/2026 10:00' }, { createdAt: '' }, { status: 'Cancelled', claimedAt: 'yesterday' }]) {
      expect(listOf(night(put(shop(), ME, over)), 'A time that cannot be read'), JSON.stringify(over)).toEqual([`- ${ME}`]);
    }
  });
  test('B6: "couriers" with a space or a capital counts', () => {
    for (const key of ['couriers ', 'Couriers', ' COURIERS']) {
      const s = put(shop(), ME, { status: 'Paid', paymentRef: UTR });
      s.seed('Settings', { key, value: '[{"name":"DTDC","trackingPageUrl":"https://www.dtdc.com/"}]' });
      expect(start(s, 'markShipped', ME, '2', 'D00000001'), key).toContain('https://www.dtdc.com/');
      s.setCell('Settings', 0, 'value', 'x');
      expect(night(s), key).toContain('couriers');
    }
  });
  test('D6: after a changed first row the Log row and the error of both jobs say SETUP', () => {
    for (const name of ['dailyJob', 'nightlyJob']) {
      const s = put(shop(), ME);
      s.sheet('Orders').rows[0][3] = 'moved';
      job(s, name);
      expect(s.failed).toContain('SETUP');
      expect(s.rows('Log').at(-1).error.split(' ').filter((w) => w === 'SETUP')).toHaveLength(1);
    }
  });
});
