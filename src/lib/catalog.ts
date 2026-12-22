/**
 * Catalog index (LLD-03 section 2; CAT-1, CAT-2, CX-4). Pure: no file access, no DOM.
 * Turns raw `products.json` entries into the `ProductSummary` list the listing pages and the
 * filter island share. Hidden products are dropped; sold-out ones stay (D-50).
 */
import { payablePrice } from './pricing';

export type SummaryStatus = 'available' | 'made-to-order' | 'sold-out';

/** What the customer reads (D-114): every piece is made to order unless it is sold out. Takes either spelling. */
export const statusLabel = (status: string): string => (/^sold[-_]out$/.test(status) ? 'Sold out' : 'Made to order');

export interface ProductSummary {
  slug: string;
  name: string;
  image: string;
  /** Listed price in rupees (MRP). */
  price: number;
  /** What the customer pays in rupees (integer, after `discountPercent`); used for price sorting. */
  payable: number;
  /** Set only when the piece has a discount. */
  discountPercent?: number;
  /** `type:<slug>` tags, in tag order; the first is the primary type. */
  types: string[];
  /** `occasion:<slug>` tags (not `any`). */
  occasions: string[];
  /** True when tagged `occasion:any`. */
  anyOccasion: boolean;
  /** `material:<slug>` tags; used by collection pages only. */
  materials: string[];
  status: SummaryStatus;
  /** Position in `products.json` (hidden entries count); lower = more featured (F-3). */
  featured: number;
  /** Optional `YYYY-MM-DD` date; enables the "new" sort. */
  addedOn?: string;
}

export interface CatalogTaxonomy {
  types: { slug: string }[];
  occasions: { slug: string }[];
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function statusOf(raw: unknown): SummaryStatus | 'hidden' {
  const s = String(raw ?? '').trim().toLowerCase().replace(/_/g, '-');
  if (s === 'hidden') return 'hidden';
  if (s === 'sold-out') return 'sold-out';
  if (s === 'made-to-order') return 'made-to-order';
  if (s === '' || s === 'available') return 'available'; // missing: same default as products.ts
  return 'sold-out'; // unknown: never buyable (same rule as products.ts); check:content fails the build
}

function tagValues(tags: string[], prefix: string, known?: string[]): string[] {
  const out: string[] = [];
  for (const t of tags) {
    if (!t.startsWith(prefix)) continue;
    const v = t.slice(prefix.length);
    if (known && !known.includes(v)) continue;
    if (!out.includes(v)) out.push(v);
  }
  return out;
}

export function buildCatalog(products: Record<string, any>[], taxonomy: CatalogTaxonomy): ProductSummary[] {
  const knownTypes = taxonomy.types.map((t) => t.slug);
  const knownOccasions = taxonomy.occasions.map((o) => o.slug);
  const out: ProductSummary[] = [];
  (Array.isArray(products) ? products : []).forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') return;
    const slug = String(raw.slug ?? '').trim();
    const name = String(raw.name ?? '').trim();
    if (!slug || !name) return;
    let status = statusOf(raw.status);
    if (status === 'hidden') return;
    const price = typeof raw.price === 'number' && raw.price > 0 ? raw.price : 0;
    if (price <= 0) status = 'sold-out'; // never offered at 0 rupees (same rule as products.ts)
    const tags: string[] = Array.isArray(raw.tags) ? raw.tags.filter((t: unknown) => typeof t === 'string') : [];
    const discountPercent =
      typeof raw.discountPercent === 'number' && raw.discountPercent > 0 ? raw.discountPercent : undefined;
    const payable = price > 0 ? payablePrice({ price, discountPercent } as any) : 0;
    out.push({
      slug,
      name,
      image: String(raw.image ?? '').trim(),
      price,
      payable,
      ...(discountPercent ? { discountPercent } : {}),
      types: tagValues(tags, 'type:', knownTypes),
      occasions: tagValues(tags, 'occasion:', knownOccasions),
      anyOccasion: tags.includes('occasion:any'),
      materials: tagValues(tags, 'material:'),
      status,
      featured: index,
      ...(typeof raw.addedOn === 'string' && DATE_RE.test(raw.addedOn) ? { addedOn: raw.addedOn } : {}),
    });
  });
  return out;
}
