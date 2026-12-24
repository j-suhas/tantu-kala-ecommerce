/**
 * The order total, worked out again on the server. A mirror of computeTotals in src/lib/pricing.ts:
 * both run tests/fixtures/pricing-cases.json (tests/gs/pricing.test.mjs). Change the fixture first,
 * then both. Prices always come from the price list, never from the message.
 */

/** What is left to pay after a percentage off, rounded up. Multiply first, or ₹1 too much can appear. */
function afterPercentOff_(amount, percent) {
  return Math.ceil((amount * (100 - percent)) / 100);
}

/** A real whole number from min to max. Text, lists, true, fractions and NaN are not. */
function isWhole_(value, min, max) {
  return Number.isSafeInteger(value) && value >= min && (max === undefined || value <= max);
}

/** True when a field is left empty: missing or null. */
function isEmpty_(value) {
  return value === undefined || value === null;
}

/** What one piece costs, or null when the product cannot be priced. */
function piecePrice_(product) {
  if (!isWhole_(product.price, 1)) return null;
  if (isEmpty_(product.discountPercent)) return product.price;
  if (!isWhole_(product.discountPercent, 0, 99)) return null;
  return afterPercentOff_(product.price, product.discountPercent);
}

/** Why a line cannot be sold, or null when it can. A status nobody knows is not sold. */
function lineProblem_(product, qty) {
  if (!product) return 'unknown';
  const status = String(isEmpty_(product.status) ? '' : product.status)
    .trim()
    .toLowerCase()
    .replace(/-/g, '_');
  if (status === 'hidden') return 'hidden';
  if (['', 'available', 'made_to_order'].indexOf(status) === -1) return 'sold-out';
  if (piecePrice_(product) === null) return 'unpriced';
  if (!isWhole_(qty, 1, 1000)) return 'bad-quantity';
  return null;
}

/** The product with this slug, or undefined. */
function findProduct_(products, slug) {
  return products.find(function (p) {
    return p && p.slug === slug;
  });
}

/** The day in India as YYYY-MM-DD, or null when `now` is not a time. Text needs a time zone. */
function indiaDay_(now) {
  const isText = typeof now === 'string' && /^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:\d\d)$/.test(now);
  if (!isText && typeof now !== 'number' && !isDate_(now)) return null;
  const inIndia = new Date(new Date(now).getTime() + 5.5 * 60 * 60 * 1000);
  return isNaN(inIndia.getTime()) ? null : inIndia.toISOString().slice(0, 10);
}

function isDate_(value) {
  return Object.prototype.toString.call(value) === '[object Date]';
}

