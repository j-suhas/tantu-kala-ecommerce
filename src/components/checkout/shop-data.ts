/** Runs at build time: the products as the bag needs them. */
import raw from '../../data/products.json';
import { products, productImageWebp, type Product } from '../../data/products';
import type { CheckoutProduct } from './view';

type Entry = Record<string, any>;

export function checkoutProducts(list?: Entry[]): CheckoutProduct[] {
  const entries: Entry[] = list ?? (raw as Entry[]);
  return ((list as Product[] | undefined) ?? products).map((p) => {
    const entry = entries.find((e) => String(e.slug).trim() === p.slug) ?? {};
    const stock = typeof p.stock === 'number' ? p.stock : undefined;
    return {
      slug: p.slug,
      name: p.name,
      price: p.price,
      discountPercent: p.discountPercent ?? 0,
      status: stock === 0 ? 'sold_out' : p.status,
      shippingClass: entry.shippingClass ?? 'standard',
      personalisation: entry.personalisation ?? [],
      image: productImageWebp(p),
      ...(stock !== undefined && p.status === 'available' && { stock }),
    };
  });
}
