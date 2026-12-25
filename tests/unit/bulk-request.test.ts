// L4-2: the bulk request: what comes out of the bag, what may be typed, and the message, compared with contract.json.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMAIL, PHONE, contract, load } from '../contracts/load.mjs';
import { requestProblems } from '../contracts/guards.mjs';
import { askFor, build, countOf, failedMessage, fields, fill, formOf, holds, leftOut, piecesOf, sum, words, type Pieces } from '../../src/components/request/bulk';
import { bulkPieces } from '../../src/components/request/pieces';
import { keepIn, keptIn, type AnyForm } from '../../src/components/request/rules';

type Json = any;
const KEY = 'FAKE-request-key-00003';
const ADDRESS = '1 Sample Street, Sample Area';
const PIECES: Pieces = piecesOf({
  'sample-a': { name: 'Sample piece A', image: '/a.webp', asks: { colour: 'Thread colour' } },
  'sample-b': { name: 'Sample piece B', image: '/b.webp' },
  'sample-out': { name: 'Sample piece C', image: '/c.webp', out: true },
});
const A = { slug: 'sample-a', qty: 12, personalisation: { colour: 'Sample colour 1' } };
const B = { slug: 'sample-b', qty: 10 };
const who = { name: 'Sample Customer', phone: PHONE };
const TODAY = '2026-12-25';
const problems = (payload: Json) => requestProblems({ v: 1, action: 'request.create', key: KEY, buildId: 'dev', hp: '', payload });
const made = (form: AnyForm, photos = 0): Json => {
  const built = build(PIECES, form, photos, TODAY);
  if (!built.ok) throw new Error(JSON.stringify(built.errors));
  expect(problems(built.payload)).toEqual([]);
  return built.payload;
};
const wrong = (form: AnyForm): Json => {
  const built: Json = build(PIECES, form, 0, TODAY);
  return built.ok ? {} : built.errors;
};
const line = (form: AnyForm, at: number) => `line-${form.lines[at].id}`;

