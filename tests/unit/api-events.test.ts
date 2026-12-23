// API-1 step 4: the event queue (LLD-05 §7, §4a rule 6, A-5, R-27).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PHONE, contract, load } from '../contracts/load.mjs';

type Json = any;
const URL_ = 'https://script.invalid/exec';
const KEY = 'tk_events_v2';
const remaining = load('campaign.remaining').cases[0];
const examples = load('event.log').cases;

let api: typeof import('../../src/lib/api');
let store: Map<string, string>;
let bodies: Json[];
let hide: () => void;
let beacon: ReturnType<typeof vi.fn>;

const storage = (more = {}) => ({
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  ...more,
});
const saved = (): Json[] => JSON.parse(store.get(KEY) ?? '[]');
const eventBodies = () => bodies.filter((b) => b.action === 'event.log');
/** Any call that gets a reply. */
async function callOnce(answer: Json = remaining.reply) {
  vi.stubGlobal('fetch', async (_u: string, { body }: Json) => {
    bodies.push(JSON.parse(body));
    if (answer instanceof Error) throw answer;
    return new Response(JSON.stringify(answer));
  });
  const p = api.campaignRemaining(remaining.request.payload);
  await vi.runAllTimersAsync();
  return p;
}

beforeEach(async () => {
  vi.useFakeTimers({ now: new Date('2026-01-01T06:30:00.000Z') });
  vi.stubEnv('PUBLIC_API_URL', URL_);
  vi.stubEnv('PUBLIC_BUILD_ID', 'sample-build-1');
  store = new Map();
  bodies = [];
  beacon = vi.fn(() => true);
  const doc: Json = { visibilityState: 'visible', addEventListener: (n: string, f: () => void) => n === 'visibilitychange' && (hide = () => ((doc.visibilityState = 'hidden'), f())) };
  vi.stubGlobal('document', doc);
  vi.stubGlobal('navigator', { sendBeacon: beacon });
  vi.stubGlobal('localStorage', storage());
  vi.resetModules();
  api = await import('../../src/lib/api');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const add = (e: Json) => {
  const { name, at, buildId, ...more } = e;
  api.logEvent(name, more);
};

describe('sending', () => {
  it('goes out as its own message after the next reply, and the queue is empty', async () => {
    const example = examples[0].request;
    for (const e of example.payload.events) {
      vi.stubEnv('PUBLIC_BUILD_ID', e.buildId ?? 'sample-build-1');
      add(e);
    }
    vi.stubEnv('PUBLIC_BUILD_ID', 'sample-build-1');
    expect(saved()).toHaveLength(3);
    expect(await callOnce()).toEqual(remaining.reply);
    expect(eventBodies()).toEqual([example]);
    expect(saved()).toEqual([]);
    await callOnce();
    expect(eventBodies()).toHaveLength(1);
  });

  it('also after an error reply; a failed events message is not sent again', async () => {
    api.logEvent('checkout_start');
    await callOnce({ ok: false, error: { code: 'RATE_LIMITED', message: 'Sample text.', retryable: true } });
    expect(eventBodies()).toHaveLength(1);
    expect(saved()).toEqual([]);
  });

  it('stays in the queue when the call had no reply', async () => {
    api.logEvent('checkout_start');
    expect((await callOnce(new TypeError('x'))).ok).toBe(false);
    expect(eventBodies()).toHaveLength(0);
    expect(saved()).toHaveLength(1);
  });

  it('goes out with sendBeacon as text when the page is hidden', () => {
    hide();
    expect(beacon).not.toHaveBeenCalled();
    api.logEvent('order_placed', { page: '/cart/' });
    hide();
    expect(beacon).toHaveBeenCalledTimes(1);
    const [url, body] = beacon.mock.calls[0];
    expect(url).toBe(URL_);
    expect(JSON.parse(body)).toEqual({
      v: 1, action: 'event.log', buildId: 'sample-build-1', hp: '',
      payload: { events: [{ name: 'order_placed', at: '2026-01-01T06:30:00.000Z', page: '/cart/' }] },
    });
    expect(saved()).toEqual([]);
  });

  it('keeps the queue when the browser refuses the beacon, has none, or there is no address', () => {
    api.logEvent('order_placed');
    beacon.mockReturnValueOnce(false);
    hide();
    expect(saved()).toHaveLength(1);
    vi.stubEnv('PUBLIC_API_URL', '');
    hide();
    expect(beacon).toHaveBeenCalledTimes(1);
    vi.stubEnv('PUBLIC_API_URL', URL_);
    vi.stubGlobal('navigator', {});
    expect(hide).not.toThrow();
    expect(saved()).toHaveLength(1);
  });
});

describe('the queue', () => {
  it('takes null for the extra fields', () => {
    expect(() => api.logEvent('checkout_start', null as any)).not.toThrow();
    expect(saved()).toHaveLength(1);
  });

  it('holds 20 and drops the oldest', async () => {
    for (let i = 0; i < 25; i++) api.logEvent('filter_dead_end', { filters: [`type:n${i}`] });
    await callOnce();
    const { events } = eventBodies()[0].payload;
    expect(events.map((e: Json) => e.filters[0])).toEqual(Array.from({ length: 20 }, (_, i) => `type:n${i + 5}`));
  });

  it.each([
    ['blocked', () => vi.stubGlobal('localStorage', storage({ getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } }))],
    ['full', () => vi.stubGlobal('localStorage', storage({ setItem() { throw new Error('x'); } }))],
    ['missing', () => vi.stubGlobal('localStorage', undefined)],
    ['a getter that throws', () => Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('x'); } })],
  ])('works when storage is %s', async (_n, block) => {
    store.set(KEY, JSON.stringify([{ name: 'checkout_start', at: '2025-01-01T00:00:00.000Z' }]));
    block();
    for (let i = 0; i < 25; i++) api.logEvent('filter_dead_end', { filters: [`type:n${i}`] });
    await callOnce();
    expect(eventBodies()).toHaveLength(1);
    expect(eventBodies()[0].payload.events).toHaveLength(20);
    await callOnce();
    expect(eventBodies()).toHaveLength(1);
  });

  it('checks what it finds in storage: an older page or an extension may have written it', async () => {
    const good = { name: 'checkout_start', at: '2025-01-01T00:00:00.000Z', buildId: 'sample-build-0' };
    store.set(KEY, JSON.stringify([null, 5, 'x', { ...good, phone: PHONE }, { name: 'made_up', at: good.at }, { name: good.name, at: 'yesterday' }, { name: good.name }]));
    await callOnce();
    expect(eventBodies()[0].payload.events).toEqual([good]);
    for (const junk of ['{', '{}', 'null', '5']) {
      store.set(KEY, junk);
      expect(() => api.logEvent('checkout_start')).not.toThrow();
      expect(saved()).toHaveLength(1);
    }
  });
});

