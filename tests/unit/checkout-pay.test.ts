// L3-3 part A: what an order screen may show at a moment, and what an answer to "I've paid" means (LLD-04 §4a, R-05).
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { SITE } from '../../src/config/site.mjs';
import { upiLink } from '../../src/lib/upi';
import { checkReply, noReply } from '../../src/lib/api-guards';
import { amounts, canPay, claimResult, closedText, follow, payeeText, question, titleOf, viewOf, type View } from '../../src/components/checkout/pay';
import { onItsWay } from '../../src/components/checkout/record';

const HOUR = 3_600_000;
const NOW = Date.parse('2026-01-05T06:30:00.000Z');
const UPI = { vpa: 'sample.shop@bank', payeeName: 'Sample Payee' };
const order = (status = 'Placed', age = 0, claimed?: number) =>
  ({ ref: 'TK-000000-FAKA', total: 679, status, claimToken: 'FAKE-claim-token-00001', serverTime: '2026-01-05T06:30:00.000Z', firstSent: NOW - age * HOUR, claimed }) as Parameters<typeof viewOf>[0];
const view = (status?: string, age?: number, claim: Parameters<typeof viewOf>[2] = 'none', upi = UPI, claimed?: number) => viewOf(order(status, age, claimed), NOW, claim, upi);

describe('the way to pay shows only for an order that is placed, and only for 72 hours on this phone', () => {
  it.each([[0, 'pay'], [71, 'pay'], [72, 'pay'], [72.01, 'late'], [73, 'late'], [-10 / 60, 'pay'], [10 / 60, 'pay'], [-1, 'pay'], [-2, 'clock']])(
    '%s hours old: %s', (age, want) => expect(view('Placed', age as number)).toBe(want));
  it.each([['Payment claimed', 'claimed'], ['Paid', 'done'], ['In making', 'done'], ['Shipped', 'done'], ['Delivered', 'done'], ['Expired', 'expired'], ['Cancelled', 'cancelled']])(
    '%s: %s, whatever its age and whatever she tapped', (status, want) => {
      for (const age of [0, 73, -2]) for (const claim of ['none', 'sending'] as const) for (const claimed of [undefined, 0, NOW]) expect(view(status, age, claim, UPI, claimed)).toBe(want);
    });
  it('while "I\'ve paid" is on its way, and after it failed, there is no way to pay', () => {
    expect(view('Placed', 1, 'sending')).toBe('claiming');
    expect(view('Placed', 73, 'sending')).toBe('claiming'); // the answer decides
    // What she said counts whatever the age: the late screen would forget it.
    for (const claimed of [0, 1, NOW]) for (const age of [1, 73, -2]) expect(view('Placed', age, 'none', UPI, claimed)).toBe('unsaved');
  });
  it.each([['', 'A'], ['no-at-sign', 'A'], ['a b@bank', 'A'], ['x@', 'A'], ['[OWNER: UPI ID]', 'A'], ['shop@bank&am=1', 'A'], ['shop@bank', ' ']])(
    'UPI ID "%s" with the name "%s": WhatsApp only', (vpa, payeeName) => {
      expect(canPay({ vpa, payeeName })).toBe(false);
      expect(view('Placed', 0, 'none', { vpa, payeeName })).toBe('noUpi');
    });
});

describe('the order on the page stays the same order', () => {
  const other = { ...order('Placed'), ref: 'TK-000000-FAKB', total: 1 };
  it('a new status of the same order moves it on', () => {
    for (const [status, screen] of [['Payment claimed', 'paymentClaimed'], ['Paid', 'paymentClaimed'], ['Expired', 'expired'], ['Cancelled', 'cancelled']])
      expect(follow(order(), order(status), NOW)).toEqual({ order: order(status), screen, newer: null });
  });
  it('an old record never brings the way to pay back, and changes neither total nor token', () => {
    expect(follow(order('Payment claimed'), order(), NOW).screen).toBe('paymentClaimed');
    expect(follow(order(), { ...order('Paid'), total: 1, claimToken: 'x' }, NOW).order).toEqual(order('Paid'));
  });
  it('another order is named and never shown', () => {
    expect(follow(order(), other, NOW)).toEqual({ order: order(), screen: 'placed', newer: 'TK-000000-FAKB' });
    expect(follow(order(), { ...other, status: 'Paid' }, NOW).order).toEqual(order());
  });
  it('without a record it stays, and closes after 72 hours', () => {
    expect(follow(order(), null, NOW)).toEqual({ order: order(), screen: 'placed', newer: null });
    expect(follow(order('Placed', 73), null, NOW).screen).toBe('closed');
  });
});

describe('what she said about paying', () => {
  it('stays, whatever the record says or lacks', () => {
    for (const kept of [null, order(), { ...order(), ref: 'TK-000000-FAKB' }, { ...order(), ref: 'TK-000000-FAKB', claimed: undefined }, order('Expired')])
      for (const claimed of [0, NOW]) expect(follow(order('Placed', 0, claimed), kept, NOW).order.claimed).toBe(claimed);
  });
  it('comes from the record of the same order only, also with a new status', () => {
    expect(follow(order(), order('Placed', 0, 0), NOW).order.claimed).toBe(0);
    expect(follow(order(), order('Expired', 0, 5), NOW).order).toEqual(order('Expired', 0, 5));
    expect(follow(order('Placed', 0, 5), order('Placed', 0, 0), NOW).order.claimed).toBe(0); // the other tab got no answer
    expect(follow(order(), { ...order('Placed', 0, 5), ref: 'TK-000000-FAKB' }, NOW).order.claimed).toBeUndefined();
  });
  it.each([[undefined, false], [0, false], [NOW, true], [NOW - 29_000, true], [NOW - 31_000, false], [NOW + 31_000, false]])('claimed %s: on its way %s', (claimed, want) =>
    expect(onItsWay(order('Placed', 0, claimed as number), NOW)).toBe(want));
});

