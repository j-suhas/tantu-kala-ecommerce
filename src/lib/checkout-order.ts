/**
 * From the bag and the form to a saved order (LLD-04 §5): builds the message, sends it, and says what the
 * page does with the answer. Payment may show only after the event `placed`.
 *
 *   const totals = orderTotals({ lines, products, settings, code, giftWrap, now });  // show these
 *   const built = buildOrder({ lines, products, form, totals });
 *   if (built.ok) step = await sendOrder(built.payload, { hp });  // Retry: sendOrder(undefined, { hp })
 *   state = next(state, step.event);
 */
import { createOrder, savedNothing } from './api.ts';
import type { SendOptions } from './api-send.ts';
import type { BagEvent, CheckoutEvent } from './checkout-machine.ts';
import { forget, lastSent, orderEvent, orderSaved, startSending, type Draft, type LastOrder } from './checkout-store.ts';
import { checkField, checkPersonalisation, type FormField } from './form-checks.ts';
import { computeTotals, type PricedProduct, type Totals, type TotalsFailure, type TotalsInput } from './pricing.ts';
import type { ApiActions, ApiResult, CartLine, OrderTotals, PersonalisationField, PriceChangedDetail } from './types.ts';
import type { OrderMessage } from './whatsapp.ts';

export type OrderPayload = ApiActions['order.create']['payload'];
export type OrderProduct = PricedProduct & { name: string; personalisation?: PersonalisationField[] };

export const MAX_LINES = 50;

const PATHS = {
  name: 'customer.name',
  phone: 'customer.phone',
  address: 'customer.address',
  pincode: 'customer.pincode',
  city: 'customer.city',
  state: 'customer.state',
  note: 'note',
  giftMessage: 'giftMessage',
} satisfies Partial<Record<FormField, string>>;

/**
 * `totals` are the numbers the customer sees. Errors have the paths that the server uses too, such as
 * `customer.pincode` or `items[0].personalisation.colour`; `items` is about the whole bag.
 */
export function buildOrder(input: {
  lines: CartLine[];
  products: OrderProduct[];
  form: Draft;
  totals: Totals | TotalsFailure;
  giftMessageMax?: number;
}): { ok: true; payload: OrderPayload } | { ok: false; errors: Record<string, string> } {
  const { lines, products, form, totals } = input;
  typedCode = codeOf(totals);
  const same =
    totals.ok &&
    totals.lines.length === lines.length &&
    totals.lines.every((l, i) => l.slug === lines[i].slug && l.qty === lines[i].qty);
  if (!same || totals.total === null || lines.length > MAX_LINES)
    return { ok: false, errors: { items: 'Please look at your cart again before you place the order.' } };

  const errors: Record<string, string> = {};
  const items = lines.map(({ slug, qty, personalisation }, i): CartLine => {
    const fields = products.find((p) => p.slug === slug)?.personalisation;
    const checked = checkPersonalisation(fields, personalisation);
    if (checked.ok) return { slug, qty, ...(checked.value && { personalisation: checked.value }) };
    for (const [id, message] of Object.entries(checked.errors))
      errors[`items[${i}].personalisation${id && `.${id}`}`] = message;
    return { slug, qty };
  });

  const clean: Partial<Record<FormField, string>> = {};
  for (const [field, path] of Object.entries(PATHS) as [keyof typeof PATHS, string][]) {
    const checked = checkField(field, form[field], field === 'giftMessage' ? input.giftMessageMax : undefined);
    if (!checked.ok) errors[path] = checked.message;
    else if (checked.value) clean[field] = checked.value;
  }
  // A code changes nothing unless it is applied, so any other code stays out and cannot stop the order.
  const code = totals.codeResult?.status === 'applied' ? checkField('offerCode', totals.codeResult.code) : null;
  if (code && !code.ok) errors.offerCode = code.message;
  if (Object.keys(errors).length) return { ok: false, errors };

  const { itemsSubtotal, discount, delivery, wrapFee, total } = totals;
  const { note, giftMessage, name, phone, address, pincode, city, state } = clean;
  return {
    ok: true,
    payload: {
      items,
      ...(code?.ok && { offerCode: code.value }),
      ...(form.giftWrap && { giftWrap: true }),
      ...(giftMessage && { giftMessage }),
      customer: {
        name: name!,
        phone: phone!,
        address: address!,
        pincode: pincode!,
        ...(city && { city }),
        ...(state && { state }),
      },
      ...(note && { note }),
      clientTotals: { itemsSubtotal, discount, delivery, wrapFee, total },
    },
  };
}

