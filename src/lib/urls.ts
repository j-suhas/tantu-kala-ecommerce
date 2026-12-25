/**
 * URL builders (RT-1; SEO-2, LLD-01 sections 3, 5, 7). Pure: no file access, no config import.
 * Every internal link comes from here, so a later move (new route, Workers) is a change in one file.
 * The caller passes in a `SiteIndex` (built once from products + taxonomy) so the combo rule never
 * links to a page that was not built.
 */
import { SLUG_MAX, SLUG_RE } from '../config/taxonomy.mjs';

export type Sort = 'featured' | 'price-asc' | 'price-desc' | 'new';
export const SORTS: readonly Sort[] = ['featured', 'price-asc', 'price-desc', 'new'];
export const DEFAULT_SORT: Sort = 'featured';

export interface ShopState {
  types: string[];
  occasions: string[];
  sort: Sort;
}

/** Which landing pages exist. `combos` entries look like `diwali/jewellery` (occasion/type). */
export interface SiteIndex {
  types: string[];
  occasions: string[];
  combos: string[];
}

interface TaxonomyLike {
  types: { slug: string }[];
  occasions: { slug: string }[];
}

/** A combo page is built only with this many visible products tagged with both, explicitly. */
export const COMBO_MIN = 3;

export function buildSiteIndex(products: Record<string, any>[], taxonomy: TaxonomyLike): SiteIndex {
  const types = taxonomy.types.map((t) => t.slug);
  const occasions = taxonomy.occasions.map((o) => o.slug);
  const counts = new Map<string, number>();
  for (const p of Array.isArray(products) ? products : []) {
    if (!p || p.status === 'hidden' || !Array.isArray(p.tags)) continue;
    const tags: string[] = p.tags.filter((t: unknown) => typeof t === 'string');
    const ts = tags.filter((t) => t.startsWith('type:')).map((t) => t.slice(5));
    const os = tags.filter((t) => t.startsWith('occasion:')).map((t) => t.slice(9));
    for (const o of new Set(os)) {
      if (!occasions.includes(o)) continue; // occasion:any is not a page
      for (const t of new Set(ts)) {
        if (!types.includes(t)) continue;
        counts.set(`${o}/${t}`, (counts.get(`${o}/${t}`) ?? 0) + 1);
      }
    }
  }
  const combos = [...counts].filter(([, n]) => n >= COMBO_MIN).map(([k]) => k);
  return { types, occasions, combos };
}

function slug(value: string, what = 'slug'): string {
  if (typeof value !== 'string' || !SLUG_RE.test(value) || value.length > SLUG_MAX) {
    throw new Error(`Invalid ${what}: ${JSON.stringify(String(value).slice(0, 40))}`);
  }
  return value;
}

/** Order reference as made by order.ts: `TK-<ddMM or ddMMyy>-<4 uppercase hex/alphanumerics>`. A phone number can't fit. */
const REF_RE = /^TK-\d{4,6}-[A-Z0-9]{4}$/;
function ref(value: string): string {
  if (typeof value !== 'string' || !REF_RE.test(value)) {
    throw new Error('Invalid order reference: expected the form TK-1812-E607 (never a phone number)');
  }
  return value;
}

export const home = () => '/';
export const cart = () => '/cart/';
export const typePage = (type: string) => `/shop/${slug(type, 'type slug')}/`;
export const occasionPage = (occasion: string) => `/occasions/${slug(occasion, 'occasion slug')}/`;
export const comboPage = (occasion: string, type: string) =>
  `/occasions/${slug(occasion, 'occasion slug')}/${slug(type, 'type slug')}/`;
export const product = (s: string) => `/products/${slug(s, 'product slug')}/`;
export const collection = (s: string) => `/collections/${slug(s, 'collection slug')}/`;
export const guide = (s: string) => `/guides/${slug(s, 'guide slug')}/`;
export const pay = (r: string) => `/pay/?ref=${ref(r)}`;
/** Without the reference: that never goes into an address (L5-1, R-24). */
export const orderStatus = () => '/order-status/';
export const newReview = (r: string) => `/reviews/new/?ref=${ref(r)}`;

