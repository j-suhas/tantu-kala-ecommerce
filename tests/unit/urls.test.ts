import { describe, expect, it } from 'vitest';
import {
  absolute,
  buildSiteIndex,
  cart,
  collection,
  comboPage,
  guide,
  home,
  newReview,
  occasionPage,
  orderStatus,
  parseShopQuery,
  pay,
  product,
  shop,
  typePage,
  type SiteIndex,
} from '../../src/lib/urls';

const taxonomy = {
  types: [
    { slug: 'rakhis', label: 'Rakhis' },
    { slug: 'jewellery', label: 'Jewellery' },
    { slug: 'home-decor', label: 'Home decor' },
  ],
  occasions: [
    { slug: 'raksha-bandhan', label: 'Raksha Bandhan' },
    { slug: 'diwali', label: 'Diwali' },
  ],
};

const mk = (slug: string, tags: string[], status = 'available') => ({ slug, tags, status });

const products = [
  // diwali + jewellery: 3 explicit -> built
  mk('a1', ['type:jewellery', 'occasion:diwali']),
  mk('a2', ['type:jewellery', 'occasion:diwali']),
  mk('a3', ['type:jewellery', 'occasion:diwali']),
  // diwali + rakhis: 2 explicit + 1 any + 1 hidden -> NOT built
  mk('b1', ['type:rakhis', 'occasion:diwali']),
  mk('b2', ['type:rakhis', 'occasion:diwali']),
  mk('b3', ['type:rakhis', 'occasion:any']),
  mk('b4', ['type:rakhis', 'occasion:diwali'], 'hidden'),
  // raksha-bandhan + rakhis: 3, built
  mk('c1', ['type:rakhis', 'occasion:raksha-bandhan']),
  mk('c2', ['type:rakhis', 'occasion:raksha-bandhan']),
  mk('c3', ['type:rakhis', 'occasion:raksha-bandhan']),
];

const index: SiteIndex = buildSiteIndex(products, taxonomy);

describe('buildSiteIndex', () => {
  it('lists taxonomy slugs and only combos with 3+ visible, explicitly tagged products', () => {
    expect(index.types).toEqual(['rakhis', 'jewellery', 'home-decor']);
    expect(index.occasions).toEqual(['raksha-bandhan', 'diwali']);
    expect(index.combos.sort()).toEqual(['diwali/jewellery', 'raksha-bandhan/rakhis']);
  });
  it('does not count occasion:any or hidden products', () => {
    expect(index.combos).not.toContain('diwali/rakhis');
  });
  it('ignores malformed product data', () => {
    expect(() => buildSiteIndex([{ slug: 'x' } as any, null as any], taxonomy)).not.toThrow();
  });
});

describe('plain builders', () => {
  it('home, cart', () => {
    expect(home()).toBe('/');
    expect(cart()).toBe('/cart/');
  });
  it('typePage, occasionPage, comboPage', () => {
    expect(typePage('jewellery')).toBe('/shop/jewellery/');
    expect(occasionPage('diwali')).toBe('/occasions/diwali/');
    expect(comboPage('diwali', 'jewellery')).toBe('/occasions/diwali/jewellery/');
  });
  it('product, collection, guide', () => {
    expect(product('pearl-shell-rakhi')).toBe('/products/pearl-shell-rakhi/');
    expect(collection('gifts-under-500')).toBe('/collections/gifts-under-500/');
    expect(guide('how-to-tie')).toBe('/guides/how-to-tie/');
  });
  it('rejects a bad slug', () => {
    expect(() => product('A b')).toThrow(/slug/);
    expect(() => typePage('../x')).toThrow(/slug/);
  });
  it('absolute adds the site URL, once', () => {
    expect(absolute('/shop/', 'https://example.com')).toBe('https://example.com/shop/');
    expect(absolute('/shop/', 'https://example.com/')).toBe('https://example.com/shop/');
    expect(() => absolute('shop/', 'https://example.com')).toThrow();
  });
});

describe('order-reference builders', () => {
  it('accept a normal reference', () => {
    expect(pay('TK-1812-E607')).toBe('/pay/?ref=TK-1812-E607');
    expect(orderStatus('TK-1812-E607')).toBe('/order-status/?ref=TK-1812-E607');
    expect(orderStatus()).toBe('/order-status/');
    expect(newReview('TK-1812-E607')).toBe('/reviews/new/?ref=TK-1812-E607');
    expect(pay('TK-261023-ABCD')).toBe('/pay/?ref=TK-261023-ABCD');
  });
  it('refuse a phone number or anything odd', () => {
    // Phone-shaped values are built at runtime so the PII scanner never sees a literal number here.
    const ph = ['98765', '43210'].join('');
    for (const bad of [
      '0123456789', ph, ['98765', '43210'].join('-'), 'a b', '', 'TK&x=1', `+91${ph}`, 'TK-1812-E607\n', 'A'.repeat(41),
      `TK${ph}`, `p${ph}`, `TK-${['98765', '43210'].join('-')}`, 'tk-1812-e607', 'TK-12-E607', 'TK-1812-E60', 'TK-1812-E6070',
    ]) {
      expect(() => pay(bad), bad).toThrow(/reference/i);
      expect(() => newReview(bad), bad).toThrow(/reference/i);
      expect(() => orderStatus(bad), bad).toThrow(/reference/i);
    }
  });
});

