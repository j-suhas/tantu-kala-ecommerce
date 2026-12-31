import { describe, expect, it } from 'vitest';
import { buildCatalog, type ProductSummary } from '../../src/lib/catalog';
import {
  applyFilters,
  canSortNew,
  chipCounts,
  emptyState,
  groupForOccasion,
  isChipDisabled,
  matchProduct,
  sortProducts,
} from '../../src/lib/filters';
import { buildSiteIndex, parseShopQuery, shop, type ShopState } from '../../src/lib/urls';
import { taxonomy as realTaxonomy } from '../../src/config/taxonomy.mjs';
import realProducts from '../../src/data/products.json';
import fixture from '../fixtures/catalog-fixture.json';

const taxonomy = {
  types: [{ slug: 'rakhis' }, { slug: 'jewellery' }, { slug: 'home-decor' }],
  occasions: [{ slug: 'raksha-bandhan' }, { slug: 'navratri' }, { slug: 'diwali' }],
};
const catalog = buildCatalog(fixture, taxonomy);
const idx = { types: taxonomy.types.map((t) => t.slug), occasions: taxonomy.occasions.map((o) => o.slug) };
const st = (s: Partial<ShopState> = {}): ShopState => ({ types: [], occasions: [], sort: 'featured', ...s });
const slugs = (l: ProductSummary[]) => l.map((p) => p.slug);

describe('CX-4 cases', () => {
  it('case 1: several occasions combine with any-of, not AND', () => {
    const r = applyFilters(catalog, st({ occasions: ['diwali', 'navratri'] }));
    expect(slugs(r)).toEqual([
      'diwali-navratri-jewel', 'any-decor', 'navratri-rakhi', 'diwali-rakhi', 'sold-jewel', 'cheap-any-sold',
    ]);
    expect(slugs(r).filter((s) => s === 'diwali-navratri-jewel')).toHaveLength(1);
  });

  it('case 2: type and occasion both must match; counts show what each extra choice gives', () => {
    const state = st({ types: ['jewellery'], occasions: ['diwali'] });
    expect(slugs(applyFilters(catalog, state))).toEqual(['diwali-navratri-jewel', 'sold-jewel']);
    const c = chipCounts(catalog, st({ types: ['jewellery'] }), idx);
    expect(c.occasions.diwali).toBe(2);
    expect(c.occasions.navratri).toBe(1);
  });

  it('case 3: a product with missing or wrong tags is still in the unfiltered list', () => {
    const odd = buildCatalog(
      [{ slug: 'odd', name: 'Odd', price: 10, image: 'o.jpg', status: 'available', tags: ['type:jewelry'] }],
      taxonomy,
    );
    expect(slugs(applyFilters(odd, st()))).toEqual(['odd']);
    expect(slugs(applyFilters(odd, st({ types: ['jewellery'] })))).toEqual([]);
  });

  it('case 4: occasion:any pieces appear under every occasion, in their own group; untagged ones do not', () => {
    for (const o of ['diwali', 'navratri', 'raksha-bandhan']) {
      const r = applyFilters(catalog, st({ occasions: [o] }));
      expect(slugs(r)).toContain('any-decor');
      expect(slugs(r)).not.toContain('plain-decor');
      expect(slugs(groupForOccasion(r, st({ occasions: [o] })).also)).toContain('any-decor');
    }
    expect(slugs(applyFilters(catalog, st()))).toContain('plain-decor');
  });

  it('case 5: sold-out stays visible and is last; hidden never appears', () => {
    const r = slugs(applyFilters(catalog, st()));
    expect(r).toContain('sold-jewel');
    expect(r).not.toContain('hidden-rakhi');
    expect(r.slice(-2)).toEqual(['sold-jewel', 'cheap-any-sold']);
  });

  it('case 6: a product added to the file shows up in listings and counts with no other change', () => {
    const added = { slug: 'fresh', name: 'Fresh', price: 99, image: 'f.jpg', status: 'available', tags: ['type:jewellery', 'occasion:diwali'] };
    const next = buildCatalog([...fixture, added], taxonomy);
    expect(slugs(applyFilters(next, st({ types: ['jewellery'], occasions: ['diwali'] })))).toContain('fresh');
    expect(chipCounts(next, st(), idx).types.jewellery).toBe(chipCounts(catalog, st(), idx).types.jewellery + 1);
  });
});

