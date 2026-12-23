// SD-1 journey, claim (e): a product the catalogue marks unavailable must not be buyable.
// Fixed in R1-VERFIX (S1).
// Status spellings come from ARCHITECTURE.md "status: available | made-to-order | sold-out | hidden".
// products.json is mocked; src/data is not touched.
import { describe, it, expect, vi, afterEach } from 'vitest';

const entry = (slug, extra) => ({
  slug,
  name: slug,
  price: 100,
  image: `${slug}.jpg`,
  shortDescription: '',
  description: '',
  ...extra,
});

async function load(rows) {
  vi.resetModules();
  vi.doMock('../src/data/products.json', () => ({ default: rows }));
  return import('../src/data/products.ts');
}

afterEach(() => vi.doUnmock('../src/data/products.json'));

describe('sd1-journey: unavailable products stay unavailable', () => {
  it('control: sold_out (the spelling the normaliser knows) is not buyable', async () => {
    const m = await load([entry('a', { status: 'sold_out' })]);
    expect(m.isBuyable(m.products[0])).toBe(false);
  });

  it('sold-out (documented spelling) is not buyable', async () => {
    const m = await load([entry('b', { status: 'sold-out' })]);
    expect(m.isBuyable(m.products[0])).toBe(false);
  });

  it('hidden is not listed, or at least not buyable', async () => {
    const m = await load([entry('c', { status: 'hidden' })]);
    expect(m.products.filter((p) => m.isBuyable(p))).toEqual([]);
  });

  it('made-to-order is not relabelled as available', async () => {
    const m = await load([entry('d', { status: 'made-to-order' })]);
    expect(m.products[0].status).not.toBe('available');
  });
});
