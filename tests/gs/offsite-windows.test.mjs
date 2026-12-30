// SCRIPT-FIX, tk-test-data: two and three windows of Log off-site order for one order (F1), at every call to Google, with
// each answer, a busy lock and an answer that got lost. The rule: never one row more without a question, never one less.
import { describe, expect, test } from 'vitest';
import { PHONE } from '../contracts/load.mjs';
import { example, HOUR } from './harness.mjs';
import { probeAll } from './drive-kit.mjs';
import { at, put, shop } from './owner-kit.mjs';

const FIVE = ['', '1 sample rakhi red', 'Sample Customer', PHONE, '1 Sample Street, Pune 411038'];
const ASKS = /Is this one more order\?/;
/** Every how many calls something happens. OFFSITE_STEP=1 tries each of them; that takes some minutes. */
const STEP = Number(process.env.OFFSITE_STEP) || 13;

/** One more window from start to end, while the first one waits. */
const other = (s, ...last) => {
  const { answers, dialogs } = s.g;
  s.g.answers = [...FIVE, ...last];
  s.g.dialogs = [];
  s.ctx.logOffsiteOrder();
  const mine = s.g.dialogs;
  Object.assign(s.g, { answers, dialogs });
  return mine;
};
const site = (s) => {
  const m = structuredClone(example('order.create', 'smallest order').request);
  m.key = 'FAKE-order-key-0000099';
  const reply = s.post(m);
  expect(reply, JSON.stringify([reply, s.rows('Log').at(-1)])).toMatchObject({ ok: true, data: { total: 269 } });
};
/** A shop that has its price list already: in the very first second of a new one an order of the site can get "try again". */
const open = () => {
  const s = shop();
  const m = structuredClone(example('order.create', 'smallest order').request);
  m.payload.clientTotals = { itemsSubtotal: 1, discount: 0, delivery: 0, wrapFee: 0, total: 1 };
  expect(s.post(m).error.code).toBe('PRICE_CHANGED');
  return s;
};
/** Runs the first window. events: { call: work }. Gives how often it was asked, and how many calls it made. */
const first = (s, events, answers) => {
  const p = probeAll(s);
  let calls = 0;
  let isBusy = false;
  const done = [];
  p.hook = () => {
    if (isBusy) return;
    calls++;
    const due = Object.keys(events).filter((k) => !done.includes(k) && calls >= Number(k));
    if (due.length === 0 || s.g.locked) return; // while the lock is held the other one waits
    isBusy = true;
    for (const k of due) { done.push(k); events[k](s); }
    isBusy = false;
  };
  s.g.answers = [...FIVE, ...answers];
  s.g.dialogs.length = 0;
  s.ctx.logOffsiteOrder();
  p.hook = null;
  const texts = s.g.dialogs.map((d) => d.text);
  return { calls, done: done.length, asked: texts.filter((t) => ASKS.test(t)).length, texts, last: texts.at(-1) };
};
const whole = (s, count, about) => {
  const orders = s.rows('Orders');
  expect(orders, about).toHaveLength(count);
  expect(new Set(orders.map((o) => o.ref)).size, about).toBe(count);
  expect(new Set(orders.map((o) => o.key)).size, about).toBe(count);
  expect(s.rows('OrderItems').map((i) => i.ref).sort(), about).toEqual(orders.map((o) => o.ref).sort());
  for (const o of orders) expect([o.total, o.itemsSubtotal, o.delivery, o.status], about).toEqual([269, 180, 89, 'Placed']);
  expect(s.rows('Customers'), about).toHaveLength(1);
};
const LENGTH = first(open(), {}, ['']).calls;
/** The call at which she presses the last OK: from there on every third one is tried. */
const LAST_OK = (() => {
  const s = open();
  let at = 0;
  const p = probeAll(s);
  p.hook = () => { if (s.g.answers.length > 0) at = p.calls.length; };
  s.g.answers = [...FIVE, ''];
  s.ctx.logOffsiteOrder();
  return at;
})();
const MOMENTS = Array.from({ length: LENGTH }, (_, i) => i + 1).filter((k) => (k < LAST_OK ? k % STEP === 0 : (k - LAST_OK) % Math.min(3, STEP) === 0));

