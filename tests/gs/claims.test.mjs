// order.claimPaid ("I've paid") through the real doPost (LLD-06 sections 2, 3 and 4; R-06, R-13, R-32).
import { describe, expect, test } from 'vitest';
import { contract, load } from '../contracts/load.mjs';
import { comparable, during, example, HOUR, MINUTE, NOON, probe, readyScript } from './harness.mjs';

const REF = 'TK-000000-FAKA';
const OTHER = 'TK-000000-FAKB';
const NOBODY = 'TK-000000-NNNN';
const NOT_FOUND = example('order.claimPaid', 'wrong token').reply;
const AGAIN = example('order.claimPaid', 'try again').reply;
const LIMIT = contract.limits['token.wrong'].count;
const CLAIMED = 'Payment claimed';

const at = (ms) => new Date(NOON + ms);
const tokenOf = (s, ref, purpose = 'claim', index = '') => s.ctx.token_(purpose, ref, index);
const ask = (ref, claimToken, more) => ({ v: 1, action: 'order.claimPaid', buildId: 'b1', hp: '', payload: { ref, claimToken }, ...more });
const claim = (s, ref = REF) => s.post(ask(ref, tokenOf(s, ref)));
const code = (reply) => (reply.ok ? 'OK' : reply.error.code);
const seed = (s, ref, over) => s.seed('Orders', { ref, key: `key-${ref}`, createdAt: at(-HOUR), channel: 'website', name: 'Sample Customer', note: '=1+1', total: 519, status: 'Placed', statusAt: at(-HOUR), ...over });
/** A script with an order next to two others. */
const withOrder = (over) => {
  const s = readyScript();
  seed(s, OTHER);
  seed(s, REF, over);
  seed(s, 'TK-000000-FAKC');
  return s;
};
const rowOf = (s, ref = REF) => s.rows('Orders').find((r) => r.ref === ref);
const book = (s) => JSON.stringify(s.sheet('Orders').rows);
const orderWrites = (s) => s.g.ops.filter((o) => o === 'write Orders').length;
const locks = (s) => s.g.ops.filter((o) => o === 'lock').length;
const lastLog = (s) => s.rows('Log').at(-1);

describe('every example of the contract', () => {
  const setups = {
    'claimed again': (s) => s.setCell('Orders', 1, 'status', CLAIMED),
    'claim after the owner marked it paid': (s) => s.setCell('Orders', 1, 'status', 'Paid'),
    'claim on an expired order': (s) => s.setCell('Orders', 1, 'status', 'Expired'),
    'claim on a cancelled order': (s) => s.setCell('Orders', 1, 'status', 'Cancelled'),
    'too many tries': (s) => s.ctx.take_('token.wrong', 'order.claimPaid', LIMIT),
    'right token after too many wrong ones': (s) => s.ctx.take_('token.wrong', 'order.claimPaid', LIMIT),
    'try again': (s) => (s.g.refuseLock = 1),
  };
  for (const c of load('order.claimPaid').cases) {
    test(c.id, () => {
      const s = withOrder();
      setups[c.id]?.(s);
      const request = structuredClone(c.request);
      // The examples hold a made-up token. The one that ends in 1 stands for the right one of FAKA.
      if (request.payload.claimToken === 'FAKE-claim-token-00001') request.payload.claimToken = tokenOf(s, REF);
      const before = book(s);
      const reply = s.post(request);
      expect(comparable(reply)).toEqual(comparable(c.reply));
      const writes = ['first claim', 'right token after too many wrong ones', 'claim on an expired order', 'claim on a cancelled order'];
      expect(book(s) !== before).toBe(writes.includes(c.id));
      expect(s.g.mail).toEqual([]);
    });
  }
});

