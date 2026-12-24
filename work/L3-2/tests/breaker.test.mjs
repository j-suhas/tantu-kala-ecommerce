// tk-test-breaker on L3-2: what held, and finding 4 (for OPS-MENU). The repaired findings are in
// tests/gs/l3-2-break.test.mjs.
import { describe, expect, test } from 'vitest';
import { ask, at, claim, during, HOUR, lastLog, MINUTE, order, PHONE, probe, rowsOf, seed, shop } from './kit.mjs';

const ME = 'TK-000000-FAKA';
const NEXT = 'TK-000000-FAKB';
const row = (s, ref) => s.rows('Orders').find((r) => r.ref === ref);
const pair = () => { const s = shop(); seed(s, ME); seed(s, NEXT, { status: 'Paid' }); return s; };

describe('findings', () => {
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
