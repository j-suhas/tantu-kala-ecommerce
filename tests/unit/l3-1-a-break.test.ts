// L3-1 part A, tk-test-breaker: attacks on the checkout logic. the F numbers are the findings in
// work/L3-1/tests/breaker.md, all repaired in fix round 1.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PHONE, OTHER_PHONE, contract, load } from '../contracts/load.mjs';
import { requestProblems } from '../contracts/guards.mjs';
import { EVENTS, STATES, next, type CheckoutEvent, type CheckoutState } from '../../src/lib/checkout-machine';
import { checkField, checkPersonalisation } from '../../src/lib/form-checks';
import { computeTotals } from '../../src/lib/pricing';
import { orderMessage } from '../../src/lib/whatsapp';

type Json = any;
const { products, settings } = load('pricing-feed').feed;
const cases: Json[] = load('order.create').cases;
const reply = (id: string): Json => structuredClone(cases.find((c) => c.id === id).reply);
const NOW = Date.parse('2026-01-01T06:30:00.000Z');
const HOUR = 3_600_000;
const FORM = { name: 'Sample Customer', phone: PHONE, address: '1 Sample Street, Sample Area', pincode: '110001' };
const KEYCHAIN = { slug: 'sample-keychain', qty: 1, personalisation: { initials: 'ZQX', colour: 'Sample colour 1' } };
const RAKHI = { slug: 'sample-rakhi-red', qty: 1 };

/** Browser storage whose parts can be made to fail while the page is open. */
function area() {
  const map = new Map<string, string>();
  const used = () => [...map].reduce((n, [k, v]) => n + k.length + v.length, 0);
  const s: Json = {
    map,
    /** The most characters, keys included; `fill()` leaves no room at all. */
    quota: Infinity,
    fill: () => (s.quota = used()),
    /** Reading and removing work, writing never does (a phone without free space). */
    readonly: false,
    blocked: false,
    getItem(k: string) {
      if (s.blocked) throw new Error('blocked');
      return map.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      const more = map.has(k) ? v.length - map.get(k)!.length : k.length + v.length;
      if (s.blocked || s.readonly || used() + more > s.quota) throw new Error('refused');
      map.set(k, v);
    },
    removeItem(k: string) {
      if (s.blocked) throw new Error('blocked');
      map.delete(k);
    },
  };
  return s;
}
interface Tab {
  o: typeof import('../../src/lib/checkout-order');
  store: typeof import('../../src/lib/checkout-store');
  bag: typeof import('../../src/lib/bag');
  session: Json;
}
let local: Json;
let bodies: Json[];

/** A page load. Without `session` it is a new tab; with it, a reload of that tab. */
async function open(session: Json = area()): Promise<Tab> {
  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('sessionStorage', session);
  vi.resetModules();
  return {
    o: await import('../../src/lib/checkout-order'),
    store: await import('../../src/lib/checkout-store'),
    bag: await import('../../src/lib/bag'),
    session,
  };
}
const use = (t: Tab) => vi.stubGlobal('sessionStorage', t.session);
const answer = (r: Json) =>
  vi.stubGlobal('fetch', async (_u: string, { body }: Json) => {
    bodies.push(JSON.parse(body));
    const now = typeof r === 'function' ? r(JSON.parse(body)) : r;
    if (now instanceof Error) throw now;
    return new Response(typeof now === 'string' ? now : JSON.stringify(now));
  });
async function send(t: Tab, payload?: Json): Promise<Json> {
  use(t);
  const p = t.o.sendOrder(payload);
  await vi.runAllTimersAsync();
  return p;
}
const totalsOf = (lines: Json[], more: Json = {}): Json => computeTotals({ lines, products, settings, now: Date.now(), ...more });
const build = (t: Tab, lines: Json[], form: Json = {}): Json => {
  const all = { ...FORM, ...form };
  return t.o.buildOrder({ lines, products, form: all, totals: totalsOf(lines, { giftWrap: all.giftWrap, code: all.offerCode }) });
};

