// L1-4 (CAT-8): collections are saved tag queries. Every product here is made up.
import { describe, expect, test } from 'vitest';
import { collectionPages, collectionProblems, matchesCollection } from '../../src/lib/collections';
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

describe('the build check of the collection file', () => {
  const products = [
    piece('a', ['type:hats', 'occasion:spring-fair', 'blue']),
    piece('b', ['type:hats', 'occasion:spring-fair', 'moss']),
    piece('c', ['type:mats', 'occasion:any', 'moss', 'tall']),
    piece('d', ['type:mats', 'occasion:lamp-week', 'red']),
    piece('gone', ['type:mats', 'secret'], { status: ' Hidden ' }),
  ];
  const check = (list: unknown) => collectionProblems(list, { taxonomy, products });
  const good = made('blue-things', { tags: ['blue'] });
  /** The one problem a list gives. */
  const problem = (list: unknown) => {
    const { problems } = check(list);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('src/config/collections.mjs');
    return problems[0];
  };
  const withQuery = (query: unknown) => [{ ...good, query }];

  test('an empty list and a good list pass without a word', () => {
    expect(check([])).toEqual({ problems: [], warnings: [] });
    expect(check([good, made('two', { tags: ['blue', 'red'] }), made('three', { types: ['hats'], tags: ['moss'] })])).toEqual({
      problems: [],
      warnings: [],
    });
  });
  test('the list itself is missing or not a list', () => {
    for (const list of [undefined, {}, 'x']) expect(problem(list)).toContain('export const COLLECTIONS = [];');
  });
  test('an entry that is not a group, also the hole of a doubled comma', () => {
    expect(problem(['x'])).toContain('collection number 1');
    expect(problem([good, , made('two', { tags: ['blue'] })])).toContain('collection number 2');
  });
  test('slug: missing, badly written, used twice', () => {
    expect(problem([{ ...good, slug: undefined }])).toContain('collection number 1: slug is missing');
    for (const slug of ['Blue Things', 'a/b', 'x'.repeat(61)]) expect(problem([{ ...good, slug }])).toContain('small letters, numbers and hyphens');
    expect(problem([good, good])).toContain('collection "blue-things": another collection already has this slug');
  });
  test('title and blurb must be there', () => {
    expect(problem([{ ...good, title: '  ' }])).toContain('title is missing');
    expect(problem([{ ...good, blurb: undefined }])).toContain('blurb is missing');
  });
  test('a field with a typing slip is an error, in the entry and in the query', () => {
    expect(problem([{ ...good, subtitle: 'x' }])).toContain('remove "subtitle". An entry has only slug, title, blurb, query');
    expect(problem(withQuery({ tags: ['blue'], type: ['mats'] }))).toContain('remove "type" from query. A query has only types, occasions, tags');
  });
  test('query: missing, or with nothing in it', () => {
    for (const query of [undefined, 'blue', []]) expect(problem(withQuery(query))).toContain('query is missing');
    expect(problem(withQuery({}))).toContain('the query is empty');
  });
  test('each query field is a list of texts in quotes', () => {
    for (const tags of ['blue', [], ['blue', 7], ['blue', ' '], ['blue', , 'blue']]) {
      expect(problem(withQuery({ tags })), JSON.stringify(tags)).toContain('tags must be a list');
    }
  });
  test('unknown type and occasion', () => {
    expect(problem(withQuery({ types: ['hat'], tags: ['blue'] }))).toContain('"hat" is not a type. Write one of "hats", "mats"');
    expect(problem(withQuery({ occasions: ['any'] }))).toContain('"any" is not an occasion. Write one of "spring-fair", "lamp-week"');
  });
  test('a type or occasion written among the tags is sent to its own field', () => {
    expect(problem(withQuery({ tags: ['type:hats'] }))).toContain("write types: ['hats'] instead of the tag \"type:hats\"");
    expect(problem(withQuery({ tags: ['occasion:spring-fair'] }))).toContain("write occasions: ['spring-fair']");
    expect(problem(withQuery({ tags: ['occasion:any'] }))).toContain('"occasion:any" cannot be used');
  });
  test('tags that no product has', () => {
    expect(problem(withQuery({ tags: ['bleu'] }))).toContain('no product has the tag "bleu"');
    const some = check(withQuery({ tags: ['blue', 'bleu'] }));
    expect(some.problems).toEqual([]);
    expect(some.warnings).toHaveLength(1);
    expect(some.warnings[0]).toContain('no product has the tag "bleu"');
  });
  test('one type and nothing else is the type page again', () => {
    for (const types of [['hats'], ['hats', 'hats']]) expect(problem(withQuery({ types }))).toContain('/shop/hats/');
  });
  test.each([
    ['the type page', { types: ['hats'], occasions: ['spring-fair'] }, '/shop/hats/'],
    ['the festival page, everyday pieces included', { tags: ['blue', 'moss'] }, '/occasions/spring-fair/'],
    ['the whole shop', { types: ['hats', 'mats'] }, '/shop/'],
  ])('the same pieces as %s is a warning', (_, query, address) => {
    const { problems, warnings } = check(withQuery(query));
    expect(problems).toEqual([]);
    expect(warnings).toEqual([expect.stringContaining(`the same pieces as ${address} today`)]);
  });
  test('the same pieces as an earlier collection is a warning for the later one', () => {
    const { problems, warnings } = check([good, made('again', { types: ['hats'], tags: ['blue'] })]);
    expect(problems).toEqual([]);
    expect(warnings).toEqual([expect.stringContaining('collection "again" shows exactly the same pieces as /collections/blue-things/ today')]);
  });
  test('no visible match is a warning, not an error', () => {
    for (const query of [{ tags: ['secret'] }, { types: ['hats'], occasions: ['lamp-week'] }]) {
      const { problems, warnings } = check(withQuery(query));
      expect(problems).toEqual([]);
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain('collection "blue-things" matches no piece the shop shows, so it has no page');
    }
  });
});