/** Text that is a day that exists, written YYYY-MM-DD. */
function isRealDay_(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return false;
  const day = new Date(value + 'T00:00:00Z');
  return !isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

/** Can the total be trusted to these settings? One bad value anywhere refuses every order. */
function settingsAreGood_(s) {
  if (!s || !s.shipping || !s.giftWrap || !s.cart || !s.offers) return false;
  if (!isWhole_(s.shipping.standard, 0) || !isWhole_(s.shipping.freeAbove, 0)) return false;
  if (!isWhole_(s.giftWrap.fee, 0)) return false;
  if (!isWhole_(s.cart.bulkPitchQty, 1) || !isWhole_(s.cart.quoteAboveQty, 1)) return false;
  if (!Array.isArray(s.offers.auto) || !Array.isArray(s.offers.codes)) return false;
  const tiersAreGood = s.offers.auto.every(function (t) {
    return Boolean(t) && isWhole_(t.minGoods, 0) && isWhole_(t.percentOff, 1, 99);
  });
  return tiersAreGood && s.offers.codes.every(codeRuleIsGood_);
}

function codeRuleIsGood_(c) {
  if (!c || typeof c.code !== 'string' || !c.code) return false;
  if (c.code !== c.code.trim().toUpperCase()) return false; // could never be matched
  if (!isEmpty_(c.minGoods) && !isWhole_(c.minGoods, 0)) return false;
  if (!isEmpty_(c.validFrom) && !isRealDay_(c.validFrom)) return false;
  if (!isEmpty_(c.validUntil) && !isRealDay_(c.validUntil)) return false;
  // Exactly one benefit: a percentage or free delivery.
  if (!isEmpty_(c.freeDelivery) && typeof c.freeDelivery !== 'boolean') return false;
  if (!isEmpty_(c.percentOff) && !isWhole_(c.percentOff, 1, 99)) return false;
  return isEmpty_(c.percentOff) === (c.freeDelivery === true);
}

/** Why a code cannot be used on this cart, or null when it can. */
function codeProblem_(rule, today, itemsSubtotal, fullPriceSubtotal) {
  if (!rule) return 'unknown';
  if (rule.validFrom && today < rule.validFrom) return 'not-started';
  if (rule.validUntil && today > rule.validUntil) return 'expired';
  if (itemsSubtotal < (rule.minGoods || 0)) return 'below-minimum';
  if (!rule.freeDelivery && fullPriceSubtotal === 0) return 'no-full-price';
  return null;
}

/**
 * Every number of the order. `input` is { lines, products, settings, code, giftWrap, now }. Gives the
 * totals, or { ok: false, problems } for bad input: settings first, then the time, then the lines.
 */
function computeTotals_(input) {
  const settings = input.settings;
  const refused = function (reason) {
    return { ok: false, problems: [{ slug: '', reason: reason }] };
  };
  if (!settingsAreGood_(settings)) return refused('bad-settings');
  const today = indiaDay_(input.now);
  if (today === null) return refused('bad-time');
  const products = Array.isArray(input.products) ? input.products : [];
  const cartLines = Array.isArray(input.lines) ? input.lines : [];

  // 1. Lines
  const lines = [];
  const problems = [];
  let itemsSubtotal = 0;
  let fullPriceSubtotal = 0;
  let pieces = 0;
  let hasLarge = false;
  cartLines.forEach(function (line) {
    const isObject = line !== null && typeof line === 'object' && !Array.isArray(line);
    const slug = isObject ? line.slug : '';
    const qty = isObject ? line.qty : 0;
    const product = findProduct_(products, slug);
    const reason = lineProblem_(product, qty);
    if (reason) {
      problems.push({ slug: slug, reason: reason });
      return;
    }
    const unitPrice = piecePrice_(product);
    const fullPrice = !product.discountPercent;
    const lineTotal = unitPrice * qty;
    lines.push({ slug: slug, qty: qty, unitPrice: unitPrice, fullPrice: fullPrice, lineTotal: lineTotal });
    itemsSubtotal += lineTotal;
    if (fullPrice) fullPriceSubtotal += lineTotal;
    pieces += qty;
    if (product.shippingClass === 'large') hasLarge = true;
  });
  if (cartLines.length === 0) problems.push({ slug: '', reason: 'empty-cart' });
  if (problems.length > 0) return { ok: false, problems: problems };

  // 2. Quote or payment
  let quoteReason = null;
  if (hasLarge) quoteReason = 'large-item';
  else if (pieces > settings.cart.quoteAboveQty) quoteReason = 'quantity';
  const quoteOnly = quoteReason !== null;
  const wrapFee = input.giftWrap === true ? settings.giftWrap.fee : 0;
  const freeAbove = settings.shipping.freeAbove;

  // 3. The order's numbers with one offer (or none)
  const priceWith = function (offer) {
    const percent = offer ? offer.percentOff : 0;
    const discount = fullPriceSubtotal - afterPercentOff_(fullPriceSubtotal, percent);
    const goods = itemsSubtotal - discount;
    const free = (freeAbove > 0 && goods >= freeAbove) || (offer !== null && offer.freeDelivery);
    const delivery = quoteOnly || free ? 0 : settings.shipping.standard;
    return {
      offer: offer,
      discount: discount,
      goods: goods,
      free: free,
      delivery: delivery,
      toPay: goods + delivery + wrapFee,
    };
  };

  // 4. Candidates in tie order: no offer, automatic, code. A later one must be strictly cheaper.
  let best = priceWith(null);
  let tier = null;
  settings.offers.auto.forEach(function (t) {
    if (itemsSubtotal >= t.minGoods && (!tier || t.minGoods > tier.minGoods)) tier = t;
  });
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
  let codeResult = null;
  if (code) {
    const rule = settings.offers.codes.find(function (c) {
      return c.code === code;
    });
    let status = codeProblem_(rule, today, itemsSubtotal, fullPriceSubtotal);
    if (!status) {
      const withCode = priceWith({
        source: 'code',
        label: code,
        percentOff: rule.percentOff || 0,
        freeDelivery: rule.freeDelivery === true,
      });
      status = withCode.toPay < best.toPay ? 'applied' : 'not-better';
      if (status === 'applied') best = withCode;
    }
    codeResult = { code: code, status: status };
  }

  // 5. Result
  const reached = !quoteOnly && best.free;
  let missing = null;
  if (reached) missing = 0;
  else if (!quoteOnly && freeAbove > 0) missing = freeAbove - best.goods;
  return {
    ok: true,
    lines: lines,
    itemsSubtotal: itemsSubtotal,
    offer: best.offer,
    discount: best.discount,
    goods: best.goods,
    delivery: best.delivery,
    wrapFee: wrapFee,
    total: quoteOnly ? null : best.toPay,
    freeDelivery: { reached: reached, missing: missing },
    bulkPitch: pieces >= settings.cart.bulkPitchQty,
    quoteOnly: quoteOnly,
    quoteReason: quoteReason,
    codeResult: codeResult,
  };
}