/** The order script as LLD-05 §2 and LLD-06 §2 describe it: one row for each key, compared by content. */
function server() {
  const sorted = (v: Json): Json =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])]))
      : Array.isArray(v) ? v.map(sorted) : v;
  const rows: Json[] = [];
  const bad = (field: string) => ({ ok: false, error: { code: 'INVALID_FIELD', message: 'Please check.', retryable: false, field } });
  const handle = ({ key, payload }: Json): Json => {
    const hash = JSON.stringify(sorted(payload));
    let row = rows.find((r) => r.key === key);
    if (row && row.hash !== hash) return bad('key');
    if (!row) {
      const t = totalsOf(payload.items, { giftWrap: payload.giftWrap, code: payload.offerCode });
      const same = ['itemsSubtotal', 'discount', 'delivery', 'wrapFee', 'total'].every((k) => t[k] === payload.clientTotals[k]);
      if (!same)
        return { ok: false, error: { code: 'PRICE_CHANGED', message: 'x', retryable: false, detail: reply('price went up').error.detail } };
      const n = String(rows.length + 2);
      row = { key, hash, payload, ref: `TK-000000-FAK${'23456789'[rows.length % 8]}`, total: t.total, status: 'Placed', claimToken: n.padEnd(22, 'x') };
      rows.push(row);
    }
    const { ref, total, status, claimToken } = row;
    return { ok: true, data: { ref, total, status, claimToken }, serverTime: '2026-01-01T06:30:00.000Z' };
  };
  return { rows, handle };
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubEnv('PUBLIC_API_URL', 'https://script.invalid/exec');
  local = area();
  bodies = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('outcome 1: payment without a confirmed order, or for another amount', () => {
  it('no state but the bag, placing and placed itself reaches placed, and only by the event placed', () => {
    const into = STATES.flatMap((s) => EVENTS.filter((e) => next(s, e) === 'placed' && s !== 'placed').map((e) => `${s} ${e}`));
    expect(into.sort()).toEqual(['cart placed', 'empty placed', 'placing placed', 'quoteOnly placed']);
  });
  it('every state with every event gives a known state, and names from Object do nothing', () => {
    for (const s of STATES) {
      for (const e of EVENTS) expect(STATES).toContain(next(s, e));
      for (const e of ['toString', 'constructor', '__proto__', '', undefined, null])
        expect(next(s, e as CheckoutEvent)).toBe(s);
    }
  });
  it('every state can be left by the customer', () => {
    const mine: CheckoutEvent[] = ['bagReady', 'continue', 'back', 'retry', 'newOrder', 'place'];
    const stuck = STATES.filter((s) => s !== 'placing' && mine.every((e) => next(s, e) === s));
    expect(stuck).toEqual([]);
  });

  const good = reply('smallest order');
  const data = good.data;
  it.each<[string, Json]>([
    ['empty text', ''], ['null', 'null'], ['a list', '[]'], ['a number', '5'], ['cut off', JSON.stringify(good).slice(0, -9)],
    ['a Google page', '<!doctype html><title>Error</title>'],
    ['ok as text', { ...good, ok: 'true' }], ['ok 1', { ...good, ok: 1 }], ['no data', { ok: true, serverTime: good.serverTime }],
    ['no server time', { ok: true, data }], ['a day that is not there', { ...good, serverTime: '2026-02-30T00:00:00.000Z' }],
    ['1 rupee less', { ...good, data: { ...data, total: data.total - 1 } }],
    ['1 rupee more', { ...good, data: { ...data, total: data.total + 1 } }],
    ['the total as text', { ...good, data: { ...data, total: String(data.total) } }],
    ['the total in a list', { ...good, data: { ...data, total: [data.total] } }],
    ['no total', { ...good, data: { ...data, total: undefined } }],
    ['total 0', { ...good, data: { ...data, total: 0 } }], ['total -269', { ...good, data: { ...data, total: -269 } }],
    ['status in capitals', { ...good, data: { ...data, status: 'PLACED' } }], ['an unknown status', { ...good, data: { ...data, status: 'New' } }],
    ['the status in a list', { ...good, data: { ...data, status: ['Placed'] } }],
    ['status Placed and a line break', { ...good, data: { ...data, status: 'Placed\n' } }],
    ['no token', { ...good, data: { ...data, claimToken: '' } }], ['a tag as reference', { ...good, data: { ...data, ref: '<b>TK</b>' } }],
    ['data is a list', { ...good, data: [data] }], ['ok false with data', { ...good, ok: false }],
    ['an unknown code', { ok: false, error: { code: 'PLACED', message: 'x', retryable: false } }],
    ['an error with a wrong retryable', { ok: false, error: { code: 'PRICE_CHANGED', message: 'x', retryable: true } }],
    ['the reply of a claim', { ok: true, data: { status: 'Placed' }, serverTime: good.serverTime }],
    ['data through __proto__', `{"ok":true,"serverTime":"${good.serverTime}","data":{"__proto__":${JSON.stringify(data)}}}`],
  ])('a broken reply never leads to payment, and the key and payload stay: %s', async (_n, r) => {
    const t = await open();
    t.bag.addLine(RAKHI);
    const key = t.store.checkoutKey();
    answer(r);
    const step = await send(t, build(t, [RAKHI]).payload);
    expect(step).toMatchObject({ event: 'failed', kind: 'failed' });
    expect(next('placing', step.event)).toBe('placeFailed');
    expect(t.store.lastOrder(NOW)).toBe(null);
    expect(t.store.checkoutKey()).toBe(key);
    expect(t.bag.getBag()).toHaveLength(1);
    expect(new Set(bodies.map((b) => JSON.stringify(b))).size).toBe(1);
  });
  it('a server that never answers ends after two tries with no payment', async () => {
    const t = await open();
    let tries = 0;
    vi.stubGlobal('fetch', (_u: string, { signal }: Json) => {
      tries++;
      return new Promise((_ok, no) => signal.addEventListener('abort', () => no(new Error('late'))));
    });
    expect(await send(t, build(t, [RAKHI]).payload)).toMatchObject({ event: 'failed', retry: true });
    expect(tries).toBe(2);
    expect(Date.now() - NOW).toBeLessThanOrEqual(32_000);
  });

  it.each([
    ['clock 2 hours back while sending', -2 * HOUR, 'tooOld'], ['30 minutes back', -HOUR / 2, 'placed'],
    ['3 days on', 72 * HOUR, 'placed'], ['3 days and 1 ms on', 72 * HOUR + 1, 'tooOld'], ['a year on', 8766 * HOUR, 'tooOld'],
  ])('%s', async (_n, jump, event) => {
    const t = await open();
    answer(() => {
      vi.setSystemTime(NOW + jump);
      return good;
    });
    expect((await send(t, build(t, [RAKHI]).payload)).event).toBe(event);
  });

  const LAST = { ...data, serverTime: good.serverTime, firstSent: NOW };
  it.each<[string, Json]>([
    ['total as text', { ...LAST, total: '269' }], ['total 0', { ...LAST, total: 0 }], ['total 1.5', { ...LAST, total: 1.5 }],
    ['no status', { ...LAST, status: undefined }], ['a list', [LAST]], ['firstSent as text', { ...LAST, firstSent: String(NOW) }],
    ['firstSent null', { ...LAST, firstSent: null }], ['a script as reference', { ...LAST, ref: '<script>' }], ['text', 'abc'], ['true', true],
  ])('a stored last order that is not right is no order: %s', async (_n, v) => {
    const t = await open();
    local.map.set('tk_last_order_v2', JSON.stringify(v));
    expect(t.store.lastOrder(NOW)).toBe(null);
  });
  it('a stored first send time in the far future never opens payment', async () => {
    const t = await open();
    local.map.set('tk_last_order_v2', JSON.stringify({ ...LAST, firstSent: 1e300 }));
    expect(t.store.orderEvent(t.store.lastOrder(NOW)!, NOW)).toBe('tooOld');
  });

  /** Order A is on this phone and not paid; then order B is saved while localStorage is full. */
  const secondOrderInFullStorage = async () => {
    let t = await open();
    const s = server();
    answer(s.handle);
    const a = await send(t, build(t, [RAKHI]).payload);
    t.bag.addLine({ slug: 'sample-combo', qty: 2 });
    local.fill();
    const b = await send(t, build(t, t.bag.getBag()).payload);
    expect([a.event, b.event, a.order.total, b.order.total]).toEqual(['placed', 'placed', 269, 1279]);
    expect(t.store.lastOrder(Date.now())!.ref).toBe(b.order.ref);
    t = await open(t.session);
    return { t, a, b };
  };
  it('F1 a second order in a full storage: after a reload the pay screen is not the one of the order before', async () => {
    const { t, b } = await secondOrderInFullStorage();
    const back = t.store.lastOrder(Date.now());
    expect(back?.ref ?? b.order.ref).toBe(b.order.ref);
  });
  it('F1 "I have paid" when nothing can be written: after a reload nobody is asked to pay again', async () => {
    let t = await open();
    answer(server().handle);
    const { order } = await send(t, build(t, [RAKHI]).payload);
    local.readonly = true;
    t.store.saveStatus(order.ref, 'Payment claimed');
    expect(t.store.lastOrder(Date.now())!.status).toBe('Payment claimed');
    t = await open(t.session);
    const back = t.store.lastOrder(Date.now());
    expect(back && t.store.orderEvent(back, Date.now())).not.toBe('placed');
  });
  it('F5 "I have paid" for the order of one tab leaves the order of the other tab unpaid', async () => {
    const s = server();
    answer(s.handle);
    const one = await open();
    const first = await send(one, build(one, [RAKHI]).payload);
    const two = await open();
    const second = await send(two, build(two, [KEYCHAIN]).payload);
    expect(second.order.ref).not.toBe(first.order.ref);
    use(one);
    one.store.saveStatus(first.order.ref, 'Payment claimed'); // the answer to the claim of the first order
    const next1 = await open();
    const back = next1.store.lastOrder(Date.now())!;
    expect([back.ref, back.status]).not.toEqual([second.order.ref, 'Payment claimed']);
  });
});

