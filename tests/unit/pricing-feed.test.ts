// /pricing.json (LLD-05 §9a): the new fields for the v2 script, and the old ones unchanged for the live v1
// script (R-59). The catalogue here is made up.
import { describe, expect, test, vi } from 'vitest';

const field = vi.hoisted(() => ({ id: 'initials', label: 'Initials', type: 'text', maxLength: 3 }));
vi.mock('../../src/data/products.json', () => ({
  default: [
    { slug: 'plain', name: 'Plain', price: 100, image: 'a.jpg', status: 'available', tags: ['navy', 'type:rakhis', 'occasion:any', 'modern'], stock: 4 },
    { slug: ' big ', name: 'Big', price: 900, image: 'a.jpg', status: 'made-to-order', shippingClass: 'large', pieces: 3, discountPercent: 10 },
    { slug: 'combo', name: 'Combo', price: 250, image: 'a.jpg', status: 'available', includes: ['plain', 'big'], personalisation: [field] },
    { slug: 'secret', name: 'Secret', price: 100, image: 'a.jpg', status: 'hidden' },
  ],
}));

import { GET } from '../../src/pages/pricing.json';
import { SETTINGS } from '../../src/config/settings.mjs';
import { SITE } from '../../src/config/site.mjs';
import { load } from '../contracts/load.mjs';

const feed = JSON.parse(await (await GET({} as never)).text());
const by = (slug: string) => feed.products.find((p: { slug: string }) => p.slug === slug);

describe('/pricing.json', () => {
  test('has exactly the fields of the contract, in every product too', () => {
    const { feed: example } = load('pricing-feed');
    expect(Object.keys(feed)).toEqual(Object.keys(example));
    for (const p of feed.products) expect(Object.keys(p)).toEqual(Object.keys(example.products[0]));
  });

  test('left-out fields get their defaults, and only type and occasion tags go out', () => {
    expect(by('plain')).toEqual({
      slug: 'plain', name: 'Plain', price: 100, discountPercent: 0, status: 'available',
      shippingClass: 'standard', includes: [], personalisation: [], pieces: 1, tags: ['type:rakhis', 'occasion:any'],
    });
  });

  test('size, pieces, contents and choices come from the product entry', () => {
    expect(by('big')).toMatchObject({ shippingClass: 'large', pieces: 3, discountPercent: 10, status: 'made_to_order', tags: [] });
    expect(by('combo')).toMatchObject({ includes: ['plain', 'big'], personalisation: [field] });
  });

  test('a hidden piece is left out, and stock is never public (R-03)', () => {
    expect(feed.products.map((p: { slug: string }) => p.slug)).toEqual(['plain', 'big', 'combo']);
    expect(JSON.stringify(feed)).not.toMatch(/secret|stock|revenue|capacity/i);
  });

  test('the v2 rules stand beside the v1 rules, which have not moved (R-59)', () => {
    expect(feed.settings).toEqual(SETTINGS);
    expect(feed.coupons).toEqual(SITE.coupons);
    expect(feed.shipping).toEqual(SITE.shipping);
    expect(feed.buildId).toBe('dev');
  });
});
