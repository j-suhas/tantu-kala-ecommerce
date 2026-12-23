import type { Product } from '../data/products';

export interface PriceInfo {
  original: number;   // listed price (MRP)
  final: number;      // price the customer actually pays
  discountPercent: number;
  hasDiscount: boolean;
  saving: number;     // original - final
}

/**
 * What is left to pay after a percentage off, rounded UP to a whole rupee.
 * Multiply first, divide last: `price * (1 - d / 100)` can land a hair above a whole
 * rupee and charge ₹1 too much (70% off ₹10 gave ₹4 instead of ₹3).
 */
function afterPercentOff(amount: number, percent: number): number {
  return Math.ceil((amount * (100 - percent)) / 100);
}

/**
 * Compute the payable price. Discount is a percentage off `price`, rounded
 * UP to the nearest rupee (ceil) — so we never undercharge on rounding.
 *
 * The same ceil-discount math is intentionally re-implemented server-side in
 * apps-script/Code.gs (expectedTotal_) for independent tamper detection — the two
 * must stay in sync. Rules (prices/discounts) are shared via /pricing.json.
 */
export function priceInfo(p: Product): PriceInfo {
  const d = typeof p.discountPercent === 'number' && p.discountPercent > 0 ? p.discountPercent : 0;
  const final = d ? afterPercentOff(p.price, d) : p.price;
  return {
    original: p.price,
    final,
    discountPercent: d,
    hasDiscount: d > 0,
    saving: p.price - final,
  };
}

/** The price the customer pays (used by cart / UPI). */
export function payablePrice(p: Product): number {
  return priceInfo(p).final;
}

/* ------------------------------ Order total ------------------------------ */

/** What the engine needs to know about a product. Extra fields are ignored. */
export interface PricedProduct {
  slug: string;
  price: number | null;
  discountPercent?: number | null;
  status?: string;
  shippingClass?: string;
}

export interface AutoOffer {
  minGoods: number;
  percentOff: number;
  label: string;
}

/** `code` is stored in capitals. One benefit each: `percentOff` or `freeDelivery`. */
export interface OfferCode {
  code: string;
  percentOff?: number;
  freeDelivery?: boolean;
  minGoods?: number;
  /** First day, YYYY-MM-DD in India. */
  validFrom?: string;
  /** Last day, YYYY-MM-DD in India; that day still counts. */
  validUntil?: string;
}

/** Shape of `src/config/settings.mjs` (LLD-07 §4), as far as the total needs it. */
export interface PricingSettings {
  shipping: { standard: number; freeAbove: number };
  giftWrap: { fee: number };
  cart: { bulkPitchQty: number; quoteAboveQty: number };
  offers: { auto: AutoOffer[]; codes: OfferCode[] };
}

export interface TotalsInput {
  lines: { slug: string; qty: number }[];
  products: PricedProduct[];
  settings: PricingSettings;
  code?: string | null;
  giftWrap?: boolean;
  /** Current time: text with a time zone, milliseconds, or a Date. */
  now: string | number | Date;
}

export interface TotalsLine {
  slug: string;
  qty: number;
  unitPrice: number;
  /** False when the product has its own discount, so offers skip it. */
  fullPrice: boolean;
  lineTotal: number;
}

export interface AppliedOffer {
  source: 'auto' | 'code';
  label: string;
  percentOff: number;
  freeDelivery: boolean;
}

export type CodeStatus =
  | 'applied'
  | 'unknown'
  | 'not-started'
  | 'expired'
  | 'below-minimum'
  | 'no-full-price'
  | 'not-better';

export interface Totals {
  ok: true;
  lines: TotalsLine[];
  itemsSubtotal: number;
  offer: AppliedOffer | null;
  discount: number;
  goods: number;
  /** 0 when `quoteOnly`: delivery is quoted later. */
  delivery: number;
  wrapFee: number;
  /** `null` when `quoteOnly`: there is nothing to pay yet. */
  total: number | null;
  /** `missing` is `null` when there is no amount to show (never free, or a quote). */
  freeDelivery: { reached: boolean; missing: number | null };
  bulkPitch: boolean;
  quoteOnly: boolean;
  quoteReason: 'large-item' | 'quantity' | null;
  codeResult: { code: string; status: CodeStatus } | null;
}

export type ProblemReason =
  | 'unknown'
  | 'hidden'
  | 'sold-out'
  | 'unpriced'
  | 'bad-quantity'
  | 'empty-cart';

export interface TotalsFailure {
  ok: false;
  problems: { slug: string; reason: ProblemReason }[];
}

const MAX_LINE_QTY = 1000;
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const BUYABLE = ['available', 'made-to-order', 'made_to_order'];

/** Why a line can't be sold, or null when it can. A status nobody knows is not sold. */
function lineProblem(product: PricedProduct | undefined, qty: number): ProblemReason | null {
  if (!product) return 'unknown';
  if (product.status === 'hidden') return 'hidden';
  if (product.status && BUYABLE.indexOf(product.status) === -1) return 'sold-out';
  const price = product.price;
  if (typeof price !== 'number' || !Number.isInteger(price) || price <= 0) return 'unpriced';
  if (afterPercentOff(price, product.discountPercent || 0) <= 0) return 'unpriced';
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_LINE_QTY) return 'bad-quantity';
  return null;
}