/** What the server said since this page was loaded, against the prices and settings the page was built with. */
interface News {
  prices: Map<string, number>;
  standard?: number;
  wrapFee?: number;
  /** All numbers, for one bag with one code. */
  exact?: { bag: string; detail: PriceChangedDetail };
}
let news: News | null = null;
/** The pieces the server wants to quote. */
let quoted: { reason: 'large-item' | 'quantity'; pieces: Map<string, number> } | null = null;
/** The code in the field when the message was built, also one that gave nothing. */
let typedCode = '';

type Pieces = { slug: string; qty: number }[];
const codeOf = (totals: Totals | TotalsFailure): string => (totals.ok && totals.codeResult?.code) || '';
const bagId = (lines: Pieces, code: string, wrap: boolean | undefined): string =>
  JSON.stringify([code, wrap === true, ...lines.map(({ slug, qty }) => [slug, qty])]);
const count = (lines: Pieces): Map<string, number> => {
  const out = new Map<string, number>();
  for (const { slug, qty } of lines) out.set(slug, (out.get(slug) ?? 0) + qty);
  return out;
};

function learn({ items, offerCode, giftWrap }: OrderPayload, detail: PriceChangedDetail): void {
  const { delivery, wrapFee } = detail.totals;
  news = {
    prices: new Map([...(news?.prices ?? []), ...detail.lines.map((l) => [l.slug, l.unitPrice] as const)]),
    // Delivery is free or the standard charge, so any charge is the standard one.
    standard: delivery || news?.standard,
    wrapFee: wrapFee || news?.wrapFee,
    exact: { bag: bagId(items, offerCode ?? typedCode, giftWrap), detail },
  };
}

/** The input with the prices, delivery charge and wrap fee that the server has now. */
function withNews(input: TotalsInput, { prices, standard, wrapFee }: News): TotalsInput {
  const { settings, products } = input;
  return {
    ...input,
    settings: {
      ...settings,
      shipping: { ...settings.shipping, standard: standard ?? settings.shipping.standard },
      giftWrap: { ...settings.giftWrap, fee: wrapFee ?? settings.giftWrap.fee },
    },
    products: products.map((p) => {
      const unit = prices.get(p?.slug);
      if (unit === undefined) return p;
      // The listed price that comes to this unit price after the discount of the piece.
      return { ...p, price: Math.floor((unit * 100) / (100 - (p.discountPercent || 0))) };
    }),
  };
}

/**
 * `computeTotals`, with what the server said about prices and quotes since the page was loaded. Use it for
 * every total on the page and give the same object to `buildOrder`: the customer then always orders for what
 * she sees, and the press after `prices` goes through.
 */
export function orderTotals(input: TotalsInput): Totals | TotalsFailure {
  let totals = computeTotals(input);
  if (totals.ok && news) totals = computeTotals(withNews(input, news));
  if (!totals.ok || totals.quoteOnly) return totals;
  const now = count(totals.lines);
  // More of a bag that needs a quote needs one too.
  if (quoted && [...quoted.pieces].every(([slug, qty]) => (now.get(slug) ?? 0) >= qty))
    return {
      ...totals,
      quoteOnly: true,
      quoteReason: quoted.reason,
      delivery: 0,
      total: null,
      freeDelivery: { reached: false, missing: null },
    };
  const exact = news?.exact;
  if (exact?.bag !== bagId(totals.lines, codeOf(totals), input.giftWrap)) return totals;
  const { totals: numbers, lines, offerLabel, codeStatus } = exact.detail;
  const { offer, codeResult } = totals;
  const byCode = codeStatus === 'applied';
  return {
    ...totals,
    ...numbers,
    goods: numbers.itemsSubtotal - numbers.discount,
    lines: totals.lines.map((l, i) => {
      const { unitPrice, lineTotal } = lines.find(({ index }) => index === i) ?? l;
      return { ...l, unitPrice, lineTotal };
    }),
    offer:
      offerLabel === null
        ? null
        : offerLabel === offer?.label
          ? offer
          : { source: byCode ? 'code' : 'auto', label: offerLabel, percentOff: 0, freeDelivery: byCode && !numbers.discount },
    freeDelivery: { reached: numbers.delivery === 0, missing: null },
    codeResult: codeResult && codeStatus ? { ...codeResult, status: codeStatus } : codeResult,
  };
}

