// Counters and the Log tab (LLD-06 sections 2a and 2b), and the small actions that use them.
import { describe, expect, test } from 'vitest';
import { contract, load, PHONE } from '../contracts/load.mjs';
import { comparable, createScript, example, HOUR, MINUTE, NOON, problemsOf, readyScript } from './harness.mjs';

const smallOrder = (n = 1) => {
  const r = structuredClone(example('order.create', 'smallest order').request);
  r.key = `FAKE-limit-key-${String(n).padStart(7, '0')}`;
  r.payload.customer.phone = String(Number(PHONE) + n);
  return r;
};
const ask = (action, payload) => ({ v: 1, action, buildId: 'b1', hp: '', payload });
const code = (reply) => (reply.ok ? 'OK' : reply.error.code);
const MIDNIGHT = Date.parse('2026-01-01T18:30:00Z'); // in India

describe('every counter of the table', () => {
  const length = { '10 minutes': 10 * MINUTE, '1 hour': HOUR, '1 day': MIDNIGHT - NOON };
  for (const [name, limit] of Object.entries(contract.limits)) {
    test(`${name}: ${limit.count} pass, the next does not, and the window ends on time`, () => {
      const s = createScript();
      const ms = length[limit.window];
      expect(ms).toBeGreaterThan(0);
      for (let i = 0; i < limit.count; i++) {
        expect(s.ctx.isPast_(name, 'a')).toBe(false);
        expect(s.ctx.take_(name, 'a', 1)).toBe(1);
      }
      expect(s.ctx.isPast_(name, 'a')).toBe(true);
      s.g.now = NOON + Math.min(ms - 1000, 5 * HOUR);
      expect(s.ctx.take_(name, 'a', 1)).toBe(0); // a refused try does not make the window longer
      expect(s.ctx.isPast_(name, 'b')).toBe(false); // somebody else is not counted
      s.g.now = NOON + ms;
      expect(s.ctx.isPast_(name, 'a')).toBe(false);
    });
  }
  test('later tries inside the limit do not make the window longer', () => {
    const s = createScript();
    s.ctx.take_('order.phone', 'a', 1);
    const [name, { endsAt }] = [...s.g.cache].map(([k, v]) => [k, JSON.parse(v.value)])[0];
    s.g.now = NOON + 30 * MINUTE;
    s.ctx.take_('order.phone', 'a', 1);
    const after = JSON.parse(s.g.cache.get(name).value);
    expect(after).toEqual({ count: 2, endsAt });
  });
  test('R-19: a cap of a day holds until midnight while tries keep coming, though the cache forgets after 6 hours', () => {
    for (const name of Object.keys(contract.limits).filter((n) => contract.limits[n].window === '1 day')) {
      const s = createScript({ now: MIDNIGHT });
      const { count } = contract.limits[name];
      expect(s.ctx.take_(name, 'a', count)).toBe(count);
      for (const hour of [5, 7, 12, 17, 22, 23]) {
        s.g.now = MIDNIGHT + hour * HOUR;
        expect(s.ctx.take_(name, 'a', 1), `${name} at ${hour} hours`).toBe(0);
      }
      s.g.now = MIDNIGHT + 24 * HOUR;
      expect(s.ctx.take_(name, 'a', 1)).toBe(1);
    }
  });
  test('part of a group that no longer fits', () => {
    const s = createScript();
    expect(s.ctx.take_('event.day', '', 1990)).toBe(1990);
    expect(s.ctx.take_('event.day', '', 20)).toBe(10);
    expect(s.ctx.take_('event.day', '', 20)).toBe(0);
  });
  test('R-11: caller text never becomes a cache name, and a phone is not in one', () => {
    const s = createScript();
    for (const text of ['priceList', 'x'.repeat(300), '', '__proto__', PHONE]) s.ctx.take_('lookup.ref', text, 1);
    const names = [...s.g.cache.keys()];
    expect(new Set(names).size).toBe(5);
    for (const n of names) expect(n).toMatch(/^tk:lookup\.ref:[A-Za-z0-9_-]{43}$/);
    s.ctx.take_('lookup.phone', PHONE, 1);
    expect(s.g.cache.size).toBe(6);
    expect([...s.g.cache.keys()].join()).not.toContain(PHONE);
  });
});