describe('from the bag', () => {
  it('takes pieces, quantities and choices, and no price', () => {
    const form: AnyForm = { ...fill([A, B], PIECES), ...who };
    expect(sum(form, PIECES)).toBe(22);
    expect(made(form)).toEqual({ type: 'bulk', contact: who, cart: [A, B], photoCount: 0 });
  });
  it('a price in the bag or in the shop data goes nowhere', () => {
    const priced: Json = [{ slug: 'sample-p', name: 'Sample piece P', image: '/p.webp', status: 'sold_out', price: 4321, salePrice: 4321, personalisation: [{ id: 'colour', label: 'Thread colour', price: 4321 }] }];
    const pieces = bulkPieces(priced);
    expect(pieces).toEqual({ 'sample-p': { name: 'Sample piece P', image: '/p.webp', out: true, asks: { colour: 'Thread colour' } } });
    const form: AnyForm = { ...fill([{ slug: 'sample-p', qty: 2, price: 4321 } as Json], pieces), ...who };
    expect(JSON.stringify(form.lines)).not.toMatch(/price|4321/);
    const built: Json = build(pieces, form, 0, TODAY);
    expect(built.payload.cart).toEqual([{ slug: 'sample-p', qty: 2 }]);
    expect(askFor(form, 0, pieces) + words(built.payload, pieces)).not.toMatch(/price|4321|₹/i);
  });
  it('the pieces of the real shop come without a price', () => {
    const all = Object.values(bulkPieces());
    expect(all.length).toBeGreaterThan(5);
    for (const piece of all) for (const key of Object.keys(piece)) expect(['name', 'image', 'out', 'asks']).toContain(key);
  });
  it('a quantity that nobody typed is left out: the script writes the sum of the bag', () => {
    const form: AnyForm = { ...fill([A, B], PIECES), ...who };
    expect(made(form).quantity).toBeUndefined();
    expect(made({ ...form, quantity: '' }).quantity).toBeUndefined();
    expect(made({ ...form, quantity: '30' }).quantity).toBe(30);
    // More than the field takes: 11 lines of 1,000.
    const large = fill(Array.from({ length: 11 }, (_, i) => ({ slug: 'sample-a', qty: 1000, personalisation: { colour: `c${i}` } })), PIECES);
    expect(sum(large, PIECES)).toBe(11_000);
    made({ ...large, ...who });
  });
  it('an empty bag: which pieces and how many have to be said', () => {
    const form: AnyForm = { ...fill([], PIECES), ...who };
    expect(fields(PIECES, form).slice(0, 2)).toEqual(['pieces', 'quantity']);
    expect(Object.keys(wrong(form))).toEqual(['pieces', 'quantity']);
    expect(made({ ...form, pieces: '20 sample rakhis', quantity: '20' })).toEqual({ type: 'bulk', description: '20 sample rakhis', quantity: 20, contact: who, photoCount: 0 });
  });
  it('a piece that is gone stays out of the message and out of the sum, one that is sold out does not', () => {
    const form: AnyForm = { ...fill([{ slug: 'sample-gone', qty: 5 }, { slug: 'sample-out', qty: 3 }], PIECES), ...who };
    expect(form.lines).toHaveLength(2);
    expect(sum(form, PIECES)).toBe(3);
    expect(made(form).cart).toEqual([{ slug: 'sample-out', qty: 3 }]);
    const only = { ...fill([{ slug: 'sample-gone', qty: 5 }], PIECES), ...who };
    expect(Object.keys(wrong(only))).toEqual(['pieces', 'quantity']);
  });
  it('names that every object has are not pieces', () => {
    const form = fill([{ slug: 'constructor', qty: 1 }, { slug: 'valueof', qty: 1 }], PIECES);
    expect(sum(form, PIECES)).toBe(0);
  });
  it('50 kinds of pieces fit; more are counted, and gone ones take no place', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => ({ slug: 'sample-a', qty: 1, personalisation: { colour: `c${i}` } }));
    expect(fill(many(50), PIECES)).toMatchObject({ more: [] });
    const form: AnyForm = { ...fill([{ slug: 'sample-gone', qty: 1 }, ...many(53)], PIECES), ...who };
    expect(form.more).toHaveLength(3);
    expect(made(form).cart).toHaveLength(contract.actions['request.create'].fields.cart.max);
  });
  it('up to three kinds that did not fit are named, if that stays short', () => {
    const more = (...list: Json[]) => leftOut(list.map((l, id) => ({ id, ...l })), PIECES);
    expect(more({ slug: 'sample-b' })).toBe('Not in it: Sample piece B. Tell us about it');
    expect(more({ slug: 'sample-a', choices: { colour: 'red' } }, { slug: 'sample-b' })).toBe('Not in it: Sample piece A (Thread colour: red); Sample piece B. Tell us about them');
    expect(more(...Array(4).fill({ slug: 'sample-b' }))).toBe('4 more from your bag are not in it. Tell us about them');
    expect(more({ slug: 'sample-a', choices: { a: 'x'.repeat(60), b: 'x'.repeat(60), c: 'x'.repeat(60) } })).toBe('1 more from your bag is not in it. Tell us about it');
  });
  it('choices that the contract does not take are not in it, and are not shown either', () => {
    const odd = { colour: ' Sample\u200b colour ', empty: ' ', long: 'x'.repeat(61), a: '1', b: '2', c: '3', d: '4', e: '5' };
    const form: AnyForm = { ...fill([{ slug: 'sample-a', qty: 1, personalisation: odd }], PIECES), ...who };
    expect(form.lines[0].choices).toEqual({ colour: 'Sample colour', a: '1', b: '2', c: '3', d: '4' });
    expect(made(form).cart[0].personalisation).toEqual(form.lines[0].choices);
  });
  it('the biggest message stays below the limit of the script', () => {
    const cart = Array.from({ length: 50 }, (_, i) => ({ slug: 'sample-a', qty: 1000, personalisation: Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`choice-${n}`, `${i}`.padEnd(60, 'य')])) }));
    const body = JSON.stringify(made({ ...fill(cart, PIECES), ...who, description: 'य'.repeat(1000) }));
    expect(Buffer.byteLength(body)).toBeLessThan(contract.maxBody.other);
  });
});

