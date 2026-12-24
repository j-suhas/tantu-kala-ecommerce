// L3-1 part B: what the bag and checkout page says about a line, a code and a pincode. Samples only.
import { describe, expect, it } from 'vitest';
import { SITE } from '../../src/config/site.mjs';
import { SETTINGS } from '../../src/config/settings.mjs';
import { computeTotals } from '../../src/lib/pricing';
import { bagLabel, codeMessage, lineIssues, placeFrom, progress, sameTotals, splitMessage } from '../../src/components/checkout/view';
import { checkoutProducts } from '../../src/components/checkout/shop-data';

const base = { image: '/x.webp', discountPercent: 0, shippingClass: 'standard', personalisation: [] };
const products = [
  { ...base, slug: 'plain', name: 'Plain', price: 500, status: 'available' },
  { ...base, slug: 'sale', name: 'Sale', price: 200, discountPercent: 10, status: 'available' },
  { ...base, slug: 'few', name: 'Few', price: 100, status: 'available', stock: 2 },
  { ...base, slug: 'out', name: 'Out', price: 100, status: 'sold_out' },
  { ...base, slug: 'own', name: 'Own', price: 100, status: 'available', personalisation: [{ id: 'initials', label: 'Initials', type: 'text' as const, maxLength: 3 }] },
];
const settings = {
  ...SETTINGS,
  shipping: { standard: 89, freeAbove: 599 },
  offers: {
    auto: [{ minGoods: 500, percentOff: 20, label: '20% off full-price pieces, on orders of ₹500 or more' }],
    codes: [
      { code: 'SAMPLE30', percentOff: 30 },
      { code: 'SAMPLE5', percentOff: 5 },
      { code: 'SAMPLESHIP', freeDelivery: true },
      { code: 'SAMPLEBIG', percentOff: 40, minGoods: 1000 },
      { code: 'SAMPLEOLD', percentOff: 40, validUntil: '2026-01-01' },
      { code: 'SAMPLENEW', percentOff: 40, validFrom: '2030-01-01' },
    ],
  },
};
const totals = (lines: { slug: string; qty: number }[], code?: string) =>
  computeTotals({ lines, products, settings, code, now: '2026-12-24T10:00:00Z' });

it('the switch holds a word the pages know', () => {
  expect(['old', 'site', 'whatsapp']).toContain(SITE.ordering);
});

describe('lineIssues', () => {
  const issue = (...lines: { slug: string; qty: number; personalisation?: Record<string, string> }[]) => lineIssues(lines, products, []);
  it('says nothing about a piece that can be ordered', () => {
    expect(issue({ slug: 'plain', qty: 1 }, { slug: 'own', qty: 1, personalisation: { initials: 'AB' } })).toEqual([null, null]);
  });
  it('a sold-out piece, an unknown piece and a piece the server refused can only be removed', () => {
    expect(issue({ slug: 'out', qty: 1 })[0]).toMatchObject({ gone: true, text: expect.stringMatching(/sold out/) });
    expect(issue({ slug: 'nothing', qty: 1 })[0]).toMatchObject({ gone: true, text: expect.stringMatching(/no longer/) });
    expect(lineIssues([{ slug: 'plain', qty: 1 }], products, ['plain'])[0]).toMatchObject({ gone: true });
  });
  it('more than there is, also over two lines with other choices', () => {
    expect(issue({ slug: 'few', qty: 2 })).toEqual([null]);
    expect(issue({ slug: 'few', qty: 3 })[0]).toMatchObject({ gone: false, text: expect.stringContaining('only 2') });
    expect(issue({ slug: 'few', qty: 1 }, { slug: 'few', qty: 2 }).every(Boolean)).toBe(true);
  });
  it('choices that are missing, too long or not asked for', () => {
    expect(issue({ slug: 'own', qty: 1 })[0]?.text).toContain('Initials');
    expect(issue({ slug: 'own', qty: 1, personalisation: { initials: 'ABCD' } })[0]).toMatchObject({ choices: true });
    expect(issue({ slug: 'plain', qty: 1, personalisation: { initials: 'A' } })[0]).toMatchObject({ choices: true });
  });
});

