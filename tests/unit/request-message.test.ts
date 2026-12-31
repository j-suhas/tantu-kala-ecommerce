// L4-1: the checks of the form and the message it sends, compared with contract.json.
import { beforeEach, describe, expect, it } from 'vitest';
import { EMAIL, PHONE, clean, contract } from '../contracts/load.mjs';
import { requestProblems, valueProblem } from '../contracts/guards.mjs';
import { FIELDS, LIMITS, buildRequest, check, formMessage, keep, kept, pathOf, photoMessage, todayInIndia, whyNot, type Form } from '../../src/components/request/request';

type Json = any;
const specs = contract.actions['request.create'].fields;
const AT = EMAIL.slice(EMAIL.indexOf('@'));
const TODAY = '2026-12-24';
const KEY = 'FAKE-request-key-00001';
const full: Form = {
  description: 'Sample description of a piece.', quantity: '2', occasion: 'Sample occasion', neededBy: '2027-02-01',
  budget: 'Sample budget', name: 'Sample Customer', phone: `+91 ${PHONE}`, email: ` ${EMAIL} `,
};
const envelope = (payload: Json) => ({ v: 1, action: 'request.create', key: KEY, buildId: 'dev', hp: '', payload });

describe('check', () => {
  it('has the limits of the contract', () => {
    for (const f of ['description', 'quantity', 'occasion', 'budget', 'email'] as const)
      expect([f, ...LIMITS[f]]).toEqual([f, specs[pathOf(f)].min, specs[pathOf(f)].max]);
  });

  const VALUES: Record<string, string[]> = {
    description: ['x', 'x'.repeat(1000), 'x'.repeat(1001), 'two\nlines', 'a\r\nb', '\u200b', ' ', '=1+1', 'e\u0301', '\u0928\u092e\u0938\u094d\u0924\u0947', ' '.repeat(5) + 'x'.repeat(1000)],
    quantity: ['1', '10000', '10001', '0', '-1', '1.5', '2 pieces', '1e3', '\u0968', ' 7 ', '007'],
    occasion: ['x', 'x'.repeat(60), 'x'.repeat(61), 'a\nb', '\u202ex'],
    budget: ['x'.repeat(60), 'x'.repeat(61), '\u20b9500 to \u20b9800'],
    neededBy: [TODAY, '2027-02-28', '2027-02-30', '2027-13-01', '0027-01-01', '12027-01-01', 'tomorrow'],
    email: [EMAIL, `a${EMAIL}`, 'x', 'a@b', `a b${AT}`, `${'x'.repeat(243)}${AT}`, `${'x'.repeat(242)}${AT}`, `${EMAIL}, ${EMAIL}`],
    name: ['Sample Customer', 'X', 'x'.repeat(51), 'A1'],
    phone: [PHONE, '12345', `0${PHONE}`],
  };
  for (const field of FIELDS)
    it(`${field}: lets through only what the server takes`, () => {
      let good = 0;
      let bad = 0;
      for (const v of VALUES[field]) {
        const r = check(field, v, TODAY);
        if (!r.ok) {
          bad++;
          expect(r.message).toMatch(/\.$/);
          continue;
        }
        if (r.value === undefined) continue;
        good++;
        const value = field === 'quantity' ? Number(r.value) : r.value;
        expect([v, valueProblem(value, specs[pathOf(field)])]).toEqual([v, null]);
      }
      expect(good).toBeGreaterThan(0);
      expect(bad).toBeGreaterThan(0);
    });

  it('cleans text as the contract does', () => {
    for (const v of ['  a\tb\r\nc\u200b ', '\ufeffx\ny', 'a\u0000b'])
      expect(check('description', v, TODAY)).toEqual({ ok: true, value: clean(v, 'text') });
    for (const v of [' a\nb\u200b', 'x\ty'])
      expect(check('budget', v, TODAY)).toEqual({ ok: true, value: clean(v, 'line') });
  });
  it('reads Hindi digits in "How many"', () => {
    expect(check('quantity', '\u0967\u0968', TODAY)).toEqual({ ok: true, value: '12' });
    expect(check('quantity', '\u0966', TODAY).ok).toBe(false);
  });
  it('asks for a description, a name and a phone, and for nothing else', () => {
    for (const f of FIELDS) expect([f, check(f, '', TODAY).ok]).toEqual([f, !['description', 'name', 'phone'].includes(f)]);
  });
  it('refuses a day that is over in India, and takes today', () => {
    expect(check('neededBy', '2026-12-23', TODAY).ok).toBe(false);
    expect(check('neededBy', TODAY, TODAY)).toEqual({ ok: true, value: TODAY });
    expect(todayInIndia(Date.parse('2026-12-23T18:29:59Z'))).toBe('2026-12-23');
    expect(todayInIndia(Date.parse('2026-12-23T18:30:00Z'))).toBe('2026-12-24');
  });
});

describe('buildRequest', () => {
  it('sends every field the contract has for it, and only those', () => {
    const r = buildRequest(full, 2, TODAY);
    expect(r).toEqual({ ok: true, payload: {
      type: 'custom', description: full.description, quantity: 2, occasion: full.occasion, neededBy: full.neededBy, budget: full.budget,
      contact: { name: full.name, phone: PHONE, email: EMAIL }, photoCount: 2,
    } });
    expect(requestProblems(envelope((r as Json).payload))).toEqual([]);
  });
  it('leaves out what was left empty', () => {
    const r = buildRequest({ description: 'x', name: 'Sample Customer', phone: PHONE, budget: '  ', quantity: '' }, 0, TODAY);
    expect(r).toEqual({ ok: true, payload: { type: 'custom', description: 'x', contact: { name: 'Sample Customer', phone: PHONE }, photoCount: 0 } });
    expect(requestProblems(envelope((r as Json).payload))).toEqual([]);
  });
  it('names every wrong field by its path in the contract', () => {
    const r = buildRequest({ quantity: '0', phone: '12' }, 0, TODAY);
    expect(r.ok).toBe(false);
    expect(Object.keys((r as Json).errors)).toEqual(['description', 'quantity', 'contact.name', 'contact.phone']);
  });
  it('the same form gives the same message, letter for letter', () => {
    expect(JSON.stringify(buildRequest({ ...full }, 2, TODAY))).toBe(JSON.stringify(buildRequest(full, 2, TODAY)));
  });
});

