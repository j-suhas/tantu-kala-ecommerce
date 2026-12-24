// tk-test-data on OPS-MENU part A. Run: npx vitest run --root work/OPS-MENU
// Part 1 and 2 hold. Part 3 fails on purpose: each test is one finding of data.md. Where words in the README would be
// enough, the test takes them as a repair too. Made-up people only.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { createScript, during, HOUR, SETUP } from '../../../tests/gs/harness.mjs';
import { at, customer, DAY, flip, ME, NEXT, OTHER, OWNER, put, row, shop, start, UTR } from '../../../tests/gs/owner-kit.mjs';
import { runMonth } from './month.mjs';

const readme = readFileSync(new URL('../../../apps-script/README.md', import.meta.url), 'utf8');
const part = (title) => readme.split(`\n### ${title}\n`)[1].split('\n### ')[0];
const copyAdvice = readme.split('\n- ').find((l) => l.startsWith('When you copy a row'));
const place = (s, ref) => s.sheet('Orders').rows.findIndex((r) => r[0] === ref) + 1;
const hand = (s, ref, status) => s.edit('Orders', place(s, ref), 'status', [[status]]);
/** Runs a job and gives the email it sent, or ''. */
const job = (s, name) => { const n = s.g.mail.length; s.ctx[name](); return s.g.mail.slice(n).map((m) => m[2]).join('\n'); };
const COPY = 'TK-260101-WWWW';
/** Copies a row and does what the README says: no key, no paymentRef, another ref, the status chosen again. */
const copyAsTold = (s, from, status, more = {}) => {
  const { rows } = s.sheet('Orders');
  const copy = [...rows[place(s, from) - 1]];
  for (const [c, v] of Object.entries({ key: '', paymentRef: '', ref: COPY, ...more })) copy[rows[0].indexOf(c)] = v;
  rows.push(copy);
  hand(s, COPY, status);
};

describe('1. forty days against a record of its own', () => {
  for (const seed of [2, 5])
    test(`seed ${seed}: every cell, every email and every window as the record says`, () => {
      const { stats } = runMonth(seed);
      console.log(JSON.stringify(stats));
      expect(stats.orders).toBeGreaterThan(290);
      for (const n of ['paid', 'shipped', 'late', 'expired', 'failedDigests', 'missedDays', 'sorts', 'copies', 'deleted', 'refused', 'handPaid', 'revived']) expect(stats[n], n).toBeGreaterThan(0);
    }, 120_000);
});

describe('2. the advice after a fault, word by word, ends in a right Sheet', () => {
  const BEFORE = { status: 'Shipped', paymentRef: 'cash', paidAt: at(-DAY), statusAt: at(-DAY) };
  test('EXPIRE_MOVED: status and statusAt put back together; the right order closes the next morning', () => {
    const s = put(put(shop(), ME, { statusAt: at(-4 * DAY) }), NEXT, BEFORE);
    const was = row(s, NEXT);
    during(s, 'Orders.setValues', 'before', () => flip(s));
    expect(() => s.ctx.dailyJob()).toThrow(/EXPIRE_MOVED/);
    expect(row(s, NEXT).status).toBe('Expired');
    s.edit('Orders', place(s, NEXT), 'status', [[was.status, was.statusAt]]);
    s.g.now += DAY;
    s.ctx.dailyJob();
    expect([row(s, NEXT), row(s, ME).status]).toEqual([was, 'Expired']);
  });
  test('Mark paid, sorted in between: the five cells put back, then again', () => {
    const s = put(put(shop(), ME), NEXT, BEFORE);
    const was = row(s, NEXT);
    during(s, 'Orders.setValues', 'before', () => flip(s));
    expect(start(s, 'markPaid', ME, UTR)).toContain('status, statusAt, claimedAt, paidAt, paymentRef');
    s.edit('Orders', place(s, NEXT), 'status', [[was.status, was.statusAt, was.claimedAt, was.paidAt, was.paymentRef]]);
    expect(start(s, 'markPaid', ME, UTR)).toBe(`${ME} is Paid.`);
    expect(row(s, NEXT)).toEqual(was);
    expect(customer(s)).toMatchObject({ paidOrders: 2, netRevenue: 800 });
  });
  test('an empty new Sheet: the windows stop, and after the tabs are made no job sends anything', () => {
    const s = createScript({ props: { ...SETUP, OWNER_EMAIL: OWNER } });
    s.addSheet('Sheet1');
    for (const item of ['markPaid', 'markShipped']) { s.ctx[item](); expect(s.g.dialogs.at(-1).text).toMatch(/^Nothing was changed. A tab is missing/); }
    for (const name of ['dailyJob', 'nightlyJob']) expect(() => s.ctx[name]()).toThrow(/See the README/);
    s.ctx.migrateTestSheet();
    expect(job(s, 'dailyJob') + job(s, 'nightlyJob')).toBe('');
  });
});

