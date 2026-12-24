// Faults found by tk-test-breaker in OPS-MENU part A. Every test here fails until its fault is repaired: breaker.md.
// Run: npx vitest run --root work/OPS-MENU
import { describe, expect, test } from 'vitest';
import { during, HOUR } from '../../../tests/gs/harness.mjs';
import { at, DAY, ME, NEXT, put, row, shop, start, UTR } from '../../../tests/gs/owner-kit.mjs';

const REFS = /TK-\d{6}-[A-Z2-9]{4}/g;
const letters = 'ABCDEFGHJK';
const refOf = (i) => `TK-260101-${[...String(1000 + i)].map((d) => letters[d]).join('')}`;
const namedIn = (s) => new Set(s.g.mail.flatMap((m) => m[2].match(REFS) ?? []));

describe('B1 (Major, R-07): one UPI payment pays for two orders', () => {
  for (const typed of [`bank UTR ${UTR}`, `bank UPI ${UTR}`, `bank ref no ${UTR}`, `bank IMPS ${UTR}`]) {
    test(`first typed as "${typed}" in Mark paid, then as the number alone`, () => {
      const s = put(put(shop(), ME), NEXT);
      start(s, 'markPaid', ME, typed);
      const text = start(s, 'markPaid', NEXT, UTR);
      const paid = [ME, NEXT].filter((ref) => row(s, ref).status === 'Paid');
      expect(paid, text).toHaveLength(1);
    });
  }
  for (const cell of [`UTR ${UTR}`, `${UTR} GPay`, `\u202a${UTR}\u202c`]) {
    test(`first put in the cell by hand as ${JSON.stringify(cell)}`, () => {
      const s = put(put(shop(), ME, { status: 'Paid', paymentRef: cell }), NEXT);
      const text = start(s, 'markPaid', NEXT, UTR);
      expect(row(s, NEXT).status, text).toBe('Placed');
    });
  }
});

describe('B2 (Major, LLD-06 section 6): one status cell that is pasted, not typed', () => {
  /** Google sends a pasted single cell without value and oldValue. `edit` of the harness always sends both. */
  const paste = (s, ref, status) => {
    const { rows } = s.sheet('Orders');
    const [r, c] = [rows.findIndex((x) => x[0] === ref), rows[0].indexOf('status')];
    rows[r][c] = status;
    s.ctx.onEdit({ range: s.ctx.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Orders').getRange(r + 1, c + 1) });
  };
  test('Paid gets statusAt and paidAt', () => {
    const s = put(shop(), ME);
    paste(s, ME, 'Paid');
    expect(row(s, ME)).toMatchObject({ statusAt: at(0), paidAt: at(0) });
  });
  test('an order set back from Expired is not closed again the next morning', () => {
    const s = put(shop(), ME, { status: 'Expired', statusAt: at(-4 * DAY) });
    paste(s, ME, 'Placed');
    s.ctx.dailyJob();
    expect(row(s, ME).status).toBe('Placed');
  });
});

test('B3 (Minor): Google fails right after a quote was closed; its request is closed later, or the owner is told', () => {
  const s = put(shop(), ME, { quoteValidUntil: '2025-12-20' });
  s.seed('Requests', { id: 'RQ-260101-AAAA', status: 'Quoted', orderRef: ME });
  during(s, 'Orders.setValues', 'after', () => { throw new Error('away'); });
  expect(() => s.ctx.dailyJob()).toThrow(/EXPIRE_FAILED/);
  expect(row(s, ME).status).toBe('Expired');
  for (let day = 0; day < 3; day++) {
    s.g.now += DAY;
    s.ctx.dailyJob();
    s.ctx.nightlyJob();
  }
  const isTold = s.g.mail.some((m) => /request/i.test(m[2]));
  expect([s.rows('Requests')[0].status, isTold]).not.toEqual(['Quoted', false]);
});

describe('B4 (Minor): lines that come only once are cut, and nobody hears of them again', () => {
  test('160 new orders before midnight and 160 after it, each day below its limit of 300', () => {
    const s = shop({ LAST_DIGEST: at(-DAY).toISOString() });
    for (let i = 0; i < 320; i++) {
      const time = at(i < 160 ? -13 * HOUR : -11 * HOUR);
      put(s, refOf(i), { createdAt: time, statusAt: time, check: 'many' });
    }
    for (let day = 0; day < 3; day++, s.g.now += DAY) s.ctx.dailyJob();
    expect(namedIn(s).size).toBe(320);
  });
  test('35 reminders on one day', () => {
    const s = shop({ LAST_DIGEST: at(-DAY).toISOString() });
    for (let i = 0; i < 35; i++) put(s, refOf(i), { createdAt: at(-30 * HOUR), statusAt: at(-30 * HOUR) });
    for (let day = 0; day < 3; day++, s.g.now += DAY) s.ctx.dailyJob();
    expect(namedIn(s).size).toBe(35);
  });
});
