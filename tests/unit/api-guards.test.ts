// API-1 step 2: every reply is checked (LLD-05 §2 to §4a). The rules come from contract.json, so a rule
// that changes there and not in src/lib/api-guards.ts fails here.
import { describe, expect, it } from 'vitest';
import { checkReply } from '../../src/lib/api-guards';
import { valueProblem, walk } from '../contracts/guards.mjs';
import { clean, contract, load } from '../contracts/load.mjs';

type Json = any;
const ACTIONS = Object.keys(contract.actions).filter((a) => !['site.export', 'event.log'].includes(a));
const check = (action: string, reply: Json): Json => checkReply(action as any, JSON.stringify(reply));
const BAD = { ok: false, error: { code: 'BAD_REPLY', retryable: true } };
const HONEYPOT = { ok: false, error: { code: 'HONEYPOT', retryable: false } };
const cases = ACTIONS.flatMap((action) => load(action).cases.map((c: Json) => [`${action}: ${c.id}`, action, c.reply] as const));
const envelopes = [...load('envelope').cases, ...load('legacy').cases];

/** A copy of the reply with the value at `at` (such as `data.uploadTokens[0]`) changed or taken out. */
function change(reply: Json, at: string, value?: Json): Json {
  const copy = structuredClone(reply);
  const steps = at.replace(/\[(\d+)\]/g, '.$1').split('.');
  const last = steps.pop()!;
  const parent = steps.reduce((o, s) => o[s], copy);
  if (value === undefined) delete parent[last];
  else parent[last] = value;
  return copy;
}

/** Values that break a rule of the contract: wrong type first, then the shape and the limits. */
function wrong(spec: Json): Json[] {
  const types = [null, {}, [], '', 'x\u0000y', -1, 1.5, true, 'plenty ', 1e9].filter((v) => !(v === null && spec.orNull));
  const text = (n: number) => 'a'.repeat(n);
  if (spec.rule === 'list') return [null, {}, 'a', 1, Array(spec.max + 1).fill('a')].concat(spec.min > 0 ? [[]] : []);
  if (spec.rule === 'bool') return [...types.filter((v) => v !== true), false, 'true', 1];
  if (spec.rule === 'whole') return [...types, spec.min - 1, spec.max + 1, String(spec.min)];
  if (spec.rule === 'band') return [...types, 'plenty!', 11];
  if (spec.rule === 'time') return [...types, '2026-02-30T06:30:00.000Z', '2026-01-01T25:30:00Z', '2026-01-01', '2026-01-01T06:30:00+05:30'];
  // A line is cleaned before it is checked, so these two are fine there.
  const cleaned = spec.rule === 'line' ? ['x\u0000y', 'plenty '] : [];
  return [...types.filter((v) => !cleaned.includes(v as string)), text(spec.min - 1), text(spec.max + 1)];
}

describe('the examples', () => {
  it.each(cases)('%s', (_n, action, reply) => {
    const empty = reply.ok && Object.keys(reply.data).length === 0;
    expect(check(action, reply)).toEqual(empty ? HONEYPOT : reply);
  });

  it.each(ACTIONS)('%s: the replies of the router', (action) => {
    for (const c of envelopes) expect(check(action, c.reply), c.id).toEqual(c.reply);
  });
});

describe('one thing wrong gives BAD_REPLY', () => {
  it.each(cases)('%s', (_n, action, reply) => {
    const specs = (path: string): Json => {
      if (path === 'ok') return { rule: 'ok', needed: 'yes' };
      if (path === 'serverTime') return { rule: 'time', min: 20, max: 24, needed: 'yes' };
      if (path === 'error.code') return { rule: 'code', min: 1, max: 30, needed: 'yes' };
      if (path === 'error.message') return { rule: 'message', min: 1, max: 200, needed: 'yes' };
      if (path === 'error.retryable') return { rule: 'flag', needed: 'yes' };
      if (path.startsWith('data.')) return contract.actions[action].reply[path.slice(5)];
      return contract.errorFields[reply.error?.code]?.[path.replace('error.', '')];
    };
    let tried = 0;
    for (const { path, at } of walk(reply)) {
      const spec = specs(path) ?? { rule: 'object', needed: 'yes' };
      // Missing. A list that loses one entry is still a list, and `delete` would leave a hole.
      if (!path.endsWith('[]') && spec.needed === 'yes') {
        // Without its only field `data` is empty, and that is what a filled hidden field looks like (LLD-05 §2).
        const only = path.startsWith('data.') && Object.keys(reply.data).length === 1;
        expect(check(action, change(reply, at)), `${at} missing`).toEqual(only ? HONEYPOT : BAD);
      }
      const values =
        spec.rule === 'ok' ? [null, 'true', 1, 0, {}]
        : spec.rule === 'flag' ? [null, 'true', 1, 0, {}]
        : spec.rule === 'message' ? [null, 5, {}, '', 'x'.repeat(201)]
        : spec.rule === 'object' ? [null, 'a', 1, true, []]
        : wrong(spec);
      for (const v of values) {
        // An empty `data` is a hidden-field reply only when it is an object.
        expect(check(action, change(reply, at, v)), `${at} = ${JSON.stringify(v)}`).toEqual(BAD);
        tried++;
      }
    }
    expect(tried).toBeGreaterThan(5);
  });

  it('a code that is not for this action, and retryable that does not fit the code', () => {
    const error = (code: string, retryable: boolean) => ({ ok: false, error: { code, message: 'Sample text.', retryable, field: 'key' } });
    for (const action of ACTIONS) {
      const codes: string[] = contract.actions[action].codes;
      for (const code of Object.values<Json>(contract.actions).flatMap((a) => a.codes))
        if (!codes.includes(code)) expect(check(action, error(code, false)), `${action} ${code}`).toEqual(BAD);
      for (const code of ['SPAM', 'OK', 'OFFLINE', 'HONEYPOT', 'constructor', 'toString']) expect(check(action, error(code, false))).toEqual(BAD);
      expect(check(action, error('RATE_LIMITED', false))).toEqual(BAD);
      if (codes.includes('NOT_FOUND')) expect(check(action, error('NOT_FOUND', true))).toEqual(BAD);
    }
  });

  it('a tracking link that could run code or is not https', () => {
    const shipped = load('order.status').cases.find((c: Json) => c.reply.data?.trackingUrl).reply;
    for (const url of ['javascript:alert(1)', 'http://courier.example/', 'https://a.example/"><b>', '//courier.example', ' https://courier.example', 'https://courier.example/\n'])
      expect(check('order.status', change(shipped, 'data.trackingUrl', url)), url).toEqual(BAD);
  });
});

