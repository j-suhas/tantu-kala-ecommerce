// tk-test-breaker on L3-2. "test" = held. "test.fails" = a finding: the body says what should be true, and it is
// not. After a fix that line turns red: make it a normal test then and move it to tests/gs/.
import { describe, expect, test } from 'vitest';
import { ask, at, claim, during, HOUR, lastLog, MINUTE, order, PHONE, probe, rowsOf, seed, shop } from './kit.mjs';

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

describe('findings', () => {
  describe('1: the row of the claim is deleted at the moment of the write', () => {
    const run = () => {
      const s = pair();
      expect(during(s, 'Orders.setValues', 'before', () => drop(s, ME)) && claim(s, ME)).toBeDefined();
      return s;
    };
    test('what happens now: the next order goes from Paid back to Payment claimed, reply ok, empty Log word', () => {
      const s = pair();
      const done = during(s, 'Orders.setValues', 'before', () => drop(s, ME));
      expect(claim(s, ME)).toMatchObject({ ok: true, data: { status: 'Payment claimed' } });
      expect(done.yet).toBe(true);
      expect(row(s, NEXT).status).toBe('Payment claimed');
      expect(lastLog(s)).toMatchObject({ code: 'OK', error: '' });
    });
    test.fails('the Log says CLAIM_MOVED, as it does for a sort', () => {
      expect(lastLog(run()).error).toBe('CLAIM_MOVED');
    });
  });

  describe('2: a column is inserted after the check of the first row and before the write', () => {
    test.fails('an order: after the owner removes that column again, the total is still in the Sheet', () => {
      const s = shop();
      let undo;
      const done = during(s, 'LockService.getScriptLock', 'before', () => (undo = addColumn(s, 'total')));
      const reply = s.post(order(1));
      expect(done.yet).toBe(true);
      undo();
      // now: ok to the customer, `total` holds "Placed", and every repeat or claim is refused (BAD_ROW)
      expect(!reply.ok || s.rows('Orders')[0].total === reply.data.total).toBe(true);
    });
    test.fails('a claim on a closed order: ok means that claimedAt has the time', () => {
      const s = shop();
      seed(s, ME, { status: 'Expired' });
      let undo;
      during(s, 'LockService.getScriptLock', 'before', () => (undo = addColumn(s, 'claimedAt')));
      const reply = claim(s, ME);
      undo();
      expect(!reply.ok || row(s, ME).claimedAt !== '').toBe(true);
    });
  });

  describe('3: what gets into the email', () => {
    const bodyFor = (city) => { const s = shop(); expect(s.post(order(1, (p) => (p.customer.city = city))).ok).toBe(true); return s.g.mail[0][2]; };
    const half = [PHONE.slice(0, 5), PHONE.slice(5)];
    for (const [name, sign] of Object.entries({ comma: ', ', 'long dash': '\u2013', 'dash that does not break': '\u2011', plus: '+', colon: ':', 'invisible joiner': '\u200d' }))
      test.fails(`a phone with a ${name} in the middle stays in the Sheet`, () => {
        expect(bodyFor(`Pune ${half.join(sign)}`)).toContain('(see the Sheet)');
      });
    test.fails('an email address with the wide @ of a phone keyboard stays in the Sheet', () => {
      expect(bodyFor(['sample', 'example.com'].join('\uff20'))).toContain('(see the Sheet)');
    });
    test.fails('a web address that ends in .\u092d\u093e\u0930\u0924 is broken up like every other one', () => {
      expect(bodyFor('evil.\u092d\u093e\u0930\u0924')).not.toContain('evil.\u092d');
    });
  });

  test.fails('4: the Log says that the customer row is missing, also when the email failed too', () => {
    const s = shop();
    s.g.quota = 0;
    s.g.fail.open = (n) => { if (n === 'Customers') throw new Error('away'); };
    s.post(order(1));
    expect(lastLog(s).error).toContain('AFTER_SAVE');
  });

  test('5: an ended run after the save, then a retry and a claim: no email, no mark, no word anywhere', () => {
    const s = shop();
    const p = probe(s);
    let dead = false;
    p.hook = (c) => { if (c.name === 'MailApp.getRemainingDailyQuota' && c.when === 'before') dead = true; if (dead) throw new Error('ended'); };
    s.post(order(1));
    p.hook = null;
    const { ref, claimToken } = s.post(order(1)).data;
    s.post(ask(ref, claimToken));
    expect(s.g.mail).toEqual([]);
    expect(s.rows('Orders')).toHaveLength(1);
    expect(s.rows('Orders')[0]).toMatchObject({ status: 'Payment claimed', check: '' });
    expect(s.rows('Log').map((r) => r.error)).toEqual(['', '']);
  });

  test('6: the email says "has not paid yet" for an order that says Payment claimed already', () => {
    const s = shop();
    during(s, 'MailApp.getRemainingDailyQuota', 'before', () => { const { data } = s.post(order(1)); s.post(ask(data.ref, data.claimToken)); });
    s.post(order(1));
    expect(s.rows('Orders')[0].status).toBe('Payment claimed');
    expect(s.g.mail).toHaveLength(1);
    expect(s.g.mail[0][2]).toContain('The customer has not paid yet.');
  });
});