export function absolute(path: string, siteUrl: string): string {
  if (typeof path !== 'string' || !path.startsWith('/')) throw new Error('absolute() needs a path that starts with "/"');
  return siteUrl.replace(/\/+$/, '') + path;
}

const norm = (values: string[] | undefined): string[] =>
  [...new Set((values ?? []).map((v) => String(v).trim().toLowerCase()).filter(Boolean))].sort();

/**
 * The one function that turns filter state into a URL (LLD-01 section 5).
 * Without `index` every link is the query form (`/shop/?type=...`), so a page must pass the site index.
 */
export function shop(state?: Partial<ShopState>, index?: SiteIndex): string {
  const types = norm(state?.types);
  const occasions = norm(state?.occasions);
  const sort: Sort = state?.sort && SORTS.includes(state.sort) ? state.sort : DEFAULT_SORT;

  if (index && sort === DEFAULT_SORT) {
    if (types.length === 1 && occasions.length === 0 && index.types.includes(types[0])) return typePage(types[0]);
    if (occasions.length === 1 && types.length === 0 && index.occasions.includes(occasions[0])) return occasionPage(occasions[0]);
    if (types.length === 1 && occasions.length === 1 && index.combos.includes(`${occasions[0]}/${types[0]}`)) {
      return comboPage(occasions[0], types[0]);
    }
  }
  const parts: string[] = [];
  if (types.length) parts.push(`type=${types.map(encodeURIComponent).join(',')}`);
  if (occasions.length) parts.push(`occasion=${occasions.map(encodeURIComponent).join(',')}`);
  if (sort !== DEFAULT_SORT) parts.push(`sort=${sort}`);
  return parts.length ? `/shop/?${parts.join('&')}` : '/shop/';
}

const TRACKING = /^(utm_[a-z0-9_]*|igsh|fbclid)$/i;
const MAX_PAIRS = 200;
const MAX_IGNORED = 10;

/**
 * Never throws. Unknown or invalid values are dropped and listed in `ignored`.
 * `ignored` holds raw visitor text: callers must render it escaped, never as HTML.
 */
export function parseShopQuery(search: string, index?: SiteIndex): { state: ShopState; ignored: string[] } {
  const types = new Set<string>();
  const occasions = new Set<string>();
  let sort: Sort | undefined;
  const ignored: string[] = [];
  const ignore = (key: string, value: string) => {
    const text = `${key}=${value}`;
    const shown = text.length > 40 ? `${text.slice(0, 40)}…` : text;
    if (ignored.length < MAX_IGNORED && !ignored.includes(shown)) ignored.push(shown);
  };

  let pairs: [string, string][] = [];
  try {
    const raw = typeof search === 'string' ? search : '';
    pairs = [...new URLSearchParams(raw.startsWith('?') ? raw.slice(1) : raw)].slice(0, MAX_PAIRS);
  } catch {
    pairs = [];
  }

  const valid = (v: string, known: string[] | undefined) =>
    v.length <= SLUG_MAX && SLUG_RE.test(v) && (!known || known.includes(v));

  for (const [rawKey, rawValue] of pairs) {
    const key = rawKey.toLowerCase();
    if (TRACKING.test(key)) continue;
    if (key === 'type' || key === 'occasion') {
      const set = key === 'type' ? types : occasions;
      const known = index ? (key === 'type' ? index.types : index.occasions) : undefined;
      for (const piece of rawValue.split(',')) {
        const v = piece.trim().toLowerCase();
        if (!v) continue;
        if (valid(v, known)) set.add(v);
        else ignore(key, piece);
      }
    } else if (key === 'sort') {
      const v = rawValue.trim().toLowerCase();
      if ((SORTS as readonly string[]).includes(v)) sort ??= v as Sort;
      else ignore(key, rawValue);
    } else {
      ignore(rawKey, rawValue);
    }
  }
  return { state: { types: [...types].sort(), occasions: [...occasions].sort(), sort: sort ?? DEFAULT_SORT }, ignored };
}
