import { describe, expect, it } from 'vitest';
import { buildCatalog } from '../../src/lib/catalog';
import fixture from '../fixtures/catalog-fixture.json';

const taxonomy = {
  types: [{ slug: 'rakhis' }, { slug: 'jewellery' }, { slug: 'home-decor' }],
  occasions: [{ slug: 'raksha-bandhan' }, { slug: 'navratri' }, { slug: 'diwali' }],
};

describe('buildCatalog', () => {
  const catalog = buildCatalog(fixture, taxonomy);
  const bySlug = (s: string) => catalog.find((p) => p.slug === s)!;

  it('excludes hidden products and keeps sold-out ones (CX-4 case 5)', () => {
    expect(catalog.map((p) => p.slug)).not.toContain('hidden-rakhi');
    expect(bySlug('sold-jewel').status).toBe('sold-out');
    expect(catalog).toHaveLength(7);
  });

  it('reads types, occasions, materials and anyOccasion from tags; first type is primary', () => {
    const p = bySlug('diwali-navratri-jewel');
    expect(p.types).toEqual(['jewellery']);
    expect(p.occasions).toEqual(['diwali', 'navratri']);
    expect(p.materials).toEqual(['crochet']);
    expect(p.anyOccasion).toBe(false);
    const any = bySlug('any-decor');
    expect(any.anyOccasion).toBe(true);
    expect(any.occasions).toEqual([]);
  });

  it('normalises legacy statuses', () => {
    expect(bySlug('any-decor').status).toBe('made-to-order');
    expect(bySlug('cheap-any-sold').status).toBe('sold-out');
    expect(bySlug('plain-decor').status).toBe('available');
  });

  it('a piece that is counted and has none left is sold out, as on its page and in the cart; null is not counted', () => {
    const piece = (stock: unknown) => buildCatalog([{ slug: 'a', name: 'A', price: 100, status: 'available', tags: [], stock }], taxonomy)[0].status;
    expect([0, 1, null, undefined].map(piece)).toEqual(['sold-out', 'available', 'available', 'available']);
  });

  it('computes payable through pricing.ts (ceil of the discount)', () => {
    expect(bySlug('navratri-rakhi').price).toBe(150);
    expect(bySlug('navratri-rakhi').payable).toBe(135);
    expect(bySlug('plain-decor').payable).toBe(100);
  });

  it('featured is the position in the file, counting hidden entries', () => {
    expect(bySlug('diwali-navratri-jewel').featured).toBe(0);
    expect(bySlug('plain-decor').featured).toBe(4);
    expect(bySlug('diwali-rakhi').featured).toBe(6);
  });

  it('keeps addedOn only when it is a valid date', () => {
    expect(bySlug('any-decor').addedOn).toBe('2026-11-01');
    expect(bySlug('plain-decor').addedOn).toBeUndefined();
    const [p] = buildCatalog([{ slug: 'x', name: 'X', price: 10, image: 'x.jpg', status: 'available', addedOn: 'soon', tags: [] }], taxonomy);
    expect(p.addedOn).toBeUndefined();
  });

  it('drops unknown type/occasion slugs and repeated tags, never loses the product (CX-4 case 3)', () => {
    const [p] = buildCatalog(
      [{ slug: 'x', name: 'X', price: 10, image: 'x.jpg', status: 'available', tags: ['type:jewelry', 'type:rakhis', 'type:rakhis', 'occasion:holi'] }],
      taxonomy,
    );
    expect(p.types).toEqual(['rakhis']);
    expect(p.occasions).toEqual([]);
  });

  it('treats a missing or non-positive price as sold out at 0, like products.ts', () => {
    const [p] = buildCatalog([{ slug: 'x', name: 'X', price: null, image: 'x.jpg', status: 'available', tags: [] }], taxonomy);
    expect(p.status).toBe('sold-out');
    expect(p.payable).toBe(0);
  });

  it('shows a newly added entry with no other change (CX-4 case 6)', () => {
    const added = { slug: 'new-one', name: 'New', price: 99, image: 'n.jpg', status: 'available', tags: ['type:rakhis'] };
    const next = buildCatalog([...fixture, added], taxonomy);
    expect(next).toHaveLength(catalog.length + 1);
    expect(next.at(-1)!.slug).toBe('new-one');
  });

  it('handles non-array input without throwing', () => {
    expect(buildCatalog(undefined as any, taxonomy)).toEqual([]);
  });
});