describe('every status and a claim', () => {
  const NOW = at(0);
  // status in the Sheet, statusAt, claimedAt → reply, and the cells that change
  const table = [
    ['Placed', at(-HOUR), '', CLAIMED, { status: CLAIMED, statusAt: NOW, claimedAt: NOW }],
    ['Placed', at(-HOUR), at(-2 * HOUR), CLAIMED, { status: CLAIMED, statusAt: NOW, claimedAt: NOW }], // the owner set it back
    [CLAIMED, at(-HOUR), at(-HOUR), CLAIMED, {}],
    [CLAIMED, at(-HOUR), '', CLAIMED, {}],
    ['Paid', at(-HOUR), at(-2 * HOUR), 'Paid', {}],
    ['Paid', at(-HOUR), '', 'Paid', {}],
    ['In making', at(-HOUR), '', 'In making', {}],
    ['Shipped', at(-HOUR), '', 'Shipped', {}],
    ['Delivered', at(-HOUR), '', 'Delivered', {}],
    ...['Expired', 'Cancelled'].flatMap((status) => [
      [status, at(-HOUR), '', status, { claimedAt: NOW }],
      [status, at(-HOUR), at(-2 * HOUR), status, { claimedAt: NOW }], // claimed before it was closed
      [status, at(-HOUR), at(-MINUTE), status, {}], // claimed after it was closed
      [status, at(-HOUR), at(-HOUR), status, {}],
      [status, '', '', status, { claimedAt: NOW }],
      [status, 'yesterday', at(-HOUR), status, {}],
      [status, at(-HOUR), 'yesterday', status, { claimedAt: NOW }],
      [status, at(HOUR), at(-HOUR), status, {}], // a time that is still to come: or every repeat would write
    ]),
  ];
  for (const [status, statusAt, claimedAt, answer, change] of table) {
    const show = (v) => (v instanceof Date ? `${(v - NOON) / MINUTE} min` : v || 'empty');
    test(`${status}, statusAt ${show(statusAt)}, claimedAt ${show(claimedAt)}`, () => {
      const s = withOrder({ status, statusAt, claimedAt });
      const before = s.rows('Orders');
      const reply = claim(s);
      expect(reply).toMatchObject({ ok: true, data: { status: answer } });
      const wanted = before.map((r) => (r.ref === REF ? { ...r, ...change } : r));
      expect(JSON.stringify(s.rows('Orders'))).toBe(JSON.stringify(wanted));
      const isWrite = Object.keys(change).length > 0;
      expect([orderWrites(s), locks(s)]).toEqual(isWrite ? [1, 1] : [0, 0]);
      expect(lastLog(s)).toMatchObject({ action: 'order.claimPaid', code: 'OK', error: '' });
      // A repeat gives the same answer, writes nothing and does not touch the lock.
      s.g.ops.length = 0;
      s.g.locked = true;
      s.g.now += MINUTE;
      expect(claim(s).data).toEqual({ status: answer });
      expect(s.g.ops.filter((o) => /^(write Orders|lock)/.test(o))).toEqual([]);
    });
  }
  test('every status of the Sheet is in this table', () => {
    const s = readyScript();
    expect(new Set(table.map((r) => r[0]))).toEqual(new Set(s.ctx.STATUSES_.Orders));
  });
  test('a status that somebody typed wrong: SERVER, a Log row, nothing written', () => {
    for (const status of ['placed', 'Placed ', '', 'Pay', 5, true, 'constructor']) {
      const s = withOrder({ status });
      const before = book(s);
      expect(claim(s).error, String(status)).toMatchObject({ code: 'SERVER', retryable: false });
      expect(book(s)).toBe(before);
      expect(locks(s)).toBe(0);
      expect(lastLog(s)).toMatchObject({ code: 'SERVER', error: 'BAD_ROW' });
    }
  });
});

