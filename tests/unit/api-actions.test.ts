// API-1 step 3: one function per action, timeouts and retries (LLD-05 §3 and §5), and what must not leak.
import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../../src/lib/api';
import { PHONE, contract, load } from '../contracts/load.mjs';

type Json = any;
const URL_ = 'https://script.invalid/exec';
type Call = (payload: Json, key: string | undefined, opts: Json) => Promise<Json>;
/** action: how a page calls it, the time for one try, the waits before the automatic retries. */
const TABLE: Record<string, { call: Call; ms: number; waits: number[] }> = {
  'order.create': { call: (p, k, o) => api.createOrder(p, k!, o), ms: 15_000, waits: [2000] },
  'order.claimPaid': { call: (p, _k, o) => api.claimPaid(p, o), ms: 10_000, waits: [2000] },
  'order.status': { call: (p, _k, o) => api.orderStatus(p, o), ms: 10_000, waits: [1000, 3000] },
  'order.payInfo': { call: (p, _k, o) => api.payInfo(p, o), ms: 10_000, waits: [1000, 3000] },
  'request.create': { call: (p, k, o) => api.createRequest(p, k!, o), ms: 15_000, waits: [2000] },
  'request.uploadPhoto': { call: (p, _k, o) => api.uploadPhoto(p, o), ms: 30_000, waits: [2000] },
  'review.create': { call: (p, k, o) => api.createReview(p, k!, o), ms: 10_000, waits: [2000] },
  'campaign.remaining': { call: (p, _k, o) => api.campaignRemaining(p, o), ms: 8_000, waits: [1000, 3000] },
};
const ACTIONS = Object.keys(TABLE);
const run = (r: Json, more = {}) => TABLE[r.action].call(r.payload, r.key, { url: URL_, buildId: r.buildId, hp: r.hp, ...more });
const cases = ACTIONS.flatMap((a) => load(a).cases.map((c: Json) => [`${a}: ${c.id}`, c] as const));
const first = (a: string) => load(a).cases[0];

