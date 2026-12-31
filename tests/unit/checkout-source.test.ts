// L3-1: which post or video brought an order (`source` of order.create). Best effort: it never stops an order.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const contract = JSON.parse(readFileSync('tests/contracts/contract.json', 'utf8'));
const K1 = 'A'.repeat(22);
const K2 = 'B'.repeat(22);
let local: Map<string, string>;
let tab: Map<string, string>;
const area = (get: () => Map<string, string>) => ({
  getItem: (k: string) => get().get(k) ?? null,
  setItem: (k: string, v: string) => void get().set(k, v),
  removeItem: (k: string) => void get().delete(k),
});
const enter = (entry: unknown) => tab.set('tk_entry', JSON.stringify(entry));
const load = async () => (vi.resetModules(), import('../../src/components/checkout/source'));

beforeEach(() => {
  local = new Map();
  tab = new Map();
  vi.stubGlobal('localStorage', area(() => local));
  vi.stubGlobal('sessionStorage', area(() => tab));
});

describe('the source of an order', () => {
  it('sends what the contract allows, by its names', async () => {
    const { orderSource } = await load();
    enter({ ref: 'www.instagram.com', utm: 'instagram/video/diwali', landing: '/products/sample/', source: 'instagram', medium: 'video', campaign: 'diwali', content: 'reel-12' });
    expect(orderSource(K1)).toEqual({ utmSource: 'instagram', utmMedium: 'video', utmCampaign: 'diwali', utmContent: 'reel-12', referrerHost: 'www.instagram.com', landingPath: '/products/sample/' });
  });

  it('has the rules of the contract', async () => {
    const { RULES } = await load();
    const fields = contract.actions['order.create'].fields;
    const wanted = Object.entries<any>(fields).filter(([path]) => path.startsWith('source.'));
    expect(RULES.map(([, field]) => `source.${field}`).sort()).toEqual(wanted.map(([path]) => path).sort());
    for (const [, field, rule, max] of RULES) {
      const spec = fields[`source.${field}`];
      expect([field, rule.source.replaceAll('\\/', '/'), max]).toEqual([field, contract.rules[spec.rule], spec.max]);
    }
  });

  it.each([
    ['too long', 'a'.repeat(61)], ['a space', 'two words'], ['empty', ''], ['a tag', '<b>'], ['not text', 5], ['nothing', undefined],
    ['a phone', '9000000001'], ['a phone with signs', '90000-00001'], ['a phone with dots', '+91.90000.00001'], ['an email', 'a@b'],
    ['an order number', 'TK-261224-ABCD'], ['a formula', '=1+1'], ['Marathi', 'दिवाळी'],
  ])('leaves out %s and keeps the rest', async (_, content) => {
    const { orderSource } = await load();
    enter({ source: 'instagram', content });
    expect(orderSource(K1)).toEqual({ utmSource: 'instagram' });
  });

  it.each([['nothing', null], ['rubbish', '{"a'], ['a list', '[]'], ['a number', '5'], ['null', 'null'], ['only bad values', '{"content":"@"}']])('gives none for %s', async (_, raw) => {
    const { orderSource } = await load();
    if (raw !== null) tab.set('tk_entry', raw);
    expect(orderSource(K1)).toBeUndefined();
  });

  it('gives none when storage is blocked, and does not throw', async () => {
    const no = () => { throw new Error('blocked'); };
    vi.stubGlobal('localStorage', { getItem: no, setItem: no, removeItem: no });
    vi.stubGlobal('sessionStorage', { getItem: no, setItem: no, removeItem: no });
    const { orderSource } = await load();
    expect(orderSource(K1)).toBeUndefined();
  });

  // The script compares the whole message: another source under the same key would be refused as another order.
  it('stays that of the first try for the same key, in another tab too; another key gets its own', async () => {
    enter({ content: 'reel-12' });
    expect((await load()).orderSource(K1)).toEqual({ utmContent: 'reel-12' });
    tab = new Map();
    enter({ content: 'reel-99' });
    const second = await load();
    expect(second.orderSource(K1)).toEqual({ utmContent: 'reel-12' });
    expect(second.orderSource(K2)).toEqual({ utmContent: 'reel-99' });
  });

  it('stays none when the first try had none', async () => {
    expect((await load()).orderSource(K1)).toBeUndefined();
    enter({ content: 'reel-99' });
    expect((await load()).orderSource(K1)).toBeUndefined();
  });

  it('checks what comes back from storage', async () => {
    local.set('tk_checkout_source_v2', JSON.stringify({ key: K1, source: { utmContent: '9000000001', utmSource: 'instagram' } }));
    expect((await load()).orderSource(K1)).toEqual({ utmSource: 'instagram' });
  });

  it('keeps only what it sends: nothing raw stays on the phone', async () => {
    enter({ utm: 'x/y', source: 'instagram', content: '9000000001', campaign: 'a@b', more: 'else' });
    expect((await load()).orderSource(K1)).toEqual({ utmSource: 'instagram' });
    expect(JSON.parse(local.get('tk_checkout_source_v2')!)).toEqual({ key: K1, source: { utmSource: 'instagram' } });
  });

  it('goes with its own order, not with that of another key', async () => {
    enter({ source: 'instagram' });
    const { orderSource, dropSource } = await load();
    orderSource(K2);
    dropSource(K1);
    expect(local.has('tk_checkout_source_v2')).toBe(true);
    dropSource(K2);
    expect(local.has('tk_checkout_source_v2')).toBe(false);
  });
});