describe('R-06: only reference and token together', () => {
  test('every other token gives the same NOT_FOUND, reads no order and writes nothing', () => {
    const s = withOrder();
    const right = tokenOf(s, REF);
    const swapped = (i) => right.slice(0, i) + (right[i] === 'A' ? 'B' : 'A') + right.slice(i + 1);
    const wrong = {
      'of another order': tokenOf(s, OTHER),
      'to pay': tokenOf(s, REF, 'pay'),
      'to upload': tokenOf(s, REF, 'upload'),
      'to upload photo 0': tokenOf(s, REF, 'upload', 0),
      'shorter': right.slice(0, 21),
      'longer': `${right}A`,
      'empty': '',
      'a list': [right],
      'a number': 5,
      'null': null,
      'left out': undefined,
      'the reference': REF,
      ...Object.fromEntries([...right].map((_, i) => [`one letter off, place ${i}`, swapped(i)])),
    };
    const before = book(s);
    for (const [what, token] of Object.entries(wrong)) {
      for (const ref of [REF, NOBODY]) {
        s.g.ops.length = 0;
        s.clearCache();
        expect(s.post(ask(ref, token)), `${what} ${ref}`).toEqual(NOT_FOUND);
        expect(s.g.ops.filter((o) => /Orders|lock/.test(o)), what).toEqual([]);
      }
    }
    expect(book(s)).toBe(before);
  });
  test('a reference with a bad shape, and a right token without its order: the same reply', () => {
    const s = withOrder();
    for (const ref of [undefined, null, '', 'x', REF.toLowerCase(), ` ${REF}`, '=1+1', [REF], {}, 'constructor'])
      expect(s.post(ask(ref, tokenOf(s, REF))), String(ref)).toEqual(NOT_FOUND);
    expect(claim(s, NOBODY)).toEqual(NOT_FOUND);
    expect(lastLog(s).error).toBe('NO_ORDER');
    expect(locks(s)).toBe(0);
  });
  test('past the limit, known and unknown references get the same refusal; the real customer still gets through', () => {
    const run = (ref) => {
      const s = withOrder();
      const wrong = Array.from({ length: LIMIT + 3 }, () => s.post(ask(ref, 'FAKE-claim-token-99999')));
      expect(wrong.slice(0, LIMIT).every((r) => code(r) === 'NOT_FOUND')).toBe(true);
      expect(wrong.slice(LIMIT)).toEqual(Array(3).fill(example('order.claimPaid', 'too many tries').reply));
      expect(claim(s).data).toEqual({ status: CLAIMED });
      expect(claim(s).data).toEqual({ status: CLAIMED });
      return s;
    };
    run(REF);
    const s = run(NOBODY);
    expect(s.post({ v: 1, action: 'site.export', buildId: 'b1', hp: '', payload: { buildToken: 'FAKE-build-token-99999' } }).error.code).toBe('NOT_FOUND'); // its own count
    s.g.now += 10 * MINUTE;
    expect(s.post(ask(REF, 'FAKE-claim-token-99999'))).toEqual(NOT_FOUND);
  });
  test('a flood of wrong claims never opens the Orders tab or takes the lock, and an order is still saved', () => {
    const s = withOrder();
    for (let i = 0; i < 200; i++) s.post(ask(NOBODY, 'FAKE-claim-token-99999'));
    expect(s.g.ops.filter((o) => /Orders|lock/.test(o))).toEqual([]);
    expect(code(s.post(example('order.create', 'full order').request))).toBe('OK');
  });
  test('without a good secret no claim is answered', () => {
    const s = withOrder();
    const token = tokenOf(s, REF);
    for (const secret of ['', 'short']) {
      s.g.props.PAY_TOKEN_SECRET = secret;
      expect(s.post(ask(REF, token)).error).toMatchObject({ code: 'SERVER', retryable: false });
    }
    expect(rowOf(s).status).toBe('Placed');
  });
  test('the token of order.create is the one that works, also when ordering is closed since', () => {
    const s = readyScript();
    const { ref, claimToken } = s.post(example('order.create', 'full order').request).data;
    s.g.props.ORDERS_OPEN = 'false';
    expect(s.post(ask(ref, claimToken)).data).toEqual({ status: CLAIMED });
    expect(s.rows('Orders')[0]).toMatchObject({ status: CLAIMED, total: 519 });
  });
  test('extra fields change nothing: no status, time or total from outside', () => {
    const s = withOrder();
    s.post(ask(REF, tokenOf(s, REF), { payload: { ref: REF, claimToken: tokenOf(s, REF), status: 'Paid', claimedAt: '2020-01-01', total: 1 } }));
    expect(rowOf(s)).toMatchObject({ status: CLAIMED, claimedAt: at(0), total: 519, paidAt: '' });
  });
});