describe('outcome 2: two orders from one checkout', () => {
  it.each(['the message is lost', 'the answer is lost'])('timeout, reload, Retry: one order (%s)', async (what) => {
    const s = server();
    let t = await open();
    t.bag.addLine(RAKHI);
    answer((b: Json) => {
      if (what === 'the answer is lost') s.handle(b);
      return new Error('down');
    });
    await send(t, build(t, t.bag.getBag()).payload);
    t = await open(t.session);
    expect(t.store.pending()).not.toBe(null);
    answer(s.handle);
    expect(await send(t)).toMatchObject({ event: 'placed' });
    expect(s.rows).toHaveLength(1);
  });
  it('reload while the order is on its way, then Retry: one order', async () => {
    const s = server();
    let t = await open();
    // The server saves it, but the page is gone before the answer.
    vi.stubGlobal('fetch', (_u: string, { body }: Json) => (s.handle(JSON.parse(body)), new Promise(() => {})));
    void t.o.sendOrder(build(t, [RAKHI]).payload);
    expect(s.rows).toHaveLength(1);
    t = await open(t.session);
    answer(s.handle);
    expect(await send(t)).toMatchObject({ event: 'placed' });
    await vi.runAllTimersAsync();
    expect(s.rows).toHaveLength(1);
  });
  it('the answer is lost, then back and edit: no second order, and a way out', async () => {
    const s = server();
    const t = await open();
    answer((b: Json) => (s.handle(b), new Error('down')));
    await send(t, build(t, [RAKHI]).payload);
    answer(s.handle);
    const step = await send(t, build(t, [RAKHI], { note: 'Changed' }).payload);
    expect(step).toMatchObject({ event: 'refused', retry: false });
    expect(step.message).toMatch(/may already have this order.*WhatsApp/);
    expect(s.rows).toHaveLength(1);
  });
  it('three presses at once, with other details each time: one message', async () => {
    const s = server();
    const t = await open();
    answer(s.handle);
    use(t);
    const all = ['a', 'b', 'c'].map((note) => t.o.sendOrder(build(t, [RAKHI], { note }).payload));
    await vi.runAllTimersAsync();
    expect(new Set((await Promise.all(all)).map((x: Json) => x.order.ref)).size).toBe(1);
    expect(s.rows.map((r) => r.payload.note)).toEqual(['a']);
  });
  it.each(['blocked', 'readonly'])('storage %s from the start, page stays open: one order after Retry', async (how) => {
    const s = server();
    local[how] = true;
    const session = area();
    session[how] = true;
    const t = await open(session);
    answer((b: Json) => (s.handle(b), new Error('down')));
    await send(t, build(t, [RAKHI]).payload);
    answer(s.handle);
    expect(await send(t)).toMatchObject({ event: 'placed' });
    expect(s.rows).toHaveLength(1);
    expect(t.store.pending()).toBe(null);
  });
  it('storage gets full after the key was kept: reload and the same details again give one order', async () => {
    const s = server();
    let t = await open();
    t.store.checkoutKey();
    t.session.fill();
    answer((b: Json) => (s.handle(b), new Error('down')));
    await send(t, build(t, [RAKHI]).payload);
    t = await open(t.session);
    expect(t.store.pending()).toBe(null);
    answer(s.handle);
    expect(await send(t, build(t, [RAKHI]).payload)).toMatchObject({ event: 'placed' });
    expect(s.rows).toHaveLength(1);
  });
  // Two cases since the repair: Retry now ends the checkout, so a press after it would be a second real order.
  it.each(['Retry', 'back, and "Place order" again'])('F2 storage gets blocked between two tries: still one order (%s)', async (how) => {
    const s = server();
    const t = await open();
    t.store.checkoutKey();
    answer((b: Json) => (s.handle(b), new Error('down')));
    await send(t, build(t, [RAKHI]).payload);
    t.session.blocked = true;
    answer(s.handle);
    expect((await send(t, how === 'Retry' ? undefined : build(t, [RAKHI]).payload)).event).toBe('placed');
    expect(s.rows).toHaveLength(1);
  });
  it('F2 storage is cleared while the page is open: still one order', async () => {
    const s = server();
    const t = await open();
    t.store.checkoutKey();
    answer((b: Json) => (s.handle(b), new Error('down')));
    await send(t, build(t, [RAKHI]).payload);
    t.session.map.clear();
    answer(s.handle);
    await send(t, build(t, [RAKHI]).payload);
    expect(s.rows).toHaveLength(1);
  });
  it('F3 a tab that cannot store its key, loaded again: one order', async () => {
    const s = server();
    const session = area();
    session.readonly = true;
    let t = await open(session);
    t.store.checkoutKey();
    answer((b: Json) => (s.handle(b), new Error('down')));
    await send(t, build(t, [RAKHI]).payload);
    t = await open(session);
    answer(s.handle);
    await send(t, build(t, [RAKHI]).payload);
    expect(s.rows).toHaveLength(1);
  });
  // The answer is lost first since the repair of F3: a saved order now gives every tab a new key.
  it('a copy of the tab has the same key: the same order twice is one order', async () => {
    const s = server();
    const one = await open();
    answer((b: Json) => (s.handle(b), new Error('down')));
    await send(one, build(one, [RAKHI]).payload);
    const copy = area();
    for (const [k, v] of one.session.map) copy.map.set(k, v);
    answer(s.handle);
    await send(one);
    const two = await open(copy);
    expect(await send(two)).toMatchObject({ event: 'placed' });
    expect(s.rows).toHaveLength(1);
  });
  it('F3 no answer in one tab, then the same bag in a new tab: one order', async () => {
    const s = server();
    const one = await open();
    one.bag.addLine(RAKHI);
    answer((b: Json) => (s.handle(b), new Error('down')));
    expect(await send(one, build(one, one.bag.getBag()).payload)).toMatchObject({ event: 'failed' });
    const two = await open(); // the first tab is closed or forgotten; the bag is still there
    answer(s.handle);
    expect(await send(two, build(two, two.bag.getBag()).payload)).toMatchObject({ event: 'placed' });
    expect(s.rows).toHaveLength(1);
  });
  it('F3 Retry in the first tab after the second tab placed the same bag: one order', async () => {
    const s = server();
    const one = await open();
    one.bag.addLine(RAKHI);
    answer(new Error('down'));
    await send(one, build(one, one.bag.getBag()).payload);
    const two = await open();
    answer(s.handle);
    await send(two, build(two, two.bag.getBag()).payload);
    vi.setSystemTime(NOW + HOUR);
    expect(local.map.has('tk_cart_v2')).toBe(false); // the first tab could know
    await send(one);
    expect(s.rows).toHaveLength(1);
  });

  it.each([false, true])('60 random visits in one tab: at most one order, and payment only for what was confirmed (storage gets full: %s)', async (tight) => {
    let seed = 11;
    const pick = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    let paid = 0;
    for (let n = 0; n < 60; n++) {
      local = area();
      const s = server();
      let t = await open();
      let state: CheckoutState = 'details';
      t.store.checkoutKey(); // as the handoff says, on entering the details
      let net = 0;
      let note = '';
      answer((b: Json) => {
        if (net === 0) return new Error('lost on the way out');
        const r = s.handle(b);
        return net === 1 ? new Error('lost on the way back') : r;
      });
      t.bag.addLine(RAKHI);
      for (let step = 0; step < 9 && state !== 'placed'; step++) {
        net = pick(3);
        const before = state;
        const what = pick(5);
        if (what === 0) t = await open(t.session);
        else if (what === 1) note = `Note ${pick(3)}`;
        else if (what === 2) state = next(state, 'back');
        else if (what === 3 && tight) t.session.quota === Infinity ? t.session.fill() : (t.session.quota = Infinity);
        if (state === 'cart') state = next(state, 'continue');
        const press = state === 'placeFailed' ? 'retry' : 'place';
        state = next(state, press);
        if (state !== 'placing') continue;
        const payload = press === 'place' ? build(t, [RAKHI], { note }).payload : undefined;
        const r = await send(t, payload);
        state = next(state, r.event);
        if (state === 'placed') {
          paid++;
          const row = s.rows.find((x) => x.ref === r.order.ref);
          expect([n, before, row?.total]).toEqual([n, before, r.order.total]);
          expect(row.payload.clientTotals.total).toBe(r.order.total);
        } else expect(r).not.toHaveProperty('order');
      }
      expect([n, s.rows.length <= 1]).toEqual([n, true]);
    }
    expect(paid).toBeGreaterThan(20);
  }, 60_000);
});