let sent: { body: string; at: number }[] = [];
/** Answers in turn; the last answer stays. An Error is a failed fetch, `null` never answers. */
function answer(...answers: (string | Error | null)[]) {
  sent = [];
  const t0 = Date.now();
  vi.stubGlobal('fetch', async (_url: string, { body, signal }: Json) => {
    const a = answers[Math.min(sent.length, answers.length - 1)];
    sent.push({ body, at: Date.now() - t0 });
    if (a instanceof Error) throw a;
    if (a === null) return new Promise((_ok, no) => signal.addEventListener('abort', () => no(signal.reason)));
    return new Response(a);
  });
}
async function settle(p: Promise<Json>) {
  await vi.runAllTimersAsync();
  return p;
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('the table covers every action a page uses', () => {
  expect([...ACTIONS, 'event.log', 'site.export'].sort()).toEqual(Object.keys(contract.actions).sort());
});

describe('the examples: the request is the example, the reply comes back', () => {
  it.each(cases)('%s', async (_n, c) => {
    answer(JSON.stringify(c.reply));
    const got = await settle(run(c.request));
    expect(JSON.parse(sent[0].body)).toEqual(c.request);
    const hidden = c.reply.ok && Object.keys(c.reply.data).length === 0;
    expect(got).toEqual(hidden ? { ok: false, error: { code: 'HONEYPOT', retryable: false } } : c.reply);
    // Every one of these is a reply, so nothing is sent again (R-15: RATE_LIMITED comes back at once).
    expect(sent).toHaveLength(1);
  });
});

describe.each(ACTIONS)('%s: retries', (a) => {
  const { ms, waits } = TABLE[a];
  const c = first(a);

  it.each([
    ['OFFLINE', new TypeError('Failed to fetch')],
    ['BAD_REPLY', '<!DOCTYPE html><title>Error</title>'],
  ])('%s: tries again after the waits, with the same bytes', async (code, a1) => {
    answer(a1);
    expect(await settle(run(c.request))).toEqual({ ok: false, error: { code, retryable: true } });
    let at = 0;
    expect(sent.map((s) => s.at)).toEqual([0, ...waits.map((w) => (at += w))]);
    expect(new Set(sent.map((s) => s.body)).size).toBe(1);
  });

  it('TIMEOUT: each try gets the full time', async () => {
    answer(null);
    const t0 = Date.now();
    expect(await settle(run(c.request))).toEqual({ ok: false, error: { code: 'TIMEOUT', retryable: true } });
    let at = 0;
    expect(sent.map((s) => s.at)).toEqual([0, ...waits.map((w) => (at += ms + w))]);
    expect(Date.now() - t0).toBe(at + ms);
  });

  it('a good reply to the retry is the result', async () => {
    answer(null, JSON.stringify(c.reply));
    expect(await settle(run(c.request))).toEqual(c.reply);
    expect(sent).toHaveLength(2);
  });

  it('a change to the payload while it waits is not sent', async () => {
    const payload = structuredClone(c.request.payload);
    answer(new TypeError('x'), JSON.stringify(c.reply));
    const p = TABLE[a].call(payload, c.request.key, { url: URL_ });
    for (const k of Object.keys(payload)) delete payload[k];
    await settle(p);
    expect(sent[1].body).toBe(sent[0].body);
    expect(JSON.parse(sent[1].body).payload).toEqual(c.request.payload);
  });
});

describe('an order saved with another total is not a success (hard rule 5)', () => {
  const c = first('order.create');
  const withTotal = (total: number) => JSON.stringify({ ...c.reply, data: { ...c.reply.data, total } });

  it.each([c.reply.data.total + 1, c.reply.data.total - 1, 1])('BAD_REPLY for %s, sent once', async (total) => {
    answer(withTotal(total));
    const got = await settle(run(c.request));
    expect(got).toEqual({ ok: false, error: { code: 'BAD_REPLY', retryable: true } });
    expect(api.savedNothing(got)).toBe(false);
    expect(sent).toHaveLength(1);
  });

  it('compares with the total that was sent, not with what the page made of it since', async () => {
    const payload = structuredClone(c.request.payload);
    answer(JSON.stringify(c.reply));
    const p = api.createOrder(payload, c.request.key, { url: URL_ });
    payload.clientTotals.total = 1;
    expect(await settle(p)).toEqual(c.reply);
  });
});

describe('phone and reference as people type them (LLD-05 §4a, 4)', () => {
  const D = PHONE;
  const typed = [`+91 ${D.slice(0, 5)} ${D.slice(5)}`, `+91${D}`, `0${D}`, ` ${D.slice(0, 5)}-${D.slice(5)} `, `91${D}`];
  const payloadSent = async (action: string, payload: Json) => {
    answer(JSON.stringify(first(action).reply));
    await settle(TABLE[action].call(payload, 'FAKE-order-key-0000001', { url: URL_ }));
    return JSON.parse(sent[0].body).payload;
  };

  it('ten digits in every action that sends a phone', async () => {
    for (const phone of typed) {
      const o = first('order.create').request.payload;
      expect((await payloadSent('order.create', { ...o, customer: { ...o.customer, phone } })).customer.phone).toBe(D);
      const r = first('request.create').request.payload;
      expect((await payloadSent('request.create', { ...r, contact: { ...r.contact, phone } })).contact.phone).toBe(D);
      expect((await payloadSent('order.status', { ref: 'TK-000000-FAKA', phone })).phone).toBe(D);
      expect((await payloadSent('review.create', { ...first('review.create').request.payload, phone })).phone).toBe(D);
    }
  });

  it('capitals and no outer spaces for a reference; what is not one stays as typed', async () => {
    expect((await payloadSent('order.status', { ref: ' tk-000000-faka ', phone: D })).ref).toBe('TK-000000-FAKA');
    expect((await payloadSent('review.create', { ...first('review.create').request.payload, ref: 'tk-0000-fa4e' })).ref).toBe('TK-0000-FA4E');
    expect(await payloadSent('order.status', { ref: ' my order', phone: '12 34' })).toEqual({ ref: ' my order', phone: '12 34' });
  });

  it('hidden characters that come along with a pasted number or reference go', async () => {
    const spots = [(c: string) => `${c}+91 ${D}${c}`, (c: string) => `${D.slice(0, 5)}${c}${D.slice(5)}`];
    for (const c of ['\u202A', '\u202C', '\u200B', '\u200E', '\u2066', '\uFEFF', '\u00AD'])
      for (const at of spots) {
        expect(await payloadSent('order.status', { ref: `${c}tk-0000${c}00-faka${c}`, phone: at(c) })).toEqual({ ref: 'TK-000000-FAKA', phone: D });
      }
  });

  it('does not touch an engraved text with the same name, or the object of the page', async () => {
    const o = structuredClone(first('order.create').request.payload);
    o.items[0].personalisation = { phone: `0${D}`, ref: 'tk-000000-faka' };
    o.customer.phone = `0${D}`;
    expect((await payloadSent('order.create', o)).items[0].personalisation).toEqual({ phone: `0${D}`, ref: 'tk-000000-faka' });
    expect(o.customer.phone).toBe(`0${D}`);
  });
});

describe('savedNothing: may the page forget when it first sent the order? (LLD-04 §4a)', () => {
  it.each([
    ['PRICE_CHANGED', true], ['UNAVAILABLE', true], ['QUOTE_REQUIRED', true], ['RATE_LIMITED', true],
    ['SERVER', false], ['OFFLINE', false], ['TIMEOUT', false], ['BAD_REPLY', false], ['HONEYPOT', false],
  ])('%s: %s', (code, yes) => {
    expect(api.savedNothing({ ok: false, error: { code, message: 'x', retryable: false } } as Json)).toBe(yes);
  });

  it('never after INVALID_FIELD: fields are checked before the key, so an earlier order may exist', () => {
    const e = (field: string) => ({ ok: false, error: { code: 'INVALID_FIELD', message: 'x', retryable: false, field } }) as Json;
    for (const field of ['customer.pincode', 'items', 'key']) expect(api.savedNothing(e(field))).toBe(false);
    expect(api.savedNothing(first('order.create').reply)).toBe(false);
  });
});

describe('nothing leaks (R-27, R-34)', () => {
  it('a message, a broken reply and a network error with a name and phone reach no console and no storage', async () => {
    const secret = `Sample Customer ${PHONE}`;
    const spies = (['log', 'info', 'warn', 'error', 'debug', 'trace'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    const c = first('order.create');
    const server = { ok: false, error: { code: 'SERVER', message: secret, retryable: false } };
    for (const a of [JSON.stringify(server), `{"broken": "${secret}"`, `<html>${secret}`, new Error(secret)]) {
      answer(a);
      const got = await settle(run(c.request));
      // Only a well-formed message comes back, for the page to show as text.
      if (got.error.message === undefined) expect(JSON.stringify(got)).not.toContain(PHONE);
      else expect(got).toEqual(server);
    }
    for (const s of spies) expect(s).not.toHaveBeenCalled();
    expect(JSON.stringify([...store])).not.toMatch(/Sample|\d{10}/);
  });

  it('the module writes no HTML, logs nothing and has no second way to make a key', () => {
    const files = readdirSync('src/lib').filter((f) => /^(api.*|whatsapp)\.ts$/.test(f));
    expect(files).toContain('api.ts');
    for (const f of files) {
      const code = readFileSync(`src/lib/${f}`, 'utf8').replace(/\/\*[^]*?\*\/|\/\/ .*/g, '');
      expect(code, f).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|dangerouslySet|set:html|DOMParser|console\.|Math\.random|sessionStorage/);
    }
  });
});
