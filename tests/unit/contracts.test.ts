// CTR-1: the API contract. The examples in tests/contracts/ are what the client and the Apps Script
// agree on; this file checks that the examples, the shared types and LLD-05 say the same.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import {
  ERROR_FIELDS, REPLY_FIELDS, isPersonal, replyProblems, requestProblems, tableProblems, valueProblem, walk,
} from '../contracts/guards.mjs';
import { OTHER_PHONE, PHONE, clean, contract, exampleFiles, load, realDay } from '../contracts/load.mjs';

type Spec = { rule: string; min?: number; max?: number; needed: string; orNull?: boolean };
type Specs = Record<string, Spec>;
type Json = any;

const ACTIONS = Object.keys(contract.actions);
const OTHER_FILES = ['contract', 'envelope', 'legacy', 'pricing-feed'];
const casesOf = (name: string): Json[] => load(name).cases;
const all = ACTIONS.flatMap((action) => casesOf(action).map((c) => ({ action, c })));
const lld = (file: string) => readFileSync(join(process.cwd(), 'docs/v2/architecture/lld', file), 'utf8');
const LLD_05 = lld('LLD-05-API-CLIENT.md');
const LLD_06 = lld('LLD-06-BACKEND.md');

const isSpam = (c: Json) => c.request.hp !== '';
const label = (x: { action: string; c: Json }) => `${x.action}: ${x.c.id}`;

/* ------------------------------------ files ------------------------------------ */

describe('example files', () => {
  it('there is one file per action, and nothing else', () => {
    expect(exampleFiles().sort()).toEqual([...ACTIONS, ...OTHER_FILES].sort());
    for (const a of ACTIONS) expect(load(a).action).toBe(a);
  });

  it('case names are unique in a file', () => {
    for (const f of [...ACTIONS, 'envelope', 'legacy']) {
      const ids = casesOf(f).map((c) => c.id);
      expect(new Set(ids).size, f).toBe(ids.length);
    }
  });

  it.each(ACTIONS)('%s has a good reply, a hidden-field reply and each of its error codes', (a) => {
    const cases = casesOf(a);
    expect(cases.some((c) => c.reply.ok && !isSpam(c))).toBe(true);
    expect(cases.some(isSpam)).toBe(true);
    const seen = new Set(cases.filter((c) => !c.reply.ok).map((c) => c.reply.error.code));
    expect([...seen].sort()).toEqual([...contract.actions[a].codes].sort());
  });
});

/* ----------------------------------- requests ----------------------------------- */

