// Findings of the breaker on L3-2 that are repaired, with their numbers in work/L3-2/tests/breaker.md.
import { describe, expect, test } from 'vitest';
import { PHONE } from '../contracts/load.mjs';
import { during, example, HOUR, NOON, probe, readyScript, SETUP } from './harness.mjs';

const shop = (props) => readyScript({ props: { ...SETUP, OWNER_EMAIL: 'owner (fake)', ...props } });
const FULL = example('order.create', 'full order').request;
const order = (i = 0, change) => {
  const m = structuredClone(FULL);
  m.key = `FAKE-brk-key--${String(i).padStart(8, '0')}`;
  m.payload.customer.phone = String(Number(PHONE) + i);
  change?.(m.payload, m);
  return m;
};
const ask = (ref, claimToken) => ({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref, claimToken } });
const claim = (s, ref) => s.post(ask(ref, s.ctx.token_('claim', ref, '')));
const at = (ms) => new Date(NOON + ms);
const seed = (s, ref, over) =>
  s.seed('Orders', { ref, key: `key-${ref}`, createdAt: at(-HOUR), channel: 'website', name: 'Sample Customer', total: 519, status: 'Placed', statusAt: at(-HOUR), ...over });
const rowsOf = (s) => s.sheet('Orders').rows;
const lastLog = (s) => s.rows('Log').at(-1);
const ME = 'TK-000000-FAKA';
const NEXT = 'TK-000000-FAKB';
const row = (s, ref) => s.rows('Orders').find((r) => r.ref === ref);
const drop = (s, ref) => rowsOf(s).splice(rowsOf(s).findIndex((r) => r[0] === ref), 1);
const column = (s, name) => rowsOf(s)[0].indexOf(name);
const addColumn = (s, name) => {
  const i = column(s, name);
  s.sheet('Orders').maxCols++;
  for (const r of rowsOf(s)) { while (r.length < i) r.push(''); r.splice(i, 0, ''); }
  return () => rowsOf(s).forEach((r) => r.splice(i, 1));
};
const pair = () => { const s = shop(); seed(s, ME); seed(s, NEXT, { status: 'Paid' }); return s; };

describe('L3-2, repaired findings of the breaker', () => {
  describe('1: the row of the claim is deleted at the moment of the write', () => {
    test('try again, CLAIM_MOVED, and the next try says that the order is gone', () => {
      const s = pair();
      const done = during(s, 'Orders.setValues', 'before', () => drop(s, ME));
      expect(claim(s, ME)).toEqual(example('order.claimPaid', 'try again').reply);
      expect(done.yet).toBe(true);
      expect(lastLog(s)).toMatchObject({ code: 'SERVER', error: 'CLAIM_MOVED' });
      expect(claim(s, ME).error.code).toBe('NOT_FOUND');
    });
    test('only a fault in the second look keeps the ok', () => {
      const s = pair();
      const p = probe(s);
      let isWritten = false;
      p.hook = (c) => {
        if (c.name === 'ScriptLock.releaseLock' && c.when === 'after') isWritten = true;
        else if (isWritten && c.name === 'Orders.getValues') { p.hook = null; throw new Error('away'); }
      };
      expect(claim(s, ME).data).toEqual({ status: 'Payment claimed' });
      expect(p.hook).toBe(null);
    });
  });

  describe('2: a column is inserted after the check of the first row and before the write', () => {
    test('an order: after the owner removes that column again, the total is still in the Sheet', () => {
      const s = shop();
      let undo;
      const done = during(s, 'LockService.getScriptLock', 'before', () => (undo = addColumn(s, 'total')));
      const reply = s.post(order(1));
      expect(done.yet).toBe(true);
      undo();
      expect(reply).toEqual(example('order.create', 'try again').reply);
      expect(lastLog(s).error).toBe('SETUP');
      // No email for the order, but the one about the set-up (FIX, 1.7).
      expect([s.rows('Orders'), s.rows('OrderItems'), s.g.mail.map((m) => m[1])]).toEqual([[], [], ['Tantu Kala, the shop cannot save orders now']]);
      expect(s.post(order(1)).ok).toBe(true);
      expect(s.rows('Orders')[0].total).toBe(519);
    });
    test('a column in OrderItems: the same, and no item is left behind', () => {
      const s = shop();
      const rows = s.sheet('OrderItems').rows;
      during(s, 'LockService.getScriptLock', 'before', () => rows[0].splice(3, 0, ''));
      expect(s.post(order(1))).toEqual(example('order.create', 'try again').reply);
      expect([s.rows('Orders').length, rows.length]).toEqual([0, 1]);
    });
    test('a claim: nothing written, and the next try is noted', () => {
      const s = shop();
      seed(s, ME, { status: 'Expired' });
      let undo;
      during(s, 'LockService.getScriptLock', 'before', () => (undo = addColumn(s, 'claimedAt')));
      const reply = claim(s, ME);
      undo();
      expect(reply).toEqual(example('order.claimPaid', 'try again').reply);
      expect(lastLog(s).error).toBe('SETUP');
      expect(row(s, ME).claimedAt).toBe('');
      expect(claim(s, ME).data).toEqual({ status: 'Expired' });
      expect(+row(s, ME).claimedAt).toBe(NOON);
    });
  });

  describe('3 and 7: what gets into the email', () => {
    const bodyFor = (city) => { const s = shop(); expect(s.post(order(1, (p) => (p.customer.city = city))).ok).toBe(true); return s.g.mail[0][2]; };
    const half = [PHONE.slice(0, 5), PHONE.slice(5)];
    for (const [name, sign] of Object.entries({ comma: ', ', 'long dash': '\u2013', 'dash that does not break': '\u2011', plus: '+', colon: ':', 'invisible joiner': '\u200d' }))
      test(`a phone with a ${name} in the middle stays in the Sheet`, () => {
        expect(bodyFor(`Pune ${half.join(sign)}`)).toContain('(see the Sheet)');
      });
    test('an email address with the wide @ of a phone keyboard stays in the Sheet', () => {
      expect(bodyFor(['sample', 'example.com'].join('\uff20'))).toContain('(see the Sheet)');
    });
    test('a web address that ends in .\u092d\u093e\u0930\u0924 is broken up like every other one', () => {
      expect(bodyFor('evil.\u092d\u093e\u0930\u0924')).not.toContain('evil.\u092d');
    });
  });

  test('6: the Log says that the customer row is missing, also when the email failed too', () => {
    const s = shop();
    s.g.quota = 0;
    s.g.fail.open = (n) => { if (n === 'Customers') throw new Error('away'); };
    s.post(order(1));
    expect(lastLog(s).error).toBe('AFTER_SAVE NO_EMAIL');
  });

  test('5: the email does not say whether the customer has paid: the script does not know', () => {
    const s = shop();
    s.post(order(1));
    expect(s.g.mail[0][2]).not.toMatch(/not paid/i);
    expect(s.g.mail[0][2]).toMatch(/Look for the payment in your UPI app before you start\.$/);
  });
});
