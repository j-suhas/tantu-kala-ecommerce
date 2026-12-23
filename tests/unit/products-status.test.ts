// R1-VERFIX S1: one status, one meaning. Both spellings are read, the stored form is the
// underscore one (what /pricing.json and the order script use), hidden pieces are not products,
// and a status nobody knows never turns into "available".
import { describe, expect, test, vi } from 'vitest';

vi.mock('../../src/data/products.json', () => ({
  default: [
    { slug: 'a-mto', name: 'A', price: 100, image: 'a.jpg', status: 'made-to-order' },
    { slug: 'b-mto', name: 'B', price: 100, image: 'a.jpg', status: 'made_to_order' },
    { slug: 'c-sold', name: 'C', price: 100, image: 'a.jpg', status: 'Sold-Out' },
    { slug: 'd-weird', name: 'D', price: 100, image: 'a.jpg', status: 'soldout' },
    { slug: 'e-none', name: 'E', price: 100, image: 'a.jpg' },
    { slug: 'f-hidden', name: 'F', price: 100, image: 'a.jpg', status: 'hidden' },
    { slug: 'g-ok', name: 'G', price: 100, image: 'a.jpg', status: 'available' },
    // F5-J1: prices the engine refuses
    { slug: 'p-text', name: 'P1', price: 100, image: 'a.jpg', status: 'available', discountPercent: '20%' },
    { slug: 'p-150', name: 'P2', price: 100, image: 'a.jpg', status: 'available', discountPercent: 150 },
    { slug: 'p-fraction', name: 'P3', price: 100, image: 'a.jpg', status: 'made-to-order', discountPercent: 13.6 },
    { slug: 'p-no-price', name: 'P4', image: 'a.jpg', status: 'available' },
    { slug: 'p-good', name: 'P5', price: 179, image: 'a.jpg', status: 'available', discountPercent: 10 },
  ],
}));

import rawProducts from '../../src/data/products.json';
import { products, isBuyable } from '../../src/data/products';
import { buildCatalog } from '../../src/lib/catalog';
import { taxonomy } from '../../src/config/taxonomy.mjs';

const by = (s: string) => products.find((p) => p.slug === s);

describe('products.ts status normalising', () => {
  test('hyphen and underscore spellings mean the same', () => {
    expect(by('a-mto')?.status).toBe('made_to_order');
    expect(by('b-mto')?.status).toBe('made_to_order');
    expect(by('c-sold')?.status).toBe('sold_out');
  });
  test('a made-to-order piece is buyable, a sold-out one is not', () => {
    expect(isBuyable(by('a-mto')!)).toBe(true);
    expect(isBuyable(by('c-sold')!)).toBe(false);
  });
  test('an unknown status is not buyable (fails safe)', () => {
    expect(isBuyable(by('d-weird')!)).toBe(false);
  });
  test('a missing status stays available; a hidden piece is not a product', () => {
    expect(by('e-none')?.status).toBe('available');
    expect(by('f-hidden')).toBeUndefined();
    expect(by('g-ok')?.status).toBe('available');
  });
});

describe('F5-J1: a piece whose price the engine refuses is sold out', () => {
  const cards = () => buildCatalog(rawProducts as any, taxonomy);
  const card = (s: string) => cards().find((c) => c.slug === s);

  test.each(['p-text', 'p-150', 'p-fraction', 'p-no-price'])('%s: on its page and on its card', (slug) => {
    expect(by(slug)).toMatchObject({ status: 'sold_out', price: 0, discountPercent: undefined });
    expect(isBuyable(by(slug)!)).toBe(false);
    expect(card(slug)).toMatchObject({ status: 'sold-out', price: 0, payable: 0 });
    expect(card(slug)).not.toHaveProperty('discountPercent');
  });
  test('a good price and discount are kept', () => {
    expect(by('p-good')).toMatchObject({ status: 'available', price: 179, discountPercent: 10 });
    expect(card('p-good')).toMatchObject({ status: 'available', price: 179, payable: 162, discountPercent: 10 });
  });
});

describe('catalog.ts agrees with products.ts', () => {
  const raw = [
    { slug: 'd-weird', name: 'D', price: 100, image: 'a.jpg', status: 'soldout', tags: ['type:rakhis'] },
    { slug: 'e-none', name: 'E', price: 100, image: 'a.jpg', tags: ['type:rakhis'] },
  ];
  test('unknown status is sold-out on the card; missing stays available', () => {
    const cards = buildCatalog(raw as any, taxonomy);
    expect(cards.find((c) => c.slug === 'd-weird')?.status).toBe('sold-out');
    expect(cards.find((c) => c.slug === 'e-none')?.status).toBe('available');
  });
});
