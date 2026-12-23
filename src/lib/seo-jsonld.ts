/**
 * Structured data for search engines (SEO-4, L7-1). Pure: the caller passes plain values and the site
 * URL, so there is no config import and no file access. Print the result with `jsonLdText`.
 */
import { payablePrice } from './pricing';
import { absolute, product as productPath } from './urls';

const CONTEXT = 'https://schema.org';

/**
 * Every unsold piece is made to order (D-114). Google's product structured-data pages (updated
 * 2026-09-08) list no made-to-order value, so an orderable piece says InStock (work/L7-1/rulings.md).
 */
const ORDERABLE = `${CONTEXT}/InStock`;
const NOT_ORDERABLE = `${CONTEXT}/OutOfStock`;
/** Fails closed: a status that is not listed here is not orderable. */
const ORDERABLE_STATUSES = ['available', 'made_to_order', 'made-to-order'];

const abs = (path: string, siteUrl: string): string => new URL(path, siteUrl).href;

export interface LdProduct {
  slug: string;
  name: string;
  shortDescription: string;
  price: number | null | undefined;
  discountPercent?: number | null;
  status: string;
}

export interface ProductLdOptions {
  siteUrl: string;
  brand: string;
  currency: string;
  /** Root-relative or absolute path of the product's preview image. */
  image: string;
}

/** `null` without a payable price: search engines want an offer, a rating or a review in a Product. */
export function productLd(product: LdProduct, { siteUrl, brand, currency, image }: ProductLdOptions) {
  // pricing.ts owns the sum; here 0 (or anything that is not a positive number) means "no price".
  const price: unknown = payablePrice(product as Parameters<typeof payablePrice>[0]);
  if (!(typeof price === 'number' && price > 0)) return null;
  return {
    '@context': CONTEXT,
    '@type': 'Product',
    name: product.name,
    description: product.shortDescription,
    image: abs(image, siteUrl),
    brand: { '@type': 'Brand', name: brand },
    offers: {
      '@type': 'Offer',
      priceCurrency: currency,
      price,
      availability: ORDERABLE_STATUSES.includes(product.status) ? ORDERABLE : NOT_ORDERABLE,
      url: absolute(productPath(product.slug), siteUrl),
    },
  };
}

export interface BreadcrumbLdInput {
  siteUrl: string;
  /** The trail the visitor sees. A crumb without `href` is the current page. */
  crumbs: { label: string; href?: string }[];
  /** Path of the current page. */
  path: string;
}

export function breadcrumbLd({ siteUrl, crumbs, path }: BreadcrumbLdInput) {
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.label,
      item: abs(c.href ?? path, siteUrl),
    })),
  };
}

export interface OrganizationLdInput {
  siteUrl: string;
  name: string;
  description: string;
  /** Profile URLs; empty entries are dropped. */
  sameAs?: (string | undefined)[];
}

export function organizationLd({ siteUrl, name, description, sameAs = [] }: OrganizationLdInput) {
  const profiles = sameAs.filter(Boolean);
  return {
    '@context': CONTEXT,
    '@type': 'Organization',
    name,
    url: abs('/', siteUrl),
    description,
    ...(profiles.length > 0 && { sameAs: profiles }),
  };
}

export interface ItemListLdInput {
  siteUrl: string;
  /** In the order the page shows them. */
  items: { name: string; path: string }[];
}

/** `null` when there is nothing to list, so a page prints no empty block. */
export function itemListLd({ siteUrl, items }: ItemListLdInput) {
  if (!items.length) return null;
  return {
    '@context': CONTEXT,
    '@type': 'ItemList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      url: abs(item.path, siteUrl),
    })),
  };
}

/**
 * JSON that is safe between `<script type="application/ld+json">` tags: with every `<` written as
 * `\u003c`, no text in the data can close the tag or open a comment.
 */
export function jsonLdText(data: object): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