describe('nothing personal (R-27)', () => {
  it('an extra field, an unknown event and a value that looks like a phone or email are dropped', () => {
    const example = examples[1].request.payload.events;
    for (const e of example) add(e);
    expect(saved()).toEqual([{ name: 'client_error', at: '2026-01-01T06:30:00.000Z', buildId: 'sample-build-1' }]);
  });

  it('keeps the path without its query or # part', () => {
    api.logEvent('client_error', { page: `/order/?phone=${PHONE}#token` });
    vi.stubGlobal('location', { pathname: '/cart/', href: `https://x.invalid/cart/?q=${PHONE}` });
    api.logEvent('client_error');
    expect(saved().map((e) => e.page)).toEqual(['/order/', '/cart/']);
    expect(store.get(KEY)).not.toContain(PHONE);
  });

  it('a value outside its rule is dropped, the event stays', () => {
    const spaced = `/a/${PHONE.slice(0, 5)}-${PHONE.slice(5)}/`;
    const bad: Json[] = [
      { page: 'cart' }, { page: '/a b' }, { page: spaced }, { page: `/${'a'.repeat(200)}` }, { action: 'site.export' }, { action: 'x' },
      { code: 'Sample Customer' }, { browser: 'Mozilla/5.0' }, { filters: 'type:rakhis' }, { filters: [] }, { filters: ['Sample Customer', PHONE, 5] },
      { page: { toString: () => '/x/' } },
    ];
    for (const more of bad) api.logEvent('client_error', more);
    expect(saved()).toHaveLength(bad.length);
    for (const e of saved()) expect(e).toEqual({ name: 'client_error', at: '2026-01-01T06:30:00.000Z', buildId: 'sample-build-1' });
  });

  it('lets through every value the contract knows', () => {
    const { rules, actions } = contract;
    const values = (rule: string) => rules[rule].replace(/^\^\(\?:|\)\$$/g, '');
    const list = (rule: string) => values(rule).split('|');
    for (const name of list('eventName')) api.logEvent(name as any);
    expect(saved().map((e) => e.name)).toEqual(list('eventName'));
    store.clear();
    for (const code of list('eventCode')) api.logEvent('client_error', { code: code as any });
    expect(saved().map((e) => e.code)).toEqual(list('eventCode'));
    store.clear();
    for (const browser of list('browser')) api.logEvent('client_error', { browser: browser as any });
    expect(saved().map((e) => e.browser)).toEqual(list('browser'));
    store.clear();
    const known = Object.keys(actions).filter((a) => a !== 'site.export');
    for (const action of known) api.logEvent('client_error', { action: action as any });
    expect(saved().map((e) => e.action)).toEqual(known);
  });
});