describe('the Log tab', () => {
  test('one row for each message, with no text of the caller', () => {
    const s = readyScript();
    s.post(ask('campaign.remaining', { campaignId: 'x' }));
    s.post({ ...ask('campaign.remaining', { campaignId: 'x' }), hp: PHONE, buildId: 'b!' });
    s.post(`{"v":1,"action":"${PHONE}","payload":{}}`);
    s.post(ask('order.status', { ref: 'TK-000000-FAKA', phone: PHONE }));
    s.ctx.V1_ENABLED = false;
    s.post({ ref: 'TK-0000-FA4E', items: [] });
    const rows = s.rows('Log');
    expect(rows.map((r) => [r.action, r.code, r.buildId])).toEqual([
      ['campaign.remaining', 'NOT_FOUND', 'b1'],
      ['campaign.remaining', 'SPAM', ''],
      ['unknown', 'SERVER', ''],
      ['order.status', 'SERVER', 'b1'],
      ['legacy', 'SERVER', ''],
    ]);
    expect(rows[0].time.toISOString()).toBe(new Date(NOON).toISOString());
    for (const r of rows) {
      expect(typeof r.ms).toBe('number');
      expect(r.error).toMatch(/^[A-Z_]*$/);
    }
  });

  test('R-19: 200 refused messages get a row, then only a count; an order is still saved with its row', () => {
    const s = readyScript();
    for (let i = 0; i < 150; i++) s.post('junk');
    for (let i = 0; i < 60; i++) s.post({ ...ask('event.log', { events: [] }), hp: 'x' });
    expect(s.rows('Log')).toHaveLength(contract.limits['log.refused'].count);
    s.ctx.V1_ENABLED = false;
    for (let i = 0; i < 3; i++) s.post({ ref: 'x' }); // the first of the day always has a row
    expect(s.rows('Log')).toHaveLength(201);
    expect(s.ctx.skippedToday_('spam')).toBe(10);
    expect(s.ctx.skippedToday_('legacy')).toBe(2);
    s.post('junk');
    expect(s.ctx.skippedToday_('other')).toBe(1);
    expect(code(s.post(smallOrder()))).toBe('OK');
    expect(s.rows('Orders')).toHaveLength(1);
    expect(s.rows('Log')).toHaveLength(202);
    expect(s.rows('Log').at(-1)).toMatchObject({ action: 'order.create', code: 'OK' });
  });

  test('R-19: 1,000 other messages get a row, then only a count; an order is still saved', () => {
    const s = readyScript();
    for (let i = 0; i < 1005; i++) s.post(ask('order.status', {}));
    expect(s.rows('Log')).toHaveLength(contract.limits['log.other'].count);
    expect(s.ctx.skippedToday_('other')).toBe(5);
    expect(code(s.post(smallOrder()))).toBe('OK');
    expect(s.rows('Log')).toHaveLength(1001);
  });

  test('a broken Log tab never costs an order', () => {
    const s = readyScript();
    s.g.sheets.splice(s.g.sheets.indexOf(s.sheet('Log')), 1);
    expect(code(s.post(smallOrder()))).toBe('OK');
    expect(s.rows('Orders')).toHaveLength(1);
  });
});

