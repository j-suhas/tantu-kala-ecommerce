/**
 * The promo bar must be true in the cart that is live. Today's cart takes its automatic offer from
 * src/config/site.mjs, while "can any piece get it" is asked of the offer in settings.mjs. So the
 * bar shows only when both say the same thing and a full-price piece can get it.
 */
import { anyPieceGetsOffer, type OfferProduct, type Now } from '../../lib/campaign';
import type { PricingSettings } from '../../lib/pricing';

interface CartTier {
  minSubtotal: number;
  percentOff: number;
}

/** The bar's words, or null when there is no bar. `products` are entries of products.json. */
export function promoBarText(
  products: (OfferProduct & { status?: string })[],
  settings: PricingSettings,
  cartTiers: CartTier[],
  now: Now,
  symbol: string,
): string | null {
  const steps = (list: [number, number][]) => list.map(([min, off]) => `${min}:${off}`).sort().join(',');
  const inCart = steps(cartTiers.map((t) => [t.minSubtotal, t.percentOff]));
  if (!inCart || inCart !== steps(settings.offers.auto.map((t) => [t.minGoods, t.percentOff]))) return null;
  const visible = products.filter((p) => p.status !== 'hidden');
  if (!anyPieceGetsOffer(visible, settings, now)) return null;
  const [first] = [...cartTiers].sort((a, b) => a.minSubtotal - b.minSubtotal);
  return `Extra ${first.percentOff}% OFF on ${symbol}${first.minSubtotal} or more — auto-applied, no code needed`;
}