describe('held: who can move an order', () => {
  test('odd shapes of the payload with the right values in the wrong place', () => {
    const s = pair();
    const t = s.ctx.token_('claim', ME, '');
    const raw = (payload, more = '') => `{"v":1,"action":"order.claimPaid","buildId":"b","hp":""${more},"payload":${payload}}`;
    const good = `"ref":"${ME}","claimToken":"${t}"`;
    const bodies = [
      raw(`{"__proto__":{${good}}}`), raw(`{"constructor":{${good}}}`), raw(`{"payload":{${good}}}`),
      raw(`{"ref":{"length":14,"value":"${ME}"},"claimToken":"${t}"}`), raw(`{"ref":["${ME}"],"claimToken":["${t}"]}`),
      raw(`{"ref":"${ME}\\n","claimToken":"${t}"}`), raw(`{"ref":"${ME}\\u200b","claimToken":"${t}"}`), raw(`{"ref":"${ME.toLowerCase()}","claimToken":"${t}"}`),
      raw(`{"ref":"${ME}","claimToken":"${t}\\n"}`), raw(`{"ref":"${ME}","claimToken":"${t}=="}`), raw(`{"ref":"${ME}|","claimToken":"${t}"}`),
      raw(`{"ref":"${ME}","claimToken":"${'A'.repeat(90_000)}"}`), raw(`{"ref":"${'TK-'.repeat(30_000)}","claimToken":"${t}"}`),
      raw(`{"ref":"${ME}","ref":"${NEXT}","claimToken":"${t}"}`),
    ];
    const before = JSON.stringify(rowsOf(s));
    for (const b of bodies) expect(s.post(b).error, b.slice(0, 140)).toMatchObject({ code: 'NOT_FOUND', message: 'We could not find an order with those details.' });
    expect(JSON.stringify(rowsOf(s))).toBe(before);
    expect(s.g.ops.filter((o) => /Orders|^lock/.test(o))).toEqual([]);
  });
  test('wrong tokens make exactly the same calls to Google for a reference that exists and one that does not', () => {
    const calls = (ref) => { const s = pair(); const p = probe(s); for (let i = 0; i < 35; i++) s.post(ask(ref, 'FAKE-claim-token-99999')); return p.calls; };
    expect(calls(ME)).toEqual(calls('TK-000000-NNNN'));
  });
  test('2,000 wrong tokens and 2,000 repeats with a right one: a new claim, an order and its email still go through', () => {
    const s = pair();
    for (let i = 0; i < 2000; i++) { s.post(ask(ME, 'FAKE-claim-token-99999')); claim(s, NEXT); }
    expect(claim(s, ME).data).toEqual({ status: 'Payment claimed' });
    const r = s.post(order(1));
    expect(r.ok).toBe(true);
    expect(s.g.mail).toHaveLength(1);
    expect(s.rows('Log').length).toBeLessThanOrEqual(1000 + 2);
  });
  test('the cache is away: a right token works, a wrong one is refused, nothing is written for it', () => {
    const s = pair();
    s.g.fail.cache = () => { throw new Error('away'); };
    expect(s.post(ask(ME, 'FAKE-claim-token-99999')).ok).toBe(false);
    expect(row(s, ME).status).toBe('Placed');
    expect(claim(s, ME).data).toEqual({ status: 'Payment claimed' });
  });
});

