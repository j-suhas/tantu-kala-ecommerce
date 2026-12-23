import { describe, expect, it } from 'vitest';
import { products, productOgImage } from '../../src/data/products';
import { payablePrice } from '../../src/lib/pricing';
import { breadcrumbLd, itemListLd, jsonLdText, organizationLd, productLd } from '../../src/lib/seo-jsonld';

const siteUrl = 'https://shop.example';
const opts = { siteUrl, brand: 'Test Brand', currency: 'INR', image: '/og/a-piece.jpg' };
const piece = {
  slug: 'a-piece',
  name: 'A piece',
  shortDescription: 'Short words.',
  price: 200,
  discountPercent: 15,
  status: 'available',
};
/** The offer, read loosely: each test asserts the fields it cares about. */
const offerOf = (node: object) => (node as { offers?: Record<string, unknown> }).offers;

describe('productLd', () => {
  it('has every field a product page needs, with absolute URLs', () => {
    expect(productLd(piece, opts)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'A piece',
      description: 'Short words.',
      image: 'https://shop.example/og/a-piece.jpg',
      brand: { '@type': 'Brand', name: 'Test Brand' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: payablePrice(piece as Parameters<typeof payablePrice>[0]),
        availability: 'https://schema.org/InStock',
        url: 'https://shop.example/products/a-piece/',
      },
    });
  });

  it('is the same with or without a trailing slash on the site URL', () => {
    expect(productLd(piece, { ...opts, siteUrl: `${siteUrl}/` })).toEqual(productLd(piece, opts));
  });

  it('gives every product in the data the price the customer pays', () => {
    expect(products.length).toBeGreaterThan(0);
    for (const p of products) {
      const offer = offerOf(productLd(p, { ...opts, image: productOgImage(p) }));
      if (payablePrice(p) > 0) expect(offer?.price, p.slug).toBe(payablePrice(p));
      else expect(offer, p.slug).toBeUndefined();
    }
  });

  it.each(['sold_out', 'sold-out', 'hidden', 'something-new', ''])('status "%s" is not orderable', (status) => {
    expect(offerOf(productLd({ ...piece, status }, opts))?.availability).toBe('https://schema.org/OutOfStock');
  });

  it.each(['available', 'made_to_order', 'made-to-order'])('status "%s" is orderable', (status) => {
    expect(offerOf(productLd({ ...piece, status }, opts))?.availability).toBe('https://schema.org/InStock');
  });

  it.each([0, null, undefined, -5, Number.NaN, '200'])('price %s gives a product with no offer', (price) => {
    const node = productLd({ ...piece, price: price as number, discountPercent: undefined }, opts);
    expect(node).not.toHaveProperty('offers');
    expect(node).toMatchObject({ '@type': 'Product', name: 'A piece' });
  });

  it('gives no offer when the discount leaves nothing to pay', () => {
    expect(productLd({ ...piece, discountPercent: 100 }, opts)).not.toHaveProperty('offers');
  });
});

describe('breadcrumbLd', () => {
  it('numbers the trail and uses the current path for the last crumb', () => {
    const crumbs = [{ label: 'Home', href: '/' }, { label: 'Rakhis', href: '/shop/rakhis/' }, { label: 'A piece' }];
    expect(breadcrumbLd({ siteUrl, crumbs, path: '/products/a-piece/' })).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://shop.example/' },
        { '@type': 'ListItem', position: 2, name: 'Rakhis', item: 'https://shop.example/shop/rakhis/' },
        { '@type': 'ListItem', position: 3, name: 'A piece', item: 'https://shop.example/products/a-piece/' },
      ],
    });
  });
});

describe('organizationLd', () => {
  const org = { siteUrl, name: 'Test Brand', description: 'What we make.' };

  it('has name, URL, description and only the profiles that exist', () => {
    expect(organizationLd({ ...org, sameAs: ['https://social.example/us', '', undefined] })).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Test Brand',
      url: 'https://shop.example/',
      description: 'What we make.',
      sameAs: ['https://social.example/us'],
    });
  });

  it('leaves sameAs out when there is no profile', () => {
    expect(organizationLd(org)).not.toHaveProperty('sameAs');
  });
});

describe('itemListLd', () => {
  it('lists items in order with absolute URLs', () => {
    const items = [
      { name: 'First', path: '/products/first/' },
      { name: 'Second', path: '/products/second/' },
    ];
    expect(itemListLd({ siteUrl, items })).toEqual({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'First', url: 'https://shop.example/products/first/' },
        { '@type': 'ListItem', position: 2, name: 'Second', url: 'https://shop.example/products/second/' },
      ],
    });
  });

  it('returns null for an empty list, so no empty markup is printed', () => {
    expect(itemListLd({ siteUrl, items: [] })).toBeNull();
  });
});

describe('jsonLdText', () => {
  it('cannot close the script tag, and parses back to the same values', () => {
    const name = 'Bad </script><script>alert("x")</script> <!-- \'name\' \\';
    const data = [productLd({ ...piece, name }, opts)];
    const text = jsonLdText(data);
    expect(text).not.toContain('<');
    expect(JSON.parse(text)).toEqual(data);
  });

  it('accepts a single object', () => {
    expect(JSON.parse(jsonLdText({ a: '<' }))).toEqual({ a: '<' });
  });
});