describe('requests', () => {
  it.each(all.filter((x) => !x.c.breaksLimit && !isSpam(x.c)).map((x) => [label(x), x.c] as const))('%s keeps every limit', (_n, c) => {
    const problems = requestProblems(c.request).filter((p) => !(c.extraFields ?? []).some((f: string) => p === `${f}: not in the table`));
    expect(problems).toEqual([]);
  });

  it.each(all.filter((x) => x.c.breaksLimit).map((x) => [label(x), x.c] as const))('%s breaks a limit, where the reply says', (_n, c) => {
    const problems = requestProblems(c.request);
    expect(problems.length).toBeGreaterThan(0);
    const field = c.reply.error?.field;
    if (field) expect(problems.every((p) => p.startsWith(`${field}: `)), problems.join()).toBe(true);
  });

  it('a hidden-field example breaks nothing but the hidden field', () => {
    for (const x of all.filter((y) => isSpam(y.c))) expect(requestProblems(x.c.request), label(x)).toEqual(['hp: length 1 is not 0 to 0']);
  });

  it('a key and a build ID follow their rules, and only keyed actions need a key', () => {
    const order = casesOf('order.create')[0].request;
    const status = casesOf('order.status')[0].request;
    for (const key of ['short', 'x'.repeat(23), 'has a space in it 12345', 7]) expect(requestProblems({ ...order, key }), String(key)).toHaveLength(1);
    expect(requestProblems({ ...order, key: undefined })).toEqual(['key: not text']);
    expect(requestProblems({ ...status, buildId: 'x'.repeat(41) })).toEqual(['buildId: length 41 is not 1 to 40']);
    expect(requestProblems(status)).toEqual([]);
  });

  it('the longest order fits the body limit', () => {
    const longest = (specs: Specs, list: string, i: number) => ({
      slug: 'a'.repeat(specs[`${list}[].slug`].max!),
      qty: 1000,
      personalisation: Object.fromEntries([0, 1, 2, 3, 4].map((n) => [`field-${i}-${n}`.padEnd(40, 'x'), '\u0905'.repeat(60)])),
    });
    const specs: Specs = contract.actions['order.create'].fields;
    const c = structuredClone(casesOf('order.create')[0]);
    c.request.payload.items = Array.from({ length: specs.items.max! }, (_, i) => longest(specs, 'items', i));
    c.request.payload.note = c.request.payload.giftMessage = '\u0905'.repeat(500);
    c.request.payload.customer.address = '\u0905'.repeat(300);
    expect(requestProblems(c.request)).toEqual([]);
  });

  it('a personalisation name is slug-like and at most 40 characters', () => {
    for (const [action, list] of [['order.create', 'items'], ['request.create', 'cart']]) {
      const specs: Specs = contract.actions[action].fields;
      const line = (name: string) => ({ [list]: [{ slug: 'sample', qty: 1, personalisation: { [name]: 'AB' } }] });
      const names = (name: string) => tableProblems(line(name), specs).filter((p) => p.startsWith(`${list}[0]`));
      for (const good of ['initials', 'thread-colour', 'a'.repeat(40)]) expect(names(good), good).toEqual([]);
      for (const bad of ['a'.repeat(41), '=1', 'Two Words', 'x'.repeat(50_000), ''])
        expect(names(bad).every((p) => p.startsWith(`${list}[0].personalisation: `)) && names(bad).length, bad.slice(0, 50)).toBeTruthy();
    }
  });

  it('the largest photo fits the body limit', () => {
    const c = structuredClone(casesOf('request.uploadPhoto')[0]);
    c.request.payload.base64 = 'A'.repeat(contract.actions['request.uploadPhoto'].fields.base64.max);
    expect(requestProblems(c.request)).toEqual([]);
  });
});

describe('text cleaning', () => {
  const name: Spec = contract.actions['order.create'].fields['customer.name'];
  it('keeps Marathi names with their joiners, and drops hidden characters', () => {
    const marathi = '\u0936\u094D\u200D\u0930\u0940\u0930\u093E\u092E';
    expect(clean(marathi, 'name')).toBe(marathi);
    expect(valueProblem(marathi, name)).toBeNull();
    expect(clean('A\u200BB\u202EC\u{E0041}D\u0007', 'line')).toBe('ABCD');
  });
  it('text that only looks empty is empty', () => {
    for (const c of ['\u3164', '\u061C', '\u115F', '\u2800', '\u200D', '\u{E0100}', '\u{E01EF}', '\u0301', ' ']) {
      const code = c.codePointAt(0)!.toString(16);
      expect(clean(c.repeat(12), 'text'), code).toBe('');
      expect(valueProblem(c.repeat(12), { rule: 'text', min: 1, max: 500, needed: 'yes' }), code).not.toBeNull();
    }
    expect(clean('\u2764\uFE0F', 'text')).toBe('\u2764\uFE0F');
    expect(clean('A\u3164B\u{E0101}', 'line')).toBe('AB');
  });
  it('a day must exist', () => {
    for (const d of ['2026-02-28', '2028-02-29', '2026-12-31', '2026-01-01T06:30:00.000Z']) expect(realDay(d), d).toBe(true);
    for (const d of ['2026-02-30', '2026-02-29', '2026-13-01', '2026-00-10', '2026-01-01T25:00:00Z']) expect(realDay(d), d).toBe(false);
  });
  it('a line has no line break, a text keeps it', () => {
    expect(clean(' one\r\ntwo ', 'line')).toBe('one two');
    expect(clean(' one\r\ntwo ', 'text')).toBe('one\ntwo');
  });
  it('the start-character rule catches every formula start', () => {
    const start = new RegExp(contract.formulaStart);
    for (const s of ['=1+1', '+1', '-1', '@SUM(1)', '\t=1', '\r=1', '\n=1']) expect(start.test(s), JSON.stringify(s)).toBe(true);
    expect(start.test('Sample')).toBe(false);
  });
  it('only free text, tokens and keys can begin like a formula', () => {
    const start = new RegExp(contract.formulaStart);
    const can = Object.entries<string>(contract.rules)
      .filter(([, p]) => ['=', '+', '-', '@'].some((ch) => ['', 'A', 'a', '1'].some((x) => [0, 1, 9, 21].some((n) => new RegExp(p, 'u').test(ch + x.repeat(n))))))
      .map(([k]) => k);
    expect(can.sort()).toEqual(['base64', 'buildToken', 'line', 'text', 'token']);
    expect(start.test('-')).toBe(true);
  });
});

