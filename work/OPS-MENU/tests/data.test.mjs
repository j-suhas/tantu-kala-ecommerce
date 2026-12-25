// tk-test-data on OPS-MENU part A. Run: npx vitest run --root work/OPS-MENU
// What is left here fails on purpose: D1, D2 and D7 ask for a way that the lead's decisions in fix round 1 replaced.
// The decided way is in tests/gs/ops-fixes.test.mjs and ops-steps.test.mjs, the rest of this file in tests/gs/ops-data.test.mjs.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { at, customer, DAY, ME, NEXT, OTHER, put, row, shop, start, UTR } from '../../../tests/gs/owner-kit.mjs';

const readme = readFileSync(new URL('../../../apps-script/README.md', import.meta.url), 'utf8');
const part = (title) => readme.split(`\n### ${title}\n`)[1].split('\n### ')[0];
const place = (s, ref) => s.sheet('Orders').rows.findIndex((r) => r[0] === ref) + 1;
const hand = (s, ref, status) => s.edit('Orders', place(s, ref), 'status', [[status]]);
/** Runs a job and gives the email it sent, or ''. */
const job = (s, name) => { const n = s.g.mail.length; s.ctx[name](); return s.g.mail.slice(n).map((m) => m[2]).join('\n'); };
describe('findings whose test the decisions replaced', () => {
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
  test('D7: a wrong phone put right on a paid order, then Mark paid again: the order counts once', () => {
    const s = put(shop(), ME);
    start(s, 'markPaid', ME, UTR);
    s.setCell('Orders', 0, 'phone', OTHER);
    start(s, 'markPaid', ME);
    expect(s.rows('Customers').reduce((n, c) => n + c.paidOrders, 0)).toBe(1);
  });
});
