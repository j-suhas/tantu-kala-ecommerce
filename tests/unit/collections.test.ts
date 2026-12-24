// L1-4 (CAT-8): collections are saved tag queries. Every product here is made up.
import { describe, expect, test } from 'vitest';
import { collectionPages, matchesCollection } from '../../src/lib/collections';
import { buildCatalog } from '../../src/lib/catalog';
import type { Collection } from '../../src/lib/types';

const taxonomy = {
  types: [{ slug: 'hats' }, { slug: 'mats' }],
  occasions: [{ slug: 'spring-fair' }, { slug: 'lamp-week' }],
};
const piece = (slug: string, tags: string[], over: Record<string, unknown> = {}) => ({
  slug,
  name: `Name of ${slug}`,
  price: 100,
  image: `${slug}.jpg`,
  status: 'available',
  tags,
  ...over,
});
const made = (slug: string, query: Collection['query']): Collection => ({ slug, title: 'Title', blurb: 'Blurb.', query });

describe('which pieces a query takes', () => {
  const tags = ['type:hats', 'occasion:spring-fair', 'blue', 'material:jute'];

  test('any of the values inside one field', () => {
    expect(matchesCollection({ tags }, { types: ['mats', 'hats'] })).toBe(true);
    expect(matchesCollection({ tags }, { tags: ['red', 'blue'] })).toBe(true);
    expect(matchesCollection({ tags }, { tags: ['material:jute'] })).toBe(true);
    expect(matchesCollection({ tags }, { types: ['mats'] })).toBe(false);
    expect(matchesCollection({ tags }, { tags: ['red'] })).toBe(false);
  });
  test('all of the fields that are filled in', () => {
    expect(matchesCollection({ tags }, { types: ['hats'], occasions: ['spring-fair'], tags: ['blue'] })).toBe(true);
    expect(matchesCollection({ tags }, { types: ['hats'], occasions: ['lamp-week'] })).toBe(false);
    expect(matchesCollection({ tags }, { types: ['mats'], tags: ['blue'] })).toBe(false);
    expect(matchesCollection({ tags }, { occasions: ['spring-fair'], tags: ['red'] })).toBe(false);
  });
  test('an occasion takes only pieces tagged with it, not the ones for any occasion', () => {
    expect(matchesCollection({ tags: ['occasion:any'] }, { occasions: ['spring-fair'] })).toBe(false);
  });
  test('a product without tags, or with odd ones, matches nothing', () => {
    expect(matchesCollection({}, { tags: ['blue'] })).toBe(false);
    expect(matchesCollection({ tags: 'blue' }, { tags: ['blue'] })).toBe(false);
    expect(matchesCollection({ tags: [7, null] }, { types: ['hats'] })).toBe(false);
  });
});

describe('the collections that have a page', () => {
  const products = [
    piece('sold', ['type:hats', 'blue'], { status: 'sold-out' }),
    piece('first', ['type:hats', 'blue']),
    piece('gone', ['type:hats', 'blue', 'secret'], { status: 'hidden' }),
    piece('second', ['type:mats', 'blue']),
    piece('other', ['type:mats']),
  ];
  const pages = (list: Collection[], from = products) => collectionPages(list, from, buildCatalog(from, taxonomy));
  const slugs = (list: { slug: string }[]) => list.map((p) => p.slug);

  test('matching pieces in data order, hidden ones never, sold out last', () => {
    const [page] = pages([made('blue-things', { tags: ['blue'] })]);
    expect(page.collection.slug).toBe('blue-things');
    expect(slugs(page.pieces)).toEqual(['first', 'second', 'sold']);
  });
  test('the season rank of the catalogue decides the order, sold out still last', () => {
    const ranked = buildCatalog(products, taxonomy).map((p) => ({ ...p, seasonRank: p.slug === 'second' ? 0 : 1 }));
    expect(slugs(collectionPages([made('blue-things', { tags: ['blue'] })], products, ranked)[0].pieces)).toEqual(['second', 'first', 'sold']);
  });
  test('a collection with nothing to show has no page; the others keep the order of the file', () => {
    const list = [made('b', { tags: ['blue'] }), made('empty', { tags: ['secret'] }), made('a', { types: ['mats'] })];
    expect(pages(list).map((p) => p.collection.slug)).toEqual(['b', 'a']);
  });
  test('a collection of sold-out pieces only still has its page', () => {
    expect(pages([made('c', { tags: ['blue'] })], [products[0]])).toHaveLength(1);
  });
  test('a new product with the tag appears without a change to the collection', () => {
    const list = [made('c', { tags: ['blue'] })];
    expect(slugs(pages(list, [...products, piece('new-one', ['type:hats', 'blue'])])[0].pieces)).toContain('new-one');
  });
  test('an empty list gives no page', () => {
    expect(pages([])).toEqual([]);
  });
});