/* ------------------------------------ replies ----------------------------------- */

describe('replies', () => {
  it.each(all.filter((x) => !isSpam(x.c)).map((x) => [label(x), x] as const))('%s: only listed fields, nothing personal', (_n, x) => {
    expect(replyProblems(x.action, x.c.reply)).toEqual([]);
  });

  it('the hidden-field reply is the same for every action and is not a usable reply', () => {
    for (const { action, c } of all.filter((x) => isSpam(x.c))) {
      expect(c.reply).toEqual({ ok: true, data: {}, serverTime: c.reply.serverTime });
      expect(replyProblems(action, c.reply).length, action).toBeGreaterThan(0);
    }
  });

  it('no reply repeats what the customer typed', () => {
    for (const { action, c } of all) {
      const typed = walk(c.request.payload)
        .filter((v) => typeof v.value === 'string' && ['name', 'line', 'text', 'phone', 'pincode', 'email'].includes(contract.actions[action].fields[v.path]?.rule))
        .map((v) => v.value)
        .filter((v) => v.length > 2);
      const reply = JSON.stringify(c.reply);
      for (const v of typed) expect(reply.includes(v), `${action}: ${c.id}: ${v}`).toBe(false);
    }
  });

  it('the fixed lists cover every action and code', () => {
    expect(Object.keys(REPLY_FIELDS)).toEqual(ACTIONS);
    expect(Object.keys(ERROR_FIELDS)).toEqual(Object.keys(contract.errorFields));
  });

  it('the list of reply fields holds nothing personal', () => {
    for (const a of ACTIONS)
      for (const path of Object.keys(contract.actions[a].reply))
        expect(isPersonal(a, path), `${a} ${path}`).toBe(false);
  });

  // The guard itself: each of these must turn it red.
  it.each([
    ['order.status', { name: 'Sample Customer' }],
    ['order.status', { phone: PHONE }],
    ['order.create', { address: '1 Sample Street' }],
    ['order.payInfo', { payeeName: 'Sample Payee' }],
    ['order.claimPaid', { customer: { city: 'Sample City' } }],
    ['order.status', { courier: `Sample ${PHONE}` }],
    ['order.status', { trackingNumber: PHONE }],
    ['order.status', { trackingNumber: `91-${PHONE}` }],
    ['order.status', { trackingNumber: `RAVI-${PHONE}` }],
    ['order.status', { trackingNumber: `${PHONE}${PHONE}` }],
    ['order.status', { trackingNumber: 'SAMPLE000000IN', trackingUrl: `https://courier.example/${PHONE}` }],
    ['order.status', { somethingNew: 1 }],
  ])('the guard refuses %s with %o added', (action, extra) => {
    const good = casesOf(action).find((c) => c.reply.ok && !isSpam(c))!;
    expect(replyProblems(action, good.reply)).toEqual([]);
    expect(replyProblems(action, { ...good.reply, data: { ...good.reply.data, ...extra } }).length).toBeGreaterThan(0);
  });

  it('a long tracking number is not taken for a phone, nor is its link', () => {
    const good = casesOf('order.status')[0].reply;
    for (const trackingNumber of ['1490812345678', `SRTP${PHONE}`]) {
      const data = { ...good.data, status: 'Shipped', trackingNumber, trackingUrl: `https://courier.example/${trackingNumber}` };
      expect(replyProblems('order.status', { ...good, data }), trackingNumber).toEqual([]);
    }
  });

  it('listing a personal field in contract.json does not get it past the guard', () => {
    const specs = structuredClone(contract);
    specs.actions['order.status'].reply.phone = specs.actions['order.status'].fields.phone;
    const good = casesOf('order.status')[0].reply;
    expect(replyProblems('order.status', { ...good, data: { ...good.data, phone: PHONE } }, specs)).not.toEqual([]);
  });

  it.each(['recipient', 'buyer', 'somethingNobodyThoughtOf'])('a new field "%s" in both the example and contract.json is refused', (field) => {
    const specs = structuredClone(contract);
    specs.actions['order.status'].reply[field] = { rule: 'line', min: 1, max: 60, needed: 'yes' };
    const good = casesOf('order.status')[0].reply;
    const reply = { ...good, data: { ...good.data, [field]: 'Sample Customer' } };
    expect(replyProblems('order.status', reply, specs)).toContain(`order.status ${field}: not in the fixed list in guards.mjs`);
  });

  it('retryable must be true or false, and fit its code', () => {
    const refused = casesOf('order.create').find((c) => c.reply.error?.code === 'UNAVAILABLE')!.reply;
    const failed = casesOf('order.create').find((c) => c.reply.error?.code === 'SERVER')!.reply;
    const limited = casesOf('order.create').find((c) => c.reply.error?.code === 'RATE_LIMITED')!.reply;
    const problems = (reply: Json, retryable: Json) => replyProblems('order.create', { ok: false, error: { ...reply.error, retryable } });
    for (const reply of [refused, failed, limited])
      for (const bad of [undefined, null, 'true', 'false', 0, 1]) expect(problems(reply, bad), `${reply.error.code} ${bad}`).toEqual(['retryable: not true or false']);
    const { retryable, ...without } = failed.error;
    expect(typeof retryable).toBe('boolean');
    expect(replyProblems('order.create', { ok: false, error: without })).toEqual(['retryable: not true or false']);
    expect([problems(failed, true), problems(failed, false), problems(limited, true), problems(refused, false)]).toEqual([[], [], [], []]);
    expect(problems(refused, true)).toEqual(['retryable: wrong for UNAVAILABLE']);
    expect(problems(limited, false)).toEqual(['retryable: wrong for RATE_LIMITED']);
  });

  it('a new field in an error is refused too', () => {
    const specs = structuredClone(contract);
    specs.errorFields.UNAVAILABLE['detail.buyer'] = { rule: 'line', min: 1, max: 60, needed: 'yes' };
    const reply = structuredClone(casesOf('order.create').find((c) => c.reply.error?.code === 'UNAVAILABLE')!.reply);
    reply.error.detail.buyer = 'Sample Customer';
    expect(replyProblems('order.create', reply, specs)).toContain('UNAVAILABLE detail.buyer: not in the fixed list in guards.mjs');
  });
});

