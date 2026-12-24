/**
 * Collections: saved tag queries (L1-4, CAT-8). Pure: no file access, no DOM. The list is in
 * `src/config/collections.mjs`.
 *
 * Only types are imported from catalog.ts, so this file also runs in the content check of the build.
 */
import type { ProductSummary } from './catalog';
import type { Collection, CollectionQuery } from './types';
import { sortProducts } from './filters.ts';
import { collection as collectionPage, occasionPage, typePage } from './urls.ts';
import { SLUG_MAX, SLUG_RE } from '../config/taxonomy.mjs';

/** A product as the product file has it, untrusted. */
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

/* ------------------------------- Build check ------------------------------- */

const FILE = 'src/config/collections.mjs';
const FIELDS = ['slug', 'title', 'blurb', 'query'];
const QUERY_FIELDS = ['types', 'occasions', 'tags'];

const isGroup = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const quoted = (words: string[]) => words.map((w) => `"${w}"`).join(', ');

interface CheckData {
  taxonomy: { types: { slug: string }[]; occasions: { slug: string }[] };
  products: readonly { slug?: unknown; status?: unknown; tags?: unknown }[];
}

/**
 * Everything wrong with the collection file, in plain words. `problems` stop the build; `warnings`
 * do not: a collection with nothing to show has no page and the rest of the shop goes on.
 */
export function collectionProblems(list: unknown, { taxonomy, products }: CheckData): { problems: string[]; warnings: string[] } {
  const problems: string[] = [];
  const warnings: string[] = [];
  if (!Array.isArray(list)) {
    problems.push(`${FILE}: the list is missing. Write export const COLLECTIONS = []; with your collections between [ and ].`);
    return { problems, warnings };
  }
  const types = taxonomy.types.map((t) => t.slug);
  const occasions = taxonomy.occasions.map((o) => o.slug);
  const visible = products.filter((p) => String(p.status ?? '').trim().toLowerCase() !== 'hidden');
  const onProducts = new Set<unknown>(products.flatMap((p) => (Array.isArray(p.tags) ? p.tags : [])));
  const seen = new Set<string>();

  // What the pages of the shop list today: [address, tag of its pieces]. A copy of one is a warning only, because
  // every new product can make two lists the same or different.
  const listed = new Map<string, string>();
  const fingerprint = (found: { slug?: unknown }[]) => found.map((p) => String(p.slug)).sort().join(' ');
  const tagged = (...tags: string[]) => visible.filter((p) => Array.isArray(p.tags) && tags.some((t) => (p.tags as unknown[]).includes(t)));
  for (const o of occasions) listed.set(fingerprint(tagged(`occasion:${o}`, 'occasion:any')), occasionPage(o));
  for (const t of types) listed.set(fingerprint(tagged(`type:${t}`)), typePage(t));
  listed.set(fingerprint(visible), '/shop/');

  // Array.from, not forEach on the list: forEach skips the hole that a doubled comma leaves.
  Array.from(list as unknown[]).forEach((entry, i) => {
    const slug = isGroup(entry) && isText(entry.slug) ? entry.slug : null;
    const who = slug ? `collection "${slug}"` : `collection number ${i + 1}`;
    const bad = (text: string) => problems.push(`${FILE}: ${who}: ${text}`);
    const warn = (text: string) => warnings.push(`${FILE}: ${who} ${text}`);
    if (!isGroup(entry)) {
      bad('write it as { slug: ..., title: ..., blurb: ..., query: ... }, and look for two commas in a row.');
      return;
    }
    const before = problems.length;
    for (const key of Object.keys(entry)) {
      if (!FIELDS.includes(key)) bad(`remove "${key}". An entry has only ${FIELDS.join(', ')}.`);
    }
    if (!slug) bad("slug is missing. Write the web name of the page, such as 'blue-pieces'.");
    else {
      if (!SLUG_RE.test(slug) || slug.length > SLUG_MAX) {
        bad(`write the slug in small letters, numbers and hyphens, at most ${SLUG_MAX} characters, such as 'blue-pieces'.`);
      }
      if (seen.has(slug)) bad('another collection already has this slug. Give each its own.');
      seen.add(slug);
    }
    if (!isText(entry.title)) bad('title is missing. Write the heading customers will read, in quotes.');
    if (!isText(entry.blurb)) bad('blurb is missing. Write one or two sentences for under the heading, in quotes.');

    const { query } = entry;
    if (!isGroup(query)) {
      bad("query is missing. Write which pieces belong, such as { tags: ['blue'] }.");
      return;
    }
    for (const key of Object.keys(query)) {
      if (!QUERY_FIELDS.includes(key)) bad(`remove "${key}" from query. A query has only ${QUERY_FIELDS.join(', ')}.`);
    }
    const values: Record<string, string[]> = {};
    for (const field of QUERY_FIELDS) {
      const found = query[field];
      if (found === undefined) continue;
      const items: unknown[] = Array.isArray(found) ? Array.from(found) : [];
      if (items.length && items.every(isText)) values[field] = [...new Set(items)];
      else bad(`${field} must be a list of words in quotes between [ and ], such as ['first', 'second']. Remove ${field} if you do not need it.`);
    }
    for (const t of values.types ?? []) {
      if (!types.includes(t)) bad(`"${t}" is not a type. Write one of ${quoted(types)}.`);
    }
    for (const o of values.occasions ?? []) {
      if (!occasions.includes(o)) bad(`"${o}" is not an occasion. Write one of ${quoted(occasions)}.`);
    }
    for (const tag of values.tags ?? []) {
      const [, prefix, rest] = /^(type|occasion):(.*)$/.exec(tag) ?? [];
      if (tag === 'occasion:any') bad('"occasion:any" cannot be used in a collection. Give the pieces a tag of their own and write that.');
      else if (prefix) bad(`write ${prefix}s: ['${rest}'] instead of the tag "${tag}".`);
    }
    if (problems.length > before) return;

    const { types: wantedTypes, occasions: wantedOccasions, tags } = values;
    if (!wantedTypes && !wantedOccasions && !tags) {
      bad("the query is empty, so it would take every piece. Write which pieces belong, such as { tags: ['blue'] }.");
      return;
    }
    if (wantedTypes?.length === 1 && !wantedOccasions && !tags) {
      bad(`one type and nothing else is what ${typePage(wantedTypes[0])} is for. Remove this collection, or add a tag, an occasion or a second type.`);
      return;
    }
    const unused = (tags ?? []).filter((t) => !onProducts.has(t));
    if (tags && unused.length === tags.length) {
      bad(`no product has the tag ${quoted(unused)}. Check the spelling against "tags" in the product file, or tag the pieces first.`);
      return;
    }
    for (const tag of unused) warn(`lists a tag that is not in use: no product has the tag "${tag}". Check the spelling.`);
    const found = visible.filter((p) => matchesCollection(p, query as CollectionQuery));
    if (!found.length) {
      warn('matches no piece the shop shows, so it has no page and nothing links to it.');
      return;
    }
    const twin = listed.get(fingerprint(found));
    if (twin) warn(`shows exactly the same pieces as ${twin} today. Search engines may skip one of the two pages.`);
    else if (slug) listed.set(fingerprint(found), collectionPage(slug));
  });
  return { problems, warnings };
}