describe('what may be typed', () => {
  const form: AnyForm = { ...fill([A, B], PIECES), ...who };
  it('every field in one message', () => {
    const payload = made({ ...form, quantity: '२५', company: ' Sample Company ', budget: '₹100 per piece', neededBy: '2027-02-01', description: 'Name tags.\nSample words.', email: EMAIL, address: ADDRESS, pincode: '110 001' }, 2);
    expect(payload).toEqual({
      type: 'bulk', description: 'Name tags.\nSample words.', quantity: 25, budget: '₹100 per piece', neededBy: '2027-02-01',
      contact: { ...who, email: EMAIL, company: 'Sample Company' }, cart: [A, B], delivery: { address: ADDRESS, pincode: '110001' }, photoCount: 2,
    });
  });
  it('a quantity of one piece: whole, 1 to 1,000', () => {
    for (const v of ['0', '-1', '1001', '1.5', 'ten', '']) expect([v, Object.keys(wrong({ ...form, [line(form, 0)]: v }))]).toEqual([v, [line(form, 0)]]);
    expect(made({ ...form, [line(form, 0)]: '1000' }).cart[0].qty).toBe(1000);
    expect(made({ ...form, [line(form, 0)]: '१२' }).cart[0].qty).toBe(12);
    expect(sum({ ...form, [line(form, 0)]: 'ten' }, PIECES)).toBe(10);
  });
  it('"One more" and "One less" count from the number that the form reads', () => {
    for (const [typed, n] of [['12', 12], [' १२ ', 12], ['0', 0], ['', 0], ['ten', 0], ['1e3', 0], ['1.5', 0], ['1000', 1000], ['1500', 1001], ['१५०००', 1001], ['123456', 1001]]) expect([typed, countOf(typed as string)]).toEqual([typed, n]);
  });
  it('pieces in all: 1 to 10,000', () => {
    for (const quantity of ['0', '10001', 'about 20']) expect([quantity, Object.keys(wrong({ ...form, quantity }))]).toEqual([quantity, ['quantity']]);
  });
  it('an address needs its pincode, and the other way round; neither is fine', () => {
    expect(Object.keys(wrong({ ...form, address: ADDRESS }))).toEqual(['delivery.pincode']);
    expect(Object.keys(wrong({ ...form, pincode: '110001' }))).toEqual(['delivery.address']);
    expect(made({ ...form, address: ' ', pincode: '' }).delivery).toBeUndefined();
  });
  it('without a bag two texts go as one, and together they fit', () => {
    const none = { ...fill([], PIECES), ...who, quantity: '5', pieces: 'a'.repeat(600) };
    expect(made({ ...none, description: 'b'.repeat(398) }).description).toBe(`${'a'.repeat(600)}\n\n${'b'.repeat(398)}`);
    expect(Object.keys(wrong({ ...none, description: 'b'.repeat(399) }))).toEqual(['description']);
  });
  it('random forms: refused with a message, or inside the contract', () => {
    const some = ['', ' ', '0', '7', '1e3', '१', 'x'.repeat(61), 'x'.repeat(101), 'x'.repeat(1001), '\u202ex', '=1+1', '🧶\uD83D', 'a\u0000b', 'a\nb', EMAIL, PHONE, '110001', ADDRESS, '2027-02-30', '2027-03-01', 'half', "O'Neil"];
    let seed = 11;
    const pick = () => some[((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) % some.length];
    let good = 0;
    for (let i = 0; i < 20_000; i++) {
      const base: AnyForm = { ...fill(i % 2 ? [A, B, { slug: 'sample-gone', qty: 1 }] : [], PIECES), ...who, pieces: 'x', quantity: '3' };
      const all = fields(PIECES, base);
      for (let n = 0; n <= i % 3; n++) base[all[(i * 7 + n * 5) % all.length]] = pick();
      const built = build(PIECES, base, i % 6, TODAY);
      if (built.ok) {
        good++;
        expect(problems(built.payload)).toEqual([]);
      } else for (const m of Object.values(built.errors)) expect(m).toMatch(/\.$/);
    }
    expect(good).toBeGreaterThan(500);
  });
  it('the bulk examples of the contract are messages that this page can show again', () => {
    const { cases } = load('request.create') as Json;
    const bulk = cases.filter((c: Json) => c.request?.payload?.type === 'bulk');
    expect(bulk.length).toBeGreaterThan(1);
    for (const c of bulk) expect([c.id, holds(c.request.payload)]).toEqual([c.id, true]);
  });
});

describe('after a try', () => {
  const full = { ...fill([A, { slug: 'sample-out', qty: 2 }], PIECES), ...who, company: 'Sample Company', email: EMAIL, address: ADDRESS, pincode: '110001', description: 'Sample words.' };
  it('the form comes back from the message and gives the same message, letter for letter', () => {
    for (const form of [full, { ...full, quantity: '99' }, { ...fill([], PIECES), ...who, pieces: 'Which', description: 'What', quantity: '5' }]) {
      const payload = made(form, 1);
      expect(JSON.stringify(made(formOf(payload, PIECES), 1))).toBe(JSON.stringify(payload));
    }
  });
  it('after a reload it still knows the bag it was made from, and what did not fit', () => {
    const cart = Array.from({ length: 52 }, (_, i) => ({ slug: 'sample-a', qty: 1, personalisation: { colour: `c${i}` } }));
    const form: AnyForm = { ...fill(cart, PIECES), ...who };
    const back = formOf(made(form), PIECES, form.bag);
    expect(back.bag).toBe(form.bag);
    expect(back.more).toEqual(form.more);
    expect(back.lines).toHaveLength(50);
    for (const odd of [undefined, 'x', '{}', 'null', '[null]', '[{"slug":7,"qty":1}]', '[{"slug":"sample-a","qty":1,"personalisation":{"colour":7}}]'])
      expect([odd, formOf(made(form), PIECES, odd)]).toMatchObject([odd, { more: [], bag: '[]' }]);
  });
  it('the sent words name the pieces', () => {
    expect(words(made(full), PIECES)).toBe('12 x Sample piece A, 2 x Sample piece C. Sample words.');
    expect(words(made({ ...fill([], PIECES), ...who, pieces: 'Which', quantity: '5' }), PIECES)).toBe('Which');
  });
  it('WhatsApp gets pieces, choices, name and company, and no phone, email, address or whole key', () => {
    const ask = askFor(full, 1, PIECES);
    const failed = failedMessage({ key: KEY, payload: made(full, 1), why: 'unknown', at: 0 }, PIECES);
    for (const text of [ask, failed]) {
      for (const s of ['12 x Sample piece A (Thread colour: Sample colour 1)', '2 x Sample piece C', 'Pieces: 14', 'Sample words.', 'Sample Customer, Sample Company', 'photos here']) expect(text).toContain(s);
      for (const s of [PHONE, EMAIL, ADDRESS, '110001', KEY, '₹']) expect(text).not.toContain(s);
    }
    expect(ask).toMatch(/^Hello, I would like a quote for a bulk order\./);
    expect(ask).not.toContain('confirmation');
    expect(failed).toContain('did not get a confirmation');
    expect(askFor(fill([], PIECES), 0, PIECES)).toBe('Hello, I would like a quote for a bulk order.');
  });
});

describe('what this tab keeps', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  });
  afterEach(() => vi.unstubAllGlobals());
  const own = { slot: 'tk_bulk_v1', holds };
  const payload = made({ ...fill([A], PIECES), ...who });
  const message = (p: Json) => ({ message: { key: KEY, payload: p, why: 'unknown' as const, at: Date.now() } });

  it('a bulk request without a description stays, in its own place', () => {
    expect(payload.description).toBeUndefined();
    const kept = message(payload);
    keepIn(own.slot, kept);
    expect(keptIn(own)).toEqual(kept);
    expect([...store.keys()]).toEqual(['tk_bulk_v1']);
  });
  it('anything that the page could not show is removed', () => {
    for (const p of [
      { ...payload, type: 'custom' }, { ...payload, cart: [] }, { ...payload, cart: undefined }, { ...payload, cart: 'x' }, { ...payload, cart: [null] },
      { ...payload, cart: [{ slug: 'sample-a', qty: 0 }] }, { ...payload, cart: [{ slug: 7, qty: 1 }] }, { ...payload, cart: [{ slug: 'sample-a', qty: 1, personalisation: { colour: 7 } }] },
      { ...payload, cart: [{ slug: 'sample-a', qty: 1001 }] }, { ...payload, cart: Array(51).fill(B) }, { ...payload, delivery: {} }, { ...payload, delivery: 'x' }, { ...payload, description: 7 }, { ...payload, contact: { ...who, company: 7 } },
    ]) {
      keepIn(own.slot, message(p as Json));
      expect([p, keptIn(own), store.size]).toEqual([p, null, 0]);
    }
  });
});