describe('held: Sheet, reply and email agree', () => {
  test('the same order five times, each inside the one before, at every step up to the lock: one row, one email', () => {
    for (const name of ['PropertiesService.getScriptProperties', 'Orders.getValues', 'LockService.getScriptLock', 'SpreadsheetApp.flush', 'MailApp.getRemainingDailyQuota', 'MailApp.sendEmail']) {
      const s = shop();
      let n = 0;
      const refs = [];
      const again = () => { if (++n > 4) return; during(s, name, 'before', again); const r = s.post(order(1)); if (r.ok) refs.push(r.data.ref); };
      during(s, name, 'before', again);
      const r = s.post(order(1));
      if (r.ok) refs.push(r.data.ref);
      expect(refs.length, name).toBeGreaterThan(0);
      expect(new Set(refs).size, name).toBe(1);
      expect([s.rows('Orders').length, s.g.mail.length], name).toEqual([1, 1]);
      expect(s.g.mail[0][1]).toContain(refs[0]);
    }
  });
  test('quota 19, 20, 21 and two orders at once: the reserve can lose one, never an order', () => {
    for (const [left, mails] of [[19, 0], [20, 0], [21, 2]]) {
      const s = shop();
      s.g.quota = left;
      during(s, 'MailApp.getRemainingDailyQuota', 'after', () => s.post(order(2)));
      expect(s.post(order(1)).ok).toBe(true);
      expect([s.g.mail.length, s.rows('Orders').length], left).toEqual([mails, 2]);
      expect(s.rows('Orders').filter((r) => r.check === 'no-email')).toHaveLength(2 - mails);
    }
  });
  test('odd values of OWNER_EMAIL: sent as written or marked, and the customer sees ok', () => {
    for (const to of ['a (fake),', ',', 'a (fake)\nb (fake)', 'a (fake); b (fake)', 'x'.repeat(5000)]) {
      const s = shop({ OWNER_EMAIL: to });
      expect(s.post(order(1)).ok).toBe(true);
      expect(s.g.mail.length === 1 || s.rows('Orders')[0].check === 'no-email', to).toBe(true);
    }
  });
  test('the largest text for an email, and long runs of signs: under 200 kB and fast', () => {
    const s = shop();
    const items = Array.from({ length: 50 }, (_, i) => ({ name: '\u{1f600}'.repeat(200), qty: i + 1, personalisation: '\u{1f600}'.repeat(900) }));
    const mail = s.ctx.orderEmail_({ ref: ME, total: 1, itemsSubtotal: 1, discount: 0, delivery: 0, wrapFee: 0, city: '.\u{10400}\u{10400}'.repeat(99) }, items, 'x');
    expect(Buffer.byteLength(mail.body)).toBeLessThan(200_000);
    const start = performance.now();
    for (const t of ['1' + '-'.repeat(900), '1 '.repeat(9) + ' '.repeat(900), '/'.repeat(900), '1'.repeat(9) + '.'.repeat(5000)]) s.ctx.mailText_(t, 500);
    expect(performance.now() - start).toBeLessThan(500);
  });
  test('an owner who closes the order again and again: each later claim is noted once', () => {
    const s = pair();
    claim(s, ME);
    for (let i = 1; i <= 3; i++) {
      s.g.now += HOUR;
      s.setCell('Orders', 0, 'status', 'Cancelled');
      s.setCell('Orders', 0, 'statusAt', s.date(new Date(s.g.now).toISOString()));
      s.g.now += MINUTE;
      expect(claim(s, ME).data).toEqual({ status: 'Cancelled' });
      expect(+row(s, ME).claimedAt).toBe(s.g.now);
      s.g.now += MINUTE;
      claim(s, ME);
      expect(+row(s, ME).claimedAt).toBe(s.g.now - MINUTE);
    }
    expect(+at(0)).toBeLessThan(s.g.now);
  });
});
