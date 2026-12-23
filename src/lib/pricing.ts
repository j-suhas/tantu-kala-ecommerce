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

/** A real whole number from `min` to `max`. Text, lists, true, fractions and NaN are not. */
function isWhole(value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number {
  return Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
}

/** True when a field is left empty: missing or null. */
function isEmpty(value: unknown): boolean {
  return value === undefined || value === null;
}

/**
 * What one piece costs, or null when the product can't be priced: the price must be a whole
 * number above 0, and the discount empty, 0, or a whole number from 1 to 99.
 */
function unitPriceOf(price: unknown, discountPercent: unknown): number | null {
  if (!isWhole(price, 1)) return null;
  if (isEmpty(discountPercent)) return price;
  if (!isWhole(discountPercent, 0, 99)) return null;
  return afterPercentOff(price, discountPercent);
}

/**
 * Compute the payable price. Discount is a percentage off `price`, rounded
 * UP to the nearest rupee (ceil) — so we never undercharge on rounding.
 *
 * A product the engine would refuse gives `final: 0`, which the cards leave blank, so no page
 * shows a price that can't be charged. The content check stops such a product at build time.
 *
 * apps-script/Code.gs (unitPrice_, expectedTotal_) works the price out again on its own, to
 * detect tampering. It still has the old rounding, `price * (1 - d / 100)`, until F-6, so for some
 * prices and percents it expects ₹1 more per piece. tests/unit/f5-data-parity.test.ts turns red
 * if a product on sale is one of them. Rules (prices/discounts) are shared via /pricing.json.
 */
export function priceInfo(p: Product): PriceInfo {
  const final = unitPriceOf(p.price, p.discountPercent);
  if (final === null) {
    return { original: p.price, final: 0, discountPercent: 0, hasDiscount: false, saving: 0 };
  }
  const d = p.discountPercent || 0;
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
  | 'empty-cart'
  | 'bad-time'
  | 'bad-settings';

export interface TotalsFailure {
  ok: false;
  problems: { slug: string; reason: ProblemReason }[];
}

const MAX_LINE_QTY = 1000;
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const BUYABLE = ['', 'available', 'made_to_order']; // '' = no status given

/** Why a line can't be sold, or null when it can. A status nobody knows is not sold. */
function lineProblem(product: PricedProduct | undefined, qty: number): ProblemReason | null {
  if (!product) return 'unknown';
  // Read as src/data/products.ts does: spaces, capitals and hyphens don't matter.
  const status = String(product.status ?? '').trim().toLowerCase().replace(/-/g, '_');
  if (status === 'hidden') return 'hidden';
  if (BUYABLE.indexOf(status) === -1) return 'sold-out';
  if (unitPriceOf(product.price, product.discountPercent) === null) return 'unpriced';
  if (!isWhole(qty, 1, MAX_LINE_QTY)) return 'bad-quantity';
  return null;
}

/** Today in India as YYYY-MM-DD, or null when `now` is not a time. Text needs a time zone. */
function indiaDay(now: unknown): string | null {
  const isText = typeof now === 'string' && /^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:\d\d)$/.test(now);
  if (!isText && typeof now !== 'number' && !(now instanceof Date)) return null;
  const inIndia = new Date(new Date(now as string | number | Date).getTime() + INDIA_OFFSET_MS);
  return Number.isNaN(inIndia.getTime()) ? null : inIndia.toISOString().slice(0, 10);
}

/** Empty, or a day that exists, written YYYY-MM-DD. */
function isDayOrEmpty(value: unknown): boolean {
  if (isEmpty(value)) return true;
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return false;
  const day = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

/** Can the total be trusted to these settings? One bad value anywhere refuses the order. */
function settingsAreGood(s: any): boolean {
  if (!s || !s.shipping || !s.giftWrap || !s.cart || !s.offers) return false;
  if (!isWhole(s.shipping.standard, 0) || !isWhole(s.shipping.freeAbove, 0)) return false;
  if (!isWhole(s.giftWrap.fee, 0)) return false;
  if (!isWhole(s.cart.bulkPitchQty, 1) || !isWhole(s.cart.quoteAboveQty, 1)) return false;
  if (!Array.isArray(s.offers.auto) || !Array.isArray(s.offers.codes)) return false;
  for (const t of s.offers.auto) {
    if (!t || !isWhole(t.minGoods, 0) || !isWhole(t.percentOff, 1, 99)) return false;
  }
  for (const c of s.offers.codes) {
    if (!c || typeof c.code !== 'string' || !c.code) return false;
    if (c.code !== c.code.trim().toUpperCase()) return false; // could never be matched
    if (!isEmpty(c.minGoods) && !isWhole(c.minGoods, 0)) return false;
    if (!isDayOrEmpty(c.validFrom) || !isDayOrEmpty(c.validUntil)) return false;
    // Exactly one benefit: a percentage or free delivery.
    if (!isEmpty(c.freeDelivery) && typeof c.freeDelivery !== 'boolean') return false;
    if (!isEmpty(c.percentOff) && !isWhole(c.percentOff, 1, 99)) return false;
    if (isEmpty(c.percentOff) !== (c.freeDelivery === true)) return false;
  }
  return true;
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
 *
 * Bad input is refused with a reason, never guessed at and never thrown: settings first, then the
 * time, then the lines.
 */
export function computeTotals(input: TotalsInput): Totals | TotalsFailure {
  const { settings } = input;
  if (!settingsAreGood(settings)) {
    return { ok: false, problems: [{ slug: '', reason: 'bad-settings' }] };
  }
  const today = indiaDay(input.now);
  if (today === null) return { ok: false, problems: [{ slug: '', reason: 'bad-time' }] };
  const products = Array.isArray(input.products) ? input.products : [];
  const cartLines = Array.isArray(input.lines) ? input.lines : [];

  // 1. Lines
  const lines: TotalsLine[] = [];
  const problems: TotalsFailure['problems'] = [];
  let itemsSubtotal = 0;
  let fullPriceSubtotal = 0;
  let pieces = 0;
  let hasLarge = false;

  for (const line of cartLines) {
    const isObject = line !== null && typeof line === 'object' && !Array.isArray(line);
    const { slug, qty } = isObject ? line : { slug: '', qty: 0 };
    const product = products.find((p) => p && p.slug === slug);
    const reason = lineProblem(product, qty);
    if (reason) {
      problems.push({ slug, reason });
      continue;
    }
    const unitPrice = unitPriceOf(product!.price, product!.discountPercent)!;
    const fullPrice = !product!.discountPercent;
    const lineTotal = unitPrice * qty;
    lines.push({ slug, qty, unitPrice, fullPrice, lineTotal });
    itemsSubtotal += lineTotal;
    if (fullPrice) fullPriceSubtotal += lineTotal;
    pieces += qty;
    if (product!.shippingClass === 'large') hasLarge = true;
  }
  if (cartLines.length === 0) problems.push({ slug: '', reason: 'empty-cart' });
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