describe('3. findings: these fail until they are repaired', () => {
  test('D1: Mark paid on the wrong order, set back: the right order can get the number', () => {
    const s = put(put(shop(), ME), NEXT, { phone: OTHER });
    start(s, 'markPaid', ME, UTR); // the customer of NEXT paid
    hand(s, ME, 'Payment claimed');
    const text = start(s, 'markPaid', NEXT, UTR);
    expect(text === `${NEXT} is Paid.` || /empty[^.]*`?paymentRef/i.test(text + part('Mark paid')), text).toBe(true);
  });
  test('D2: a delivered order without a number: the advice of the night does not leave it at Paid', () => {
    const s = put(shop(), ME, { status: 'Paid', paidAt: at(-DAY) });
    start(s, 'markShipped', ME, '', 'EM000000000IN');
    hand(s, ME, 'Delivered');
    const mail = job(s, 'nightlyJob');
    expect(mail).toContain('Set the status to Payment claimed, then choose Mark paid');
    hand(s, ME, 'Payment claimed');
    start(s, 'markPaid', ME, UTR);
    const tells = /Shipped|Delivered/.test(mail + part('Mark paid'));
    expect(row(s, ME).status === 'Delivered' || tells, `now ${row(s, ME).status}`).toBe(true);
  });
  test('D3a: a copy of a Placed order, its status chosen again: it has three days, not one', () => {
    const s = put(shop(), ME, { createdAt: at(-60 * HOUR), statusAt: at(-60 * HOUR) });
    copyAsTold(s, ME, 'Placed');
    s.g.now += DAY;
    s.ctx.dailyJob();
    expect(row(s, COPY).status === 'Placed' || /another status/i.test(copyAdvice), `the next morning: ${row(s, COPY).status}`).toBe(true);
  });
  test('D3b: a copy of a delivered order has the times of the new order', () => {
    const s = put(shop(), ME, { status: 'Delivered', paymentRef: UTR, createdAt: at(-20 * DAY), statusAt: at(-9 * DAY), paidAt: at(-19 * DAY), shippedAt: at(-12 * DAY), deliveredAt: at(-9 * DAY) });
    copyAsTold(s, ME, 'Placed', { phone: OTHER });
    start(s, 'markPaid', COPY, '600112345679');
    start(s, 'markShipped', COPY, '', 'EM000000001IN');
    s.g.now += 3 * DAY;
    hand(s, COPY, 'Delivered');
    const isTold = ['createdAt', 'deliveredAt'].every((c) => copyAdvice.includes(c));
    expect(isTold || (row(s, COPY).deliveredAt > row(s, COPY).shippedAt && customer(s).lastOrderAt >= at(0))).toBe(true);
  });
  test('D3c: an order written down as the README says is no fault for the nightly check', () => {
    const s = put(shop(), ME, { status: 'Payment claimed' });
    copyAsTold(s, ME, 'Placed');
    const mail = job(s, 'nightlyJob');
    expect(!mail.includes(COPY) || copyAdvice.includes('OrderItems'), mail).toBe(true);
  });
  test('D4: items of an order that broke off, "you need to do nothing": not an email every week for good', () => {
    const s = shop();
    s.seed('OrderItems', { ref: ME, slug: 'sample-rakhi-red', lineTotal: 180 });
    let mails = 0;
    for (let i = 0; i < 22; i++, s.g.now += DAY) if (job(s, 'nightlyJob')) mails++;
    expect(mails <= 1 || !readme.includes('You need to do nothing'), `${mails} emails in 22 nights`).toBe(true);
  });
  test('D5: 45 unpaid orders of one day: each is named for its one reminder', () => {
    const s = shop();
    const refs = Array.from({ length: 45 }, (_, i) => `TK-251231-A${'ABCDEFGHJK'[Math.floor(i / 10)]}${'ABCDEFGHJK'[i % 10]}A`);
    for (const ref of refs) put(s, ref, { createdAt: at(-30 * HOUR), statusAt: at(-30 * HOUR) });
    const seen = new Set();
    for (let i = 0; i < 2; i++, s.g.now += DAY) for (const ref of (job(s, 'dailyJob').split('Not paid yet')[1] ?? '').match(/TK-[\w-]+/g) ?? []) seen.add(ref);
    expect(seen.size).toBe(45);
  });
  test('D6: a column was inserted: the Log row of the job, or its line in the README, leads to the cause', () => {
    const s = put(shop(), ME);
    s.sheet('Orders').maxCols++;
    s.sheet('Orders').rows.forEach((r) => r.splice(3, 0, ''));
    expect(() => s.ctx.dailyJob()).toThrow(/EXPIRE_FAILED/);
    const line = part('Set up the daily jobs').split('\n').find((l) => l.startsWith('| `EXPIRE_FAILED`'));
    expect(`${s.rows('Log').at(-1).error} ${line}`).toContain('SETUP');
  });
  test('D7: a wrong phone put right on a paid order, then Mark paid again: the order counts once', () => {
    const s = put(shop(), ME);
    start(s, 'markPaid', ME, UTR);
    s.setCell('Orders', 0, 'phone', OTHER);
    start(s, 'markPaid', ME);
    expect(s.rows('Customers').reduce((n, c) => n + c.paidOrders, 0)).toBe(1);
  });
  test('D8: an order whose createdAt is no time is named by the morning or by the night', () => {
    const s = put(shop(), ME, { createdAt: '24/12/2026 10:00' });
    expect(job(s, 'dailyJob') + job(s, 'nightlyJob')).toContain(ME);
  });
  test('D9: an order set back to Placed: the reminder does not call that time the day it was placed', () => {
    const s = put(shop(), ME, { status: 'Expired', createdAt: at(-6 * DAY), statusAt: at(-2 * DAY) });
    hand(s, ME, 'Placed');
    s.g.now += 25 * HOUR;
    const line = job(s, 'dailyJob').split('Not paid yet')[1].split('\n')[1];
    expect(line).not.toContain('placed 2026-01-01');
  });
  test('D10: two mornings without an email: an order that had its reminder due then is not closed in silence', () => {
    const s = put(shop(), ME, { createdAt: at(0), statusAt: at(0) }); // noon
    s.g.now += 21 * HOUR; // 9:00 the next day
    expect(job(s, 'dailyJob')).toMatch(/^New orders/);
    s.g.fail.mail = () => { throw new Error('away'); };
    for (let i = 0; i < 2; i++) { s.g.now += DAY; expect(() => s.ctx.dailyJob()).toThrow(/DIGEST_FAILED/); }
    s.g.fail = {};
    s.g.now += DAY;
    const mail = job(s, 'dailyJob');
    expect(row(s, ME).status).toBe('Expired');
    expect(mail).toContain(ME);
  });
});
