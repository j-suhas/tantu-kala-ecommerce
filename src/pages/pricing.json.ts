import type { APIRoute } from 'astro';
import raw from '../data/products.json';
import { products } from '../data/products';
import { settings } from '../data/site-data';
import { SITE } from '../config/site.mjs';
import type { PricingFeed } from '../lib/types';

/**
 * The price list, served at /pricing.json. The order script reads it to work out every total again, so a
 * changed cart is noticed on the server. Everything here is already public on the site.
 * Fields and who reads them: LLD-05 §9a. The live v1 script reads `slug` to `status`, `coupons` and
 * `shipping`: do not change those before it is retired (R-59).
 */
const entries = new Map((raw as Record<string, any>[]).map((p) => [String(p?.slug ?? '').trim(), p]));

export const GET: APIRoute = () => {
  const body: PricingFeed = {
    products: products.map((p) => {
      const entry = entries.get(p.slug) ?? {};
      return {
        slug: p.slug,
        name: p.name, // lets the order script check that a line's name belongs to its slug
        price: p.price,
        discountPercent: p.discountPercent ?? 0,
        status: p.stock === 0 ? 'sold_out' : p.status, // as on every page
        shippingClass: entry.shippingClass ?? 'standard',
        includes: entry.includes ?? [],
        personalisation: entry.personalisation ?? [],
        pieces: entry.pieces ?? 1,
        tags: (p.tags ?? []).filter((t) => /^(?:type|occasion):/.test(t)),
      };
    }),
    coupons: SITE.coupons,
    shipping: SITE.shipping,
    settings,
    buildId: import.meta.env.PUBLIC_BUILD_ID || 'dev',
  };
  return new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
  });
};
