// F8 of work/SCRIPT-FIX/findings.md: dates are compared exactly, and the day changes at midnight in India, not before.
import { describe, expect, test } from 'vitest';
import { contract, PHONE } from '../contracts/load.mjs';
import { example, HOUR, MINUTE, NOON, readyScript } from './harness.mjs';
import { at, DAY, ME, put, shop, start } from './owner-kit.mjs';

const MIDNIGHT = NOON + 12 * HOUR; // the 2nd of January starts
const order = (n) => ({ ...structuredClone(example('order.create', 'smallest order').request), key: `FAKE-midnight-${String(n).padStart(8, '0')}` });

test('two dates are the same only when their times are, also those of the script and deep inside', () => {
  const s = readyScript();
  const [a, b] = [s.date(NOON), s.date(NOON + 1)];
  for (const [x, y] of [[a, b], [a, new Date(NOON + 1)], [new Date(NOON), b]]) {
    for (const wrap of [(v) => ({ v }), (v) => [{ rows: [v] }]]) {
      expect(() => expect(wrap(x)).toMatchObject(wrap(y))).toThrow();
      expect(() => expect(wrap(x)).toEqual(wrap(y))).toThrow();
    }
  }
  expect({ v: a, w: 1 }).toMatchObject({ v: s.date(NOON) });
  expect({ v: a }).toEqual({ v: new Date(NOON) });
});

describe('one millisecond before midnight in India, and midnight', () => {
  const sides = [['23:59', MIDNIGHT - 1, '260101'], ['00:00', MIDNIGHT, '260102']];
  test('the day in the reference is the day of createdAt', () => {
    for (const [what, now, day] of sides) {
      const s = readyScript();
      s.g.now = now;
      const { ref } = s.post(order(1)).data;
      expect(ref.slice(3, 9), what).toBe(day);
      const time = new Date(now);
      expect(s.rows('Orders')[0]).toMatchObject({ ref, createdAt: time, statusAt: time });
      expect(s.rows('Customers')[0].firstOrderAt).toEqual(time);
    }
  });
  test('a full day is full until the last moment, and the next one starts empty', () => {
    const s = readyScript();
    for (let i = 0; i < contract.limits['order.day'].count; i++) s.seed('Orders', { ref: `TK-X-${i}`, key: `FAKE-k-${i}`, createdAt: new Date(MIDNIGHT - HOUR), channel: 'website', status: 'Placed' });
    s.g.now = MIDNIGHT - 1;
    expect(s.post(order(1)).error.code).toBe('RATE_LIMITED');
    s.g.now = MIDNIGHT;
    expect(s.post(order(1)).ok).toBe(true);
  });
  test('a quote can be paid on its whole last day, and the morning after closes it', () => {
    const s = put(shop(), ME, { quoteValidUntil: '2026-01-01', statusAt: at(-HOUR), createdAt: at(-HOUR) });
    const link = new URLSearchParams(new URL(/https:\S+/.exec(start(s, 'makePaymentLink', ME))[0]).hash.slice(1));
    const pay = () => s.post({ v: 1, action: 'order.payInfo', buildId: 'b1', hp: '', payload: { ref: ME, payToken: link.get('t') } });
    const status = () => s.rows('Orders')[0].status;
    s.g.now = MIDNIGHT - 1;
    expect(pay().ok).toBe(true);
    s.ctx.dailyJob();
    expect(status()).toBe('Placed');
    s.g.now = MIDNIGHT;
    expect(pay().ok).toBe(false);
    s.ctx.dailyJob();
    expect(s.rows('Orders')[0]).toMatchObject({ status: 'Expired', statusAt: new Date(MIDNIGHT) });
  });
  test('72 hours are counted in hours and not in days', () => {
    const placed = MIDNIGHT - 1 - 72 * HOUR;
    const s = put(shop(), ME, { createdAt: new Date(placed), statusAt: new Date(placed), phone: `+91${PHONE}` });
    s.g.now = MIDNIGHT - 1;
    s.ctx.dailyJob();
    expect(s.rows('Orders')[0].status).toBe('Placed');
    s.g.now = MIDNIGHT;
    s.ctx.dailyJob();
    expect(s.rows('Orders')[0].status).toBe('Expired');
  });
  test('one list for each day of India: a second start at 23:59 sends nothing, at 00:00 it does', () => {
    const s = put(shop(), ME, { status: 'Payment claimed', claimedAt: at(-HOUR) });
    const run = (now) => { s.g.now = now; s.ctx.dailyJob(); return s.g.mail.map((m) => m[1]); };
    expect(run(MIDNIGHT - MINUTE)).toEqual(['Tantu Kala, daily list of 2026-01-01']);
    expect(run(MIDNIGHT - 1)).toHaveLength(1);
    expect(run(MIDNIGHT)).toEqual(['Tantu Kala, daily list of 2026-01-01', 'Tantu Kala, daily list of 2026-01-02']);
    expect(run(MIDNIGHT + DAY - 1)).toHaveLength(2);
  });
});
