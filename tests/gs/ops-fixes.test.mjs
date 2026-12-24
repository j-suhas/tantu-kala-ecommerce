// Findings of tk-test-breaker (B) and tk-test-data (D) on OPS-MENU part A that are repaired, with their numbers in
// work/OPS-MENU/tests/. Made-up people only.
import { describe, expect, test } from 'vitest';
import { at, DAY, ME, NEXT, put, row, shop, start, UTR } from './owner-kit.mjs';

const MARKED = `\u202a${UTR}\u202c`;

describe('B1, B8: one UPI payment pays for one order, whatever stands around its 12 digits', () => {
  const forms = [`bank UTR ${UTR}`, `bank UPI ${UTR}`, `bank ref no ${UTR}`, `bank IMPS${UTR}`, `UTR: ${UTR}`, `${UTR} GPay`, MARKED, '6001\u20131234\u20135678', 'bank 12 ' + UTR, '\u096c\u0966\u0966\u0967\u0967\u0968\u0969\u096a\u096b\u096c\u096d\u096e'];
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
