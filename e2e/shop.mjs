// What the browser specs know about the shop, taken from the product file and the price feed.
// Pieces are picked by what they are (on sale, sold out, a set), never by name, price or count, so the
// shop team can change the product file or a setting without turning a spec red.
import { readFileSync } from 'node:fs';
import { test } from '@playwright/test';
import { costOf, money, rupees, up } from './f5-shop.mjs';

export { costOf, money, rupees, up };

const statusOf = (p) => String(p.status ?? '').trim().toLowerCase().replace(/-/g, '_') || 'available';
const priced = (p) => Number.isInteger(p.price) && p.price > 0;

/** Every piece a visitor can see, in file order, as the shop reads it. `unit` is what one piece costs today. */
export const LISTED = JSON.parse(readFileSync(new URL('../src/data/products.json', import.meta.url), 'utf8'))
  .filter((p) => statusOf(p) !== 'hidden')
  .map((p) => ({
    ...p,
    name: p.name.trim(),
    status: priced(p) ? statusOf(p) : 'sold_out',
    unit: priced(p) ? up(p.price, p.discountPercent ?? 0) : 0,
    tags: p.tags ?? [],
  }));
export const ON_SALE = LISTED.filter((p) => p.status !== 'sold_out');
/** On sale and with no stock number, so any quantity can be typed. */
export const PLAIN = ON_SALE.filter((p) => typeof p.stock !== 'number');
export const SOLD = LISTED.filter((p) => p.status === 'sold_out');

export const path = (p) => `/products/${p.slug}/`;

/** The first `n` pieces on sale without a stock limit. Skips the test, saying why, when there are fewer. */
export function onSale(n = 1) {
  test.skip(PLAIN.length < n, `needs ${n} pieces on sale without a stock limit, the product file has ${PLAIN.length}`);
  return PLAIN.slice(0, n);
}
export function soldOutPiece() {
  test.skip(SOLD.length === 0, 'no sold-out piece in the product file today');
  return SOLD[0];
}
/** A sold-out piece if there is one, otherwise a piece the shop no longer has at all. Both must leave an old bag. */
export const gonePiece = () => SOLD[0] ?? { slug: 'uat-piece-that-is-gone', name: 'UAT gone piece' };

/** A stored bag line. `price` is what the browser remembers, which may be out of date on purpose. */
export const line = (p, qty = 1, price = p.unit) => ({ slug: p.slug, name: p.name, price, qty });
/** A bag is a list of [piece, quantity]. */
export const subtotalOf = (bag) => bag.reduce((n, [p, q]) => n + p.unit * q, 0);
export const feedOf = async (request) => (await request.get('/pricing.json')).json();
/** Offer, delivery and total for a bag that comes to `sub`, from the offer and delivery rules in the price feed. */
export const totalFor = async (request, sub) => costOf(await feedOf(request), sub);