describe('R-13 and an owner at work', () => {
  const sort = (s) => s.sheet('Orders').rows.splice(1, 3, ...s.sheet('Orders').rows.slice(1).reverse());
  const others = (s) => JSON.stringify(s.rows('Orders').filter((r) => r.ref !== REF).map((r) => [r.ref, r.status, +r.statusAt, r.claimedAt]).sort());

  test('two claims at once: one write, both get the status', () => {
    const s = withOrder();
    let second;
    const done = during(s, 'LockService.getScriptLock', 'before', () => (second = claim(s)));
    const first = claim(s);
    expect(done.yet).toBe(true);
    expect([first.data, second.data]).toEqual([{ status: CLAIMED }, { status: CLAIMED }]);
    expect(orderWrites(s)).toBe(1);
  });
  test('the owner marks it Paid while the claim waits for the lock: it stays Paid', () => {
    const s = withOrder();
    during(s, 'LockService.getScriptLock', 'before', () => s.setCell('Orders', 1, 'status', 'Paid'));
    expect(claim(s).data).toEqual({ status: 'Paid' });
    expect(orderWrites(s)).toBe(0);
  });
  test('the owner sorts, adds or deletes rows while the claim waits: the right order gets it, no other', () => {
    const edits = {
      sort,
      'a row above': (s) => s.sheet('Orders').rows.splice(1, 0, ['OWN-1']),
      'the first order goes': (s) => s.sheet('Orders').rows.splice(1, 1),
      'a new order': (s) => s.post(example('order.create', 'full order').request),
    };
    for (const [what, edit] of Object.entries(edits)) {
      const s = withOrder();
      let before;
      const done = during(s, 'LockService.getScriptLock', 'before', () => (edit(s), (before = others(s))));
      expect(claim(s).data, what).toEqual({ status: CLAIMED });
      expect(done.yet).toBe(true);
      expect(rowOf(s), what).toMatchObject({ status: CLAIMED, claimedAt: at(0) });
      expect(others(s), what).toBe(before);
    }
  });
  test('the order is deleted while the claim waits: NOT_FOUND, nothing written', () => {
    const s = withOrder();
    during(s, 'LockService.getScriptLock', 'before', () => s.sheet('Orders').rows.splice(2, 1));
    expect(claim(s)).toEqual(NOT_FOUND);
    expect(orderWrites(s)).toBe(0);
  });
  test('the tab moves between the two reads and Google shows it: try again, never another order', () => {
    const s = withOrder();
    const before = others(s);
    const done = during(s, 'Orders.getValues', 'after', () => (s.sheet('Orders').rows.splice(1, 1), s.ctx.SpreadsheetApp.flush()), 2);
    expect(claim(s)).toEqual(AGAIN);
    expect(done.yet).toBe(true);
    expect(lastLog(s).error).toBe('ROW_MOVED');
    expect(claim(s).data).toEqual({ status: CLAIMED });
    expect(JSON.parse(others(s))).toEqual(JSON.parse(before).filter(([ref]) => ref !== OTHER));
  });
  test('the owner sorts at the very moment of the write: this customer is not told that it worked', () => {
    // Nothing can stop her hand between looking up a row and writing it. The claim then lands on another
    // row; the script notices, says so in the Log, and the next try marks the right order.
    const s = withOrder();
    const done = during(s, 'Orders.setValues', 'before', () => s.sheet('Orders').rows.splice(1, 1));
    expect(claim(s)).toEqual(AGAIN);
    expect(done.yet).toBe(true);
    expect(lastLog(s).error).toBe('CLAIM_MOVED');
    expect(claim(s).data).toEqual({ status: CLAIMED });
    expect(rowOf(s).status).toBe(CLAIMED);
  });
  test('the owner sorts right after the write: the claim stands and is answered', () => {
    const s = withOrder();
    during(s, 'Orders.setValues', 'after', () => sort(s));
    expect(claim(s).data).toEqual({ status: CLAIMED });
    expect(rowOf(s).status).toBe(CLAIMED);
  });
  test('a copied row with the same reference: no guess, the customer is sent to WhatsApp', () => {
    const s = withOrder();
    seed(s, REF, { name: 'Somebody Else' });
    const before = book(s);
    expect(claim(s).error).toMatchObject({ code: 'SERVER', retryable: false });
    expect(lastLog(s).error).toBe('REF_TWICE');
    expect(book(s)).toBe(before);
  });
  test('a claim that waited for the lock has the time it was written, so it is later than the closing', () => {
    const s = withOrder();
    during(s, 'LockService.getScriptLock', 'before', () => {
      s.g.now += 5000;
      s.setCell('Orders', 1, 'status', 'Expired');
      s.setCell('Orders', 1, 'statusAt', s.date(at(4000).toISOString()));
    });
    expect(claim(s).data).toEqual({ status: 'Expired' });
    expect(+rowOf(s).claimedAt).toBe(NOON + 5000);
  });
  test('the lock is busy: try again, nothing written', () => {
    const s = withOrder();
    s.g.refuseLock = 1;
    expect(claim(s)).toEqual(AGAIN);
    expect(lastLog(s).error).toBe('LOCK');
    expect(rowOf(s).status).toBe('Placed');
  });
  test('the write is safe before the lock is free', () => {
    const s = withOrder();
    claim(s);
    const seen = s.g.ops.filter((o) => /^(lock|flush|unlock|write Orders)/.test(o));
    expect(seen).toEqual(['lock', 'flush', 'write Orders', 'flush', 'unlock', 'flush']);
  });
});

