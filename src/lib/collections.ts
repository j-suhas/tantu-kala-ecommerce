/**
 * Collections: saved tag queries (L1-4, CAT-8). Pure: no file access, no DOM. The list is in
 * `src/config/collections.mjs`.
 *
 * Only types are imported from catalog.ts, so this file also runs in the content check of the build.
 */
import type { ProductSummary } from './catalog';
import type { Collection, CollectionQuery } from './types';
import { sortProducts } from './filters.ts';

/** A product as the product file has it; only these two fields are read, both untrusted. */
type Tagged = { slug?: unknown; tags?: unknown };

export interface CollectionPage {
  collection: Collection;
  /** At least one; "Featured" order, sold out last. */
  pieces: ProductSummary[];
}

/** Any of the values inside one field, all of the fields that are filled in. `occasion:any` is not an occasion here. */
export function matchesCollection(product: Tagged, query: CollectionQuery): boolean {
  const tags: unknown[] = Array.isArray(product.tags) ? product.tags : [];
  const has = (wanted: string[] | undefined, prefix: string) => !wanted?.length || wanted.some((w) => tags.includes(prefix + w));
  return has(query.types, 'type:') && has(query.occasions, 'occasion:') && has(query.tags, '');
}

/**
 * The collections that have a page, in the order of the config. Page, home tiles and sitemap all
 * read this list, so they cannot disagree. `catalog` (from `buildCatalog`) has no hidden pieces;
 * `products` is the raw list, which holds the plain tags.
 */
export function collectionPages(
  collections: readonly Collection[],
  products: readonly Tagged[],
  catalog: readonly ProductSummary[],
): CollectionPage[] {
  return collections.flatMap((collection) => {
    const slugs = new Set(products.filter((p) => matchesCollection(p, collection.query)).map((p) => p.slug));
    const pieces = sortProducts(catalog.filter((p) => slugs.has(p.slug)), 'featured');
    return pieces.length ? [{ collection, pieces }] : [];
  });
}