/** Why a code can't be used on this cart, or null when it can. */
function codeProblem(
  rule: OfferCode | undefined,
  today: string,
  itemsSubtotal: number,
  fullPriceSubtotal: number,
): CodeStatus | null {
  if (!rule) return 'unknown';
  if (rule.validFrom && today < rule.validFrom) return 'not-started';
  if (rule.validUntil && today > rule.validUntil) return 'expired';
  if (itemsSubtotal < (rule.minGoods || 0)) return 'below-minimum';
  if (!rule.freeDelivery && fullPriceSubtotal === 0) return 'no-full-price';
  return null;
}

/**
 * Every number of the order summary, from slugs and quantities only: prices always come from
 * `products`, never from the cart. Apps Script mirrors this function, and both run
 * `tests/fixtures/pricing-cases.json`; change the fixture first.
 *
 * At most one offer is used, the one with the lowest total to pay. On a tie: no offer, then
 * the automatic offer, then the code. So an offer never makes an order cost more.
 */
export function computeTotals(input: TotalsInput): Totals | TotalsFailure {
  const { products, settings } = input;

  // 1. Lines
  const lines: TotalsLine[] = [];
  const problems: TotalsFailure['problems'] = [];
  let itemsSubtotal = 0;
  let fullPriceSubtotal = 0;
  let pieces = 0;
  let hasLarge = false;

  for (const { slug, qty } of input.lines) {
    const product = products.find((p) => p.slug === slug);
    const reason = lineProblem(product, qty);
    if (reason) {
      problems.push({ slug, reason });
      continue;
    }
    const percent = Math.max(product!.discountPercent || 0, 0);
    const unitPrice = afterPercentOff(product!.price!, percent);
    const fullPrice = percent === 0;
    const lineTotal = unitPrice * qty;
    lines.push({ slug, qty, unitPrice, fullPrice, lineTotal });
    itemsSubtotal += lineTotal;
    if (fullPrice) fullPriceSubtotal += lineTotal;
    pieces += qty;
    if (product!.shippingClass === 'large') hasLarge = true;
  }
  if (input.lines.length === 0) problems.push({ slug: '', reason: 'empty-cart' });
  if (problems.length > 0) return { ok: false, problems };

  // 2. Quote or payment
  const quoteReason = hasLarge
    ? 'large-item'
    : pieces > settings.cart.quoteAboveQty
      ? 'quantity'
      : null;
  const quoteOnly = quoteReason !== null;
  const wrapFee = input.giftWrap === true ? settings.giftWrap.fee : 0;
  const freeAbove = settings.shipping.freeAbove;

  // 3. The order's numbers with one offer (or none)
  const priceWith = (offer: AppliedOffer | null) => {
    const percent = offer ? offer.percentOff : 0;
    const discount = fullPriceSubtotal - afterPercentOff(fullPriceSubtotal, percent);
    const goods = itemsSubtotal - discount;
    const free = (freeAbove > 0 && goods >= freeAbove) || (offer !== null && offer.freeDelivery);
    const delivery = quoteOnly || free ? 0 : settings.shipping.standard;
    return { offer, discount, goods, free, delivery, toPay: goods + delivery + wrapFee };
  };

  // 4. Candidates in tie order; a later one must be strictly cheaper to win
  let best = priceWith(null);

  let tier: AutoOffer | null = null;
  for (const t of settings.offers.auto) {
    if (itemsSubtotal >= t.minGoods && (!tier || t.minGoods > tier.minGoods)) tier = t;
  }
  if (tier) {
    const withTier = priceWith({
      source: 'auto',
      label: tier.label,
      percentOff: tier.percentOff,
      freeDelivery: false,
    });
    if (withTier.toPay < best.toPay) best = withTier;
  }

  const code = typeof input.code === 'string' ? input.code.trim().toUpperCase() : '';
  let codeResult: Totals['codeResult'] = null;
  if (code) {
    const rule = settings.offers.codes.find((c) => c.code === code);
    const today = new Date(new Date(input.now).getTime() + INDIA_OFFSET_MS)
      .toISOString()
      .slice(0, 10);
    let status = codeProblem(rule, today, itemsSubtotal, fullPriceSubtotal);
    if (!status) {
      const withCode = priceWith({
        source: 'code',
        label: code,
        percentOff: rule!.percentOff || 0,
        freeDelivery: rule!.freeDelivery === true,
      });
      status = withCode.toPay < best.toPay ? 'applied' : 'not-better';
      if (status === 'applied') best = withCode;
    }
    codeResult = { code, status };
  }

  // 5. Result
  const reached = !quoteOnly && best.free;
  let missing: number | null = null;
  if (reached) missing = 0;
  else if (!quoteOnly && freeAbove > 0) missing = freeAbove - best.goods;

  return {
    ok: true,
    lines,
    itemsSubtotal,
    offer: best.offer,
    discount: best.discount,
    goods: best.goods,
    delivery: best.delivery,
    wrapFee,
    total: quoteOnly ? null : best.toPay,
    freeDelivery: { reached, missing },
    bulkPitch: pieces >= settings.cart.bulkPitchQty,
    quoteOnly,
    quoteReason,
    codeResult,
  };
}
