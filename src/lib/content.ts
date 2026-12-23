/**
 * Content checks (F-2; CAT-1, CAT-4, NFR-6). Pure: no file access. The caller passes in
 * `imageExists`, so tests need no disk and the build script does the reading.
 * Rules: LLD-03 section 6.
 */
import { SLUG_MAX, SLUG_RE } from '../config/taxonomy.mjs';
import type { Collection } from './types';

export interface TaxonomyConfig {
  types: { slug: string; label: string }[];
  occasions: { slug: string; label: string }[];
}

export interface ContentError {
  slug: string;
  field: string;
  message: string;
  /** True when the product has no type:/occasion: tags at all (not yet tagged, task C-1). */
  legacy: boolean;
}

export interface AuditWarning {
  rule: 'no-occasion' | 'thin-facet' | 'overlap' | 'hidden' | 'only-listing';
  message: string;
  slug?: string;
  facet?: string;
  facets?: string[];
}

// Loose input: the JSON file is untrusted data, so every field is checked at run time.
type RawProduct = Record<string, any>;

/** Same values as `ProductStatus` and `LegacyProductStatus` in types.ts. */
const STATUSES = ['available', 'made-to-order', 'sold-out', 'hidden', 'made_to_order', 'sold_out'];
/** Same values as `ShippingClass` in types.ts (the product "size class"). */
const SHIPPING_CLASSES = ['standard', 'large'];
const THIN_FACET_MIN = 3;
const OVERLAP_MAX = 0.8;

const tagsOf = (p: RawProduct): string[] => (Array.isArray(p.tags) ? p.tags.filter((t) => typeof t === 'string') : []);
const slugsWithPrefix = (p: RawProduct, prefix: string): string[] =>
  tagsOf(p)
    .filter((t) => t.startsWith(prefix))
    .map((t) => t.slice(prefix.length));
const PREFIX_LIKE = /^\s*(type|occasion)\s*:/i;
const isHidden = (p: RawProduct) => p.status === 'hidden';

export function validateProducts(
  products: RawProduct[],
  taxonomy: TaxonomyConfig,
  imageExists: (file: string) => boolean,
): ContentError[] {
  const errors: ContentError[] = [];
  const typeSlugs = new Set(taxonomy.types.map((t) => t.slug));
  const occasionSlugs = new Set([...taxonomy.occasions.map((t) => t.slug), 'any']);
  const allSlugs = new Set(products.map((p) => p.slug));
  const seen = new Set<string>();

  for (const p of products) {
    const slug = typeof p.slug === 'string' && p.slug ? p.slug : '(no slug)';
    // Legacy = never tagged with the type:/occasion: scheme (only free tags or none), task C-1.
    // A malformed attempt (Type:rakhis, " type:rakhis", a string instead of a list) is NOT legacy.
    const tagsBroken = p.tags !== undefined && !Array.isArray(p.tags);
    const malformed = tagsOf(p).filter((t) => PREFIX_LIKE.test(t) && !/^(type|occasion):/.test(t));
    const legacy = !tagsBroken && malformed.length === 0 && !tagsOf(p).some((t) => t.startsWith('type:') || t.startsWith('occasion:'));
    const fail = (field: string, what: string, isLegacy = false) =>
      errors.push({ slug, field, message: `${slug}: ${field}: ${what}`, legacy: isLegacy });

    if (slug === '(no slug)') fail('slug', 'missing');
    else if (!SLUG_RE.test(slug) || slug.length > SLUG_MAX) fail('slug', `"${slug}" must be a-z, 0-9, hyphens, at most ${SLUG_MAX} characters`);
    if (seen.has(slug)) fail('slug', 'duplicate product slug');
    seen.add(slug);

    if (typeof p.name !== 'string' || !p.name.trim()) fail('name', 'missing');
    // 0 is refused: the site would quietly mark the piece sold out. Use null while the price is not set.
    if (p.price !== null && !(Number.isSafeInteger(p.price) && p.price > 0)) {
      const found = p.price === undefined ? 'missing; it' : JSON.stringify(p.price);
      fail('price', `${found} must be a whole number of rupees above 0, such as 149, or null when the price is not set yet`);
    }
    // Same rule as src/lib/pricing.ts, which refuses to sell a product that breaks it.
    const off = p.discountPercent;
    if (off !== undefined && off !== null && !(Number.isSafeInteger(off) && off >= 0 && off <= 99)) {
      fail('discountPercent', `${JSON.stringify(off)} must be a whole number from 1 to 99, such as 10, without quotes or a % sign; for no discount write 0 or leave it out`);
    }
    if (!STATUSES.includes(p.status)) fail('status', `"${p.status}" is not a known status`);
    if (p.shippingClass !== undefined && !SHIPPING_CLASSES.includes(p.shippingClass)) {
      fail('shippingClass', `"${p.shippingClass}" is not one of ${SHIPPING_CLASSES.join(', ')}`);
    }

    const checkImage = (field: string, f: unknown) => {
      if (typeof f !== 'string' || !f) fail(field, 'needs a non-empty file name');
      else if (f === '.' || f === '..' || /[\\/]/.test(f)) fail(field, `"${f}" must be a plain file name`);
      else if (!imageExists(f)) fail(field, `file "${f}" not found in public/images/products/ (names are case-sensitive)`);
    };
    checkImage('image', p.image);
    if (p.size !== undefined && (typeof p.size !== 'string' || !p.size.trim())) fail('size', 'must be text in quotes, such as "4 cm wide"');
    if (p.images !== undefined) {
      if (!Array.isArray(p.images)) fail('images', 'must be a list of file names');
      else for (const f of p.images) checkImage('images', f);
    }

    if (tagsBroken) fail('tags', 'must be a list of tags');
    for (const t of malformed) {
      const fixed = t.trim().replace(/\s*:\s*/, ':').toLowerCase();
      fail('tags', `"${t}" is not a valid tag; did you mean "${fixed}"?`);
    }

    const types = slugsWithPrefix(p, 'type:');
    if (types.length === 0) fail('tags', 'needs at least one type: tag (for example type:rakhis)', legacy);
    for (const t of types) if (!typeSlugs.has(t)) fail('tags', `unknown type "type:${t}" (not in taxonomy.mjs)`);
    for (const o of slugsWithPrefix(p, 'occasion:')) {
      if (!occasionSlugs.has(o)) fail('tags', `unknown occasion "occasion:${o}" (not in taxonomy.mjs)`);
    }

    if (p.includes !== undefined) {
      if (!Array.isArray(p.includes)) fail('includes', 'must be a list of product slugs');
      else {
        const once = new Set<unknown>();
        for (const inc of p.includes) {
          if (once.has(inc)) fail('includes', `"${inc}" is listed twice`);
          once.add(inc);
          if (inc === p.slug) fail('includes', 'a product cannot include itself');
          else if (!allSlugs.has(inc)) fail('includes', `unknown product "${inc}"`);
        }
      }
    }
  }

  // Cycles: A includes B includes A (DFS; each cycle reported once, on the product that starts it).
  const graph = new Map<string, string[]>();
  for (const p of products) if (Array.isArray(p.includes)) graph.set(p.slug, p.includes.filter((i: unknown) => typeof i === 'string' && i !== p.slug));
  const state = new Map<string, 1 | 2>();
  const visit = (node: string, path: string[]) => {
    state.set(node, 1);
    for (const next of graph.get(node) ?? []) {
      if (state.get(next) === 1) {
        const loop = [...path.slice(path.indexOf(next)), next].join(' -> ');
        errors.push({ slug: next, field: 'includes', message: `${next}: includes: cycle ${loop}`, legacy: false });
      } else if (!state.has(next) && graph.has(next)) visit(next, [...path, next]);
    }
    state.set(node, 2);
  };
  for (const node of graph.keys()) if (!state.has(node)) visit(node, [node]);
  return errors;
}

