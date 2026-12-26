// Shared by the F-5 specs. Reads the live price feed, picks pieces by rule and works out what a bag costs,
// so no spec names a real piece or its price: the owner can change either without turning CI red.
import { readFileSync } from 'node:fs';

export const rupees = (s) => Number(String(s).replace(/[^\d]/g, ''));
/** The way the site prints an amount. */
export const money = (n) => '₹' + n.toLocaleString('en-IN');

/** Percent off, rounded up, with whole numbers only. Written apart from the site's own function. */
export const up = (amount, percent) => {
  const h = amount * (100 - percent);
  return (h - (h % 100)) / 100 + (h % 100 ? 1 : 0);
};

/** Offer, delivery and total for goods worth `sub`, as the site charges today: the highest offer reached, on the
 * whole bag; free delivery judged before the offer. Worked out here, apart from the site's own functions. */
export function costOf(feed, sub) {
  const tiers = [...(feed.coupons?.autoOrderValue ?? [])].sort((a, b) => a.minSubtotal - b.minSubtotal);
  const percent = tiers.filter((t) => sub >= t.minSubtotal).at(-1)?.percentOff ?? 0;
  const goods = up(sub, percent);
  const { flat, freeAbove } = feed.shipping;
  const delivery = freeAbove && sub >= freeAbove ? 0 : flat || 0;
  const discount = sub - goods;
  return { sub, percent, discount, delivery, total: goods + delivery, coupon: percent ? `${percent}% (-${discount})` : '' };
}

/** Pieces with a stock number have a quantity limit that the feed doesn't show; the picks leave them out. */
const limited = new Set(
  JSON.parse(readFileSync(new URL('../src/data/products.json', import.meta.url), 'utf8'))
    .filter((p) => typeof p.stock === 'number')
    .map((p) => p.slug),
);

/** A bag is a list of [piece, quantity]. */
export async function loadShop(request) {
  const feed = await (await request.get('/pricing.json')).json();
  const items = feed.products
    .filter((p) => p.status !== 'sold_out' && !limited.has(p.slug))
    .map((p) => ({ slug: p.slug, name: p.name, unit: up(p.price, p.discountPercent) }));
  const tiers = [...(feed.coupons?.autoOrderValue ?? [])].sort((a, b) => a.minSubtotal - b.minSubtotal);
  /** The lowest offer, or null when the shop has none. */
  const offer = tiers[0] ?? null;

  const subtotalOf = (bag) => bag.reduce((n, [p, q]) => n + p.unit * q, 0);
  const cost = (bag) => costOf(feed, subtotalOf(bag));

  /** Two different pieces, up to 6 of each, closest to the offer line on the side asked for. Null if there are none. */
  const pairNear = (side) => {
    let best = null;
    if (!offer) return null;
    for (const a of items)
      for (const b of items)
        for (let x = 1; a !== b && x <= 6; x++)
          for (let y = 1; y <= 6; y++) {
            const bag = [[a, x], [b, y]];
            const gap = subtotalOf(bag) - offer.minSubtotal;
            if (side === 'under' ? gap >= 0 : gap < 0) continue;
            if (!best || Math.abs(gap) < best.gap) best = { gap: Math.abs(gap), bag };
          }
    return best?.bag ?? null;
  };
  /** Just enough of one piece to reach the offer; the piece that passes it by the least. */
  const singleOver = () => {
    if (!offer) return null;
    const bags = items.map((p) => [[p, Math.ceil(offer.minSubtotal / p.unit)]]);
    return bags.sort((a, b) => subtotalOf(a) - subtotalOf(b))[0] ?? null;
  };
  const cheapest = [...items].sort((a, b) => a.unit - b.unit)[0];

  return { items, offer, cost, pairNear, singleOver, cheapest };
}