describe('outcome 3: the order is not what the customer sees', () => {
  it('F4 a piece added after the order was sent is still in the bag when that order is saved', async () => {
    const s = server();
    let t = await open();
    t.bag.addLine(RAKHI);
    answer(new Error('down'));
    await send(t, build(t, t.bag.getBag()).payload);
    t = await open(t.session); // she looks at another piece and adds it
    t.bag.addLine(KEYCHAIN);
    answer(s.handle);
    const step = await send(t);
    expect(step.event).toBe('placed');
    expect(s.rows[0].payload.items).toEqual([RAKHI]);
    expect(t.bag.getBag()).toEqual([KEYCHAIN]);
  });
  it('what is sent is what the totals were made of: 500 random bags and forms pass the contract and add up', async () => {
    const t = await open();
    let seed = 5;
    const pick = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    let coded = 0;
    for (let n = 0; n < 500; n++) {
      const lines = Array.from({ length: 1 + pick(4) }, (): Json => {
        const qty = 1 + pick(5);
        if (pick(3) === 0) return { slug: 'sample-combo', qty };
        return pick(2) ? { ...RAKHI, qty } : { ...KEYCHAIN, qty, personalisation: { initials: 'ABC'.slice(0, 1 + pick(3)), colour: `Sample colour ${1 + pick(2)}` } };
      });
      const form = {
        giftWrap: pick(2) === 1, offerCode: ['', 'sampleship', 'SAMPLE10', 'x', ' SampleShip\t'][pick(5)],
        giftMessage: ['', 'शुभेच्छा 🎁', '\u200b', '=SUM(1)'][pick(4)], note: ['', '  ', 'Ring\r\nthe bell'][pick(3)],
      };
      const totals = totalsOf(lines, { giftWrap: form.giftWrap, code: form.offerCode });
      const r = build(t, lines, form);
      if (totals.quoteOnly) {
        expect(Object.keys(r.errors)).toEqual(['items']);
        continue;
      }
      expect(requestProblems({ v: 1, action: 'order.create', key: 'FAKE-order-key-0000001', buildId: 'x', hp: '', payload: r.payload })).toEqual([]);
      expect(r.payload.items).toEqual(lines);
      // The server works it out from the message alone.
      const again = totalsOf(r.payload.items, { giftWrap: r.payload.giftWrap, code: r.payload.offerCode });
      expect(again).toMatchObject(r.payload.clientTotals);
      expect(again.total).toBe(totals.total);
      coded += +('offerCode' in r.payload);
    }
    expect(coded).toBeGreaterThan(4);
  });
  it('new prices: the same press again is refused again, and the totals of the reply go through', async () => {
    const t = await open();
    const dear = { ...reply('price went up').error.detail.totals };
    answer(({ payload }: Json) => (payload.clientTotals.total === dear.total && payload.clientTotals.itemsSubtotal === dear.itemsSubtotal ? reply('smallest order') : reply('price went up')));
    const old = { slug: RAKHI.slug, price: 160 };
    const totals: Json = computeTotals({ lines: [RAKHI], products: [old], settings, now: NOW });
    const go = (tt: Json) => send(t, (t.o.buildOrder({ lines: [RAKHI], products: [{ ...old, name: 'x' }], form: FORM, totals: tt }) as Json).payload);
    const first = await go(totals);
    expect(first.kind).toBe('prices');
    expect((await go(totals)).kind).toBe('prices'); // F12: a page that only works the total out again never gets through
    expect((await go({ ...totals, ...first.detail.totals })).event).toBe('placed');
  });
  it('choices changed by the shop since they were chosen stop the order with a message', async () => {
    const t = await open();
    const now = products.map((p: Json) => (p.slug === KEYCHAIN.slug ? { ...p, personalisation: [p.personalisation[1]] } : p));
    const r: Json = t.o.buildOrder({ lines: [KEYCHAIN], products: now, form: FORM, totals: totalsOf([KEYCHAIN]) });
    expect(r.errors['items[0].personalisation']).toMatch(/remove it and add it again/);
  });
  it('F10 two long engraved texts reach WhatsApp whole', async () => {
    const t = await open();
    const list = [['front', 'Front'], ['back', 'Back']].map(([id, label]) => ({ id, label, type: 'text' as const, maxLength: 60 }));
    const line = { slug: 'x', qty: 1, personalisation: { front: 'A'.repeat(60), back: 'B'.repeat(60) } };
    expect(checkPersonalisation(list, line.personalisation).ok).toBe(true);
    const items = t.o.whatsappItems([line], [{ slug: 'x', name: 'Sample', price: 1, personalisation: list }]);
    expect(orderMessage({ items, total: 1, name: 'Sample', key: null })).toContain('B'.repeat(60));
  });
});