/* ------------------------------------ threats ----------------------------------- */

describe('threats', () => {
  const errorOf = (a: string, id: string) => casesOf(a).find((c) => c.id === id)!.reply;

  it('lookups give one and the same refusal, whatever was wrong (R-06, R-22, R-23, R-30, R-47)', () => {
    for (const a of ['order.claimPaid', 'order.status', 'order.payInfo', 'review.create', 'site.export']) {
      const refusals = casesOf(a).filter((c) => c.reply.error?.code === 'NOT_FOUND');
      expect(refusals.length, a).toBeGreaterThan(1);
      expect(new Set(refusals.map((c) => JSON.stringify(c.reply))).size, a).toBe(1);
      expect(contract.actions[a].codes, a).not.toContain('INVALID_FIELD');
    }
  });

  it('a claim and a pay link need a token of 128 bits (R-06, R-23)', () => {
    expect(contract.actions['order.claimPaid'].fields.claimToken).toEqual({ rule: 'token', min: 22, max: 22, needed: 'yes' });
    expect(contract.actions['order.payInfo'].fields.payToken).toEqual({ rule: 'token', min: 22, max: 22, needed: 'yes' });
    expect(22 * 6).toBeGreaterThanOrEqual(128);
  });

  it('a reused key with another message gives nothing of the first one (R-10)', () => {
    for (const a of ['order.create', 'request.create']) {
      const [first] = casesOf(a);
      const other = casesOf(a).find((c) => c.reply.error?.field === 'key')!;
      expect(other.request.key).toBe(first.request.key);
      expect(other.request.payload).not.toEqual(first.request.payload);
      for (const v of walk(first.reply.data).map((x) => x.value).filter((x) => typeof x === 'string')) expect(JSON.stringify(other.reply)).not.toContain(v);
      const again = casesOf(a).find((c) => c.id === 'same key, same message again')!;
      expect(again.request).toEqual(first.request);
      expect(again.reply).toEqual(first.reply);
    }
    expect(errorOf('review.create', 'same key, other text').error.code).toBe('NOT_FOUND');
  });

  it('capacity is a number only at 10 or fewer, and no revenue target exists (R-21)', () => {
    const spec: Spec = contract.actions['campaign.remaining'].reply.unitsRemaining;
    expect(valueProblem(11, spec)).not.toBeNull();
    expect(valueProblem('plenty', spec)).toBeNull();
    const types = readFileSync(join(process.cwd(), 'src/lib/types.ts'), 'utf8');
    expect(types).not.toMatch(/revenueTarget/);
  });

  it('events have no free text, and a phone in one breaks the table (R-27)', () => {
    const rules = Object.values<Spec>(contract.actions['event.log'].fields).map((s) => s.rule);
    expect(rules).not.toContain('line');
    expect(rules).not.toContain('text');
    const c = casesOf('event.log').find((x) => x.breaksLimit)!;
    expect(JSON.stringify(c.request)).toContain(PHONE);
    expect(JSON.stringify(c.reply)).not.toContain(PHONE);
  });

  it('a refused message gets one fixed reply that repeats nothing (R-27, R-41)', () => {
    const replies = casesOf('envelope').map((c) => JSON.stringify(c.reply));
    expect(new Set(replies).size).toBe(1);
    for (const s of ['Sample', PHONE, 'publish', 'constructor']) expect(replies[0]).not.toContain(s);
  });

  it('the size cap has two steps: before parsing, then for the action (R-17)', () => {
    const { beforeParsing, other } = contract.maxBody;
    expect(beforeParsing).toBe(Math.max(...Object.values<number>(contract.maxBody)));
    const body = (id: string): string => casesOf('envelope').find((c) => c.id === id)!.body;
    expect(body('body too long to parse').length).toBeGreaterThan(beforeParsing);
    const long = body('body too long for its action');
    expect(long.length).toBeGreaterThan(other);
    expect(long.length).toBeLessThan(beforeParsing);
    expect(JSON.parse(long).action).toBe('order.status');
  });

  it('a claim on a closed order keeps its status, so the page can send the customer to WhatsApp (R-06)', () => {
    for (const status of ['Expired', 'Cancelled'])
      expect(casesOf('order.claimPaid').some((c) => c.reply.data?.status === status), status).toBe(true);
  });

  it('a repeated order is answered with its status, also when it is closed or ordering is off (R-16)', () => {
    const [first] = casesOf('order.create');
    const repeats = casesOf('order.create').filter((c) => c.request.key === first.request.key && c.reply.ok);
    expect(repeats.map((c) => c.reply.data.status)).toEqual(['Placed', 'Placed', 'Paid', 'Expired', 'Placed']);
    for (const c of repeats) expect(c.request, c.id).toEqual(first.request);
  });

  it('the pay screen closes before the server can expire the order', () => {
    expect(contract.numbers.payScreenHours).toBeLessThanOrEqual(contract.numbers.expireOrderHours);
    expect(contract.numbers.quoteDays * 24).toBeGreaterThan(contract.numbers.expireOrderHours);
  });

  it('wrong tokens never lock out the right one (R-15)', () => {
    for (const [a, field] of [['order.claimPaid', 'claimToken'], ['order.payInfo', 'payToken'], ['site.export', 'buildToken']]) {
      const good = casesOf(a)[0].request.payload[field];
      for (const c of casesOf(a).filter((x) => x.reply.error?.code === 'RATE_LIMITED')) expect(c.request.payload[field], a).not.toBe(good);
      if (a !== 'site.export') expect(casesOf(a).find((c) => c.id === 'right token after too many wrong ones')!.reply.ok, a).toBe(true);
    }
  });

  it('a blocked lookup looks the same for a reference that exists and one that does not (R-22)', () => {
    for (const a of ['order.status', 'review.create']) {
      const blocked = casesOf(a).filter((c) => c.reply.error?.code === 'RATE_LIMITED');
      expect(new Set(blocked.map((c) => c.request.payload.ref)).size, a).toBeGreaterThan(1);
      expect(new Set(blocked.map((c) => JSON.stringify(c.reply))).size, a).toBe(1);
    }
  });

  it('a v1 message is never answered ok (R-59)', () => {
    for (const c of casesOf('legacy')) {
      expect(c.request.v, c.id).toBeUndefined();
      expect(ACTIONS, c.id).not.toContain(c.request.action);
      expect(c.reply).toEqual(casesOf('envelope')[0].reply);
    }
  });

  it('one code has one message inside an action', () => {
    for (const a of ACTIONS) {
      const seen = new Map<string, string>();
      for (const { reply } of casesOf(a)) {
        if (reply.ok) continue;
        const { code, retryable, field, message } = reply.error;
        const k = `${code} ${retryable} ${field === 'key'}`;
        expect(seen.get(k) ?? message, `${a} ${k}`).toBe(message);
        seen.set(k, message);
      }
    }
  });

  it('the two phones differ, and neither is written in an example file', () => {
    expect(PHONE).not.toBe(OTHER_PHONE);
    for (const p of [PHONE, OTHER_PHONE]) expect(valueProblem(p, contract.actions['order.status'].fields.phone)).toBeNull();
    for (const f of exampleFiles()) expect(readFileSync(new URL(`../contracts/${f}.json`, import.meta.url), 'utf8'), f).not.toMatch(/[6-9]\d{9}/);
  });
});