describe('matchProduct', () => {
  it('empty state matches everything', () => {
    expect(catalog.every((p) => matchProduct(p, st()))).toBe(true);
  });
  it('within a group any-of, across groups both', () => {
    const jewel = catalog.find((p) => p.slug === 'diwali-navratri-jewel')!;
    expect(matchProduct(jewel, st({ types: ['rakhis', 'jewellery'] }))).toBe(true);
    expect(matchProduct(jewel, st({ types: ['rakhis'] }))).toBe(false);
    expect(matchProduct(jewel, st({ types: ['jewellery'], occasions: ['raksha-bandhan'] }))).toBe(false);
  });
});

describe('chipCounts', () => {
  it('counts with no filter', () => {
    const c = chipCounts(catalog, st(), idx);
    expect(c.types).toEqual({ rakhis: 3, jewellery: 2, 'home-decor': 2 });
    expect(c.occasions).toEqual({ 'raksha-bandhan': 2, navratri: 4, diwali: 5 });
  });
  it('type counts respect the chosen occasion, occasion counts respect the chosen type', () => {
    const c = chipCounts(catalog, st({ occasions: ['diwali'] }), idx);
    expect(c.types).toEqual({ rakhis: 2, jewellery: 2, 'home-decor': 1 });
    const d = chipCounts(catalog, st({ types: ['rakhis'] }), idx);
    expect(d.occasions).toEqual({ 'raksha-bandhan': 1, navratri: 2, diwali: 2 });
  });
  it('a chip with zero count is disabled unless it is already selected', () => {
    const state = st({ types: ['jewellery'] });
    const c = chipCounts(catalog, state, idx);
    expect(c.occasions['raksha-bandhan']).toBe(0);
    expect(isChipDisabled(c, 'occasion', 'raksha-bandhan', state)).toBe(true);
    expect(isChipDisabled(c, 'occasion', 'diwali', state)).toBe(false);
    expect(isChipDisabled(c, 'type', 'jewellery', state)).toBe(false);
    const stuck = st({ types: ['jewellery'], occasions: ['raksha-bandhan'] });
    expect(isChipDisabled(chipCounts(catalog, stuck, idx), 'occasion', 'raksha-bandhan', stuck)).toBe(false);
  });
});

describe('sortProducts', () => {
  const order = (sort: ShopState['sort']) => slugs(sortProducts(catalog, sort));
  it('featured keeps file order, sold-out last', () => {
    expect(order('featured')).toEqual(['diwali-navratri-jewel', 'any-decor', 'plain-decor', 'navratri-rakhi', 'diwali-rakhi', 'sold-jewel', 'cheap-any-sold']);
  });
  it('price-asc by payable, sold-out last', () => {
    expect(order('price-asc')).toEqual(['plain-decor', 'navratri-rakhi', 'any-decor', 'diwali-rakhi', 'diwali-navratri-jewel', 'cheap-any-sold', 'sold-jewel']);
  });
  it('price-desc by payable, sold-out last', () => {
    expect(order('price-desc')).toEqual(['diwali-navratri-jewel', 'diwali-rakhi', 'any-decor', 'navratri-rakhi', 'plain-decor', 'sold-jewel', 'cheap-any-sold']);
  });
  it('new: newest first, undated after dated, sold-out last', () => {
    expect(order('new')).toEqual(['any-decor', 'diwali-navratri-jewel', 'plain-decor', 'navratri-rakhi', 'diwali-rakhi', 'sold-jewel', 'cheap-any-sold']);
  });
  it('ties keep featured order and sorting is stable and does not mutate', () => {
    const twins = buildCatalog(
      ['a', 'b', 'c'].map((s) => ({ slug: s, name: s, price: 100, image: 'x.jpg', status: 'available', tags: [] })),
      taxonomy,
    ).reverse();
    expect(slugs(sortProducts(twins, 'price-asc'))).toEqual(['a', 'b', 'c']);
    expect(slugs(twins)).toEqual(['c', 'b', 'a']);
  });
  it('canSortNew only when some product has a date', () => {
    expect(canSortNew(catalog)).toBe(true);
    expect(canSortNew(catalog.map(({ addedOn, ...p }) => p))).toBe(false);
  });
  it('applyFilters filters then sorts', () => {
    const r = applyFilters(catalog, st({ types: ['rakhis'], sort: 'price-desc' }));
    expect(slugs(r)).toEqual(['diwali-rakhi', 'navratri-rakhi', 'cheap-any-sold']);
  });
});

