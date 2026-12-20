// VER-1 breaker, finding S1 (Major, latent): the status spellings in ARCHITECTURE section 3.1
// (`sold-out`, `made-to-order`, `hidden`) pass the build checker and make the shop card say
// "Sold out", but src/data/products.ts only knows the underscore spellings and turns anything
// else into `available`. The product page, the cart, /pricing.json and the order script then
// treat the piece as buyable. These tests fail until the two readers agree.
import { describe, expect, test, vi } from 'vitest';

vi.mock('../../src/data/products.json', () => ({
  default: [
    { slug: 'gone-hyphen', name: 'Gone Hyphen', price: 100, image: 'a.jpg', status: 'sold-out', tags: ['type:rakhis'] },
    { slug: 'gone-under', name: 'Gone Under', price: 100, image: 'a.jpg', status: 'sold_out', tags: ['type:rakhis'] },
    { slug: 'hidden-one', name: 'Hidden One', price: 100, image: 'a.jpg', status: 'hidden', tags: ['type:rakhis'] },
  ],
}));

import { products, isBuyable } from '../../src/data/products';
import { buildCatalog } from '../../src/lib/catalog';
import { taxonomy } from '../../src/config/taxonomy.mjs';
import { validateProducts } from '../../src/lib/content';

const raw = [
  { slug: 'gone-hyphen', name: 'Gone Hyphen', price: 100, image: 'a.jpg', status: 'sold-out', tags: ['type:rakhis'] },
  { slug: 'hidden-one', name: 'Hidden One', price: 100, image: 'a.jpg', status: 'hidden', tags: ['type:rakhis'] },
];

describe('VER-1 breaker S1: one status, one meaning', () => {
  test('the build checker accepts "sold-out" and "hidden" (so the owner is not warned)', () => {
    const r = validateProducts(raw as any, taxonomy, () => true);
    expect(JSON.stringify(r)).not.toMatch(/not a known status/);
  });

  test('a piece the shop card calls sold out cannot be bought through the cart or the order check', () => {
    const card = buildCatalog(raw as any, taxonomy).find((p) => p.slug === 'gone-hyphen');
    expect(card?.status).toBe('sold-out'); // the shop says sold out
    const p = products.find((x) => x.slug === 'gone-hyphen')!;
    expect(isBuyable(p), 'products.ts reads "sold-out" as available: Add to cart shows, /pricing.json says available').toBe(false);
  });

  test('a hidden piece is not offered for sale in /pricing.json or on the cart check', () => {
    const p = products.find((x) => x.slug === 'hidden-one');
    expect(p === undefined || !isBuyable(p), 'hidden piece is still a buyable product page').toBe(true);
  });
});
