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
    const legacy = !tagsOf(p).some((t) => t.startsWith('type:') || t.startsWith('occasion:'));
    const fail = (field: string, what: string, isLegacy = false) =>
      errors.push({ slug, field, message: `${slug}: ${field}: ${what}`, legacy: isLegacy });

    if (slug === '(no slug)') fail('slug', 'missing');
    else if (!SLUG_RE.test(slug) || slug.length > SLUG_MAX) fail('slug', `"${slug}" must be a-z, 0-9, hyphens, at most ${SLUG_MAX} characters`);
    if (seen.has(slug)) fail('slug', 'duplicate product slug');
    seen.add(slug);

    if (typeof p.name !== 'string' || !p.name.trim()) fail('name', 'missing');
    if (p.price !== null && (typeof p.price !== 'number' || !(p.price >= 0))) fail('price', 'must be a number of rupees (0 or more) or null');
    if (!STATUSES.includes(p.status)) fail('status', `"${p.status}" is not a known status`);
    if (p.shippingClass !== undefined && !SHIPPING_CLASSES.includes(p.shippingClass)) {
      fail('shippingClass', `"${p.shippingClass}" is not one of ${SHIPPING_CLASSES.join(', ')}`);
    }

    if (typeof p.image !== 'string' || !p.image) fail('image', 'missing');
    else if (!imageExists(p.image)) fail('image', `file "${p.image}" not found in public/images/products/`);
    if (Array.isArray(p.images)) {
      for (const f of p.images) if (!imageExists(f)) fail('images', `file "${f}" not found in public/images/products/`);
    }

    const types = slugsWithPrefix(p, 'type:');
    if (types.length === 0) fail('tags', 'needs at least one type: tag (for example type:rakhis)', legacy);
    for (const t of types) if (!typeSlugs.has(t)) fail('tags', `unknown type "type:${t}" (not in taxonomy.mjs)`);
    for (const o of slugsWithPrefix(p, 'occasion:')) {
      if (!occasionSlugs.has(o)) fail('tags', `unknown occasion "occasion:${o}" (not in taxonomy.mjs)`);
    }

    if (Array.isArray(p.includes)) {
      for (const inc of p.includes) if (!allSlugs.has(inc)) fail('includes', `unknown product "${inc}"`);
    }
  }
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
    // Primary type page is the only listing: it has a type and no real occasion page.
    const realOccasions = occasions.filter((o) => o !== 'any');
    if (slugsWithPrefix(p, 'type:').length === 1 && realOccasions.length === 0 && !isHidden(p)) {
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