describe('groupForOccasion', () => {
  it('no occasion chosen: everything in main', () => {
    const r = applyFilters(catalog, st());
    const g = groupForOccasion(r, st());
    expect(g.main).toEqual(r);
    expect(g.also).toEqual([]);
  });
  it('occasion-tagged first, then the any group; order kept', () => {
    const state = st({ occasions: ['diwali'] });
    const g = groupForOccasion(applyFilters(catalog, state), state);
    expect(slugs(g.main)).toEqual(['diwali-navratri-jewel', 'diwali-rakhi', 'sold-jewel']);
    expect(slugs(g.also)).toEqual(['any-decor', 'cheap-any-sold']);
  });
});

describe('emptyState', () => {
  const state = st({ types: ['jewellery'], occasions: ['raksha-bandhan'] });
  it('offers one removal per active filter value with its count, clear all and custom order', () => {
    expect(applyFilters(catalog, state)).toEqual([]);
    const e = emptyState(state, catalog);
    expect(e.suggestions).toEqual([
      { kind: 'type', slug: 'jewellery', count: 2, state: st({ occasions: ['raksha-bandhan'] }) },
      { kind: 'occasion', slug: 'raksha-bandhan', count: 2, state: st({ types: ['jewellery'] }) },
    ]);
    expect(e.clearAll).toEqual({ count: 7, state: st() });
    expect(e.customOrder).toBe(true);
  });
  it('keeps the chosen sort in suggestion states', () => {
    const e = emptyState({ ...state, sort: 'price-asc' }, catalog);
    expect(e.suggestions.every((s) => s.state.sort === 'price-asc')).toBe(true);
    expect(e.clearAll.state.sort).toBe('price-asc');
  });
});

describe('URL round trip', () => {
  const siteIndex = buildSiteIndex(fixture, taxonomy);
  const states = [
    st(),
    st({ types: ['jewellery'] }),
    st({ occasions: ['diwali', 'navratri'], sort: 'price-asc' }),
    st({ types: ['home-decor', 'rakhis'], occasions: ['diwali'], sort: 'new' }),
  ];
  it.each(states.map((s, i) => [i, s] as const))('state %i survives shop() then parseShopQuery()', (_i, state) => {
    const url = shop(state);
    const search = url.includes('?') ? url.slice(url.indexOf('?')) : '';
    const parsed = parseShopQuery(search, siteIndex);
    expect(parsed.ignored).toEqual([]);
    expect(parsed.state).toEqual(state);
    expect(slugs(applyFilters(catalog, parsed.state))).toEqual(slugs(applyFilters(catalog, state)));
  });
});

describe('the product file of the shop', () => {
  // Counted here, straight from the file, so any catalogue passes: only a wrong count by the code turns this red.
  const listed = (realProducts as Record<string, any>[]).filter((p) => String(p.status ?? '').toLowerCase() !== 'hidden');
  const tagged = (...tags: string[]) => listed.filter((p) => tags.some((t) => (p.tags ?? []).includes(t)));
  const real = buildCatalog(realProducts as Record<string, any>[], realTaxonomy);
  const index = { types: realTaxonomy.types.map((t) => t.slug), occasions: realTaxonomy.occasions.map((o) => o.slug) };

  it('lists every piece that is not hidden, once', () => {
    expect(real.map((p) => p.slug).sort()).toEqual(listed.map((p) => p.slug.trim()).sort());
  });

  it('counts each type and occasion as the tags in the file say', () => {
    const c = chipCounts(real, st(), index);
    for (const t of index.types) {
      expect(c.types[t], `type ${t}`).toBe(tagged(`type:${t}`).length);
      expect(applyFilters(real, st({ types: [t] })), `filter ${t}`).toHaveLength(tagged(`type:${t}`).length);
    }
    for (const o of index.occasions) {
      expect(c.occasions[o], `occasion ${o}`).toBe(tagged(`occasion:${o}`, 'occasion:any').length);
    }
  });
});
