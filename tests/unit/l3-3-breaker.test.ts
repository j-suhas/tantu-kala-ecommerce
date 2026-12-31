// L3-3 part A, tk-test-breaker: what held under attack in the rules without a page.
import { afterEach, describe, expect, it } from 'vitest';
import { SITE } from '../../src/config/site.mjs';
import { CLAIM, CREATE, checkWith } from '../../src/lib/api-guards';
import { upiLink } from '../../src/lib/upi';
import { canPay, claimResult, closedText, follow, question, viewOf } from '../../src/components/checkout/pay';

const NOW = Date.parse('2026-01-05T06:30:00.000Z');
const order = (more = {}) =>
  ({ ref: 'TK-000000-FAKA', total: 679, status: 'Placed', claimToken: 'FAKE-claim-token-00001', serverTime: '2026-01-05T06:30:00.000Z', firstSent: NOW, ...more }) as Parameters<typeof viewOf>[0];
const UPI = { vpa: 'sample.shop@bank', payeeName: 'Sample Payee' };
const real = { ...SITE.upi };
afterEach(() => void Object.assign(SITE.upi, real));

describe('the UPI link after the owner edits the payee', () => {
  it.each(['A & B', 'A+B', 'A&am=1&pa=x@y', 'O\'Neil #1', 'सुहास', '100% कला', 'A=B?C/D'])('the name "%s" stays one field, and the amount and the ID do not move', (name) => {
    Object.assign(SITE.upi, { vpa: 'sample.shop@bank', payeeName: name });
    const link = upiLink(1234, 'TK-000000-FAKA');
    const q = new URL(link).searchParams;
    expect([...q.keys()]).toEqual(['pa', 'pn', 'am', 'cu', 'tn']);
    expect([q.get('pa'), q.get('pn'), q.get('am'), q.get('cu'), q.get('tn')]).toEqual(['sample.shop@bank', name, '1234.00', 'INR', 'Tantu Kala TK-000000-FAKA']);
    expect(link).not.toMatch(/[ +]/);
  });
  it.each([1, 9, 10, 999, 1000, 99999, 100000, 9999999])('₹%s has two places and no separators', (n) => {
    expect(new URL(upiLink(n, 'TK-000000-FAKA')).searchParams.get('am')).toBe(`${n}.00`);
  });
  it.each(['a@b', 'shop@bank\n', ' shop@bank', 'shop@bank ', 'shop@@bank', 'shop@bank?am=1', 'शॉप@bank'])('the UPI ID %j does not pay', (vpa) => {
    expect(canPay({ vpa, payeeName: 'X' })).toBe(false);
  });
});

describe('answers', () => {
  const time = '2026-01-05T06:30:00.000Z';
  const values = [null, undefined, '', 0, 1, true, [], {}, 'Placed ', ' Paid', 'paid', 'PAID', 'Refunded', ['Paid'], { status: 'Paid' }];
  it('"I\'ve paid" is taken only with one of the seven statuses, letter for letter', () => {
    for (const status of values) expect(claimResult(checkWith<'order.claimPaid'>(CLAIM, JSON.stringify({ ok: true, serverTime: time, data: { status } }))), JSON.stringify(status)).not.toHaveProperty('status');
    for (const body of ['', '<html>', 'null', '[]', '1', '{"ok":1}', '{"ok":true}', `{"ok":true,"data":{"status":"Paid"}}`])
      expect(claimResult(checkWith<'order.claimPaid'>(CLAIM, body)), body).not.toHaveProperty('status');
  });
  it('an order with any odd field is no order', () => {
    const good = { ref: 'TK-000000-FAKA', total: 679, status: 'Placed', claimToken: 'FAKE-claim-token-00001' };
    const is = (data: unknown) => checkWith<'order.create'>(CREATE, JSON.stringify({ ok: true, serverTime: time, data })).ok;
    expect(is(good)).toBe(true);
    for (const key of Object.keys(good)) for (const v of [...values.filter((v) => v !== 1), -1, 1.5, 1e8, 'x'.repeat(5000), '<b>x</b>', 'javascript:alert(1)'])
      expect(is({ ...good, [key]: v }), `${key} ${JSON.stringify(v)?.slice(0, 30)}`).toBe(false);
  });
});

describe('one order on the page', () => {
  it('whatever the record says, only its status can change, and never back to paying', () => {
    const page = order({ status: 'Payment claimed' });
    for (const kept of [null, order(), order({ total: 1 }), order({ claimToken: 'x' }), order({ ref: 'TK-000000-FAKB' }), order({ firstSent: NOW - 1e9 })]) {
      const now = follow(page, kept, NOW);
      expect(now.order).toEqual(page);
      expect(viewOf(now.order, NOW, 'none', UPI)).toBe('claimed');
    }
  });
  it('a clock that is no number never shows the way to pay', () => {
    expect(viewOf(order(), NaN, 'none', UPI)).not.toBe('pay');
  });
  it('no text of a closed order asks her to pay, and the WhatsApp text holds nothing but number and total', () => {
    for (const v of ['late', 'clock', 'expired', 'cancelled'] as const) expect(closedText(v, 'TK-000000-FAKA')).toMatch(/don't pay/);
    for (const v of ['pay', 'unsaved', 'claimed', 'done', 'late', 'clock', 'expired', 'cancelled', 'noUpi'] as const)
      expect(question(v, order(), true)).not.toContain('claim-token');
  });
});