describe('the twin comes at any moment', () => {
  for (const [who, twin] of [['another window', (s) => other(s, '')], ['the customer on the site', site]]) {
    for (const answer of ['NO', 'YES']) {
      test(`from ${who}, answer ${answer}`, () => {
        let seen = 0;
        for (const k of MOMENTS) {
          const s = open();
          let wasLate = false; // the first one was in the Sheet already: then the other window is the one that has to ask
          const got = first(s, { [k]: (x) => { wasLate = x.rows('Orders').length > 0; twin(x); } }, ['', answer, ...(answer === 'NO' ? [null, 'YES'] : [])]);
          const about = `call ${k} of ${LENGTH}: ${got.last}`;
          if (got.done === 0) continue; // it never got a turn
          if (wasLate) { whole(s, twin === site ? 2 : 1, about); continue; }
          seen++;
          expect(got.asked, about).toBe(1);
          whole(s, answer === 'YES' ? 2 : 1, about);
        }
        expect(seen).toBeGreaterThan(5);
      }, 60_000);
    }
  }
  test('three windows: she says Yes about the second, and is asked about the third too', () => {
    let twice = 0;
    for (let k = 1; k <= LENGTH; k += STEP * 3) {
      for (const m of [...MOMENTS.filter((x, i) => x > k && i % 4 === 0), LENGTH + 20, LENGTH + 40, LENGTH + 60, LENGTH + 90]) {
        for (const answer of ['NO', 'YES']) {
          const s = open();
          const third = (x) => { const texts = other(x, '', 'YES').map((d) => d.text); if (x.rows('Orders').length > 1) expect(texts.some((t) => ASKS.test(t))).toBe(true); };
          const got = first(s, { [k]: (x) => other(x, ''), [m]: third }, ['', 'YES', answer, ...(answer === 'NO' ? [null, 'YES'] : [])]);
          const about = `calls ${k} and ${m}, ${answer}: asked ${got.asked}, ${got.last}`;
          if (got.done < 2) continue;
          const mine = s.rows('Orders').length - 2; // did the first window save too?
          expect([0, 1], about).toContain(mine);
          if (got.asked === 2) { twice++; expect(mine, about).toBe(answer === 'YES' ? 1 : 0); }
          if (got.asked === 1) expect(mine, about).toBe(1);
          whole(s, 2 + mine, about);
        }
      }
    }
    expect(twice).toBeGreaterThan(3);
  }, 120_000);
});

describe('a fault in between', () => {
  test('the lock is busy, and the twin comes before she presses OK again', () => {
    for (const answer of ['NO', 'YES']) {
      const s = open();
      s.g.answers = [];
      const comes = () => { s.g.refuseLock = 0; other(s, ''); return ''; };
      s.g.dialogs.length = 0;
      s.g.answers = [...FIVE, () => { s.g.refuseLock = 1; return ''; }, comes, answer, ...(answer === 'NO' ? [null, 'YES'] : [])];
      s.ctx.logOffsiteOrder();
      expect(s.g.dialogs.filter((d) => ASKS.test(d.text))).toHaveLength(1);
      whole(s, answer === 'YES' ? 2 : 1, answer);
    }
  });
  test('Google fails at any call while it is saved: pressing OK again never makes a second row and never loses the order', () => {
    let faults = 0;
    for (let k = 1; k <= LENGTH; k += Math.max(1, STEP >> 2)) {
      for (const withTwin of [false, true]) {
        const s = open();
        const p = probeAll(s);
        let n = 0;
        let isOn = false;
        let isBroken = false;
        let where = '';
        p.hook = (c) => {
          if (!isOn || isBroken || ++n !== k || /^prompt|^alert|getUi|tryLock|releaseLock/.test(c.name)) return;
          isBroken = true;
          faults++;
          where = c.name;
          throw new Error('Google is away');
        };
        const again = () => { if (withTwin && isBroken) { p.hook = null; other(s, '', 'YES'); } return ''; };
        s.g.answers = [...FIVE, () => { isOn = true; return ''; }, again, 'YES', '', 'YES', null, 'YES'];
        s.g.dialogs.length = 0;
        s.ctx.logOffsiteOrder();
        s.g.locked = false;
        const last = s.g.dialogs.at(-1).text;
        const asked = s.g.dialogs.filter((d) => ASKS.test(d.text)).length;
        const orders = s.rows('Orders');
        const about = `call ${k}, twin ${withTwin}, broken at ${where}: ${last}`;
        expect(last, about).toMatch(/is saved, ₹269|was saved at the first try/);
        expect(orders.length, about).toBeLessThanOrEqual(withTwin && isBroken ? 2 : 1);
        expect(orders.length, about).toBeGreaterThan(0);
        expect(asked, about).toBeLessThanOrEqual(1);
        expect(new Set(orders.map((o) => o.key)).size, about).toBe(orders.length);
      }
    }
    expect(faults).toBeGreaterThan(20);
  }, 120_000);
});

describe('a twin with a reference of her own', () => {
  for (const ref of ['WA-7', '', 7, ' ', '=1+1', 'x'.repeat(300)]) {
    test(`"${String(ref).slice(0, 10)}": the window asks once; No saves nothing, Yes one more`, () => {
      for (const answer of ['NO', 'YES']) {
        const s = open();
        put(s, ref, { phone: `+91${PHONE}`, createdAt: at(-HOUR), statusAt: at(-HOUR), itemsSubtotal: 180, discount: 0, delivery: 89, wrapFee: 0, total: 269 });
        s.g.dialogs.length = 0;
        s.g.answers = [...FIVE, '', answer, ...(answer === 'NO' ? [null, 'YES'] : [])];
        s.ctx.logOffsiteOrder();
        expect(s.g.dialogs.filter((d) => ASKS.test(d.text))).toHaveLength(1);
        expect(s.rows('Orders')).toHaveLength(answer === 'YES' ? 2 : 1);
      }
    });
  }
});