describe('the same rules as contract.json', () => {
  // Every text in the examples, with one character changed or taken out at every place.
  it.each(ACTIONS)('%s', (action) => {
    const seen = new Set<string>();
    let accepted = 0;
    let refused = 0;
    for (const { reply } of load(action).cases)
      for (const { path, at, value } of walk(reply)) {
        const spec = contract.actions[action].reply[path.slice(5)] ?? contract.errorFields[reply.error?.code]?.[path.replace('error.', '')];
        if (typeof value !== 'string' || !spec?.rule || spec.rule === 'band' || seen.has(path + value)) continue;
        seen.add(path + value);
        for (let i = 0; i <= value.length; i++)
          for (const c of ['', 'a', 'Z', 'I', '0', '9', '-', '_', '.', ' ', '/', '"', 'é', '\n']) {
            const v = value.slice(0, i) + c + value.slice(i + 1);
            const fine = valueProblem(v, spec) === null;
            fine ? accepted++ : refused++;
            const got = check(action, change(reply, at, v));
            expect(got.ok === reply.ok && got.error?.code === reply.error?.code, `${at} = ${JSON.stringify(v)}`).toBe(fine);
          }
      }
    if (seen.size) expect(Math.min(accepted, refused)).toBeGreaterThan(0);
  });
});

describe('every limit: the last value that passes and the first that fails', () => {
  /** A value of this rule with length (or size) n. Rules with a fixed shape have no such value. */
  const sized: Record<string, (n: number, now: Json) => Json> = {
    whole: (n) => n,
    band: (n) => n,
    list: (n, now) => Array(n).fill(now[0] ?? 'FAKE-photo-token-00001'),
    token: (n) => 'a'.repeat(n),
    slug: (n) => 'a'.repeat(n),
    line: (n) => 'a'.repeat(n),
    fieldPath: (n) => 'a'.repeat(n),
    consignment: (n) => 'a'.repeat(n),
    message: (n) => 'a'.repeat(n),
    httpsUrl: (n) => 'https://a.in/'.padEnd(n, 'a').slice(0, n),
  };
  const FIXED = ['orderRef', 'requestId', 'reviewId', 'orderStatus', 'time', 'codeStatus', 'quoteReason', 'bool'];
  const message = ['error.message', { rule: 'message', min: 1, max: 200 }] as const;
  const limits = [
    ...ACTIONS.flatMap((action) => Object.entries<Json>(contract.actions[action].reply).map(([p, spec]) => [action, `data.${p}`, spec] as const)),
    ...Object.entries<Json>(contract.errorFields).flatMap(([code, f]) =>
      Object.entries<Json>(f).map(([p, spec]) => ['order.create', `error.${p}`, spec, code] as const)),
    ['order.create', ...message, 'SERVER'] as const,
  ];

  it.each(limits.map((l) => [`${l[0]} ${l[3] ?? ''} ${l[1]}: ${l[2].rule} ${l[2].min}-${l[2].max}`, l] as const))('%s', (_n, [action, path, spec, code]) => {
    let found: { reply: Json; at: string; value: Json } | undefined;
    for (const { reply } of load(action).cases)
      if (code === undefined || reply.error?.code === code)
        for (const w of walk(reply)) if (w.path === path && w.value !== null && !(spec.rule === 'list' && !w.value.length)) found ??= { reply, at: w.at, value: w.value };
    expect(found, 'an example with this field').toBeDefined();
    const { reply, at, value } = found!;
    const passes = (v: Json) => {
      const got = check(action, change(reply, at, v));
      return got.ok === reply.ok && got.error?.code === reply.error?.code;
    };
    const make = sized[spec.rule];
    if (!make) {
      expect(FIXED).toContain(spec.rule);
      expect(passes(value)).toBe(true);
      // A rule that is a list of words: each word passes, so a typo in one cannot hide.
      const words = /^\^\(\?:([^()]+)\)\$$/.exec(contract.rules[spec.rule] ?? '')?.[1].split('|') ?? [];
      if (['orderStatus', 'codeStatus', 'quoteReason'].includes(spec.rule)) expect(words.length).toBeGreaterThan(1);
      for (const word of words) expect(passes(word), word).toBe(true);
      if (typeof value === 'string') for (const v of [`${value}a`, `a${value}`, value.slice(1), value.slice(0, -1)]) expect(passes(v), v).toBe(false);
      return;
    }
    // The shortest web address the rule can match is longer than its minimum of 9.
    const min = spec.rule === 'httpsUrl' ? 'https://a'.length : spec.min;
    expect(passes(make(min, value)), `${min} passes`).toBe(true);
    expect(passes(make(spec.max, value)), `${spec.max} passes`).toBe(true);
    if (!(spec.rule === 'list' && min === 0)) expect(passes(make(min - 1, value)), `${min - 1} fails`).toBe(false);
    expect(passes(make(spec.max + 1, value)), `${spec.max + 1} fails`).toBe(false);
  });

  it('a time with and without milliseconds', () => {
    const { reply } = load('order.status').cases[0];
    for (const [t, fine] of [['2026-01-01T06:30:00Z', true], ['2026-01-01T06:30:00.000Z', true], ['2026-01-01T06:30:00.00Z', false]] as const)
      expect(check('order.status', change(reply, 'serverTime', t)).ok, t).toBe(fine);
  });
});