describe('event.log', () => {
  for (const c of load('event.log').cases) {
    test(`example: ${c.id}`, () => {
      const s = readyScript();
      if (c.id === 'too many tries') s.ctx.take_('event.day', '', 2000);
      if (c.id === 'try again') s.g.fail.cache = () => { throw new Error('Google is away'); };
      const reply = s.post(c.request);
      expect(comparable(reply)).toEqual(comparable(c.reply));
      expect(problemsOf('event.log', reply)).toEqual(c.id === 'hidden field filled' ? [expect.stringContaining('ok')] : []);
      const rows = s.rows('Log').filter((r) => r.code !== 'SPAM');
      expect(rows).toHaveLength({ 'three events': 3, 'phone in an event, unknown event': 1 }[c.id] ?? 0);
      expect(JSON.stringify(rows)).not.toMatch(new RegExp(`${PHONE}|Sample|made_up`));
    });
  }
  test('what a row holds', () => {
    const s = readyScript();
    s.post(example('event.log', 'three events').request);
    expect(s.rows('Log').map(({ time, ms, ...r }) => r)).toEqual([
      { action: 'checkout_start', code: '', buildId: 'sample-build-1', error: '/cart/ chrome' },
      { action: 'filter_dead_end', code: '', buildId: 'sample-build-1', error: '/shop/ type:rakhis occasion:diwali' },
      { action: 'client_error', code: 'TIMEOUT', buildId: 'sample-build-0', error: '/cart/ order.create safari' },
    ]);
  });
  test('odd events are dropped and the reply is still ok', () => {
    const s = readyScript();
    const at = '2026-01-01T06:30:00.000Z';
    const good = { name: 'order_placed', at };
    for (const events of [undefined, null, 'x', {}, [], [null], [5], [[]], [{ name: 'order_placed' }], [{ name: 'constructor', at }], [{ name: 'order_placed', at: '2026-02-30T00:00:00Z' }]])
      expect(s.post(ask('event.log', { events })).data).toEqual({ ok: true });
    expect(s.rows('Log')).toEqual([]);
    s.post(ask('event.log', { events: Array.from({ length: 25 }, () => good) }));
    expect(s.rows('Log')).toHaveLength(20);
    s.post(ask('event.log', { events: [{ ...good, filters: ['type:a', `x-${PHONE}`, 5], browser: 'netscape', page: '/?q=1' }] }));
    expect(s.rows('Log').at(-1).error).toBe('type:a');
  });
  test('20 events open and check the Log tab once', () => {
    const s = readyScript();
    const at = new Date(NOON).toISOString();
    s.post(ask('event.log', { events: Array.from({ length: 20 }, () => ({ name: 'order_placed', at })) }));
    expect(s.rows('Log')).toHaveLength(20);
    expect(s.g.ops.filter((o) => o === 'read Log')).toHaveLength(1);
  });
  test('a time far from now is replaced by the time of the server', () => {
    const s = readyScript();
    const at = (ms) => new Date(NOON + ms).toISOString();
    const DAY = 24 * HOUR;
    const times = [[HOUR, HOUR], [HOUR + 1, 0], [-7 * DAY, -7 * DAY], [-7 * DAY - 1, 0], [-9000 * DAY, 0], [0, 0]];
    s.post(ask('event.log', { events: times.map(([given]) => ({ name: 'order_placed', at: at(given) })) }));
    expect(s.rows('Log').map((r) => r.time.getTime() - NOON)).toEqual(times.map(([, kept]) => kept));
  });
  test('R-27: eight digits or more in a page or filter are left out, also with signs in between', () => {
    const s = readyScript();
    const keep = ['type:rakhis', 'price:250-1000', '/rakhi-2026/2/', '1234567', 'a1b2c3d4e5f6g7h8i9'];
    const drop = ['12345678', '1234-5678', '/1/2/3/4/5/6/7/8/', 'x:90-00-00-00', '9-0-0-0-0-0-0-0-1'];
    const { fields } = contract.actions['event.log'];
    const fits = (rule, v) => new RegExp(contract.rules[fields[`events[].${rule}`].rule], 'u').test(v);
    for (const [list, isKept] of [[keep, true], [drop, false]]) {
      for (const v of list) {
        const event = { name: 'order_placed', at: new Date(NOON).toISOString(), ...(fits('page', v) ? { page: v } : { filters: [v] }) };
        if (!event.page) expect(fits('filters[]', v), v).toBe(true);
        s.post(ask('event.log', { events: [event] }));
        expect(s.rows('Log').at(-1).error, v).toBe(isKept ? v : '');
      }
    }
  });
  test('R-19, R-15: 2,000 rows a day, not one more, and an order is still saved', () => {
    const s = readyScript();
    const events = Array.from({ length: 19 }, () => ({ name: 'order_placed', at: '2026-01-01T06:30:00Z' }));
    const codes = Array.from({ length: 107 }, () => code(s.post(ask('event.log', { events }))));
    expect(codes.slice(0, 106).every((c) => c === 'OK')).toBe(true);
    expect(codes[106]).toBe('RATE_LIMITED');
    expect(s.rows('Log')).toHaveLength(2000);
    expect(code(s.post(smallOrder()))).toBe('OK');
    expect(s.rows('Log')).toHaveLength(2001);
  });
});

describe('campaign.remaining', () => {
  const s0 = () => readyScript();
  for (const id of ['unknown campaign', 'too many tries', 'try again', 'hidden field filled']) {
    test(`example: ${id}`, () => {
      const c = example('campaign.remaining', id);
      const s = s0();
      if (id === 'too many tries') s.ctx.take_('campaign.all', '', 300);
      if (id === 'try again') s.g.fail.cache = () => { throw new Error('Google is away'); };
      expect(comparable(s.post(c.request))).toEqual(comparable(c.reply));
    });
  }
  test('300 answers in 10 minutes, then a refusal; a bad ID does not count and an order is saved', () => {
    const s = s0();
    for (let i = 0; i < 400; i++) expect(code(s.post(ask('campaign.remaining', { campaignId: '=BAD' })))).toBe('NOT_FOUND');
    for (let i = 0; i < 300; i++) expect(code(s.post(ask('campaign.remaining', { campaignId: `c${i}` })))).toBe('NOT_FOUND');
    const refused = s.post(ask('campaign.remaining', { campaignId: 'c' }));
    expect(code(refused)).toBe('RATE_LIMITED');
    expect(problemsOf('campaign.remaining', refused)).toEqual([]);
    expect(code(s.post(smallOrder()))).toBe('OK');
  });
});

test('actions of later tasks answer SERVER, not retryable, and count as other messages', () => {
  for (const action of ['order.claimPaid', 'order.status', 'order.payInfo', 'request.create', 'request.uploadPhoto', 'review.create']) {
    const s = readyScript();
    for (const c of load(action).cases.filter((x) => x.request.hp === '')) {
      const reply = s.post(c.request);
      expect(reply.error).toMatchObject({ code: 'SERVER', retryable: false });
      expect(problemsOf(action, reply)).toEqual([]);
    }
  }
});