describe('codeMessage', () => {
  const say = (lines: { slug: string; qty: number }[], code: string) => codeMessage(totals(lines, code), settings);
  const one = [{ slug: 'plain', qty: 1 }];
  it.each([
    ['SAMPLE30', true, 'Code applied. You save ₹150.'],
    ['SAMPLE5', true, 'Your current offer is better, so we kept it.'],
    ['NOTHERE', false, "We don't know that code. Check the spelling."],
    ['SAMPLEOLD', false, 'This code has ended.'],
    ['SAMPLENEW', false, 'This code has not started yet.'],
    ['SAMPLEBIG', false, 'This code needs ₹1,000 of pieces. Add ₹500 more.'],
  ])('%s', (code, ok, text) => expect(say(one, code)).toEqual({ ok, text }));
  it('free delivery, sale pieces only, and a code that would save nothing', () => {
    expect(say([{ slug: 'sale', qty: 1 }], 'SAMPLESHIP')).toEqual({ ok: true, text: 'Code applied. Delivery is free.' });
    expect(say([{ slug: 'sale', qty: 1 }], 'SAMPLE30')).toEqual({ ok: false, text: 'Codes work on full-price pieces only. Your sale prices stay.' });
    expect(say([{ slug: 'sale', qty: 4 }], 'SAMPLESHIP')).toEqual({ ok: true, text: 'This code saves nothing on this bag.' });
    expect(codeMessage(totals(one), settings)).toBeNull();
  });
});

it('the bar: 560 of 599 is 93, and it is never full before free delivery', () => {
  expect(progress(560, 599)).toBe(93);
  expect(progress(598.9, 599)).toBe(99);
  expect(progress(0, 599)).toBe(0);
});

it('sameTotals sees every number that is shown', () => {
  const a = totals([{ slug: 'plain', qty: 1 }]);
  expect(sameTotals(a, totals([{ slug: 'plain', qty: 1 }]))).toBe(true);
  expect(sameTotals(a, totals([{ slug: 'plain', qty: 2 }]))).toBe(false);
  expect(sameTotals(a, { ...a, delivery: 1 } as typeof a)).toBe(false);
  expect(sameTotals(a, totals([]))).toBe(false);
});

describe('placeFrom, the answer of the pincode service', () => {
  const reply = (o: unknown) => [{ Status: 'Success', PostOffice: [o] }];
  it('gives district and state', () => {
    expect(placeFrom(reply({ District: 'Sample City', State: 'Sample State' }))).toEqual({ city: 'Sample City', state: 'Sample State' });
  });
  it.each([null, {}, [], [{ Status: 'Error', PostOffice: null }], reply({}), reply({ District: 5, State: {} }), reply({ District: 'x'.repeat(61), State: '' })])(
    'never trusts %j',
    (v) => expect(placeFrom(v)).toBeNull(),
  );
});

it('bagLabel names a line, also of a piece that is gone', () => {
  expect(bagLabel('plain', products)).toBe('Plain');
  expect(bagLabel('nothing', products)).toBe('A piece from an older visit');
});

it('splitMessage makes a heading of the first sentence', () => {
  expect(splitMessage('One. Two. Three.')).toEqual(['One.', 'Two. Three.']);
  expect(splitMessage('Only one.')).toEqual(['Only one.', '']);
});

it('stock 0 is sold out, whatever the status says; no stock number means no limit', () => {
  const list = checkoutProducts();
  expect(list.length).toBeGreaterThan(0);
  for (const p of list) if (p.stock === 0) expect(p.status).toBe('sold_out');
  const [zero, none] = checkoutProducts([
    { slug: 'a', name: 'A', price: 1, image: 'a.jpg', status: 'available', stock: 0 },
    { slug: 'b', name: 'B', price: 1, image: 'b.jpg', status: 'available', stock: null },
  ]);
  expect(zero.status).toBe('sold_out');
  expect(none.stock).toBeUndefined();
});