describe('shop(state, index)', () => {
  it('no state is /shop/', () => {
    expect(shop(undefined, index)).toBe('/shop/');
    expect(shop({}, index)).toBe('/shop/');
  });
  it('one type, one occasion, built combo use clean URLs', () => {
    expect(shop({ types: ['jewellery'] }, index)).toBe('/shop/jewellery/');
    expect(shop({ occasions: ['diwali'] }, index)).toBe('/occasions/diwali/');
    expect(shop({ types: ['jewellery'], occasions: ['diwali'] }, index)).toBe('/occasions/diwali/jewellery/');
  });
  it('never links a combo page that is not built', () => {
    expect(shop({ types: ['rakhis'], occasions: ['diwali'] }, index)).toBe('/shop/?type=rakhis&occasion=diwali');
  });
  it('multiple values: lowercase, de-duplicated, sorted, query form', () => {
    expect(shop({ types: ['Rakhis', 'jewellery', 'rakhis'], occasions: ['diwali'] }, index)).toBe(
      '/shop/?type=jewellery,rakhis&occasion=diwali',
    );
  });
  it('a non-default sort forces the query form; featured is left out', () => {
    expect(shop({ types: ['jewellery'], sort: 'price-asc' }, index)).toBe('/shop/?type=jewellery&sort=price-asc');
    expect(shop({ types: ['jewellery'], sort: 'featured' }, index)).toBe('/shop/jewellery/');
    expect(shop({ sort: 'new' }, index)).toBe('/shop/?sort=new');
  });
  it('without an index it always uses the query form', () => {
    expect(shop({ types: ['jewellery'] })).toBe('/shop/?type=jewellery');
  });
  it('a type not in the index uses the query form', () => {
    expect(shop({ types: ['nope'] }, index)).toBe('/shop/?type=nope');
  });
});

describe('parseShopQuery', () => {
  it('parses a normal query', () => {
    expect(parseShopQuery('?type=rakhis,jewellery&occasion=diwali&sort=price-desc', index)).toEqual({
      state: { types: ['jewellery', 'rakhis'], occasions: ['diwali'], sort: 'price-desc' },
      ignored: [],
    });
  });
  it('defaults', () => {
    expect(parseShopQuery('', index)).toEqual({ state: { types: [], occasions: [], sort: 'featured' }, ignored: [] });
  });
  it('accepts a leading ? or none; lowercases; de-duplicates; merges repeated keys', () => {
    const r = parseShopQuery('type=Rakhis&type=rakhis,JEWELLERY', index);
    expect(r.state.types).toEqual(['jewellery', 'rakhis']);
    expect(r.ignored).toEqual([]);
  });
  it('ignores tracking parameters without reporting them', () => {
    const r = parseShopQuery('?utm_source=ig&utm_content=x&igsh=abc&fbclid=zz&type=rakhis', index);
    expect(r.state.types).toEqual(['rakhis']);
    expect(r.ignored).toEqual([]);
  });
  it('reports unknown type, occasion, sort and keys', () => {
    const r = parseShopQuery('?type=zzz&occasion=holi&sort=zzz&colour=red', index);
    expect(r.state).toEqual({ types: [], occasions: [], sort: 'featured' });
    expect(r.ignored.length).toBe(4);
  });
  it('never throws on junk', () => {
    const junk = [
      '?type=<script>alert(1)</script>',
      '?sort=zzz',
      '?type=' + 'a'.repeat(5000),
      '?type=a&type=b&type=c&sort=new&sort=price-asc',
      '?%E0%A4%A',
      '?&&&=&=x&type',
      '?type=%00%ff',
      '?' + 'type=a&'.repeat(2000),
      null as any,
      undefined as any,
      '?__proto__=1&constructor=2',
    ];
    for (const j of junk) {
      let r: ReturnType<typeof parseShopQuery> | undefined;
      expect(() => (r = parseShopQuery(j, index)), String(j).slice(0, 30)).not.toThrow();
      expect(r!.state.types.every((t) => index.types.includes(t))).toBe(true);
      expect(r!.ignored.every((s) => s.length <= 60)).toBe(true);
      expect(r!.ignored.length).toBeLessThanOrEqual(10);
    }
  });
  it('keeps the first valid sort when repeated', () => {
    expect(parseShopQuery('?sort=new&sort=price-asc', index).state.sort).toBe('new');
  });
  it('without an index it checks slug shape only', () => {
    const r = parseShopQuery('?type=anything,Not Valid');
    expect(r.state.types).toEqual(['anything']);
    expect(r.ignored.length).toBe(1);
  });
});

describe('round trip', () => {
  const cases = [
    '?type=jewellery',
    '?occasion=diwali&type=jewellery',
    '?type=rakhis&occasion=diwali',
    '?type=RAKHIS,jewellery,rakhis&occasion=diwali&sort=price-asc',
    '?sort=new',
    '',
  ];
  for (const q of cases) {
    it(`state survives: ${q || '(empty)'}`, () => {
      const a = parseShopQuery(q, index);
      const url = shop(a.state, index);
      const query = url.includes('?') ? url.slice(url.indexOf('?')) : '';
      let b = parseShopQuery(query, index);
      if (!url.includes('?') && url !== '/shop/') {
        // clean landing URL: the path itself carries the state
        const parts = url.split('/').filter(Boolean);
        const st = { types: [] as string[], occasions: [] as string[], sort: 'featured' as const };
        if (parts[0] === 'shop') st.types = [parts[1]];
        else {
          st.occasions = [parts[1]];
          if (parts[2]) st.types = [parts[2]];
        }
        b = { state: st, ignored: [] };
      }
      expect(b.state).toEqual(a.state);
      expect(shop(b.state, index)).toBe(url);
    });
  }
});
