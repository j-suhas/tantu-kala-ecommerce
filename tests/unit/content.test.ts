import { describe, expect, test } from 'vitest';
import { SLUG_MAX, SLUG_RE, taxonomy } from '../../src/config/taxonomy.mjs';
import { auditProducts, validateCollections, validateProducts } from '../../src/lib/content';

const always = () => true;

// Smallest valid product: only required fields (slug, name, price, image, status).
const minimal = (over: Record<string, unknown> = {}): any => ({
  slug: 'a-thing',
  name: 'A thing',
  price: 100,
  image: 'a-thing.jpg',
  status: 'available',
  tags: ['type:rakhis'],
  ...over,
});
const run = (products: any[], imageExists: (f: string) => boolean = always) =>
  validateProducts(products, taxonomy, imageExists);

describe('taxonomy config', () => {
  test('every slug obeys the slug rule and none repeats', () => {
    const all = [...taxonomy.types, ...taxonomy.occasions].map((t) => t.slug);
    for (const s of all) {
      expect(SLUG_RE.test(s)).toBe(true);
      expect(s.length).toBeLessThanOrEqual(SLUG_MAX);
    }
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('validateProducts: build fails on', () => {
  test('a minimal valid product passes', () => {
    expect(run([minimal()])).toEqual([]);
    const bare = { slug: 'x', name: 'X', price: null, image: 'x.jpg', status: 'sold_out', tags: ['type:rakhis'] };
    expect(run([bare])).toEqual([]);
  });

  test('a price of 0, or a price typed as text, fails (the site would silently sell it out)', () => {
    expect(run([minimal({ price: 0 })]).map((e) => e.field)).toEqual(['price']);
    expect(run([minimal({ price: '199' })]).map((e) => e.field)).toEqual(['price']);
    expect(run([minimal({ price: '₹199' })]).map((e) => e.field)).toEqual(['price']);
    expect(run([minimal({ price: 0 })])[0].message).toContain('null');
  });

  test('a price left out says it is missing', () => {
    const [found] = run([minimal({ price: undefined })]);
    expect(found.message).toMatch(/^a-thing: price: missing.*such as 149.*null/);
    expect(found.message).not.toContain('undefined');
  });

  test('a price with paise fails and says what to write', () => {
    const found = run([minimal({ price: 99.5 })]);
    expect(found.map((e) => e.field)).toEqual(['price']);
    expect(found[0].message).toMatch(/99\.5.*whole number.*such as 149/);
  });

  test('a product discount must be a whole number from 1 to 99, or none', () => {
    for (const discountPercent of [undefined, null, 0, 1, 10, 99]) {
      expect(run([minimal({ discountPercent })]), String(discountPercent)).toEqual([]);
    }
    for (const discountPercent of ['20', '20%', '', [20], true, false, {}, -5, 13.6, 100, 150, NaN]) {
      const found = run([minimal({ discountPercent })]);
      expect(found.map((e) => e.field), String(discountPercent)).toEqual(['discountPercent']);
      expect(found[0].legacy).toBe(false);
      expect(found[0].message).toMatch(/whole number from 1 to 99.*such as 10.*no discount/);
    }
  });

  test('a price of null (not set yet) still passes', () => {
    expect(run([minimal({ price: null, status: 'sold_out' })])).toEqual([]);
  });

  test('missing type: tag names slug and field', () => {
    const errs = run([minimal({ tags: ['occasion:diwali'] })]);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatchObject({ slug: 'a-thing', field: 'tags', legacy: false });
    expect(errs[0].message).toContain('a-thing');
  });

  test('a product with no tags field is flagged legacy', () => {
    const p = minimal();
    delete p.tags;
    const errs = run([p]);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatchObject({ slug: 'a-thing', field: 'tags', legacy: true });
  });

  test('a product with only free tags is flagged legacy', () => {
    const errs = run([minimal({ tags: ['evil-eye', 'navy'] })]);
    expect(errs[0]).toMatchObject({ field: 'tags', legacy: true });
  });

  test('unknown type slug', () => {
    const errs = run([minimal({ tags: ['type:rakhis', 'type:nope'] })]);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatchObject({ slug: 'a-thing', field: 'tags' });
    expect(errs[0].message).toContain('type:nope');
  });

  test('unknown occasion slug', () => {
    const errs = run([minimal({ tags: ['type:rakhis', 'occasion:eid'] })]);
    expect(errs).toHaveLength(1);
    expect(errs[0].message).toContain('occasion:eid');
  });

  test('occasion:any and free tags are allowed', () => {
    expect(run([minimal({ tags: ['type:rakhis', 'occasion:any', 'navy'] })])).toEqual([]);
  });

  test('duplicate slug', () => {
    const errs = run([minimal(), minimal()]);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatchObject({ slug: 'a-thing', field: 'slug' });
  });

  test('bad slug shape', () => {
    const errs = run([minimal({ slug: 'Bad Slug' })]);
    expect(errs.some((e) => e.field === 'slug')).toBe(true);
  });

  test('missing image file (main and gallery)', () => {
    const exists = (f: string) => ['a-thing.jpg', 'a-thing.webp'].includes(f);
    expect(run([minimal()], exists)).toEqual([]);
    const errs = run([minimal({ images: ['a-thing.jpg', 'gone.jpg'] })], exists);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatchObject({ slug: 'a-thing', field: 'images' });
    const main = run([minimal()], () => false);
    expect(main[0]).toMatchObject({ slug: 'a-thing', field: 'image' });
  });

  test('includes pointing to an unknown slug', () => {
    const combo = minimal({ slug: 'combo', includes: ['a-thing', 'ghost'], tags: ['type:gifts-combos'] });
    const errs = run([minimal(), combo]);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatchObject({ slug: 'combo', field: 'includes' });
    expect(errs[0].message).toContain('ghost');
  });

  test('size class must be a value types.ts defines', () => {
    expect(run([minimal({ shippingClass: 'large' })])).toEqual([]);
    const errs = run([minimal({ shippingClass: 'huge' })]);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatchObject({ slug: 'a-thing', field: 'shippingClass' });
  });

  test('required fields and status', () => {
    const errs = run([minimal({ name: '', status: 'weird' })]);
    expect(errs.map((e) => e.field).sort()).toEqual(['name', 'status']);
  });
});

describe('validateCollections', () => {
  const products = [minimal({ tags: ['type:rakhis', 'occasion:diwali'] })];
  test('a matching query passes', () => {
    const c = [{ slug: 'diwali', title: 'D', blurb: '', query: { occasions: ['diwali'] } }];
    expect(validateCollections(c as any, products)).toEqual([]);
  });
  test('a query with no match fails, naming the collection', () => {
    const c = [{ slug: 'empty', title: 'E', blurb: '', query: { types: ['car-decor'] } }];
    const errs = validateCollections(c as any, products);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatchObject({ slug: 'empty', field: 'query' });
  });
  test('hidden products do not count as a match', () => {
    const c = [{ slug: 'r', title: 'R', blurb: '', query: { types: ['rakhis'] } }];
    expect(validateCollections(c as any, [minimal({ status: 'hidden' })])).toHaveLength(1);
  });
});

describe('auditProducts (warnings)', () => {
  const rule = (ws: { rule: string }[], r: string) => ws.filter((w) => w.rule === r);
  const mk = (slug: string, tags: string[], over = {}) => minimal({ slug, tags, ...over });

  test('no occasion tag and no occasion:any', () => {
    const w = auditProducts([mk('a', ['type:rakhis']), mk('b', ['type:rakhis', 'occasion:any'])], taxonomy);
    expect(rule(w, 'no-occasion').map((x: any) => x.slug)).toEqual(['a']);
  });

  test('type or occasion with fewer than 3 visible products', () => {
    const ps = [
      mk('a', ['type:rakhis']),
      mk('b', ['type:rakhis']),
      mk('c', ['type:rakhis']),
      mk('d', ['type:jewellery'], { status: 'hidden' }),
    ];
    const w = rule(auditProducts(ps, taxonomy), 'thin-facet').map((x: any) => x.facet);
    expect(w).not.toContain('type:rakhis');
    expect(w).toContain('type:jewellery'); // only a hidden product
    expect(w).toContain('occasion:diwali'); // none at all
  });

  test('landing pages overlapping more than 80%', () => {
    const ps = [1, 2, 3, 4, 5].map((i) => mk('p' + i, ['type:rakhis', 'occasion:raksha-bandhan']));
    const w = rule(auditProducts(ps, taxonomy), 'overlap');
    expect(w).toHaveLength(1);
    expect((w[0] as any).facets.sort()).toEqual(['occasion:raksha-bandhan', 'type:rakhis']);
  });

  test('no overlap warning when pages differ', () => {
    const ps = [mk('a', ['type:rakhis', 'occasion:diwali']), mk('b', ['type:rakhis']), mk('c', ['type:rakhis'])];
    expect(rule(auditProducts(ps, taxonomy), 'overlap')).toEqual([]);
  });

  test('hidden products are listed', () => {
    const w = auditProducts([mk('h', ['type:rakhis'], { status: 'hidden' })], taxonomy);
    expect(rule(w, 'hidden').map((x: any) => x.slug)).toEqual(['h']);
  });

  test('primary type page would be the only listing', () => {
    const ps = [mk('only', ['type:rakhis']), mk('both', ['type:rakhis', 'occasion:diwali'])];
    const w = rule(auditProducts(ps, taxonomy), 'only-listing').map((x: any) => x.slug);
    expect(w).toEqual(['only']);
  });

  test('untagged legacy products do not crash the audit', () => {
    const p = minimal();
    delete p.tags;
    expect(() => auditProducts([p], taxonomy)).not.toThrow();
  });
});

describe('fix round 1', () => {
  const exact = (f: string) => ['a-thing.jpg', 'a-thing.webp', 'b.jpg', 'b.webp'].includes(f);
  const fields = (errs: any[]) => errs.map((e) => e.field);

  test('image names must be plain, non-empty strings; matching is exact (case-sensitive)', () => {
    for (const bad of ['..', '.', '', 5, null, 'sub/a-thing.jpg']) {
      const errs = run([minimal({ image: bad })], exact);
      expect(errs, String(bad)).toHaveLength(1);
      expect(errs[0]).toMatchObject({ slug: 'a-thing', field: 'image' });
    }
    expect(run([minimal({ image: 'A-Thing.JPG' })], exact)[0]).toMatchObject({ field: 'image' });
  });

  test('size: optional text; a number or blank is an error, not a silent gap', () => {
    expect(run([minimal({ size: '4 cm wide' })])).toEqual([]);
    for (const size of [8, '', '  ']) expect(run([minimal({ size })])[0]).toMatchObject({ field: 'size' });
  });

  test('gallery images: bad entries error without crashing', () => {
    for (const bad of ['', 5, null, '..', 'B.jpg']) {
      const errs = run([minimal({ images: [bad] })], exact);
      expect(errs, String(bad)).toHaveLength(1);
      expect(errs[0]).toMatchObject({ slug: 'a-thing', field: 'images' });
    }
    expect(run([minimal({ images: 'b.jpg' })], exact)[0]).toMatchObject({ field: 'images' });
  });

  test('malformed prefixes are real errors, not legacy', () => {
    for (const tag of ['Type:rakhis', ' type:rakhis', 'type :rakhis', 'OCCASION:diwali']) {
      const errs = run([minimal({ tags: [tag] })]);
      const bad = errs.find((e) => e.message.includes('did you mean'));
      expect(bad, tag).toBeDefined();
      expect(errs.every((e) => e.legacy === false), tag).toBe(true);
    }
    expect(run([minimal({ tags: ['Type:rakhis'] })])[0].message).toContain('"type:rakhis"');
  });

  test('tags present but not a list is a non-legacy error', () => {
    const errs = run([minimal({ tags: 'type:rakhis' })]);
    expect(errs.length).toBeGreaterThan(0);
    expect(errs.every((e) => e.legacy === false)).toBe(true);
    expect(fields(errs)).toContain('tags');
  });

  test('includes: self, cycle, non-array, duplicates; empty list is fine', () => {
    const combo = (slug: string, includes: unknown) => minimal({ slug, includes, tags: ['type:gifts-combos'] });
    expect(run([minimal(), combo('c', [])])).toEqual([]);
    expect(run([combo('c', ['c'])])[0]).toMatchObject({ slug: 'c', field: 'includes' });
    const cyc = run([combo('a', ['b']), combo('b', ['a'])]);
    expect(cyc).toHaveLength(1);
    expect(cyc[0].message).toContain('cycle');
    expect(run([combo('c', 'a-thing'), minimal()])[0]).toMatchObject({ slug: 'c', field: 'includes' });
    const dup = run([minimal(), combo('c', ['a-thing', 'a-thing'])]);
    expect(dup).toHaveLength(1);
    expect(dup[0].message).toContain('twice');
  });

  test('occasion:any counts as a listing, so not "only listing"', () => {
    const w = auditProducts([{ ...minimal(), tags: ['type:rakhis', 'occasion:any'] }], taxonomy);
    expect(w.filter((x) => x.rule === 'only-listing')).toEqual([]);
  });

  test('taxonomy slugs avoid reserved prefixes', () => {
    const all = [...taxonomy.types, ...taxonomy.occasions].map((t) => t.slug);
    for (const reserved of ['hi', 'mr', 'api', 'admin']) expect(all).not.toContain(reserved);
  });
});