const matchesQuery = (p: RawProduct, q: Collection['query']): boolean => {
  const has = (prefix: string, wanted?: string[]) =>
    !wanted || wanted.length === 0 || slugsWithPrefix(p, prefix).some((s) => wanted.includes(s));
  const tags = tagsOf(p);
  return has('type:', q.types) && has('occasion:', q.occasions) && (!q.tags || q.tags.length === 0 || q.tags.some((t) => tags.includes(t)));
};

export function validateCollections(collections: Collection[], products: RawProduct[]): ContentError[] {
  const errors: ContentError[] = [];
  const visible = products.filter((p) => !isHidden(p));
  const seen = new Set<string>();
  for (const c of collections) {
    const slug = c.slug || '(no slug)';
    if (seen.has(slug)) errors.push({ slug, field: 'slug', message: `${slug}: slug: duplicate collection slug`, legacy: false });
    seen.add(slug);
    if (!visible.some((p) => matchesQuery(p, c.query ?? {}))) {
      errors.push({ slug, field: 'query', message: `${slug}: query: matches no visible product`, legacy: false });
    }
  }
  return errors;
}

export function auditProducts(products: RawProduct[], taxonomy: TaxonomyConfig): AuditWarning[] {
  const warnings: AuditWarning[] = [];
  const visible = products.filter((p) => !isHidden(p));

  for (const p of products) {
    if (isHidden(p)) warnings.push({ rule: 'hidden', slug: p.slug, message: `${p.slug} is hidden` });
    const occasions = slugsWithPrefix(p, 'occasion:');
    if (occasions.length === 0) {
      warnings.push({ rule: 'no-occasion', slug: p.slug, message: `${p.slug} has no occasion tag and no occasion:any, so it won't appear under any occasion filter` });
    }
    // Primary type page is the only listing: one type and no occasion tag. occasion:any counts
    // as a listing (LLD-03 section 3: those pieces appear under every occasion page).
    if (slugsWithPrefix(p, 'type:').length === 1 && occasions.length === 0 && !isHidden(p)) {
      warnings.push({ rule: 'only-listing', slug: p.slug, message: `${p.slug} is listed only on its primary type page` });
    }
  }

  const facets = [
    ...taxonomy.types.map((t) => `type:${t.slug}`),
    ...taxonomy.occasions.map((o) => `occasion:${o.slug}`),
  ];
  const members = new Map<string, Set<string>>();
  for (const f of facets) members.set(f, new Set(visible.filter((p) => tagsOf(p).includes(f)).map((p) => p.slug)));

  for (const f of facets) {
    const n = members.get(f)!.size;
    if (n < THIN_FACET_MIN) warnings.push({ rule: 'thin-facet', facet: f, message: `${f} has ${n} visible product(s); fewer than ${THIN_FACET_MIN}` });
  }
  for (let i = 0; i < facets.length; i++) {
    for (let j = i + 1; j < facets.length; j++) {
      const a = members.get(facets[i])!;
      const b = members.get(facets[j])!;
      const shared = [...a].filter((s) => b.has(s)).length;
      const union = a.size + b.size - shared;
      if (union === 0) continue;
      if (shared / union > OVERLAP_MAX) {
        warnings.push({
          rule: 'overlap',
          facets: [facets[i], facets[j]],
          message: `${facets[i]} and ${facets[j]} overlap ${Math.round((shared / union) * 100)}%`,
        });
      }
    }
  }
  return warnings;
}