for (const status of ['Placed', 'Expired']) {
  for (const mode of ['fail', 'kill']) {
    test(`${status}, ${mode} at every call to a Google service: written and answered, or neither`, () => {
      const dry = withOrder({ status });
      const total = probe(dry);
      expect(claim(dry).ok).toBe(true);
      expect(total.n).toBeGreaterThan(20);
      for (let k = 1; k <= total.n; k++) {
        for (const when of ['before', 'after']) {
          const about = `${when} call ${k}, ${total.calls[k - 1]}`;
          const s = withOrder({ status });
          const request = ask(REF, tokenOf(s, REF));
          const p = probe(s);
          p.hook = (c) => {
            if (c.n !== k || c.when !== when) return;
            p.hook = mode === 'kill' ? () => { throw new Error('ended'); } : null;
            throw new Error('a fault at Google');
          };
          const first = s.post(request);
          p.hook = null;
          s.g.locked = false;
          const row = rowOf(s);
          const answer = status === 'Placed' ? CLAIMED : status;
          const isWritten = row.claimedAt !== '';
          expect([row.status, +row.statusAt], about).toEqual(isWritten && status === 'Placed' ? [CLAIMED, NOON] : [status, NOON - HOUR]);
          if (mode === 'fail') {
            expect(first.ok, about).toBe(isWritten);
            if (first.ok) expect(first.data, about).toEqual({ status: answer });
            else expect(first, about).toEqual(AGAIN);
          }
          s.g.now += MINUTE;
          expect(s.post(request).data, about).toEqual({ status: answer });
          expect(+rowOf(s).claimedAt, about).toBe(isWritten ? NOON : NOON + MINUTE);
        }
      }
    });
  }
}

test('a claim always gets its Log row, repeats do not fill the Log, and no row holds the token or reference', () => {
  const s = withOrder();
  s.ctx.take_('log.other', '', contract.limits['log.other'].count);
  claim(s);
  claim(s);
  expect(s.rows('Log')).toHaveLength(1);
  s.post(ask(REF, 'FAKE-claim-token-99999'));
  const seen = JSON.stringify([s.rows('Log'), [...s.g.cache], s.g.console]);
  for (const text of [REF, tokenOf(s, REF), 'FAKE-claim']) expect(seen).not.toContain(text);
});