describe('a code of another action', () => {
  it.each(ACTIONS)('%s refuses it, also with a valid detail', (action) => {
    const errors = ACTIONS.flatMap((a) => load(a).cases.map((c: Json) => c.reply)).filter((r) => !r.ok && !contract.actions[action].codes.includes(r.error.code));
    if (action !== 'order.create') expect(errors.some((r) => r.error.detail)).toBe(true);
    for (const r of errors) expect(check(action, r), r.error.code).toEqual(BAD);
  });
});

describe('what is let through', () => {
  it.each(cases)('%s: unknown fields are ignored and do not come back', (_n, action, reply) => {
    if (reply.ok && Object.keys(reply.data).length === 0) return;
    const more = structuredClone(reply);
    for (const { value } of walk({ more })) if (value && typeof value === 'object' && !Array.isArray(value)) (value as Json).payeeName = 'Sample Payee';
    expect(check(action, more)).toEqual(reply);
  });

  it('a message with a script tag is the same plain text (R-34)', () => {
    const message = 'Sorry </script><script>alert(1)</script> & "more"';
    const reply = { ok: false, error: { code: 'SERVER', message, retryable: true } };
    for (const action of ACTIONS) expect(check(action, reply)).toEqual(reply);
  });

  it('every character of the cleaning rule goes, and no other', () => {
    const { reply, at } = load('order.status').cases.flatMap((c: Json) => walk(c.reply).filter((w: Json) => w.path === 'data.courier').map((w: Json) => ({ reply: c.reply, at: w.at })))[0];
    const remove = new RegExp(contract.clean.remove, 'u');
    const points = [...Array(0x10000).keys(), ...Array.from({ length: 0x300 }, (_, i) => 0xe0000 + i)].filter((p) => p < 0xd800 || p > 0xdfff);
    const wrong: string[] = [];
    let removed = 0;
    for (const p of points) {
      const v = `A${String.fromCodePoint(p)}B`;
      if (remove.test(v)) removed++;
      if (check('order.status', change(reply, at, v)).data?.courier !== clean(v, 'line')) wrong.push(p.toString(16));
    }
    expect(wrong).toEqual([]);
    expect(removed).toBeGreaterThan(400);
  }, 60_000);

  it('hidden characters in a line are cleaned as on the server', () => {
    const shipped = load('order.status').cases.find((c: Json) => c.reply.data?.trackingUrl).reply;
    const got = check('order.status', change(shipped, 'data.courier', ' Sample\tCour\u202Eier\u200B\n'));
    expect(got).toEqual(change(shipped, 'data.courier', 'Sample Courier'));
    for (const v of ['A\n\nB', 'A\r\nB', '\u200Bक\u094D\u200Dष', 'A\u00AD-\u{E0041}B'])
      expect(check('order.status', change(shipped, 'data.courier', v)).data.courier).toBe(clean(v, 'line'));
    for (const v of ['\u200B', '\u200D\u200C', ' ']) expect(check('order.status', change(shipped, 'data.courier', v))).toEqual(BAD);
  });
});