describe('outcome 4: a real customer who cannot order', () => {
  it.each([
    'Asha', 'Md. Irfan', "D'Souza", 'D’Souza', 'Dr. A.P.J. Sample', 'Anne-Marie', 'सुहास', 'श्री. ज्ञानेश्वर', 'र्‍हाटकर', 'ಶ್ರೀನಿವಾಸ', 'தமிழ்ச்செல்வி',
    'মৌসুমী', 'ਗੁਰਪ੍ਰੀਤ', 'ലക്ഷ്മി', 'محمد', 'José', 'Jose\u0301', '  Asha   Sample ', 'Asha\tSample', '\u200eAsha\u200f', 'Ng', 'S. K.',
  ])('takes the name %s, and the contract takes what comes out', (name) => {
    const r: Json = checkField('name', name);
    expect(r).toMatchObject({ ok: true });
    expect(r.value).toMatch(new RegExp(contract.rules.name, 'u'));
  });
  it.each(['Asha\u00a0Sample', 'Asha\u202fSample', 'Asha\u2009Sample'])('F7 takes a pasted name with a space that only looks different: %j', (name) => {
    expect(checkField('name', name)).toMatchObject({ ok: true });
  });
  it.each([
    PHONE, `+91${PHONE}`, `91${PHONE}`, `0${PHONE}`, `+91 ${PHONE.slice(0, 5)} ${PHONE.slice(5)}`, `+91-${PHONE.slice(0, 5)}-${PHONE.slice(5)}`,
    `\u202a+91\u00a0${PHONE}\u202c`, `${PHONE}\n`, `9198${'0'.repeat(6)}`,
  ])('takes the phone %j', (v) => expect(checkField('phone', v)).toMatchObject({ ok: true }));
  it.each(['', '1', PHONE.slice(1), `${PHONE}1`, `0091${PHONE}`, `(${PHONE})`, '९८७६५४३२१०', `${PHONE}, ${OTHER_PHONE}`, `+1${PHONE}`, '+'])(
    'refuses the phone %j and says what to write', (v) => {
      const r: Json = checkField('phone', v);
      expect(r.ok).toBe(false);
      expect(r.message).toMatch(/10[- ]digit/);
    });
  it.each([['110 001', true], ['110001 ', true], ['011000', false], ['11000', false], ['1100011', false], ['११०००१', false], ['110-001', false]])(
    'pincode %j: %s', (v, ok) => expect(checkField('pincode', v).ok).toBe(ok));
  it('hostile values in a field give a message or a clean value, never an error', () => {
    for (const f of ['name', 'phone', 'address', 'pincode', 'city', 'state', 'note', 'giftMessage', 'offerCode'] as const)
      for (const v of [null, undefined, 5, {}, [], true, '\0', '\ud800', '<script>alert(1)</script>', 'x'.repeat(100_000), '🎁'.repeat(300)] as Json[]) {
        const r: Json = checkField(f, v);
        expect(r.ok ? 'value' in r : /^[A-Z][^<>]{10,140}\.$/.test(r.message)).toBe(true);
      }
  });

  it('F8 a choice with a space behind it in the product file can be ordered', () => {
    const list = [{ id: 'colour', label: 'Colour', type: 'choice' as const, options: ['Red ', 'Blue'] }];
    expect(checkPersonalisation(list, { colour: 'Red ' })).toMatchObject({ ok: true });
  });
  it.each(['NEW', 'RAKHI-10', 'WELCOME TO THE SHOP'])('F9 a code the shop settings allow does not send every order to WhatsApp: %s', async (code) => {
    const t = await open();
    const s = { ...settings, offers: { auto: [], codes: [{ code, percentOff: 10 }] } };
    const totals: Json = computeTotals({ lines: [KEYCHAIN], products, settings: s, now: NOW, code });
    expect(totals.codeResult).toEqual({ code, status: 'applied' });
    const r: Json = t.o.buildOrder({ lines: [KEYCHAIN], products, form: { ...FORM, offerCode: code }, totals });
    const problems = r.ok ? requestProblems({ v: 1, action: 'order.create', key: 'FAKE-order-key-0000001', buildId: 'x', hp: '', payload: r.payload }) : [];
    expect(problems).toEqual([]);
  });

  it.each<[string, string]>([
    ['cut off', '[{"slug":"a"'], ['a number', '5'], ['null', 'null'], ['an object', '{"length":3}'], ['odd lines', '[null,5,"a",[],{},{"slug":5,"qty":1},{"slug":"A B","qty":1},{"slug":"a","qty":"2"}]'],
    ['names from Object', '[{"slug":"__proto__","qty":1},{"__proto__":{"slug":"a","qty":1}}]'],
  ])('a bag of rubbish (%s) is empty and takes a new piece', async (_n, raw) => {
    local.map.set('tk_cart_v2', raw);
    const t = await open();
    expect(t.bag.getBag()).toEqual([]);
    t.bag.addLine(RAKHI);
    expect((await open()).bag.getBag()).toEqual([RAKHI]);
    expect(({} as Json).slug).toBe(undefined);
  });
  it('odd quantities become whole pieces from 1 to 1000', async () => {
    local.map.set('tk_cart_v2', '[{"slug":"a","qty":-5},{"slug":"b","qty":2.9},{"slug":"c","qty":1e999},{"slug":"d","qty":0}]');
    expect((await open()).bag.getBag().map((l) => l.qty)).toEqual([1, 2, 1000, 1]);
  });
  it('odd choices lead to a message with a way out, not to a broken bag', async () => {
    local.map.set('tk_cart_v2', JSON.stringify([{ ...RAKHI, personalisation: 'abc' }, { ...KEYCHAIN, personalisation: { __proto__x: 'a', constructor: 'b', initials: 5 } }]));
    const t = await open();
    const r = build(t, t.bag.getBag());
    expect(Object.keys(r.errors)).toEqual([
      'items[0].personalisation', 'items[1].personalisation.initials', 'items[1].personalisation.colour', 'items[1].personalisation',
    ]);
    for (const l of t.bag.getBag()) t.bag.removeLine(t.bag.lineKey(l));
    expect(t.bag.getBag()).toEqual([]);
  });
  it('a bag of 20,000 lines is read in good time', async () => {
    local.map.set('tk_cart_v2', JSON.stringify(Array.from({ length: 20_000 }, (_, i) => ({ slug: `a-${i}`, qty: 1, personalisation: { x: 'y' } }))));
    const t = await open();
    const from = performance.now();
    expect(t.bag.getBag()).toHaveLength(20_000);
    expect(performance.now() - from).toBeLessThan(2_000);
  });
  it.each<[string, Json]>([
    ['payload {}', { payload: {} }], ['a payload without its customer', { payload: { items: [], clientTotals: { total: 1 } } }],
    ['a list', { payload: [] }], ['text', { payload: 'x' }], ['a customer with a number as phone', { payload: { customer: { phone: 5 } } }],
    ...([
      ['items as text', { items: 'x' }], ['an item as text', { items: ['x'] }], ['an item null', { items: [null] }],
      ['an item without slug', { items: [{ qty: 1 }] }], ['a number as slug', { items: [{ slug: 5, qty: 1 }] }],
      ['a quantity as text', { items: [{ slug: 'a', qty: 'x' }] }],
      ['a customer null', { customer: null }], ['a number as name', { customer: { name: 5 } }],
      ['a number as city', { customer: { name: 'A', city: 5 } }], ['a total as text', { clientTotals: { total: '5' } }],
      ['half a rupee', { clientTotals: { total: 5.5 } }], ['no totals', { clientTotals: null }],
    ] as [string, Json][]).map(([n, more]): [string, Json] => [
      n, { payload: { items: [RAKHI], customer: { name: 'A' }, clientTotals: { total: 1 }, ...more } },
    ]),
  ])('a stored order of rubbish (%s) never throws, never pays, and a new order still goes through', async (_n, v) => {
    const t = await open();
    t.session.map.set('tk_checkout_v2', JSON.stringify({ sent: { ...v, key: 'FAKE-order-key-0000009', firstSent: NOW } }));
    expect(t.store.firstStep('bagReady', NOW).state).toBe('cart');
    const waiting = t.o.unconfirmedOrder(products);
    if (waiting) orderMessage(waiting);
    expect(waiting).toBe(null);
    const s = server();
    answer(({ key, payload }: Json) => (payload.items?.length ? s.handle({ key, payload }) : reply('empty bag')));
    expect(['failed', 'refused']).toContain((await send(t)).event);
    expect((await send(t, build(t, [RAKHI]).payload)).event).toBe('placed');
  });
});