describe('the payee (R-05)', () => {
  it('the sentence names who gets the money, and says that it is not the shop\'s name', () => {
    for (const known of [true, false]) {
      expect(payeeText(known)).toContain(SITE.upi.payeeName);
      expect(payeeText(known)).toMatch(/not (show the name )?Tantu Kala/);
    }
  });
  it('is the UPI ID that Suhas set. A change of it must be meant', () => {
    expect(createHash('sha256').update(SITE.upi.vpa).digest('hex').slice(0, 16)).toBe('2c025c2ececf011b');
    expect(canPay()).toBe(true);
  });
  it('the link carries that ID and name, exactly the total and the number', () => {
    const raw = upiLink(1800, 'TK-000000-FAKA');
    expect(raw).not.toContain('+'); // some UPI apps would show it
    expect(raw).toContain('Tantu%20Kala%20TK-000000-FAKA');
    const link = new URL(raw);
    expect(Object.fromEntries(link.searchParams)).toEqual({ pa: SITE.upi.vpa, pn: SITE.upi.payeeName, am: '1800.00', cu: 'INR', tn: 'Tantu Kala TK-000000-FAKA' });
  });
});

describe('the answer to "I\'ve paid"', () => {
  const reply = (body: unknown) => claimResult(checkReply('order.claimPaid', JSON.stringify(body)));
  const ok = (status: string) => reply({ ok: true, data: { status, upi: 'other@bank' }, serverTime: '2026-01-05T06:30:00.000Z' });
  it.each(['Payment claimed', 'Paid', 'In making', 'Shipped', 'Delivered', 'Expired', 'Cancelled'])('%s is saved, and nothing else of the reply gets through', (status) =>
    expect(ok(status)).toEqual({ status }));
  it('"Placed" and a status nobody knows are not saved', () => {
    expect(ok('Placed')).toEqual({ code: 'BAD_REPLY', retry: true, unsure: true });
    expect(ok('Thanks')).toEqual({ code: 'BAD_REPLY', retry: true, unsure: true });
  });
  // A fault in the script can come after the writing; a refusal cannot.
  it.each([['NOT_FOUND', false, false], ['RATE_LIMITED', true, false], ['SERVER', true, true], ['SERVER', false, false]])('%s, retryable %s: perhaps saved %s', (code, retryable, unsure) =>
    expect(reply({ ok: false, error: { code, message: 'x', retryable } })).toEqual({ code, retry: retryable, unsure }));
  it.each(['OFFLINE', 'TIMEOUT', 'BAD_REPLY'] as const)('%s can be tried again', (code) => expect(claimResult(noReply(code))).toEqual({ code, retry: true, unsure: true }));
});

describe('the words', () => {
  const VIEWS: View[] = ['pay', 'noUpi', 'claiming', 'unsaved', 'claimed', 'done', 'expired', 'cancelled', 'late', 'clock'];
  it('"Your order is placed" only on the page that got the order itself', () => {
    expect(titleOf('pay', true)).toBe('Your order is placed');
    expect(titleOf('pay', false)).toBe('Your last order');
  });
  it('"thank you" only after the server said so, and nowhere that a payment is confirmed or arrived', () => {
    for (const v of VIEWS) {
      const all = `${titleOf(v, true)} ${titleOf(v, false)} ${closedText(v, 'X')}`;
      expect(/thank/i.test(all), v).toBe(v === 'claimed' || v === 'done');
      expect(all, v).not.toMatch(/not paid/i); // the page cannot know
      expect(all, v).not.toMatch(/confirmed|received your payment|payment (?:is|was) (?:received|complete)/i);
    }
  });
  it('a closed order says that she must not pay (again), its number, and not what the heading said already', () => {
    for (const v of ['late', 'clock', 'expired', 'cancelled'] as View[]) {
      expect(closedText(v, 'TK-1')).toMatch(/please don't pay/i);
      expect(closedText(v, 'TK-1')).toContain('order TK-1');
      expect(closedText(v, 'TK-1')).not.toContain(titleOf(v, true));
    }
  });
  it('WhatsApp: "I paid" only from somebody who said so', () => {
    expect(question('late', order('Placed', 0, 0))).toBe('Hello, is order TK-000000-FAKA still open?');
    expect(question('expired', order('Expired'))).toBe('Hello, I have a question about order TK-000000-FAKA.');
    expect(question('expired', order('Expired', 0, 0))).toBe('Hello, I have a question about order TK-000000-FAKA. I paid ₹679.');
    expect(question('pay', order())).toBe('Hello, I have paid ₹679 for order TK-000000-FAKA.');
    for (const v of ['unsaved', 'claimed', 'done'] as View[]) expect(question(v, order())).toContain('I paid ₹679.');
    expect(question('noUpi', order())).toBe('Hello, how can I pay for order TK-000000-FAKA?');
  });
  it('the amounts are shown only when they belong to the total of the order', () => {
    const sums = { itemsSubtotal: 700, discount: 140, delivery: 89, wrapFee: 30, total: 679 };
    expect(amounts(sums, 679)).toEqual([['Pieces', '₹700'], ['Offer', '−₹140'], ['Delivery and packing', '₹89'], ['Gift wrap', '₹30']]);
    expect(amounts({ ...sums, discount: 0, delivery: 0, wrapFee: 0, itemsSubtotal: 679 }, 679)).toEqual([['Pieces', '₹679'], ['Delivery and packing', 'Free']]);
    expect(amounts(sums, 680)).toEqual([]);
    expect(amounts(undefined, 679)).toEqual([]);
  });
});
