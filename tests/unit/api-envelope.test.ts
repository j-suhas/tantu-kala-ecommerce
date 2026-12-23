// API-1 step 1: keys, the envelope, fetch options, the timeout and "no usable reply" (LLD-05 §2, §5).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { campaignRemaining, createOrder, newKey } from '../../src/lib/api';
import { load } from '../contracts/load.mjs';

const URL_ = 'https://script.invalid/exec';
const full = load('order.create').cases[0];
const plenty = load('campaign.remaining').cases[0];
const send = (opts = {}) =>
  createOrder(full.request.payload, full.request.key, { url: URL_, buildId: 'sample-build-1', ...opts });
const reply = (text: string) => vi.fn(async (..._: any[]) => new Response(text));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('newKey (R-10)', () => {
  it('gives 1,000 different keys of 22 base64url characters, without Math.random', () => {
    vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random was used');
    });
    const keys = Array.from({ length: 1000 }, () => newKey());
    expect(new Set(keys).size).toBe(1000);
    for (const k of keys) expect(k).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it('uses all 16 bytes', () => {
    vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array) => a.fill(0) });
    const zero = newKey();
    vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array) => (a.fill(0), (a[a.length - 1] = 255), a) });
    expect(newKey()).not.toBe(zero);
    vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array) => (expect(a.length).toBe(16), a.fill(255)) });
    expect(newKey()).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it('fails closed: no key, and an order without a key is not sent', async () => {
    vi.stubGlobal('crypto', undefined);
    expect(newKey()).toBeNull();
    const fetch = reply('{}');
    vi.stubGlobal('fetch', fetch);
    expect(await createOrder(full.request.payload, newKey(), { url: URL_ })).toEqual({
      ok: false,
      error: { code: 'OFFLINE', retryable: true },
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('sending', () => {
  it('posts the envelope as plain text, without cookies or cache, and with nothing in the address', async () => {
    const fetch = reply(JSON.stringify(full.reply));
    vi.stubGlobal('fetch', fetch);
    expect(await send()).toEqual(full.reply);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(URL_);
    expect(JSON.parse(init.body)).toEqual(full.request);
    const { body, signal, ...rest } = init;
    expect(rest).toEqual({
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow',
      credentials: 'omit',
      cache: 'no-store',
    });
    expect(signal).toBeInstanceOf(AbortSignal);
  });

  it('has no key for an action that needs none, and "dev" without a build ID', async () => {
    const fetch = reply(JSON.stringify(plenty.reply));
    vi.stubGlobal('fetch', fetch);
    await campaignRemaining(plenty.request.payload, { url: URL_ });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      v: 1, action: 'campaign.remaining', buildId: 'dev', hp: '', payload: plenty.request.payload,
    });
  });

  it('sends nothing without an address, also when the build has none', async () => {
    const fetch = reply('{}');
    vi.stubGlobal('fetch', fetch);
    for (const opts of [{ url: '' }, { url: undefined }])
      expect(await send(opts)).toEqual({ ok: false, error: { code: 'OFFLINE', retryable: true } });
    expect(fetch).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('never throws, also for a payload that cannot be written as JSON', async () => {
    vi.stubGlobal('fetch', reply('{}'));
    const loop: any = {};
    loop.self = loop;
    for (const bad of [undefined, null, {}, { customer: loop }])
      expect((await createOrder(bad as any, full.request.key, { url: URL_ })).ok).toBe(false);
  });
});

describe('no usable reply', () => {
  const outcome = async (fetch: unknown) => {
    vi.stubGlobal('fetch', fetch);
    const p = send();
    await vi.runAllTimersAsync();
    const r = await p;
    return r.ok ? 'ok' : r.error;
  };

  it('OFFLINE when fetch fails or does not exist', async () => {
    expect(await outcome(vi.fn(async () => { throw new TypeError('x'); }))).toEqual({ code: 'OFFLINE', retryable: true });
    expect(await outcome(undefined)).toEqual({ code: 'OFFLINE', retryable: true });
  });

  it('BAD_REPLY when the reply is not JSON, or not an object', async () => {
    for (const text of ['<html>Error</html>', '', 'null', '[]', '1', '"ok"', '{}', '{"ok":true}', '{"ok":false}'])
      expect(await outcome(reply(text)), text).toEqual({ code: 'BAD_REPLY', retryable: true });
  });

  it('HONEYPOT for a success with empty data, once', async () => {
    const fetch = reply('{"ok":true,"data":{},"serverTime":"2026-01-01T06:30:00.000Z"}');
    expect(await outcome(fetch)).toEqual({ code: 'HONEYPOT', retryable: false });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('TIMEOUT when the reply does not come, or stops half way', async () => {
    const never = (_u: string, { signal }: any) =>
      new Promise((_ok, no) => signal.addEventListener('abort', () => no(signal.reason)));
    expect(await outcome(never)).toEqual({ code: 'TIMEOUT', retryable: true });
    const half = async (u: string, init: any) => ({ text: () => never(u, init) });
    expect(await outcome(half)).toEqual({ code: 'TIMEOUT', retryable: true });
  });
});