describe('outcome 5: personal data that stays behind', () => {
  const PERSONAL = [FORM.name, PHONE, 'Sample Street', '110001', 'Ring twice', 'For Asha', 'ZQX'];
  const run = async (prepare: (t: Tab) => void) => {
    const t = await open();
    t.bag.addLine(KEYCHAIN);
    const form = { ...FORM, note: 'Ring twice', giftMessage: 'For Asha' };
    t.store.saveDraft(form);
    answer(new Error('down'));
    await send(t, build(t, t.bag.getBag(), form).payload);
    prepare(t);
    t.store.saveDraft({ ...form, note: `Ring twice ${'x'.repeat(200)}` });
    answer(server().handle);
    expect((await send(t)).event).toBe('placed');
    return t;
  };
  const left = (t: Tab) => {
    const all = JSON.stringify([...local.map, ...t.session.map]);
    return PERSONAL.filter((x) => all.includes(x));
  };
  it('nothing after an order', async () => expect(left(await run(() => {}))).toEqual([]));
  it('nothing after an order, when storage became full halfway', async () => {
    const t = await run((x) => {
      local.fill();
      x.session.fill();
    });
    expect(left(t)).toEqual([]);
    expect(t.store.readDraft()).toEqual({});
    expect(t.store.pending()).toBe(null);
  });
  it('no text of a step or a WhatsApp message holds phone, address or the whole key', async () => {
    const t = await open();
    const { payload } = build(t, [KEYCHAIN], { note: 'Ring twice' });
    for (const c of cases.filter((x) => !x.reply.ok)) {
      answer(c.reply);
      const step = await send(t, payload);
      const key = t.store.checkoutKey()!;
      const text = JSON.stringify(step) + orderMessage({ items: t.o.whatsappItems(payload.items, products), total: 1, name: FORM.name, key });
      for (const x of [PHONE, 'Sample Street', '110001', 'Ring twice', key]) expect(text).not.toContain(x);
    }
  });
});

