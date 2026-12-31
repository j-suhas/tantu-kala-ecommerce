/** The offer bar must be true in the cart: its words are those of the automatic offer, and somebody can get it. */
import { anyPieceGetsOffer, type OfferProduct, type Now } from '../../lib/campaign';
import type { PricingSettings } from '../../lib/pricing';

/** The bar's words, or null when there is no bar. `products` are entries of products.json. */
export function promoBarText(products: (OfferProduct & { status?: string })[], settings: PricingSettings, now: Now): string | null {
  const [first] = settings.offers.auto; // the settings keep the lowest minimum first
  const visible = products.filter((p) => p.status !== 'hidden');
  if (!first || !anyPieceGetsOffer(visible, settings, now)) return null;
  return `${first.label.trim().replace(/\.$/, '')}. No code needed.`;
}