describe('why nothing is saved yet', () => {
  const why = (code: string, retryable: boolean, sent = true, field?: string) => whyNot({ code, retryable, field } as Json, sent);
  it('does not know after a fault or without an answer', () => {
    for (const code of ['SERVER', 'OFFLINE', 'TIMEOUT', 'BAD_REPLY']) expect(why(code, true)).toBe('unknown');
  });
  it('is refused when nothing can have been sent, or when a repeat cannot help', () => {
    expect(why('OFFLINE', true, false)).toBe('refused');
    expect(why('HONEYPOT', false)).toBe('refused');
    expect(why('INVALID_FIELD', false, true, 'photoCount')).toBe('refused');
  });
  it('knows a full day and a key with another message', () => {
    expect(why('RATE_LIMITED', true)).toBe('limit');
    expect(why('INVALID_FIELD', false, true, 'key')).toBe('known');
  });
});

describe('what WhatsApp gets', () => {
  it('holds what was typed, but no phone, email or key', () => {
    const text = formMessage(full, 2);
    for (const s of [full.description, 'Pieces: 2', full.occasion, full.budget, full.neededBy, full.name, 'photos here']) expect(text).toContain(s);
    for (const s of [PHONE, EMAIL, 'did not get a confirmation', 'Reference']) expect(text).not.toContain(s);
  });
  it('names the number of pieces as it was typed', () => {
    for (const quantity of ['about 10', '1e5', '-5', '12']) expect(formMessage({ quantity }, 0)).toContain(`\n\nPieces: ${quantity}`);
    expect(formMessage({ quantity: ' \n' }, 0)).not.toContain('Pieces');
  });
  it('works with an empty form', () => {
    expect(formMessage({}, 0)).toBe('Hello, I would like to ask for a custom piece.');
  });
  it('for a photo only names the request', () => {
    expect(photoMessage('RQ-000000-FAKA', 1)).toContain('1 photo ');
    expect(photoMessage('RQ-000000-FAKA', 3)).toContain('3 photos ');
  });
});

describe('what this tab keeps', () => {
  const NOW = Date.now();
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    (globalThis as Json).sessionStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
  });
  const payload = (buildRequest(full, 2, TODAY) as Json).payload;

  it('gives back a message and a saved request', () => {
    const message = { key: KEY, payload, why: 'unknown' as const, at: NOW };
    keep({ message });
    expect(kept()).toEqual({ message });
    const saved = { requestId: 'RQ-000000-FAKA', photos: 3, received: 1 };
    expect(keep({ saved })).toBe(true);
    expect(kept()).toEqual({ saved });
    expect([...store.values()].join()).not.toContain(PHONE);
    keep(null);
    expect(store.size).toBe(0);
  });
  it('forgets a message that is over 24 hours old, or whose time is ahead or unreadable, and removes it', () => {
    const DAY = 86_400_000;
    const put = (at: unknown) => store.set('tk_request_v1', JSON.stringify({ message: { key: KEY, payload, why: 'limit', at } }));
    for (const at of [Date.now(), Date.now() - DAY + 60_000]) {
      put(at);
      expect([at, kept()]).toEqual([at, { message: { key: KEY, payload, why: 'limit', at } }]);
    }
    for (const at of [Date.now() - DAY - 1, Date.now() + 60_000, 0, -1, 1.5, '2026-12-25', null, undefined]) {
      put(at);
      expect([at, kept(), store.size]).toEqual([at, null, 0]);
    }
  });
  it('says when it cannot keep anything', () => {
    (globalThis as Json).sessionStorage.setItem = () => { throw new Error('full'); };
    expect(keep({ message: { key: KEY, payload, why: 'unknown', at: NOW } })).toBe(false);
    keep(null);
  });
  it('ignores anything else that stands there', () => {
    const bad = [
      'x', '1', 'null', '[]', '{}', '{"message":{}}',
      JSON.stringify({ message: { key: 'short', payload, why: 'unknown', at: NOW } }),
      JSON.stringify({ message: { key: KEY, payload: { ...payload, contact: {} }, why: 'unknown', at: NOW } }),
      JSON.stringify({ message: { key: KEY, payload: { ...payload, description: 7 }, why: 'unknown', at: NOW } }),
      JSON.stringify({ message: { key: KEY, payload: { ...payload, photoCount: 9 }, why: 'unknown', at: NOW } }),
      JSON.stringify({ message: { key: KEY, payload, why: 'unknown' } }),
      JSON.stringify({ message: { key: KEY, payload, why: 'other', at: NOW } }),
      JSON.stringify({ saved: { requestId: '<b>', photos: 1, received: 0 } }),
      JSON.stringify({ saved: { requestId: 'RQ-000000-FAKA', photos: 1, received: 2 } }),
    ];
    for (const v of bad) {
      store.clear();
      store.set('tk_request_v1', v);
      expect([v, kept()]).toEqual([v, null]);
    }
  });
});