describe('outcome 6: add X more for free delivery', () => {
  const shop = (more: Json) => ({ ...settings, ...more });
  const reaches = (i: Json, prices: number[], sale = false) => {
    const extra = prices.map((price, n) => ({ slug: `extra-${n}`, price, discountPercent: sale ? 1 : 0 }));
    const r: Json = computeTotals({ ...i, products: [...i.products, ...extra], lines: [...i.lines, ...extra.map(({ slug }) => ({ slug, qty: 1 }))] });
    return r.freeDelivery.reached;
  };
  it('also holds for one or two more pieces, at full price or on sale: 800 random bags', async () => {
    const { o } = await open();
    let seed = 21;
    const pick = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    let shown = 0;
    for (let n = 0; n < 800; n++) {
      const s = shop({
        shipping: { standard: 1 + pick(150), freeAbove: 200 + pick(1200) },
        offers: {
          auto: Array.from({ length: pick(4) }, () => ({ minGoods: pick(1500), percentOff: 1 + pick(60), label: 'x' })),
          codes: [pick(2) ? { code: 'CODE', percentOff: 1 + pick(50), minGoods: pick(900) } : { code: 'CODE', freeDelivery: true, minGoods: pick(1500) }],
        },
      });
      const ps = Array.from({ length: 1 + pick(4) }, (_, k) => ({ slug: `p-${k}`, price: 1 + pick(500), discountPercent: pick(3) ? 0 : 1 + pick(60) }));
      const i: Json = { products: ps, lines: ps.map(({ slug }) => ({ slug, qty: 1 + pick(3) })), settings: s, now: NOW, code: pick(3) ? 'code' : null };
      const x = o.addForFreeDelivery(i);
      if (x === null) continue;
      shown++;
      for (const more of [0, 1, pick(50), pick(2000)]) expect([n, x, more, reaches(i, [x + more])]).toEqual([n, x, more, true]);
      if (x > 1) expect([n, x, reaches(i, [x - 1])]).toEqual([n, x, false]);
      if (x > 1) expect([n, x, reaches(i, [1, x - 1])]).toEqual([n, x, true]);
      // On sale: a piece of listed price P costs ceil(P * 0.99).
      const listed = Math.ceil((x * 100) / 99);
      expect([n, x, 'sale', reaches(i, [listed], true)]).toEqual([n, x, 'sale', true]);
    }
    expect(shown).toBeGreaterThan(250);
  });
  it('F6 says nothing when delivery already costs 0', async () => {
    const { o } = await open();
    const i: Json = { products, lines: [KEYCHAIN], settings: shop({ shipping: { standard: 0, freeAbove: 599 } }), now: NOW };
    expect((computeTotals(i) as Json).delivery).toBe(0);
    expect(o.addForFreeDelivery(i)).toBe(null);
  });
  it('odd settings and hostile input give null or a number, never an error', async () => {
    const { o } = await open();
    for (const v of [null, undefined, 5, [], {}, '', -1, 1.5, 1e300])
      for (const i of [
        { products, lines: v, settings, now: NOW }, { products: v, lines: [RAKHI], settings, now: NOW }, { products, lines: [RAKHI], settings: v, now: NOW },
        { products, lines: [RAKHI], settings: shop({ shipping: { standard: 89, freeAbove: v } }), now: NOW }, { products, lines: [RAKHI], settings, now: v },
      ] as Json[]) {
        const x = o.addForFreeDelivery(i);
        expect(x === null || (Number.isInteger(x) && x > 0)).toBe(true);
      }
  });
  it('the largest bag of today (25 lines) with the slowest search stays quick', async () => {
    const { o } = await open();
    const ps = Array.from({ length: 25 }, (_, k) => ({ slug: `p-${k}`, price: 1 }));
    const i: Json = {
      products: ps, lines: ps.slice(0, 24).map(({ slug }) => ({ slug, qty: 1 })), now: NOW, code: 'SHIP',
      settings: shop({ shipping: { standard: 89, freeAbove: 2000 }, offers: { auto: [], codes: [{ code: 'SHIP', freeDelivery: true, minGoods: 1999 }] } }),
    };
    const from = performance.now();
    expect(o.addForFreeDelivery(i)).toBe(1975);
    expect(performance.now() - from).toBeLessThan(1_000);
  });
});
