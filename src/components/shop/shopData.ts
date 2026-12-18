/**
 * Build-time data shared by the shop pages (L1-1b). Reads products.json and taxonomy.mjs once and
 * hands out the catalog, the page index and the chips to show. No filtering logic lives here:
 * matching, counts and sorting come from src/lib/filters.ts.
 */
import raw from '../../data/products.json';
import { taxonomy } from '../../config/taxonomy.mjs';
import { buildCatalog, type ProductSummary } from '../../lib/catalog';
import { buildSiteIndex, type SiteIndex, type ShopState } from '../../lib/urls';

export const catalog: ProductSummary[] = buildCatalog(raw as Record<string, any>[], taxonomy);

/** Type labels the owner has approved. Others (Home decor, Car decor, Office decor) show only when a piece uses them. */
const APPROVED_TYPES = ['rakhis', 'jewellery', 'gifts-combos'];

export interface Opt {
  slug: string;
  label: string;
}

const used = (slug: string) => catalog.some((p) => p.types.includes(slug));

/** Types that get a landing page (at least one visible piece). */
export const pageTypes: Opt[] = taxonomy.types.filter((t) => used(t.slug));
/** Type chips: approved labels always, unapproved labels only with pieces. */
export const chipTypes: Opt[] = taxonomy.types.filter((t) => APPROVED_TYPES.includes(t.slug) || used(t.slug));
export const occasions: Opt[] = taxonomy.occasions;

const base = buildSiteIndex(raw as Record<string, any>[], taxonomy);
/** Only landing pages that exist are linked. Combo pages are not built yet, so `combos` stays empty. */
export const siteIndex: SiteIndex = { types: pageTypes.map((t) => t.slug), occasions: base.occasions, combos: [] };

export const labelOf = (slug: string): string =>
  [...taxonomy.types, ...taxonomy.occasions].find((o) => o.slug === slug)?.label ?? slug;

/** The few fields the island needs. Names, images and prices stay in the page HTML. */
export type Slim = Pick<ProductSummary, 'slug' | 'types' | 'occasions' | 'anyOccasion' | 'status' | 'payable' | 'featured' | 'addedOn'>;
export const slim: Slim[] = catalog.map(({ slug, types, occasions, anyOccasion, status, payable, featured, addedOn }) => ({
  slug, types, occasions, anyOccasion, status, payable, featured, ...(addedOn ? { addedOn } : {}),
}));

export const emptyBase: ShopState = { types: [], occasions: [], sort: 'featured' };