/** The event for the bag, from `orderTotals`. A bag with a piece that is gone is `bagReady`: the bag shows it. */
export function bagEvent(totals: Totals | TotalsFailure): BagEvent {
  if (totals.ok) return totals.quoteOnly ? 'bagQuote' : 'bagReady';
  return totals.problems.some((p) => p.reason === 'empty-cart') ? 'bagEmpty' : 'bagReady';
}

/** What the page does next. Every text is plain text. WhatsApp is offered with every `failed`. */
export type Step = { event: CheckoutEvent } & (
  | { kind: 'saved'; order: LastOrder }
  /** A message at `field`, a path as in `buildOrder`. */
  | { kind: 'field'; field: string; message: string }
  /** Show `orderTotals()` again, which now has the new prices, and wait for a new press. */
  | { kind: 'prices'; detail: PriceChangedDetail }
  /** Offer to remove every line with one of these slugs. */
  | { kind: 'gone'; slugs: string[] }
  | { kind: 'quote'; reason: 'large-item' | 'quantity' }
  /** `known`: we may already have it. Ask "Is this another order?"; on yes `freshCheckout()` and `back`. */
  | { kind: 'failed'; retry: boolean; message: string; known?: true }
);

/** Only the event `failed` lets the machine retry. */
const failed = (retry: boolean, message: string, known?: true): Step => ({
  kind: 'failed',
  event: retry ? 'failed' : 'refused',
  retry,
  message,
  ...(known && { known }),
});

const NOT_NOW =
  "We can't take this order on the site just now. Your cart and details are still here. Please send the order on WhatsApp.";
const BUSY =
  "We can't take this order on the site just now. Your cart and details are still here. Send the order on WhatsApp, or try again later.";
/** Also for the page that is loaded again while no answer came (the event `unfinished`). */
export const UNCONFIRMED =
  "We did not get a confirmation, so please don't pay yet. Try again, and you still get only one order. Or send the order on WhatsApp.";
const KNOWN = 'We may already have this order. Please message us on WhatsApp and we will check it for you.';

function refusal({ error }: Extract<ApiResult<'order.create'>, { ok: false }>): Step {
  switch (error.code) {
    case 'PRICE_CHANGED':
      return { kind: 'prices', event: 'fixForm', detail: error.detail };
    case 'UNAVAILABLE':
      return { kind: 'gone', event: 'fixBag', slugs: error.detail.slugs };
    case 'QUOTE_REQUIRED':
      return { kind: 'quote', event: 'needsQuote', reason: error.detail.reason };
    case 'INVALID_FIELD': {
      const { field } = error;
      if (field === 'key') return failed(false, KNOWN, true);
      const message = 'Please check this detail and try again.';
      if (field.startsWith('items[')) return { kind: 'field', event: 'fixBag', field, message };
      // The rest (`items`, `clientTotals.total`, `giftWrap`) has no place on the page for a message.
      return ['offerCode', ...Object.values(PATHS)].includes(field)
        ? { kind: 'field', event: 'fixForm', field, message }
        : failed(false, NOT_NOW);
    }
    case 'RATE_LIMITED':
      return failed(true, BUSY);
    default:
      return error.retryable ? failed(true, UNCONFIRMED) : failed(false, NOT_NOW);
  }
}

async function send(payload: OrderPayload | undefined, opts?: SendOptions): Promise<Step> {
  const out = startSending(payload, Date.now());
  if (!out) return failed(false, NOT_NOW);
  const result = await createOrder(out.payload, out.key, opts);
  const now = Date.now();
  if (result.ok) {
    const order = orderSaved(result.data, result.serverTime, now);
    return { kind: 'saved', event: orderEvent(order, now), order };
  }
  if (savedNothing(result)) forget('firstSent');
  if (result.error.code === 'PRICE_CHANGED') learn(out.payload, result.error.detail);
  if (result.error.code === 'QUOTE_REQUIRED')
    quoted = { reason: result.error.detail.reason, pieces: count(out.payload.items) };
  const step = refusal(result);
  // Sending the same again cannot help, so there is no Retry after a reload either.
  if (step.kind !== 'failed' || !step.retry) forget('payload');
  return step;
}

