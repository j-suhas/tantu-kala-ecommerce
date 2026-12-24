import { describe, expect, it } from 'vitest';
import { promoBarText } from '../../src/components/campaign/promo';
import { collectionTiles, type TileEntry } from '../../src/components/home/tiles';
import { SETTINGS } from '../../src/config/settings.mjs';
import { SITE } from '../../src/config/site.mjs';
import { taxonomy } from '../../src/config/taxonomy.mjs';
import catalogue from '../../src/data/products.json';

const NOW = Date.parse('2026-12-24T12:00+05:30');
const tiers = SITE.coupons.autoOrderValue;
const fullPrice = { slug: 'fixture-full-price', name: 'Fixture', price: 500, image: 'x.jpg', status: 'made_to_order' };
const bar = (products: any[], coupons = tiers, settings: any = SETTINGS) => promoBarText(products, settings, coupons, NOW, '₹');

describe('the promo bar', () => {
  // Any products: a new full-price piece must never turn this red.
  const discounted = (catalogue as any[]).map((p) => ({ ...p, discountPercent: 10 }));

  it('is hidden while every piece has its own discount', () => {
    expect(bar(discounted)).toBeNull();
  });

  it('shows with one full-price piece, saying "or more" and no emoji', () => {
    const text = bar([...discounted, fullPrice])!;
    expect(text).toBe('Extra 20% OFF on ₹500 or more — auto-applied, no code needed');
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it.each([
    ['the cart gives another percentage', [{ minSubtotal: 500, percentOff: 15 }]],
    ['the cart has another minimum', [{ minSubtotal: 600, percentOff: 20 }]],
    ['the cart has a second step the settings lack', [...tiers, { minSubtotal: 1000, percentOff: 30 }]],
    ['the cart has no automatic offer', []],
  ])('is hidden when %s', (_name, coupons) => {
    expect(bar([fullPrice], coupons as typeof tiers)).toBeNull();
  });

  it('is hidden when the only full-price piece has no stock', () => {
    expect(bar([{ ...fullPrice, status: 'available', stock: 0 }])).toBeNull();
  });

  it('never counts a hidden piece', () => {
    expect(bar([{ ...fullPrice, status: 'hidden' }])).toBeNull();
  });
});

describe('home tiles', () => {
  const piece = (slug: string, types: string[], extra: Partial<TileEntry> = {}): TileEntry => ({
    slug,
    name: `Name of ${slug}`,
    image: `${slug}.jpg`,
    tags: types.map((t) => `type:${t}`),
    ...extra,
  });
  const tiles = (entries: TileEntry[]) => collectionTiles(entries, taxonomy.types);
  const types = (entries: TileEntry[]) => tiles(entries).map((t) => t.type);

  it('shows a type only when a piece of it has a photo', () => {
    expect(types([piece('a', ['rakhis'])])).toEqual(['rakhis']);
    expect(types([piece('a', ['rakhis']), piece('b', ['home-decor'])])).toEqual(['rakhis', 'home-decor']);
    expect(types([piece('b', ['jewellery'], { image: '' })])).toEqual([]);
  });

  it('keeps gifts and combos hidden until a piece says what it includes', () => {
    const gift = piece('g', ['gifts-combos']);
    expect(types([gift])).toEqual([]);
    expect(types([{ ...gift, includes: [] }])).toEqual([]);
    expect(types([{ ...gift, includes: ['a'] }])).toEqual(['gifts-combos']);
  });

  it('does not link to a gifts page that would not exist', () => {
    expect(types([piece('a', ['rakhis'], { includes: ['b'] })])).toEqual(['rakhis']);
  });

  it('gives each tile its own photo where it can', () => {
    const both = piece('a', ['rakhis', 'jewellery']);
    const other = piece('b', ['jewellery']);
    expect(tiles([both, other]).map((t) => t.entry.slug)).toEqual(['a', 'b']);
    expect(tiles([both]).map((t) => t.entry.slug)).toEqual(['a', 'a']);
  });

  it('uses the chosen photo and words, and the product name otherwise', () => {
    const chosen = piece('moti-bracelet-rakhi-terracotta', ['rakhis']);
    const [rakhis, jewellery] = tiles([piece('z', ['rakhis']), chosen, piece('j', ['jewellery'])]);
    expect(rakhis.entry.slug).toBe('moti-bracelet-rakhi-terracotta');
    expect(rakhis.blurb).toBe('Crochet rakhis, made to order');
    expect(jewellery).toMatchObject({ label: 'Jewellery', alt: 'Name of j', blurb: '' });
  });
});
