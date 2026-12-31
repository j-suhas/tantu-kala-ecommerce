// onEdit: a status changed by hand gets its times (OPS-MENU, LLD-06 section 6).
import { describe, expect, test } from 'vitest';
import { HOUR, NOON } from './harness.mjs';
import { all, at, ME, NEXT, put, row, shop, UTR } from './owner-kit.mjs';

const pair = (over) => put(put(shop(), ME, over), NEXT);

test('each status: statusAt always, and its own time when that is still empty', () => {
  const times = { Paid: 'paidAt', Shipped: 'shippedAt', Delivered: 'deliveredAt' };
  for (const status of ['Payment claimed', 'Paid', 'In making', 'Shipped', 'Delivered', 'Cancelled', 'Expired']) {
    const s = pair();
    const [before, other] = [row(s, ME), row(s, NEXT)];
    s.edit('Orders', 2, 'status', [[status]]);
    expect(row(s, ME), status).toEqual({ ...before, status, statusAt: at(0), ...(times[status] && { [times[status]]: at(0) }) });
    expect(row(s, NEXT)).toEqual(other);
  }
});

test('a time that is there stays, and the payment number is not touched', () => {
  const s = pair({ status: 'In making', paidAt: at(-5 * HOUR), paymentRef: UTR });
  s.edit('Orders', 2, 'status', [['Paid']]);
  expect(row(s, ME)).toMatchObject({ statusAt: at(0), paidAt: at(-5 * HOUR), paymentRef: UTR });
});

test('several rows at once, also rows with no order, a wrong status or an empty one', () => {
  const s = pair();
  for (const ref of ['C', 'D']) put(s, ref);
  s.edit('Orders', 2, 'status', [['Shipped'], ['shiped'], [''], ['Paid'], ['Paid']]);
  expect(s.rows('Orders').slice(0, 4).map((r) => [r.statusAt.getTime() - NOON, r.shippedAt !== '', r.paidAt !== ''])).toEqual([[0, true, false], [-HOUR, false, false], [-HOUR, false, false], [0, false, true]]);
  expect(s.rows('Orders')[4].statusAt).toBe('');
  expect(s.g.ops.filter((o) => o === 'write Orders').length).toBeLessThanOrEqual(4);
});

test('a pasted block with its own statusAt keeps it; a block without one gets the time', () => {
  const s = pair({ status: 'Payment claimed', claimedAt: at(-HOUR) });
  s.edit('Orders', 2, 'status', [['Expired', s.date('2025-12-30T00:00:00Z'), s.date('2025-12-31T00:00:00Z')]]);
  expect(row(s, ME).statusAt).toEqual(new Date('2025-12-30T00:00:00Z'));
  s.edit('Orders', 2, 'total', [[519, 'Placed']]);
  expect(row(s, ME).statusAt).toEqual(at(0));
});

test('nothing happens for another column, another tab, the first row, the same status, or a changed first row', () => {
  const cases = [
    (s) => s.edit('Orders', 2, 'ownerNotes', [['call']]),
    (s) => s.edit('OrderItems', 2, 'ref', [['x']]),
    (s) => s.edit('Orders', 2, 'status', [['Placed']]),
    (s) => { s.seed('Requests', { id: 'RQ-260101-AAAA', status: 'New' }); s.edit('Requests', 2, 'status', [['Quoted']]); },
    (s) => { s.sheet('Orders').rows[0][3] = 'moved'; s.edit('Orders', 2, 'status', [['Paid']]); },
  ];
  for (const act of cases) {
    const s = pair();
    act(s);
    expect(s.g.ops.filter((o) => /^(write|lock)/.test(o))).toEqual([]);
  }
  const s = pair();
  expect(() => s.ctx.onEdit(undefined)).not.toThrow();
});

test('the row was sorted away before the script ran: no other order gets a time', () => {
  const s = pair();
  const before = row(s, NEXT);
  s.edit('Orders', 2, 'status', [['Paid']], { meanwhile: () => { const { rows } = s.sheet('Orders'); rows.push(...rows.splice(1).reverse()); } });
  expect(row(s, NEXT)).toEqual(before);
});

describe('what the time is for', () => {
  test('set back from Expired: the full time again; a claim on an order she closed is noted', () => {
    const s = pair({ status: 'Payment claimed', claimedAt: at(-HOUR), statusAt: at(-HOUR) });
    s.edit('Orders', 2, 'status', [['Cancelled']]);
    s.g.now += HOUR;
    const claim = { v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref: ME, claimToken: s.ctx.token_('claim', ME, '') } };
    expect(s.post(claim).data).toEqual({ status: 'Cancelled' });
    expect(row(s, ME).claimedAt).toEqual(at(HOUR));
  });
  test('a busy Sheet or a fault: she is told to choose the status again, and nothing breaks', () => {
    for (const spoil of [(s) => (s.g.refuseLock = 1), (s) => (s.g.fail.write = () => { throw new Error('away'); })]) {
      const s = pair();
      spoil(s);
      s.edit('Orders', 2, 'status', [['Paid']]);
      expect(s.g.toasts.at(-1)).toMatch(/time.*not.*again/i);
      expect(all(s)).toContain('Paid');
    }
  });
});