let sending: Promise<Step> | null = null;

/**
 * Sends the order; can take 32 seconds and never throws. Without a payload it sends the stored one again:
 * that is Retry, also after the form or the bag changed. A second call while the first is on its way gives
 * the same answer and sends nothing (R-12).
 */
export function sendOrder(payload?: OrderPayload, opts?: SendOptions): Promise<Step> {
  sending ??= send(payload, opts).finally(() => {
    sending = null;
  });
  return sending;
}

/** The bag for `orderMessage` in whatsapp.ts. Only choices that the product asks for go in. */
export function whatsappItems(lines: CartLine[], products: OrderProduct[]): OrderMessage['items'] {
  return lines.map(({ slug, qty, personalisation }) => {
    const product = products.find((p) => p.slug === slug);
    const choices = (product?.personalisation ?? [])
      .filter(({ id }) => personalisation?.[id])
      .map(({ id, label }) => `${label}: ${personalisation![id]}`)
      .join(', ');
    return { name: product?.name ?? slug, qty, ...(choices && { choices }) };
  });
}

/**
 * For `orderMessage` after a failure: the order as it was sent, with its own key. Never put this together from the
 * bag, the form or `checkoutKey()`, which can all have changed since. `null`: nothing is waiting.
 */
export function unconfirmedOrder(products: OrderProduct[]): OrderMessage | null {
  const sent = lastSent();
  if (!sent) return null;
  const { items, customer, clientTotals } = sent.payload;
  return {
    items: whatsappItems(items, products),
    total: clientTotals.total,
    name: customer.name,
    city: customer.city,
    key: sent.key,
  };
}

/** With more amounts than this to look at the line is left out, so that odd settings cannot slow a phone down. */
const MOST = 2_000;

/**
 * "Add ₹X more for free delivery": the smallest amount of goods, as one more piece, that gives free delivery after
 * the offer is worked out again. The piece counts as full price, unless the shop sells nothing at full price now. `null` when there is nothing to promise: delivery costs
 * nothing already or is never free, the order needs a quote, the server has other prices than this page, an
 * amount above X would lose it again, or there are more than 25 lines (too slow on a phone).
 */
export function addForFreeDelivery(input: TotalsInput): number | null {
  const now = orderTotals(input);
  if (!now.ok || now.delivery === 0 || news || now.lines.length > 25) return null;
  const { shipping, offers } = input.settings;
  const code = offers.codes.find((c) => c.code === now.codeResult?.code);
  const percent = Math.max(code?.percentOff ?? 0, 0, ...offers.auto.map((t) => t.percentOff));
  const fullPrice = now.lines.reduce((sum, l) => sum + (l.fullPrice ? l.lineTotal : 0), 0);
  const sale = now.itemsSubtotal - fullPrice;
  // Only a free-delivery code can give it before the pieces themselves reach the line.
  const from = code?.freeDelivery ? 1 : Math.max(1, shipping.freeAbove - now.itemsSubtotal);
  // From here on even the largest offer leaves enough.
  const enough = Math.ceil(((shipping.freeAbove - sale) * 100) / (100 - percent)) - fullPrice;
  if (enough - from > MOST) return null;

  const products = input.products.filter((p) => input.lines.some((l) => l.slug === p?.slug));
  const ask = { settings: input.settings, now: input.now };
  const atFullPrice = input.products.some((p) => {
    const one = p?.slug ? computeTotals({ ...ask, products: [p], lines: [{ slug: p.slug, qty: 1 }] }) : null;
    return one?.ok && !one.quoteOnly && one.lines[0].fullPrice;
  });
  const free = (price: number): boolean => {
    const totals = computeTotals({
      ...input,
      products: [...products, atFullPrice ? { slug: '', price } : { slug: '', price: price * 2, discountPercent: 50 }],
      lines: [...input.lines, { slug: '', qty: 1 }],
    });
    return totals.ok && totals.freeDelivery.reached;
  };
  let first: number | null = null;
  for (let more = from; more <= enough; more++) {
    if (free(more)) first ??= more;
    else if (first !== null) return null;
  }
  return first;
}