describe('the bag of the customer', () => {
  const OLD = JSON.stringify([{ slug: 'sample-a', name: 'Sample piece A', price: 1, qty: 2 }]);
  const V2 = JSON.stringify([A]);
  const store = new Map<string, string>();
  async function bagWith(ordering: string) {
    vi.resetModules();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
    vi.doMock('../../src/config/site.mjs', async (real) => {
      const { SITE } = (await (real as () => Promise<Json>)()) as Json;
      return { SITE: { ...SITE, ordering } };
    });
    return (await import('../../src/components/request/bulk')).bagNow();
  }
  beforeEach(() => store.clear());
  afterEach(() => {
    vi.doUnmock('../../src/config/site.mjs');
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('while the old cart is on, nothing is read and the old cart stays as it is', async () => {
    store.set('tk_cart_v1', OLD);
    expect(await bagWith('old')).toEqual([]);
    expect([...store]).toEqual([['tk_cart_v1', OLD]]);
  });
  it.each(['site', 'whatsapp'])('with the new bag (%s) its pieces come in, and it stays as it is', async (ordering) => {
    store.set('tk_cart_v2', V2);
    expect(await bagWith(ordering)).toEqual([A]);
    expect([...store]).toEqual([['tk_cart_v2', V2]]);
  });
});
