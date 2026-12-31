import data from './products.json';
import { payablePrice } from '../lib/pricing';

export type ProductStatus = 'available' | 'made_to_order' | 'sold_out';

export interface Product {
  slug: string;
  name: string;
  price: number;
  image: string;
  shortDescription: string;
  description: string;
  status: ProductStatus;
  stock?: number;
  leadTimeDays?: number;
  /** Optional discount off `price`, in percent (e.g. 15 = 15% off). */
  discountPercent?: number;
  tags?: string[];
}

const VALID_STATUS: ProductStatus[] = ['available', 'made_to_order', 'sold_out'];

/**
 * Normalize a raw JSON entry into a guaranteed-valid Product so a data typo can
 * never crash a page or the build. Anything off gets coerced to a safe default,
 * and (in dev only) logged so you can find and fix the source.
 */
function normalize(raw: Record<string, any>): Product | null {
  // Critical fields — a product without these is unusable. Skip it (so a half-
  // baked entry never renders) and warn loudly rather than silently emitting it.
  const slug = String(raw?.slug ?? '').trim();
  const name = String(raw?.name ?? '').trim();
  const image = String(raw?.image ?? '').trim();
  if (!slug || !name || !image) {
    console.warn(
      `[products.json] SKIPPED entry missing slug/name/image: ${JSON.stringify({ slug, name, image })}`,
    );
    return null;
  }

  const issues: string[] = [];

  // One status, one meaning: `sold-out` and `sold_out` are the same (ARCHITECTURE 3.1 spells it
  // with hyphens, the order script and /pricing.json with underscores; we store the underscore form).
  let status = String(raw?.status ?? '').trim().toLowerCase().replace(/-/g, '_');
  // A hidden piece is not a product: no page, no cart line, not in /pricing.json.
  if (status === 'hidden') return null;
  if (!VALID_STATUS.includes(status as ProductStatus)) {
    // Missing keeps the old default. A status nobody knows must never become buyable (check:content fails the build on it).
    const missing = raw?.status == null || status === '';
    issues.push(missing ? 'missing status → available' : `status "${raw.status}" unknown → sold out`);
    status = missing ? 'available' : 'sold_out';
  }

  // A product must have a price and discount that pricing.ts accepts; otherwise treat it as
  // sold out (so nothing tries to sell it at ₹0) instead of rendering broken.
  const priced = payablePrice(raw as Product) > 0;
  const price: number = priced ? raw.price : 0;
  if (!priced) {
    issues.push('missing/invalid price or discount → marked sold out');
    status = 'sold_out';
  }

  const discountPercent: number | undefined = priced && raw.discountPercent ? raw.discountPercent : undefined;
  const stock = typeof raw?.stock === 'number' ? raw.stock : undefined;
  const leadTimeDays = typeof raw?.leadTimeDays === 'number' ? raw.leadTimeDays : undefined;

  if (issues.length && import.meta.env.DEV) {
    console.warn(`[products.json] "${raw?.slug ?? '?'}": ${issues.join('; ')}`);
  }

  return {
    slug,
    name,
    price,
    image,
    shortDescription: String(raw?.shortDescription ?? ''),
    description: String(raw?.description ?? ''),
    status: status as ProductStatus,
    stock,
    leadTimeDays,
    discountPercent,
    tags: Array.isArray(raw?.tags) ? raw.tags : undefined,
  };
}

export const products: Product[] = (data as Record<string, any>[])
  .map(normalize)
  .filter((p): p is Product => p !== null);

export function getProduct(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}

export function isBuyable(p: Product): boolean {
  return p.status !== 'sold_out';
}

/** Public path to a product image (see public/images/products/). */
export function productImage(p: Product): string {
  return `/images/products/${p.image}`;
}

/** WebP variant produced by `npm run optimize` (falls back to original). */
export function productImageWebp(p: Product): string {
  return `/images/products/${p.image.replace(/\.(jpe?g|png)$/i, '.webp')}`;
}

/** Stable JPG used for social/OG previews (see public/og/). */
export function productOgImage(p: Product): string {
  return `/og/${p.slug}.jpg`;
}

/**
 * "You may also like" — same-tag products first, then other in-stock ones to fill,
 * always excluding the current product and anything sold out.
 */
export function relatedProducts(current: Product, limit = 4): Product[] {
  const tags = new Set(current.tags ?? []);
  return products
    .filter((p) => p.slug !== current.slug && p.status !== 'sold_out' && p.stock !== 0)
    .map((p) => ({ p, score: (p.tags ?? []).filter((t) => tags.has(t)).length }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.p);
}