/* --------------------------------- pricing engine -------------------------------- */

const engineFile = join(process.cwd(), 'src/lib/pricing.ts');
const engineText = existsSync(engineFile) ? readFileSync(engineFile, 'utf8') : '';
const hasEngine = /export function computeTotals\b/.test(engineText);

describe('prices', () => {
  const { feed } = load('pricing-feed');

  it('the feed keeps the old fields and adds the new ones', () => {
    expect(Object.keys(feed)).toEqual(['products', 'coupons', 'shipping', 'settings', 'buildId']);
    for (const p of feed.products)
      expect(Object.keys(p)).toEqual(['slug', 'name', 'price', 'discountPercent', 'status', 'shippingClass', 'includes', 'personalisation', 'pieces', 'tags']);
  });

  it('every total adds up', () => {
    for (const c of casesOf('order.create')) {
      for (const t of [c.request.payload.clientTotals, c.reply.error?.detail?.totals].filter(Boolean))
        expect(t.itemsSubtotal - t.discount + t.delivery + t.wrapFee, c.id).toBe(t.total);
      if (c.reply.ok && !isSpam(c)) expect(c.reply.data.total, c.id).toBe(c.request.payload.clientTotals.total);
    }
  });

  it('one part of the total that differs is enough for PRICE_CHANGED', () => {
    const c = casesOf('order.create').find((x) => x.id === 'same total, other parts')!;
    expect(c.reply.error.code).toBe('PRICE_CHANGED');
    expect(c.reply.error.detail.totals.total).toBe(c.request.payload.clientTotals.total);
    expect(c.reply.error.detail.totals).not.toEqual(c.request.payload.clientTotals);
  });

  it('the lines of PRICE_CHANGED are in the order of the cart, each with its index', () => {
    const changed = casesOf('order.create').filter((c) => c.reply.error?.code === 'PRICE_CHANGED');
    for (const c of changed)
      expect(c.reply.error.detail.lines.map((l: Json) => [l.index, l.slug]), c.id).toEqual(c.request.payload.items.map((x: Json, i: number) => [i, x.slug]));
    expect(changed.some((c) => c.reply.error.detail.lines.length > new Set(c.reply.error.detail.lines.map((l: Json) => l.slug)).size)).toBe(true);
  });

  // These two start to run by themselves once F-5 is merged.
  it.runIf(hasEngine)('every reason the engine can refuse with has a reply code', () => {
    const union = engineText.match(/export type ProblemReason =([^;]+);/)![1];
    const reasons = [...union.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(Object.keys(contract.engineReasons).sort()).toEqual(reasons.sort());
    for (const code of Object.values(contract.engineReasons)) expect(contract.actions['order.create'].codes).toContain(code);
  });

  it.runIf(hasEngine)('the examples have the totals the engine gives', async () => {
    const { computeTotals } = (await import(/* @vite-ignore */ engineFile)) as Json;
    for (const c of casesOf('order.create')) {
      const p = c.request.payload;
      const r = computeTotals({ lines: p.items, products: feed.products, settings: feed.settings, code: p.offerCode, giftWrap: p.giftWrap, now: '2026-01-01T12:00:00+05:30' });
      const { ok, error } = c.reply;
      if (ok && !isSpam(c)) expect(r.total, c.id).toBe(c.reply.data.total);
      if (error?.code === 'PRICE_CHANGED') {
        expect({ itemsSubtotal: r.itemsSubtotal, discount: r.discount, delivery: r.delivery, wrapFee: r.wrapFee, total: r.total }, c.id).toEqual(error.detail.totals);
        expect(r.codeResult?.status ?? null, c.id).toBe(error.detail.codeStatus);
        expect(r.offer?.label ?? null, c.id).toBe(error.detail.offerLabel);
        expect(r.lines.map((l: Json, index: number) => ({ index, slug: l.slug, unitPrice: l.unitPrice, lineTotal: l.lineTotal })), c.id).toEqual(error.detail.lines);
      }
      if (error?.code === 'QUOTE_REQUIRED') expect(r.quoteReason, c.id).toBe(error.detail.reason);
      if (!r.ok) for (const { reason } of r.problems) expect(contract.engineReasons[reason], c.id).toBe(error.code);
    }
  });
});

/* ------------------------------- same as the document ------------------------------ */

describe('LLD-05 and LLD-06 say the same', () => {
  /** Rows of the table that starts with this header, as lists of cells. */
  const rowsIn = (text: string, ...head: string[]) => {
    const lines = text.split(/\r?\n/);
    const cells = (l: string) => l.split(/(?<!\\)\|/).slice(1, -1).map((x) => x.trim().replace(/^`|`$/g, '').replace(/\\\|/g, '|'));
    const start = lines.findIndex((l) => l.startsWith('|') && cells(l).slice(0, head.length).join() === head.join());
    expect(start, `table ${head.join()}`).toBeGreaterThan(-1);
    const rows: string[][] = [];
    for (let i = start + 2; lines[i]?.startsWith('|'); i++) rows.push(cells(lines[i]));
    return rows;
  };
  const tableRows = (...head: string[]) => rowsIn(LLD_05, ...head);

  it('limits table, with the three envelope fields first', () => {
    const cells = (a: string, p: string, s: Spec) => [a, p, s.needed, s.rule, String(s.min ?? '-'), String(s.max ?? '-')];
    const envelope = Object.entries<Json>(contract.envelope).map(([p, s]) => cells(s.actions, p, s));
    const want = ACTIONS.flatMap((a) => Object.entries<Spec>(contract.actions[a].fields).map(([p, s]) => cells(a, p, s)));
    expect(tableRows('Action', 'Field', 'Needed')).toEqual([...envelope, ...want]);
  });

  it('LLD-06: counters and daily caps', () => {
    const want = Object.entries<Json>(contract.limits).map(([n, l]) => [n, String(l.count), l.window, l.past]);
    expect(rowsIn(LLD_06, 'Counter', 'Count', 'Window', 'Past it').map((r) => r.slice(0, 4))).toEqual(want);
  });

  it('LLD-06: hours, days and other numbers', () => {
    expect(rowsIn(LLD_06, 'Number', 'Value').map((r) => r.slice(0, 2))).toEqual(Object.entries(contract.numbers).map(([n, v]) => [n, String(v)]));
  });

  it('rules table', () => {
    expect(tableRows('Rule', 'Pattern')).toEqual(Object.entries(contract.rules));
  });

  it('codes per action', () => {
    const rows = tableRows('Action', 'Error codes');
    expect(rows.map(([a, codes]) => [a, codes.replace(/`/g, '').split(', ')])).toEqual(ACTIONS.map((a) => [a, contract.actions[a].codes]));
  });

  it('every code has one line on what it means', () => {
    const codes = new Set(ACTIONS.flatMap((a) => contract.actions[a].codes));
    expect(tableRows('Code', 'Meaning').map((r) => r[0]).sort()).toEqual([...codes].sort());
  });

  it('engine reasons', () => {
    expect(Object.fromEntries(tableRows('Engine reason', 'Reply code').map((r) => [r[0], r[1]]))).toEqual(contract.engineReasons);
  });
});

/* -------------------------------- same as the types ------------------------------- */

describe('src/lib/types.ts says the same', () => {
  /** Compiles a snippet that imports the types; returns the error messages. */
  function compile(source: string): string[] {
    const file = join(process.cwd(), 'src/lib/ctr1-snippet.ts').replace(/\\/g, '/');
    const options: ts.CompilerOptions = {
      strict: true, noEmit: true, types: [], target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
    };
    const host = ts.createCompilerHost(options);
    const isIt = (f: string) => f.replace(/\\/g, '/') === file;
    const { fileExists, readFile } = host;
    host.fileExists = (f) => isIt(f) || fileExists.call(host, f);
    host.readFile = (f) => (isIt(f) ? source : readFile.call(host, f));
    return ts.getPreEmitDiagnostics(ts.createProgram([file], options, host)).map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '));
  }
  const head = `import type { ApiRequest, ApiResponse, ApiAction, KeyedAction, PricingFeed, ApiActions } from './types';\n`;

  it('every example fits its type', { timeout: 60_000 }, () => {
    const lines = all.flatMap(({ action, c }, i) => [
      ...(c.typed === false ? [] : [`export const q${i}: ApiRequest<'${action}'> = ${JSON.stringify(c.request)};`]),
      ...(isSpam(c) ? [] : [`export const r${i}: ApiResponse<'${action}'> = ${JSON.stringify(c.reply)};`]),
    ]);
    lines.push(`export const feed: PricingFeed = ${JSON.stringify(load('pricing-feed').feed)};`);
    expect(compile(head + lines.join('\n'))).toEqual([]);
  });

  it('the types list the same actions, keys and codes', { timeout: 60_000 }, () => {
    const union = (xs: string[]) => xs.map((x) => `'${x}'`).join(' | ');
    const keyed = ACTIONS.filter((a) => contract.actions[a].key);
    const same = `type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;\n`;
    const checks = [
      `export const a: Same<ApiAction, ${union(ACTIONS)}> = true;`,
      `export const k: Same<KeyedAction, ${union(keyed)}> = true;`,
      ...ACTIONS.map((a, i) => `export const c${i}: Same<ApiActions['${a}']['errors'], ${union(contract.actions[a].codes)}> = true;`),
    ];
    expect(compile(head + same + checks.join('\n'))).toEqual([]);
  });

  it('a type error in an example is noticed', { timeout: 60_000 }, () => {
    expect(compile(`${head}export const x: ApiResponse<'order.payInfo'> = { ok: true, data: { amount: 1, payeeName: 'x' }, serverTime: '' };`)).not.toEqual([]);
  });

  it('types.ts stays plain: no import, no runtime code', () => {
    const src = ts.createSourceFile('types.ts', readFileSync(join(process.cwd(), 'src/lib/types.ts'), 'utf8'), ts.ScriptTarget.ES2022);
    for (const s of src.statements) expect(ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s), s.getText(src).slice(0, 60)).toBe(true);
  });
});
